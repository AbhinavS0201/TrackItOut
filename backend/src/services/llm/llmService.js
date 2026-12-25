// backend/src/services/llm/llmService.js
/**
 * Master LLM & Copilot Orchestrator for TrackItOut.
 *
 * Pipeline:
 * 1. Authenticate userId & initialize observability diagnostics.
 * 2. Handle explicit pending cancellation deterministically.
 * 3. Retrieve authoritative user snapshot via CopilotRAGService.
 * 4. If genuine LLM provider is configured:
 *    - Pass current user message + concise non-bleeding conversation history + optional active pendingAction.
 *    - Enforce strict rule: LLM extracts food names/quantities/units/brands/prep state ONLY;
 *      backend FoodResolverService + nutritionCalculator computes all known macros deterministically.
 *    - Execute read tools (`query_*`) immediately + synthesize natural reply.
 *    - Stage write tools (`stage_*`) through CopilotToolRegistry (never writes before user confirms).
 * 5. If LLM fails/times out/is unconfigured:
 *    - Do NOT pretend live AI succeeded. Record explicit error & fallbackReason in diagnostics
 *      and clearly inform user while falling back to CopilotOfflineEngine.
 */

const { getLLMProvider } = require('./llmProvider');
const CopilotRAGService = require('../copilotRAGService');
const { TOOL_DEFINITIONS, CopilotToolRegistry } = require('../copilotToolRegistry');
const { CopilotOfflineEngine } = require('../copilotOfflineEngine');
const { createRequestDiagnostics, finalizeDiagnostics } = require('../copilotDiagnostics');

/**
 * Filter chat history so previously confirmed/logged meals don't bleed into a brand new entry.
 */
function buildSafeHistory(history) {
  if (!Array.isArray(history)) return [];
  const filtered = [];
  for (const h of history.slice(-6)) {
    if (!h || !h.text) continue;
    // Skip confirmed success banners or staged meal cards from raw text history to prevent food bleed
    if (h.sender === 'copilot' && (h.text.startsWith('✅') || h.text.includes('Resolved **') || h.text.includes('Action cancelled'))) {
      continue;
    }
    filtered.push({
      role: h.sender === 'user' ? 'user' : 'assistant',
      content: String(h.text).slice(0, 400),
    });
  }
  return filtered.slice(-4);
}

class LLMService {
  static getStatus() {
    const provider = getLLMProvider();
    const isConfigured = provider.isConfigured();

    return {
      status: isConfigured ? 'connected' : 'offline_deterministic',
      isLiveAI: isConfigured,
      provider: isConfigured ? provider.name : 'offline_deterministic_engine',
      model: isConfigured ? provider.model : 'nlu-pattern-engine-v2',
      toolsCount: TOOL_DEFINITIONS.length,
      configInstructions: isConfigured
        ? 'Live AI is connected and operational.'
        : 'To activate live LLM calling, configure GEMINI_API_KEY or OPENAI_API_KEY in backend/.env.',
    };
  }

