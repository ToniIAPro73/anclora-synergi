import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { getIdentityConfig } from '@/lib/anclora-identity/oidc'
import { clearPartnerSessionCookie } from '@/lib/partner-auth'

export async function POST(request: Request) {
  await clearPartnerSessionCookie()
  const store = await cookies()
  const hadIdentity = store.get('synergi_auth_method')?.value === 'identity'
  store.delete('synergi_auth_method')

  let identityLogoutUrl: string | null = null
  if (hadIdentity) {
    const { issuer, clientId, origin } = getIdentityConfig(request.url)
    const endUrl = new URL(`${issuer}/session/end`)
    endUrl.searchParams.set('client_id', clientId)
    endUrl.searchParams.set('post_logout_redirect_uri', `${origin}/login`)
    identityLogoutUrl = endUrl.toString()
  }
  return NextResponse.json({ ok: true, identityLogoutUrl })
}
