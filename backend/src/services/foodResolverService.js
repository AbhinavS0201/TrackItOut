// backend/src/services/foodResolverService.js
/**
 * Deterministic Food Resolution, Normalization & Nutrition Validation Engine.
 *
 * Resolution Priority:
 *  1. Exact verified global catalog match (user_id IS NULL, Verified)
 *  2. Normalized alias / brand / preparation match in catalog (Verified > User_Approved > Unverified)
 *  3. User-specific verified / custom food (user_id = ?)
 *  4. Curated packaging declaration in catalog (Unverified label, clearly marked)
 *  5. Complete, macro-consistent AI estimate (Estimated label, requires user review)
 *  6. Unresolved -> NEVER silently assigns zero; flags validationError & blocks saving
 */

const pool = require('../config/db');
const { calculateItemNutrients } = require('./nutritionCalculator');

const SOURCE_LABELS = {
  Verified: 'Verified Catalog',
  User_Approved: 'User Verified',
  OCR_Confirmed: 'User Verified',
  Unverified: 'Unverified Label',
  Estimated: 'AI Estimated',
  Unresolved: 'Not Available',
};

const PREP_KEYWORDS = [
  { token: 'raw', state: 'Raw' },
  { token: 'uncooked', state: 'Raw' },
  { token: 'roasted', state: 'Roasted' },
  { token: 'grilled', state: 'Grilled' },
  { token: 'stewed', state: 'Stewed' },
  { token: 'boiled', state: 'Boiled' },
  { token: 'steamed', state: 'Steamed' },
  { token: 'baked', state: 'Baked' },
  { token: 'fried', state: 'Fried' },
  { token: 'packaged', state: 'Packaged' },
];

// Clean spelling variants, plurals, and common qualifiers for matching
function normalizeFoodQuery(raw) {
  let s = String(raw || '')
    .toLowerCase()
    .replace(/[-_]/g, ' ')
    .replace(/\b(without sugar|no sugar|sugar free|unsweetened|plain|regular)\b/g, ' unsweetened ')
    .replace(/\b(as\s*it\s*is|asitis)\b/g, 'as it is')
    .replace(/\b(pintola)\b/g, 'pintola')
    .replace(/\bfibre\b/g, 'fiber')
    .replace(/\beggs\b/g, 'egg')
    .replace(/\bscoop(s)?\b/g, 'scoop')
    .replace(/\bpacks?\b/g, 'pack')
    .replace(/\bbreasts\b/g, 'breast')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return s;
}

function normalizeUnit(rawUnit, product = null) {
  if (!rawUnit || typeof rawUnit !== 'string') return { unit: null, multiplier: 1 };
  const u = rawUnit.trim().toLowerCase();

  if (['g', 'gm', 'gms', 'gram', 'grams'].includes(u)) return { unit: 'g', multiplier: 1 };
  if (['kg', 'kgs', 'kilogram', 'kilograms'].includes(u)) return { unit: 'g', multiplier: 1000 };
  if (['ml', 'milliliter', 'milliliters', 'millilitre', 'millilitres'].includes(u)) return { unit: 'ml', multiplier: 1 };
  if (['l', 'liter', 'liters', 'litre', 'litres'].includes(u)) return { unit: 'ml', multiplier: 1000 };
  if (['scoop', 'scoops'].includes(u)) return { unit: 'scoop', multiplier: 1 };
  if (['pack', 'packs', 'packet', 'packets'].includes(u)) return { unit: 'pack', multiplier: 1 };
  if (['cup', 'cups'].includes(u)) return { unit: product?.serving_unit === 'cup' ? 'cup' : 'serving', multiplier: 1 };
  if (['serving', 'servings', 'egg', 'eggs', 'piece', 'pieces', 'pcs', 'unit', 'units'].includes(u)) {
    return { unit: 'serving', multiplier: 1 };
  }
  return { unit: u, multiplier: 1 };
}

function detectPreparationPreference(normalizedText) {
  for (const p of PREP_KEYWORDS) {
    if (new RegExp(`\\b${p.token}\\b`).test(normalizedText)) {
      return { exactState: p.state, isCookedGeneric: false };
    }
  }
  if (/\bcooked\b/.test(normalizedText)) {
    return { exactState: null, isCookedGeneric: true };
  }
  return { exactState: null, isCookedGeneric: false };
}

/**
 * Deterministic macro-to-calorie sanity validation.
 * Accounts for soluble fiber (~2 kcal/g) and standard 10% label rounding tolerance.
 */
