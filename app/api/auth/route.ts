import { NextResponse } from "next/server";
import { createHash, randomBytes } from "crypto";
import { dbGet, dbSave } from "@/lib/store";

// POST /api/auth/nonce {wallet} — one-time nonce for wallet ownership proof.
// Nonces expire in 5 minutes and are single-use (replay protection).
const nonces = new Map<string, { nonce: string; at: number; message: string }>();

export async function POST(req: Request) {
  const { wallet } = (await req.json()) as { wallet?: string };
  if (!wallet || wallet.length < 32)
    return NextResponse.json({ error: "invalid wallet" }, { status: 400 });
  const nonce = randomBytes(16).toString("hex");
  const at = Date.now();
  const message = `CREDIQ ownership proof\nwallet:${wallet}\nnonce:${nonce}\nissued:${new Date(at).toISOString()}`;
  nonces.set(wallet.toLowerCase(), { nonce, at, message });
  return NextResponse.json({ nonce, message });
}

// POST /api/auth/verify {wallet, signature(base58), nonce} — verify ed25519 sig
export async function PUT(req: Request) {
  const { wallet, signature, nonce } = (await req.json()) as {
    wallet?: string;
    signature?: string;
    nonce?: string;
  };
  if (!wallet || !signature || !nonce)
    return NextResponse.json({ error: "missing fields" }, { status: 400 });

  const rec = nonces.get(wallet.toLowerCase());
  nonces.delete(wallet.toLowerCase()); // single use
  if (!rec || rec.nonce !== nonce)
    return NextResponse.json({ error: "nonce unknown or already used" }, { status: 401 });
  if (Date.now() - rec.at > 300_000)
    return NextResponse.json({ error: "nonce expired" }, { status: 401 });

  const nacl = (await import("tweetnacl")).default;
  const bs58 = (await import("bs58")).default;
  let ok = false;
  try {
    ok = nacl.sign.detached.verify(
      new TextEncoder().encode(rec.message),
      bs58.decode(signature),
      bs58.decode(wallet)
    );
  } catch {
    ok = false;
  }
  if (!ok) return NextResponse.json({ error: "signature invalid" }, { status: 401 });

  const db = await dbGet();
  const w = wallet.toLowerCase();
  if (!db.users[w]) db.users[w] = { wallet, verified: true, username: null };
  (db.users[w] as Record<string, unknown>).verified = true;
  await dbSave();
  return NextResponse.json({ data: { verified: true } });
}

// exposed for tests
export function _hashForTest(s: string) {
  return createHash("sha256").update(s).digest("hex");
}
