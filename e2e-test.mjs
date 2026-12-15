import nacl from 'tweetnacl';
import bs58 from 'bs58';
const B = 'http://localhost:3117';

// keypair for wallet simulation
const kp = nacl.sign.keyPair();
const wallet = bs58.encode(kp.publicKey);
console.log('wallet:', wallet);

// 1. publish a PAST-window prediction (SOL UP to 100 — SOL is above 100 so AT_EXPIRY should HIT)
const now = Date.now();
const r1 = await fetch(B + '/api/predictions', { method: 'POST', headers: {'content-type':'application/json'}, body: JSON.stringify({
  wallet, assetId: 'solana', assetSymbol: 'SOL', direction: 'UP', condition: 'EVER_TOUCHES',
  targetPrice: 50, expiresAt: now + 86400000, confidence: 60
})});
const j1 = await r1.json();
if (!j1.data) { console.log('publish FAILED:', JSON.stringify(j1)); process.exit(1); }
const p1 = j1.data;
console.log('publish:', r1.status, p1.id, 'server ref', p1.referencePrice, 'hash', p1.hash.slice(0,12));

// validation rejection test
const r2 = await fetch(B + '/api/predictions', { method: 'POST', headers: {'content-type':'application/json'}, body: JSON.stringify({ wallet: 'short', assetId: 'x' })});
console.log('reject invalid:', r2.status, (await r2.json()).error);

// 2. settle — real CoinGecko history
const naclM = await import('tweetnacl'); const bs58M = await import('bs58');
const settleSig = bs58M.default.encode(naclM.default.sign.detached(new TextEncoder().encode(`crediq:settle:${p1.id}`), kp.secretKey));
const r3 = await fetch(B + `/api/predictions/${p1.id}/settle`, { method: 'POST', headers: {'content-type':'application/json'}, body: JSON.stringify({ wallet, signature: settleSig }) });
const j3 = await r3.json();
console.log('settle:', r3.status, j3.data?.status ?? JSON.stringify(j3), 'settledPrice', j3.data?.settledPrice, 'evidence pts', j3.data?.evidence?.prices?.length);

// 3. leaderboard
const r4 = await fetch(B + '/api/leaderboard', { cache: 'no-store' });
const j4 = await r4.json();
console.log('leaderboard rows:', j4.data?.length ?? j4, j4.data?.[0]?.score);

// 4. auth: nonce + sign + verify
const r5 = await fetch(B + '/api/auth', { method: 'POST', headers: {'content-type':'application/json'}, body: JSON.stringify({ wallet }) });
const j5 = await r5.json();
const sig = bs58.encode(nacl.sign.detached(new TextEncoder().encode(j5.message), kp.secretKey));
const r6 = await fetch(B + '/api/auth', { method: 'PUT', headers: {'content-type':'application/json'}, body: JSON.stringify({ wallet, signature: sig, nonce: j5.nonce }) });
console.log('auth verify:', r6.status, JSON.stringify(await r6.json()));

// replay attack: same nonce again must fail
const r7 = await fetch(B + '/api/auth', { method: 'PUT', headers: {'content-type':'application/json'}, body: JSON.stringify({ wallet, signature: sig, nonce: j5.nonce }) });
console.log('replay rejected:', r7.status, JSON.stringify(await r7.json()));

// 5. tampered signature must fail
const r8 = await fetch(B + '/api/auth', { method: 'POST', headers: {'content-type':'application/json'}, body: JSON.stringify({ wallet }) });
const j8 = await r8.json();
const bad = bs58.encode(nacl.sign.detached(new TextEncoder().encode('tampered'), kp.secretKey));
const r9 = await fetch(B + '/api/auth', { method: 'PUT', headers: {'content-type':'application/json'}, body: JSON.stringify({ wallet, signature: bad, nonce: j8.nonce }) });
console.log('tampered sig rejected:', r9.status, JSON.stringify(await r9.json()));

// 6. profile
const rA = await fetch(B + `/api/profile/${wallet}`);
const jA = await rA.json();
console.log('profile:', jA.data.score, 'completed', jA.data.completed, 'verified', jA.data.verified);
