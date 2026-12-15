import { createHash } from "crypto";

export type Direction = "UP" | "DOWN";
export type Condition = "AT_EXPIRY" | "EVER_TOUCHES";
export type Status = "ACTIVE" | "HIT" | "MISSED" | "EXPIRED_UNRESOLVED";

export type PredictionInput = {
  wallet: string;
  assetId: string; // coingecko id
  assetSymbol: string;
  direction: Direction;
  condition: Condition;
  referencePrice: number;
  targetPrice: number;
  publishedAt: number; // unix ms (server-assigned)
  expiresAt: number; // unix ms
  confidence: number; // 1-100
  note?: string;
};

export type Prediction = PredictionInput & {
  id: string;
  hash: string;
  status: Status;
  settledAt?: number;
  settledPrice?: number;
  evidence?: {
    source: string;
    fetchedAt: number;
    prices: { ts: number; price: number }[];
    rule: string;
  };
  signature?: string; // wallet signature over hash (base58)
  onchainTx?: string; // devnet memo tx signature
  anchored?: boolean;
};

/** Canonical string — any change in prediction data changes the hash. */
export function canonical(p: PredictionInput): string {
  const j = (v: unknown) => JSON.stringify(v);
  return [
    p.wallet,
    p.assetId,
    p.assetSymbol,
    p.direction,
    p.condition,
    p.referencePrice,
    p.targetPrice,
    p.publishedAt,
    p.expiresAt,
    p.confidence,
    p.note ?? "",
  ].join("|");
}

export function hashPrediction(p: PredictionInput): string {
  return createHash("sha256").update(canonical(p)).digest("hex");
}

export function makeId(): string {
  return createHash("sha256")
    .update(`${Date.now()}-${Math.random()}`)
    .digest("hex")
    .slice(0, 12);
}

export function validateInput(p: PredictionInput): string | null {
  if (!p.wallet || p.wallet.length < 32) return "invalid wallet";
  if (!p.assetId) return "missing assetId";
  if (p.direction !== "UP" && p.direction !== "DOWN") return "invalid direction";
  if (p.condition !== "AT_EXPIRY" && p.condition !== "EVER_TOUCHES")
    return "invalid condition";
  if (!(p.referencePrice > 0)) return "referencePrice must be > 0";
  if (!(p.targetPrice > 0)) return "targetPrice must be > 0";
  if (p.referencePrice === p.targetPrice) return "target equals reference";
  if (!(p.confidence >= 1 && p.confidence <= 100)) return "confidence 1-100";
  const now = Date.now();
  if (p.publishedAt > now + 60_000) return "publishedAt in the future";
  if (p.expiresAt <= p.publishedAt) return "expiry must be after publication";
  if (p.expiresAt - p.publishedAt < 60_000) return "min duration 1 minute";
  if (p.note && p.note.length > 500) return "note too long";
  return null;
}

/**
 * Settle a prediction from a series of real price points.
 * - AT_EXPIRY: verdict from the price point closest to (but not after) expiry.
 * - EVER_TOUCHES: HIT if any point reaches target (direction-aware).
 * - No data at/after publication → EXPIRED_UNRESOLVED (never invent a verdict).
 */
export function settle(
  p: Prediction,
  prices: { ts: number; price: number }[],
  source: string,
  fetchedAt = Date.now()
): Prediction {
  if (p.status !== "ACTIVE") return p; // no re-settlement
  const relevant = prices
    // hourly data granularity: allow the point up to 1h before publication
    .filter((x) => x.ts >= p.publishedAt - 3_600_000 && x.price > 0)
    .sort((a, b) => a.ts - b.ts);
  if (relevant.length === 0) {
    return { ...p, status: "EXPIRED_UNRESOLVED", settledAt: fetchedAt, evidence: { source, fetchedAt, prices: [], rule: "no market data in window" } };
  }

  let status: Status;
  let rule: string;
  let settledPrice: number | undefined;

  if (p.condition === "EVER_TOUCHES") {
    const hitPoint = relevant.find((x) =>
      p.direction === "UP" ? x.price >= p.targetPrice : x.price <= p.targetPrice
    );
    const hit = !!hitPoint;
    if (hit) settledPrice = hitPoint!.price;
    status = hit ? "HIT" : Date.now() >= p.expiresAt ? "MISSED" : "ACTIVE";
    rule = "EVER_TOUCHES: any verified price point reaching target within window";
  } else {
    // AT_EXPIRY settles only once the prediction window has actually ended
    if (Date.now() < p.expiresAt) return p;
    const atExpiry = relevant.filter((x) => x.ts <= p.expiresAt);
    if (atExpiry.length === 0) {
      status = "EXPIRED_UNRESOLVED";
      rule = "AT_EXPIRY: no verified price at/after publication and before expiry";
    } else {
      const ref = atExpiry[atExpiry.length - 1];
      settledPrice = ref.price;
      const hit =
        p.direction === "UP"
          ? ref.price >= p.targetPrice
          : ref.price <= p.targetPrice;
      status = hit ? "HIT" : "MISSED";
      rule = `AT_EXPIRY: verdict from verified price point closest to expiry (${new Date(ref.ts).toISOString()})`;
    }
  }

  if (status === "ACTIVE") return p;

  return {
    ...p,
    status,
    settledAt: fetchedAt,
    settledPrice,
    evidence: { source, fetchedAt, prices: relevant, rule },
  };
}

/** Deterministic, documented Crediq Score (0–1000). */
export type ScoreInput = {
  completed: { hit: boolean; confidence: number; settledAt: number }[];
  now?: number;
};

export function crediqScore(
  input: ScoreInput
): { score: number; winRate: number; calibration: number; sample: number } {
  const now = input.now ?? Date.now();
  const all = [...input.completed].sort((a, b) => a.settledAt - b.settledAt);
  const n = all.length;
  if (n === 0) return { score: 0, winRate: 0, calibration: 0, sample: 0 };

  const wins = all.filter((x) => x.hit).length;
  const wr = wins / n;

  // recency-weighted win rate over the last 10 settled predictions
  const recent = all.slice(-10);
  const winsR = recent.filter((x) => x.hit).length;
  const wrR = winsR / recent.length;

  // sample weight: small samples cannot reach high scores
  const sampleW = Math.min(n / 10, 1);

  // confidence calibration: 1 when stated confidence matches reality
  const avgConf = all.reduce((s, x) => s + x.confidence, 0) / n / 100;
  const calibration = Math.max(0, 1 - Math.abs(avgConf - wr));

  const blended = 0.7 * wr + 0.3 * wrR;
  const score = Math.round(1000 * blended * sampleW * (0.5 + 0.5 * calibration));
  return { score, winRate: wr, calibration, sample: n };
}
