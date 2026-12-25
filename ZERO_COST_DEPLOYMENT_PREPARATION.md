# TrackItOut — Zero-Cost Deployment Preparation & Blocker Resolution Report

**Product**: TrackItOut — *Your Personal Life Copilot*  
**Intended Primary Repository**: `https://github.com/AbhinavS0201/TrackItOut.git`  
**Target Free Architecture**: Vercel Hobby (Frontend) + Render Free Web Service (Backend) + TiDB Cloud Starter (Database)  
**Budget Goal**: ₹0.00/month (Hobby / Personal Exploration Tier)  
**Status**: **BLOCKED FROM DEPLOYMENT — PREPARATION ONLY**  
**Gate Policy**: No cloud provisioning, no commits, no pushes, no live data migration without explicit approval.

---

## 1. GitHub Repository Audit & Synchronization Status

### A. Remote & Branch Topology
```text
origin      https://github.com/AbhinavS0201/Daily_Expense_Tracker.git (fetch & push)
trackitout  https://github.com/AbhinavS0201/TrackItOut.git (fetch & push)
* master    9e0568f [trackitout/master] chore: exclude development scratch scripts
```

### B. Remote Discrepancy & Sync Status
- **Which remote has the latest committed code?**
  - `trackitout` (`https://github.com/AbhinavS0201/TrackItOut.git`) is at commit `9e0568f` (`chore: exclude development scratch scripts`).
  - `origin` (`https://github.com/AbhinavS0201/Daily_Expense_Tracker.git`) is at commit `7145a45` (`feat(fitness): implement Phase 5 Fitness, Split Rotations & Scientific Energy Engine`).
  - `origin` is **missing commit `9e0568f`** and is 1 commit behind `trackitout`.
- **Does the TrackItOut remote contain all completed phases?**
  - **NO.** The remote `trackitout/master` only contains work up through Phase 5.
  - **Phases 6, 7, 8, and 9 exist EXCLUSIVELY in the local working directory and have NOT been committed or pushed.**
- **Is the old Daily_Expense_Tracker repository missing recent work?**
  - **YES.** It is missing commit `9e0568f` and all uncommitted code from Phases 6 through 9.

### C. Exact Uncommitted Changes Inventory

#### 1. Modified Tracked Files (34 files):
- **Configuration & Backend (4 files)**: `.gitignore`, `backend/server.js`, `backend/src/config/db.js`, `backend/src/middleware/auth.js`.
- **Frontend Core & Packaging (6 files)**: `frontend/package.json`, `frontend/package-lock.json`, `frontend/public/index.html`, `frontend/public/manifest.json`, `frontend/src/api/client.js`, `frontend/src/index.css`.
- **UI Components & Theme (8 files)**: `GlassBadge.jsx`, `GlassButton.jsx`, `GlassCard.jsx`, `GlassIconButton.jsx`, `GlassInput.jsx`, `GlassModal.jsx`, `GlassSelect.jsx`, `theme/colors.js`, `tailwind.config.js`.
- **Navigation & Layout (3 files)**: `AppLayout.jsx`, `Header.jsx`, `Sidebar.jsx`.
- **Pages (8 files)**: `AnalyticsPage.jsx`, `FinancePage.jsx`, `FitnessPage.jsx`, `HabitsPage.jsx`, `LoginPage.jsx`, `NutritionPage.jsx`, `OverviewPage.jsx`, `SettingsPage.jsx`.
- **Copilot Integration (5 files)**: `CopilotContext.jsx`, `CopilotChatPanel.jsx`, `CopilotFloatingTrigger.jsx`, `VoiceWaveform.jsx`, `TrackItOutApp.jsx`.

