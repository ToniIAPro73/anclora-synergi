import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { getIdentityConfig, isAncloraIdentityEnabled, verifyState } from '@/lib/anclora-identity/oidc'
import { createPartnerSessionCookie } from '@/lib/partner-auth'
import { ensureActivePartnerAccountForIdentity } from '@/lib/partner-admissions-store'

export async function GET(request: Request) {
  if (!isAncloraIdentityEnabled()) {
    return NextResponse.redirect(new URL('/login?identity_error=unavailable', request.url))
  }
  const url = new URL(request.url)
  const code = url.searchParams.get('code')
  const state = url.searchParams.get('state')
  const { issuer, clientId, clientSecret, redirectUri, stateSecret } = getIdentityConfig(request.url)
  const store = await cookies()
  const rawCookie = store.get('synergi_oidc_state')?.value
  store.delete('synergi_oidc_state')

  const parsedState = rawCookie && stateSecret ? verifyState(rawCookie, stateSecret) : null
  if (!code || !state || !parsedState || parsedState.state !== state || typeof parsedState.verifier !== 'string') {
    return NextResponse.redirect(new URL('/login?identity_error=retry', request.url))
  }

  try {
    const basic = Buffer.from(`${clientId}:${clientSecret}`).toString('base64')
    const tokenRes = await fetch(`${issuer}/token`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basic}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri,
        code_verifier: parsedState.verifier,
      }).toString(),
    })
    if (!tokenRes.ok) {
      return NextResponse.redirect(new URL('/login?identity_error=exchange', request.url))
    }
    const tokenData = (await tokenRes.json()) as { access_token?: string }
    if (!tokenData.access_token) {
      return NextResponse.redirect(new URL('/login?identity_error=exchange', request.url))
    }

    const userInfoRes = await fetch(`${issuer}/me`, {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    })
    if (!userInfoRes.ok) {
      return NextResponse.redirect(new URL('/login?identity_error=exchange', request.url))
    }
    const info = (await userInfoRes.json()) as {
      sub?: string
      email?: string
      name?: string
      email_verified?: boolean
      platform_roles?: string[]
      application_memberships?: string[]
    }

    if (!info.sub || !info.email_verified || !info.email) {
      return NextResponse.redirect(new URL('/login?identity_error=membership_required', request.url))
    }
    const roles = Array.isArray(info.platform_roles) ? info.platform_roles : []
    const apps = Array.isArray(info.application_memberships) ? info.application_memberships : []
    if (!roles.includes('GROUP_OWNER') && !apps.includes('synergi')) {
      return NextResponse.redirect(new URL('/login?identity_error=membership_required', request.url))
    }

    const partnerAccount = await ensureActivePartnerAccountForIdentity({
      email: info.email,
      fullName: info.name,
    })
    if (partnerAccount.account_status === 'paused') {
      return NextResponse.redirect(new URL('/login?identity_error=membership_required', request.url))
    }
    await createPartnerSessionCookie(partnerAccount.id, 'active', true)
    store.set('synergi_auth_method', 'identity', {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24 * 14,
    })

    return NextResponse.redirect(new URL('/workspace', request.url))
  } catch {
    return NextResponse.redirect(new URL('/login?identity_error=unavailable', request.url))
  }
}
