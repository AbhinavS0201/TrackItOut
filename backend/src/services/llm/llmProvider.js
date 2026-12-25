// backend/src/services/llm/llmProvider.js
/**
 * Provider-independent LLM Service Architecture for TrackItOut Copilot.
 * Supports Google Gemini, OpenAI, Anthropic, and resilient offline fallback.
 * API keys are strictly kept on the backend in environment variables.
 */

class BaseLLMProvider {
  constructor(name, apiKey, model) {
    this.name = name;
    this.apiKey = apiKey;
    this.model = model;
    this.timeoutMs = 12000; // 12-second timeout guard
  }

  isConfigured() {
    return Boolean(this.apiKey && this.apiKey.trim().length > 0);
  }

  async generateResponse({ systemInstruction, messages, tools, temperature = 0.2 }) {
    throw new Error('generateResponse must be implemented by subclass');
  }
}

/**
 * Sanitize JSON Schema parameters so Gemini REST Schema accepts them cleanly
 * (Gemini Schema rejects numeric `enum` arrays).
 */
function sanitizeGeminiSchema(schema) {
  if (!schema || typeof schema !== 'object') return schema;
  const copy = { ...schema };

  if (copy.type && copy.type !== 'string' && Array.isArray(copy.enum)) {
    const allowed = copy.enum.join(', ');
    delete copy.enum;
    copy.description = copy.description
      ? `${copy.description} (allowed values: ${allowed})`
      : `Allowed values: ${allowed}`;
  }

  if (copy.properties && typeof copy.properties === 'object') {
    const cleanProps = {};
    for (const [k, v] of Object.entries(copy.properties)) {
      cleanProps[k] = sanitizeGeminiSchema(v);
    }
    copy.properties = cleanProps;
  }

  if (copy.items) {
    copy.items = sanitizeGeminiSchema(copy.items);
  }

  return copy;
}

/**
 * Google Gemini Provider (REST v1beta generateContent)
 */
class GeminiProvider extends BaseLLMProvider {
  constructor(apiKey, model = 'gemini-3.5-flash-lite') {
    super('gemini', apiKey, model);
  }

