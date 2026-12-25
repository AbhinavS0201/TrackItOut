// backend/src/routes/copilotRoutes.js
const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const CopilotController = require('../controllers/copilotController');

// All Copilot endpoints require JWT authentication & strict tenant isolation
router.use(auth);

// Copilot Status & Provider Information
router.get('/status', CopilotController.getStatus);

// Natural Language Chat & Tool Execution
router.post('/chat', CopilotController.chat);

// Confirmation Gate for Consequential Write Actions
router.post('/confirm', CopilotController.confirmAction);

// Agentic Workflows (daily_review, weekly_review, nutrition_review, workout_review, spending_review)
router.post('/workflows/:workflowType', CopilotController.runWorkflow);

module.exports = router;
