"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Row = {
  wallet: string;
  score: number;
  winRate: number;
  calibration: number;
  completed: number;
  hits: number;
};

const short = (s: string) => `${s.slice(0, 4)}…${s.slice(-4)}`;

export default function LeaderboardPage() {
  const [range, setRange] = useState("all");
  const [rows, setRows] = useState<Row[]>([]);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/leaderboard?range=${range}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => { setRows(j.data ?? []); setErr(j.error ?? null); })
      .catch(() => setErr("failed to load"));
  }, [range]);

  return (
    <main className="max-w-4xl mx-auto px-5 py-10">
      <nav className="mb-10">
        <Link href="/" className="mono text-sm tracking-widest text-[var(--accent)]">← CREDIQ</Link>
      </nav>
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold">Leaderboard</h1>
        <div className="flex gap-2">
          {["all", "30d", "7d"].map((r) => (
            <button key={r} onClick={() => setRange(r)}
              className={`mono text-xs px-3 py-1.5 rounded-lg border ${range === r ? "border-[var(--accent)] text-[var(--accent)]" : "border-[var(--border)] text-[var(--muted)]"}`}>
              {r.toUpperCase()}
            </button>
          ))}
        </div>
      </div>
      <p className="text-xs text-[var(--muted)] mb-6">
        Minimum 3 completed predictions. Score = 70% overall win rate + 30% recent, × sample weight × confidence calibration.
      </p>
      {err && <p className="mono text-sm text-[var(--red)] mb-4">{err}</p>}
      {rows.length === 0 && !err && (
        <p className="text-sm text-[var(--muted)]">No qualified traders yet.</p>
      )}
      <div className="panel divide-y divide-[var(--border)]">
        {rows.map((r, i) => (
          <Link key={r.wallet} href={`/u/${r.wallet}`} className="p-4 flex items-center gap-4 hover:bg-white/5">
            <span className="mono text-[var(--muted)] w-8">#{i + 1}</span>
            <span className="mono text-sm flex-1">{short(r.wallet)}</span>
            <span className="mono text-xs text-[var(--muted)]">{r.hits}/{r.completed} hits</span>
            <span className="mono text-xs text-[var(--muted)]">cal {(r.calibration * 100).toFixed(0)}%</span>
            <span className="mono font-bold text-[var(--accent)]">{r.score}</span>
          </Link>
        ))}
      </div>
    </main>
  );
}
