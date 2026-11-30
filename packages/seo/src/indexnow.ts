/**
 * IndexNow: tells Bing (and through it Yahoo, DuckDuckGo, Ecosia) plus Yandex, Seznam and Naver that a URL
 * changed, so scores, standings and game pages are recrawled within minutes instead of days.
 * https://www.indexnow.org/documentation
 */
export const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";
export const INDEXNOW_KEY_PATH = "/indexnow-key.txt";

export function indexNowKey(env: NodeJS.ProcessEnv = process.env): string | null {
  const key = env.INDEXNOW_KEY?.trim();
  return key && /^[A-Za-z0-9-]{8,128}$/.test(key) ? key : null;
}

const lastSubmitted = new Map<string, number>();

/** Submit absolute URLs on one host. Repeats for the same URL within `minIntervalMs` are skipped. */
export async function submitIndexNow(urls: string[], opts: { host?: string; minIntervalMs?: number; env?: NodeJS.ProcessEnv; fetchImpl?: typeof fetch } = {}): Promise<{ submitted: number; status: number | null; skipped: string | null }> {
  const key = indexNowKey(opts.env);
  if (!key) return { submitted: 0, status: null, skipped: "INDEXNOW_KEY not configured" };
  const host = opts.host ?? "superbowl.gg";
  const now = Date.now();
  const minInterval = opts.minIntervalMs ?? 10 * 60_000;
  const unique = [...new Set(urls)].filter((url) => {
    try { return new URL(url).host === host && now - (lastSubmitted.get(url) ?? 0) >= minInterval; } catch { return false; }
  }).slice(0, 10_000);
  if (!unique.length) return { submitted: 0, status: null, skipped: "nothing new to submit" };
  const response = await (opts.fetchImpl ?? fetch)(INDEXNOW_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host, key, keyLocation: `https://${host}${INDEXNOW_KEY_PATH}`, urlList: unique }),
    signal: AbortSignal.timeout(10_000),
  });
  // 200/202 = accepted. Anything else is reported but never retried aggressively.
  if (response.status === 200 || response.status === 202) for (const url of unique) lastSubmitted.set(url, now);
  return { submitted: response.status === 200 || response.status === 202 ? unique.length : 0, status: response.status, skipped: null };
}
