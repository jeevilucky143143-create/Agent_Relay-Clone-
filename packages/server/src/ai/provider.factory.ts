import { AnthropicProvider } from './anthropic.provider.js';
import { FallbackProvider } from './fallback.provider.js';
import { GeminiProvider } from './gemini.provider.js';
import { OllamaProvider } from './ollama.provider.js';
import { OpenAIProvider } from './openai.provider.js';
import type { AIProvider, AIProviderName, AIProviderStatus } from './provider.interface.js';

export class AIProviderRegistry {
  private readonly providers: Map<AIProviderName, AIProvider>;

  constructor(customProviders?: Partial<Record<AIProviderName, AIProvider>>) {
    const gemini = customProviders?.gemini ?? new GeminiProvider();
    const openai = customProviders?.openai ?? new OpenAIProvider();
    const anthropic = customProviders?.anthropic ?? new AnthropicProvider();
    const ollama = customProviders?.ollama ?? new OllamaProvider();
    const fallback = customProviders?.fallback ?? new FallbackProvider();

    this.providers = new Map<AIProviderName, AIProvider>([
      ['gemini', gemini],
      ['openai', openai],
      ['anthropic', anthropic],
      ['ollama', ollama],
      ['fallback', fallback],
    ]);
  }

  getConfiguredProviderName(): AIProviderName {
    const raw = (process.env.AI_PROVIDER ?? 'gemini').trim().toLowerCase();
    if (raw === 'gemini' || raw === 'openai' || raw === 'anthropic' || raw === 'ollama' || raw === 'fallback') {
      return raw;
    }
    return 'gemini';
  }

  getActiveProvider(): AIProvider {
    const preferred = this.getConfiguredProviderName();
    const candidate = this.providers.get(preferred);
    if (candidate && candidate.isConfigured()) {
      return candidate;
    }
    // Try any other configured live provider only if preferred is fallback? No — honor explicit preference;
    // if unconfigured, clearly fall back to the deterministic fallback provider.
    return this.providers.get('fallback')!;
  }

  getStatus(): AIProviderStatus {
    const configuredProvider = this.getConfiguredProviderName();
    const active = this.getActiveProvider();
    const availableProviders = Array.from(this.providers.values())
      .filter((p) => p.name !== 'fallback')
      .map((p) => ({
        name: p.name,
        configured: p.isConfigured(),
        model: p.model,
      }));

    return {
      configuredProvider,
      activeProvider: active.name,
      model: active.model,
      mode: active.mode,
      apiKeyConfigured: active.mode === 'live',
      availableProviders,
    };
  }
}

export * from './provider.interface.js';
export * from './gemini.provider.js';
export * from './openai.provider.js';
export * from './anthropic.provider.js';
export * from './ollama.provider.js';
export * from './fallback.provider.js';
