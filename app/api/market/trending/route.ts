import { NextResponse } from "next/server";
import { cgFetch } from "@/lib/coingecko";

// GET /api/market/trending — CoinGecko trending coins
export async function GET() {
  const { data, error } = await cgFetch<unknown>("/search/trending", {}, 120_000);
  if (error) return NextResponse.json({ error }, { status: 502 });
  return NextResponse.json({ data });
}
