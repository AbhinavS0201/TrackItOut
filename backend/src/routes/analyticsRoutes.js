// backend/src/routes/analyticsRoutes.js
const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const analyticsController = require('../controllers/analyticsController');

// All analytics routes require JWT authentication & user tenancy
router.use(auth);

// Unified & Core Domain Analytics
router.get('/overview', (req, res) => analyticsController.getUnifiedAnalytics(req, res));
router.get('/finance', (req, res) => analyticsController.getFinanceAnalytics(req, res));
router.get('/nutrition', (req, res) => analyticsController.getNutritionAnalytics(req, res));
router.get('/fitness', (req, res) => analyticsController.getFitnessAnalytics(req, res));
router.get('/habits', (req, res) => analyticsController.getHabitsAnalytics(req, res));

// Habits Persistence Operations
router.post('/habits', (req, res) => analyticsController.createCustomHabit(req, res));
router.post('/habits/:habitId/log', (req, res) => analyticsController.logHabitCompletion(req, res));

module.exports = router;
