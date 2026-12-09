# ASIMBv Website - Docker Compose Setup Guide

Full-stack application for the Association of Students in Computer Science and Mathematics Brasov (ASIMBv), composed of:
- **`react-frontend`**: React 19 + Vite frontend (with Hot Module Replacement / live-reload support).
- **`aspnet-backend`**: ASP.NET Core Web API (.NET 10).
- **`postgres`**: PostgreSQL 16 relational database.
- **`adminer`**: Lightweight web-based database management tool.

---

## 🚀 Quick Start in 3 Steps

### Step 1: Prepare Environment Variables
Copy the template configuration file `.env.example` into a new `.env` file:

```bash
cp .env.example .env
```
*(Optionally adjust ports or passwords in `.env` if needed).*

**Admin dashboard.** Contact messages, events, partners and newsletter subscribers are managed at
[http://localhost:5173/admin](http://localhost:5173/admin). Sign in with `ADMIN_EMAIL` (asociatiainfomatebv@gmail.com)
and the password you put in `ADMIN_PASSWORD` in `.env` (at least 12 characters; not the Gmail password).
While `ADMIN_PASSWORD` is empty, admin login is disabled.

When running the backend without Docker (`dotnet run`), set the password with user-secrets instead:

```bash
cd backend/Backend/Backend
dotnet user-secrets init
dotnet user-secrets set "Admin:Password" "<your password>"
```

The admin API is also usable directly: `POST /api/admin/sessions` with `{ "email", "password" }` creates a
session whose token is valid for 12 hours, sent as `Authorization: Bearer <token>`:

```bash
TOKEN=$(curl -s -X POST http://localhost:5197/api/admin/sessions -H "Content-Type: application/json" \
  -d '{"email":"asociatiainfomatebv@gmail.com","password":"<your password>"}' | jq -r .token)
curl -H "Authorization: Bearer $TOKEN" http://localhost:5197/api/admin/messages
```

**API conventions.** Page URLs are Romanian (`/evenimente`, `/evenimente/12`); API URLs are English
(`/api/events`). Every API error is `application/problem+json` with a stable `code`. The rules every endpoint
follows are in [docs/api/REST-API-Audit-and-Fix-Plan.md](docs/api/REST-API-Audit-and-Fix-Plan.md) (section 3),
the theory behind them in [docs/api/REST-API-Principles.md](docs/api/REST-API-Principles.md), and the
contract in [docs/api/openapi.json](docs/api/openapi.json). Check a running backend against it with:

```bash
BASE_URL=http://localhost:5197 ADMIN_EMAIL=... ADMIN_PASSWORD=... node qa/api-contract-test.mjs
```

---

### Step 2: Start Containers with Docker Compose
Build the images and start all services in detached mode:

```bash
docker compose up --build -d
```

To stream container logs in real time:
```bash
docker compose logs -f
```

---

### Step 3: Access Services in Your Browser

Once the containers are up and healthy, access each service:

| Service | URL / Port | Details & Credentials |
|---|---|---|
| **Frontend (React + Vite)** | [http://localhost:5173](http://localhost:5173) | Web interface (live-reload enabled) |
| **Backend API (Swagger)** | [http://localhost:5197/swagger](http://localhost:5197/swagger) | Interactive API documentation |
| **Adminer (Database UI)** | [http://localhost:8080](http://localhost:8080) | **System:** `PostgreSQL`<br>**Server:** `postgres`<br>**Username:** `asimbv_user`<br>**Password:** `asimbv_secret_password_2026`<br>**Database:** `asimbv_db` |
| **PostgreSQL 16** | `localhost:5432` | Exposed port for external SQL clients (DBeaver, DataGrip, etc.) |

---

## 🛠️ Common Commands

* **Stop all services:**
  ```bash
  docker compose down
  ```
* **Stop all services and remove persistent database volumes:**
  ```bash
  docker compose down -v
  ```
* **Restart a specific service (e.g., frontend):**
  ```bash
  docker compose restart react-frontend
  ```
* **Check container status:**
  ```bash
  docker compose ps
  ```

---

## 💻 Local Development (Without Docker)
If you prefer running services directly on your host machine without Docker, the backend automatically falls back to **SQLite**:
- **Backend:** `dotnet run --project backend/Backend/Backend/Backend.csproj --launch-profile http` (port `5197`)
- **Frontend:** `cd frontend && npm run dev` (port `5173`)


---

## 🌐 Production (asimbv.ro)

The live site runs on an Oracle Cloud Always Free VM, behind Caddy (automatic HTTPS), with DNS on Cloudflare.
Everything is containerised with `docker-compose.prod.yml`: **Caddy** (serves the built React app and proxies `/api/*`),
the **ASP.NET backend** and **PostgreSQL**. Only Caddy exposes ports 80/443.

Full server guide (first setup, DNS, backups, security): [`deploy/DEPLOY.md`](deploy/DEPLOY.md).

### How a change reaches production

```
edit code -> test locally -> commit + push to main -> GitHub Actions builds images -> pull + restart on the server
```

1. **Develop and test locally** (see Quick Start above, or Local Development without Docker).
2. **Commit and push to `main`.** The workflow `.github/workflows/build-images.yml` builds two images and pushes them to
   GitHub Container Registry (`ghcr.io`): `asimbv-backend` (from `backend/Dockerfile`) and `asimbv-web`
   (from `deploy/Caddy.Dockerfile`, which builds the React app). The server never builds anything, it only pulls.
3. **Wait for the green check** in the repository's **Actions** tab (usually 2-5 minutes). If the run is red, nothing new is deployed.
4. **Deploy on the server** (SSH, see below):

   ```bash
   cd ~/website-asimbv
   git pull        # only needed if docker-compose.prod.yml or deploy/ files changed
   docker compose -f docker-compose.prod.yml pull
   docker compose -f docker-compose.prod.yml up -d
   ```

5. **Hard refresh** the site (Ctrl+Shift+R) to bypass the browser cache.

Frontend-only changes (texts in `frontend/src/dictionaries`, components, CSS) need no backend work: the same flow applies and
only the `web` image actually changes. Compose recreates only containers whose image changed, so the database is not touched.

### Connecting to the server

```powershell
ssh -i <path-to-your-private-key> ubuntu@92.6.168.141
```

The private key is shared only with the IT lead, never commit it. To grant someone else access, add their public key to
`~/.ssh/authorized_keys` on the server.

### Useful server commands

Run them from `~/website-asimbv`:

```bash
docker compose -f docker-compose.prod.yml ps                 # status of the containers
docker compose -f docker-compose.prod.yml logs -f backend    # live backend logs (also: caddy, postgres)
docker compose -f docker-compose.prod.yml restart backend    # restart one service
```

### Configuration and secrets

* Secrets (database password, admin password, SMTP app password) live **only** in `.env` on the server, never in git.
  Template: `deploy/env.prod.example`. After editing `.env`, run `docker compose -f docker-compose.prod.yml up -d`.
* Non-secret settings live in `backend/Backend/Backend/appsettings.json`; changing them requires a normal deploy (steps above).

### Time-limited announcement (teacher evaluation card)

The homepage card and the `/feedback` link are shown only while an announcement is active. The period and link are in
`appsettings.json`, section `Announcements:TeacherEvaluation` (`StartDate`, `EndDate` as `yyyy-MM-dd`, inclusive, Romanian time, and `Url`).
The frontend calls `GET /api/announcements/active` (200 with JSON while active, 204 otherwise) and `/feedback` redirects
to the home page outside the period. To change the dates: edit `appsettings.json`, push, wait for the green check, deploy. The
response is cached for up to 5 minutes.

### Newsletter

* New subscribers get a welcome email automatically. Every email is sent from the association's Gmail account through
  an App Password stored as `SMTP_APP_PASSWORD` in the server's `.env` (without it, nothing is sent and the backend logs `SMTP not configured`).
* To announce an event: admin dashboard -> Evenimente -> open the event (or the envelope icon in the list) -> **Trimite newsletter**.
  The dialog shows a live preview built from the saved event (title, date, short description, first image, sign-up link),
  lets you edit the subject and intro, send a test to the admin address, then send to every active subscriber.
* Emails go out one by one in the background, each with the subscriber's own unsubscribe link. Gmail allows about
  500 emails a day per account. A backend restart stops a newsletter that is still being sent.

### Photos

The site runs on a small server (1 GB RAM, 50 Mbps), so keep images light: WebP, up to about 2000 px on the long side,
a few hundred KB each. Photos uploaded from the admin dashboard are converted to WebP in the browser automatically
(logos and GIFs are left as they are). Photos added by hand to `frontend/public/poze_evenimente` should be converted
first (for example with `cwebp -q 82 in.png -o out.webp` or any image tool). The uncompressed originals of the first
batch are kept locally in `_poze_originale/` (not in git).

### Backups

`deploy/backup.sh` dumps the database and the uploads folder daily (cron, 03:30, last 14 days kept). Details and restore steps: `deploy/DEPLOY.md`.

### Rolling back

Every build is also tagged with the commit SHA. To go back, set `BACKEND_IMAGE` / `WEB_IMAGE` in the server's `.env`
to `ghcr.io/anamariavoineag/asimbv-backend:<sha>` / `ghcr.io/anamariavoineag/asimbv-web:<sha>` and run `docker compose -f docker-compose.prod.yml up -d`.
Remove those lines to return to `latest`.
