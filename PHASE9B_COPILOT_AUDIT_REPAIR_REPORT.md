# TrackItOut — Phase 9: AI Copilot Comprehensive Audit, Repair & Reliability Report

**Date**: December 23, 2026  
**Scope**: Complete Backend & Frontend Copilot Pipeline Repair (`FoodResolverService`, `CopilotToolRegistry`, `CopilotOfflineEngine`, `CopilotRAGService`, `LLMService`, `CopilotContext`, `CopilotChatPanel`)  
**Status**: **REPAIRED & VERIFIED**

---

## 1. Existing Architecture Findings

1. **LLM Gateway (`backend/src/services/llm/llmProvider.js`, `llmService.js`)**: Configured to reach Google Gemini (`gemini-3.5-flash-lite`) via REST `v1beta/generateContent` with `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` alternatives and `CopilotOfflineEngine` fallback.
2. **Tool Registry (`backend/src/services/copilotToolRegistry.js`)**: Exposed 11 tools (`query_*` and `stage_*`) plus `POST /api/v1/copilot/confirm`.
3. **Nutrition Calculation Engine (`backend/src/services/nutritionCalculator.js`, `nutritionService.js`)**: Existing deterministic scaling engine supporting `per_100g`, `per_100ml`, and `per_serving` with `NULL`-preservation was already solid for manual UI logging, **but the AI Copilot bypassed it completely**.

---

## 2. Confirmed Root Causes

| Reported Bug / Symptom | Actual Root Cause in Codebase |
| :--- | :--- |
| **75g Pintola Oats returned 15g, 19.5g, or missing values; 75g & 150g missing macros individually; 200ml milk inconsistent protein** | `stage_meal_log` in `copilotToolRegistry.js` trusted optional LLM-supplied `calories`/`protein`/`carbs`/`fats` (`Number(it.calories) \|\| 0`) instead of querying `food_products` or invoking `nutritionCalculator.calculateItemNutrients()`. |
| **Confirming Copilot meal failed or lost items** | `copilotToolRegistry.js` called `nutritionService.logMeal(userId, { date, meal_type, items, notes })`, passing an object where `logMeal(userId, date, mealType, items, ...)` expected positional arguments. |
| **71.1g P, 61.2g C, 20.4g F displayed 630 kcal (~713 kcal expected)** | LLM-estimated numbers passed straight through without validating `4P + 4C + 9F` energy consistency. |
| **Adding 30g AS-IT-IS Soy Protein Isolate merged previous food items & altered their macros** | `CopilotContext.jsx` passed historical meal messages without structured `pendingAction` state, lacked `new` vs `append` vs `edit` intent isolation, and allowed the LLM to regenerate and mutate previously mentioned items. |
| **Confirm & Save remained enabled when nutrition info was missing** | `CopilotChatPanel.jsx` had no `disabled` condition for unresolved entries, and `executeConfirmedAction` lacked independent field validation for `Meal` payloads and `actionId` idempotency. |
| **Zero-value macros displayed as `—g` instead of `0 g`** | `CopilotChatPanel.jsx` used `{msg.action.total_carbs \|\| '—'}g`; JavaScript evaluates `0 \|\| '—'` to `'—'`. |
| **Unverified/incomplete entries claimed "Verified against business logic"** | Static footer text in `CopilotChatPanel.jsx` was hardcoded without checking `verification_status` or `isValid`. |
| **Silent fallback masking & RAG property mismatch** | `copilotRAGService.js` & `query_nutrition` read `dailyNutrition.summary` (actual key is `dailyNutrition.totals`); `copilotOfflineEngine.js` had a hardcoded `78%` habit consistency score and ignored fractional liters (`"half a litre"`); `executeConfirmedAction` (Finance) inserted `transactions` without updating `accounts.current_balance`; Fitness silently defaulted unrecognized exercises to `exercise_id = 2` (Flat Bench Press). |

---

## 3. Files Modified & Created

