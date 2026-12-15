import { NextResponse } from "next/server";
import { dbGet } from "@/lib/store";
import { crediqScore, type Prediction } from "@/lib/prediction";
import { validWallet } from "@/lib/validation";

// GET /api/profile/[wallet] — public trader profile
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ wallet: string }> }
) {
  const { wallet } = await params;
  if (!validWallet(wallet))
    return NextResponse.json({ error: "invalid wallet" }, { status: 400 });
  const db = await dbGet();
  const preds = (db.predictions as Prediction[])
    .filter((p) => p.wallet === wallet)
    .sort((a, b) => b.publishedAt - a.publishedAt);

  const completed = preds.filter((p) => p.status === "HIT" || p.status === "MISSED");
  const score = crediqScore({
    completed: completed.map((p) => ({
      hit: p.status === "HIT",
      confidence: p.confidence,
      settledAt: p.settledAt ?? 0,
    })),
  });

  const user = (db.users as Record<string, Record<string, unknown>>)[wallet];
  return NextResponse.json({
    data: {
      wallet,
      username: user?.username ?? null,
      verified: !!user?.verified,
      score: score.score,
      winRate: score.winRate,
      calibration: score.calibration,
      total: preds.length,
      completed: completed.length,
      hits: completed.filter((p) => p.status === "HIT").length,
      missed: completed.filter((p) => p.status === "MISSED").length,
      active: preds.filter((p) => p.status === "ACTIVE").length,
      best: completed
        .filter((p) => p.status === "HIT")
        .sort((a, b) => b.confidence - a.confidence)[0] ?? null,
      predictions: preds.slice(0, 50),
    },
  });
}
