// backend/src/services/copilotOfflineEngine.js
/**
 * Deterministic Natural Language Processing (NLU) Fallback Engine.
 *
 * Used when no LLM API key is configured or when upstream provider fails/times out.
 * Uses FoodResolverService & CopilotToolRegistry for all deterministic nutrition,
 * hydration, finance, fitness, and habit calculations — never invents zeroes or fake stats.
 */

const { CopilotToolRegistry } = require('./copilotToolRegistry');
const { normalizeUnit } = require('./foodResolverService');

const WORD_NUMBERS = {
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  half: 0.5,
  quarter: 0.25,
};

function parseHydrationVolumeMl(text) {
  const lower = text.toLowerCase();

  // Handle "half a litre", "half liter", "quarter litre"
  if (/\bhalf\s*(?:a\s+)?(?:l|liter|litre|liters|litres)\b/i.test(lower)) {
    return { ml: 500, assumedNote: null };
  }
  if (/\bquarter\s*(?:a\s+)?(?:l|liter|litre|liters|litres)\b/i.test(lower)) {
    return { ml: 250, assumedNote: null };
  }

  // Handle "1.5 L", "2 litres", "0.5 l"
  const lMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:l|liter|litre|liters|litres)\b/i);
  if (lMatch) {
    return { ml: Math.round(parseFloat(lMatch[1]) * 1000), assumedNote: null };
  }

  // Handle "500 ml"
  const mlMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:ml|milliliter|milliliters|millilitre|millilitres)\b/i);
  if (mlMatch) {
    return { ml: Math.round(parseFloat(mlMatch[1])), assumedNote: null };
  }

  // Handle "2 glasses" / "a glass" (250 ml standard glass)
  const glassMatch = lower.match(/(\d+(?:\.\d+)?|half|one|two|three|four|a|an)\s*glass(?:es)?\b/i);
  if (glassMatch) {
    const raw = glassMatch[1].toLowerCase();
    const qty = WORD_NUMBERS[raw] ?? parseFloat(raw);
    return { ml: Math.round(qty * 250), assumedNote: `${qty} glass(es) converted at 250 ml/glass` };
  }

  // Handle "1 bottle" (500 ml assumed standard small bottle, explicitly noted)
  const bottleMatch = lower.match(/(\d+(?:\.\d+)?|half|one|two|three|a|an)\s*bottles?\b/i);
  if (bottleMatch) {
    const raw = bottleMatch[1].toLowerCase();
    const qty = WORD_NUMBERS[raw] ?? parseFloat(raw);
    return { ml: Math.round(qty * 500), assumedNote: `${qty} bottle assumed 500 ml/bottle` };
  }

  const bareNum = lower.match(/\b(\d+)\b/);
  if (bareNum) {
    return { ml: parseInt(bareNum[1], 10), assumedNote: null };
  }

  return { ml: null, assumedNote: null };
}

/**
 * Extract structured food chunks from natural meal sentence:
 * e.g. "I had 3 boiled eggs, 75 g pintola oats and 200 ml milk"
 * or "150 ml black coffee without sugar" or "30 g AS-IT-IS Soy Protein Isolate"
 */