#### 2. Untracked Production Files (30 files):
- **Phase 7 Analytics Engines**: `backend/src/controllers/analyticsController.js`, `backend/src/routes/analyticsRoutes.js`, `backend/src/services/analyticsService.js`.
- **Phase 8 AI Copilot Engines**: `backend/src/controllers/copilotController.js`, `backend/src/routes/copilotRoutes.js`, `backend/src/services/copilotOfflineEngine.js`, `backend/src/services/copilotRAGService.js`, `backend/src/services/copilotToolRegistry.js`, `backend/src/services/copilotWorkflowEngine.js`, `backend/src/services/llm/` (`llmProvider.js`, `llmService.js`).
- **Phase 9 Production Security & Performance**: `backend/src/middleware/security.js`, `backend/src/middleware/rateLimiter.js`, `backend/database/migration_phase9_indexes.js`, `backend/database/rollback_phase9_indexes.js`.
- **Infrastructure & Routing**: `backend/Dockerfile`, `docker-compose.yml`, `render.yaml`, `backend/.env.example`, `frontend/.env.example`, `frontend/public/_redirects`, `frontend/vercel.json`.
- **Reusable Frontend Components**: `frontend/src/components/common/CommandPalette.jsx`, `frontend/src/components/common/ProgressRing.jsx`, `frontend/src/components/common/SkeletonLoader.jsx`.
- **Documentation**: `DATABASE_BACKUP_RESTORE.md`, `ENVIRONMENT_VARIABLES.md`, `FINAL_PRE_DEPLOYMENT_AUDIT.md`, `PHASE9_VERIFICATION_REPORT.md`, `PRODUCTION_DEPLOYMENT_GUIDE.md`, `PRODUCTION_SECURITY_AUDIT.md`, `ZERO_COST_DEPLOYMENT_PREPARATION.md`.

---

## 2. TiDB Compatibility & Database Verification

> [!CAUTION]
> **INTEGRATION VERIFICATION STATUS: NOT YET INTEGRATION-VERIFIED AGAINST LIVE TIDB CLOUD**  
> In accordance with strict rules against creating cloud resources or provisioning databases without approval, **no live TiDB Cloud Serverless instance was created or connected**.

### A. Isolated Synthetic Database Test Results
To verify SQL syntax, relational constraints, foreign keys, index structures, transactions, and analytics aggregations, a dedicated test script (`scratch/test_db_compatibility_isolated.js`) was executed against an ephemeral test database (`trackitout_compat_test`) on a local MySQL 8.0 engine.

```
================================================================
🧪 TRACKITOUT ISOLATED DATABASE COMPATIBILITY TEST SUITE
================================================================
  ✓ [PASS] Session timezone handles IST (+05:30) (session tz: SYSTEM, client parse: IST)
  ✓ [PASS] Server returns active timestamp in IST
  ✓ [PASS] All 13 relational tables created successfully
  ✓ [PASS] Verified all 12 composite indexes in information_schema.statistics
  ✓ [PASS] Orphan record referencing non-existent user correctly rejected with Foreign Key constraint violation
  ✓ [PASS] Deleting user safely cascades and purges child accounts and transactions
  ✓ [PASS] Atomic transaction successfully debited 3000 and credited 3000
  ✓ [PASS] Failed transaction rolled back completely; source account balance remained 7000
  ✓ [PASS] Category-wise spending aggregated correctly
  ✓ [PASS] Cashflow calculated: Income ₹50000, Expense ₹22000, Net ₹28000, Savings Rate 56.0%
  ✓ [PASS] User Bob cannot see User TestUser private transactions (Tenant Isolation PASS)
================================================================
🎉 ISOLATED DATABASE COMPATIBILITY SUITE: 11 / 11 PASSED (100%)
================================================================
```

### B. Analytical Compatibility Evaluation for TiDB
- **Data Types & Wire Protocol**: TiDB Serverless implements the MySQL 8.0 wire protocol on port `4000`. The schema relies on standard SQL types (`INT`, `DECIMAL(12,2)`, `VARCHAR`, `TIMESTAMP`, `ENUM`), which behave identically.
- **Foreign Key Support**: TiDB v6.6+ Serverless supports and enforces foreign key constraints (`ON DELETE CASCADE`).
- **Distributed Auto-Increment Behavior**: TiDB allocates auto-increment batches across distributed nodes. Generated IDs may exhibit numerical gaps. This has **zero code impact** on TrackItOut because IDs serve strictly as internal join keys.
- **SSL Requirement**: TiDB Cloud strictly requires TLS 1.2+ (`DB_SSL=true` in `backend/src/config/db.js`).
- **Pending Live Verification**: True integration status remains `NOT YET INTEGRATION-VERIFIED` until the user supplies a live TiDB test cluster connection string.

---

## 3. Realistic Free-Tier Limitations & Hosting Realities

No service on this stack should be described as "guaranteed production-grade" or "unlimited free". Each provider enforces distinct architectural and usage constraints:

### A. Render Free Web Service
- **Intended Use**: Hobby projects, personal staging, and prototype testing. **NOT suitable for reliable, SLA-backed production.**
- **Idle Sleep (Cold Starts)**: The web service automatically spins down (sleeps) after **15 minutes of inactivity**.
- **Wake-Up Latency**: When a sleeping service receives an incoming request, spinning up takes **50 to 70 seconds**. During this time, API requests will hang or potentially trigger gateway timeouts on mobile browsers.
- **Resource Caps**: 512 MB RAM and 0.1 shared CPU. Running memory-heavy operations (e.g. large Puppeteer tasks or massive queries) will trigger OOM container kills.
- **Monthly Quota**: 750 free instance hours per month (sufficient for only 1 continuous web service).

