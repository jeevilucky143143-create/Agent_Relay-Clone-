import type { AICompletionRequest, AICompletionResponse, AIProvider } from './provider.interface.js';

export class OpenAIProvider implements AIProvider {
  readonly name = 'openai' as const;
  readonly mode = 'live' as const;
  readonly model: string;
  private readonly apiKey: string;

  constructor(options: { apiKey?: string; model?: string } = {}) {
    this.apiKey = (options.apiKey ?? process.env.OPENAI_API_KEY ?? '').trim();
    this.model = (options.model ?? process.env.OPENAI_MODEL ?? 'gpt-4o-mini').trim() || 'gpt-4o-mini';
  }

  isConfigured(): boolean {
    return this.apiKey.length > 0;
  }

  async completeJson(request: AICompletionRequest): Promise<AICompletionResponse> {
    if (!this.isConfigured()) {
      throw new Error('OPENAI_API_KEY is not configured');
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), request.timeoutMs ?? 20_000);

    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: this.model,
          temperature: request.temperature ?? 0.1,
          max_tokens: request.maxOutputTokens ?? 2048,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: request.systemPrompt },
            { role: 'user', content: request.userPrompt },
          ],
        }),
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        throw new Error(`OpenAI API error (${response.status}): ${errText.slice(0, 240)}`);
      }

      const payload = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      };
      const text = payload.choices?.[0]?.message?.content ?? '';
      if (!text.trim()) {
        throw new Error('OpenAI returned an empty completion');
      }

      return {
        content: text,
        provider: this.name,
        model: this.model,
        mode: this.mode,
        usage: {
          inputTokens: payload.usage?.prompt_tokens,
          outputTokens: payload.usage?.completion_tokens,
        },
      };
    } finally {
      clearTimeout(timeout);
    }
  }
}
