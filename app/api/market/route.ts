import { NextResponse } from "next/server";
import { cgFetch } from "@/lib/coingecko";

// GET /api/market?id=solana,bitcoin  — live prices (cached server-side)
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const ids = searchParams.get("id");
  if (!ids) return NextResponse.json({ error: "missing id" }, { status: 400 });
  const { data, error } = await cgFetch<Record<string, { usd: number }>>(
    "/simple/price",
    { ids, vs_currencies: "usd" },
    15_000
  );
  if (error) return NextResponse.json({ error }, { status: 502 });
  return NextResponse.json({ data });
}
