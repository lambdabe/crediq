"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { connect, signPredictionHash, anchorMemo } from "@/lib/wallet";

type Pred = {
  id: string;
  wallet: string;
  assetSymbol: string;
  assetId: string;
  direction: "UP" | "DOWN";
  condition: "AT_EXPIRY" | "EVER_TOUCHES";
  referencePrice: number;
  targetPrice: number;
  publishedAt: number;
  expiresAt: number;
  confidence: number;
  status: string;
  hash: string;
  signature?: string;
  onchainTx?: string;
  settledPrice?: number;
};

const fmt = (n: number) =>
  n >= 1 ? n.toLocaleString("en-US", { maximumFractionDigits: 2 }) : n.toPrecision(4);
const short = (s: string) => `${s.slice(0, 4)}…${s.slice(-4)}`;

const badgeCls: Record<string, string> = {
  HIT: "border-[#3dffb4] text-[#3dffb4]",
  MISSED: "border-[#ff5c7a] text-[#ff5c7a]",
  ACTIVE: "border-[#4da3ff] text-[#4da3ff]",
  EXPIRED_UNRESOLVED: "border-[#8b95a5] text-[#8b95a5]",
};

const ASSETS = [
  { id: "solana", symbol: "SOL" },
  { id: "bitcoin", symbol: "BTC" },
  { id: "ethereum", symbol: "ETH" },
  { id: "jupiter-exchange-solana", symbol: "JUP" },
];

