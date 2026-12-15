import nacl from 'tweetnacl';
import bs58 from 'bs58';
const B = 'http://localhost:3117';
const kp = nacl.sign.keyPair();
const wallet = bs58.encode(kp.publicKey);
const ids = [];
for (let i = 0; i < 3; i++) {
  const r = await fetch(B + '/api/predictions', { method: 'POST', headers: {'content-type':'application/json'}, body: JSON.stringify({
    wallet, assetId: 'solana', assetSymbol: 'SOL', direction: 'UP', condition: 'EVER_TOUCHES',
    targetPrice: 50, expiresAt: Date.now() + 86400000, confidence: 65 + i*5 }) });
  const j = await r.json();
  ids.push(j.data.id);
  console.log('published', j.data.id);
}
for (const id of ids) {
  const s = await fetch(B + `/api/predictions/${id}/settle`, { method: 'POST' });
  const j = await s.json();
  console.log('settle', id, j.data?.status);
}
const lb = await (await fetch(B + '/api/leaderboard')).json();
console.log('leaderboard:', JSON.stringify(lb.data));
