// backend/database/rollback_phase9_indexes.js
/**
 * Phase 9 Rollback: Reverts production composite performance indexes.
 * Safe & Non-destructive: Only drops the 12 performance indexes added in Phase 9.
 * Does NOT drop tables, alter columns, or modify user records.
 */

require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const pool = require('../src/config/db');

async function dropIndexIfExists(conn, table, indexName) {
  const dbName = process.env.DB_NAME || 'expense_tracker';
  const [existing] = await conn.query(
    `SELECT COUNT(1) AS cnt 
     FROM information_schema.statistics 
     WHERE table_schema = ? AND table_name = ? AND index_name = ?`,
    [dbName, table, indexName]
  );

  if (!existing[0] || existing[0].cnt === 0) {
    console.log(`   ⏭️ Index ${indexName} does not exist on ${table}.`);
    return;
  }

  console.log(`   ➖ Dropping index ${indexName} on ${table}...`);
  try {
    await conn.query(`DROP INDEX ${indexName} ON ${table}`);
    console.log(`      ✓ Dropped ${indexName}`);
  } catch (err) {
    console.warn(`   ⚠️ Warning dropping ${indexName}:`, err.message);
  }
}

async function rollbackPhase9Indexes() {
  console.log('================================================================');
  console.log('⏪ TRACKITOUT PHASE 9: ROLLBACK PRODUCTION PERFORMANCE INDEXES');
  console.log('================================================================\n');

  const conn = await pool.getConnection();
  try {
    console.log('📦 Reverting production performance indexes (Tables and data remain untouched)...');

    // 1. Transactions indexes
    await dropIndexIfExists(conn, 'transactions', 'idx_tx_user_date');
    await dropIndexIfExists(conn, 'transactions', 'idx_tx_user_category');
    await dropIndexIfExists(conn, 'transactions', 'idx_tx_user_type');

    // 2. Nutrition indexes
    await dropIndexIfExists(conn, 'nutrition_logs', 'idx_nut_user_date');
    await dropIndexIfExists(conn, 'meal_food_items', 'idx_mfi_meal_log');

    // 3. Fitness indexes
    await dropIndexIfExists(conn, 'workout_sessions', 'idx_ws_user_planned');
    await dropIndexIfExists(conn, 'workout_sessions', 'idx_ws_user_status');
    await dropIndexIfExists(conn, 'workout_sets', 'idx_wsets_session');
    await dropIndexIfExists(conn, 'personal_records', 'idx_pr_user_exercise');
    await dropIndexIfExists(conn, 'body_metrics', 'idx_bm_user_date');

    // 4. Habits indexes
    await dropIndexIfExists(conn, 'user_habits', 'idx_uh_user');
    await dropIndexIfExists(conn, 'habit_logs', 'idx_hl_user_date');

    console.log('\n✅ Phase 9 index rollback complete. Tables & user data are intact.');
  } finally {
    conn.release();
    await pool.end();
  }
}

if (require.main === module) {
  rollbackPhase9Indexes()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Rollback failed:', err);
      process.exit(1);
    });
}

module.exports = rollbackPhase9Indexes;
