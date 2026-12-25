// backend/src/services/copilotToolRegistry.js
/**
 * Controlled Tool Registry & Deterministic Confirmation Validator for TrackItOut Copilot.
 *
 * Security & Integrity Rules:
 * 1. The LLM NEVER executes arbitrary SQL.
 * 2. All tools require authenticated userId (enforced via req.userId).
 * 3. Nutrition items ALWAYS resolve deterministically through FoodResolverService + nutritionCalculator.
 * 4. Write operations stage into immutable actionId cards and require explicit user confirmation.
 * 5. executeConfirmedAction re-validates independently and enforces idempotency per actionId.
 */

const crypto = require('crypto');
const pool = require('../config/db');
const nutritionService = require('./nutritionService');
const fitnessService = require('./fitnessService');
const analyticsService = require('./analyticsService');
const { FoodResolverService } = require('./foodResolverService');

// Idempotency guard for confirmed actionIds (per user)
const confirmedActionsCache = new Map();
const MAX_CONFIRMED_CACHE = 500;

function generateActionId() {
  return `act_${crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`}`;
}

function isValidIsoDate(d) {
  return typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);
}

// JSON Schema Tool Declarations for LLM Function Calling
const TOOL_DEFINITIONS = [
  {
    name: 'query_finance',
    description: 'Retrieve the authenticated user’s current financial status, account balances, monthly spending, savings rate, and recent transactions.',
    parameters: {
      type: 'object',
      properties: {
        timeRange: {
          type: 'string',
          enum: ['today', '7d', '30d', 'this_month', 'last_month', 'this_year'],
          description: 'Time window for financial aggregation',
        },
      },
    },
  },
  {
    name: 'query_nutrition',
    description: 'Retrieve the user’s logged nutritional intake (calories, protein, carbs, fats, fiber, water) for a specific date and compare against configured daily targets.',
    parameters: {
      type: 'object',
      properties: {
        date: {
          type: 'string',
          description: 'Date in YYYY-MM-DD format (defaults to today)',
        },
      },
    },
  },
  {
    name: 'query_fitness',
    description: 'Retrieve current workout split rotation (A/B/C/D), recent completed workout sessions, and official Personal Records (PRs).',
    parameters: {
      type: 'object',
      properties: {
        includePRs: {
          type: 'boolean',
          description: 'Whether to include personal record milestones',
        },
      },
    },
  },
  {
    name: 'query_habits',
    description: 'Retrieve today’s habit completions, active streaks, and overall lifestyle consistency score.',
    parameters: {
      type: 'object',
      properties: {
        timeRange: {
          type: 'string',
          enum: ['7d', '30d', 'this_month'],
          description: 'Time range for habit adherence analysis',
        },
      },
    },
  },
  {
    name: 'query_analytics',
    description: 'Retrieve unified multi-pillar analytics, Unified Health Score, and cross-domain correlations.',
    parameters: {
      type: 'object',
      properties: {
        timeRange: {
          type: 'string',
          enum: ['today', '7d', '30d', 'this_month', 'last_month', '3m', 'this_year'],
        },
      },
    },
  },
  {
    name: 'stage_transaction',
    description: 'Prepare a personal finance income or expense transaction for user review and confirmation. Does NOT save until confirmed.',
    parameters: {
      type: 'object',
      required: ['type', 'amount', 'category'],
      properties: {
        type: {
          type: 'string',
          enum: ['Expense', 'Income'],
          description: 'Transaction direction',
        },
        amount: {
          type: 'number',
          description: 'Numeric amount in INR (positive)',
        },
        category: {
          type: 'string',
          description: 'Spending category (e.g. Food, Transport, Utilities, Health, Entertainment, Savings, General)',
        },
        payment_mode: {
          type: 'string',
          description: 'Payment method (e.g. UPI, Card, Cash, NetBanking)',
        },
        description: {
          type: 'string',
          description: 'Transaction memo or description',
        },
        date: {
          type: 'string',
          description: 'Transaction date (YYYY-MM-DD)',
        },
      },
    },
  },
  {
    name: 'stage_meal_log',
    description:
      'Prepare a nutrition meal log for user review. Extract food names, brands, preparation state (Raw/Roasted/Grilled/Boiled/Stewed), quantities, and units ONLY from the current request (unless explicitly appending/editing an active pending entry). Known catalog foods are calculated deterministically by the backend; only include estimated macros if the food is unknown/custom.',
    parameters: {
      type: 'object',
      required: ['meal_type', 'items'],
      properties: {
        meal_type: {
          type: 'string',
          enum: ['Breakfast', 'Lunch', 'Dinner', 'Snacks'],
        },
        pending_operation: {
          type: 'string',
          enum: ['new', 'append', 'edit'],
          description: 'Use "new" for a standalone meal entry (default), "append" only if adding to an active unconfirmed pending meal, "edit" if replacing an item in the active pending meal.',
        },
        items: {
          type: 'array',
          items: {
            type: 'object',
            required: ['product_name', 'quantity', 'unit'],
            properties: {
              product_name: { type: 'string', description: 'Food name including brand/prep state if stated, e.g. "Pintola High Protein Rolled Oats", "Chicken Breast Raw", "Black Coffee without sugar"' },
              brand_name: { type: 'string' },
              preparation_state: { type: 'string' },
              quantity: { type: 'number' },
              unit: { type: 'string', enum: ['g', 'ml', 'l', 'serving', 'scoop', 'pack', 'cup', 'egg', 'piece'] },
              calories: { type: 'number', description: 'Optional: only provide for custom/non-catalog foods' },
              protein: { type: 'number' },
              carbs: { type: 'number' },
              fats: { type: 'number' },
            },
          },
        },
        notes: { type: 'string' },
        date: { type: 'string' },
      },
    },
  },
  {
    name: 'stage_water_log',
    description: 'Prepare a hydration entry for user review and confirmation. Convert liters/half-liters/glasses to ml. Does NOT save until confirmed.',
    parameters: {
      type: 'object',
      required: ['water_ml'],
      properties: {
        water_ml: { type: 'number', description: 'Volume in milliliters (e.g. half liter = 500)' },
        date: { type: 'string' },
      },
    },
  },
  {
    name: 'stage_workout_session',
    description: 'Prepare a completed or planned workout session for user review and confirmation. Flags confirmed 1RM if reps=1.',
    parameters: {
      type: 'object',
      required: ['title'],
      properties: {
        title: { type: 'string' },
        template_id: { type: 'number' },
        rotation_code: { type: 'string', enum: ['A', 'B', 'C', 'D'] },
        advances_rotation: { type: 'number', enum: [0, 1] },
        planned_date: { type: 'string' },
        sets: {
          type: 'array',
          items: {
            type: 'object',
            required: ['exercise_name', 'weight_kg', 'reps'],
            properties: {
              exercise_name: { type: 'string' },
              exercise_id: { type: 'number' },
              weight_kg: { type: 'number' },
              reps: { type: 'number' },
              set_type: { type: 'string', enum: ['normal', 'warmup', 'dropset', 'failure'] },
              is_confirmed_1rm: { type: 'number', enum: [0, 1] },
            },
          },
        },
      },
    },
  },
  {
    name: 'stage_reschedule_workout',
    description: 'Prepare rescheduling an active workout session to a new date.',
    parameters: {
      type: 'object',
      required: ['new_date'],
      properties: {
        new_date: { type: 'string', description: 'Target date in YYYY-MM-DD' },
      },
    },
  },
  {
    name: 'stage_habit_completion',
    description: 'Prepare marking a habit as completed for today.',
    parameters: {
      type: 'object',
      required: ['habit_name'],
      properties: {
        habit_name: { type: 'string' },
        date: { type: 'string' },
      },
    },
  },
  {
    name: 'cancel_pending_action',
    description: 'Cancel the currently active pending confirmation entry without saving anything.',
    parameters: {
      type: 'object',
      properties: {
        reason: { type: 'string' },
      },
    },
  },
];

/**
 * Resolve exercise names against global + user custom exercise library.
 */
async function resolveExercisesForSets(sets, userId) {
  if (!Array.isArray(sets) || sets.length === 0) return { resolvedSets: [], errors: [] };
  const [catalog] = await pool.query(
    `SELECT id, name, user_id FROM exercises WHERE user_id IS NULL OR user_id = ?`,
    [userId]
  );

  const errors = [];
  const resolvedSets = [];

  for (let i = 0; i < sets.length; i++) {
    const s = sets[i];
    const weight = Number(s.weight_kg);
    const reps = Number(s.reps);

    if (Number.isNaN(weight) || weight < 0) {
      errors.push(`Set ${i + 1}: weight_kg must be a non-negative number.`);
    }
    if (!Number.isInteger(reps) || reps < 1) {
      errors.push(`Set ${i + 1}: reps must be a positive integer.`);
    }

    let matched = null;
    if (s.exercise_id) {
      matched = catalog.find((e) => e.id === Number(s.exercise_id));
    }
    if (!matched && s.exercise_name) {
      const target = String(s.exercise_name).toLowerCase().trim();
      matched =
        catalog.find((e) => e.name.toLowerCase() === target) ||
        catalog.find((e) => e.name.toLowerCase().includes(target) || target.includes(e.name.toLowerCase()));
    }

    if (!matched) {
      errors.push(`Set ${i + 1}: Unrecognized exercise "${s.exercise_name || s.exercise_id || 'Unknown'}".`);
      resolvedSets.push({ ...s, resolved: false, exercise_id: null });
    } else {
      resolvedSets.push({
        exercise_id: matched.id,
        exercise_name: matched.name,
        weight_kg: Number.isNaN(weight) ? 0 : weight,
        reps: Number.isInteger(reps) && reps > 0 ? reps : 1,
        set_type: ['warmup', 'normal', 'dropset', 'failure'].includes(s.set_type) ? s.set_type : 'normal',
        is_confirmed_1rm: reps === 1 || s.is_confirmed_1rm === 1 ? 1 : 0,
        resolved: true,
      });
    }
  }

  return { resolvedSets, errors };
}

/**
 * Independent strict confirmation validator used BOTH at staging and on POST /confirm.
 */
function validateConfirmedPayload(action) {
  const errors = [];
  if (!action || typeof action !== 'object' || !action.module) {
    return { isValid: false, errors: ['Malformed action payload or missing module.'] };
  }

  if (action.module === 'Finance') {
    const amt = Number(action.amount);
    if (!amt || Number.isNaN(amt) || amt <= 0) errors.push('Transaction amount must be greater than 0.');
    if (!['Income', 'Expense'].includes(action.type)) errors.push('Transaction type must be Income or Expense.');
    if (!action.category || typeof action.category !== 'string') errors.push('Transaction category is required.');
    if (!isValidIsoDate(action.date)) errors.push('Valid transaction date (YYYY-MM-DD) is required.');
  } else if (action.module === 'Nutrition') {
    if (action.type === 'Water') {
      const ml = Number(action.water_ml);
      if (!ml || Number.isNaN(ml) || ml <= 0 || ml > 10000) {
        errors.push('Hydration amount must be between 1 ml and 10,000 ml.');
      }
      if (!isValidIsoDate(action.date)) errors.push('Valid date (YYYY-MM-DD) is required.');
    } else if (action.type === 'Meal') {
      if (!['Breakfast', 'Lunch', 'Dinner', 'Snacks'].includes(action.meal_type)) {
        errors.push('Invalid meal type.');
      }
      if (!isValidIsoDate(action.date)) errors.push('Valid date (YYYY-MM-DD) is required.');
      if (!Array.isArray(action.items) || action.items.length === 0) {
        errors.push('Meal must contain at least one food item.');
      } else {
        action.items.forEach((it, idx) => {
          const label = it.product_name || `Item #${idx + 1}`;
          if (!it.product_name) errors.push(`Item #${idx + 1} is missing product name.`);
          if (it.resolved === false || it.verification_status === 'Unresolved') {
            errors.push(it.validationError || `"${label}" has unresolved nutritional information.`);
          }
          const qty = Number(it.quantity ?? it.logged_quantity);
          if (!qty || Number.isNaN(qty) || qty <= 0) {
            errors.push(`"${label}" requires a positive quantity.`);
          }
          if (!it.unit && !it.logged_unit) {
            errors.push(`"${label}" requires a valid unit.`);
          }
          for (const macro of ['calories', 'protein', 'carbohydrates', 'fats']) {
            const val = it[macro];
            if (val === null || val === undefined || typeof val !== 'number' || Number.isNaN(val) || val < 0) {
              errors.push(`"${label}" is missing valid ${macro} value.`);
            }
          }
        });
      }
    } else {
      errors.push(`Unsupported Nutrition action type "${action.type}".`);
    }
  } else if (action.module === 'Fitness') {
    if (action.type === 'Reschedule') {
      if (!isValidIsoDate(action.newDate)) errors.push('Valid reschedule date (YYYY-MM-DD) is required.');
    } else {
      if (!action.title || typeof action.title !== 'string') errors.push('Workout title is required.');
      if (!isValidIsoDate(action.planned_date)) errors.push('Valid workout date (YYYY-MM-DD) is required.');
      if (Array.isArray(action.sets)) {
        action.sets.forEach((s, idx) => {
          if (s.resolved === false || !s.exercise_id) {
            errors.push(`Set ${idx + 1}: Exercise could not be verified in catalog.`);
          }
          if (s.weight_kg === null || s.weight_kg === undefined || Number.isNaN(Number(s.weight_kg)) || Number(s.weight_kg) < 0) {
            errors.push(`Set ${idx + 1}: Valid non-negative weight (kg) is required.`);
          }
          if (!Number.isInteger(Number(s.reps)) || Number(s.reps) < 1) {
            errors.push(`Set ${idx + 1}: Reps must be at least 1.`);
          }
        });
      }
    }
  } else if (action.module === 'Habits') {
    if (!action.habitName || typeof action.habitName !== 'string') errors.push('Habit name is required.');
    if (!isValidIsoDate(action.date)) errors.push('Valid date (YYYY-MM-DD) is required.');
  } else {
    errors.push(`Unsupported module "${action.module}".`);
  }

  return {
    isValid: errors.length === 0,
    errors: [...new Set(errors)],
  };
}