function checkMacroCalorieConsistency({ calories, protein, carbohydrates, fats, fiber }) {
  if (
    calories === null || calories === undefined ||
    protein === null || protein === undefined ||
    carbohydrates === null || carbohydrates === undefined ||
    fats === null || fats === undefined
  ) {
    return { consistent: false, warning: 'Incomplete macro or calorie profile; cannot verify energy consistency.' };
  }

  const cal = Number(calories);
  const p = Number(protein);
  const c = Number(carbohydrates);
  const f = Number(fats);
  const fib = fiber !== null && fiber !== undefined ? Number(fiber) : 0;

  if ([cal, p, c, f].some((v) => Number.isNaN(v) || v < 0)) {
    return { consistent: false, warning: 'Invalid negative or non-numeric macro values detected.' };
  }

  const macroCaloriesGross = 4 * p + 4 * c + 9 * f;
  const macroCaloriesFiberAdj = Math.max(0, macroCaloriesGross - 2 * fib);

  const minExpected = Math.min(macroCaloriesGross, macroCaloriesFiberAdj);
  const maxExpected = Math.max(macroCaloriesGross, macroCaloriesFiberAdj);

  const tolerance = Math.max(25, macroCaloriesGross * 0.1);
  if (cal < minExpected - tolerance || cal > maxExpected + tolerance) {
    return {
      consistent: false,
      expectedCalories: Math.round(macroCaloriesGross),
      reportedCalories: Math.round(cal),
      warning: `Macro-calorie mismatch: ${p.toFixed(1)}g P + ${c.toFixed(1)}g C + ${f.toFixed(1)}g F implies ~${Math.round(macroCaloriesGross)} kcal, but ${Math.round(cal)} kcal was reported.`,
    };
  }

  return {
    consistent: true,
    expectedCalories: Math.round(macroCaloriesGross),
    reportedCalories: Math.round(cal),
    warning: null,
  };
}

class FoodResolverService {
  /**
   * Load all visible food catalog records for user (global + user custom)
   */
  static async getCatalogForUser(userId) {
    const [rows] = await pool.query(
      `SELECT * FROM food_products WHERE user_id IS NULL OR user_id = ?`,
      [userId]
    );
    return rows;
  }

  /**
   * Score candidate product against normalized query string
   */
  static scoreCatalogCandidate(product, normalizedQuery, prepPref) {
    const productName = normalizeFoodQuery(product.product_name);
    const brandName = normalizeFoodQuery(product.brand_name === 'Generic' ? '' : product.brand_name);
    const variant = normalizeFoodQuery(product.variant || '');
    const prepState = (product.preparation_state || '').toLowerCase();

    const combined = [brandName, productName, variant, prepState].filter(Boolean).join(' ');
    const queryTokens = normalizedQuery
      .split(' ')
      .filter((t) => t.length >= 2 && !['with', 'and', 'the', 'for', 'cooked', 'unsweetened', ...PREP_KEYWORDS.map((p) => p.token)].includes(t));

    if (queryTokens.length === 0 && !normalizedQuery) return 0;

    let score = 0;

    // Exact product name or brand+product match
    if (productName === normalizedQuery || `${brandName} ${productName}`.trim() === normalizedQuery) {
      score += 120;
    }

    // Token coverage across combined product metadata
    let matchedTokens = 0;
    for (const token of queryTokens) {
      // Handle basic stem match (protein / proteins, oat / oats)
      const stem = token.endsWith('s') && token.length > 3 ? token.slice(0, -1) : token;
      if (combined.includes(token) || combined.includes(stem)) {
        matchedTokens++;
        score += productName.includes(stem) ? 30 : 20;
      }
    }

    if (queryTokens.length > 0 && matchedTokens === 0) {
      return 0;
    }

    // Require strong token overlap (avoid "soy protein" matching "whey protein" just on "protein"!)
    const overlapRatio = queryTokens.length > 0 ? matchedTokens / queryTokens.length : 0;
    if (overlapRatio < 0.6) {
      return 0;
    }

    // Boost for full coverage of query tokens
    if (matchedTokens === queryTokens.length) {
      score += 40;
    }

    // Preparation state match / mismatch rules (critical for Raw vs Cooked Chicken)
    if (prepPref.exactState) {
      if (product.preparation_state === prepPref.exactState) {
        score += 60;
      } else {
        score -= 50; // Penalize mismatching prep states (e.g. Raw when Roasted asked)
      }
    } else if (prepPref.isCookedGeneric) {
      if (product.preparation_state === 'Raw') {
        score -= 80; // Never return Raw when user asks for Cooked
      } else if (['Roasted', 'Grilled', 'Stewed', 'Boiled', 'Baked'].includes(product.preparation_state)) {
        score += 35;
      }
    } else if (productName.includes('chicken') && product.preparation_state === 'Roasted') {
      // Sensible default for generic "chicken breast" if cooked vs raw unspecified -> note in label
      score += 10;
    }

    // Priority weighting by verification & ownership
    if (product.user_id === null && product.verification_status === 'Verified') score += 25;
    else if (product.user_id !== null && ['Verified', 'User_Approved'].includes(product.verification_status)) score += 22;
    else if (product.verification_status === 'Unverified') score += 10;

    return score;
  }