### B. Vercel Hobby
- **Intended Use**: Strictly personal, non-commercial hobby applications.
- **Terms of Service**: Commercial SaaS applications or monetized businesses are prohibited on the Hobby tier and require upgrading to Vercel Pro ($20/month per seat).
- **Edge Limits**: 100 GB monthly bandwidth, 100 serverless execution hours. Exceeding fair-use limits results in deployment suspension, not automated overages.

### C. TiDB Cloud Starter (Serverless)
- **Hard Free Allowance**: 5 GiB row storage and 50 million Request Units (RUs) per month.
- **Throttling & Denials**: If monthly RUs or storage quotas are exhausted, TiDB Cloud will throttle or reject queries with HTTP 429 / connection errors unless a credit card spending limit is configured.
- **Regional Latency**: Free clusters are typically hosted in AWS `ap-southeast-1` (Singapore) or `us-east-1` (N. Virginia). Render services must be co-located in the same region (e.g., Singapore) to avoid high cross-region query latency (>200ms roundtrip).

---

## 4. Fallback Database Evaluation Matrix

If TiDB Cloud Serverless integration encounters unexpected regional latency or query issues during live testing, the following alternatives exist:

| Feature / Criteria | TiDB Cloud Serverless | Railway MySQL Free Trial | Aiven for MySQL |
| :--- | :---: | :---: | :---: |
| **Pricing Model** | Permanent Free Tier | $5 Trial Credit Only | 30-Day $300 Credit Only |
| **Credit Card Required** | **NO** | YES (for verification) | YES (for trial account) |
| **Post-Trial Cost** | ₹0.00 (Hard Capped) | ~$3–$5 / month | ~$19 / month (~₹1,600) |
| **MySQL Architecture** | Distributed TiDB (MySQL 8.0) | Native MySQL 8.0 Container | Managed Native MySQL 8.0 |
| **Inadvertent Charge Risk**| **ZERO** (Queries throttle) | MEDIUM (Usage charges apply) | HIGH (Billed after trial expires) |
| **Suitability for TrackItOut**| **Primary Candidate** | Temporary Fallback Only | Unsuitable for zero-cost goal |

---

## 5. Deployment Blockers Inventory

Before initiating any cloud deployment, the following 4 blockers must be resolved:

```
[BLOCKER 1] Uncommitted Code: All Phase 6, 7, 8, and 9 changes exist only locally.
            Remote trackitout/master is currently at Phase 5 (commit 9e0568f).
[BLOCKER 2] Database Integration Unverified: TiDB Cloud Serverless has not been tested
            against a live remote cluster connection string.
[BLOCKER 3] Remote Target Alignment: Vercel and Render must be connected to the correct
            intended primary repository (https://github.com/AbhinavS0201/TrackItOut.git).
[BLOCKER 4] Cold-Start User Acceptance: User must acknowledge that Render Free will sleep
            after 15 minutes, resulting in a ~1-minute first-load delay.
```

---

## 6. Recommended Safe Next Steps (Gated)

1. **Step 1 — Local Git Commit Review (Awaiting User Command)**:
   - Stage and commit the 34 modified and 30 untracked Phase 6–9 production files to local `master`.
   - Message: `feat: implement TrackItOut Phases 6-9 (UI, Analytics, AI Copilot & Production Hardening)`.
2. **Step 2 — Push to Intended Remote (`trackitout`)**:
   - Push committed code cleanly to `https://github.com/AbhinavS0201/TrackItOut.git` (`trackitout/master`).
   - Leave `origin` untouched or mirror if explicitly desired.
3. **Step 3 — Provision TiDB Cloud Free Cluster (Manual User Action)**:
   - User signs up on `tidbcloud.com` (no payment details required), provisions a free Serverless cluster in Singapore (`ap-southeast-1`), and creates a blank database `trackitout`.
4. **Step 4 — Live Remote Integration Test**:
   - Run `node scratch/test_db_compatibility_isolated.js` against the live TiDB credentials to upgrade status from `NOT YET INTEGRATION-VERIFIED` to `VERIFIED ON LIVE TIDB`.
5. **Step 5 — Connect Hosting Platforms**:
   - Connect Vercel to `TrackItOut` (`frontend` root directory).
   - Connect Render to `TrackItOut` (`backend` root directory, Singapore region).
