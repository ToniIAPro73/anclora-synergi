import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

export function isAncloraIdentityEnabled(): boolean {
  return process.env.ANCLORA_IDENTITY_ENABLED === 'true'
}

export function getIdentityConfig(requestUrl: string) {
  const issuer = (process.env.ANCLORA_IDENTITY_ISSUER_URL || 'https://anclora-identity.anclora.com').replace(/\/$/, '')
  const clientId = (process.env.ANCLORA_IDENTITY_CLIENT_ID || 'synergi').trim()
  const clientSecret = (process.env.ANCLORA_IDENTITY_CLIENT_SECRET || '').trim()
  const origin = new URL(requestUrl).origin
  const redirectUri = (process.env.ANCLORA_IDENTITY_REDIRECT_URI || `${origin}/api/auth/anclora-identity/callback`).trim()
  const stateSecret = (
    process.env.ANCLORA_IDENTITY_SESSION_SECRET ||
    process.env.SYNERGI_PARTNER_SESSION_SECRET ||
    process.env.SYNERGI_ADMIN_SESSION_SECRET ||
    ''
  ).trim()
  return { issuer, clientId, clientSecret, redirectUri, stateSecret, origin }
}

export function pkcePair() {
  const verifier = randomBytes(32).toString('base64url')
  const challenge = createHash('sha256').update(verifier).digest('base64url')
  return { verifier, challenge }
}

export function signState(payload: Record<string, unknown>, secret: string): string {
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url')
  const sig = createHmac('sha256', secret).update(encoded).digest('base64url')
  return `${encoded}.${sig}`
}

export function verifyState(token: string, secret: string): Record<string, unknown> | null {
  const [encoded, sig] = token.split('.')
  if (!encoded || !sig) return null
  const expected = createHmac('sha256', secret).update(encoded).digest('base64url')
  const a = Buffer.from(sig)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null
  try {
    const data = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as Record<string, unknown>
    if (typeof data.exp === 'number' && data.exp < Date.now()) return null
    return data
  } catch {
    return null
  }
}
