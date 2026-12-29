// db.js — SQLite (lokal) yoki PostgreSQL (Neon.tech / Render) ni avtomatik tanlab ulaydi
require('dotenv').config();
const { seedCountriesAndCities } = require('./seedGeo');

let db;

if (process.env.DATABASE_URL) {
  // ── POSTGRESQL (Neon.tech / Render) ──────────────────────────
  const { Pool } = require('pg');
  const useSsl = process.env.DATABASE_SSL !== 'false';
  const sslConfig = useSsl
    ? { rejectUnauthorized: process.env.PG_SSL_REJECT_UNAUTHORIZED !== 'false' }
    : false;
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: sslConfig,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  });
  pool.on('error', (err) => {
    console.error('[PG POOL ERROR]', err.message);
  });

  const convertSql = (sql) => {
    let i = 0;
    return sql.replace(/\?/g, () => `$${++i}`);
  };

  const query = async (sql, params = []) => {
    const res = await pool.query(convertSql(sql), params);
    return res.rows;
  };

  const run = async (sql, params = []) => {
    const pgSql = convertSql(sql);
    const returning = pgSql.trim().toUpperCase().startsWith('INSERT') && !pgSql.toUpperCase().includes('RETURNING')
      ? ' RETURNING id'
      : '';
    const res = await pool.query(pgSql + returning, params);
    return { id: res.rows[0]?.id, changes: res.rowCount };
  };

  const get = async (sql, params = []) => {
    const rows = await query(sql, params);
    return rows[0] || null;
  };

  const transaction = async (fn) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const tx = {
        query: async (sql, params = []) => (await client.query(convertSql(sql), params)).rows,
        run: async (sql, params = []) => {
          const pgSql = convertSql(sql);
          const returning = pgSql.trim().toUpperCase().startsWith('INSERT') && !pgSql.toUpperCase().includes('RETURNING')
            ? ' RETURNING id'
            : '';
          const res = await client.query(pgSql + returning, params);
          return { id: res.rows[0]?.id, changes: res.rowCount };
        },
        get: async (sql, params = []) => (await client.query(convertSql(sql), params)).rows[0] || null,
      };
      const result = await fn(tx);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  };

  const initDB = async () => {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        full_name TEXT NOT NULL,
        phone TEXT UNIQUE NOT NULL,
        email TEXT DEFAULT '',
        role TEXT NOT NULL CHECK(role IN ('broker', 'carrier', 'admin')),
        is_verified INTEGER DEFAULT 0,
        is_blocked INTEGER DEFAULT 0,
        telegram_chat_id TEXT DEFAULT '',
        truck_model TEXT DEFAULT '',
        truck_plate TEXT DEFAULT '',
        truck_capacity TEXT DEFAULT '',
        doc_status TEXT DEFAULT 'none',
        doc_info TEXT DEFAULT '',
        doc_image TEXT DEFAULT '',
        rating_avg REAL DEFAULT 0,
        rating_count INTEGER DEFAULT 0,
        blacklist_reason TEXT DEFAULT '',
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    // Mavjud jadvallarga yangi ustunlarni xavfsiz qo'shish (ma'lumotlar saqlanadi!)
    const userCols = [
      "telegram_chat_id TEXT DEFAULT ''",
      "truck_model TEXT DEFAULT ''",
      "truck_plate TEXT DEFAULT ''",
      "truck_capacity TEXT DEFAULT ''",
      "doc_status TEXT DEFAULT 'none'",
      "doc_info TEXT DEFAULT ''",
      "doc_image TEXT DEFAULT ''",
      "rating_avg REAL DEFAULT 0",
      "rating_count INTEGER DEFAULT 0",
      "blacklist_reason TEXT DEFAULT ''",
      "keys_balance INTEGER DEFAULT 0",
      "ownership_type TEXT DEFAULT 'owner'",
      "truck_dimensions TEXT DEFAULT ''",
      "insurance_info TEXT DEFAULT ''",
      "license_info TEXT DEFAULT ''",
      "password_hash TEXT DEFAULT ''",
    ];
    for (const col of userCols) {
      await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS ${col}`);
    }

    // Faqat bo'sh bo'lmagan emaillar uchun UNIQUE indeks (Telegram orqali emailsiz kirishga ruxsat)
    await pool.query(`DROP INDEX IF EXISTS idx_users_email_unique`);
    await pool.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_unique
      ON users (LOWER(email))
      WHERE email IS NOT NULL AND email <> ''
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS otp_codes (
        id SERIAL PRIMARY KEY,
        email TEXT DEFAULT '',
        phone TEXT NOT NULL,
        code TEXT NOT NULL,
        role TEXT NOT NULL,
        full_name TEXT NOT NULL,
        expires_at BIGINT NOT NULL,
        is_used INTEGER DEFAULT 0,
        tg_sent INTEGER DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    await pool.query(`ALTER TABLE otp_codes ADD COLUMN IF NOT EXISTS tg_sent INTEGER DEFAULT 0`);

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
        status TEXT DEFAULT 'active',
        assigned_carrier_id INTEGER,
        assigned_carrier_name TEXT DEFAULT '',
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    await pool.query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS assigned_carrier_id INTEGER`);
    await pool.query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS assigned_carrier_name TEXT DEFAULT ''`);
    await pool.query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS expires_at BIGINT DEFAULT 0`);
    await pool.query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS cargo_volume TEXT DEFAULT ''`);
    await pool.query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_terms TEXT DEFAULT ''`);
    await pool.query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS loading_date TEXT DEFAULT ''`);
    await pool.query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS agreement_code TEXT DEFAULT ''`);
    await pool.query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS agreed_price TEXT DEFAULT ''`);
    await pool.query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS assigned_at TIMESTAMPTZ`);
    await pool.query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS from_country_id INTEGER`);
    await pool.query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS to_country_id INTEGER`);
    await pool.query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS from_city_id INTEGER`);
    await pool.query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS to_city_id INTEGER`);
    await pool.query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'UZS'`);
    await pool.query(`ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_status_check`);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS countries (
        id SERIAL PRIMARY KEY,
        code VARCHAR(2) UNIQUE NOT NULL,
        name_uz TEXT NOT NULL,
        name_ru TEXT NOT NULL,
        name_en TEXT NOT NULL,
        phone_code TEXT NOT NULL,
        default_currency VARCHAR(8) NOT NULL DEFAULT 'UZS',
        is_active INTEGER NOT NULL DEFAULT 1
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS cities (
        id SERIAL PRIMARY KEY,
        country_id INTEGER NOT NULL REFERENCES countries(id) ON DELETE CASCADE,
        name_uz TEXT NOT NULL,
        name_ru TEXT NOT NULL,
        name_en TEXT NOT NULL,
        is_active INTEGER NOT NULL DEFAULT 1,
        UNIQUE(country_id, name_uz)
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS order_bids (
        id SERIAL PRIMARY KEY,
        order_id INTEGER NOT NULL,
        carrier_id INTEGER NOT NULL,
        carrier_name TEXT NOT NULL,
        carrier_phone TEXT NOT NULL,
        proposed_price TEXT DEFAULT '',
        note TEXT DEFAULT '',
        status TEXT DEFAULT 'pending' CHECK(status IN ('pending', 'accepted', 'rejected')),
        created_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(order_id, carrier_id)
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS reviews (
        id SERIAL PRIMARY KEY,
        order_id INTEGER NOT NULL,
        from_user_id INTEGER NOT NULL,
        from_user_name TEXT NOT NULL,
        to_user_id INTEGER NOT NULL,
        rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
        comment TEXT DEFAULT '',
        created_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(order_id, from_user_id)
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS reports (
        id SERIAL PRIMARY KEY,
        reporter_id INTEGER NOT NULL,
        reporter_name TEXT NOT NULL,
        target_user_id INTEGER NOT NULL,
        target_user_name TEXT NOT NULL,
        reason TEXT NOT NULL,
        status TEXT DEFAULT 'open' CHECK(status IN ('open', 'resolved')),
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS messages (
        id SERIAL PRIMARY KEY,
        order_id INTEGER NOT NULL,
        sender_id INTEGER NOT NULL,
        sender_name TEXT NOT NULL,
        sender_role TEXT NOT NULL,
        receiver_id INTEGER NOT NULL,
        body TEXT NOT NULL,
        is_read INTEGER DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS user_blocks (
        id SERIAL PRIMARY KEY,
        blocker_id INTEGER NOT NULL,
        blocked_id INTEGER NOT NULL,
        reason TEXT DEFAULT '',
        created_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(blocker_id, blocked_id)
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS favorites (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL,
        order_id INTEGER NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(user_id, order_id)
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS private_notes (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL,
        target_type TEXT NOT NULL CHECK(target_type IN ('order', 'user')),
        target_id INTEGER NOT NULL,
        note TEXT NOT NULL,
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(user_id, target_type, target_id)
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS disputes (
        id SERIAL PRIMARY KEY,
        order_id INTEGER NOT NULL,
        agreement_code TEXT DEFAULT '',
        opened_by_id INTEGER NOT NULL,
        opened_by_name TEXT NOT NULL,
        against_user_id INTEGER NOT NULL,
        against_user_name TEXT NOT NULL,
        category TEXT NOT NULL,
        description TEXT NOT NULL,
        status TEXT DEFAULT 'mediation' CHECK(status IN ('mediation', 'admin_review', 'resolved')),
        resolution_note TEXT DEFAULT '',
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS online_sessions (
        user_id INTEGER PRIMARY KEY,
        last_seen TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS telegram_contacts (
        phone TEXT PRIMARY KEY,
        chat_id TEXT NOT NULL,
        updated_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS order_phone_views (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL,
        order_id INTEGER NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(user_id, order_id)
      )
    `);

    await pool.query(`
      INSERT INTO settings (key, value) VALUES ('support_phone', '+998 71 200 45 45')
      ON CONFLICT (key) DO NOTHING
    `);

    await seedCountriesAndCities({ query, run, get });

    const admin = await get(`SELECT * FROM users WHERE role = 'admin'`);
    if (!admin) {
      await run(
        `INSERT INTO users (full_name, phone, email, role, is_verified) VALUES (?, ?, ?, ?, ?)`,
        ['Bosh Administrator', '+998901234567', 'admin@isuzugo.uz', 'admin', 1]
      );
    }

    console.log('✅ PostgreSQL baza ulandi va jadvallar tayyor');
  };

  db = { query, run, get, transaction, initDB, pool };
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

  // SQLite da atomar tranzaksiya (serialize + BEGIN IMMEDIATE)
  let sqliteTxQueue = Promise.resolve();
  const transaction = (fn) => {
    const task = sqliteTxQueue.then(async () => {
      await run('BEGIN IMMEDIATE');
      try {
        const result = await fn({ query, run, get });
        await run('COMMIT');
        return result;
      } catch (err) {
        await run('ROLLBACK').catch(() => {});
        throw err;
      }
    });
    sqliteTxQueue = task.catch(() => {});
    return task;
  };

  const ensureSqliteCol = async (table, colDef) => {
    const colName = colDef.split(' ')[0];
    const cols = await query(`PRAGMA table_info(${table})`);
    if (!cols.some(c => c.name === colName)) {
      await run(`ALTER TABLE ${table} ADD COLUMN ${colDef}`);
    }
  };

  const initDB = async () => {
    await run(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        full_name TEXT NOT NULL,
        phone TEXT UNIQUE NOT NULL,
        email TEXT DEFAULT '',
        role TEXT NOT NULL CHECK(role IN ('broker', 'carrier', 'admin')),
        is_verified INTEGER DEFAULT 0,
        is_blocked INTEGER DEFAULT 0,
        telegram_chat_id TEXT DEFAULT '',
        truck_model TEXT DEFAULT '',
        truck_plate TEXT DEFAULT '',
        truck_capacity TEXT DEFAULT '',
        doc_status TEXT DEFAULT 'none',
        doc_info TEXT DEFAULT '',
        doc_image TEXT DEFAULT '',
        rating_avg REAL DEFAULT 0,
        rating_count INTEGER DEFAULT 0,
        blacklist_reason TEXT DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    const userCols = [
      "telegram_chat_id TEXT DEFAULT ''",
      "truck_model TEXT DEFAULT ''",
      "truck_plate TEXT DEFAULT ''",
      "truck_capacity TEXT DEFAULT ''",
      "doc_status TEXT DEFAULT 'none'",
      "doc_info TEXT DEFAULT ''",
      "doc_image TEXT DEFAULT ''",
      "rating_avg REAL DEFAULT 0",
      "rating_count INTEGER DEFAULT 0",
      "blacklist_reason TEXT DEFAULT ''",
      "keys_balance INTEGER DEFAULT 0",
      "ownership_type TEXT DEFAULT 'owner'",
      "truck_dimensions TEXT DEFAULT ''",
      "insurance_info TEXT DEFAULT ''",
      "license_info TEXT DEFAULT ''",
      "password_hash TEXT DEFAULT ''",
    ];
    for (const col of userCols) {
      await ensureSqliteCol('users', col);
    }

    await run(`DROP INDEX IF EXISTS idx_users_email_unique`);
    await run(`CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_unique ON users (LOWER(email)) WHERE email IS NOT NULL AND email <> ''`);

    await run(`
      CREATE TABLE IF NOT EXISTS otp_codes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT DEFAULT '',
        phone TEXT NOT NULL,
        code TEXT NOT NULL,
        role TEXT NOT NULL,
        full_name TEXT NOT NULL,
        expires_at INTEGER NOT NULL,
        is_used INTEGER DEFAULT 0,
        tg_sent INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await ensureSqliteCol('otp_codes', 'tg_sent INTEGER DEFAULT 0');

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
        status TEXT DEFAULT 'active',
        assigned_carrier_id INTEGER,
        assigned_carrier_name TEXT DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (broker_id) REFERENCES users(id)
      )
    `);
    await ensureSqliteCol('orders', 'assigned_carrier_id INTEGER');
    await ensureSqliteCol('orders', "assigned_carrier_name TEXT DEFAULT ''");
    await ensureSqliteCol('orders', 'expires_at INTEGER DEFAULT 0');
    await ensureSqliteCol('orders', "cargo_volume TEXT DEFAULT ''");
    await ensureSqliteCol('orders', "payment_terms TEXT DEFAULT ''");
    await ensureSqliteCol('orders', "loading_date TEXT DEFAULT ''");
    await ensureSqliteCol('orders', "agreement_code TEXT DEFAULT ''");
    await ensureSqliteCol('orders', "agreed_price TEXT DEFAULT ''");
    await ensureSqliteCol('orders', 'assigned_at DATETIME');
    await ensureSqliteCol('orders', 'from_country_id INTEGER');
    await ensureSqliteCol('orders', 'to_country_id INTEGER');
    await ensureSqliteCol('orders', 'from_city_id INTEGER');
    await ensureSqliteCol('orders', 'to_city_id INTEGER');
    await ensureSqliteCol('orders', "currency TEXT DEFAULT 'UZS'");

    await run(`
      CREATE TABLE IF NOT EXISTS countries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        code TEXT UNIQUE NOT NULL,
        name_uz TEXT NOT NULL,
        name_ru TEXT NOT NULL,
        name_en TEXT NOT NULL,
        phone_code TEXT NOT NULL,
        default_currency TEXT NOT NULL DEFAULT 'UZS',
        is_active INTEGER NOT NULL DEFAULT 1
      )
    `);

    await run(`
      CREATE TABLE IF NOT EXISTS cities (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        country_id INTEGER NOT NULL,
        name_uz TEXT NOT NULL,
        name_ru TEXT NOT NULL,
        name_en TEXT NOT NULL,
        is_active INTEGER NOT NULL DEFAULT 1,
        UNIQUE(country_id, name_uz),
        FOREIGN KEY (country_id) REFERENCES countries(id) ON DELETE CASCADE
      )
    `);

    await run(`
      CREATE TABLE IF NOT EXISTS order_bids (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id INTEGER NOT NULL,
        carrier_id INTEGER NOT NULL,
        carrier_name TEXT NOT NULL,
        carrier_phone TEXT NOT NULL,
        proposed_price TEXT DEFAULT '',
        note TEXT DEFAULT '',
        status TEXT DEFAULT 'pending' CHECK(status IN ('pending', 'accepted', 'rejected')),
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(order_id, carrier_id)
      )
    `);

    await run(`
      CREATE TABLE IF NOT EXISTS reviews (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id INTEGER NOT NULL,
        from_user_id INTEGER NOT NULL,
        from_user_name TEXT NOT NULL,
        to_user_id INTEGER NOT NULL,
        rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
        comment TEXT DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(order_id, from_user_id)
      )
    `);

    await run(`
      CREATE TABLE IF NOT EXISTS reports (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        reporter_id INTEGER NOT NULL,
        reporter_name TEXT NOT NULL,
        target_user_id INTEGER NOT NULL,
        target_user_name TEXT NOT NULL,
        reason TEXT NOT NULL,
        status TEXT DEFAULT 'open' CHECK(status IN ('open', 'resolved')),
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await run(`
      CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id INTEGER NOT NULL,
        sender_id INTEGER NOT NULL,
        sender_name TEXT NOT NULL,
        sender_role TEXT NOT NULL,
        receiver_id INTEGER NOT NULL,
        body TEXT NOT NULL,
        is_read INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await run(`
      CREATE TABLE IF NOT EXISTS user_blocks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        blocker_id INTEGER NOT NULL,
        blocked_id INTEGER NOT NULL,
        reason TEXT DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(blocker_id, blocked_id)
      )
    `);

    await run(`
      CREATE TABLE IF NOT EXISTS favorites (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        order_id INTEGER NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, order_id)
      )
    `);

    await run(`
      CREATE TABLE IF NOT EXISTS private_notes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        target_type TEXT NOT NULL CHECK(target_type IN ('order', 'user')),
        target_id INTEGER NOT NULL,
        note TEXT NOT NULL,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, target_type, target_id)
      )
    `);

    await run(`
      CREATE TABLE IF NOT EXISTS disputes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id INTEGER NOT NULL,
        agreement_code TEXT DEFAULT '',
        opened_by_id INTEGER NOT NULL,
        opened_by_name TEXT NOT NULL,
        against_user_id INTEGER NOT NULL,
        against_user_name TEXT NOT NULL,
        category TEXT NOT NULL,
        description TEXT NOT NULL,
        status TEXT DEFAULT 'mediation' CHECK(status IN ('mediation', 'admin_review', 'resolved')),
        resolution_note TEXT DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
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

    await run(`
      CREATE TABLE IF NOT EXISTS telegram_contacts (
        phone TEXT PRIMARY KEY,
        chat_id TEXT NOT NULL,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await run(`
      CREATE TABLE IF NOT EXISTS order_phone_views (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        order_id INTEGER NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, order_id)
      )
    `);

    const sp = await get(`SELECT value FROM settings WHERE key = 'support_phone'`);
    if (!sp) {
      await run(`INSERT INTO settings (key, value) VALUES ('support_phone', '+998 71 200 45 45')`);
    }

    await seedCountriesAndCities({ query, run, get });

    const admin = await get(`SELECT * FROM users WHERE role = 'admin'`);
    if (!admin) {
      await run(
        `INSERT INTO users (full_name, phone, email, role, is_verified) VALUES (?, ?, ?, ?, ?)`,
        ['Bosh Administrator', '+998901234567', 'admin@isuzugo.uz', 'admin', 1]
      );
    }

    console.log('✅ SQLite baza tayyor');
  };

  db = { query, run, get, transaction, initDB };
}

module.exports = db;
