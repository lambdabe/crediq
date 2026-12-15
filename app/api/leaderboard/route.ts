import { NextResponse } from "next/server";
import { dbGet } from "@/lib/store";
import { crediqScore, type Prediction } from "@/lib/prediction";

// GET /api/leaderboard?range=all|30d|7d
// Minimum sample: accounts with <3 completed predictions are excluded.
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const range = searchParams.get("range") ?? "all";
  const cutoff =
    range === "30d" ? Date.now() - 30 * 86400_000
    : range === "7d" ? Date.now() - 7 * 86400_000
    : 0;

  const db = await dbGet();
  const preds = (db.predictions as Prediction[]).filter(
    (p) => p.status === "HIT" || p.status === "MISSED"
  );

  const byWallet = new Map<string, Prediction[]>();
  for (const p of preds) {
    if (p.settledAt && p.settledAt < cutoff) continue;
    const w = p.wallet.toLowerCase();
    if (!byWallet.has(w)) byWallet.set(w, []);
    byWallet.get(w)!.push(p);
  }

  const rows = [...byWallet.entries()]
    .filter(([, ps]) => ps.length >= 3)
    .map(([wallet, ps]) => {
      const s = crediqScore({
        completed: ps.map((p) => ({
          hit: p.status === "HIT",
          confidence: p.confidence,
          settledAt: p.settledAt ?? 0,
        })),
      });
      return {
        wallet,
        score: s.score,
        winRate: s.winRate,
        calibration: s.calibration,
        completed: ps.length,
        hits: ps.filter((p) => p.status === "HIT").length,
      };
    })
    .sort((a, b) => b.score - a.score);

  return NextResponse.json({ data: rows });
}
