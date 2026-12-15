// Input validation helpers — shared by all API routes.
// Solana wallets are case-sensitive base58: never compare lowercased.

/** Validate a Solana base58 wallet: must decode to exactly 32 bytes. */
export function validWallet(wallet: unknown): wallet is string {
  if (typeof wallet !== "string" || wallet.length < 32 || wallet.length > 44)
    return false;
  try {
    const bs58 = require("bs58").default ?? require("bs58");
    const decoded = bs58.decode(wallet);
    return decoded.length === 32;
  } catch {
    return false;
  }
}

/** Coingecko asset id: lowercase slug only. */
export function validAssetId(id: unknown): id is string {
  return typeof id === "string" && /^[a-z0-9-]{2,40}$/.test(id);
}

/** Display symbol: uppercase alphanumeric, short. Rendered in UI — no markup. */
export function validAssetSymbol(s: unknown): s is string {
  return typeof s === "string" && /^[A-Za-z0-9]{2,10}$/.test(s);
}

