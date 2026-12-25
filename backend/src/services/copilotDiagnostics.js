// backend/src/services/copilotDiagnostics.js
/**
 * Development-only Copilot Observability & Diagnostics Helper.
 * Never exposes API keys, Bearer tokens, DB passwords, or private user data in logs/responses.
 */

const crypto = require('crypto');

function redactSensitiveText(text) {
  if (!text) return text;
  return String(text)
    .replace(/key=[A-Za-z0-9_\-]+/gi, 'key=[REDACTED]')
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED]')
    .replace(/AIza[0-9A-Za-z\-_]{10,}/g, '[REDACTED_GEMINI_KEY]')
    .replace(/sk-[A-Za-z0-9\-_]{10,}/g, '[REDACTED_API_KEY]');
}

function createRequestDiagnostics(initial = {}) {
  const startTime = Date.now();
  return {
    requestId: `req_${crypto.randomUUID ? crypto.randomUUID().slice(0, 8) : Date.now()}`,
    provider: initial.provider || null,
    model: initial.model || null,
    apiAttempted: false,
    apiSuccess: false,
    apiError: null,
    fallbackUsed: false,
    fallbackReason: null,
    extractedIntent: null,
    selectedTool: null,
    foodMatches: [],
    nutritionSources: [],
    toolResult: null,
    validationOutcome: null,
    validationErrors: [],
    confirmationStatus: 'not_applicable',
    _startTime: startTime,
  };
}

function finalizeDiagnostics(diag) {
  const latencyMs = Date.now() - (diag._startTime || Date.now());
  const sanitized = {
    requestId: diag.requestId,
    provider: diag.provider,
    model: diag.model,
    apiAttempted: diag.apiAttempted,
    apiSuccess: diag.apiSuccess,
    apiError: diag.apiError ? redactSensitiveText(diag.apiError) : null,
    fallbackUsed: diag.fallbackUsed,
    fallbackReason: diag.fallbackReason ? redactSensitiveText(diag.fallbackReason) : null,
    extractedIntent: diag.extractedIntent,
    selectedTool: diag.selectedTool,
    foodMatches: diag.foodMatches,
    nutritionSources: diag.nutritionSources,
    toolResult: diag.toolResult,
    validationOutcome: diag.validationOutcome,
    validationErrors: diag.validationErrors,
    confirmationStatus: diag.confirmationStatus,
    latencyMs,
  };

  if (process.env.NODE_ENV !== 'production') {
    console.info('[COPILOT_DIAG]', JSON.stringify(sanitized));
    return sanitized;
  }

  // In production, do not attach internal diagnostics to HTTP responses
  return undefined;
}

module.exports = {
  redactSensitiveText,
  createRequestDiagnostics,
  finalizeDiagnostics,
};
