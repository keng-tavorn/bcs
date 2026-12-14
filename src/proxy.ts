import { NextResponse, type NextRequest } from 'next/server'
import { contentSecurityPolicy, isLiffPath, storageOrigin, storageSettingsFromEnv } from '@/lib/security-headers'

// The Content-Security-Policy of every page, with a fresh nonce (NFR-SEC-06, NEW-141). Next.js reads the nonce from
// the request's policy and puts it on its own scripts as it renders (node_modules/next/dist/docs/01-app/02-guides/
// content-security-policy.md), so every page here renders per request. Headers only: no permission is checked here
// (§5 · §17.3) — services do that.

const NONCE_BYTES = 16

export function newNonce(): string {
  return Buffer.from(crypto.getRandomValues(new Uint8Array(NONCE_BYTES))).toString('base64')
}

export default function proxy(request: NextRequest) {
  const nonce = newNonce()
  const policy = contentSecurityPolicy({
    nonce,
    dev: process.env.NODE_ENV === 'development',
    https: (process.env.APP_URL ?? '').startsWith('https://'),
    storage: storageOrigin(storageSettingsFromEnv(process.env)),
    liff: isLiffPath(request.nextUrl.pathname),
  })
  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('content-security-policy', policy)
  const response = NextResponse.next({ request: { headers: requestHeaders } })
  response.headers.set('content-security-policy', policy)
  return response
}

export const config = {
  matcher: [
    {
      // Not: route handlers under /api (JSON and files, no script runs there), Next.js's own files, the service worker
      // and the offline page it shows (src/app/offline/route.ts has a policy of its own), the PWA's icons and manifest,
      // and /.well-known. A prefetch carries no page to protect.
      source: '/((?!api/|_next/static|_next/image|favicon\\.ico|sw\\.js|offline|icons/|manifest\\.webmanifest|\\.well-known/).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
}
