import { randomBytes } from 'node:crypto'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { getIdentityConfig, isAncloraIdentityEnabled, pkcePair, signState } from '@/lib/anclora-identity/oidc'

export async function GET(request: Request) {
  if (!isAncloraIdentityEnabled()) {
    return NextResponse.json({ error: 'ANCLORA_IDENTITY_DISABLED' }, { status: 404 })
  }
  const { issuer, clientId, redirectUri, stateSecret } = getIdentityConfig(request.url)
  if (!stateSecret) {
    return NextResponse.redirect(new URL('/login?identity_error=unavailable', request.url))
  }

  const state = randomBytes(24).toString('base64url')
  const { verifier, challenge } = pkcePair()
  const signed = signState({ state, verifier, exp: Date.now() + 600_000 }, stateSecret)

  const store = await cookies()
  store.set('synergi_oidc_state', signed, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 600,
  })

  const authUrl = new URL(`${issuer}/auth`)
  authUrl.searchParams.set('response_type', 'code')
  authUrl.searchParams.set('client_id', clientId)
  authUrl.searchParams.set('redirect_uri', redirectUri)
  authUrl.searchParams.set('scope', 'openid profile email anclora_platform')
  authUrl.searchParams.set('state', state)
  authUrl.searchParams.set('code_challenge', challenge)
  authUrl.searchParams.set('code_challenge_method', 'S256')
  if (new URL(request.url).searchParams.get('prompt') === 'login') {
    authUrl.searchParams.set('prompt', 'login')
  }
  return NextResponse.redirect(authUrl)
}
