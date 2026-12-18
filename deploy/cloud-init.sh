#!/bin/bash
# Sets up a fresh Ubuntu 24.04 Lightsail server as the parish server. launch.ps1 / launch.sh fill in the
# __PLACEHOLDERS__ and hand this to Amazon as the server's start-up script; it runs once, as root.
set -euo pipefail
exec > /var/log/parish-setup.log 2>&1

API_DOMAIN="__API_DOMAIN__"
REPO="__REPO__"
BRANCH="__BRANCH__"

apt-get update
apt-get install -y python3 python3-venv git debian-keyring debian-archive-keyring apt-transport-https curl sqlite3
# Caddy gets and renews the HTTPS certificate by itself.
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
apt-get update && apt-get install -y caddy

useradd --system --home /var/lib/parish --create-home parish || true
git clone --depth 1 --branch "$BRANCH" "$REPO" /opt/parish
python3 -m venv /opt/parish/.venv
/opt/parish/.venv/bin/pip install --quiet waitress "psycopg[binary]"

cat > /etc/parish-server.env <<ENV
HOST=127.0.0.1
PORT=8000
DATABASE_URL=__DATABASE_URL__
SMTP_HOST=__SMTP_HOST__
SMTP_PORT=587
SMTP_USER=__SMTP_USER__
SMTP_PASSWORD=__SMTP_PASSWORD__
MAIL_FROM=__MAIL_FROM__
TURNSTILE_SECRET=__TURNSTILE_SECRET__
ENV
# Without a DATABASE_URL the server keeps everything in one SQLite file, backed up by Lightsail's snapshots.
sed -i 's|^DATABASE_URL=$|DATABASE_URL=sqlite:////var/lib/parish/parish.db|' /etc/parish-server.env
chmod 600 /etc/parish-server.env

cat > /etc/systemd/system/parish-server.service <<UNIT
[Unit]
Description=Parish server
After=network-online.target

[Service]
User=parish
WorkingDirectory=/opt/parish
EnvironmentFile=/etc/parish-server.env
ExecStart=/opt/parish/.venv/bin/python -m server
Restart=always
RestartSec=3
NoNewPrivileges=true
ProtectSystem=strict
ReadWritePaths=/var/lib/parish
PrivateTmp=true

[Install]
WantedBy=multi-user.target
UNIT

cat > /etc/caddy/Caddyfile <<CADDY
$API_DOMAIN {
  encode gzip
  reverse_proxy 127.0.0.1:8000
  header Strict-Transport-Security "max-age=31536000"
}
CADDY

# Admin commands with the server's settings: sudo parish-admin add-parish ... / add-account ... / nightly / mail
cat > /usr/local/bin/parish-admin <<'ADM'
#!/bin/bash
set -a; . /etc/parish-server.env; set +a
cd /opt/parish && exec sudo -E -u parish /opt/parish/.venv/bin/python -m server "$@"
ADM
chmod +x /usr/local/bin/parish-admin

# A small script to update the server to the latest code: sudo parish-update
cat > /usr/local/bin/parish-update <<'UPD'
#!/bin/bash
set -e
cd /opt/parish && git pull --ff-only && systemctl restart parish-server && echo "Updated and restarted."
UPD
chmod +x /usr/local/bin/parish-update

systemctl daemon-reload
systemctl enable --now parish-server
systemctl restart caddy
echo "Parish server is running."
