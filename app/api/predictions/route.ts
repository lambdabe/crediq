import { NextResponse } from "next/server";
import { dbGet, dbSave } from "@/lib/store";
import { cgFetch } from "@/lib/coingecko";
import {
  hashPrediction,
  makeId,
  validateInput,
  type Prediction,
} from "@/lib/prediction";
import { validWallet, validAssetId, validAssetSymbol } from "@/lib/validation";

// GET /api/predictions?wallet=...&status=... — public read
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const wallet = searchParams.get("wallet");
  const status = searchParams.get("status");
  const db = await dbGet();
  let list = db.predictions as Prediction[];
  if (wallet) list = list.filter((p) => p.wallet === wallet); // case-sensitive: base58
  if (status) list = list.filter((p) => p.status === status);
  return NextResponse.json({ data: list.sort((a, b) => b.publishedAt - a.publishedAt) });
}

// POST /api/predictions — publish a prediction (server timestamp + hash; immutable)
export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }
  const b = body as Record<string, unknown>;
  // Hard validation before anything touches CoinGecko or the store.
  if (!validWallet(b.wallet))
    return NextResponse.json({ error: "invalid wallet" }, { status: 400 });
  if (!validAssetId(b.assetId))
    return NextResponse.json({ error: "invalid assetId" }, { status: 400 });
  if (!validAssetSymbol(b.assetSymbol))
    return NextResponse.json({ error: "invalid assetSymbol" }, { status: 400 });
  // Reference price: fetched by the SERVER from CoinGecko — client value ignored.
  const assetId = String(b.assetId ?? "");
  const { data: live, error: cgErr } = await cgFetch<Record<string, { usd: number }>>(
    "/simple/price", { ids: assetId, vs_currencies: "usd" }, 15_000
  );
  const ref = live?.[assetId]?.usd;
  if (!ref)
    return NextResponse.json(
      { error: `cannot publish without a real reference price (${cgErr ?? "no data"})` },
      { status: 502 }
    );

  const p = {
    wallet: String(b.wallet ?? ""),
    assetId,
    assetSymbol: String(b.assetSymbol ?? ""),
    direction: b.direction === "DOWN" ? "DOWN" : "UP",
    condition: b.condition === "EVER_TOUCHES" ? "EVER_TOUCHES" : "AT_EXPIRY",
    referencePrice: ref,
    targetPrice: Number(b.targetPrice),
    publishedAt: Date.now(), // SERVER timestamp — client cannot forge it
    expiresAt: Number(b.expiresAt ?? 0),
    confidence: Number(b.confidence ?? 50),
    note: b.note ? String(b.note).slice(0, 500) : undefined,
  } as unknown as import("@/lib/prediction").PredictionInput;

  const err = validateInput(p);
  if (err) return NextResponse.json({ error: err }, { status: 400 });

  const db = await dbGet();
  const pred: Prediction = {
    ...p,
    id: makeId(),
    hash: hashPrediction(p),
    status: "ACTIVE",
  };
  (db.predictions as Prediction[]).push(pred);
  await dbSave();
  return NextResponse.json({ data: pred }, { status: 201 });
}
