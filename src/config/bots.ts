/**
 * ============================================================================
 *  AI CRAWLERS  —  src/config/bots.ts
 * ============================================================================
 *
 *  One list, two enforcement layers:
 *
 *    robots.ts  asks every agent below to stay out (the polite layer — the
 *               large labs honour it).
 *    proxy.ts   answers 403 to any request whose User-Agent still matches
 *               (the firm layer — for crawlers that ignore robots.txt).
 *
 *  Search engines are deliberately NOT here: Googlebot, Bingbot, DuckDuckBot,
 *  Applebot and friends keep the site findable. "Google-Extended" and
 *  "Applebot-Extended" are robots.txt-only tokens that opt out of AI training
 *  without touching search — they never appear in a real User-Agent.
 *
 *  A User-Agent is trivially forged, so this stops honest-but-unwanted bots,
 *  not an attacker. Volumetric abuse is the Vercel Firewall's job.
 * ============================================================================
 */

/** Tokens that appear in real User-Agent strings. Matched case-insensitively. */
export const AI_CRAWLER_AGENTS = [
  "GPTBot",
  "ChatGPT-User",
  "OAI-SearchBot",
  "ClaudeBot",
  "Claude-Web",
  "anthropic-ai",
  "CCBot",
  "PerplexityBot",
  "Perplexity-User",
  "Bytespider",
  "Amazonbot",
  "meta-externalagent",
  "FacebookBot",
  "Diffbot",
  "cohere-ai",
  "YouBot",
  "Timpibot",
  "ImagesiftBot",
  "omgili",
  "PetalBot",
  "Scrapy",
] as const;

/** robots.txt-only opt-out tokens (never sent as a User-Agent). */
export const AI_TRAINING_TOKENS = [
  "Google-Extended",
  "Applebot-Extended",
] as const;

const AI_CRAWLER_RE = new RegExp(
  AI_CRAWLER_AGENTS.map((a) => a.replace(/[-]/g, "\\-")).join("|"),
  "i",
);

export function isAiCrawler(userAgent: string | null): boolean {
  return !!userAgent && AI_CRAWLER_RE.test(userAgent);
}
