# TrackItOut — Production Deployment Guide

> **Product**: TrackItOut — *Your Personal Life Copilot*  
> **Target Release**: Production v2.5  
> **Architecture**: Decoupled React PWA (Frontend) + Node.js/Express (API Backend) + Managed Cloud MySQL 8.0  

---

## 1. Production Architecture Overview

TrackItOut is architected as an enterprise-grade decoupled full-stack SaaS application:

```
[ User Browser / Mobile PWA ]
               │
               ▼  (HTTPS / TLS 1.3)
 ┌─────────────────────────────────────────────────────────┐
 │ Production Frontend Platform                            │
 │ (Vercel / Netlify / Cloudflare Pages)                  │
 │ • Static Assets (JS/CSS/HTML)                           │
 │ • Edge Caching & Global CDN                             │
 │ • SPA Client-Side Rewrites (/* -> /index.html)          │
 └────────────────────────────┬────────────────────────────┘
                              │ API Calls (JSON / HTTPS)
                              ▼
 ┌─────────────────────────────────────────────────────────┐
 │ Production Backend Container Platform                   │
 │ (Render / Railway / AWS ECS / Google Cloud Run)         │
 │ • Node.js 22 LTS + Express API Engine                   │
 │ • OWASP Security Headers & CORS Policy                  │
 │ • Sliding-Window Rate Limiters (Auth & Copilot)         │
 │ • Personal RAG & Agentic Workflow Engine                │
 └────────────────────────────┬────────────────────────────┘
                              │ TLS Encrypted (Port 3306)
                              ▼
 ┌─────────────────────────────────────────────────────────┐
 │ Managed Cloud MySQL Database                            │
 │ (Render Managed MySQL / AWS RDS / PlanetScale / Aiven)  │
 │ • InnoDB Storage Engine (utf8mb4_unicode_ci)            │
 │ • Multi-Tenant Partitioning (WHERE user_id = ?)         │
 │ • Automated Daily Snapshots & WAL Backups               │
 └─────────────────────────────────────────────────────────┘
```

---

## 2. Recommended Hosting Providers & Cost Estimates

To ensure maximum performance in India, high availability, and low total cost of ownership (TCO), we recommend:

### Option A: Modern Developer SaaS Tier (Recommended for Simplicity & Lowest Initial Cost)
- **Frontend**: **Vercel** or **Cloudflare Pages** (Hobby/Free tier — \$0/month).
  - Global edge CDN with India PoPs (Mumbai, Chennai, Hyderabad).
  - Automated continuous deployment via GitHub.
- **Backend**: **Render** (Starter Plan — \$7/month) or **Railway** (\$5/month).
  - Auto-restarting Docker container, managed SSL, zero DevOps overhead.
- **Database**: **Render Managed MySQL** or **Aiven for MySQL** (Free/Starter — \$7 to \$15/month).
  - Automated daily snapshots, automated patching, zero database maintenance.
- **Total Estimated Operating Cost**: **\$7 – \$15 / month** (or ₹600 – ₹1,250 / month).

### Option B: Cloud Native (AWS / Google Cloud)
- **Frontend**: AWS S3 + CloudFront (\$1–\$3/month).
- **Backend**: AWS App Runner or Google Cloud Run (\$5–\$12/month).
- **Database**: AWS RDS MySQL `db.t4g.micro` (\$14–\$18/month).
- **Total Estimated Operating Cost**: **\$20 – \$35 / month**.

---

## 3. Step-by-Step Deployment Instructions

### Step 1: Provision the Managed MySQL Database
1. Create a MySQL 8.0 instance on your chosen managed cloud provider (e.g. Render, AWS RDS, or Aiven).
2. Note the connection credentials:
   - Host (e.g. `dpg-xxxx.singapore-postgres.render.com`)
   - Port (Default: `3306`)
   - Database Name: `expense_tracker`
   - User: `trackitout_admin`
   - Password: `[Secure_Generated_Password]`
   - SSL: Require SSL (`DB_SSL=true`)
3. Connect using MySQL Workbench or CLI and run initialization migrations in order:
   ```bash
   node backend/database/migration_phase3.js
   node backend/database/migration_phase4.js
   node backend/database/migration_phase5.js
   node backend/database/migration_phase9_indexes.js
   ```

### Step 2: Deploy the Backend API
#### Using Render Blueprint (`render.yaml`):
1. Connect your repository to Render.
2. Select **New > Blueprint** and choose `render.yaml`.
3. Configure secret environment variables in the Render Dashboard:
   - `JWT_SECRET`: Generate a random 64-character hex string.
   - `CORS_ORIGIN`: Set to your production frontend URL (e.g. `https://trackitout.vercel.app`).
   - `GEMINI_API_KEY`: *(Optional)* Your Google Gemini API key.
4. Deploy the service. Verify deployment via:
   ```bash
   curl -i https://your-backend-url.onrender.com/health
   ```
   Confirm response: `{"status":"healthy","database":{"status":"connected"}}`.

#### Using Docker Container:
```bash
docker build -t trackitout-backend ./backend
docker run -d -p 4000:4000 --env-file ./backend/.env trackitout-backend
```

### Step 3: Deploy the Frontend PWA
#### Using Vercel:
1. Import repository on [Vercel](https://vercel.com).
2. Set **Root Directory** to `frontend`.
3. Set **Framework Preset** to `Create React App`.
4. Configure Build Command: `npm run build`.
5. Configure Environment Variables:
   - `REACT_APP_API_URL`: `https://your-backend-url.onrender.com`
6. Click **Deploy**. Vercel will build and distribute to edge nodes globally.

---

## 4. Post-Deployment Verification Checklist

- [ ] `GET /health` returns HTTP 200 with database latency < 50ms.
- [ ] HTTPS is enforced with valid SSL/TLS certificate.
- [ ] User login and registration work with JWT token stored securely in localStorage.
- [ ] Finance ledger displays user balance with internal transfers excluded.
- [ ] Nutrition catalog loads 8 food items (5 Verified, 3 Unverified).
- [ ] Fitness rotation split displays Routine A/B/C/D.
- [ ] Copilot chat answers queries and opens confirmation cards before logging actions.
- [ ] Direct page refresh on `/analytics` or `/fitness` routes properly via SPA rewrite rules (`_redirects` / `vercel.json`).
- [ ] PWA installation prompt appears in Chrome and Safari.
