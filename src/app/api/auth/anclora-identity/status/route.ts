import { NextResponse } from 'next/server'
import { isAncloraIdentityEnabled } from '@/lib/anclora-identity/oidc'

export async function GET() {
  return NextResponse.json({ enabled: isAncloraIdentityEnabled() })
}
