# TrackItOut — Environment Variables & Configuration Dictionary

This document provides a comprehensive specification of all environment variables used across the TrackItOut production ecosystem.

> [!IMPORTANT]
> **Strict Secret Hygiene**: Never commit `.env` or production secrets to Git. Always configure these via your cloud hosting provider dashboard (e.g. Render Dashboard, Vercel Project Settings) or via a secret management service (AWS Secrets Manager, GCP Secret Manager, Doppler).

---

## 1. Backend Environment Variables (`backend/.env`)

| Variable | Required in Prod | Sensitivity | Default / Dev Value | Production Example | Description & Constraints |
| :--- | :---: | :---: | :--- | :--- | :--- |
| `NODE_ENV` | **Yes** | Low | `development` | `production` | Controls Express error sanitization, stack traces, secure cookies, and HSTS enforcement. Must be set to `production`. |
| `PORT` | No | Low | `5000` | `10000` (Render default) | The port Express listens on. In containerized environments, assigned by host. |
| `DB_HOST` | **Yes** | Medium | `localhost` | `dpg-xxxx.singapore-postgres.render.com` | Hostname or IP of the MySQL database instance. |
| `DB_PORT` | No | Low | `3306` | `3306` | Port for MySQL connection. |
| `DB_USER` | **Yes** | High | `root` | `trackitout_admin` | Database username with least-privilege permissions. |
| `DB_PASSWORD` | **Yes** | **Critical** | *(local pass)* | `u8#9K$mZ2!vL90@q` | Secure random password for the database user. |
| `DB_NAME` | **Yes** | Low | `expense_tracker` | `trackitout_prod` | Target relational database name. |
| `DB_CONNECTION_LIMIT` | No | Low | `10` | `15` | Max pooled connections. Tuned for Render/PlanetScale tier limits. |
| `DB_SSL` | No | Low | `false` | `true` | Set to `true` when connecting to cloud-managed MySQL requiring TLS. |
| `JWT_SECRET` | **Yes** | **Critical** | *(dev secret)* | *(64-character random hex)* | Secret key used for signing and verifying JSON Web Tokens (HMAC-SHA256). Generate with `openssl rand -hex 32`. |
| `JWT_EXPIRES_IN` | No | Low | `7d` | `7d` | Lifespan of user session token (e.g. `24h`, `7d`). |
| `CORS_ORIGIN` | **Yes** | Medium | `http://localhost:3000` | `https://trackitout.app,https://trackitout-web.vercel.app` | Comma-separated list of allowed origin URLs for browser API requests. Wildcard `*` is strictly forbidden in production. |
| `AI_PROVIDER` | No | Low | `gemini` | `gemini` or `openai` | Default LLM provider for the agentic Copilot. |
| `GEMINI_API_KEY` | Conditional | **Critical** | *(empty)* | `AIzaSy...` | Required if `AI_PROVIDER=gemini`. Used for Gemini 1.5 Flash natural language and multi-intent parsing. |
| `OPENAI_API_KEY` | Conditional | **Critical** | *(empty)* | `sk-proj-...` | Required if `AI_PROVIDER=openai`. Used for GPT-4o-mini structured outputs. |

---

## 2. Frontend Environment Variables (`frontend/.env`)

All Create-React-App frontend variables must be prefixed with `REACT_APP_` to be embedded during the production build step.

| Variable | Required in Prod | Sensitivity | Default / Dev Value | Production Example | Description & Constraints |
| :--- | :---: | :---: | :--- | :--- | :--- |
| `REACT_APP_API_URL` | **Yes** | Low | `http://localhost:5000` | `https://api.trackitout.app` | Base URL for all backend REST and Copilot endpoints. If omitted in production, the client auto-falls back to current origin `window.location.origin`. |
| `GENERATE_SOURCEMAP` | No | Low | `true` | `false` | Set to `false` in production builds to prevent public exposure of source code in browser DevTools. |

---

## 3. How to Generate Production Secrets

To generate cryptographically secure keys for `JWT_SECRET` and `DB_PASSWORD`, execute the following in your terminal:

```bash
# Generate a 64-character hex string for JWT_SECRET
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# Generate an alphanumeric password for DB_PASSWORD
node -e "console.log(require('crypto').randomBytes(16).toString('base64').replace(/[^a-zA-Z0-9]/g, ''))"
```

---

## 4. Verification Check Before Launch

Before deploying, verify all values using this checklist:

1. [ ] `NODE_ENV` is set to `production`.
2. [ ] `CORS_ORIGIN` does NOT contain `*` or `localhost`.
3. [ ] `JWT_SECRET` has at least 32 bytes of high-entropy randomness.
4. [ ] `DB_PASSWORD` is strong and unique.
5. [ ] `REACT_APP_API_URL` points to the live HTTPS backend domain.
6. [ ] No API keys or secrets exist in any `.env.example` or committed Git files.
