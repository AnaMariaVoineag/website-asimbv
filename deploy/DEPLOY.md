# Deploying asimbv.ro on Oracle Cloud

The whole site runs on one Always Free Oracle VM (currently `VM.Standard.E2.1.Micro`, Ubuntu 24.04, x86,
1 GB RAM) with Docker Compose:

| Container  | Role                                                                 | Reachable from internet |
|------------|----------------------------------------------------------------------|-------------------------|
| `caddy`    | HTTPS (Let's Encrypt), serves the built React app, proxies `/api/*`   | yes, ports 80/443       |
| `backend`  | ASP.NET Core API (Production mode, no Swagger)                        | no                      |
| `postgres` | PostgreSQL 16                                                         | no                      |

Files: `docker-compose.prod.yml`, `deploy/Caddyfile`, `deploy/Caddy.Dockerfile`, `deploy/env.prod.example`,
`deploy/setup-server.sh`, `deploy/backup.sh`, `.github/workflows/build-images.yml`.

## 0. Images (GitHub Actions)

The VM is too small to compile the site, so GitHub Actions builds the images on every push to `main` and
publishes them as `ghcr.io/anamariavoineag/asimbv-backend` and `ghcr.io/anamariavoineag/asimbv-web`.

After the first successful run (repository > Actions), make both packages public so the server can pull
them without a password: GitHub profile of the repository owner > Packages > `asimbv-backend` >
Package settings > Change visibility > Public (same for `asimbv-web`). They contain no secrets: those
only exist in the server's `.env`.

## 1. Connect to the VM

From PowerShell on your computer (`<IP>` = Public IP address of the instance in the Oracle console):

```powershell
# Once: Windows refuses keys that other users can read
icacls C:\Users\<you>\.ssh\asimbv\ssh-key-*.key /inheritance:r /grant:r "$($env:USERNAME):(R)"

ssh -i C:\Users\<you>\.ssh\asimbv\ssh-key-2026-11-30.key ubuntu@<IP>
```

Never commit the private key or put it in a synced folder.

## 2. Prepare the server (once)

```bash
git clone https://github.com/AnaMariaVoineag/website-asimbv.git
cd website-asimbv
SWAP_SIZE=4G bash deploy/setup-server.sh     # 4G on the 1 GB Micro VM, 2G is enough on bigger ones
exit          # log out and back in so the docker group applies
```

The script installs updates, automatic security updates, fail2ban and Docker, adds 2 GB of swap and
opens ports 80/443 in the VM firewall. The Oracle Security List must also allow TCP 22, 80, 443.

## 3. Configure secrets

```bash
cd ~/website-asimbv
cp deploy/env.prod.example .env
chmod 600 .env
openssl rand -hex 24      # run twice: one for POSTGRES_PASSWORD, one for ADMIN_PASSWORD
nano .env
```

Fill in `POSTGRES_PASSWORD`, `ADMIN_PASSWORD` and, for email notifications, `SMTP_APP_PASSWORD`
(a Gmail App password). Keep a copy of the passwords in a password manager.

## 4. First start, on the IP address

Before the domain points to the server, test over plain HTTP: in `.env` set `SITE_ADDRESS=":80"`, then

```bash
docker compose -f docker-compose.prod.yml pull
docker compose -f docker-compose.prod.yml up -d
docker compose -f docker-compose.prod.yml ps
```

Open `http://<IP>` and `http://<IP>/admin`.

## 5. Point the domain

At the registrar of asimbv.ro:

| Type    | Name  | Value       |
|---------|-------|-------------|
| `A`     | `@`   | `<IP>`      |
| `CNAME` | `www` | `asimbv.ro` |

Delete any other `A`/`AAAA`/`CNAME` records for `@` and `www` (for example the GitHub Pages ones) and
remove the custom domain in the GitHub Pages settings of the repository. Check with `dig +short asimbv.ro`
(it must print `<IP>`), then set `SITE_ADDRESS="asimbv.ro, www.asimbv.ro"` in `.env` and run

```bash
docker compose -f docker-compose.prod.yml up -d
```

Caddy gets the certificates by itself; `https://asimbv.ro` works within a minute.

## 6. Backups

```bash
chmod +x deploy/backup.sh
deploy/backup.sh                      # test once
crontab -e                            # add the line below
30 3 * * * /home/ubuntu/website-asimbv/deploy/backup.sh >> /home/ubuntu/backup.log 2>&1
```

Backups stay on the VM in `~/backups` for 14 days. From time to time copy them off the server:

```powershell
scp -i <key> -r ubuntu@<IP>:backups C:\Users\<you>\asimbv-backups
```

## Day to day

```bash
cd ~/website-asimbv
# deploy the latest main (wait until its GitHub Actions run is green)
git pull && docker compose -f docker-compose.prod.yml pull && docker compose -f docker-compose.prod.yml up -d
docker compose -f docker-compose.prod.yml logs -f --tail=100 backend   # logs
docker compose -f docker-compose.prod.yml exec postgres psql -U asimbv_user asimbv_db   # SQL console
```

Time-limited announcements (the teacher evaluation card on the home page and the `/feedback` link) are shown
only between `StartDate` and `EndDate` (both included, Romanian time) set under `Announcements` in
`backend/Backend/Backend/appsettings.json`. For a new period, change the dates (and the `Url` if it moved),
push to `main` and deploy as above. Check with `curl https://asimbv.ro/api/announcements/active`
(an announcement while it runs, nothing outside the period).

Restore a database backup:

```bash
docker compose -f docker-compose.prod.yml exec -T postgres \
  sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists' < ~/backups/asimbv-db-<date>.dump
```

## Security notes

- Only Caddy publishes ports. Do not add `ports:` to `postgres` or `backend`: Docker opens published ports
  to the internet even past the VM firewall.
- Adminer is not part of production. Use the `psql` command above instead.
- Stay within the Always Free limits (2 Micro VMs; Ampere A1: 2 OCPU / 12 GB in total) to keep the account free.

## Moving to Ampere A1 later

When an A1 instance becomes available: add `linux/arm64` to `platforms` in
`.github/workflows/build-images.yml`, prepare the new VM with steps 1-3, copy a backup over and restore it,
start the stack, then point the DNS `A` record to the new IP.
