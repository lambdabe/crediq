// Server-side CoinGecko proxy: key never leaves the server, cached, throttled.
const BASE = "https://api.coingecko.com/api/v3";

const cache = new Map<string, { at: number; data: unknown }>();
const MIN_INTERVAL = 2500; // stay under free-tier limits
let lastCall = 0;

function keyEnv(): string | null {
  return process.env.COINGECKO_API_KEY || null;
}

async function throttle(): Promise<void> {
  const wait = MIN_INTERVAL - (Date.now() - lastCall);
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastCall = Date.now();
}

export async function cgFetch<T>(
  path: string,
  params: Record<string, string> = {},
  ttlMs = 30_000
): Promise<{ data: T | null; error: string | null }> {
  const url = new URL(BASE + path);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const ck = url.toString();
  const hit = cache.get(ck);
  if (hit && Date.now() - hit.at < ttlMs) return { data: hit.data as T, error: null };

  await throttle();
  const headers: Record<string, string> = { accept: "application/json" };
  const k = keyEnv();
  if (k) headers["x-cg-demo-api-key"] = k;

  try {
    const res = await fetch(ck, { headers, cache: "no-store" });
    if (res.status === 429) return { data: null, error: "rate limited by CoinGecko — retry shortly" };
    if (!res.ok) return { data: null, error: `coingecko http ${res.status}` };
    const data = (await res.json()) as T;
    cache.set(ck, { at: Date.now(), data });
    return { data, error: null };
  } catch (e) {
    return { data: null, error: e instanceof Error ? e.message : "network error" };
  }
}

export function histParams(id: string, fromMs: number, toMs: number) {
  return {
    id,
    vs_currency: "usd",
    from: String(Math.floor(fromMs / 1000)),
    to: String(Math.floor(toMs / 1000)),
  };
}

export type MarketPoint = { ts: number; price: number };

export function toPoints(raw: [number, number][] | undefined): MarketPoint[] {
  if (!Array.isArray(raw)) return [];
  return raw.map(([ts, price]) => ({ ts, price })).filter((x) => x.price > 0);
}