class CopilotToolRegistry {
  /**
   * Execute read-only tools immediately to fetch authorized facts
   */
  static async executeReadTool(toolName, args, userId) {
    if (!userId) throw new Error('AUTH_REQUIRED: Missing user identity');

    const todayStr = new Date().toISOString().split('T')[0];

    switch (toolName) {
      case 'query_finance': {
        const timeRange = args.timeRange || 'this_month';
        const analytics = await analyticsService.getFinanceAnalytics(userId, timeRange);
        return {
          success: true,
          data: {
            timeRange,
            total_income: analytics.summary?.totalIncome || 0,
            total_expense: analytics.summary?.totalExpenses || 0,
            net_savings: analytics.summary?.netSavings || 0,
            savings_rate_pct: analytics.summary?.savingsRate || 0,
            account_balances: analytics.accountAnalysis || [],
            top_categories: (analytics.categoryBreakdown || []).slice(0, 5),
            budget_alerts: (analytics.budgetAnalysis || []).filter((b) => b.status === 'Over' || b.status === 'Warning'),
          },
        };
      }

      case 'query_nutrition': {
        const date = args.date || todayStr;
        const dailyNutrition = await nutritionService.getDailyOverview(userId, date);
        const totals = dailyNutrition.totals || {};
        return {
          success: true,
          data: {
            date,
            consumed: {
              calories: totals.calories ?? 0,
              protein_g: totals.protein ?? 0,
              carbs_g: totals.carbohydrates ?? 0,
              fats_g: totals.fats ?? 0,
              fiber_g: totals.fiber ?? null,
              fiber_is_complete: totals.fiber_is_complete !== false,
              water_ml: totals.water_ml || 0,
            },
            targets: {
              calories: dailyNutrition.targets?.daily_calorie_target || 2200,
              protein_g: dailyNutrition.targets?.protein_target_g || 130,
              carbs_g: dailyNutrition.targets?.carbs_target_g || 240,
              fats_g: dailyNutrition.targets?.fats_target_g || 65,
              fiber_g: dailyNutrition.targets?.fiber_target_g || 30,
              water_ml: dailyNutrition.targets?.water_target_ml || 3000,
            },
          },
        };
      }

      case 'query_fitness': {
        const [overview, rotation, prs] = await Promise.all([
          fitnessService.getOverview(userId),
          fitnessService.getRotationState(userId),
          fitnessService.getPersonalRecords(userId),
        ]);
        return {
          success: true,
          data: {
            current_rotation: rotation,
            recent_sessions: overview.sessions?.slice(0, 3) || [],
            top_prs: prs?.slice(0, 5) || [],
          },
        };
      }

      case 'query_habits': {
        const timeRange = args.timeRange || '30d';
        const habits = await analyticsService.getHabitsAnalytics(userId, timeRange);
        return {
          success: true,
          data: {
            overall_consistency_score: habits.consistencyScore ?? null,
            active_habits: (habits.habitPerformance || []).map((h) => ({
              id: h.id,
              name: h.name,
              completed_today: h.completedToday,
              current_streak: h.currentStreak,
            })),
          },
        };
      }

      case 'query_analytics': {
        const timeRange = args.timeRange || '30d';
        const overview = await analyticsService.getUnifiedAnalytics(userId, timeRange);
        return {
          success: true,
          data: {
            health_score: overview.health_score,
            pillar_scores: overview.pillar_scores,
            correlations: overview.correlations?.slice(0, 4) || [],
          },
        };
      }

      default:
        throw new Error(`UNKNOWN_READ_TOOL: Tool '${toolName}' not registered`);
    }
  }

