#!/bin/bash
# IsuzuGo VPS (Ubuntu) Production Setup — Swap, PM2, Nginx (timeout 120s), Certbot SSL auto-renew, Backup
set -e

echo "1) 2GB Swap yoqish (RAM tugab sayt o'chmasligi uchun)..."
if [ ! -f /swapfile ]; then
  sudo fallocate -l 2G /swapfile
  sudo chmod 600 /swapfile
  sudo mkswap /swapfile
  sudo swapon /swapfile
  echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
fi

echo "2) PM2 o'rnatish, xotira limiti (400M) va reboot'dan keyin avtomatik yonish..."
npm install -g pm2
pm2 install pm2-logrotate
pm2 set pm2-logrotate:max_size 10M
pm2 set pm2-logrotate:retain 5
mkdir -p logs
pm2 start ecosystem.config.cjs
pm2 save
pm2 startup

echo "3) Nginx 502/504 xatolarining oldini olish uchun timeout sozlamalari:"
echo "   proxy_pass http://127.0.0.1:5000;"
echo "   proxy_connect_timeout 60s;"
echo "   proxy_send_timeout 120s;"
echo "   proxy_read_timeout 120s;"

echo "4) Certbot SSL auto-renew tekshirish:"
sudo certbot renew --dry-run || true

echo "Tayyor! 'df -h' va 'free -h' bilan disk va RAM ni kuzatishingiz mumkin."
