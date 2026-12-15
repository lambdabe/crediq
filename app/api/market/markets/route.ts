import { NextResponse } from "next/server";
import { cgFetch } from "@/lib/coingecko";

// GET /api/market/markets?ids=... | /api/market/markets?top=20
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const ids = searchParams.get("ids");
  const top = searchParams.get("top");
  const params: Record<string, string> = {
    vs_currency: "usd",
    order: "market_cap_desc",
    per_page: top ?? "20",
    page: "1",
    price_change_percentage: "24h",
  };
  if (ids) params.ids = ids;
  const { data, error } = await cgFetch<unknown>("/coins/markets", params, 60_000);
  if (error) return NextResponse.json({ error }, { status: 502 });
  return NextResponse.json({ data });
}
