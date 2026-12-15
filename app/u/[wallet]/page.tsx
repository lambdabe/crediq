"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Pred = {
  id: string;
  assetSymbol: string;
  direction: string;
  targetPrice: number;
  confidence: number;
  status: string;
  publishedAt: number;
};

type Profile = {
  wallet: string;
  username: string | null;
  verified: boolean;
  score: number;
  winRate: number;
  calibration: number;
  total: number;
  completed: number;
  hits: number;
  missed: number;
  active: number;
  predictions: Pred[];
};

const short = (s: string) => `${s.slice(0, 6)}…${s.slice(-4)}`;

export default function ProfilePage({ params }: { params: Promise<{ wallet: string }> }) {
  const [wallet, setWallet] = useState<string>("");
  const [p, setP] = useState<Profile | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    params.then(({ wallet }) => setWallet(wallet));
  }, [params]);

  useEffect(() => {
    if (!wallet) return;
    fetch(`/api/profile/${wallet}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => (j.data ? setP(j.data) : setErr("not found")))
      .catch(() => setErr("failed to load"));
  }, [wallet]);

  return (
    <main className="max-w-4xl mx-auto px-5 py-10">
      <nav className="mb-10">
        <Link href="/leaderboard" className="mono text-sm tracking-widest text-[var(--accent)]">← Leaderboard</Link>
      </nav>
      {err && <p className="mono text-[var(--red)]">{err}</p>}
      {!p && !err && <p className="mono text-[var(--muted)]">loading…</p>}
      {p && (
        <>
          <h1 className="mono text-2xl font-bold mb-1">{short(p.wallet)}</h1>
          <p className="mono text-xs text-[var(--muted)] mb-8">
            {p.verified ? "wallet verified ✓" : "not verified"} · profile public URL: /u/{p.wallet}
          </p>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-8">
            {[["SCORE", p.score], ["WIN RATE", `${Math.round(p.winRate * 100)}%`], ["COMPLETED", p.completed], ["HITS", p.hits], ["ACTIVE", p.active]].map(([l, v]) => (
              <div key={l as string} className="panel p-4">
                <div className="mono text-xs text-[var(--muted)]">{l}</div>
                <div className="text-xl font-bold text-[var(--accent)]">{v}</div>
              </div>
            ))}
          </div>
          <div className="panel divide-y divide-[var(--border)]">
            {p.predictions.map((x) => (
              <div key={x.id} className="p-4 flex items-center gap-4">
                <Link href={`/r/${x.id}`} className="mono text-sm flex-1">
                  {x.assetSymbol} {x.direction} {x.targetPrice}
                </Link>
                <span className="mono text-xs text-[var(--muted)]">conf {x.confidence}%</span>
                <span className="mono text-xs text-[var(--muted)]">{x.status}</span>
              </div>
            ))}
            {p.predictions.length === 0 && <p className="p-4 text-sm text-[var(--muted)]">no predictions yet</p>}
          </div>
        </>
      )}
    </main>
  );
}
