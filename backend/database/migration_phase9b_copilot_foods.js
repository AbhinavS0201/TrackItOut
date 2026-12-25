// backend/database/migration_phase9b_copilot_foods.js
/**
 * Non-destructive, idempotent seed migration adding standard whole-food
 * and supplement reference entries to `food_products` via unique `seed_key`.
 *
 * Preserves all existing user records and existing 8 catalog items untouched.
 */

require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const pool = require('../src/config/db');

const REFERENCE_FOODS = [
  {
    seed_key: 'seed_boiled_egg_usda',
    brand_name: 'Generic',
    product_name: 'Boiled Egg',
    variant: 'Whole Hard-Boiled',
    preparation_state: 'Boiled',
    nutrition_basis: 'per_serving',
    serving_quantity: 1.0,
    serving_unit: 'serving',
    serving_weight_g: 50.0,
    serving_volume_ml: null,
    density_g_per_ml: null,
    calories: 77.5,
    protein: 6.3,
    carbohydrates: 0.56,
    fats: 5.3,
    fiber: 0.0,
    sugar: 0.56,
    sodium_mg: 62.0,
    verification_status: 'Verified',
    source_name: 'USDA FoodData Central SR Legacy',
    source_reference: 'FDC ID 173424 (1 large egg = 50g)',
  },
  {
    seed_key: 'seed_toned_milk_ifct',
    brand_name: 'Generic',
    product_name: 'Cow Milk',
    variant: 'Toned (3% Fat)',
    preparation_state: 'Packaged',
    nutrition_basis: 'per_100ml',
    serving_quantity: 1.0,
    serving_unit: 'cup',
    serving_weight_g: null,
    serving_volume_ml: 250.0,
    density_g_per_ml: 1.03,
    calories: 58.0,
    protein: 3.2,
    carbohydrates: 4.8,
    fats: 3.0,
    fiber: 0.0,
    sugar: 4.8,
    sodium_mg: 44.0,
    verification_status: 'Verified',
    source_name: 'IFCT / FSSAI Reference Standard',
    source_reference: 'Toned Milk 3.0% Fat per 100ml',
  },
  {
    seed_key: 'seed_black_coffee_usda',
    brand_name: 'Generic',
    product_name: 'Black Coffee',
    variant: 'Brewed Unsweetened (Without Sugar)',
    preparation_state: 'Boiled',
    nutrition_basis: 'per_100ml',
    serving_quantity: 1.0,
    serving_unit: 'cup',
    serving_weight_g: null,
    serving_volume_ml: 150.0,
    density_g_per_ml: 1.0,
    calories: 1.0,
    protein: 0.12,
    carbohydrates: 0.0,
    fats: 0.0,
    fiber: 0.0,
    sugar: 0.0,
    sodium_mg: 2.0,
    verification_status: 'Verified',
    source_name: 'USDA FoodData Central SR Legacy',
    source_reference: 'FDC ID 171890 (Coffee, brewed, prepared with tap water)',
  },
  {
    seed_key: 'seed_asitis_soy_isolate',
    brand_name: 'AS-IT-IS Nutrition',
    product_name: 'Soy Protein Isolate',
    variant: 'Unflavored',
    preparation_state: 'Packaged',
    nutrition_basis: 'per_serving',
    serving_quantity: 1.0,
    serving_unit: 'scoop',
    serving_weight_g: 30.0,
    serving_volume_ml: null,
    density_g_per_ml: null,
    calories: 112.0,
    protein: 27.0,
    carbohydrates: 0.5,
    fats: 0.2,
    fiber: 0.0,
    sugar: 0.0,
    sodium_mg: 280.0,
    verification_status: 'Unverified',
    source_name: 'AS-IT-IS Nutrition Packaging Declaration',
    source_reference: 'Unflavored 30g scoop label',
  },
];

async function runPhase9bCopilotFoodsMigration() {
  const conn = await pool.getConnection();
  try {
    let inserted = 0;
    for (const f of REFERENCE_FOODS) {
      const [existing] = await conn.query(
        'SELECT id FROM food_products WHERE seed_key = ? LIMIT 1',
        [f.seed_key]
      );
      if (existing.length > 0) {
        continue;
      }

      await conn.query(
        `INSERT INTO food_products (
          user_id, seed_key, brand_name, product_name, variant, preparation_state,
          nutrition_basis, serving_quantity, serving_unit, serving_weight_g, serving_volume_ml,
          density_g_per_ml, calories, protein, carbohydrates, fats, fiber, sugar, sodium_mg,
          verification_status, source_name, source_reference, is_custom, is_user_modified
        ) VALUES (
          NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0
        )`,
        [
          f.seed_key,
          f.brand_name,
          f.product_name,
          f.variant,
          f.preparation_state,
          f.nutrition_basis,
          f.serving_quantity,
          f.serving_unit,
          f.serving_weight_g,
          f.serving_volume_ml,
          f.density_g_per_ml,
          f.calories,
          f.protein,
          f.carbohydrates,
          f.fats,
          f.fiber,
          f.sugar,
          f.sodium_mg,
          f.verification_status,
          f.source_name,
          f.source_reference,
        ]
      );
      inserted++;
      console.log(`   ✓ Seeded ${f.brand_name} ${f.product_name} (${f.seed_key})`);
    }
    console.log(`✅ Phase 9b reference foods migration complete (${inserted} newly added).`);
  } finally {
    conn.release();
  }
}

if (require.main === module) {
  runPhase9bCopilotFoodsMigration()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Migration failed:', err);
      process.exit(1);
    });
}

module.exports = runPhase9bCopilotFoodsMigration;