function parseMealItemsFromText(rawText) {
  let cleaned = rawText
    .replace(
      /^(?:please\s+|can\s+you\s+|kindly\s+)?(?:i\s+(?:ate|had|consumed|drank|logged|want to log)|also\s+add|add|log|track|record|change|update|modify|nenu)\s+/i,
      ''
    )
    .replace(
      /\b(?:to\s+(?:this|my|the)?\s*(?:pending\s*)?(?:meal|entry)|for\s+(?:breakfast|lunch|dinner|snacks?)|in\s+(?:this|my)\s*(?:meal|entry)|as well|too|tinnanu|taaganu)\b/gi,
      ''
    )
    .replace(/\s+/g, ' ')
    .trim();

  // Split by comma or "and" or "+"
  const segments = cleaned
    .split(/\s*(?:,|\+|\band\b)\s*/i)
    .map((s) => s.trim())
    .filter(Boolean);

  const parsedItems = [];

  for (const seg of segments) {
    // Handle edit phrasing like "Pintola oats to 150 g" -> extract qty, unit, and food name
    const editSwapMatch = seg.match(
      /^(.+?)\s+(?:to|at)\s+(\d+(?:\.\d+)?)\s*(g|gm|gms|grams?|kg|kgs|ml|milliliters?|millilitres?|l|liters?|litres?|scoops?|packs?|packets?|servings?|cups?|pieces?|pcs)?$/i
    );
    if (editSwapMatch) {
      const foodName = editSwapMatch[1].trim();
      const qty = parseFloat(editSwapMatch[2]);
      const rawUnit = editSwapMatch[3] || 'serving';
      const norm = normalizeUnit(rawUnit);
      parsedItems.push({
        product_name: foodName,
        quantity: qty * norm.multiplier,
        unit: norm.unit || rawUnit,
      });
      continue;
    }

    // Match pattern: "<qty> <optional unit> <food name>" OR "<qty> <food name>"
    const qtyUnitMatch = seg.match(
      /^(\d+(?:\.\d+)?)\s*(g|gm|gms|grams?|kg|kgs|ml|milliliters?|millilitres?|l|liters?|litres?|scoops?|packs?|packets?|servings?|cups?|pieces?|pcs)\b\s*(?:of\s+)?(.+)$/i
    );

    if (qtyUnitMatch) {
      const qty = parseFloat(qtyUnitMatch[1]);
      const rawUnit = qtyUnitMatch[2];
      const foodName = qtyUnitMatch[3].trim();
      const norm = normalizeUnit(rawUnit);
      parsedItems.push({
        product_name: foodName,
        quantity: qty * norm.multiplier,
        unit: norm.unit || rawUnit,
      });
      continue;
    }

    // Match pattern: "<qty> <count-based food e.g. boiled eggs>"
    const countMatch = seg.match(/^(\d+(?:\.\d+)?)\s+(.+)$/i);
    if (countMatch) {
      const qty = parseFloat(countMatch[1]);
      const foodName = countMatch[2].trim();
      parsedItems.push({
        product_name: foodName,
        quantity: qty,
        unit: 'serving',
      });
      continue;
    }

    // Food mentioned WITHOUT quantity! Preserve missing quantity so resolver blocks it cleanly
    if (seg.length >= 2) {
      parsedItems.push({
        product_name: seg,
        quantity: null,
        unit: null,
      });
    }
  }

  return parsedItems;
}

