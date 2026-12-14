import { createHash } from 'node:crypto'
import { HSTS_MAX_AGE_SECONDS } from './constants'

// Security headers of every response (NFR-SEC-02, NFR-SEC-06, NEW-141). Pure: src/proxy.ts writes the
// Content-Security-Policy of each page with a fresh nonce, next.config.ts writes the static headers on every path, and
// the offline page carries its own policy. tests/security/headers.test.ts checks each of them.

// LIFF pages only (§9.4): the LIFF SDK loads its extensions from static.line-scdn.net, asks LINE's API and its own
// manifest, and talks to the sub-window page that LINE opens in a frame. No other page may reach LINE from the browser.
const LINE_SCRIPT_ORIGINS = ['https://static.line-scdn.net'] as const
const LINE_CONNECT_ORIGINS = [
  'https://api.line.me',
  'https://access.line.me',
  'https://liff.line.me',
  'https://liffsdk.line-scdn.net',
  'https://liff-subwindow.line.me',
] as const
const LINE_FRAME_ORIGINS = ['https://liff-subwindow.line.me'] as const

/** Paths whose pages run the LIFF SDK: /liff and everything under it */
export const isLiffPath = (pathname: string) => pathname === '/liff' || pathname.startsWith('/liff/')

export interface StorageSettings {
  readonly endpoint?: string | undefined
  readonly bucket?: string | undefined
  readonly region?: string | undefined
  readonly forcePathStyle?: boolean | undefined
}

/**
 * The origin of the presigned URLs src/integrations/storage gives the browser: uploads go there with PUT, and file
 * previews (images, PDF frames) load from there. Path style keeps the endpoint's host; otherwise the bucket is a
 * sub-domain of the endpoint, or of AWS S3 in the region when no endpoint is set. Null when nothing is configured.
 */
export function storageOrigin(settings: StorageSettings): string | null {
  const { endpoint, bucket, region, forcePathStyle } = settings
  if (endpoint) {
    let url: URL
    try {
      url = new URL(endpoint)
    } catch {
      return null
    }
    if (forcePathStyle || !bucket) return url.origin
    return `${url.protocol}//${bucket}.${url.host}`
  }
  if (bucket && region) return `https://${bucket}.s3.${region}.amazonaws.com`
  return null
}

/** The storage settings as the environment names them (spec Appendix B), read the way src/lib/env.ts reads them */
export function storageSettingsFromEnv(env: Readonly<Record<string, string | undefined>>): StorageSettings {
  const blank = (v: string | undefined) => (v && v.trim() !== '' ? v.trim() : undefined)
  const pathStyle = blank(env.S3_FORCE_PATH_STYLE)
  return {
    endpoint: blank(env.S3_ENDPOINT),
    bucket: blank(env.S3_BUCKET),
    region: blank(env.S3_REGION),
    forcePathStyle: pathStyle === '1' || pathStyle === 'true',
  }
}

export interface PolicyOptions {
  /** A fresh random value per response, base64 */
  readonly nonce: string
  /** next dev: React needs eval to rebuild stacks and the overlay */
  readonly dev: boolean
  /** The app is served over https (APP_URL): also upgrade any http sub-resource */
  readonly https: boolean
  /** The origin of the presigned storage URLs, or null */
  readonly storage: string | null
  /** A LIFF page (isLiffPath): LINE's origins as above */
  readonly liff: boolean
}

/**
 * The Content-Security-Policy of a page (NFR-SEC-06). Scripts run only with this response's nonce; the scripts they
 * add (Next.js chunks, the LIFF extensions) are trusted through 'strict-dynamic', so no host list or inline script
 * is allowed. Styles keep 'unsafe-inline': React and the shadcn/ui components write style attributes, which a nonce
 * cannot cover (docs/reports/security-zap.md says why that is accepted). Frames of other sites are refused, and no
 * page may be framed (clickjacking).
 */
export function contentSecurityPolicy(options: PolicyOptions): string {
  const storage = options.storage ? [options.storage] : []
  const line = (origins: readonly string[]) => (options.liff ? origins : [])
  const directives: Array<[string, ...string[]]> = [
    ['default-src', "'self'"],
    ['script-src', "'self'", `'nonce-${options.nonce}'`, "'strict-dynamic'", ...line(LINE_SCRIPT_ORIGINS), ...(options.dev ? ["'unsafe-eval'"] : [])],
    ['style-src', "'self'", "'unsafe-inline'"],
    // data: for the checkbox and radio marks of globals.css, blob: for the picture a phone takes before it is sent
    ['img-src', "'self'", 'data:', 'blob:', ...storage],
    ['font-src', "'self'", 'data:'],
    // blob: is a file the page made from the phone itself (a photo read back before it is sent), never another site
    ['connect-src', "'self'", 'blob:', ...storage, ...line(LINE_CONNECT_ORIGINS)],
    ['frame-src', "'self'", ...storage, ...line(LINE_FRAME_ORIGINS)],
    ['media-src', "'self'", 'blob:'],
    ['worker-src', "'self'"],
    ['manifest-src', "'self'"],
    ['object-src', "'none'"],
    ['base-uri', "'self'"],
    ['form-action', "'self'"],
    ['frame-ancestors', "'none'"],
  ]
  const policy = directives.map((d) => d.join(' '))
  if (options.https) policy.push('upgrade-insecure-requests')
  return policy.join('; ')
}

/** The one inline handler of the offline page (src/app/offline/route.ts): its retry button */
export const OFFLINE_RETRY_HANDLER = 'location.reload()'

/**
 * The offline page is plain HTML with its own styles and one inline handler, cached by the service worker and shown
 * with no network: it loads nothing, so its policy allows nothing but those.
 */
export const OFFLINE_CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  `script-src 'unsafe-hashes' 'sha256-${createHash('sha256').update(OFFLINE_RETRY_HANDLER).digest('base64')}'`,
  "style-src 'unsafe-inline'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ')

/**
 * The headers of every response, pages and files alike (next.config.ts). HSTS only when the app is served over https:
 * browsers ignore it on http, and on a local https server it would hold the browser to https for two years.
 */
export function staticSecurityHeaders(options: { readonly https: boolean }): Array<{ key: string; value: string }> {
  return [
    ...(options.https ? [{ key: 'Strict-Transport-Security', value: `max-age=${HSTS_MAX_AGE_SECONDS}; includeSubDomains` }] : []),
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    // Older browsers that do not read frame-ancestors
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    // The camera is used through <input capture> (receiving and request photos), which needs no permission; nothing
    // asks for the microphone, location or payment
    { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()' },
    { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  ]
}
