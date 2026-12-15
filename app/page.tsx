import Link from "next/link";

const FEATURES = [
  {
    k: "01",
    t: "Claims, signed",
    d: "Anyone posts a market prediction. Each claim is timestamped, hashed and signed — no edits after the fact, no deleted receipts.",
  },
  {
    k: "02",
    t: "Verdicts, computed",
    d: "Our engine resolves every claim against real market and on-chain data. Price feeds, holder counts, volume — the chain decides, not opinions.",
  },
  {
    k: "03",
    t: "Reputation, earned",
    d: "Every account builds a public accuracy score over time. Call it right, your score rises. Fade it, and the track record is permanent.",
  },
];

const STATS = [
  ["Claims hashed", "immutable by default"],
  ["Verdict engine", "live market data, zero screenshots"],
  ["Accuracy score", "public, permanent, portable"],
];

export default function Home() {
  return (
    <main className="grid-bg min-h-screen">
      <nav className="max-w-5xl mx-auto px-5 py-5 flex items-center justify-between">
        <span className="mono font-bold tracking-widest text-[var(--accent)]">CREDIQ</span>
        <div className="flex items-center gap-5 text-sm">
          <Link href="/predictions" className="text-[var(--muted)] hover:text-[var(--accent)] transition-colors">
            Predictions
          </Link>
          <Link href="/leaderboard" className="text-[var(--muted)] hover:text-[var(--accent)] transition-colors">
            Leaderboard
          </Link>
          <Link href="/track" className="text-[var(--muted)] hover:text-[var(--accent)] transition-colors">
            Track Record
          </Link>
          <span className="badge mono text-[var(--accent)] border-[var(--accent)]">
            <span className="pulse-dot" /> LIVE ENGINE
          </span>
        </div>
      </nav>

      <section className="max-w-5xl mx-auto px-5 pt-16 pb-20 text-center">
        <span className="badge mono text-[var(--muted)] mb-6">CRYPTO PREDICTION ACCOUNTABILITY</span>
        <h1 className="text-5xl md:text-7xl font-black tracking-tight leading-none mb-5">
          PROOF <span className="text-[var(--accent)] glow">OVER</span> HYPE
        </h1>
        <p className="mono text-[var(--muted)] text-lg md:text-xl mb-3">
          Every prediction has a track record.
        </p>
        <p className="mono text-[var(--muted)] text-lg md:text-xl mb-10">
          Every claim needs proof.
        </p>
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Link
            href="/track"
            className="mono px-8 py-4 rounded-xl bg-[var(--accent)] text-[#04120c] font-bold hover:opacity-90 transition-opacity"
          >
            SEE THE TRACK RECORD →
          </Link>
          <a
            href="https://omdot.fun/hackathon"
            target="_blank"
            rel="noreferrer"
            className="mono px-8 py-4 rounded-xl border border-[var(--border)] hover:border-[var(--accent)] transition-colors"
          >
            OM BUILDERS HACKATHON
          </a>
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-5 pb-16 grid grid-cols-1 sm:grid-cols-3 gap-4">
        {STATS.map(([t, d]) => (
          <div key={t} className="panel p-6">
            <div className="font-semibold mb-1">{t}</div>
            <div className="mono text-xs text-[var(--muted)]">{d}</div>
          </div>
        ))}
      </section>

      <section className="max-w-5xl mx-auto px-5 pb-20">
        <h2 className="text-2xl font-bold mb-8">How CredIQ works</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {FEATURES.map((f) => (
            <div key={f.k} className="panel p-6 hover:border-[var(--accent)] transition-colors">
              <div className="mono text-[var(--accent)] text-sm mb-3">{f.k}</div>
              <div className="font-semibold text-lg mb-2">{f.t}</div>
              <p className="text-sm text-[var(--muted)] leading-relaxed">{f.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-5 pb-20">
        <div className="panel p-8 md:p-10">
          <p className="mono text-sm md:text-base leading-loose">
            <span className="text-[var(--muted)]">$</span> The memecoin market runs on unverified calls —{" "}
            <span className="text-[var(--fg)] font-semibold">&quot;trust me bro&quot;</span> is the infrastructure.{" "}
            <span className="text-[var(--accent)]">CredIQ</span> flips it: claims get hashed, verdicts get computed
            from real data, and accuracy becomes an asset you carry everywhere. When the hype fades, the track record
            stays.
          </p>
        </div>
      </section>

      <footer className="max-w-5xl mx-auto px-5 pb-10 pt-6 border-t border-[var(--border)] flex flex-col sm:flex-row gap-4 items-center justify-between">
        <span className="mono text-xs text-[var(--muted)]">© 2026 crediq.tech — built on Solana</span>
        <span className="badge mono text-[var(--accent)]">OM BUILDERS HACKATHON PARTICIPANT</span>
      </footer>
    </main>
  );
}
