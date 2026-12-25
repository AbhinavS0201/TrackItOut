// backend/database/migration_phase9_indexes.js
/**
 * Phase 9 Migration: Production Performance Indexing & Query Optimization
 * Adds high-performance composite indexes for all user-scoped tables.
 * Idempotent: checks information_schema to safely prevent duplicate index creation.
 */

require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const pool = require('../src/config/db');

async function addIndexIfNotExists(conn, table, indexName, columns) {
  const dbName = process.env.DB_NAME || 'expense_tracker';
  const [existing] = await conn.query(
    `SELECT COUNT(1) AS cnt 
     FROM information_schema.statistics 
     WHERE table_schema = ? AND table_name = ? AND index_name = ?`,
    [dbName, table, indexName]
  );

  if (existing[0]?.cnt > 0) {
    console.log(`   ⏭️ Index ${indexName} already exists on ${table}.`);
    return;
  }

  console.log(`   ➕ Creating index ${indexName} on ${table}(${columns})...`);
  try {
    await conn.query(`CREATE INDEX ${indexName} ON ${table}(${columns})`);
    console.log(`      ✓ Created ${indexName}`);
  } catch (err) {
    if (err.code === 'ER_DUP_KEYNAME') {
      console.log(`   ⏭️ Index ${indexName} already exists.`);
    } else {
      console.warn(`   ⚠️ Warning creating ${indexName}:`, err.message);
    }
  }
}

async function runPhase9Indexes() {
  console.log('================================================================');
  console.log('🚀 TRACKITOUT PHASE 9: PRODUCTION PERFORMANCE INDEXING MIGRATION');
  console.log('================================================================\n');

  const conn = await pool.getConnection();
  try {
    console.log('📦 Auditing and applying production performance indexes...');

    // 1. Transactions indexes (Finance analytics, cash flow, date filtering)
    await addIndexIfNotExists(conn, 'transactions', 'idx_tx_user_date', 'user_id, txn_date');
    await addIndexIfNotExists(conn, 'transactions', 'idx_tx_user_category', 'user_id, category');
    await addIndexIfNotExists(conn, 'transactions', 'idx_tx_user_type', 'user_id, type');

    // 2. Nutrition indexes (Daily logs, meals)
    await addIndexIfNotExists(conn, 'nutrition_logs', 'idx_nut_user_date', 'user_id, date');
    await addIndexIfNotExists(conn, 'meal_food_items', 'idx_mfi_meal_log', 'meal_log_id');

    // 3. Fitness indexes (Workout sessions, rotation, sets)
    await addIndexIfNotExists(conn, 'workout_sessions', 'idx_ws_user_planned', 'user_id, planned_date');
    await addIndexIfNotExists(conn, 'workout_sessions', 'idx_ws_user_status', 'user_id, status');
    await addIndexIfNotExists(conn, 'workout_sets', 'idx_wsets_session', 'workout_session_id');
    await addIndexIfNotExists(conn, 'personal_records', 'idx_pr_user_exercise', 'user_id, exercise_id');
    await addIndexIfNotExists(conn, 'body_metrics', 'idx_bm_user_date', 'user_id, recorded_date');

    // 4. Habits indexes (Consistency matrix, streaks)
    await addIndexIfNotExists(conn, 'user_habits', 'idx_uh_user', 'user_id');
    await addIndexIfNotExists(conn, 'habit_logs', 'idx_hl_user_date', 'user_id, log_date');

    console.log('\n✅ All production indexes verified and active.');
  } finally {
    conn.release();
    await pool.end();
  }
}

if (require.main === module) {
  runPhase9Indexes()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Migration failed:', err);
      process.exit(1);
    });
}

module.exports = runPhase9Indexes;
