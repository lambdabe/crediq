import { NextResponse } from "next/server";
import { dbGet, dbSave } from "@/lib/store";
import { settle, type Prediction } from "@/lib/prediction";
import { cgFetch, toPoints } from "@/lib/coingecko";

// POST /api/predictions/[id]/settle — verify against REAL CoinGecko history.
// Missing data → EXPIRED_UNRESOLVED. Never fabricated.
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = await dbGet();
  const list = db.predictions as Prediction[];
  const idx = list.findIndex((p) => p.id === id);
  if (idx === -1) return NextResponse.json({ error: "not found" }, { status: 404 });
  const p = list[idx];

  // CoinGecko market_chart on free plans: use `days` (from/to variant is throttled)
  const days = Math.min(
    90,
    Math.max(2, Math.ceil((Date.now() - p.publishedAt) / 86_400_000) + 1)
  );
  const { data, error } = await cgFetch<{ prices: [number, number][] }>(
    `/coins/${encodeURIComponent(p.assetId)}/market_chart`,
    { vs_currency: "usd", days: String(days), interval: "hourly" },
    60_000
  );
  if (error) return NextResponse.json({ error: `market data unavailable: ${error}` }, { status: 502 });

  const settled = settle(p, toPoints(data?.prices), "coingecko/market_chart");
  list[idx] = settled;
  await dbSave();
  return NextResponse.json({ data: settled });
}
