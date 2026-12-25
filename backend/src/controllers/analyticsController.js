// backend/src/controllers/analyticsController.js
const analyticsService = require('../services/analyticsService');
const pool = require('../config/db');

class AnalyticsController {
  async getUnifiedAnalytics(req, res) {
    try {
      const userId = req.userId;
      const { timeRange = '30d', startDate, endDate } = req.query;
      const data = await analyticsService.getUnifiedAnalytics(userId, timeRange, startDate, endDate);
      res.json({ success: true, data });
    } catch (err) {
      console.error('Unified analytics error:', err);
      res.status(500).json({ success: false, message: 'Failed to retrieve unified analytics', error: err.message });
    }
  }

  async getFinanceAnalytics(req, res) {
    try {
      const userId = req.userId;
      const { timeRange = '30d', startDate, endDate } = req.query;
      const data = await analyticsService.getFinanceAnalytics(userId, timeRange, startDate, endDate);
      res.json({ success: true, data });
    } catch (err) {
      console.error('Finance analytics error:', err);
      res.status(500).json({ success: false, message: 'Failed to retrieve finance analytics', error: err.message });
    }
  }

  async getNutritionAnalytics(req, res) {
    try {
      const userId = req.userId;
      const { timeRange = '30d', startDate, endDate } = req.query;
      const data = await analyticsService.getNutritionAnalytics(userId, timeRange, startDate, endDate);
      res.json({ success: true, data });
    } catch (err) {
      console.error('Nutrition analytics error:', err);
      res.status(500).json({ success: false, message: 'Failed to retrieve nutrition analytics', error: err.message });
    }
  }

  async getFitnessAnalytics(req, res) {
    try {
      const userId = req.userId;
      const { timeRange = '30d', startDate, endDate } = req.query;
      const data = await analyticsService.getFitnessAnalytics(userId, timeRange, startDate, endDate);
      res.json({ success: true, data });
    } catch (err) {
      console.error('Fitness analytics error:', err);
      res.status(500).json({ success: false, message: 'Failed to retrieve fitness analytics', error: err.message });
    }
  }

  async getHabitsAnalytics(req, res) {
    try {
      const userId = req.userId;
      const { timeRange = '30d', startDate, endDate } = req.query;
      const data = await analyticsService.getHabitsAnalytics(userId, timeRange, startDate, endDate);
      res.json({ success: true, data });
    } catch (err) {
      console.error('Habits analytics error:', err);
      res.status(500).json({ success: false, message: 'Failed to retrieve habits analytics', error: err.message });
    }
  }

  async createCustomHabit(req, res) {
    try {
      const userId = req.userId;
      const { name, category = 'General', frequency = 'Daily' } = req.body;
      if (!name || !name.trim()) {
        return res.status(400).json({ success: false, message: 'Habit name is required' });
      }

      await analyticsService.ensureHabitTables();
      const [result] = await pool.query(
        `INSERT INTO user_habits (user_id, name, category, frequency) VALUES (?, ?, ?, ?)`,
        [userId, name.trim(), category, frequency]
      );

      res.status(201).json({
        success: true,
        message: 'Custom habit created successfully',
        data: { id: result.insertId, name: name.trim(), category, frequency },
      });
    } catch (err) {
      console.error('Create custom habit error:', err);
      res.status(500).json({ success: false, message: 'Failed to create habit', error: err.message });
    }
  }

  async logHabitCompletion(req, res) {
    try {
      const userId = req.userId;
      const { habitId } = req.params;
      const { date = new Date().toISOString().split('T')[0], completed = true } = req.body;

      await analyticsService.ensureHabitTables();
      await pool.query(
        `INSERT INTO habit_logs (user_id, habit_id, log_date, completed) 
        VALUES (?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE completed = VALUES(completed)`,
        [userId, habitId, date, completed ? 1 : 0]
      );

      res.json({ success: true, message: 'Habit log updated successfully' });
    } catch (err) {
      console.error('Log habit completion error:', err);
      res.status(500).json({ success: false, message: 'Failed to update habit log', error: err.message });
    }
  }
}

module.exports = new AnalyticsController();