  /**
   * Stage write operations deterministically into a validated confirmation card.
   * Never writes to the database.
   */
  static async stageWriteAction(toolName, args, userId, contextOptions = {}) {
    if (!userId) throw new Error('AUTH_REQUIRED: Missing user identity');
    const todayStr = new Date().toISOString().split('T')[0];
    const pendingAction = contextOptions.pendingAction || null;

    switch (toolName) {
      case 'stage_transaction': {
        const amount = Number(args.amount);
        if (!amount || Number.isNaN(amount) || amount <= 0) {
          throw new Error('VALIDATION_ERROR: Transaction amount must be a positive number');
        }
        const type = (args.type || 'Expense').toLowerCase() === 'income' ? 'Income' : 'Expense';
        const category = (args.category || 'General').trim();
        const date = isValidIsoDate(args.date) ? args.date : todayStr;
        const payment_mode = (args.payment_mode || 'UPI').trim();
        const description = (args.description || `${category} entry via TrackItOut Copilot`).trim();

        const staged = {
          actionId: generateActionId(),
          status: 'pending',
          staged: true,
          module: 'Finance',
          type,
          amount: Number(amount.toFixed(2)),
          category,
          payment_mode,
          date,
          description,
          confirmation_required: true,
          verificationSummary: 'Validated Transaction Entry',
          summary: `Record ${type} of ₹${amount.toLocaleString('en-IN')} under "${category}" on ${date}`,
        };

        const val = validateConfirmedPayload(staged);
        staged.isValid = val.isValid;
        staged.validationErrors = val.errors;
        return staged;
      }

      case 'stage_meal_log': {
        const requestedItems = Array.isArray(args.items) ? args.items : [];
        if (requestedItems.length === 0) {
          throw new Error('VALIDATION_ERROR: Meal log must contain at least one food item');
        }

        const operation = args.pending_operation || 'new';
        let mealType = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'].includes(args.meal_type)
          ? args.meal_type
          : 'Snacks';
        let date = isValidIsoDate(args.date) ? args.date : todayStr;
        let combinedRawItems = requestedItems;

        // Only merge with existing pending meal when explicitly appending or editing active pending entry
        if (
          (operation === 'append' || operation === 'edit') &&
          pendingAction &&
          pendingAction.status === 'pending' &&
          pendingAction.module === 'Nutrition' &&
          pendingAction.type === 'Meal' &&
          Array.isArray(pendingAction.items)
        ) {
          mealType = pendingAction.meal_type || mealType;
          date = pendingAction.date || date;

          if (operation === 'append') {
            // Lock already resolved existing items verbatim so their nutritional values never drift
            const lockedExisting = pendingAction.items.map((existing) => ({
              ...existing,
              locked: existing.resolved === true,
            }));
            combinedRawItems = [...lockedExisting, ...requestedItems];
          } else if (operation === 'edit') {
            // Update matching product/brand names or replace quantity, leaving other locked items untouched
            const updatedMap = new Map(
              requestedItems.map((ri) => [String(ri.product_name || '').toLowerCase().trim(), ri])
            );
            combinedRawItems = pendingAction.items.map((existing) => {
              const existingFull = `${existing.brand_name || ''} ${existing.product_name || ''}`.toLowerCase().trim();
              const existingProd = String(existing.product_name || '').toLowerCase().trim();
              for (const [reqKey, reqVal] of updatedMap.entries()) {
                const reqTokens = reqKey.split(/\s+/).filter((t) => t.length >= 2);
                const tokenOverlap =
                  reqTokens.length > 0 && reqTokens.every((t) => existingFull.includes(t) || existingFull.includes(t.replace(/s$/, '')));
                if (existingProd.includes(reqKey) || reqKey.includes(existingProd) || existingFull.includes(reqKey) || tokenOverlap) {
                  updatedMap.delete(reqKey);
                  return { ...reqVal, locked: false }; // Re-resolve only the edited item
                }
              }
              return { ...existing, locked: existing.resolved === true };
            });
            for (const remainingNew of updatedMap.values()) {
              combinedRawItems.push(remainingNew);
            }
          }
        }

        const resolvedBundle = await FoodResolverService.resolveMealItems(combinedRawItems, userId);

        const itemsDesc = resolvedBundle.items
          .map((i) => `${i.logged_quantity ?? '?'} ${i.logged_unit || ''} ${i.product_name}`.trim())
          .join(', ');

        const protLabel =
          resolvedBundle.total_protein !== null ? `${resolvedBundle.total_protein}g Protein` : 'Protein Unavailable';
        const calLabel =
          resolvedBundle.total_calories !== null ? `${resolvedBundle.total_calories} kcal` : 'Calories Unavailable';

        const staged = {
          actionId: generateActionId(),
          status: 'pending',
          staged: true,
          module: 'Nutrition',
          type: 'Meal',
          meal_type: mealType,
          date,
          items: resolvedBundle.items,
          total_calories: resolvedBundle.total_calories,
          total_protein: resolvedBundle.total_protein,
          total_carbs: resolvedBundle.total_carbs,
          total_fats: resolvedBundle.total_fats,
          total_fiber: resolvedBundle.total_fiber,
          macroConsistencyWarning: resolvedBundle.macroConsistencyWarning,
          verificationSummary: resolvedBundle.verificationSummary,
          allCatalogVerified: resolvedBundle.allCatalogVerified,
          hasEstimated: resolvedBundle.hasEstimated,
          hasUnverified: resolvedBundle.hasUnverified,
          notes: args.notes || 'Logged via TrackItOut Copilot',
          confirmation_required: true,
          summary: `Log ${mealType}: ${itemsDesc} (${protLabel}, ${calLabel})`,
        };

        const val = validateConfirmedPayload(staged);
        staged.isValid = val.isValid;
        staged.validationErrors = [...new Set([...(resolvedBundle.validationErrors || []), ...val.errors])];
        return staged;
      }

      case 'stage_water_log': {
        const ml = Number(args.water_ml);
        const date = isValidIsoDate(args.date) ? args.date : todayStr;
        const staged = {
          actionId: generateActionId(),
          status: 'pending',
          staged: true,
          module: 'Nutrition',
          type: 'Water',
          water_ml: Number.isNaN(ml) ? null : Math.round(ml),
          date,
          assumedNote: args.assumedNote || null,
          verificationSummary: 'Validated Hydration Calculation',
          confirmation_required: true,
          summary: `Add ${ml} ml to daily water intake on ${date}`,
        };

        const val = validateConfirmedPayload(staged);
        staged.isValid = val.isValid;
        staged.validationErrors = val.errors;
        return staged;
      }

      case 'stage_workout_session': {
        const title = (args.title || 'Logged Workout').trim();
        const date = isValidIsoDate(args.planned_date) ? args.planned_date : todayStr;
        const rawSets = Array.isArray(args.sets) ? args.sets : [];

        const { resolvedSets, errors: setErrors } = await resolveExercisesForSets(rawSets, userId);
        const has1RM = resolvedSets.some((s) => s.reps === 1 || s.is_confirmed_1rm === 1);

        const staged = {
          actionId: generateActionId(),
          status: 'pending',
          staged: true,
          module: 'Fitness',
          type: has1RM ? 'Confirmed 1RM' : 'Workout Session',
          title,
          template_id: args.template_id || null,
          rotation_code: args.rotation_code || null,
          advances_rotation: args.advances_rotation !== undefined ? args.advances_rotation : 0,
          planned_date: date,
          sets: resolvedSets,
          is_confirmed_1rm: has1RM ? 1 : 0,
          verificationSummary: setErrors.length === 0 ? 'Verified Exercise Catalog' : 'Unresolved Exercise',
          confirmation_required: true,
          summary: `${has1RM ? '⚠️ Confirmed 1RM PR Record: ' : 'Log Workout: '}${title} (${resolvedSets.length} set${resolvedSets.length === 1 ? '' : 's'}) on ${date}`,
        };

        const val = validateConfirmedPayload(staged);
        staged.isValid = val.isValid && setErrors.length === 0;
        staged.validationErrors = [...new Set([...setErrors, ...val.errors])];
        return staged;
      }

      case 'stage_reschedule_workout': {
        const newDate = args.new_date;
        if (!newDate) throw new Error('VALIDATION_ERROR: Missing target date for rescheduling');
        const staged = {
          actionId: generateActionId(),
          status: 'pending',
          staged: true,
          module: 'Fitness',
          type: 'Reschedule',
          newDate,
          verificationSummary: 'Validated Rotation Schedule',
          confirmation_required: true,
          summary: `Reschedule active workout session to ${newDate}`,
        };
        const val = validateConfirmedPayload(staged);
        staged.isValid = val.isValid;
        staged.validationErrors = val.errors;
        return staged;
      }

      case 'stage_habit_completion': {
        const habitName = (args.habit_name || '').trim();
        if (!habitName) throw new Error('VALIDATION_ERROR: Missing habit name');
        const date = isValidIsoDate(args.date) ? args.date : todayStr;
        const staged = {
          actionId: generateActionId(),
          status: 'pending',
          staged: true,
          module: 'Habits',
          type: 'Habit Completion',
          habitName,
          date,
          verificationSummary: 'Validated Habit Entry',
          confirmation_required: true,
          summary: `Mark habit "${habitName}" as completed on ${date}`,
        };
        const val = validateConfirmedPayload(staged);
        staged.isValid = val.isValid;
        staged.validationErrors = val.errors;
        return staged;
      }

      default:
        throw new Error(`UNKNOWN_WRITE_TOOL: Write tool '${toolName}' not registered`);
    }
  }

