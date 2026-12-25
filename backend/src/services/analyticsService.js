// backend/src/services/analyticsService.js
const pool = require('../config/db');

class AnalyticsService {
  /**
   * Ensure user_habits and habit_logs tables exist safely without migration friction.
   */
  async ensureHabitTables() {
    const conn = await pool.getConnection();
    try {
      await conn.query(`
        CREATE TABLE IF NOT EXISTS user_habits (
          id INT AUTO_INCREMENT PRIMARY KEY,
          user_id INT NOT NULL,
          name VARCHAR(100) NOT NULL,
          category VARCHAR(50) DEFAULT 'General',
          frequency VARCHAR(20) DEFAULT 'Daily',
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
      `);

      await conn.query(`
        CREATE TABLE IF NOT EXISTS habit_logs (
          id INT AUTO_INCREMENT PRIMARY KEY,
          user_id INT NOT NULL,
          habit_id INT NOT NULL,
          log_date DATE NOT NULL,
          completed TINYINT(1) DEFAULT 1,
          notes VARCHAR(255),
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          UNIQUE KEY unique_user_habit_date (user_id, habit_id, log_date),
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
          FOREIGN KEY (habit_id) REFERENCES user_habits(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
      `);
    } finally {
      conn.release();
    }
  }

  /**
   * Parse timeRange identifier into exact startDate and endDate (YYYY-MM-DD),
   * along with the prior period of identical length for comparative trend analysis.
   */
  parseTimeRange(timeRange = '30d', customStartDate, customEndDate) {
    const today = new Date();
    const fmt = (d) => d.toISOString().split('T')[0];

    let start = new Date(today);
    let end = new Date(today);

    switch (timeRange) {
      case 'today':
        // Start = today, end = today
        break;

      case '7d':
        start.setDate(today.getDate() - 6);
        break;

      case '30d':
        start.setDate(today.getDate() - 29);
        break;

      case 'this_month':
        start = new Date(today.getFullYear(), today.getMonth(), 1);
        break;

      case 'last_month':
        start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
        end = new Date(today.getFullYear(), today.getMonth(), 0);
        break;

      case '3m':
        start.setDate(today.getDate() - 89);
        break;

      case 'this_year':
        start = new Date(today.getFullYear(), 0, 1);
        break;

      case 'custom':
        if (customStartDate && customEndDate) {
          start = new Date(customStartDate);
          end = new Date(customEndDate);
        } else {
          start.setDate(today.getDate() - 29);
        }
        break;

      default:
        start.setDate(today.getDate() - 29);
        break;
    }

    const startDateStr = fmt(start);
    const endDateStr = fmt(end);

    // Calculate length of period in milliseconds to determine prior comparison window
    const durationMs = end.getTime() - start.getTime();
    const priorEnd = new Date(start.getTime() - 86400000); // 1 day before start
    const priorStart = new Date(priorEnd.getTime() - durationMs);

    return {
      timeRange,
      startDate: startDateStr,
      endDate: endDateStr,
      priorStartDate: fmt(priorStart),
      priorEndDate: fmt(priorEnd),
      daysCount: Math.max(1, Math.round(durationMs / 86400000) + 1),
    };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 1. FINANCE ANALYTICS
  // ═══════════════════════════════════════════════════════════════════════════

  async getFinanceAnalytics(userId, timeRange, customStartDate, customEndDate) {
    const range = this.parseTimeRange(timeRange, customStartDate, customEndDate);
    const conn = await pool.getConnection();

    try {
      // 1. Current Period Totals (Strictly excluding Transfers)
      const [currTotals] = await conn.query(
        `SELECT 
          COALESCE(SUM(CASE WHEN type = 'Income' THEN amount ELSE 0 END), 0) AS total_income,
          COALESCE(SUM(CASE WHEN type = 'Expense' THEN amount ELSE 0 END), 0) AS total_expense,
          COUNT(*) AS total_transactions
        FROM transactions
        WHERE user_id = ?
          AND type != 'Transfer'
          AND description NOT LIKE 'Transfer:%'
          AND transfer_account_id IS NULL
          AND txn_date BETWEEN ? AND ?`,
        [userId, range.startDate, range.endDate]
      );

      const income = parseFloat(currTotals[0].total_income);
      const expense = parseFloat(currTotals[0].total_expense);
      const netCashFlow = income - expense;
      const savingsRate = income > 0 ? ((income - expense) / income) * 100 : 0;

      // 2. Prior Period Totals (for comparative trends)
      const [priorTotals] = await conn.query(
        `SELECT 
          COALESCE(SUM(CASE WHEN type = 'Income' THEN amount ELSE 0 END), 0) AS total_income,
          COALESCE(SUM(CASE WHEN type = 'Expense' THEN amount ELSE 0 END), 0) AS total_expense
        FROM transactions
        WHERE user_id = ?
          AND type != 'Transfer'
          AND description NOT LIKE 'Transfer:%'
          AND transfer_account_id IS NULL
          AND txn_date BETWEEN ? AND ?`,
        [userId, range.priorStartDate, range.priorEndDate]
      );

      const priorIncome = parseFloat(priorTotals[0].total_income);
      const priorExpense = parseFloat(priorTotals[0].total_expense);
      const incomeChangePct = priorIncome > 0 ? ((income - priorIncome) / priorIncome) * 100 : 0;
      const expenseChangePct = priorExpense > 0 ? ((expense - priorExpense) / priorExpense) * 100 : 0;

      // 3. Category Breakdown (Expenses only, excluding transfers)
      const [categories] = await conn.query(
        `SELECT 
          category,
          COALESCE(SUM(amount), 0) AS total_amount,
          COUNT(*) AS transaction_count
        FROM transactions
        WHERE user_id = ?
          AND type = 'Expense'
          AND description NOT LIKE 'Transfer:%'
          AND transfer_account_id IS NULL
          AND txn_date BETWEEN ? AND ?
        GROUP BY category
        ORDER BY total_amount DESC`,
        [userId, range.startDate, range.endDate]
      );

      const categoryBreakdown = categories.map((c) => ({
        category: c.category,
        amount: parseFloat(c.total_amount),
        percentage: expense > 0 ? (parseFloat(c.total_amount) / expense) * 100 : 0,
        count: parseInt(c.transaction_count, 10),
      }));

      // 4. Daily / Periodic Cash Flow Trend
      const [dailyFlow] = await conn.query(
        `SELECT 
          txn_date AS date,
          COALESCE(SUM(CASE WHEN type = 'Income' THEN amount ELSE 0 END), 0) AS income,
          COALESCE(SUM(CASE WHEN type = 'Expense' THEN amount ELSE 0 END), 0) AS expense
        FROM transactions
        WHERE user_id = ?
          AND type != 'Transfer'
          AND description NOT LIKE 'Transfer:%'
          AND transfer_account_id IS NULL
          AND txn_date BETWEEN ? AND ?
        GROUP BY txn_date
        ORDER BY txn_date ASC`,
        [userId, range.startDate, range.endDate]
      );

      const cashFlowTrend = dailyFlow.map((d) => {
        const inc = parseFloat(d.income);
        const exp = parseFloat(d.expense);
        return {
          date: d.date instanceof Date ? d.date.toISOString().split('T')[0] : String(d.date),
          income: inc,
          expense: exp,
          net: inc - exp,
        };
      });

      // 5. Account Balances & Distribution
      const [accounts] = await conn.query(
        `SELECT id, name, type, institution_name, current_balance, status
        FROM accounts
        WHERE user_id = ? AND status = 'Active'
        ORDER BY current_balance DESC`,
        [userId]
      );

      const totalBalance = accounts.reduce((acc, a) => acc + parseFloat(a.current_balance), 0);
      const accountAnalysis = accounts.map((a) => ({
        id: a.id,
        name: a.name,
        type: a.type,
        institution: a.institution_name,
        balance: parseFloat(a.current_balance),
        percentageOfTotal: totalBalance > 0 ? (parseFloat(a.current_balance) / totalBalance) * 100 : 0,
      }));

      // 6. Category Budgets & Overspending Detection
      const currentMonth = new Date().getMonth() + 1;
      const currentYear = new Date().getFullYear();
      const [budgets] = await conn.query(
        `SELECT cb.category, cb.amount AS budget_amount,
          COALESCE((
            SELECT SUM(t.amount) 
            FROM transactions t 
            WHERE t.user_id = cb.user_id 
              AND t.type = 'Expense' 
              AND t.category COLLATE utf8mb4_unicode_ci = cb.category COLLATE utf8mb4_unicode_ci 
              AND t.description NOT LIKE 'Transfer:%'
              AND t.transfer_account_id IS NULL
              AND t.txn_date BETWEEN ? AND ?
          ), 0) AS actual_spent
        FROM category_budgets cb
        WHERE cb.user_id = ?
          AND (cb.month = ? OR cb.month IS NULL)
          AND (cb.year = ? OR cb.year IS NULL)`,
        [range.startDate, range.endDate, userId, currentMonth, currentYear]
      );

      const budgetAnalysis = budgets.map((b) => {
        const bAmt = parseFloat(b.budget_amount);
        const actual = parseFloat(b.actual_spent);
        const util = bAmt > 0 ? (actual / bAmt) * 100 : 0;
        return {
          category: b.category,
          budget: bAmt,
          spent: actual,
          utilizationPct: util,
          isOverspent: actual > bAmt,
          remaining: Math.max(0, bAmt - actual),
        };
      });

      // 7. Savings Goals Progress
      const [goals] = await conn.query(
        `SELECT id, name, target_amount, current_amount, target_date, category, status
        FROM savings_goals
        WHERE user_id = ? AND status = 'Active'`,
        [userId]
      );

      const savingsGoalsProgress = goals.map((g) => {
        const target = parseFloat(g.target_amount);
        const curr = parseFloat(g.current_amount);
        return {
          id: g.id,
          name: g.name,
          targetAmount: target,
          currentAmount: curr,
          percentComplete: target > 0 ? Math.min(100, (curr / target) * 100) : 0,
          remaining: Math.max(0, target - curr),
          targetDate: g.target_date,
        };
      });

      // 8. Recurring Transactions Commitment
      const [recurring] = await conn.query(
        `SELECT description, amount, recurring_frequency, category
        FROM transactions
        WHERE user_id = ? AND is_recurring = 1 AND type = 'Expense'
        GROUP BY description, amount, recurring_frequency, category`,
        [userId]
      );

      const projectedMonthlyRecurring = recurring.reduce((sum, r) => {
        const amt = parseFloat(r.amount);
        if (r.recurring_frequency === 'daily') return sum + amt * 30;
        if (r.recurring_frequency === 'weekly') return sum + amt * 4.33;
        if (r.recurring_frequency === 'yearly') return sum + amt / 12;
        return sum + amt; // default monthly
      }, 0);

      // 9. Rule-based Insights Generation
      const insights = [];
      if (range.daysCount >= 7) {
        if (expenseChangePct !== 0 && priorExpense > 0) {
          const dir = expenseChangePct > 0 ? 'increased' : 'decreased';
          insights.push({
            type: 'spending_trend',
            title: 'Spending Velocity',
            description: `Your spending has ${dir} by ${Math.abs(expenseChangePct).toFixed(1)}% compared to the prior period (${range.priorStartDate} to ${range.priorEndDate}).`,
            metric: `${expenseChangePct > 0 ? '+' : ''}${expenseChangePct.toFixed(1)}%`,
            supportingValues: { currentExpense: expense, priorExpense },
          });
        }
        if (income > 0) {
          insights.push({
            type: 'savings_rate',
            title: 'Savings Performance',
            description: `Your savings rate for this period is ${savingsRate.toFixed(1)}% (saved ₹${netCashFlow.toLocaleString('en-IN')} of ₹${income.toLocaleString('en-IN')} income).`,
            metric: `${savingsRate.toFixed(1)}%`,
            supportingValues: { netSaved: netCashFlow, totalIncome: income },
          });
        }
        const overspent = budgetAnalysis.filter((b) => b.isOverspent);
        if (overspent.length > 0) {
          insights.push({
            type: 'budget_alert',
            title: 'Budget Alert',
            description: `${overspent.length} category budget(s) have exceeded their target: ${overspent.map((o) => o.category).join(', ')}.`,
            metric: `${overspent.length} overspent`,
            supportingValues: { overspentCategories: overspent.map((o) => o.category) },
          });
        }
      }

      return {
        range,
        summary: {
          totalIncome: income,
          totalExpense: expense,
          netCashFlow,
          savingsRate: Math.max(0, savingsRate),
          totalBalance,
          priorIncome,
          priorExpense,
          incomeChangePct,
          expenseChangePct,
        },
        categoryBreakdown,
        cashFlowTrend,
        accountAnalysis,
        budgetAnalysis,
        savingsGoalsProgress,
        recurringExpenses: {
          itemsCount: recurring.length,
          projectedMonthly: projectedMonthlyRecurring,
        },
        insights,
      };
    } finally {
      conn.release();
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. NUTRITION ANALYTICS
  // ═══════════════════════════════════════════════════════════════════════════

  async getNutritionAnalytics(userId, timeRange, customStartDate, customEndDate) {
    const range = this.parseTimeRange(timeRange, customStartDate, customEndDate);
    const conn = await pool.getConnection();

    try {
      // 1. Fetch User Nutrition Targets
      const [targets] = await conn.query(
        `SELECT daily_calorie_target, protein_target_g, carbs_target_g, fats_target_g, water_target_ml
        FROM nutrition_targets
        WHERE user_id = ?
        ORDER BY created_at DESC
        LIMIT 1`,
        [userId]
      );

      const targetCalories = targets[0]?.daily_calorie_target || 2200;
      const targetProtein = targets[0]?.protein_target_g || 140;
      const targetCarbs = targets[0]?.carbs_target_g || 240;
      const targetFat = targets[0]?.fats_target_g || 65;
      const targetWater = targets[0]?.water_target_ml || 3000;

      // 2. Daily Calorie & Macro Intake Series
      const [dailyLogs] = await conn.query(
        `SELECT 
          nl.date,
          COALESCE(SUM(mfi.calories), 0) AS total_calories,
          COALESCE(SUM(mfi.protein), 0) AS total_protein,
          COALESCE(SUM(mfi.carbohydrates), 0) AS total_carbs,
          COALESCE(SUM(mfi.fats), 0) AS total_fats,
          COALESCE(SUM(mfi.fiber), 0) AS total_fiber,
          COALESCE(MAX(nl.water_ml), 0) AS water_ml,
          COUNT(mfi.id) AS food_items_count
        FROM nutrition_logs nl
        LEFT JOIN meal_food_items mfi ON mfi.meal_log_id = nl.id
        WHERE nl.user_id = ?
          AND nl.date BETWEEN ? AND ?
        GROUP BY nl.date
        ORDER BY nl.date ASC`,
        [userId, range.startDate, range.endDate]
      );

      const dailyIntake = dailyLogs.map((d) => {
        const cal = parseFloat(d.total_calories);
        const p = parseFloat(d.total_protein);
        const c = parseFloat(d.total_carbs);
        const f = parseFloat(d.total_fats);
        const fib = parseFloat(d.total_fiber);
        const w = parseInt(d.water_ml, 10);
        return {
          date: d.date instanceof Date ? d.date.toISOString().split('T')[0] : String(d.date),
          calories: cal,
          protein: p,
          carbs: c,
          fats: f,
          fiber: fib,
          waterMl: w,
          foodItemsCount: parseInt(d.food_items_count, 10),
          hitCalorieTarget: cal > 0 && Math.abs(cal - targetCalories) / targetCalories <= 0.15,
          hitProteinTarget: p >= targetProtein * 0.9,
          hitWaterTarget: w >= targetWater * 0.8,
        };
      });

      // 3. Averages & Target Compliance
      const loggedDaysCount = dailyIntake.length;
      const totalCalConsumed = dailyIntake.reduce((acc, d) => acc + d.calories, 0);
      const totalProtConsumed = dailyIntake.reduce((acc, d) => acc + d.protein, 0);
      const totalWaterConsumed = dailyIntake.reduce((acc, d) => acc + d.waterMl, 0);

      const avgCalories = loggedDaysCount > 0 ? totalCalConsumed / loggedDaysCount : 0;
      const avgProtein = loggedDaysCount > 0 ? totalProtConsumed / loggedDaysCount : 0;
      const avgWater = loggedDaysCount > 0 ? totalWaterConsumed / loggedDaysCount : 0;

      const daysMeetingCalories = dailyIntake.filter((d) => d.hitCalorieTarget).length;
      const daysMeetingProtein = dailyIntake.filter((d) => d.hitProteinTarget).length;
      const daysMeetingWater = dailyIntake.filter((d) => d.hitWaterTarget).length;

      // 4. Meal-wise Breakdown
      const [mealBreakdownRows] = await conn.query(
        `SELECT 
          nl.meal_type,
          COALESCE(SUM(mfi.calories), 0) AS total_calories,
          COALESCE(SUM(mfi.protein), 0) AS total_protein,
          COALESCE(SUM(mfi.carbohydrates), 0) AS total_carbs,
          COALESCE(SUM(mfi.fats), 0) AS total_fats,
          COUNT(mfi.id) AS items_count
        FROM nutrition_logs nl
        JOIN meal_food_items mfi ON mfi.meal_log_id = nl.id
        WHERE nl.user_id = ?
          AND nl.meal_type != 'Water'
          AND nl.date BETWEEN ? AND ?
        GROUP BY nl.meal_type`,
        [userId, range.startDate, range.endDate]
      );

      const mealWiseBreakdown = mealBreakdownRows.map((m) => ({
        mealType: m.meal_type,
        calories: parseFloat(m.total_calories),
        protein: parseFloat(m.total_protein),
        carbs: parseFloat(m.total_carbs),
        fats: parseFloat(m.total_fats),
        itemsCount: parseInt(m.items_count, 10),
      }));

      // 5. Food Consumption Patterns & Verified vs Unverified distinction
      const [topFoods] = await conn.query(
        `SELECT 
          mfi.food_name_snapshot AS name,
          mfi.brand_snapshot AS brand,
          mfi.nutrient_status,
          COUNT(*) AS frequency,
          COALESCE(SUM(mfi.protein), 0) AS total_protein_contribution,
          COALESCE(SUM(mfi.calories), 0) AS total_calories_contribution
        FROM meal_food_items mfi
        JOIN nutrition_logs nl ON nl.id = mfi.meal_log_id
        WHERE nl.user_id = ?
          AND nl.date BETWEEN ? AND ?
        GROUP BY mfi.food_name_snapshot, mfi.brand_snapshot, mfi.nutrient_status
        ORDER BY frequency DESC
        LIMIT 6`,
        [userId, range.startDate, range.endDate]
      );

      // Percentage of verified entries
      const [verificationStats] = await conn.query(
        `SELECT 
          mfi.nutrient_status,
          COUNT(*) AS count
        FROM meal_food_items mfi
        JOIN nutrition_logs nl ON nl.id = mfi.meal_log_id
        WHERE nl.user_id = ?
          AND nl.date BETWEEN ? AND ?
        GROUP BY mfi.nutrient_status`,
        [userId, range.startDate, range.endDate]
      );

      const totalItems = verificationStats.reduce((acc, s) => acc + s.count, 0);
      const verifiedItems = verificationStats
        .filter((s) => s.nutrient_status === 'Verified')
        .reduce((acc, s) => acc + s.count, 0);
      const verifiedRatioPct = totalItems > 0 ? (verifiedItems / totalItems) * 100 : 0;

      // 6. Energy Balance (Surplus / Deficit from daily_energy_logs)
      const [energyLogs] = await conn.query(
        `SELECT log_date, total_estimated_tdee_kcal, total_consumed_kcal, energy_balance_kcal
        FROM daily_energy_logs
        WHERE user_id = ? AND log_date BETWEEN ? AND ?
        ORDER BY log_date ASC`,
        [userId, range.startDate, range.endDate]
      );

      let energyBalanceSummary = null;
      if (energyLogs.length >= 3) {
        const netSurplus = energyLogs.reduce((acc, el) => acc + parseFloat(el.energy_balance_kcal || 0), 0);
        energyBalanceSummary = {
          hasReliableData: true,
          recordedDays: energyLogs.length,
          netEnergyBalanceKcal: netSurplus,
          avgDailyBalanceKcal: netSurplus / energyLogs.length,
          status: netSurplus > 500 ? 'Surplus' : netSurplus < -500 ? 'Deficit' : 'Maintenance',
        };
      } else {
        energyBalanceSummary = {
          hasReliableData: false,
          recordedDays: energyLogs.length,
          status: 'Insufficient TDEE calibration data (< 3 daily logs)',
        };
      }

      // 7. Rule-based Insights Generation
      const insights = [];
      if (loggedDaysCount >= 3) {
        insights.push({
          type: 'protein_consistency',
          title: 'Protein Target Compliance',
          description: `You achieved your protein target of ${targetProtein}g on ${daysMeetingProtein} of ${loggedDaysCount} recorded days (Avg: ${avgProtein.toFixed(0)}g/day).`,
          metric: `${daysMeetingProtein}/${loggedDaysCount} days`,
          supportingValues: { daysMeetingProtein, loggedDaysCount, avgProtein },
        });

        if (avgCalories > 0) {
          const calDiff = avgCalories - targetCalories;
          insights.push({
            type: 'caloric_adherence',
            title: 'Caloric Intake Trajectory',
            description: `Average daily intake is ${avgCalories.toFixed(0)} kcal (${calDiff >= 0 ? '+' : ''}${calDiff.toFixed(0)} kcal vs ${targetCalories} kcal daily target).`,
            metric: `${avgCalories.toFixed(0)} kcal`,
            supportingValues: { avgCalories, targetCalories },
          });
        }
      }

      return {
        range,
        targets: {
          calories: targetCalories,
          protein: targetProtein,
          carbs: targetCarbs,
          fat: targetFat,
          water: targetWater,
        },
        compliance: {
          loggedDays: loggedDaysCount,
          daysMeetingCalories,
          daysMeetingProtein,
          daysMeetingWater,
          calorieAdherencePct: loggedDaysCount > 0 ? (daysMeetingCalories / loggedDaysCount) * 100 : 0,
          proteinAdherencePct: loggedDaysCount > 0 ? (daysMeetingProtein / loggedDaysCount) * 100 : 0,
          waterAdherencePct: loggedDaysCount > 0 ? (daysMeetingWater / loggedDaysCount) * 100 : 0,
        },
        averages: {
          calories: avgCalories,
          protein: avgProtein,
          water: avgWater,
        },
        dailyIntake,
        mealWiseBreakdown,
        topFoods: topFoods.map((f) => ({
          name: f.name,
          brand: f.brand,
          status: f.nutrient_status,
          frequency: parseInt(f.frequency, 10),
          totalProtein: parseFloat(f.total_protein_contribution),
          totalCalories: parseFloat(f.total_calories_contribution),
        })),
        verificationRatio: {
          verifiedRatioPct,
          totalLoggedItems: totalItems,
          verifiedItems,
        },
        energyBalanceSummary,
        insights,
      };
    } finally {
      conn.release();
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 3. FITNESS ANALYTICS
  // ═══════════════════════════════════════════════════════════════════════════

  async getFitnessAnalytics(userId, timeRange, customStartDate, customEndDate) {
    const range = this.parseTimeRange(timeRange, customStartDate, customEndDate);
    const conn = await pool.getConnection();

    try {
      // 1. Workout Sessions History & Frequency
      const [sessions] = await conn.query(
        `SELECT 
          id, template_id, rotation_code, title, actual_date, status,
          duration_minutes, session_avg_met, session_net_active_kcal,
          total_strength_volume_kg, total_bodyweight_reps, total_cardio_duration_sec,
          rpe
        FROM workout_sessions
        WHERE user_id = ?
          AND status = 'completed'
          AND actual_date BETWEEN ? AND ?
        ORDER BY actual_date ASC`,
        [userId, range.startDate, range.endDate]
      );

      const completedCount = sessions.length;
      const totalVolume = sessions.reduce((acc, s) => acc + parseFloat(s.total_strength_volume_kg || 0), 0);
      const totalDuration = sessions.reduce((acc, s) => acc + (s.duration_minutes || 0), 0);
      const avgDuration = completedCount > 0 ? totalDuration / completedCount : 0;
      const totalActiveKcal = sessions.reduce((acc, s) => acc + parseFloat(s.session_net_active_kcal || 0), 0);

      // 2. Rotation Split Adherence
      const rotationBreakdown = { A: 0, B: 0, C: 0, D: 0, AdHoc: 0 };
      sessions.forEach((s) => {
        const code = (s.rotation_code || '').toUpperCase();
        if (['A', 'B', 'C', 'D'].includes(code)) {
          rotationBreakdown[code] += 1;
        } else {
          rotationBreakdown.AdHoc += 1;
        }
      });

      // 3. Muscle Group Training Distribution
      const [muscleDistribution] = await conn.query(
        `SELECT 
          e.primary_muscle,
          COUNT(ws.id) AS total_sets,
          COALESCE(SUM(ws.weight_kg * ws.reps), 0) AS total_volume
        FROM workout_sets ws
        JOIN workout_sessions s ON s.id = ws.workout_session_id
        JOIN exercises e ON e.id = ws.exercise_id
        WHERE s.user_id = ?
          AND s.status = 'completed'
          AND s.actual_date BETWEEN ? AND ?
        GROUP BY e.primary_muscle
        ORDER BY total_sets DESC`,
        [userId, range.startDate, range.endDate]
      );

      const muscleBreakdown = muscleDistribution.map((m) => ({
        muscle: m.primary_muscle || 'General',
        sets: parseInt(m.total_sets, 10),
        volume: parseFloat(m.total_volume),
      }));

      // 4. Volume Progression Series (per completed session)
      const volumeProgression = sessions.map((s) => ({
        date: s.actual_date instanceof Date ? s.actual_date.toISOString().split('T')[0] : String(s.actual_date),
        title: s.title,
        rotation: s.rotation_code,
        volumeKg: parseFloat(s.total_strength_volume_kg || 0),
        durationMins: s.duration_minutes || 0,
        netActiveKcal: parseFloat(s.session_net_active_kcal || 0),
      }));

      // 5. Personal Records (Actual 1RM vs Estimated 1RM)
      const [records] = await conn.query(
        `SELECT 
          pr.record_type, pr.numeric_value, pr.reps_performed, pr.achieved_date,
          e.name AS exercise_name, e.primary_muscle
        FROM personal_records pr
        JOIN exercises e ON e.id = pr.exercise_id
        WHERE pr.user_id = ?
        ORDER BY pr.achieved_date DESC
        LIMIT 10`,
        [userId]
      );

      const personalRecordsHistory = records.map((r) => ({
        exercise: r.exercise_name,
        muscle: r.primary_muscle,
        type: r.record_type === 'actual_1rm' ? 'Confirmed 1RM' : 'Estimated 1RM',
        value: parseFloat(r.numeric_value),
        reps: r.reps_performed,
        date: r.achieved_date,
      }));

      // 6. Body Metrics Trend
      const [bodyMetrics] = await conn.query(
        `SELECT recorded_date, weight_kg, body_fat_pct, muscle_mass_kg
        FROM body_metrics
        WHERE user_id = ? AND recorded_date BETWEEN ? AND ?
        ORDER BY recorded_date ASC`,
        [userId, range.startDate, range.endDate]
      );

      const bodyMetricsTrend = bodyMetrics.map((b) => ({
        date: b.recorded_date instanceof Date ? b.recorded_date.toISOString().split('T')[0] : String(b.recorded_date),
        weightKg: parseFloat(b.weight_kg),
        bodyFatPct: b.body_fat_pct ? parseFloat(b.body_fat_pct) : null,
        muscleMassKg: b.muscle_mass_kg ? parseFloat(b.muscle_mass_kg) : null,
      }));

      // 7. Rule-based Insights Generation
      const insights = [];
      if (completedCount >= 2) {
        insights.push({
          type: 'workout_frequency',
          title: 'Training Consistency',
          description: `Completed ${completedCount} workout sessions in the selected period, accumulating ${totalVolume.toLocaleString('en-IN')} kg of total volume.`,
          metric: `${completedCount} sessions`,
          supportingValues: { completedCount, totalVolume, avgDuration },
        });

        const dominantMuscle = muscleBreakdown[0];
        if (dominantMuscle) {
          insights.push({
            type: 'muscle_distribution',
            title: 'Primary Training Focus',
            description: `${dominantMuscle.muscle} received the highest volume (${dominantMuscle.sets} sets, ${dominantMuscle.volume.toLocaleString('en-IN')} kg).`,
            metric: dominantMuscle.muscle,
            supportingValues: { dominantMuscle },
          });
        }
      }

      return {
        range,
        summary: {
          completedWorkouts: completedCount,
          totalVolumeKg: totalVolume,
          totalDurationMinutes: totalDuration,
          avgDurationMinutes: avgDuration,
          totalActiveKcalBurned: totalActiveKcal,
        },
        rotationBreakdown,
        volumeProgression,
        muscleBreakdown,
        personalRecordsHistory,
        bodyMetricsTrend,
        insights,
      };
    } finally {
      conn.release();
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 4. HABITS ANALYTICS
  // ═══════════════════════════════════════════════════════════════════════════

  async getHabitsAnalytics(userId, timeRange, customStartDate, customEndDate) {
    await this.ensureHabitTables();
    const range = this.parseTimeRange(timeRange, customStartDate, customEndDate);
    const conn = await pool.getConnection();

    try {
      // 1. Fetch User Custom Habits
      const [customHabits] = await conn.query(
        `SELECT id, name, category, frequency FROM user_habits WHERE user_id = ?`,
        [userId]
      );

      // 2. Fetch Core Activity Logs that constitute Verified Life Habits:
      // a) Workout Completed on Date
      const [workoutDates] = await conn.query(
        `SELECT DISTINCT actual_date AS date 
        FROM workout_sessions 
        WHERE user_id = ? AND status = 'completed' AND actual_date BETWEEN ? AND ?`,
        [userId, range.startDate, range.endDate]
      );
      const workoutSet = new Set(workoutDates.map((w) => (w.date instanceof Date ? w.date.toISOString().split('T')[0] : String(w.date))));

      // b) Water Intake (>= 2500ml) on Date
      const [waterDates] = await conn.query(
        `SELECT DISTINCT date 
        FROM nutrition_logs 
        WHERE user_id = ? AND water_ml >= 2500 AND date BETWEEN ? AND ?`,
        [userId, range.startDate, range.endDate]
      );
      const waterSet = new Set(waterDates.map((w) => (w.date instanceof Date ? w.date.toISOString().split('T')[0] : String(w.date))));

      // c) Expense Logging on Date
      const [expenseDates] = await conn.query(
        `SELECT DISTINCT txn_date AS date 
        FROM transactions 
        WHERE user_id = ? AND type = 'Expense' AND txn_date BETWEEN ? AND ?`,
        [userId, range.startDate, range.endDate]
      );
      const expenseSet = new Set(expenseDates.map((e) => (e.date instanceof Date ? e.date.toISOString().split('T')[0] : String(e.date))));

      // d) Protein Target Hit on Date
      const [proteinDates] = await conn.query(
        `SELECT nl.date, SUM(mfi.protein) AS total_protein
        FROM nutrition_logs nl
        JOIN meal_food_items mfi ON mfi.meal_log_id = nl.id
        WHERE nl.user_id = ? AND nl.date BETWEEN ? AND ?
        GROUP BY nl.date
        HAVING total_protein >= 120`,
        [userId, range.startDate, range.endDate]
      );
      const proteinSet = new Set(proteinDates.map((p) => (p.date instanceof Date ? p.date.toISOString().split('T')[0] : String(p.date))));

      // e) Custom Habit Logs
      const [habitLogs] = await conn.query(
        `SELECT habit_id, log_date 
        FROM habit_logs 
        WHERE user_id = ? AND completed = 1 AND log_date BETWEEN ? AND ?`,
        [userId, range.startDate, range.endDate]
      );
      const customLogMap = {};
      habitLogs.forEach((hl) => {
        const dStr = hl.log_date instanceof Date ? hl.log_date.toISOString().split('T')[0] : String(hl.log_date);
        if (!customLogMap[hl.habit_id]) customLogMap[hl.habit_id] = new Set();
        customLogMap[hl.habit_id].add(dStr);
      });

      // 3. Define the Habit Inventory
      const coreHabits = [
        { id: 'water', name: 'Drink 3L Water', category: 'Health', set: waterSet },
        { id: 'workout', name: 'Daily Workout Session', category: 'Fitness', set: workoutSet },
        { id: 'protein', name: 'Hit Daily Protein Target', category: 'Nutrition', set: proteinSet },
        { id: 'expense', name: 'Log Daily Expenses', category: 'Finance', set: expenseSet },
      ];

      const allHabits = [
        ...coreHabits,
        ...customHabits.map((ch) => ({
          id: `custom_${ch.id}`,
          name: ch.name,
          category: ch.category,
          set: customLogMap[ch.id] || new Set(),
        })),
      ];

      // 4. Generate Daily Completion Heatmap / Calendar
      const days = [];
      const cur = new Date(range.startDate);
      const end = new Date(range.endDate);

      while (cur <= end) {
        const dStr = cur.toISOString().split('T')[0];
        let completedOnDay = 0;

        allHabits.forEach((h) => {
          if (h.set.has(dStr)) completedOnDay += 1;
        });

        const completionPct = allHabits.length > 0 ? (completedOnDay / allHabits.length) * 100 : 0;
        days.push({
          date: dStr,
          dayOfWeek: cur.toLocaleDateString('en-US', { weekday: 'short' }),
          completedCount: completedOnDay,
          totalHabits: allHabits.length,
          completionPct,
          level: completionPct >= 75 ? 4 : completionPct >= 50 ? 3 : completionPct >= 25 ? 2 : completionPct > 0 ? 1 : 0,
        });

        cur.setDate(cur.getDate() + 1);
      }

      // 5. Streaks and Individual Habit Performance
      const habitPerformance = allHabits.map((h) => {
        let currentStreak = 0;
        let longestStreak = 0;
        let tempStreak = 0;
        let totalCompleted = 0;

        // Iterate backwards from today for current streak
        const sortedDays = [...days].reverse();
        let checkingCurrent = true;

        sortedDays.forEach((d) => {
          const isDone = h.set.has(d.date);
          if (isDone) {
            totalCompleted += 1;
            tempStreak += 1;
            if (checkingCurrent) currentStreak += 1;
            if (tempStreak > longestStreak) longestStreak = tempStreak;
          } else {
            checkingCurrent = false;
            tempStreak = 0;
          }
        });

        return {
          id: h.id,
          name: h.name,
          category: h.category,
          totalCompletedDays: totalCompleted,
          completionRatePct: days.length > 0 ? (totalCompleted / days.length) * 100 : 0,
          currentStreak,
          longestStreak,
        };
      });

      // 6. Overall Consistency Score (0 - 100)
      const avgRate = habitPerformance.reduce((acc, h) => acc + h.completionRatePct, 0) / (allHabits.length || 1);
      const consistencyScore = Math.min(100, Math.round(avgRate));

      // 7. Missed Day Analysis (by Day of Week)
      const dayOfWeekStats = { Mon: 0, Tue: 0, Wed: 0, Thu: 0, Fri: 0, Sat: 0, Sun: 0 };
      const dayOfWeekTotals = { Mon: 0, Tue: 0, Wed: 0, Thu: 0, Fri: 0, Sat: 0, Sun: 0 };

      days.forEach((d) => {
        if (dayOfWeekStats[d.dayOfWeek] !== undefined) {
          dayOfWeekTotals[d.dayOfWeek] += 1;
          if (d.completionPct < 50) {
            dayOfWeekStats[d.dayOfWeek] += 1;
          }
        }
      });

      const missedDayAnalysis = Object.keys(dayOfWeekStats).map((dow) => ({
        dayOfWeek: dow,
        missedDaysCount: dayOfWeekStats[dow],
        totalDays: dayOfWeekTotals[dow],
        missRatePct: dayOfWeekTotals[dow] > 0 ? (dayOfWeekStats[dow] / dayOfWeekTotals[dow]) * 100 : 0,
      }));

      // 8. Rule-based Insights Generation
      const insights = [];
      const topStreak = [...habitPerformance].sort((a, b) => b.currentStreak - a.currentStreak)[0];
      if (topStreak && topStreak.currentStreak >= 3) {
        insights.push({
          type: 'top_streak',
          title: 'Strongest Momentum',
          description: `"${topStreak.name}" holds your active streak at ${topStreak.currentStreak} consecutive days.`,
          metric: `${topStreak.currentStreak} days`,
          supportingValues: { topStreak },
        });
      }

      insights.push({
        type: 'consistency_score',
        title: 'Overall Consistency',
        description: `Your habit adherence score across all micro-routines is ${consistencyScore}/100.`,
        metric: `${consistencyScore}%`,
        supportingValues: { consistencyScore },
      });

      return {
        range,
        consistencyScore,
        habitPerformance,
        consistencyHeatmap: days,
        missedDayAnalysis,
        insights,
      };
    } finally {
      conn.release();
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 5. UNIFIED LIFE ANALYTICS & CROSS-DOMAIN CORRELATIONS
  // ═══════════════════════════════════════════════════════════════════════════

  async getUnifiedAnalytics(userId, timeRange, customStartDate, customEndDate) {
    const [finance, nutrition, fitness, habits] = await Promise.all([
      this.getFinanceAnalytics(userId, timeRange, customStartDate, customEndDate),
      this.getNutritionAnalytics(userId, timeRange, customStartDate, customEndDate),
      this.getFitnessAnalytics(userId, timeRange, customStartDate, customEndDate),
      this.getHabitsAnalytics(userId, timeRange, customStartDate, customEndDate),
    ]);

    // 1. Calculate Multi-Pillar Unified Life Health Score (0 - 100)
    // Pillar 1: Finance Score (0 - 25)
    const financeScore = Math.min(25, Math.round((Math.max(0, finance.summary.savingsRate) * 0.15) + (finance.summary.totalBalance > 0 ? 10 : 0)));
    // Pillar 2: Nutrition Score (0 - 25)
    const nutritionScore = Math.min(25, Math.round(nutrition.compliance.proteinAdherencePct * 0.25));
    // Pillar 3: Fitness Score (0 - 25)
    const fitnessScore = Math.min(25, Math.round(Math.min(100, (fitness.summary.completedWorkouts / (finance.range.daysCount / 7 * 3.5)) * 100) * 0.25));
    // Pillar 4: Habits Score (0 - 25)
    const habitsScore = Math.min(25, Math.round(habits.consistencyScore * 0.25));

    const unifiedHealthScore = financeScore + nutritionScore + fitnessScore + habitsScore;

    // 2. Factual, Data-Driven Cross-Module Correlation Insights
    const correlations = [];

    // Correlation A: Fitness & Nutrition (Workout days vs Protein intake)
    if (fitness.summary.completedWorkouts >= 1 && nutrition.compliance.loggedDays >= 2) {
      const workoutDates = new Set(fitness.volumeProgression.map((v) => v.date));
      let workoutDayProtein = 0;
      let workoutDayCount = 0;
      let restDayProtein = 0;
      let restDayCount = 0;

      nutrition.dailyIntake.forEach((d) => {
        if (workoutDates.has(d.date)) {
          workoutDayProtein += d.protein;
          workoutDayCount += 1;
        } else {
          restDayProtein += d.protein;
          restDayCount += 1;
        }
      });

      const avgWorkoutProtein = workoutDayCount > 0 ? workoutDayProtein / workoutDayCount : 0;
      const avgRestProtein = restDayCount > 0 ? restDayProtein / restDayCount : 0;

      if (workoutDayCount > 0 && restDayCount > 0) {
        correlations.push({
          domains: ['Fitness', 'Nutrition'],
          title: 'Training & Protein Adherence',
          observation: `On workout days, you averaged ${avgWorkoutProtein.toFixed(0)}g of protein vs ${avgRestProtein.toFixed(0)}g on non-workout days.`,
          supportingData: { avgWorkoutProtein, avgRestProtein, workoutDays: workoutDayCount, restDays: restDayCount },
          caveat: 'Observed correlation across recorded sessions; does not imply biological causation.',
        });
      }
    }

    // Correlation B: Spending vs Savings Rate
    if (finance.summary.totalIncome > 0 && finance.summary.totalExpense > 0) {
      correlations.push({
        domains: ['Finance'],
        title: 'Spending Velocity vs Wealth Accumulation',
        observation: `With a ${finance.summary.savingsRate.toFixed(1)}% savings rate, you retained ₹${finance.summary.netCashFlow.toLocaleString('en-IN')} of your ₹${finance.summary.totalIncome.toLocaleString('en-IN')} income.`,
        supportingData: { savingsRate: finance.summary.savingsRate, netCashFlow: finance.summary.netCashFlow },
        caveat: 'Excludes zero-sum transfers between user-owned accounts.',
      });
    }

    // Correlation C: Habits vs General Activity
    if (habits.consistencyScore > 0) {
      correlations.push({
        domains: ['Habits', 'Life'],
        title: 'Micro-Routine Compounding',
        observation: `Maintaining an overall consistency score of ${habits.consistencyScore}/100 strongly aligns with routine workout and hydration milestones.`,
        supportingData: { consistencyScore: habits.consistencyScore },
        caveat: 'Observational consistency metric based strictly on logged entries.',
      });
    }

    return {
      range: finance.range,
      unifiedHealthScore,
      pillarScores: {
        finance: financeScore,
        nutrition: nutritionScore,
        fitness: fitnessScore,
        habits: habitsScore,
      },
      finance,
      nutrition,
      fitness,
      habits,
      correlations,
    };
  }
}

module.exports = new AnalyticsService();
