import type { AICompletionRequest, AICompletionResponse, AIProvider } from './provider.interface.js';

export class OllamaProvider implements AIProvider {
  readonly name = 'ollama' as const;
  readonly mode = 'live' as const;
  readonly model: string;
  private readonly baseUrl: string;

  constructor(options: { baseUrl?: string; model?: string } = {}) {
    this.baseUrl = (options.baseUrl ?? process.env.OLLAMA_BASE_URL ?? '').trim().replace(/\/$/, '');
    this.model = (options.model ?? process.env.OLLAMA_MODEL ?? 'llama3.1').trim() || 'llama3.1';
  }

  isConfigured(): boolean {
    return this.baseUrl.length > 0 && process.env.AI_PROVIDER?.toLowerCase() === 'ollama';
  }

  async completeJson(request: AICompletionRequest): Promise<AICompletionResponse> {
    const endpoint = `${this.baseUrl || 'http://localhost:11434'}/api/chat`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), request.timeoutMs ?? 25_000);

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          model: this.model,
          stream: false,
          format: 'json',
          options: { temperature: request.temperature ?? 0.1 },
          messages: [
            { role: 'system', content: request.systemPrompt },
            { role: 'user', content: request.userPrompt },
          ],
        }),
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        throw new Error(`Ollama API error (${response.status}): ${errText.slice(0, 240)}`);
      }

      const payload = (await response.json()) as { message?: { content?: string } };
      const text = payload.message?.content ?? '';
      if (!text.trim()) {
        throw new Error('Ollama returned an empty completion');
      }

      return {
        content: text,
        provider: this.name,
        model: this.model,
        mode: this.mode,
      };
    } finally {
      clearTimeout(timeout);
    }
  }
}