  /**
   * Resolve a single raw food item deterministically.
   * Preserves existing already-resolved item if `item.locked === true`.
   */
  static async resolveSingleItem(rawItem, userId, preloadedCatalog = null) {
    // If item was already resolved in a pending card and marked locked, preserve verbatim
    if (rawItem && rawItem.locked === true && rawItem.resolved === true && rawItem.calories !== null) {
      return rawItem;
    }

    const catalog = preloadedCatalog || (await this.getCatalogForUser(userId));
    const rawName = (rawItem?.product_name || rawItem?.name || '').trim();
    const rawQty = rawItem?.quantity ?? rawItem?.logged_quantity;
    const rawUnit = rawItem?.unit ?? rawItem?.logged_unit;

    if (!rawName) {
      return {
        resolved: false,
        product_name: 'Unknown Food',
        brand_name: null,
        quantity: null,
        logged_quantity: null,
        unit: null,
        logged_unit: null,
        calories: null,
        protein: null,
        carbohydrates: null,
        fats: null,
        fiber: null,
        verification_status: 'Unresolved',
        source_label: SOURCE_LABELS.Unresolved,
        validationError: 'Food name is missing.',
      };
    }

    const qtyNum = Number(rawQty);
    if (rawQty === null || rawQty === undefined || rawQty === '' || Number.isNaN(qtyNum) || qtyNum <= 0) {
      return {
        resolved: false,
        product_name: rawName,
        brand_name: rawItem?.brand_name || null,
        quantity: null,
        logged_quantity: null,
        unit: rawUnit || null,
        logged_unit: rawUnit || null,
        calories: null,
        protein: null,
        carbohydrates: null,
        fats: null,
        fiber: null,
        verification_status: 'Unresolved',
        source_label: SOURCE_LABELS.Unresolved,
        validationError: `Missing or invalid quantity for "${rawName}". Please specify weight, volume, or servings.`,
      };
    }

    const normalizedQuery = normalizeFoodQuery(rawName);
    const prepPref = detectPreparationPreference(normalizedQuery);

    // Find best matching catalog product
    let bestProduct = null;
    let bestScore = 0;

    for (const candidate of catalog) {
      const score = this.scoreCatalogCandidate(candidate, normalizedQuery, prepPref);
      if (score > bestScore) {
        bestScore = score;
        bestProduct = candidate;
      }
    }

    // Threshold check (must be meaningful match >= 65)
    if (bestProduct && bestScore >= 65) {
      const { unit: mappedUnit, multiplier } = normalizeUnit(rawUnit, bestProduct);
      const effectiveQty = qtyNum * multiplier;

      if (!mappedUnit) {
        return {
          resolved: false,
          food_product_id: bestProduct.id,
          product_name: bestProduct.product_name,
          brand_name: bestProduct.brand_name,
          quantity: qtyNum,
          logged_quantity: qtyNum,
          unit: null,
          logged_unit: null,
          calories: null,
          protein: null,
          carbohydrates: null,
          fats: null,
          fiber: null,
          verification_status: 'Unresolved',
          source_label: SOURCE_LABELS.Unresolved,
          validationError: `Missing unit for "${bestProduct.product_name}" (e.g., g, ml, ${bestProduct.serving_unit || 'serving'}).`,
        };
      }

      try {
        const calc = calculateItemNutrients(bestProduct, effectiveQty, mappedUnit);
        const consistency = checkMacroCalorieConsistency(calc);
        const vStatus = bestProduct.verification_status || 'Unverified';
        const displayUnit = mappedUnit === 'serving' && bestProduct.serving_unit ? bestProduct.serving_unit : mappedUnit;
        const displayName =
          bestProduct.preparation_state && bestProduct.preparation_state !== 'Packaged' && !bestProduct.product_name.toLowerCase().includes(bestProduct.preparation_state.toLowerCase())
            ? `${bestProduct.product_name} (${bestProduct.preparation_state})`
            : bestProduct.product_name;

        return {
          resolved: true,
          locked: true,
          food_product_id: bestProduct.id,
          product_name: displayName,
          brand_name: bestProduct.brand_name,
          variant: bestProduct.variant,
          preparation_state: bestProduct.preparation_state,
          quantity: effectiveQty,
          logged_quantity: effectiveQty,
          unit: displayUnit,
          logged_unit: displayUnit,
          calories: calc.calories,
          protein: calc.protein,
          carbohydrates: calc.carbohydrates,
          fats: calc.fats,
          fiber: calc.fiber,
          verification_status: vStatus,
          source_name: bestProduct.source_name,
          source_label: SOURCE_LABELS[vStatus] || 'Unverified Label',
          macroConsistencyWarning: consistency.warning,
          matchScore: bestScore,
          resolutionTier:
            bestProduct.user_id !== null
              ? 'user_custom_catalog'
              : vStatus === 'Verified'
              ? 'verified_global_catalog'
              : 'packaging_catalog',
        };
      } catch (convErr) {
        return {
          resolved: false,
          food_product_id: bestProduct.id,
          product_name: bestProduct.product_name,
          brand_name: bestProduct.brand_name,
          quantity: qtyNum,
          logged_quantity: qtyNum,
          unit: rawUnit || null,
          logged_unit: rawUnit || null,
          calories: null,
          protein: null,
          carbohydrates: null,
          fats: null,
          fiber: null,
          verification_status: 'Unresolved',
          source_label: SOURCE_LABELS.Unresolved,
          validationError: `Unit conversion failed for "${bestProduct.product_name}": ${convErr.message}`,
        };
      }
    }

    // Tier 5: Clearly labelled AI Estimate ONLY if complete, explicitly numeric & consistent
    const hasExplicitAIProfile =
      rawItem?.calories !== null && rawItem?.calories !== undefined &&
      rawItem?.protein !== null && rawItem?.protein !== undefined &&
      (rawItem?.carbohydrates !== null && rawItem?.carbohydrates !== undefined || rawItem?.carbs !== null && rawItem?.carbs !== undefined) &&
      rawItem?.fats !== null && rawItem?.fats !== undefined;

    if (hasExplicitAIProfile) {
      const cal = Number(rawItem.calories);
      const prot = Number(rawItem.protein);
      const carbs = Number(rawItem.carbohydrates ?? rawItem.carbs);
      const fats = Number(rawItem.fats);
      const fiber = rawItem.fiber !== null && rawItem.fiber !== undefined ? Number(rawItem.fiber) : null;
      const { unit: mappedUnit, multiplier } = normalizeUnit(rawUnit || 'serving');
      const effectiveQty = qtyNum * multiplier;

      const consistency = checkMacroCalorieConsistency({
        calories: cal,
        protein: prot,
        carbohydrates: carbs,
        fats,
        fiber,
      });

      if (consistency.consistent) {
        return {
          resolved: true,
          locked: true,
          food_product_id: null,
          product_name: rawName,
          brand_name: rawItem.brand_name || 'AI Estimate',
          preparation_state: rawItem.preparation_state || 'Packaged',
          nutrition_basis: mappedUnit === 'ml' ? 'per_100ml' : mappedUnit === 'g' ? 'per_100g' : 'per_serving',
          quantity: effectiveQty,
          logged_quantity: effectiveQty,
          unit: mappedUnit || 'serving',
          logged_unit: mappedUnit || 'serving',
          calories: Number(cal.toFixed(2)),
          protein: Number(prot.toFixed(2)),
          carbohydrates: Number(carbs.toFixed(2)),
          fats: Number(fats.toFixed(2)),
          fiber: fiber !== null ? Number(fiber.toFixed(2)) : null,
          verification_status: 'Estimated',
          source_name: 'AI Estimated Profile (Requires User Approval)',
          source_label: SOURCE_LABELS.Estimated,
          macroConsistencyWarning: null,
          requiresApproval: true,
          resolutionTier: 'ai_estimate',
        };
      }

      // Reject inconsistent AI guesses cleanly instead of displaying contradictory totals!
      return {
        resolved: false,
        food_product_id: null,
        product_name: rawName,
        brand_name: rawItem.brand_name || null,
        quantity: qtyNum,
        logged_quantity: qtyNum,
        unit: rawUnit || null,
        logged_unit: rawUnit || null,
        calories: null,
        protein: null,
        carbohydrates: null,
        fats: null,
        fiber: null,
        verification_status: 'Unresolved',
        source_label: SOURCE_LABELS.Unresolved,
        validationError: `Nutritional data for "${rawName}" failed consistency verification (${consistency.warning}). Please clarify or add this product to Nutrition catalog.`,
      };
    }

    // Tier 6: Unresolved — NEVER assign silent 0s!
    return {
      resolved: false,
      food_product_id: null,
      product_name: rawName,
      brand_name: rawItem?.brand_name || null,
      quantity: qtyNum,
      logged_quantity: qtyNum,
      unit: rawUnit || null,
      logged_unit: rawUnit || null,
      calories: null,
      protein: null,
      carbohydrates: null,
      fats: null,
      fiber: null,
      verification_status: 'Unresolved',
      source_label: SOURCE_LABELS.Unresolved,
      validationError: `"${rawName}" was not found in the verified nutrition catalog and lacks complete nutritional values.`,
    };
  }