  /**
   * Execute Confirmed Action.
   * Re-validates payload independently and guarantees idempotency per actionId.
   */
  static async executeConfirmedAction(action, userId) {
    if (!userId) throw new Error('AUTH_REQUIRED: Missing user identity');
    if (!action || !action.module) throw new Error('VALIDATION_ERROR: Malformed action payload');

    // 1. Strict idempotency check
    const cacheKey = action.actionId ? `${userId}:${action.actionId}` : null;
    if (cacheKey && confirmedActionsCache.has(cacheKey)) {
      throw new Error('DUPLICATE_CONFIRMATION: This pending action was already confirmed and saved.');
    }

    // 2. Re-run strict validation independently (even if frontend validation was bypassed)
    const validation = validateConfirmedPayload(action);
    if (!validation.isValid) {
      throw new Error(`VALIDATION_ERROR: ${validation.errors.join(' ')}`);
    }

    const conn = await pool.getConnection();
    try {
      if (action.module === 'Finance') {
        await conn.beginTransaction();
        try {
          // Select active user account safely
          const [accounts] = await conn.query(
            `SELECT id, name, type, current_balance
             FROM accounts
             WHERE user_id = ? AND status = 'Active'
             ORDER BY id ASC
             LIMIT 1 FOR UPDATE`,
            [userId]
          );
          const account = accounts[0] || null;
          const accountId = account ? account.id : null;

          // Check duplicate transaction within last 60 seconds
          const [dups] = await conn.query(
            `SELECT id FROM transactions
             WHERE user_id = ? AND type = ? AND amount = ? AND category = ? AND txn_date = ?
               AND created_at >= (NOW() - INTERVAL 60 SECOND)
             LIMIT 1`,
            [userId, action.type, action.amount, action.category || 'General', action.date]
          );
          if (dups.length > 0) {
            await conn.rollback();
            throw new Error('DUPLICATE_TRANSACTION: An identical transaction was already logged moments ago.');
          }

          if (account) {
            if (action.type === 'Expense' && account.type !== 'Credit Card' && parseFloat(account.current_balance) < action.amount) {
              await conn.rollback();
              throw new Error(`VALIDATION_ERROR: Insufficient balance in ${account.name} (Available: ₹${parseFloat(account.current_balance).toLocaleString('en-IN')}).`);
            }
            const delta = action.type === 'Income' ? action.amount : -action.amount;
            await conn.query(
              `UPDATE accounts SET current_balance = current_balance + ? WHERE id = ? AND user_id = ?`,
              [delta, account.id, userId]
            );
          }

          await conn.query(
            `INSERT INTO transactions (user_id, account_id, type, amount, category, payment_mode, description, txn_date)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              userId,
              accountId,
              action.type,
              action.amount,
              action.category || 'General',
              action.payment_mode || 'UPI',
              action.description || 'Logged via TrackItOut Copilot',
              action.date,
            ]
          );

          await conn.commit();
        } catch (finErr) {
          await conn.rollback();
          throw finErr;
        }

        if (cacheKey) {
          if (confirmedActionsCache.size >= MAX_CONFIRMED_CACHE) {
            confirmedActionsCache.delete(confirmedActionsCache.keys().next().value);
          }
          confirmedActionsCache.set(cacheKey, Date.now());
        }

        return {
          success: true,
          module: 'Finance',
          message: `Successfully recorded ${action.type} of ₹${Number(action.amount).toLocaleString('en-IN')}`,
          data: { amount: action.amount, category: action.category, date: action.date },
        };
      }

      if (action.module === 'Nutrition') {
        if (action.type === 'Water') {
          await nutritionService.logWater(userId, action.date, action.water_ml);
          if (cacheKey) confirmedActionsCache.set(cacheKey, Date.now());
          return {
            success: true,
            module: 'Nutrition',
            message: `Successfully logged ${action.water_ml} ml water for ${action.date}`,
            data: { water_ml: action.water_ml, date: action.date },
          };
        }

        if (action.type === 'Meal') {
          // Map resolved items strictly to nutritionService.logMeal positional signature
          const formattedItems = action.items.map((it) => {
            if (it.food_product_id) {
              return {
                food_product_id: it.food_product_id,
                logged_quantity: Number(it.logged_quantity ?? it.quantity),
                logged_unit: it.logged_unit || it.unit,
              };
            }
            // Custom / AI Estimated inline entry: set per_serving with exact serving_quantity to avoid double scaling
            return {
              food_product_id: null,
              brand_name: it.brand_name || 'AI Estimate',
              product_name: it.product_name,
              variant: it.variant || null,
              preparation_state: it.preparation_state || 'Packaged',
              nutrition_basis: 'per_serving',
              serving_quantity: Number(it.logged_quantity ?? it.quantity),
              serving_unit: it.logged_unit || it.unit,
              serving_weight_g: (it.logged_unit || it.unit) === 'g' ? Number(it.logged_quantity ?? it.quantity) : null,
              serving_volume_ml: (it.logged_unit || it.unit) === 'ml' ? Number(it.logged_quantity ?? it.quantity) : null,
              logged_quantity: Number(it.logged_quantity ?? it.quantity),
              logged_unit: it.logged_unit || it.unit,
              calories: it.calories,
              protein: it.protein,
              carbohydrates: it.carbohydrates,
              fats: it.fats,
              fiber: it.fiber ?? null,
              verification_status: it.verification_status === 'Estimated' ? 'Estimated' : 'User_Approved',
            };
          });

          const result = await nutritionService.logMeal(
            userId,
            action.date,
            action.meal_type,
            formattedItems,
            0,
            action.notes || 'Logged via TrackItOut Copilot'
          );

          if (cacheKey) confirmedActionsCache.set(cacheKey, Date.now());
          return {
            success: true,
            module: 'Nutrition',
            message: `Successfully logged ${action.meal_type} (${action.total_protein}g Protein, ${action.total_calories} kcal)`,
            data: result,
          };
        }
      }

      if (action.module === 'Fitness') {
        if (action.type === 'Reschedule') {
          const todayStr = new Date().toISOString().split('T')[0];
          const [sessions] = await conn.query(
            `SELECT id FROM workout_sessions WHERE user_id = ? AND planned_date = ? AND status = 'planned' LIMIT 1`,
            [userId, todayStr]
          );

          if (sessions.length > 0) {
            await fitnessService.rescheduleSession(userId, sessions[0].id, action.newDate);
          } else {
            const rot = await fitnessService.getRotationState(userId);
            await fitnessService.createWorkoutSession(userId, {
              rotation_code: rot?.current_position || 'A',
              title: rot?.current_template_name || 'Workout A: Chest + Shoulders + Abs',
              planned_date: action.newDate,
              status: 'planned',
              advances_rotation: 1,
            });
          }

          if (cacheKey) confirmedActionsCache.set(cacheKey, Date.now());
          return {
            success: true,
            module: 'Fitness',
            message: `Successfully rescheduled workout to ${action.newDate}`,
            data: { newDate: action.newDate },
          };
        }

        const setsToInsert = (action.sets || []).map((s) => ({
          exercise_id: s.exercise_id,
          weight_kg: Number(s.weight_kg),
          reps: Number(s.reps),
          set_type: s.set_type || 'normal',
          is_confirmed_1rm: s.is_confirmed_1rm ? 1 : 0,
        }));

        const session = await fitnessService.createWorkoutSession(userId, {
          title: action.title,
          template_id: action.template_id || null,
          rotation_code: action.rotation_code || null,
          advances_rotation: action.advances_rotation || 0,
          planned_date: action.planned_date,
          actual_date: action.planned_date,
          status: 'completed',
          sets: setsToInsert,
        });

        if (cacheKey) confirmedActionsCache.set(cacheKey, Date.now());
        return {
          success: true,
          module: 'Fitness',
          message: `Successfully recorded ${action.title} (${setsToInsert.length} sets)`,
          data: session,
        };
      }

      if (action.module === 'Habits') {
        let [habits] = await conn.query(
          `SELECT id FROM user_habits WHERE user_id = ? AND name = ? LIMIT 1`,
          [userId, action.habitName]
        );
        let habitId = habits[0]?.id;
        if (!habitId) {
          const [ins] = await conn.query(
            `INSERT INTO user_habits (user_id, name, category) VALUES (?, ?, 'General')`,
            [userId, action.habitName]
          );
          habitId = ins.insertId;
        }

        const [existingLog] = await conn.query(
          `SELECT id, completed FROM habit_logs WHERE habit_id = ? AND user_id = ? AND log_date = ? LIMIT 1`,
          [habitId, userId, action.date]
        );

        const alreadyCompleted = existingLog.length > 0 && existingLog[0].completed === 1;

        await conn.query(
          `INSERT INTO habit_logs (habit_id, user_id, log_date, completed)
           VALUES (?, ?, ?, 1)
           ON DUPLICATE KEY UPDATE completed = 1`,
          [habitId, userId, action.date]
        );

        if (cacheKey) confirmedActionsCache.set(cacheKey, Date.now());
        return {
          success: true,
          module: 'Habits',
          alreadyCompleted,
          message: alreadyCompleted
            ? `"${action.habitName}" was already marked completed for ${action.date}`
            : `Successfully marked "${action.habitName}" completed for ${action.date}`,
          data: { habit_id: habitId, habit_name: action.habitName, date: action.date },
        };
      }

      throw new Error(`UNSUPPORTED_MODULE: Action module '${action.module}' not supported`);
    } finally {
      conn.release();
    }
  }
}

module.exports = {
  TOOL_DEFINITIONS,
  CopilotToolRegistry,
  validateConfirmedPayload,
  confirmedActionsCache,
};
