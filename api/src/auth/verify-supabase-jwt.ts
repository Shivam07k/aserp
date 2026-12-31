import { createHmac, createPublicKey, timingSafeEqual, verify as verifySignature, type JsonWebKey } from 'node:crypto';
import { AuthError } from './auth-errors.js';

type Jwk = JsonWebKey & { kid?: string; alg?: string };
let cache: { expiresAt: number; keys: Jwk[] } | null = null;

async function loadJwks(): Promise<Jwk[]> {
  const baseUrl = process.env.SUPABASE_URL;
  if (!baseUrl) throw new AuthError('TOKEN_INVALID');
  if (cache && cache.expiresAt > Date.now()) return cache.keys;
  const response = await fetch(`${baseUrl.replace(/\/$/, '')}/auth/v1/.well-known/jwks.json`, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new AuthError('TOKEN_INVALID');
  const body = await response.json() as { keys?: Jwk[] };
  if (!Array.isArray(body.keys)) throw new AuthError('TOKEN_INVALID');
  cache = { expiresAt: Date.now() + 10 * 60_000, keys: body.keys };
  return body.keys;
}

export async function verifySupabaseJwt(token: string): Promise<{ subject: string }> {
  const parts = token.split('.');
  if (parts.length !== 3) throw new AuthError('TOKEN_INVALID');
  const [encodedHeader, encodedPayload, encodedSignature] = parts;
  let header: { alg?: string; kid?: string };
  let payload: { sub?: string; exp?: number };
  try {
    header = JSON.parse(Buffer.from(encodedHeader!, 'base64url').toString('utf8')) as { alg?: string; kid?: string };
    payload = JSON.parse(Buffer.from(encodedPayload!, 'base64url').toString('utf8')) as { sub?: string; exp?: number };
  } catch {
    throw new AuthError('TOKEN_INVALID');
  }
  if (payload.exp !== undefined && payload.exp <= Math.floor(Date.now() / 1000)) throw new AuthError('TOKEN_EXPIRED');
  if (!payload.sub) throw new AuthError('TOKEN_INVALID');

  const signingInput = Buffer.from(`${encodedHeader}.${encodedPayload}`);
  const signature = Buffer.from(encodedSignature!, 'base64url');

  if (header.alg === 'HS256' && process.env.SUPABASE_JWT_SECRET) {
    const expected = createHmac('sha256', process.env.SUPABASE_JWT_SECRET).update(signingInput).digest();
    if (signature.length !== expected.length || !timingSafeEqual(signature, expected)) throw new AuthError('TOKEN_INVALID');
    return { subject: payload.sub };
  }

  if (header.alg !== 'ES256' && header.alg !== 'RS256') throw new AuthError('TOKEN_INVALID');
  const findKey = (keys: Jwk[]) => keys.find((key) => key.kid === header.kid && key.alg === header.alg);
  let jwk = findKey(await loadJwks());
  if (!jwk) {
    cache = null;
    jwk = findKey(await loadJwks());
  }
  if (!jwk) throw new AuthError('TOKEN_INVALID');

  let publicKey;
  try {
    publicKey = createPublicKey({ key: jwk, format: 'jwk' });
  } catch {
    throw new AuthError('TOKEN_INVALID');
  }
  const verified = header.alg === 'ES256'
    ? verifySignature(null, signingInput, { key: publicKey, dsaEncoding: 'ieee-p1363' }, signature)
    : verifySignature('sha256', signingInput, publicKey, signature);
  if (!verified) throw new AuthError('TOKEN_INVALID');
  return { subject: payload.sub };
}
