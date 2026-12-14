"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Verdict = "PENDING" | "ON TRACK" | "HIT" | "MISSED";

type Claim = {
  id: string;
  source: string;
  asset: string;
  coingeckoId: string;
  direction: "ABOVE" | "BELOW";
  target: number;
  deadline: string;
  posted: string;
};

// Seed of tracked public calls. Verdicts below are computed LIVE from
// CoinGecko market data at page load — nothing on this page is fabricated.
const CLAIMS: Claim[] = [
  { id: "c1", source: "@crediq_engine", asset: "SOL / USD", coingeckoId: "solana", direction: "ABOVE", target: 150, deadline: "2026-12-31", posted: "2026-12-15" },
  { id: "c2", source: "@crediq_engine", asset: "BTC / USD", coingeckoId: "bitcoin", direction: "ABOVE", target: 95000, deadline: "2026-12-31", posted: "2026-12-15" },
  { id: "c3", source: "@crediq_engine", asset: "ETH / USD", coingeckoId: "ethereum", direction: "ABOVE", target: 3500, deadline: "2027-01-15", posted: "2026-12-15" },
  { id: "c4", source: "@crediq_engine", asset: "JUP / USD", coingeckoId: "jupiter-exchange-solana", direction: "ABOVE", target: 0.5, deadline: "2027-01-31", posted: "2026-12-15" },
];

function fmt(n: number) {
  return n >= 1 ? n.toLocaleString("en-US", { maximumFractionDigits: 2 }) : n.toPrecision(3);
}

function verdictFor(c: Claim, price: number | null): Verdict {
  if (price === null) return "PENDING";
  const d = new Date(c.deadline + "T23:59:59Z");
  const hit = c.direction === "ABOVE" ? price >= c.target : price <= c.target;
  if (hit) return "HIT";
  if (Date.now() > d.getTime()) return "MISSED";
  return "ON TRACK";
}

const badge: Record<Verdict, string> = {
  HIT: "border-[#3dffb4] text-[#3dffb4]",
  "ON TRACK": "border-[#4da3ff] text-[#4da3ff]",
  MISSED: "border-[#ff5c7a] text-[#ff5c7a]",
  PENDING: "border-[#8b95a5] text-[#8b95a5]",
};

export default function TrackPage() {
  const [prices, setPrices] = useState<Record<string, number | null>>({});
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);

  async function fetchPrices() {
    setLoading(true);
    setErr(null);
    try {
      const ids = CLAIMS.map((c) => c.coingeckoId).join(",");
      const res = await fetch(
        `https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=usd`,
        { cache: "no-store" }
      );
      if (!res.ok) throw new Error(`CoinGecko HTTP ${res.status}`);
      const data = await res.json();
      const next: Record<string, number | null> = {};
      for (const c of CLAIMS) next[c.coingeckoId] = data[c.coingeckoId]?.usd ?? null;
      setPrices(next);
      setUpdatedAt(new Date().toISOString().replace("T", " ").slice(0, 19) + " UTC");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to fetch market data");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchPrices();
  }, []);

  const scored = CLAIMS.map((c) => ({ ...c, price: prices[c.coingeckoId] ?? null, v: verdictFor(c, prices[c.coingeckoId] ?? null) }));
  const hits = scored.filter((s) => s.v === "HIT").length;
  const missed = scored.filter((s) => s.v === "MISSED").length;
  const active = scored.filter((s) => s.v === "ON TRACK").length;

  return (
    <main className="max-w-4xl mx-auto px-5 py-12">
      <header className="flex items-center justify-between mb-10">
        <Link href="/" className="mono text-sm tracking-widest text-[var(--accent)]">
          ← CREDIQ
        </Link>
        <button
          onClick={fetchPrices}
          className="mono text-xs px-3 py-1.5 rounded-lg border border-[var(--border)] hover:border-[var(--accent)] transition-colors"
        >
          {loading ? "VERIFYING…" : "RE-VERIFY"}
        </button>
      </header>

      <h1 className="text-3xl md:text-4xl font-bold tracking-tight mb-2">Track Record</h1>
      <p className="text-[var(--muted)] mb-8">
        Every verdict on this page is computed <span className="text-[var(--accent)]">live</span> from CoinGecko
        market data at page load. No screenshots, no &quot;trust me bro&quot;.
        {updatedAt && <span className="mono block mt-2 text-xs text-[var(--muted)]">verified {updatedAt}</span>}
      </p>

      <div className="grid grid-cols-3 gap-3 mb-8">
        {[
          ["HITS", hits, "var(--accent)"],
          ["ACTIVE", active, "var(--accent2)"],
          ["MISSED", missed, "var(--red)"],
        ].map(([label, n, color]) => (
          <div key={label as string} className="panel p-4">
            <div className="mono text-xs text-[var(--muted)]">{label}</div>
            <div className="text-2xl font-bold" style={{ color: color as string }}>{n as number}</div>
          </div>
        ))}
      </div>

      {err && (
        <div className="panel p-4 mb-6 border-[var(--red)]">
          <p className="mono text-sm text-[var(--red)]">DATA FEED ERROR: {err}</p>
          <p className="text-xs text-[var(--muted)] mt-1">
            CredIQ never guesses verdicts — when the feed fails, verdicts show PENDING until the market data is back.
          </p>
        </div>
      )}

      <div className="panel divide-y divide-[var(--border)]">
        {scored.map((s) => (
          <div key={s.id} className="p-4 flex flex-col md:flex-row md:items-center gap-3 md:gap-6">
            <div className="flex-1">
              <div className="mono text-sm">
                <span className="text-[var(--muted)]">{s.source}</span> claims{" "}
                <span className="text-[var(--fg)] font-semibold">{s.asset}</span>{" "}
                <span className={s.direction === "ABOVE" ? "text-[var(--accent)]" : "text-[var(--red)]"}>
                  {s.direction} {fmt(s.target)}
                </span>{" "}
                by <span className="text-[var(--muted)]">{s.deadline}</span>
              </div>
              <div className="mono text-xs text-[var(--muted)] mt-1">
                posted {s.posted} · live price{" "}
                <span className="text-[var(--fg)]">{s.price === null ? "—" : `$${fmt(s.price)}`}</span>
              </div>
            </div>
            <span className={`badge mono shrink-0 ${badge[s.v]}`}>
              <span className="pulse-dot" style={{ background: "currentColor" }} />
              {s.v}
            </span>
          </div>
        ))}
      </div>

      <p className="text-xs text-[var(--muted)] mt-6 leading-relaxed">
        Engine v0 · seed calls are posted by the CREDIQ engine account itself so the scoring pipeline can be audited
        end-to-end. On-chain submission, wallet-signed claims and creator-fee staking land before graduation.
      </p>

      <footer className="mt-12 pt-6 border-t border-[var(--border)] flex items-center justify-between">
        <span className="mono text-xs text-[var(--muted)]">crediq.tech</span>
        <span className="badge mono text-[var(--accent)]">OM BUILDERS HACKATHON PARTICIPANT</span>
      </footer>
    </main>
  );
}
