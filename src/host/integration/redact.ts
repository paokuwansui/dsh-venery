/** Secret redaction for output tails, traces, and logs. */

const PATTERNS: Array<{ name: string; pattern: RegExp; replacement: string }> = [
  { name: 'bearer', pattern: /(Bearer\s+)[A-Za-z0-9._~+/=-]{8,}/gi, replacement: '$1***' },
  { name: 'authorization', pattern: /(authorization\s*[:=]\s*)[^\r\n]+/gi, replacement: '$1***' },
  { name: 'cookie', pattern: /((?:set-)?cookie\s*[:=]\s*)[^\r\n]+/gi, replacement: '$1***' },
  { name: 'token', pattern: /\b(token|access_token|refresh_token|id_token|api[_-]?key|apikey|secret|password|passwd|pwd)\b(\s*[:=]\s*)([^\s,;"'&]+)/gi, replacement: '$1$2***' },
  { name: 'private-key', pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, replacement: '-----BEGIN PRIVATE KEY-----***-----END PRIVATE KEY-----' },
  { name: 'sk', pattern: /\bsk-[A-Za-z0-9]{16,}\b/g, replacement: 'sk-***' },
  { name: 'jwt', pattern: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, replacement: '***jwt***' },
  { name: 'aws-key', pattern: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g, replacement: '***aws-key***' },
  { name: 'github-token', pattern: /\bgh[pousr]_[A-Za-z0-9]{20,}\b/g, replacement: '***github-token***' },
  { name: 'slack-token', pattern: /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/g, replacement: '***slack-token***' },
  { name: 'stripe-key', pattern: /\b(?:sk|rk|pk)_(?:live|test)_[A-Za-z0-9]{10,}\b/g, replacement: '***stripe-key***' },
  { name: 'gitlab-token', pattern: /\bglpat-[A-Za-z0-9_-]{16,}\b/g, replacement: '***gitlab-token***' },
  { name: 'url-credentials', pattern: /\b(https?:\/\/)[^\s/@:]+:[^\s/@]+@/gi, replacement: '$1***:***@' },
  { name: 'cli-password', pattern: /(\s--?(?:password|passwd|pass|pwd|token|api-key|apikey)\s+)[^\s]+/gi, replacement: '$1***' },
]

export function redactSecrets(text: string): string {
  let output = text
  for (const { pattern, replacement } of PATTERNS) {
    output = output.replace(pattern, replacement)
  }
  return output
}

/** True when a string still contains something that looks like a live credential. */
export function containsSecret(text: string): boolean {
  return redactSecrets(text) !== text
}