export default function PredictionsPage() {
  const [wallet, setWallet] = useState<string | null>(null);
  const [list, setList] = useState<Pred[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    assetId: "solana",
    direction: "UP",
    condition: "AT_EXPIRY",
    targetPrice: "",
    days: "7",
    confidence: "70",
    note: "",
  });

  const load = useCallback(async () => {
    const res = await fetch("/api/predictions", { cache: "no-store" });
    const j = await res.json();
    setList(j.data ?? []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function doConnect() {
    const w = await connect();
    if (!w) setMsg("Phantom/Solflare not found — install the extension.");
    else setWallet(w);
  }

  async function referencePrice(assetId: string): Promise<number | null> {
    const res = await fetch(`/api/market?id=${assetId}`, { cache: "no-store" });
    const j = await res.json();
    return j.data?.[assetId]?.usd ?? null;
  }

  async function publish() {
    if (!wallet) return setMsg("Connect your wallet first.");
    setBusy(true);
    setMsg(null);
    try {
      const ref = await referencePrice(form.assetId);
      if (ref === null) return setMsg("Market data unavailable — cannot publish without a real reference price.");
      const target = Number(form.targetPrice);
      if (!(target > 0)) return setMsg("Target price required.");
      const expiresAt = Date.now() + Number(form.days) * 86_400_000;
      const res = await fetch("/api/predictions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          wallet,
          assetId: form.assetId,
          assetSymbol: ASSETS.find((a) => a.id === form.assetId)?.symbol,
          direction: form.direction,
          condition: form.condition,
          referencePrice: ref,
          targetPrice: target,
          expiresAt,
          confidence: Number(form.confidence),
          note: form.note || undefined,
        }),
      });
      const j = await res.json();
      if (!res.ok) return setMsg(`Rejected: ${j.error}`);
      setMsg(`Published ✓ id ${j.data.id} — hash ${j.data.hash.slice(0, 12)}…`);
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function signAndAnchor(p: Pred) {
    if (!wallet) return setMsg("Connect your wallet first.");
    if (wallet !== p.wallet)
      return setMsg("Only the creator wallet can sign this prediction.");
    setBusy(true);
    try {
      const sig = await signPredictionHash(p.id, p.hash);
      if (!sig) return setMsg("Signing cancelled.");
      const r1 = await fetch(`/api/predictions/${p.id}/proof`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ signature: sig, wallet }),
      });
      if (!r1.ok) return setMsg(`Signature rejected: ${(await r1.json()).error}`);
      setMsg("Wallet signature verified ✓ — now anchor on devnet (you will approve a tx)…");
      const a = await anchorMemo(wallet, p.id, p.hash);
      if (a.error) return setMsg(`Signature stored ✓ · anchoring: ${a.error}`);
      const r2 = await fetch(`/api/predictions/${p.id}/proof`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ tx: a.tx }),
      });
      const j2 = await r2.json();
      setMsg(
        r2.ok
          ? `On-chain anchored ✓ tx ${a.tx!.slice(0, 20)}…`
          : `Signature stored ✓ · anchor rejected: ${j2.error}`
      );
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function settle(p: Pred) {
    setBusy(true);
    try {
      const { signSettle } = await import("@/lib/wallet");
      const signature = await signSettle(p.id);
      if (!signature) {
        setMsg("Wallet signature required to verify.");
        return;
      }
      const res = await fetch(`/api/predictions/${p.id}/settle`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ wallet, signature }),
      });
      const j = await res.json();
      if (!res.ok) setMsg(`Verification failed: ${j.error}`);
      else setMsg(`${p.id}: ${j.data.status}`);
      await load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="max-w-4xl mx-auto px-5 py-10">
      <nav className="flex items-center justify-between mb-10">
        <Link href="/" className="mono text-sm tracking-widest text-[var(--accent)]">← CREDIQ</Link>
        <div className="flex items-center gap-3">
          <Link href="/leaderboard" className="text-sm text-[var(--muted)] hover:text-[var(--accent)]">Leaderboard</Link>
          <button
            onClick={doConnect}
            className="mono text-xs px-4 py-2 rounded-lg bg-[var(--accent)] text-[#04120c] font-bold"
          >
            {wallet ? short(wallet) : "CONNECT WALLET"}
          </button>
        </div>
      </nav>

      <h1 className="text-3xl font-bold mb-2">Predictions</h1>
      <p className="text-[var(--muted)] mb-8 text-sm">
        Server-timestamped, SHA-256 hashed, immutable. Verify ownership by signing. Anchor proof on Solana devnet.
      </p>

      <div className="panel p-6 mb-10">
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-4">
          <label className="text-xs text-[var(--muted)]">Asset
            <select value={form.assetId} onChange={(e) => setForm({ ...form, assetId: e.target.value })}
              className="mono mt-1 w-full bg-transparent border border-[var(--border)] rounded-lg px-3 py-2 text-[var(--fg)]">
              {ASSETS.map((a) => <option key={a.id} value={a.id}>{a.symbol}</option>)}
            </select>
          </label>
          <label className="text-xs text-[var(--muted)]">Direction
            <select value={form.direction} onChange={(e) => setForm({ ...form, direction: e.target.value })}
              className="mono mt-1 w-full bg-transparent border border-[var(--border)] rounded-lg px-3 py-2 text-[var(--fg)]">
              <option>UP</option><option>DOWN</option>
            </select>
          </label>
          <label className="text-xs text-[var(--muted)]">Condition
            <select value={form.condition} onChange={(e) => setForm({ ...form, condition: e.target.value })}
              className="mono mt-1 w-full bg-transparent border border-[var(--border)] rounded-lg px-3 py-2 text-[var(--fg)]">
              <option value="AT_EXPIRY">Price at expiry</option>
              <option value="EVER_TOUCHES">Ever touches target</option>
            </select>
          </label>
          <label className="text-xs text-[var(--muted)]">Target price (USD)
            <input value={form.targetPrice} onChange={(e) => setForm({ ...form, targetPrice: e.target.value })}
              placeholder="180" className="mono mt-1 w-full bg-transparent border border-[var(--border)] rounded-lg px-3 py-2 text-[var(--fg)]" />
          </label>
          <label className="text-xs text-[var(--muted)]">Duration (days)
            <input value={form.days} onChange={(e) => setForm({ ...form, days: e.target.value })}
              className="mono mt-1 w-full bg-transparent border border-[var(--border)] rounded-lg px-3 py-2 text-[var(--fg)]" />
          </label>
          <label className="text-xs text-[var(--muted)]">Confidence % (1–100)
            <input value={form.confidence} onChange={(e) => setForm({ ...form, confidence: e.target.value })}
              className="mono mt-1 w-full bg-transparent border border-[var(--border)] rounded-lg px-3 py-2 text-[var(--fg)]" />
          </label>
        </div>
        <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })}
          placeholder="Optional thesis (hashed into the record)" className="mono w-full bg-transparent border border-[var(--border)] rounded-lg px-3 py-2 mb-4 text-sm" />
        <button onClick={publish} disabled={busy}
          className="mono px-6 py-3 rounded-xl bg-[var(--accent)] text-[#04120c] font-bold disabled:opacity-50">
          {busy ? "PUBLISHING…" : "PUBLISH PREDICTION"}
        </button>
        <p className="text-xs text-[var(--muted)] mt-3">
          Reference price is fetched live from CoinGecko at publication — you cannot set it manually.
        </p>
        {msg && <p className="mono text-sm text-[var(--accent)] mt-3">{msg}</p>}
      </div>

      <h2 className="text-xl font-bold mb-4">All predictions ({list.length})</h2>
      {list.length === 0 && <p className="text-sm text-[var(--muted)]">No predictions yet — be the first.</p>}
      <div className="panel divide-y divide-[var(--border)]">
        {list.map((p) => (
          <div key={p.id} className="p-4 flex flex-col md:flex-row md:items-center gap-3">
            <div className="flex-1">
              <div className="mono text-sm">
                <Link href={`/u/${p.wallet}`} className="text-[var(--accent2)]">{short(p.wallet)}</Link>{" "}
                claims <b>{p.assetSymbol}</b>{" "}
                <span className={p.direction === "UP" ? "text-[var(--accent)]" : "text-[var(--red)]"}>{p.direction} {fmt(p.targetPrice)}</span>{" "}
                <span className="text-[var(--muted)]">({p.condition === "AT_EXPIRY" ? "at expiry" : "ever touches"})</span>{" "}
                by {new Date(p.expiresAt).toISOString().slice(0, 10)}
              </div>
              <div className="mono text-xs text-[var(--muted)] mt-1">
                ref {fmt(p.referencePrice)} · conf {p.confidence}% · hash {p.hash.slice(0, 10)}…
                {p.signature ? " · signed ✓" : ""}{p.onchainTx ? " · on-chain ✓" : ""}
                {p.settledPrice ? ` · settled ${fmt(p.settledPrice)}` : ""}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className={`badge mono ${badgeCls[p.status] ?? ""}`}>{p.status}</span>
              <Link href={`/r/${p.id}`} className="mono text-xs text-[var(--accent2)]">receipt</Link>
              {wallet && wallet === p.wallet && !p.signature && p.status === "ACTIVE" && (
                <button onClick={() => signAndAnchor(p)} disabled={busy} className="mono text-xs px-3 py-1.5 rounded-lg border border-[var(--border)] hover:border-[var(--accent)]">SIGN+ANCHOR</button>
              )}
              {p.status === "ACTIVE" && new Date(p.expiresAt).getTime() < Date.now() && (
                <button onClick={() => settle(p)} disabled={busy} className="mono text-xs px-3 py-1.5 rounded-lg border border-[var(--border)] hover:border-[var(--accent)]">VERIFY</button>
              )}
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
