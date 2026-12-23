const ALLOWED = new Set(['http:', 'https:', 'mailto:']);

/** Returns the URL when it is safe to open, or undefined. */
export function safeUrl(url: string): string | undefined {
  try {
    const parsed = new URL(url.trim());
    return ALLOWED.has(parsed.protocol) ? parsed.href : undefined;
  } catch {
    return undefined;
  }
}
