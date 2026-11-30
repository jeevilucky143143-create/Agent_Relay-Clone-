import type { AICompletionRequest, AICompletionResponse, AIProvider } from './provider.interface.js';

export class GeminiProvider implements AIProvider {
  readonly name = 'gemini' as const;
  readonly mode = 'live' as const;
  readonly model: string;
  private readonly apiKey: string;

  constructor(options: { apiKey?: string; model?: string } = {}) {
    this.apiKey = (options.apiKey ?? process.env.GEMINI_API_KEY ?? '').trim();
    this.model = (options.model ?? process.env.GEMINI_MODEL ?? 'gemini-2.5-flash').trim() || 'gemini-2.5-flash';
  }

  isConfigured(): boolean {
    return this.apiKey.length > 0;
  }

  async completeJson(request: AICompletionRequest): Promise<AICompletionResponse> {
    if (!this.isConfigured()) {
      throw new Error('GEMINI_API_KEY is not configured');
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), request.timeoutMs ?? 20_000);

    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:generateContent?key=${encodeURIComponent(this.apiKey)}`;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: request.systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: request.userPrompt }] }],
          generationConfig: {
            temperature: request.temperature ?? 0.1,
            maxOutputTokens: request.maxOutputTokens ?? 2048,
            responseMimeType: 'application/json',
          },
        }),
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        throw new Error(`Gemini API error (${response.status}): ${errText.slice(0, 240)}`);
      }

      const payload = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
      };
      const text = payload.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
      if (!text.trim()) {
        throw new Error('Gemini returned an empty completion');
      }

      return {
        content: text,
        provider: this.name,
        model: this.model,
        mode: this.mode,
        usage: {
          inputTokens: payload.usageMetadata?.promptTokenCount,
          outputTokens: payload.usageMetadata?.candidatesTokenCount,
        },
      };
    } finally {
      clearTimeout(timeout);
    }
  }
}
