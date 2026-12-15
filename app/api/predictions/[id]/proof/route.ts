import { NextResponse } from "next/server";
import { dbGet, dbSave } from "@/lib/store";
import type { Prediction } from "@/lib/prediction";

// POST /api/predictions/[id]/sign — bind a wallet signature (base58, ed25519
// over the prediction hash) to the prediction. Server verifies before storing.
// POST /api/predictions/[id]/anchor — attach a devnet memo tx signature.
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = (await req.json()) as { signature?: string; tx?: string; wallet?: string };
  const db = await dbGet();
  const list = db.predictions as Prediction[];
  const idx = list.findIndex((p) => p.id === id);
  if (idx === -1) return NextResponse.json({ error: "not found" }, { status: 404 });
  const p = list[idx];

  if (body.signature) {
    if (!body.wallet || body.wallet.toLowerCase() !== p.wallet.toLowerCase())
      return NextResponse.json({ error: "wallet mismatch" }, { status: 403 });
    const nacl = (await import("tweetnacl")).default;
    const bs58 = (await import("bs58")).default;
    let ok = false;
    try {
      ok = nacl.sign.detached.verify(
        new TextEncoder().encode(`crediq:prediction:${p.id}:${p.hash}`),
        bs58.decode(body.signature),
        bs58.decode(p.wallet)
      );
    } catch {
      ok = false;
    }
    if (!ok) return NextResponse.json({ error: "signature invalid" }, { status: 401 });
    p.signature = body.signature;
  }

  if (body.tx) {
    // verify the tx actually confirmed on devnet before labeling it on-chain
    try {
      const { Connection, PublicKey } = await import("@solana/web3.js");
      const conn = new Connection("https://api.devnet.solana.com", "confirmed");
      const st = await conn.getSignatureStatuses([body.tx]);
      const conf = st?.value?.[0];
      if (!conf || conf.err || !conf.confirmationStatus || conf.confirmationStatus === "processed")
        return NextResponse.json({ error: "transaction not confirmed" }, { status: 400 });
      p.onchainTx = body.tx;
      p.anchored = true;
    } catch (e) {
      return NextResponse.json(
        { error: `rpc error: ${e instanceof Error ? e.message : "unknown"}` },
        { status: 502 }
      );
    }
  }

  await dbSave();
  return NextResponse.json({ data: p });
}
