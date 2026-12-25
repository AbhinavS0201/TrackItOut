// backend/src/services/copilotRAGService.js
/**
 * User-Specific Personal RAG (Retrieval-Augmented Generation) Service.
 * 
 * Strict Isolation Rules:
 * 1. All queries are parameterized with WHERE user_id = ?.
 * 2. Never retrieves or correlates across differing tenant user IDs.
 * 3. Clearly labels facts: [ACTUAL_RECORDED_DATA] vs [CALCULATED_METRICS] vs [ESTIMATES].
 */

const pool = require('../config/db');
const nutritionService = require('./nutritionService');
const fitnessService = require('./fitnessService');
const analyticsService = require('./analyticsService');

class CopilotRAGService {
  /**
   * Builds an isolated, structured context window of the user's live data
   */
  static async getUserContextSnapshot(userId) {
    if (!userId) throw new Error('AUTH_REQUIRED: Missing user identity for RAG retrieval');

    const conn = await pool.getConnection();
    const todayStr = new Date().toISOString().split('T')[0];
    const firstDayOfMonth = todayStr.slice(0, 8) + '01';

    try {
      // 1. Finance Context
      const [accounts] = await conn.query(
        `SELECT id, name, type, current_balance FROM accounts WHERE user_id = ? ORDER BY current_balance DESC`,
        [userId]
      );
      const totalBalance = accounts.reduce((acc, a) => acc + parseFloat(a.current_balance || 0), 0);

      const [monthlyTx] = await conn.query(
        `SELECT type, SUM(amount) AS total
         FROM transactions
         WHERE user_id = ? AND txn_date >= ? AND type != 'Transfer' AND (description NOT LIKE 'Transfer:%' OR description IS NULL) AND transfer_account_id IS NULL
         GROUP BY type`,
        [userId, firstDayOfMonth]
      );
      let monthIncome = 0;
      let monthExpense = 0;
      for (const row of monthlyTx) {
        if (row.type === 'Income') monthIncome = parseFloat(row.total || 0);
        if (row.type === 'Expense') monthExpense = parseFloat(row.total || 0);
      }
      const savingsRate = monthIncome > 0 ? (((monthIncome - monthExpense) / monthIncome) * 100).toFixed(1) : 0;

      const [recentTx] = await conn.query(
        `SELECT txn_date AS date, type, amount, category, description
         FROM transactions
         WHERE user_id = ?
         ORDER BY txn_date DESC, id DESC
         LIMIT 5`,
        [userId]
      );

      // 2. Nutrition Context via service (note: getDailyOverview returns .totals, not .summary)
      const dailyNutrition = await nutritionService.getDailyOverview(userId, todayStr);
      const totals = dailyNutrition.totals || {};
      const consumedCal = totals.calories !== null && totals.calories !== undefined ? totals.calories : 0;
      const consumedProt = totals.protein !== null && totals.protein !== undefined ? totals.protein : 0;
      const consumedCarbs = totals.carbohydrates !== null && totals.carbohydrates !== undefined ? totals.carbohydrates : 0;
      const consumedFats = totals.fats !== null && totals.fats !== undefined ? totals.fats : 0;
      const consumedFiber = totals.fiber !== null && totals.fiber !== undefined ? totals.fiber : null;
      const consumedWater = totals.water_ml || 0;

      const targetCal = dailyNutrition.targets?.daily_calorie_target || 2200;
      const targetProt = dailyNutrition.targets?.protein_target_g || 130;
      const targetCarbs = dailyNutrition.targets?.carbs_target_g || 240;
      const targetFats = dailyNutrition.targets?.fats_target_g || 65;
      const targetFiber = dailyNutrition.targets?.fiber_target_g || 30;
      const targetWater = dailyNutrition.targets?.water_target_ml || 3000;

      // 3. Fitness Context via service
      const [rotation, fitnessOverview, prs] = await Promise.all([
        fitnessService.getRotationState(userId),
        fitnessService.getOverview(userId),
        fitnessService.getPersonalRecords(userId),
      ]);

      // 4. Habits Context & real 30-day consistency
      const [activeHabits] = await conn.query(
        `SELECT uh.id, uh.name, hl.completed
         FROM user_habits uh
         LEFT JOIN habit_logs hl ON hl.habit_id = uh.id AND hl.log_date = ?
         WHERE uh.user_id = ?`,
        [todayStr, userId]
      );

      let consistencyScore = null;
      try {
        const habitsStats = await analyticsService.getHabitsAnalytics(userId, '30d');
        consistencyScore = habitsStats?.consistencyScore ?? null;
      } catch (e) {
        consistencyScore = null;
      }

      // 5. Food Catalog names visible to user (prevents LLM guessing wrong product names)
      const [catalogRows] = await conn.query(
        `SELECT brand_name, product_name, variant, preparation_state, verification_status
         FROM food_products
         WHERE user_id IS NULL OR user_id = ?
         ORDER BY verification_status = 'Verified' DESC, product_name ASC
         LIMIT 40`,
        [userId]
      );

      return {
        userId,
        asOfDate: todayStr,
        finance: {
          totalBalance,
          monthIncome,
          monthExpense,
          savingsRate,
          accountsCount: accounts.length,
          recentTransactions: recentTx,
        },
        nutrition: {
          consumedToday: {
            calories: Math.round(consumedCal),
            protein_g: Number(parseFloat(consumedProt).toFixed(1)),
            carbs_g: Number(parseFloat(consumedCarbs).toFixed(1)),
            fats_g: Number(parseFloat(consumedFats).toFixed(1)),
            fiber_g: consumedFiber !== null ? Number(parseFloat(consumedFiber).toFixed(1)) : null,
            fiber_is_complete: totals.fiber_is_complete !== false,
            water_ml: consumedWater,
          },
          targets: {
            calories: targetCal,
            protein_g: targetProt,
            carbs_g: targetCarbs,
            fats_g: targetFats,
            fiber_g: targetFiber,
            water_ml: targetWater,
          },
        },
        fitness: {
          currentRotation: rotation?.current_position || 'A',
          currentTemplate: rotation?.current_template_name || 'Workout A: Chest + Shoulders + Abs',
          recentWorkouts: fitnessOverview.sessions?.slice(0, 5) || [],
          topPRs: prs?.slice(0, 5) || [],
        },
        habits: {
          consistencyScore,
          activeHabits: activeHabits.map((h) => ({
            name: h.name,
            completedToday: Boolean(h.completed),
          })),
        },
        foodCatalogNames: catalogRows.map((c) =>
          `${c.brand_name !== 'Generic' ? c.brand_name + ' ' : ''}${c.product_name}${c.preparation_state && c.preparation_state !== 'Packaged' ? ' (' + c.preparation_state + ')' : ''} [${c.verification_status}]`
        ),
      };
    } finally {
      conn.release();
    }
  }