### Backend
- **Created** [backend/src/services/foodResolverService.js](file:///d:/OneDrive/Desktop/Daily_Expense_Tracker-main/backend/src/services/foodResolverService.js) — 6-tier catalog/alias/brand/preparation resolver, unit normalization, `checkMacroCalorieConsistency`, and strict null preservation.
- **Created** [backend/src/services/copilotDiagnostics.js](file:///d:/OneDrive/Desktop/Daily_Expense_Tracker-main/backend/src/services/copilotDiagnostics.js) — Dev-only request diagnostics (`requestId`, `provider`, `model`, `apiAttempted`, `apiSuccess`, `fallbackUsed`, `fallbackReason`, `foodMatches`, `validationOutcome`, `latencyMs`) with key/token redaction.
- **Created** [backend/database/migration_phase9b_copilot_foods.js](file:///d:/OneDrive/Desktop/Daily_Expense_Tracker-main/backend/database/migration_phase9b_copilot_foods.js) — Non-destructive idempotent seed migration adding USDA Boiled Egg, IFCT Toned Cow Milk, USDA Black Coffee (Unsweetened), and AS-IT-IS Soy Protein Isolate packaging entry (`seed_key` guarded).
- **Modified** [backend/src/services/copilotToolRegistry.js](file:///d:/OneDrive/Desktop/Daily_Expense_Tracker-main/backend/src/services/copilotToolRegistry.js) — Deterministic catalog staging, pending item locking on append/edit, exercise catalog resolution, `nutritionService.logMeal` positional fix, `accounts.current_balance` atomic updates, duplicate transaction & `actionId` idempotency guards, independent `validateConfirmedPayload` on `/confirm`.
- **Modified** [backend/src/services/llm/llmService.js](file:///d:/OneDrive/Desktop/Daily_Expense_Tracker-main/backend/src/services/llm/llmService.js) — History isolation (`buildSafeHistory`), explicit `pendingAction` grounding, non-silent provider error reporting, and dev diagnostics.
- **Modified** [backend/src/services/llm/llmProvider.js](file:///d:/OneDrive/Desktop/Daily_Expense_Tracker-main/backend/src/services/llm/llmProvider.js) — Gemini schema sanitization (numeric `enum`), multi-part `functionCall` scanning, default `gemini-3.5-flash-lite`.
- **Modified** [backend/src/services/copilotOfflineEngine.js](file:///d:/OneDrive/Desktop/Daily_Expense_Tracker-main/backend/src/services/copilotOfflineEngine.js) — Multi-item meal parsing routed through `FoodResolverService`, hydration fraction/glass/bottle parsing, real habit consistency score, pending cancel/append/edit support.
- **Modified** [backend/src/services/copilotRAGService.js](file:///d:/OneDrive/Desktop/Daily_Expense_Tracker-main/backend/src/services/copilotRAGService.js) — Fixed `dailyNutrition.totals` & `fitnessOverview.sessions`, real habit consistency, catalog food list injection.
- **Modified** [backend/src/controllers/copilotController.js](file:///d:/OneDrive/Desktop/Daily_Expense_Tracker-main/backend/src/controllers/copilotController.js) — Forwards `pendingAction`; returns HTTP `400` (`VALIDATION_ERROR`) / `409` (`DUPLICATE_CONFIRMATION` / `DUPLICATE_TRANSACTION`).

### Frontend
- **Modified** [frontend/src/context/CopilotContext.jsx](file:///d:/OneDrive/Desktop/Daily_Expense_Tracker-main/frontend/src/context/CopilotContext.jsx) — Tracks `pendingAction` lifecycle (`pending` -> `confirmed` / `cancelled` / `superseded`), blocks double confirmation, stores dev diagnostics.
- **Modified** [frontend/src/components/copilot/CopilotChatPanel.jsx](file:///d:/OneDrive/Desktop/Daily_Expense_Tracker-main/frontend/src/components/copilot/CopilotChatPanel.jsx) — Explicit `formatNutrientValue` (`0 g` vs `Not available`), per-item source badges, macro consistency warnings, validation error banners, disabled `Confirm & Save` for invalid/non-pending cards, dev diagnostics toggle.

---

## 4. Database Changes

Non-destructive seed migration `migration_phase9b_copilot_foods.js` added 4 reference rows into `food_products` (preserving all existing 8 catalog items and all user records):
- `seed_boiled_egg_usda` (`Verified`, USDA FoodData Central)
- `seed_toned_milk_ifct` (`Verified`, IFCT / FSSAI)
- `seed_black_coffee_usda` (`Verified`, USDA FoodData Central — `0.00 g` carbs/fats/fiber)
- `seed_asitis_soy_isolate` (`Unverified`, AS-IT-IS Nutrition Packaging Declaration)

---

## 5. Before-and-After Execution Flow

- **Before**: User input → LLM guessed food names & macros freely from polluted history → `stage_meal_log` bypassed DB catalog (`|| 0`) → `CopilotChatPanel` hid `0` as `—g` & allowed confirming invalid entries → `POST /confirm` called `nutritionService.logMeal` with invalid object args.
- **After**: User input + active `pendingAction` (if pending) → LLM/NLU extracts food names, brands, prep state, qty, unit, & operation (`new` / `append` / `edit`) → `FoodResolverService` resolves against verified catalog + `nutritionCalculator.calculateItemNutrients()` + consistency check → UI displays `0 g` vs `Not available`, exact source badges, & disables confirmation when invalid → Backend `POST /confirm` enforces idempotency (`actionId`) and independently re-validates before calling `nutritionService.logMeal(userId, date, mealType, items, 0, notes)`.

---

## 6. Automated & Live Verification Results

| Test Suite | Result | Details |
| :--- | :---: | :--- |
| `scratch/test_phase9b_copilot_reliability.js` | **37 / 37 PASSED (100%)** | Tested 150 ml black coffee (`0 g` carbs/fats), 75 g & 150 g Pintola Oats (`18.75 g` -> `37.5 g` exact doubling), repeated 200 ml milk consistency (`6.4 g P`), 3 boiled eggs + oats + milk (`44.1 g P, 643 kcal`), standalone 30 g AS-IT-IS Soy Isolate (no item bleed), pending append/edit locking, cancel, raw (`22.5 g P`) vs roasted (`31.02 g P`) chicken, unknown food (`400` reject), missing qty, invalid `ml` density unit, `71.1/61.2/20.4 vs 630` consistency flag, duplicate `actionId` (`409`), half-litre water (`500 ml`), Telugu-English mixed, Finance balance decrement, Fitness exercise validation, cross-tenant isolation, 503 outage diagnostics, and **live Gemini (`gemini-3.5-flash-lite`) catalog resolution (`18.75 g P, 294 kcal`)**. |
| `scratch/test_phase9b_copilot_browser.js` | **8 / 8 PASSED (100%)** | Verified compiled React bundle in headless Chrome: `0 g` vs `—g`, `Verified Catalog` badge, `294 kcal / 18.8 g P` + `Unverified Label`, `Not available` + disabled `Confirm & Save` on unknown foods. |
| `npm --prefix frontend run build` | **COMPILED (Exit 0)** | Clean production bundle (`main.efe7fec0.js`). |
| `scratch/test_phase9_production_readiness.js` | **28 / 28 PASSED (100%)** | Security headers, rate limiting, indexes, healthchecks, PWA manifests. |
| `scratch/test_phase7_backend_analytics.js` | **22 / 22 PASSED (100%)** | Cross-domain analytics, transfer exclusion, target compliance. |
| `scratch/test_phase5_backend_integration.js` | **1 failed check (stale fixture)** | Failed `Finance Account 1 balance === ₹80,800.00` only because User 1's live DB balance changed earlier during manual testing; untouched as required. |

---

## 7. Remaining Limitations & Manual Verification

1. **Food Catalog Scope**: Foods not present in `food_products` rely on user custom additions, `AI Estimated` complete consistent profiles (explicitly marked for review), or clarification rather than silent approximation.
2. **Gemini Free Tier RPM**: Rapid automated testing (>15 req/min) can trigger Google `429` quota limits, which transparently activates `CopilotOfflineEngine` with an explicit warning notice.
3. **Manual Verification**: Restart `backend` (`npm run dev`) and `frontend` (`npm start`), open the Copilot drawer on `http://localhost:3000`, and test `"150 ml black coffee without sugar"`, `"75 g Pintola Protein Oats"`, `"30 g AS-IT-IS Soy Protein Isolate"`, and `"200 g unknown snack"`.
