"use client";

import { Connection, PublicKey, TransactionInstruction, Transaction, sendAndConfirmRawTransaction } from "@solana/web3.js";

type PhantomProvider = {
  connect: (opts?: { onlyIfTrusted?: boolean }) => Promise<{ publicKey: { toString(): string } }>;
  disconnect: () => Promise<void>;
  signMessage: (msg: Uint8Array, enc: string) => Promise<{ signature: Uint8Array }>;
  signAndSendTransaction: (tx: Transaction) => Promise<{ signature: string }>;
};

export function provider(): PhantomProvider | null {
  const w = window as unknown as { solana?: PhantomProvider; phantom?: PhantomProvider };
  const c = w.phantom ?? w.solana;
  return (c as PhantomProvider | undefined) ?? null;
}

export async function connect(): Promise<string | null> {
  const p = provider();
  if (!p) return null;
  const res = await p.connect();
  return res.publicKey.toString();
}

export async function signMessage(message: string): Promise<Uint8Array | null> {
  const p = provider();
  if (!p) return null;
  const res = await p.signMessage(new TextEncoder().encode(message), "utf8");
  return res.signature;
}

export async function signPredictionHash(id: string, hash: string): Promise<string | null> {
  const sig = await signMessage(`crediq:prediction:${id}:${hash}`);
  if (!sig) return null;
  const bs58 = (await import("bs58")).default;
  return bs58.encode(sig);
}

/** Owner signature authorizing settlement of a prediction. */
export async function signSettle(id: string): Promise<string | null> {
  const sig = await signMessage(`crediq:settle:${id}`);
  if (!sig) return null;
  const bs58 = (await import("bs58")).default;
  return bs58.encode(sig);
}

/**
 * Anchor a prediction hash on Solana DEVNET via the Memo program.
 * Builds the tx, asks the wallet for explicit user approval, sends it.
 * Returns the tx signature only after the wallet returns it — the server
 * independently verifies confirmation before labeling it on-chain.
 */
export async function anchorMemo(
  wallet: string,
  predictionId: string,
  hash: string
): Promise<{ tx?: string; error?: string }> {
  const p = provider();
  if (!p) return { error: "no wallet provider" };
  const conn = new Connection("https://api.devnet.solana.com", "confirmed");
  const MEMO = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcH1");
  try {
    const { blockhash, lastValidBlockHeight } = await conn.getLatestBlockhash();
    const tx = new Transaction({ feePayer: new PublicKey(wallet), blockhash: blockhash, lastValidBlockHeight: lastValidBlockHeight }).add(
      new TransactionInstruction({
        programId: MEMO,
        keys: [],
        data: Buffer.from(`crediq:${predictionId}:${hash}`, "utf8"),
      })
    );
    const res = await p.signAndSendTransaction(tx);
    return { tx: res.signature };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "tx failed" };
  }
}