  async generateResponse({ systemInstruction, messages, tools, temperature = 0.2 }) {
    if (!this.isConfigured()) {
      return { success: false, error: 'GEMINI_API_KEY_NOT_CONFIGURED', status: 401 };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent?key=${this.apiKey}`;

      // Convert messages to Gemini format (role: user | model)
      const contents = messages.map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: Array.isArray(m.parts) ? m.parts : [{ text: m.content }],
      }));

      const body = {
        contents,
        generationConfig: {
          temperature,
          maxOutputTokens: 1024,
        },
      };

      if (systemInstruction) {
        body.systemInstruction = {
          parts: [{ text: systemInstruction }],
        };
      }

      // Convert tools if provided
      if (tools && tools.length > 0) {
        body.tools = [
          {
            functionDeclarations: tools.map((t) => ({
              name: t.name,
              description: t.description,
              parameters: sanitizeGeminiSchema(t.parameters),
            })),
          },
        ];
      }

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      clearTimeout(timer);

      if (!res.ok) {
        const errorText = await res.text();
        return {
          success: false,
          error: `Gemini API error (${res.status}): ${errorText.slice(0, 200)}`,
          status: res.status,
        };
      }

      const data = await res.json();
      const candidate = data.candidates?.[0];
      const parts = candidate?.content?.parts || [];

      if (parts.length === 0) {
        return { success: false, error: 'Empty response from Gemini API' };
      }

      // Check if model called a function/tool (scan all parts, ignoring thinking text)
      const fnPart = parts.find((p) => p.functionCall);
      if (fnPart?.functionCall) {
        return {
          success: true,
          type: 'tool_call',
          toolCall: {
            name: fnPart.functionCall.name,
            arguments: fnPart.functionCall.args || {},
          },
          rawParts: parts,
          text: null,
          provider: 'gemini',
          model: this.model,
        };
      }

      const text = parts
        .filter((p) => typeof p.text === 'string' && !p.thought)
        .map((p) => p.text)
        .join('');

      return {
        success: true,
        type: 'text',
        text,
        provider: 'gemini',
        model: this.model,
      };
    } catch (err) {
      clearTimeout(timer);
      const isTimeout = err.name === 'AbortError';
      return {
        success: false,
        error: isTimeout ? 'Gemini API request timed out' : err.message,
        isTimeout,
      };
    }
  }
}

/**
 * OpenAI / Compatible Provider (Chat Completions)
 */
class OpenAIProvider extends BaseLLMProvider {
  constructor(apiKey, model = 'gpt-4o-mini') {
    super('openai', apiKey, model);
  }

  async generateResponse({ systemInstruction, messages, tools, temperature = 0.2 }) {
    if (!this.isConfigured()) {
      return { success: false, error: 'OPENAI_API_KEY_NOT_CONFIGURED', status: 401 };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const url = 'https://api.openai.com/v1/chat/completions';

      const formattedMessages = [];
      if (systemInstruction) {
        formattedMessages.push({ role: 'system', content: systemInstruction });
      }
      for (const m of messages) {
        formattedMessages.push({ role: m.role, content: m.content });
      }

      const body = {
        model: this.model,
        messages: formattedMessages,
        temperature,
        max_tokens: 1024,
      };

      if (tools && tools.length > 0) {
        body.tools = tools.map((t) => ({
          type: 'function',
          function: {
            name: t.name,
            description: t.description,
            parameters: t.parameters,
          },
        }));
        body.tool_choice = 'auto';
      }

      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      clearTimeout(timer);

      if (!res.ok) {
        const errorText = await res.text();
        return {
          success: false,
          error: `OpenAI API error (${res.status}): ${errorText.slice(0, 200)}`,
          status: res.status,
        };
      }

      const data = await res.json();
      const choice = data.choices?.[0];
      const message = choice?.message;

      if (!message) {
        return { success: false, error: 'Empty choice from OpenAI API' };
      }

      if (message.tool_calls && message.tool_calls.length > 0) {
        const tc = message.tool_calls[0];
        let args = {};
        try {
          args = JSON.parse(tc.function.arguments);
        } catch (e) {
          args = {};
        }
        return {
          success: true,
          type: 'tool_call',
          toolCall: {
            name: tc.function.name,
            arguments: args,
          },
          text: message.content || null,
          provider: 'openai',
          model: this.model,
        };
      }

      return {
        success: true,
        type: 'text',
        text: message.content || '',
        provider: 'openai',
        model: this.model,
      };
    } catch (err) {
      clearTimeout(timer);
      const isTimeout = err.name === 'AbortError';
      return {
        success: false,
        error: isTimeout ? 'OpenAI API request timed out' : err.message,
        isTimeout,
      };
    }
  }
}

/**
 * Anthropic Claude Provider
 */
class AnthropicProvider extends BaseLLMProvider {
  constructor(apiKey, model = 'claude-3-5-haiku-20241022') {
    super('anthropic', apiKey, model);
  }

  async generateResponse({ systemInstruction, messages, tools, temperature = 0.2 }) {
    if (!this.isConfigured()) {
      return { success: false, error: 'ANTHROPIC_API_KEY_NOT_CONFIGURED', status: 401 };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const url = 'https://api.anthropic.com/v1/messages';

      const body = {
        model: this.model,
        max_tokens: 1024,
        temperature,
        system: systemInstruction || '',
        messages: messages.map((m) => ({
          role: m.role === 'assistant' ? 'assistant' : 'user',
          content: m.content,
        })),
      };

      if (tools && tools.length > 0) {
        body.tools = tools.map((t) => ({
          name: t.name,
          description: t.description,
          input_schema: t.parameters,
        }));
      }

      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': this.apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      clearTimeout(timer);

      if (!res.ok) {
        const errorText = await res.text();
        return {
          success: false,
          error: `Anthropic API error (${res.status}): ${errorText.slice(0, 200)}`,
          status: res.status,
        };
      }

      const data = await res.json();
      const content = data.content || [];

      // Check for tool use block
      const toolUse = content.find((c) => c.type === 'tool_use');
      if (toolUse) {
        return {
          success: true,
          type: 'tool_call',
          toolCall: {
            name: toolUse.name,
            arguments: toolUse.input || {},
          },
          provider: 'anthropic',
          model: this.model,
        };
      }

      const textBlock = content.find((c) => c.type === 'text');
      return {
        success: true,
        type: 'text',
        text: textBlock?.text || '',
        provider: 'anthropic',
        model: this.model,
      };
    } catch (err) {
      clearTimeout(timer);
      const isTimeout = err.name === 'AbortError';
      return {
        success: false,
        error: isTimeout ? 'Anthropic API request timed out' : err.message,
        isTimeout,
      };
    }
  }
}

/**
 * Factory to retrieve active LLM provider based on backend environment
 */
function getLLMProvider() {
  const chosenProvider = (process.env.LLM_PROVIDER || process.env.AI_PROVIDER || '').toLowerCase();
  const geminiKey = process.env.GEMINI_API_KEY;
  const openAIKey = process.env.OPENAI_API_KEY;
  const anthropicKey = process.env.ANTHROPIC_API_KEY;

  if (chosenProvider === 'openai' && openAIKey) {
    return new OpenAIProvider(openAIKey, process.env.LLM_MODEL || 'gpt-4o-mini');
  }
  if (chosenProvider === 'anthropic' && anthropicKey) {
    return new AnthropicProvider(anthropicKey, process.env.LLM_MODEL || 'claude-3-5-haiku-20241022');
  }
  if (chosenProvider === 'gemini' && geminiKey) {
    return new GeminiProvider(geminiKey, process.env.LLM_MODEL || 'gemini-3.5-flash-lite');
  }

  // Auto-detect based on whichever key is available
  if (geminiKey) return new GeminiProvider(geminiKey, process.env.LLM_MODEL || 'gemini-3.5-flash-lite');
  if (openAIKey) return new OpenAIProvider(openAIKey, process.env.LLM_MODEL || 'gpt-4o-mini');
  if (anthropicKey) return new AnthropicProvider(anthropicKey, process.env.LLM_MODEL || 'claude-3-5-haiku-20241022');

  // Return unconfigured provider instance (will trigger safe offline deterministic fallback)
  return new GeminiProvider(null, 'gemini-3.5-flash-lite');
}

module.exports = {
  BaseLLMProvider,
  GeminiProvider,
  OpenAIProvider,
  AnthropicProvider,
  getLLMProvider,
};
