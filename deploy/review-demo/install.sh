#!/usr/bin/env bash
# Installs a Redmine demo server for App Store review with Podman Quadlets.
# Run as root on a fresh Ubuntu server, from this directory:
#   sudo ./install.sh redmine-demo.example.com
# Safe to re-run: secrets and data are kept.
set -euo pipefail

DOMAIN="${1:?usage: install.sh <domain>}"
HERE="$(cd "$(dirname "$0")" && pwd)"

echo "==> Installing Podman"
export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get install -y -q podman netavark aardvark-dns openssl
podman --version

echo "==> Writing config to /etc/redmine"
install -d -m 700 /etc/redmine
umask 077
if [ ! -f /etc/redmine/redmine.env ]; then
  db_password="$(openssl rand -hex 24)"
  cat > /etc/redmine/redmine.env <<EOF
POSTGRES_PASSWORD=${db_password}
REDMINE_DB_PASSWORD=${db_password}
# Plain SECRET_KEY_BASE (not REDMINE_…) so `podman exec rails …` sees it too.
SECRET_KEY_BASE=$(openssl rand -hex 64)
EOF
fi
if [ ! -f /etc/redmine/credentials.env ]; then
  cat > /etc/redmine/credentials.env <<EOF
ADMIN_PASSWORD=$(openssl rand -base64 24 | tr -dc 'A-Za-z0-9' | head -c 24)
REVIEW_PASSWORD=Review-$(openssl rand -hex 4)
EOF
fi
umask 022
sed "s/__DOMAIN__/${DOMAIN}/" "$HERE/Caddyfile" > /etc/redmine/Caddyfile

echo "==> Installing Quadlet units"
install -d /etc/containers/systemd
install -m 644 "$HERE"/quadlet/* /etc/containers/systemd/
systemctl daemon-reload

if command -v ufw >/dev/null && ufw status | grep -q "Status: active"; then
  ufw allow 80/tcp && ufw allow 443/tcp && ufw allow 443/udp
fi

echo "==> Starting containers (first start pulls images and runs migrations)"
systemctl start redmine-db.service
systemctl start redmine.service
systemctl start caddy.service

echo "==> Waiting for Redmine to answer"
for _ in $(seq 1 120); do
  if podman exec redmine ruby -rnet/http -e 'exit Net::HTTP.get_response(URI("http://localhost:3000/login")).code == "200"' 2>/dev/null; then
    break
  fi
  sleep 5
done

echo "==> Seeding demo data"
podman cp "$HERE/seed.rb" redmine:/tmp/seed.rb
podman exec --env-file /etc/redmine/credentials.env -e DOMAIN="$DOMAIN" redmine \
  bundle exec rails runner /tmp/seed.rb