class CopilotOfflineEngine {
  /**
   * Process natural language query against live user snapshot
   */
  static async processCommand(rawText, userSnapshot, contextOptions = {}) {
    const text = (rawText || '').trim();
    const lower = text.toLowerCase();
    const userId = userSnapshot.userId;
    const todayStr = userSnapshot.asOfDate || new Date().toISOString().split('T')[0];
    const pendingAction = contextOptions.pendingAction || null;

    const fin = userSnapshot.finance;
    const nut = userSnapshot.nutrition;
    const fit = userSnapshot.fitness;
    const hab = userSnapshot.habits;

    const isTeluguMixed =
      lower.includes('karchu') ||
      lower.includes('pettanu') ||
      lower.includes('tinnanu') ||
      lower.includes('taaganu') ||
      lower.includes('neellu') ||
      lower.includes('eeroju') ||
      lower.includes('naa') ||
      lower.includes('enti');

    // ─── 0. PENDING ENTRY CANCELLATION ────────────────────────────────────
    if (
      pendingAction?.status === 'pending' &&
      /^(cancel|discard|abort|clear|never\s*mind|stop|forget it)\b/i.test(lower)
    ) {
      return {
        reply: 'Pending entry cancelled. No changes were made to your database.',
        extractedIntent: 'cancel_pending',
        toolExecuted: 'cancel_pending_action',
        pendingActionCleared: true,
        stagedAction: null,
      };
    }

    // ─── 1. CROSS-DOMAIN & WORKFLOW QUERIES ──────────────────────────────
    if (
      lower.includes('daily progress report') ||
      lower.includes('progress report') ||
      lower.includes('eeroju naa progress') ||
      lower.includes('summary of today') ||
      lower.includes('daily review')
    ) {
      const pendingItems = [];
      if (nut.consumedToday.water_ml < nut.targets.water_ml) {
        pendingItems.push(`${nut.targets.water_ml - nut.consumedToday.water_ml} ml hydration remaining`);
      }
      if (nut.consumedToday.protein_g < nut.targets.protein_g) {
        pendingItems.push(`${(nut.targets.protein_g - nut.consumedToday.protein_g).toFixed(1)}g protein remaining`);
      }

      return {
        reply:
          `📊 **Daily Progress Report (${todayStr})**\n\n` +
          `• **Personal Finance**: Spent ₹${fin.monthExpense.toLocaleString('en-IN')} this month (Savings Rate: ${fin.savingsRate}%).\n` +
          `• **Nutrition**: ${nut.consumedToday.calories} / ${nut.targets.calories} kcal • Protein: ${nut.consumedToday.protein_g} / ${nut.targets.protein_g} g.\n` +
          `• **Hydration**: ${nut.consumedToday.water_ml} / ${nut.targets.water_ml} ml logged.\n` +
          `• **Fitness Rotation**: Active Routine **${fit.currentRotation}** (${fit.currentTemplate}).\n` +
          (pendingItems.length > 0
            ? `\n⚠️ **Action items**: ${pendingItems.join(', ')}.`
            : '\n🎉 All daily lifestyle targets are on track!'),
        extractedIntent: 'daily_progress_report',
        toolExecuted: 'daily_progress_report',
        stagedAction: null,
      };
    }

    if (lower.includes('falling behind') || lower.includes('where am i behind')) {
      const deficits = [];
      if (nut.consumedToday.protein_g < nut.targets.protein_g * 0.5) {
        deficits.push(
          `Protein intake is currently at ${nut.consumedToday.protein_g}g (${Math.round(
            (nut.consumedToday.protein_g / nut.targets.protein_g) * 100
          )}% of target ${nut.targets.protein_g}g)`
        );
      }
      if (nut.consumedToday.water_ml < 1500) {
        deficits.push(`Hydration is low at ${nut.consumedToday.water_ml} ml (target: ${nut.targets.water_ml} ml)`);
      }
      const pendingHabits = hab.activeHabits.filter((h) => !h.completedToday);
      if (pendingHabits.length > 0) {
        deficits.push(`Pending habits for today: ${pendingHabits.map((h) => h.name).join(', ')}`);
      }

      return {
        reply:
          deficits.length > 0
            ? `🔍 **Focus Areas Today**:\n\n` + deficits.map((d) => `• ${d}`).join('\n')
            : `🎉 You are not falling behind! All nutrition targets, hydration, and scheduled habits are progressing smoothly today.`,
        extractedIntent: 'check_deficits',
        toolExecuted: 'check_deficits',
        stagedAction: null,
      };
    }

    if (lower.includes('compare this week') || lower.includes('last 30 days') || lower.includes('summarize my progress')) {
      return {
        reply:
          `📈 **30-Day Executive Performance Summary**:\n\n` +
          `• **Net Wealth Balance**: ₹${fin.totalBalance.toLocaleString('en-IN')} with a ${fin.savingsRate}% savings rate.\n` +
          `• **Strength Trajectory**: Rotating through routines A → B → C → D. Top PR: ${
            fit.topPRs[0] ? `${fit.topPRs[0].exercise_name} (${fit.topPRs[0].numeric_value || fit.topPRs[0].value} kg)` : 'In progress'
          }.\n` +
          `• **Nutritional Target**: Daily targets ${nut.targets.protein_g}g protein and ${nut.targets.calories} kcal.\n` +
          `Visit the **Life Analytics** tab for multi-pillar insights.`,
        extractedIntent: 'performance_summary',
        toolExecuted: 'performance_summary',
        stagedAction: null,
      };
    }

    // ─── 2. READ QUERIES: FINANCE ────────────────────────────────────────
    if (lower.includes('how much') && (lower.includes('save') || lower.includes('saved'))) {
      return {
        reply:
          `💰 **Savings Overview**:\n\n` +
          `• This month, you have saved **₹${(fin.monthIncome - fin.monthExpense).toLocaleString('en-IN')}** from an income of ₹${fin.monthIncome.toLocaleString('en-IN')}.\n` +
          `• Your net savings rate is **${fin.savingsRate}%**.\n` +
          `• Total wealth balance across accounts is **₹${fin.totalBalance.toLocaleString('en-IN')}**.`,
        extractedIntent: 'query_finance',
        toolExecuted: 'query_finance',
        stagedAction: null,
      };
    }

    if (lower.includes('show my expenses') || (lower.includes('expenses') && (lower.includes('this month') || lower.includes('month')))) {
      return {
        reply:
          `📊 **Monthly Expenditure**:\n\n` +
          `• Total non-transfer expenses this month: **₹${fin.monthExpense.toLocaleString('en-IN')}**.\n` +
          `• Internal transfers between accounts are excluded to maintain zero-sum compliance.\n` +
          `• Recent transactions:\n` +
          (fin.recentTransactions.length > 0
            ? fin.recentTransactions.map((t) => `  - ${t.date}: ₹${t.amount} for ${t.category} (${t.description || 'Expense'})`).join('\n')
            : '  - No expenses recorded this month.'),
        extractedIntent: 'query_finance',
        toolExecuted: 'query_finance',
        stagedAction: null,
      };
    }

    // ─── 3. WRITE ACTIONS: FINANCE ───────────────────────────────────────
    if (
      lower.includes('spent') ||
      lower.includes('paid') ||
      lower.includes('bought') ||
      lower.includes('karchu') ||
      lower.includes('pettanu') ||
      lower.includes('savings goal')
    ) {
      if (lower.includes('savings goal') || (lower.includes('add') && lower.includes('goal'))) {
        const numMatch = text.match(/(\d+(?:\.\d+)?)/);
        const amount = numMatch ? parseFloat(numMatch[1]) : null;
        if (!amount || amount <= 0) {
          return {
            reply: 'Please specify a positive rupee amount for your savings goal contribution.',
            extractedIntent: 'clarification',
            toolExecuted: null,
            stagedAction: null,
          };
        }
        const staged = await CopilotToolRegistry.stageWriteAction(
          'stage_transaction',
          {
            type: 'Expense',
            amount,
            category: 'Savings',
            description: `Contribution to Savings Goal`,
            date: todayStr,
          },
          userId
        );

        return {
          reply: `I have prepared a savings allocation of **₹${amount.toLocaleString('en-IN')}** for your goal. Please review and confirm below:`,
          extractedIntent: 'new_entry',
          toolExecuted: 'stage_transaction',
          stagedAction: staged,
        };
      }

      const numMatch = text.match(/(?:(?:rs\.?|inr|₹)\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*(?:rs|rupees|inr|₹)?)/i);
      const amount = numMatch ? parseFloat(numMatch[1] || numMatch[2]) : null;

      if (!amount || amount <= 0) {
        return {
          reply: `I detected an expense intent, but could not determine the exact amount. Could you specify how many rupees were spent?`,
          extractedIntent: 'clarification',
          toolExecuted: null,
          stagedAction: null,
        };
      }

      let category = 'General';
      if (/\b(lunch|dinner|breakfast|food|coffee|swiggy|zomato|tea|snack)\b/i.test(lower)) category = 'Food';
      else if (/\b(cab|uber|ola|petrol|metro|auto|bus|fuel)\b/i.test(lower)) category = 'Transport';
      else if (/\b(movie|game|party|netflix)\b/i.test(lower)) category = 'Entertainment';
      else if (/\b(bill|rent|electricity|wifi|recharge)\b/i.test(lower)) category = 'Utilities';
      else if (/\b(gym|medicine|doctor|hospital|protein)\b/i.test(lower)) category = 'Health';

      const memo = isTeluguMixed ? `Telugu/Mixed entry: ${text}` : text;
      const staged = await CopilotToolRegistry.stageWriteAction(
        'stage_transaction',
        {
          type: 'Expense',
          amount,
          category,
          description: memo,
          date: todayStr,
        },
        userId
      );

      return {
        reply: `I have prepared an expense entry of **₹${amount.toLocaleString('en-IN')}** categorized under **${category}**. Please verify the details below and confirm to save:`,
        extractedIntent: 'new_entry',
        toolExecuted: 'stage_transaction',
        stagedAction: staged,
      };
    }

    // ─── 4. READ QUERIES: NUTRITION ──────────────────────────────────────
    if (lower.includes('how much protein') || (lower.includes('protein') && lower.includes('consumed'))) {
      const remaining = Math.max(0, nut.targets.protein_g - nut.consumedToday.protein_g);
      return {
        reply:
          `🥩 **Protein Intake Status (Today)**:\n\n` +
          `• Consumed: **${nut.consumedToday.protein_g} g**\n` +
          `• Target: **${nut.targets.protein_g} g**\n` +
          `• Remaining: **${remaining.toFixed(1)} g** (${Math.round((nut.consumedToday.protein_g / nut.targets.protein_g) * 100)}% achieved).`,
        extractedIntent: 'query_nutrition',
        toolExecuted: 'query_nutrition',
        stagedAction: null,
      };
    }

    if (lower.includes('fibre') || lower.includes('fiber')) {
      const fiberStr =
        nut.consumedToday.fiber_g !== null ? `${nut.consumedToday.fiber_g} g` : 'Unknown (some logged items have no fiber declaration)';
      const rem =
        nut.consumedToday.fiber_g !== null
          ? `${Math.max(0, nut.targets.fiber_g - nut.consumedToday.fiber_g).toFixed(1)} g`
          : 'Unknown';
      return {
        reply:
          `🌾 **Fibre Tracking Status (Today)**:\n\n` +
          `• Consumed: **${fiberStr}**\n` +
          `• Daily Target: **${nut.targets.fiber_g} g**\n` +
          `• Remaining: **${rem}**\n` +
          `• Note: Items missing fiber disclosures remain uncoerced (never falsified to 0).`,
        extractedIntent: 'query_nutrition',
        toolExecuted: 'query_nutrition',
        stagedAction: null,
      };
    }

    // ─── 5. WRITE ACTIONS: HYDRATION ─────────────────────────────────────
    if (/\b(water|neellu|taaganu|hydration|litre|liter|litres|liters)\b/i.test(lower)) {
      const { ml, assumedNote } = parseHydrationVolumeMl(text);
      if (!ml || ml <= 0) {
        return {
          reply: 'I detected a hydration log, but could not determine the volume. Please specify ml or litres (e.g., "500 ml water" or "half a litre of water").',
          extractedIntent: 'clarification',
          toolExecuted: null,
          stagedAction: null,
        };
      }

      const staged = await CopilotToolRegistry.stageWriteAction(
        'stage_water_log',
        { water_ml: ml, date: todayStr, assumedNote },
        userId
      );

      return {
        reply: `💧 Hydration parsed: **${ml} ml**${assumedNote ? ` (${assumedNote})` : ''}. Review and click confirm to update your daily water log:`,
        extractedIntent: 'new_entry',
        toolExecuted: 'stage_water_log',
        stagedAction: staged,
      };
    }

    // ─── 6. FITNESS: WORKOUTS, BENCH PRESS & STRENGTH ────────────────────
    if (
      lower.includes('chest workout') ||
      lower.includes('completed my chest') ||
      lower.includes('bench press') ||
      lower.includes('squat') ||
      lower.includes('deadlift') ||
      lower.includes('strength progression') ||
      lower.includes('completed workout')
    ) {
      if (lower.includes('strength progression')) {
        return {
          reply:
            `🏋️ **Strength Progression Trajectory**:\n\n` +
            `• Current Rotation Split: **${fit.currentTemplate}** (Queue: A → B → C → D).\n` +
            `• Top Personal Records:\n` +
            (fit.topPRs.length > 0
              ? fit.topPRs.map((p) => `  - ${p.exercise_name}: **${p.numeric_value || p.value} kg** (${p.record_type}) on ${p.achieved_date}`).join('\n')
              : '  - No 1RM records established yet.'),
          extractedIntent: 'query_fitness',
          toolExecuted: 'query_fitness',
          stagedAction: null,
        };
      }

      let exerciseName = 'Flat Bench Press';
      if (lower.includes('squat')) exerciseName = 'Squats';
      else if (lower.includes('deadlift')) exerciseName = 'Deadlift';

      let setsCount = 3;
      let reps = 10;
      let weight = 40;

      const setsMatch = text.match(/(\d+)\s*sets?\b/i);
      if (setsMatch) setsCount = parseInt(setsMatch[1], 10);

      const repsMatch = text.match(/(\d+)\s*reps?\b/i);
      if (repsMatch) reps = parseInt(repsMatch[1], 10);

      const weightMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:kg|kgs|kilos)\b/i);
      if (weightMatch) weight = parseFloat(weightMatch[1]);

