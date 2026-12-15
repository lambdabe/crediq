import { describe, it, expect } from "vitest";
import {
  hashPrediction,
  settle,
  crediqScore,
  validateInput,
  type Prediction,
  type PredictionInput,
} from "../lib/prediction";

const base: PredictionInput = {
  wallet: "Gk9vYf7oFRE7hheUPn25cBZ3YF4b8dGbFh8uRp3Z1q2X",
  assetId: "solana",
  assetSymbol: "SOL",
  direction: "UP",
  condition: "AT_EXPIRY",
  referencePrice: 150,
  targetPrice: 180,
  publishedAt: 1_700_000_000_000,
  expiresAt: 1_700_604_800_000,
  confidence: 85,
};

describe("hashing & immutability", () => {
  it("hash is sha256 of canonical data", () => {
    const h = hashPrediction(base);
    expect(h).toHaveLength(64);
    expect(h).toMatch(/^[0-9a-f]+$/);
  });

  it("any data change changes the hash", () => {
    const h1 = hashPrediction(base);
    const h2 = hashPrediction({ ...base, targetPrice: 181 });
    const h3 = hashPrediction({ ...base, note: "x" });
    expect(h2).not.toBe(h1);
    expect(h3).not.toBe(h1);
  });

  it("same data → same hash (deterministic)", () => {
    expect(hashPrediction(base)).toBe(hashPrediction({ ...base }));
  });
});

describe("validation", () => {
  it("rejects bad wallet, confidence, expiry", () => {
    expect(validateInput({ ...base, wallet: "short" })).toBe("invalid wallet");
    expect(validateInput({ ...base, confidence: 0 })).toBe("confidence 1-100");
    expect(validateInput({ ...base, expiresAt: base.publishedAt })).toBe(
      "expiry must be after publication"
    );
    expect(validateInput({ ...base, targetPrice: 150 })).toBe(
      "target equals reference"
    );
  });

  it("accepts valid input", () => {
    expect(validateInput(base)).toBeNull();
  });
});

describe("settlement", () => {
  const mk = (over: Partial<Prediction> = {}): Prediction => ({
    ...base,
    id: "test1",
    hash: hashPrediction(base),
    status: "ACTIVE",
    ...over,
  });

  it("AT_EXPIRY: HIT when expiry price >= target for UP", () => {
    const p = mk();
    const s = settle(
      p,
      [
        { ts: base.publishedAt + 1000, price: 160 },
        { ts: base.expiresAt - 1000, price: 185 },
      ],
      "test"
    );
    expect(s.status).toBe("HIT");
    expect(s.settledPrice).toBe(185);
    expect(s.evidence?.prices).toHaveLength(2);
  });

  it("AT_EXPIRY: brief touch does NOT hit — verdict at expiry point only", () => {
    const p = mk();
    const s = settle(
      p,
      [
        { ts: base.publishedAt + 1000, price: 200 }, // touched target then fell
        { ts: base.expiresAt - 1000, price: 160 },
      ],
      "test"
    );
    expect(s.status).toBe("MISSED");
    expect(s.settledPrice).toBe(160);
  });

  it("AT_EXPIRY: still ACTIVE before expiry", () => {
    const now = Date.now();
    const p = mk({
      publishedAt: now - 3_600_000,
      expiresAt: now + 3_600_000,
    });
    const s = settle(p, [{ ts: now - 3_500_000, price: 160 }], "test");
    expect(s.status).toBe("ACTIVE");
  });

  it("EVER_TOUCHES: HIT on brief touch (explicit condition)", () => {
    const p = mk({ condition: "EVER_TOUCHES" });
    const s = settle(
      p,
      [{ ts: base.publishedAt + 1000, price: 200 }],
      "test"
    );
    expect(s.status).toBe("HIT");
  });

  it("no data in window → EXPIRED_UNRESOLVED, never a fabricated verdict", () => {
    const p = mk();
    const s = settle(p, [], "test");
    expect(s.status).toBe("EXPIRED_UNRESOLVED");
    expect(s.settledPrice).toBeUndefined();
  });

  it("DOWN direction: HIT when expiry price <= target", () => {
    const p = mk({ direction: "DOWN", targetPrice: 140 });
    const s = settle(
      p,
      [{ ts: base.expiresAt - 1000, price: 135 }],
      "test"
    );
    expect(s.status).toBe("HIT");
  });

  it("no re-settlement of completed predictions", () => {
    const p = mk({ status: "HIT" });
    expect(settle(p, [], "test").status).toBe("HIT");
  });
});

describe("crediq score", () => {
  it("empty → 0", () => {
    expect(crediqScore({ completed: [] }).score).toBe(0);
  });

  it("perfect record with large sample scores high", () => {
    const c = Array.from({ length: 20 }, (_, i) => ({
      hit: true,
      confidence: 80,
      settledAt: i,
    }));
    const s = crediqScore({ completed: c });
    expect(s.score).toBeGreaterThan(800);
    expect(s.winRate).toBe(1);
  });

  it("small sample is dampened (min 3 enforced at API level, weight < 1 here)", () => {
    const big = Array.from({ length: 20 }, () => ({ hit: true, confidence: 80, settledAt: 1 }));
    const small = big.slice(0, 2);
    expect(crediqScore({ completed: small }).score).toBeLessThan(
      crediqScore({ completed: big }).score
    );
  });

  it("all misses score 0", () => {
    const c = Array.from({ length: 10 }, () => ({ hit: false, confidence: 90, settledAt: 1 }));
    expect(crediqScore({ completed: c }).score).toBe(0);
  });

  it("overconfident misses lower calibration", () => {
    const honest = Array.from({ length: 10 }, (_, i) => ({
      hit: i % 2 === 0, confidence: 50, settledAt: i,
    }));
    const cocky = Array.from({ length: 10 }, (_, i) => ({
      hit: i % 2 === 0, confidence: 95, settledAt: i,
    }));
    expect(crediqScore({ completed: honest }).score).toBeGreaterThan(
      crediqScore({ completed: cocky }).score
    );
  });
});
