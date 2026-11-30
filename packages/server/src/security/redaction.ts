import { redactCredentialValues } from '@agent-relay/cloud';

const GENERIC_SECRET_PATTERNS: Array<{ pattern: RegExp; replacement: string }> = [
  // OpenAI / Anthropic / Gemini / GitHub / Slack / AWS / Stripe tokens
  { pattern: /\b(sk-[A-Za-z0-9_-]{12,})\b/g, replacement: '[REDACTED_API_KEY]' },
  { pattern: /\b(AIza[0-9A-Za-z_-]{20,})\b/g, replacement: '[REDACTED_GEMINI_KEY]' },
  { pattern: /\b(gh[pousr]_[A-Za-z0-9]{16,})\b/g, replacement: '[REDACTED_GITHUB_TOKEN]' },
  { pattern: /\b(xox[baprs]-[0-9A-Za-z-]{10,})\b/g, replacement: '[REDACTED_SLACK_TOKEN]' },
  { pattern: /\b(AKIA[0-9A-Z]{16})\b/g, replacement: '[REDACTED_AWS_KEY]' },
  // Bearer tokens & JWTs
  { pattern: /(Bearer\s+)[A-Za-z0-9._-]{12,}/gi, replacement: '$1[REDACTED_TOKEN]' },
  { pattern: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, replacement: '[REDACTED_JWT]' },
  // Connection strings with embedded credentials
  { pattern: /(postgres(?:ql)?:\/\/[^:\s]+:)[^@\s]+(@)/gi, replacement: '$1[REDACTED_PASSWORD]$2' },
  // Explicit key=value / password: ... patterns
  {
    pattern: /((?:api[_-]?key|secret|password|passwd|token|private[_-]?key|client[_-]?secret)\s*[:=]\s*["']?)([^\s"',;]{6,})(["']?)/gi,
    replacement: '$1[REDACTED]$3',
  },
  // Private key PEM blocks
  {
    pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
    replacement: '[REDACTED_PRIVATE_KEY_BLOCK]',
  },
];

export interface RedactionReport {
  redactedText: string;
  redactionCount: number;
}

/**
 * Redact Agent Relay credentials (via `@agent-relay/cloud`) plus common API keys,
 * JWTs, passwords, connection strings, and private key blocks.
 */
export function redactSensitiveText(input: string): RedactionReport {
  let output = redactCredentialValues(input);
  let redactionCount = output !== input ? 1 : 0;

  for (const { pattern, replacement } of GENERIC_SECRET_PATTERNS) {
    const matches = output.match(pattern);
    if (matches && matches.length > 0) {
      redactionCount += matches.length;
      output = output.replace(pattern, replacement);
    }
  }

  return { redactedText: output, redactionCount };
}

export function redactStringArray(items: readonly string[]): { items: string[]; redactionCount: number } {
  let redactionCount = 0;
  const cleaned = items.map((item) => {
    const res = redactSensitiveText(item);
    redactionCount += res.redactionCount;
    return res.redactedText;
  });
  return { items: cleaned, redactionCount };
}

/**
 * Strip control characters and ANSI escape sequences from untrusted text while
 * keeping normal whitespace, preventing prompt/terminal injection.
 */
export function sanitizeUntrustedText(input: string): string {
  return input
    .replace(/\u001b\[[0-9;]*[A-Za-z]/g, '')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .replaceAll('<', '\\u003c');
}
