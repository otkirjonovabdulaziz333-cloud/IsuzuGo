// db.js — SQLite (lokal) yoki PostgreSQL (Neon.tech / Render) ni avtomatik tanlab ulaydi
require('dotenv').config();

let db;

if (process.env.DATABASE_URL) {
  // ── POSTGRESQL (Render / Neon.tech) ──────────────────────────
  const { Pool } = require('pg');
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
  });

  const query = async (sql, params = []) => {
    // Convert SQLite ? placeholders to PostgreSQL $1 $2 ...
    let i = 0;
    const pgSql = sql.replace(/\?/g, () => `$${++i}`);
    const res = await pool.query(pgSql, params);
    return res.rows;
  };

  const run = async (sql, params = []) => {
    let i = 0;
    const pgSql = sql.replace(/\?/g, () => `$${++i}`);
    // For INSERT return lastID
    const returning = pgSql.trim().toUpperCase().startsWith('INSERT')
      ? ' RETURNING id'
      : '';
    const res = await pool.query(pgSql + returning, params);
    return { id: res.rows[0]?.id, changes: res.rowCount };
  };

  const get = async (sql, params = []) => {
    const rows = await query(sql, params);
    return rows[0] || null;
  };

  const initDB = async () => {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        full_name TEXT NOT NULL,
        phone TEXT UNIQUE NOT NULL,
        email TEXT NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('broker', 'carrier', 'admin')),
        is_verified INTEGER DEFAULT 0,
        is_blocked INTEGER DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    // Eski dublikat emaillar bo'lsa tozalab, baza darajasida 1 Gmail = 1 hisob qilamiz
    await pool.query(`
      DELETE FROM users a USING users b
      WHERE a.id > b.id AND LOWER(a.email) = LOWER(b.email)
    `);
    await pool.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_unique ON users (LOWER(email))
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS otp_codes (
        id SERIAL PRIMARY KEY,
        email TEXT NOT NULL,
        phone TEXT NOT NULL,
        code TEXT NOT NULL,
        role TEXT NOT NULL,
        full_name TEXT NOT NULL,
        expires_at BIGINT NOT NULL,
        is_used INTEGER DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS orders (
        id SERIAL PRIMARY KEY,
        broker_id INTEGER NOT NULL,
        broker_name TEXT NOT NULL,
        from_region TEXT NOT NULL,
        from_district TEXT NOT NULL,
        to_region TEXT NOT NULL,
        to_district TEXT NOT NULL,
        cargo_title TEXT NOT NULL,
        cargo_weight TEXT NOT NULL,
        body_type TEXT NOT NULL,
        price TEXT NOT NULL,
        contact_phone TEXT NOT NULL,
        notes TEXT,
        status TEXT DEFAULT 'active' CHECK(status IN ('active', 'closed')),
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      )
    `);

    // online_sessions — kim online ekanini kuzatish uchun
    await pool.query(`
      CREATE TABLE IF NOT EXISTS online_sessions (
        user_id INTEGER PRIMARY KEY,
        last_seen TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    // Default settings
    await pool.query(`
      INSERT INTO settings (key, value) VALUES ('support_phone', '+998 71 200 45 45')
      ON CONFLICT (key) DO NOTHING
    `);

    // Admin user
    const admin = await get(`SELECT * FROM users WHERE role = 'admin'`);
    if (!admin) {
      await run(
        `INSERT INTO users (full_name, phone, email, role, is_verified) VALUES (?, ?, ?, ?, ?)`,
        ['Bosh Administrator', '+998901234567', 'admin@isuzugo.uz', 'admin', 1]
      );
    }

    console.log('✅ PostgreSQL baza ulandi va jadvallar yaratildi');
  };

  db = { query, run, get, initDB, pool };
} else {
  // ── SQLITE3 (lokal ishlab chiqish uchun) ─────────────────────
  const sqlite3 = require('sqlite3').verbose();
  const path = require('path');
  const dbPath = path.resolve(__dirname, 'isuzugo.db');
  const sqliteDb = new sqlite3.Database(dbPath);

  const query = (sql, params = []) =>
    new Promise((resolve, reject) =>
      sqliteDb.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows)))
    );

  const run = (sql, params = []) =>
    new Promise((resolve, reject) =>
      sqliteDb.run(sql, params, function (err) {
        if (err) reject(err);
        else resolve({ id: this.lastID, changes: this.changes });
      })
    );

  const get = (sql, params = []) =>
    new Promise((resolve, reject) =>
      sqliteDb.get(sql, params, (err, row) => (err ? reject(err) : resolve(row)))
    );

  const initDB = async () => {
    await run(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        full_name TEXT NOT NULL,
        phone TEXT UNIQUE NOT NULL,
        email TEXT NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('broker', 'carrier', 'admin')),
        is_verified INTEGER DEFAULT 0,
        is_blocked INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await run(`DELETE FROM users WHERE id NOT IN (SELECT MIN(id) FROM users GROUP BY LOWER(email))`);
    await run(`CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_unique ON users (LOWER(email))`);

    await run(`
      CREATE TABLE IF NOT EXISTS otp_codes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT NOT NULL,
        phone TEXT NOT NULL,
        code TEXT NOT NULL,
        role TEXT NOT NULL,
        full_name TEXT NOT NULL,
        expires_at INTEGER NOT NULL,
        is_used INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await run(`
      CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        broker_id INTEGER NOT NULL,
        broker_name TEXT NOT NULL,
        from_region TEXT NOT NULL,
        from_district TEXT NOT NULL DEFAULT '',
        to_region TEXT NOT NULL,
        to_district TEXT NOT NULL DEFAULT '',
        cargo_title TEXT NOT NULL,
        cargo_weight TEXT NOT NULL,
        body_type TEXT NOT NULL,
        price TEXT NOT NULL,
        contact_phone TEXT NOT NULL,
        notes TEXT,
        status TEXT DEFAULT 'active' CHECK(status IN ('active', 'closed')),
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (broker_id) REFERENCES users(id)
      )
    `);

    await run(`
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      )
    `);

    await run(`
      CREATE TABLE IF NOT EXISTS online_sessions (
        user_id INTEGER PRIMARY KEY,
        last_seen INTEGER DEFAULT (strftime('%s','now'))
      )
    `);

    // Default settings
    const sp = await get(`SELECT value FROM settings WHERE key = 'support_phone'`);
    if (!sp) {
      await run(`INSERT INTO settings (key, value) VALUES ('support_phone', '+998 71 200 45 45')`);
    }

    // Admin
    const admin = await get(`SELECT * FROM users WHERE role = 'admin'`);
    if (!admin) {
      await run(
        `INSERT INTO users (full_name, phone, email, role, is_verified) VALUES (?, ?, ?, ?, ?)`,
        ['Bosh Administrator', '+998901234567', 'admin@isuzugo.uz', 'admin', 1]
      );
    }

    console.log('✅ SQLite baza tayyor');
  };

  db = { query, run, get, initDB };
}

module.exports = db;