  static async chat({ userId, message, history = [], pendingAction = null }) {
    if (!userId) {
      throw new Error('AUTH_REQUIRED: User identity is mandatory');
    }

    const provider = getLLMProvider();
    const diag = createRequestDiagnostics({
      provider: provider.isConfigured() ? provider.name : 'offline_deterministic_engine',
      model: provider.isConfigured() ? provider.model : 'nlu-pattern-engine-v2',
    });

    // Explicit cancellation of an active pending entry
    if (
      pendingAction?.status === 'pending' &&
      /^(cancel|discard|abort|clear|never\s*mind|forget it)\b/i.test(message.trim())
    ) {
      diag.extractedIntent = 'cancel_pending';
      diag.selectedTool = 'cancel_pending_action';
      diag.toolResult = 'success';
      diag.validationOutcome = 'valid';
      diag.confirmationStatus = 'cancelled';
      return {
        reply: 'Pending entry cancelled. No records were saved.',
        toolExecuted: 'cancel_pending_action',
        stagedAction: null,
        pendingActionCleared: true,
        provider: 'system',
        model: 'deterministic',
        mode: 'deterministic_control',
        diagnostics: finalizeDiagnostics(diag),
      };
    }

    // 1. Retrieve isolated User Context Snapshot (RAG)
    const userSnapshot = await CopilotRAGService.getUserContextSnapshot(userId);
    const ragContextPrompt = CopilotRAGService.formatPromptContext(userSnapshot);

    const activePendingContext =
      pendingAction && pendingAction.status === 'pending'
        ? `\n### [ACTIVE UNCONFIRMED PENDING ENTRY]\n` +
          `Module: ${pendingAction.module} | Type: ${pendingAction.type} | ActionId: ${pendingAction.actionId}\n` +
          `Items/Details: ${JSON.stringify(pendingAction.items || pendingAction.sets || pendingAction.summary)}\n` +
          `RULE: ONLY set pending_operation="append" or "edit" if the user explicitly asks to add to, update, remove from, or cancel THIS pending entry. Otherwise treat as pending_operation="new" and extract ONLY foods mentioned in the CURRENT message.\n`
        : `\n### [NO ACTIVE PENDING ENTRY]\nRULE: Treat every food/expense/workout request as pending_operation="new". NEVER merge foods from earlier chat messages!\n`;

    // 2. If genuine LLM provider is configured, invoke it first (NO silent hiding on failure)
    if (provider.isConfigured()) {
      diag.apiAttempted = true;
      try {
        const systemInstruction = `
You are TrackItOut Copilot, a personal life intelligence assistant for TrackItOut: "Track everything. Understand yourself. Improve every day."

CRITICAL DATA & TOOL RULES:
1. For logging meals, extract ONLY the food items explicitly mentioned in the CURRENT user message (product_name, brand_name if given, preparation_state such as Raw/Roasted/Grilled/Boiled/Stewed, quantity, unit, and meal_type).
2. NEVER copy food items from earlier confirmed/historical turns into a new meal entry. Only set pending_operation="append" or "edit" if [ACTIVE UNCONFIRMED PENDING ENTRY] exists AND the user explicitly asks to add to or modify it.
3. For known catalog foods (Pintola Oats, BigMuscles Whey, Amul Lassi, Milky Mist Paneer, Chicken Breast, Boiled Egg, Cow Milk, Black Coffee, AS-IT-IS Soy Protein Isolate), DO NOT calculate or pass macros — leave calories/protein/carbs/fats undefined so the backend catalog calculator computes exact deterministic values! Only estimate macros if the food is completely custom/not in catalog AND you are reasonably confident, OR ask clarification if quantity/unit is missing.
4. Never invent missing quantities or unknown nutrients. If the user does not specify a quantity (e.g. "I had oats"), call stage_meal_log ONLY if quantity is clear, or ask for quantity first.
5. Never claim an action is saved until confirmed.
6. Support English, Telugu written in English (e.g. "karchu pettanu", "tinnanu", "neellu taaganu"), and mixed-language inputs.

${activePendingContext}
${ragContextPrompt}
`;

        const safeHistory = buildSafeHistory(history);
        const messages = [...safeHistory, { role: 'user', content: message }];

        const llmResult = await provider.generateResponse({
          systemInstruction,
          messages,
          tools: TOOL_DEFINITIONS,
          temperature: 0.15,
        });

        if (llmResult.success && llmResult.type === 'tool_call') {
          diag.apiSuccess = true;
          const { name, arguments: args } = llmResult.toolCall;
          diag.selectedTool = name;

          if (name === 'cancel_pending_action') {
            diag.extractedIntent = 'cancel_pending';
            diag.toolResult = 'success';
            diag.confirmationStatus = 'cancelled';
            return {
              reply: 'Pending entry cancelled. No changes were saved.',
              toolExecuted: name,
              stagedAction: null,
              pendingActionCleared: true,
              provider: provider.name,
              model: provider.model,
              mode: 'live_llm',
              diagnostics: finalizeDiagnostics(diag),
            };
          }

          if (name.startsWith('query_')) {
            diag.extractedIntent = name;
            const readResult = await CopilotToolRegistry.executeReadTool(name, args, userId);
            diag.toolResult = 'success';
            diag.validationOutcome = 'valid';

            const followUpMessages = [
              ...messages,
              { role: 'assistant', content: `Called read tool ${name} with args ${JSON.stringify(args)}.` },
              {
                role: 'user',
                content: `Authoritative database result from ${name}:\n${JSON.stringify(
                  readResult.data
                )}\n\nSummarize these exact verified numbers concisely. Do NOT invent missing metrics or replace null/unknown values with 0.`,
              },
            ];

            const summaryResult = await provider.generateResponse({
              systemInstruction,
              messages: followUpMessages,
              tools: [],
              temperature: 0.15,
            });

            const replyText =
              summaryResult.success && summaryResult.type === 'text' && summaryResult.text
                ? summaryResult.text
                : `Verified metrics (${name}):\n${JSON.stringify(readResult.data, null, 2)}`;

            return {
              reply: replyText,
              toolExecuted: name,
              toolData: readResult.data,
              stagedAction: null,
              provider: provider.name,
              model: provider.model,
              mode: 'live_llm',
              diagnostics: finalizeDiagnostics(diag),
            };
          }

          if (name.startsWith('stage_')) {
            diag.extractedIntent = args.pending_operation === 'append' ? 'append_to_pending' : args.pending_operation === 'edit' ? 'edit_pending' : 'new_entry';
            const staged = await CopilotToolRegistry.stageWriteAction(name, args, userId, { pendingAction });
            diag.toolResult = staged.isValid ? 'staged' : 'validation_failed';
            diag.validationOutcome = staged.isValid ? 'valid' : 'invalid';
            diag.validationErrors = staged.validationErrors || [];
            diag.confirmationStatus = staged.isValid ? 'pending' : 'blocked_invalid';

            if (staged.module === 'Nutrition' && Array.isArray(staged.items)) {
              diag.foodMatches = staged.items.map((it) => ({
                product_name: it.product_name,
                food_product_id: it.food_product_id,
                verification_status: it.verification_status,
                resolutionTier: it.resolutionTier || null,
              }));
              diag.nutritionSources = [...new Set(staged.items.map((it) => it.source_label))];
            }

            const reply = staged.isValid
              ? `I have prepared this entry (**${staged.verificationSummary || staged.module}**). Please review carefully and confirm below:`
              : `⚠️ **Confirmation blocked due to missing or invalid details**:\n• ${(staged.validationErrors || []).join('\n• ')}`;

            return {
              reply,
              toolExecuted: name,
              stagedAction: staged,
              provider: provider.name,
              model: provider.model,
              mode: 'live_llm',
              diagnostics: finalizeDiagnostics(diag),
            };
          }
        }

        if (llmResult.success && llmResult.type === 'text') {
          diag.apiSuccess = true;
          diag.extractedIntent = 'conversational_reply';
          diag.toolResult = 'text_response';
          diag.validationOutcome = 'valid';
          return {
            reply: llmResult.text,
            toolExecuted: null,
            stagedAction: null,
            provider: provider.name,
            model: provider.model,
            mode: 'live_llm',
            diagnostics: finalizeDiagnostics(diag),
          };
        }

        // Provider returned explicit non-success (e.g. 429 quota, 404 model, timeout)
        diag.apiSuccess = false;
        diag.apiError = llmResult.error || 'Unknown provider failure';
        diag.fallbackUsed = true;
        diag.fallbackReason = `Provider ${provider.name} (${provider.model}) returned error: ${diag.apiError}`;
      } catch (err) {
        diag.apiSuccess = false;
        diag.apiError = err.message || 'Unhandled provider exception';
        diag.fallbackUsed = true;
        diag.fallbackReason = `Provider ${provider.name} exception: ${diag.apiError}`;
      }
    } else {
      diag.fallbackUsed = true;
      diag.fallbackReason = 'No LLM API key configured in backend environment.';
    }

    // 3. Deterministic Offline Fallback Engine (NEVER hides provider error when API failed)
    const offlineResult = await CopilotOfflineEngine.processCommand(message, userSnapshot, { pendingAction });
    diag.extractedIntent = offlineResult.extractedIntent || 'offline_nlu';
    diag.selectedTool = offlineResult.toolExecuted || null;

    if (offlineResult.stagedAction) {
      const st = offlineResult.stagedAction;
      diag.toolResult = st.isValid ? 'staged' : 'validation_failed';
      diag.validationOutcome = st.isValid ? 'valid' : 'invalid';
      diag.validationErrors = st.validationErrors || [];
      diag.confirmationStatus = st.isValid ? 'pending' : 'blocked_invalid';
      if (st.module === 'Nutrition' && Array.isArray(st.items)) {
        diag.foodMatches = st.items.map((it) => ({
          product_name: it.product_name,
          food_product_id: it.food_product_id,
          verification_status: it.verification_status,
          resolutionTier: it.resolutionTier || null,
        }));
        diag.nutritionSources = [...new Set(st.items.map((it) => it.source_label))];
      }
    } else if (offlineResult.pendingActionCleared) {
      diag.confirmationStatus = 'cancelled';
      diag.toolResult = 'success';
      diag.validationOutcome = 'valid';
    } else {
      diag.toolResult = offlineResult.toolExecuted ? 'success' : 'clarification';
      diag.validationOutcome = 'valid';
    }

    // Surface honest fallback notice if configured live provider failed!
    const finalReply =
      diag.apiAttempted && !diag.apiSuccess
        ? `⚠️ *Live AI (${provider.name}) unavailable (${diag.apiError.includes('429') ? 'Quota/Rate Limit reached' : 'Provider Error'}); processed deterministically via Offline Engine.*\n\n${offlineResult.reply}`
        : offlineResult.reply;

    return {
      ...offlineResult,
      reply: finalReply,
      provider: 'offline_deterministic_engine',
      model: 'nlu-pattern-engine-v2',
      mode: 'deterministic_fallback',
      providerError: diag.apiAttempted && !diag.apiSuccess ? diag.apiError : null,
      diagnostics: finalizeDiagnostics(diag),
    };
  }

  /**
   * Execute Confirmed Action with diagnostics
   */
  static async confirmAction({ userId, action }) {
    if (!userId) throw new Error('AUTH_REQUIRED: User identity is mandatory');
    const diag = createRequestDiagnostics({ provider: 'deterministic_confirmation_gate', model: 'validator-v2' });
    diag.extractedIntent = 'confirm_action';
    diag.selectedTool = action?.module || 'unknown';

    try {
      const result = await CopilotToolRegistry.executeConfirmedAction(action, userId);
      diag.toolResult = 'success';
      diag.validationOutcome = 'valid';
      diag.confirmationStatus = 'confirmed';
      return {
        ...result,
        diagnostics: finalizeDiagnostics(diag),
      };
    } catch (err) {
      diag.toolResult = 'error';
      diag.validationOutcome = 'invalid';
      diag.validationErrors = [err.message];
      diag.confirmationStatus = err.message.startsWith('DUPLICATE') ? 'duplicate_rejected' : 'blocked_invalid';
      finalizeDiagnostics(diag);
      throw err;
    }
  }
}

module.exports = LLMService;
