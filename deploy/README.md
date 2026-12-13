# Deploying ATELIER.OS

The app has two parts: the front-end (Vite build in `dist/`) and the API (`server/`, Node 22.13+ with SQLite built in). Nginx serves the front-end and forwards `/api/` to the API, which listens on localhost only.

## Updating an existing server

```bash
./deploy/deploy.sh ubuntu@<server-ip>
```

This rebuilds both parts, uploads them to `/srv/texflow`, and restarts the API. The database in `/var/lib/texflow` is not touched.

## Setting up a new server (Ubuntu)

Run these on the server as a sudo user.

### 1. Packages and firewall

```bash
sudo apt update && sudo apt install -y nodejs nginx certbot fail2ban
sudo ufw default deny incoming && sudo ufw default allow outgoing
sudo ufw allow 22/tcp && sudo ufw allow 80/tcp && sudo ufw allow 443/tcp
sudo ufw --force enable
```

SSH must be key-only (`PasswordAuthentication no` in `/etc/ssh/sshd_config`), which is the Ubuntu default on EC2. fail2ban's `sshd` jail then blocks repeated failed logins. Restrict port 22 to your own address in the AWS security group as well.

Optional extra hardening: `sysctl-hardening.conf` (kernel and network settings) and `fail2ban-texflow.conf` (bans clients that keep hitting the web rate limits). Copy them to `/etc/sysctl.d/99-texflow-hardening.conf` and `/etc/fail2ban/jail.d/texflow-nginx.conf`, then run `sudo sysctl --system` and `sudo systemctl reload fail2ban`.

### 2. App user and directories

```bash
sudo useradd --system --home-dir /var/lib/texflow --shell /usr/sbin/nologin texflow
sudo mkdir -p /srv/texflow/server /srv/texflow/public /var/lib/texflow/backups /etc/texflow
sudo chown -R texflow:texflow /var/lib/texflow && sudo chmod 700 /var/lib/texflow
sudo mkdir -p /var/lib/atelier-os && sudo chown texflow:texflow /var/lib/atelier-os && sudo chmod 700 /var/lib/atelier-os
```

### 3. Install the app

From your own machine, with the repo checked out:

```bash
./deploy/deploy.sh ubuntu@<server-ip>
```

### 4. Services

Copy `texflow-api.service`, `texflow-backup.service` and `texflow-backup.timer` from this folder to `/etc/systemd/system/`, then:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now texflow-api texflow-backup.timer
```

### 5. First admin account

The password is read from the environment, never from the command line. Replace the placeholder with a password of at least 12 characters that is not a common password and does not contain the username or the site name.

```bash
sudo -u texflow env TEXFLOW_PASSWORD='<strong-password>' DB_PATH=/var/lib/texflow/texflow.db \
  node --disable-warning=ExperimentalWarning /srv/texflow/server/dist/cli.js create-user admin admin
```

Other commands: `list-users`, `reset-password <username>`. Day-to-day user management is done in the app's Users tab.

### 6. HTTPS

Point a hostname at the server, then:

```bash
sudo mkdir -p /var/www/html
sed 's/__DOMAIN__/<your-hostname>/g' deploy/nginx.conf | sudo tee /etc/nginx/sites-available/texflow >/dev/null
sudo cp deploy/nginx-rate.conf /etc/nginx/conf.d/texflow-rate.conf
sudo rm -f /etc/nginx/sites-enabled/default
sudo ln -sf /etc/nginx/sites-available/texflow /etc/nginx/sites-enabled/texflow
sudo systemctl reload nginx
sudo certbot certonly --webroot -w /var/www/html -d <your-hostname> --agree-tos --email <you@example.com>
sudo systemctl reload nginx
```

The certificate renews automatically. Add a hook so nginx reloads afterwards:

```bash
printf '#!/bin/sh\nsystemctl reload nginx\n' | sudo tee /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh
sudo chmod +x /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh
```

Until the certificate exists, comment out the `listen 443 ssl` block and the two `ssl_certificate*` lines, reload nginx, and add them back after certbot has run.

## Where things live

| Path | What |
|---|---|
| `/srv/texflow/public` | Front-end build, plus the API documentation page (`/api-docs`) and `/openapi.yaml` |
| `/srv/texflow/server` | API code and its dependencies |
| `/var/lib/texflow/texflow.db` | Database (SQLite) |
| `/var/lib/atelier-os/files` | Uploaded design files (previews, cut files, sources) |
| `/var/lib/texflow/backups` | Daily compressed backups, 14 days kept |
| `/etc/texflow/env` | Optional extra environment settings |

Logs: `journalctl -u texflow-api`.

## Backups

A timer copies the database to `/var/lib/texflow/backups` every night at about 03:15 and deletes copies older than 14 days. These backups are on the same disk as the database, so they do not survive losing the server. For protection against that, copy them to another location (for example an S3 bucket) on a regular basis.

## Demo data

An empty database is seeded once with the seven demo batches. The first admin can remove them from the footer link on the site ("Demo ma'lumotlarni o'chirish"). Set `SEED_DEMO=false` in `/etc/texflow/env` to start with an empty database instead.