  /**
   * Resolve a list of meal items and compute deterministic totals.
   * Never hides missing/null fields by coercing to 0.
   */
  static async resolveMealItems(items, userId) {
    const catalog = await this.getCatalogForUser(userId);
    const resolvedItems = [];
    for (const item of items) {
      const resolved = await this.resolveSingleItem(item, userId, catalog);
      resolvedItems.push(resolved);
    }

    const unresolvedItems = resolvedItems.filter((i) => !i.resolved);
    const hasMissingValues = resolvedItems.some(
      (i) =>
        i.calories === null || i.calories === undefined ||
        i.protein === null || i.protein === undefined ||
        i.carbohydrates === null || i.carbohydrates === undefined ||
        i.fats === null || i.fats === undefined
    );

    const sumNullable = (field) => {
      if (resolvedItems.length === 0) return null;
      let sum = 0;
      for (const it of resolvedItems) {
        if (it[field] === null || it[field] === undefined || Number.isNaN(Number(it[field]))) {
          return null; // Preserve null if any item lacks this core macro
        }
        sum += Number(it[field]);
      }
      return Number(sum.toFixed(2));
    };

    const sumFiberNullable = () => {
      let sum = 0;
      let anyKnown = false;
      for (const it of resolvedItems) {
        if (it.fiber !== null && it.fiber !== undefined && !Number.isNaN(Number(it.fiber))) {
          sum += Number(it.fiber);
          anyKnown = true;
        }
      }
      return anyKnown ? Number(sum.toFixed(2)) : null;
    };

    const totalCalories = sumNullable('calories');
    const totalProtein = sumNullable('protein');
    const totalCarbs = sumNullable('carbohydrates');
    const totalFats = sumNullable('fats');
    const totalFiber = sumFiberNullable();

    const mealConsistency =
      totalCalories !== null && totalProtein !== null && totalCarbs !== null && totalFats !== null
        ? checkMacroCalorieConsistency({
            calories: totalCalories,
            protein: totalProtein,
            carbohydrates: totalCarbs,
            fats: totalFats,
            fiber: totalFiber,
          })
        : { consistent: true, warning: null };

    const validationErrors = [];
    for (const bad of unresolvedItems) {
      if (bad.validationError) validationErrors.push(bad.validationError);
    }
    if (hasMissingValues && validationErrors.length === 0) {
      validationErrors.push('One or more items have missing nutritional values.');
    }

    const allVerified =
      resolvedItems.length > 0 &&
      resolvedItems.every((i) => i.resolved && ['Verified', 'User_Approved', 'OCR_Confirmed'].includes(i.verification_status));

    const hasEstimated = resolvedItems.some((i) => i.verification_status === 'Estimated');
    const hasUnverified = resolvedItems.some((i) => i.verification_status === 'Unverified');

    const round1 = (v) => (v !== null ? Math.round((v + Number.EPSILON) * 10) / 10 : null);

    return {
      items: resolvedItems,
      total_calories: totalCalories !== null ? Math.round(totalCalories) : null,
      total_protein: round1(totalProtein),
      total_carbs: round1(totalCarbs),
      total_fats: round1(totalFats),
      total_fiber: round1(totalFiber),
      isValid: unresolvedItems.length === 0 && !hasMissingValues,
      validationErrors,
      macroConsistencyWarning: mealConsistency.warning,
      verificationSummary:
        unresolvedItems.length > 0
          ? 'Unresolved — Missing Nutrition Info'
          : allVerified
          ? 'Verified Catalog'
          : hasEstimated
          ? 'Contains AI Estimated Values (Approval Required)'
          : hasUnverified
          ? 'Contains Packaging Label Values (Unverified)'
          : 'User Verified',
      allCatalogVerified: allVerified,
      hasEstimated,
      hasUnverified,
    };
  }
}

module.exports = {
  FoodResolverService,
  SOURCE_LABELS,
  normalizeFoodQuery,
  normalizeUnit,
  checkMacroCalorieConsistency,
};
