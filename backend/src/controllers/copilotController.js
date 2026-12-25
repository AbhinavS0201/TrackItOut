// backend/src/controllers/copilotController.js
/**
 * Controller for TrackItOut AI Copilot & Agentic Workflows.
 */

const LLMService = require('../services/llm/llmService');
const CopilotWorkflowEngine = require('../services/copilotWorkflowEngine');

class CopilotController {
  /**
   * GET /api/v1/copilot/status
   */
  static async getStatus(req, res) {
    try {
      const status = LLMService.getStatus();
      res.json({ success: true, data: status });
    } catch (err) {
      console.error('Error fetching copilot status:', err);
      res.status(500).json({ success: false, message: 'Failed to retrieve copilot status' });
    }
  }

  /**
   * POST /api/v1/copilot/chat
   * Body: { message: string, history?: array, pendingAction?: object | null }
   */
  static async chat(req, res) {
    try {
      const userId = req.userId || req.user?.id;
      const { message, history, pendingAction } = req.body;

      if (!message || typeof message !== 'string' || message.trim().length === 0) {
        return res.status(400).json({ success: false, message: 'Message is required' });
      }

      const response = await LLMService.chat({
        userId,
        message: message.trim(),
        history: Array.isArray(history) ? history : [],
        pendingAction: pendingAction && typeof pendingAction === 'object' ? pendingAction : null,
      });

      res.json({ success: true, data: response });
    } catch (err) {
      console.error('Copilot chat error:', err);
      res.status(500).json({
        success: false,
        message: err.message || 'Internal error processing chat query',
      });
    }
  }

  /**
   * POST /api/v1/copilot/confirm
   * Body: { action: object }
   */
  static async confirmAction(req, res) {
    try {
      const userId = req.userId || req.user?.id;
      const { action } = req.body;

      if (!action || typeof action !== 'object') {
        return res.status(400).json({ success: false, message: 'Action payload is required' });
      }

      const result = await LLMService.confirmAction({ userId, action });
      res.json({ success: true, data: result });
    } catch (err) {
      console.error('Copilot action confirmation error:', err);
      let statusCode = 500;
      if (err.message.startsWith('VALIDATION_ERROR') || err.message.startsWith('INVALID_ACTION')) {
        statusCode = 400;
      } else if (err.message.startsWith('DUPLICATE_CONFIRMATION') || err.message.startsWith('DUPLICATE_TRANSACTION')) {
        statusCode = 409;
      }
      res.status(statusCode).json({
        success: false,
        message: err.message || 'Failed to execute confirmed action',
      });
    }
  }

  /**
   * POST /api/v1/copilot/workflows/:workflowType
   */
  static async runWorkflow(req, res) {
    try {
      const userId = req.userId || req.user?.id;
      const { workflowType } = req.params;

      const result = await CopilotWorkflowEngine.runWorkflow(workflowType, userId);
      res.json({ success: true, data: result });
    } catch (err) {
      console.error('Copilot workflow error:', err);
      const statusCode = err.message.startsWith('UNKNOWN_WORKFLOW') ? 400 : 500;
      res.status(statusCode).json({
        success: false,
        message: err.message || 'Failed to run agentic workflow',
      });
    }
  }
}

module.exports = CopilotController;