      const is1RM = reps === 1 || lower.includes('1rm');
      const setsPayload = [];
      for (let s = 1; s <= setsCount; s++) {
        setsPayload.push({
          exercise_name: exerciseName,
          weight_kg: weight,
          reps,
          set_type: 'normal',
          is_confirmed_1rm: is1RM ? 1 : 0,
        });
      }

      const staged = await CopilotToolRegistry.stageWriteAction(
        'stage_workout_session',
        {
          title: lower.includes('chest') ? 'Workout A: Chest + Shoulders + Abs' : `${exerciseName} Session`,
          planned_date: todayStr,
          advances_rotation: lower.includes('chest') ? 1 : 0,
          sets: setsPayload,
        },
        userId
      );

      return {
        reply: staged.isValid
          ? is1RM
            ? `⚠️ **Confirmed 1RM Milestone Verification**: Recording **${weight} kg** single rep on **${exerciseName}**. Confirm below to save:`
            : `💪 Workout extracted: **${setsCount} sets × ${reps} reps @ ${weight} kg** on **${exerciseName}**. Confirm below to save:`
          : `⚠️ Exercise validation issue: ${staged.validationErrors.join(' ')}`,
        extractedIntent: 'new_entry',
        toolExecuted: 'stage_workout_session',
        stagedAction: staged,
      };
    }

    // ─── 7. HABITS & LIFESTYLE ───────────────────────────────────────────
    if (lower.includes('mark') || lower.includes('completed') || lower.includes('consistent was i') || lower.includes('consistency')) {
      if (lower.includes('consistent was i') || lower.includes('consistency')) {
        const scoreText =
          hab.consistencyScore !== null && hab.consistencyScore !== undefined
            ? `**${hab.consistencyScore}%** (calculated from logged habit history)`
            : 'Not enough recorded habit logs yet to compute a 30-day score.';
        return {
          reply:
            `🎯 **Lifestyle Consistency Status**:\n\n` +
            `• Overall 30-Day Consistency Score: ${scoreText}\n` +
            `• Habits tracked today: ${
              hab.activeHabits.length > 0
                ? hab.activeHabits.map((h) => `${h.name} (${h.completedToday ? '✅ Done' : '⏳ Pending'})`).join(', ')
                : 'No custom habits configured yet.'
            }`,
          extractedIntent: 'query_habits',
          toolExecuted: 'query_habits',
          stagedAction: null,
        };
      }

      const habitMatch = text.match(/mark\s+(.+?)\s+as\s+(?:completed|done)/i);
      const habitName = habitMatch ? habitMatch[1].trim() : lower.includes('reading') ? 'Reading' : 'Daily Routine';

      const staged = await CopilotToolRegistry.stageWriteAction(
        'stage_habit_completion',
        { habit_name: habitName, date: todayStr },
        userId
      );

      return {
        reply: `✅ I prepared a habit completion check for **"${habitName}"** on ${todayStr}. Confirm below to update your streak:`,
        extractedIntent: 'new_entry',
        toolExecuted: 'stage_habit_completion',
        stagedAction: staged,
      };
    }

    // ─── 8. NUTRITION MEAL PARSING (ALWAYS VIA DETERMINISTIC RESOLVER) ────
    const isAppendToPending =
      pendingAction?.status === 'pending' &&
      pendingAction?.module === 'Nutrition' &&
      pendingAction?.type === 'Meal' &&
      /\b(also add|add .+ to this|add to pending|include .+ too)\b/i.test(lower);

    const isEditPending =
      pendingAction?.status === 'pending' &&
      pendingAction?.module === 'Nutrition' &&
      pendingAction?.type === 'Meal' &&
      /\b(change|update|modify|replace)\b/i.test(lower);

    const looksLikeMeal =
      isAppendToPending ||
      isEditPending ||
      /\b(ate|had|consumed|breakfast|lunch|dinner|snacks?|tinnanu|egg|eggs|oat|oats|milk|coffee|chicken|paneer|whey|soy|protein|lassi)\b/i.test(lower) ||
      /\d+\s*(g|gm|grams?|ml|l|liters?|litres?|scoop|scoops|pack)\b/i.test(lower);

    if (looksLikeMeal) {
      const items = parseMealItemsFromText(text);
      if (items.length > 0) {
        let mealType = 'Snacks';
        const hour = new Date().getHours();
        if (hour < 11) mealType = 'Breakfast';
        else if (hour < 16) mealType = 'Lunch';
        else if (hour >= 19) mealType = 'Dinner';
        if (lower.includes('breakfast')) mealType = 'Breakfast';
        if (lower.includes('lunch')) mealType = 'Lunch';
        if (lower.includes('dinner')) mealType = 'Dinner';

        const pendingOp = isAppendToPending ? 'append' : isEditPending ? 'edit' : 'new';

        const staged = await CopilotToolRegistry.stageWriteAction(
          'stage_meal_log',
          {
            meal_type: mealType,
            pending_operation: pendingOp,
            items,
            notes: text,
            date: todayStr,
          },
          userId,
          { pendingAction }
        );

        const intent = pendingOp === 'append' ? 'append_to_pending' : pendingOp === 'edit' ? 'edit_pending' : 'new_entry';

        if (!staged.isValid) {
          return {
            reply: `⚠️ I parsed your food input, but some nutritional information could not be resolved:\n• ${staged.validationErrors.join('\n• ')}\n\nConfirm & Save is disabled until missing values or units are clarified.`,
            extractedIntent: intent,
            toolExecuted: 'stage_meal_log',
            stagedAction: staged,
          };
        }

        return {
          reply: `🍽️ Resolved **${staged.meal_type}** (${staged.verificationSummary}): ${staged.items
            .map((i) => `${i.logged_quantity} ${i.logged_unit} ${i.product_name}`)
            .join(' + ')} — **${staged.total_protein}g Protein, ${staged.total_calories} kcal**. Review and confirm below:`,
          extractedIntent: intent,
          toolExecuted: 'stage_meal_log',
          stagedAction: staged,
        };
      }
    }

    // ─── 9. FALLBACK / CLARIFICATION ─────────────────────────────────────
    return {
      reply:
        `I heard: "${text}". I can help you log expenses, lookup verified foods for meals, track hydration, log resistance workouts, or inspect analytics. Try:\n` +
        `• "I spent 250 rupees on lunch"\n` +
        `• "75 g Pintola Protein Oats"\n` +
        `• "150 ml black coffee without sugar"\n` +
        `• "Half a litre of water"`,
      extractedIntent: 'clarification',
      toolExecuted: null,
      stagedAction: null,
    };
  }
}

module.exports = {
  CopilotOfflineEngine,
  parseHydrationVolumeMl,
  parseMealItemsFromText,
};
