import { NextResponse } from "next/server";
import { dbGet, dbSave } from "@/lib/store";
import { settle, type Prediction } from "@/lib/prediction";
import { cgFetch, toPoints } from "@/lib/coingecko";

// POST /api/predictions/[id]/settle — owner-only settlement against REAL
// CoinGecko history. Body: { wallet, signature } where signature is the
// wallet's ed25519 signature (base58) over `crediq:settle:${id}`.
// Verdict is always computed from market data — the signature only proves
// the OWNER triggered settlement, so nobody can force-settle someone
// else's active prediction. Missing data → EXPIRED_UNRESOLVED, never fabricated.
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  let body: { wallet?: string; signature?: string };
  try {
    body = (await req.json()) as { wallet?: string; signature?: string };
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }
  const { wallet, signature } = body;
  if (!wallet || !signature)
    return NextResponse.json(
      { error: "wallet and signature required" },
      { status: 400 }
    );

  const db = await dbGet();
  const list = db.predictions as Prediction[];
  const idx = list.findIndex((p) => p.id === id);
  if (idx === -1) return NextResponse.json({ error: "not found" }, { status: 404 });
  const p = list[idx];

  if (wallet !== p.wallet)
    return NextResponse.json(
      { error: "only the prediction owner can settle" },
      { status: 403 }
    );

  // Verify ownership signature (same scheme as proof/sign).
  const nacl = (await import("tweetnacl")).default;
  const bs58 = (await import("bs58")).default;
  let ok = false;
  try {
    const msg = new TextEncoder().encode(`crediq:settle:${id}`);
    ok = nacl.sign.detached.verify(msg, bs58.decode(signature), bs58.decode(wallet)); // NOTE: this tweetnacl build takes (msg, sig, key)
  } catch {
    ok = false;
  }
  if (!ok)
    return NextResponse.json({ error: "invalid signature" }, { status: 401 });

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
