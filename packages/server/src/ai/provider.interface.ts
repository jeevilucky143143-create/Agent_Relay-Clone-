export type AIProviderName = 'gemini' | 'openai' | 'anthropic' | 'ollama' | 'fallback';

export interface AICompletionMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AICompletionRequest {
  systemPrompt: string;
  userPrompt: string;
  jsonSchemaHint?: string;
  maxOutputTokens?: number;
  temperature?: number;
  timeoutMs?: number;
}

export interface AICompletionResponse {
  content: string;
  provider: AIProviderName;
  model: string;
  mode: 'live' | 'fallback';
  usage?: {
    inputTokens?: number;
    outputTokens?: number;
  };
}

export interface AIProviderStatus {
  configuredProvider: AIProviderName;
  activeProvider: AIProviderName;
  model: string;
  mode: 'live' | 'fallback';
  apiKeyConfigured: boolean;
  availableProviders: Array<{
    name: AIProviderName;
    configured: boolean;
    model: string;
  }>;
}

export interface AIProvider {
  readonly name: AIProviderName;
  readonly model: string;
  readonly mode: 'live' | 'fallback';
  isConfigured(): boolean;
  completeJson(request: AICompletionRequest): Promise<AICompletionResponse>;
}
