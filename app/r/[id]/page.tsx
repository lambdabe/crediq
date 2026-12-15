"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Pred = {
  id: string;
  wallet: string;
  assetSymbol: string;
  assetId: string;
  direction: string;
  condition: string;
  referencePrice: number;
  targetPrice: number;
  publishedAt: number;
  expiresAt: number;
  confidence: number;
  status: string;
  hash: string;
  signature?: string;
  onchainTx?: string;
  anchored?: boolean;
  settledPrice?: number;
  settledAt?: number;
  evidence?: { source: string; rule: string; prices: { ts: number; price: number }[] };
};

const fmt = (n: number) =>
  n >= 1 ? n.toLocaleString("en-US", { maximumFractionDigits: 2 }) : n.toPrecision(4);
const short = (s: string) => `${s.slice(0, 6)}…${s.slice(-4)}`;

function Row({ k, v, mono = true }: { k: string; v: string; mono?: boolean }) {
  return (
    <div className="flex justify-between py-2 border-b border-[var(--border)] last:border-0">
      <span className="text-xs text-[var(--muted)]">{k}</span>
      <span className={`${mono ? "mono" : ""} text-sm text-right`}>{v}</span>
    </div>
  );
}

export default function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const [p, setP] = useState<Pred | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    params.then(async ({ id }) => {
      const res = await fetch("/api/predictions", { cache: "no-store" });
      const j = await res.json();
      const found = (j.data ?? []).find((x: Pred) => x.id === id);
      if (found) setP(found);
      else setErr("prediction not found");
    });
  }, [params]);

  const tier = p
    ? p.anchored
      ? { label: "ON-CHAIN ANCHORED", cls: "text-[var(--accent)] border-[var(--accent)]" }
      : p.signature
        ? { label: "WALLET-SIGNED", cls: "text-[var(--accent2)] border-[var(--accent2)]" }
        : { label: "SERVER-RECORDED", cls: "text-[var(--muted)] border-[var(--border)]" }
    : null;

  return (
    <main className="max-w-2xl mx-auto px-5 py-10">
      <nav className="mb-10">
        <Link href="/predictions" className="mono text-sm tracking-widest text-[var(--accent)]">← Predictions</Link>
      </nav>
      {err && <p className="mono text-[var(--red)]">{err}</p>}
      {p && tier && (
        <>
          <h1 className="text-2xl font-bold mb-1">Proof of Prediction</h1>
          <span className={`badge mono ${tier.cls} mb-6`}>{tier.label}</span>

          <div className="panel p-6 mb-6">
            <Row k="Prediction ID" v={p.id} />
            <Row k="Creator" v={short(p.wallet)} />
            <Row k="Asset" v={`${p.assetSymbol} / USD`} />
            <Row k="Direction" v={p.direction} />
            <Row k="Condition" v={p.condition === "AT_EXPIRY" ? "price at expiry" : "ever touches target"} />
            <Row k="Reference price" v={`$${fmt(p.referencePrice)}`} />
            <Row k="Target price" v={`$${fmt(p.targetPrice)}`} />
            <Row k="Published" v={new Date(p.publishedAt).toISOString()} />
            <Row k="Expires" v={new Date(p.expiresAt).toISOString()} />
            <Row k="Stated confidence" v={`${p.confidence}%`} />
            <Row k="SHA-256 hash" v={p.hash.slice(0, 24) + "…"} />
            <Row k="Wallet signature" v={p.signature ? "verified ✓" : "—"} />
            <Row k="On-chain tx" v={p.onchainTx ? p.onchainTx.slice(0, 16) + "… (devnet)" : "—"} />
            <Row k="Verdict" v={p.status} />
            {p.settledPrice !== undefined && <Row k="Settled price" v={`$${fmt(p.settledPrice)}`} />}
          </div>

          {p.evidence && (
            <div className="panel p-6 mb-6">
              <div className="mono text-xs text-[var(--muted)] mb-3">
                Verification evidence — source: {p.evidence.source}
              </div>
              <p className="text-sm mb-3">{p.evidence.rule}</p>
              <div className="mono text-xs text-[var(--muted)] leading-relaxed max-h-40 overflow-auto">
                {p.evidence.prices.slice(0, 24).map((x, i) => (
                  <div key={i}>{new Date(x.ts).toISOString()} — ${fmt(x.price)}</div>
                ))}
              </div>
            </div>
          )}

          <p className="text-xs text-[var(--muted)]">
            Receipts are permanent. A prediction is only labeled on-chain when its devnet transaction is confirmed —
            server records and wallet signatures are always labeled as such.
          </p>
        </>
      )}
    </main>
  );
}