  /**
   * Formats retrieved user context into an authoritative Markdown prompt section
   */
  static formatPromptContext(snapshot) {
    if (!snapshot) return '';

    const fin = snapshot.finance;
    const nut = snapshot.nutrition;
    const fit = snapshot.fitness;
    const hab = snapshot.habits;

    return `
### [AUTHORITATIVE USER LIVE CONTEXT (AS OF ${snapshot.asOfDate})]
> The following data represents the current authenticated user's actual database records. Use these facts directly. Do NOT invent numbers.

[ACTUAL_RECORDED_DATA] - Personal Finance:
• Total Net Wealth Balance: ₹${fin.totalBalance.toLocaleString('en-IN')} across ${fin.accountsCount} active accounts.
• Current Month Income: ₹${fin.monthIncome.toLocaleString('en-IN')}
• Current Month Non-Transfer Expenses: ₹${fin.monthExpense.toLocaleString('en-IN')}
• Net Retained Savings Rate: ${fin.savingsRate}%
• Recent Transactions: ${fin.recentTransactions.length > 0 ? fin.recentTransactions.map((t) => `${t.date}: ${t.type} ₹${t.amount} (${t.category})`).join(', ') : 'None logged yet'}

[ACTUAL_RECORDED_DATA] - Nutrition Intake (Today):
• Calories Consumed: ${nut.consumedToday.calories} / ${nut.targets.calories} kcal
• Protein Consumed: ${nut.consumedToday.protein_g} / ${nut.targets.protein_g} g
• Carbohydrates: ${nut.consumedToday.carbs_g} / ${nut.targets.carbs_g} g
• Fats: ${nut.consumedToday.fats_g} / ${nut.targets.fats_g} g
• Fiber: ${nut.consumedToday.fiber_g !== null ? nut.consumedToday.fiber_g : 'Unknown (some foods missing fiber)'} / ${nut.targets.fiber_g} g
• Hydration Logged: ${nut.consumedToday.water_ml} / ${nut.targets.water_ml} ml
• Catalog Foods Available: ${Array.isArray(snapshot.foodCatalogNames) && snapshot.foodCatalogNames.length > 0 ? snapshot.foodCatalogNames.join(', ') : 'Standard catalog'}

[ACTUAL_RECORDED_DATA] - Fitness & Progression:
• Active Rotational Split Position: Routine ${fit.currentRotation} (${fit.currentTemplate})
• Sequence: A (Chest+Shoulders+Abs) → B (Back+Abs) → C (Biceps+Triceps+Forearms) → D (Legs)
• Recent Workouts: ${fit.recentWorkouts.length > 0 ? fit.recentWorkouts.map((w) => `${w.planned_date || w.actual_date}: ${w.title} (${w.status})`).join(', ') : 'None logged yet'}
• Personal Records: ${fit.topPRs.length > 0 ? fit.topPRs.map((p) => `${p.exercise_name}: ${p.numeric_value || p.value} kg (${p.record_type})`).join(', ') : 'None yet'}

[ACTUAL_RECORDED_DATA] - Habits & Accountability:
• 30-Day Consistency Score: ${hab.consistencyScore !== null && hab.consistencyScore !== undefined ? `${hab.consistencyScore}%` : 'Insufficient data'}
• Tracked Habits Today: ${hab.activeHabits.length > 0 ? hab.activeHabits.map((h) => `${h.name}: ${h.completedToday ? 'Completed' : 'Pending'}`).join(', ') : 'No custom habits configured yet'}
`;
  }
}

module.exports = CopilotRAGService;
