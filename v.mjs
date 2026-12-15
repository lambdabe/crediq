import nacl from 'tweetnacl';
import bs58 from 'bs58';
const kp = nacl.sign.keyPair();
const msg = new TextEncoder().encode('crediq:settle:test123');
const sig = nacl.sign.detached(msg, kp.secretKey);
const sigDec = bs58.decode(bs58.encode(sig));
const keyDec = bs58.decode(bs58.encode(kp.publicKey));
console.log('sig', sig.length, 'dec', sigDec.length, 'key', keyDec.length, 'u8?', sigDec instanceof Uint8Array);
console.log('verify:', nacl.sign.detached.verify(sigDec, msg, keyDec));
