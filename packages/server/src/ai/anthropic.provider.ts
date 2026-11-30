import type { AICompletionRequest, AICompletionResponse, AIProvider } from './provider.interface.js';

export class AnthropicProvider implements AIProvider {
  readonly name = 'anthropic' as const;
  readonly mode = 'live' as const;
  readonly model: string;
  private readonly apiKey: string;

  constructor(options: { apiKey?: string; model?: string } = {}) {
    this.apiKey = (options.apiKey ?? process.env.ANTHROPIC_API_KEY ?? '').trim();
    this.model =
      (options.model ?? process.env.ANTHROPIC_MODEL ?? 'claude-sonnet-4-20250514').trim() ||
      'claude-sonnet-4-20250514';
  }

  isConfigured(): boolean {
    return this.apiKey.length > 0;
  }

  async completeJson(request: AICompletionRequest): Promise<AICompletionResponse> {
    if (!this.isConfigured()) {
      throw new Error('ANTHROPIC_API_KEY is not configured');
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), request.timeoutMs ?? 20_000);

    try {
      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': this.apiKey,
          'anthropic-version': '2023-06-01',
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: this.model,
          max_tokens: request.maxOutputTokens ?? 2048,
          temperature: request.temperature ?? 0.1,
          system: `${request.systemPrompt}\n\nRespond ONLY with a valid JSON object.`,
          messages: [{ role: 'user', content: request.userPrompt }],
        }),
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        throw new Error(`Anthropic API error (${response.status}): ${errText.slice(0, 240)}`);
      }

      const payload = (await response.json()) as {
        content?: Array<{ type?: string; text?: string }>;
        usage?: { input_tokens?: number; output_tokens?: number };
      };
      const text = payload.content?.find((part) => part.type === 'text')?.text ?? '';
      if (!text.trim()) {
        throw new Error('Anthropic returned an empty completion');
      }

      return {
        content: text,
        provider: this.name,
        model: this.model,
        mode: this.mode,
        usage: {
          inputTokens: payload.usage?.input_tokens,
          outputTokens: payload.usage?.output_tokens,
        },
      };
    } finally {
      clearTimeout(timeout);
    }
  }
}
