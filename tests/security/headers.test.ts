import { createHash } from 'node:crypto'
import { unstable_doesMiddlewareMatch } from 'next/experimental/testing/server'
import { NextRequest } from 'next/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { HSTS_MAX_AGE_SECONDS } from '@/lib/constants'
import {
  OFFLINE_CONTENT_SECURITY_POLICY,
  OFFLINE_RETRY_HANDLER,
  contentSecurityPolicy,
  isLiffPath,
  staticSecurityHeaders,
  storageOrigin,
  storageSettingsFromEnv,
} from '@/lib/security-headers'
import proxy, { config as proxyConfig } from '@/proxy'
import { GET as offlinePage } from '@/app/offline/route'

// NEW-141 (security plan part 2): the headers of every response — HSTS, Content-Security-Policy and the rest — as
// src/lib/security-headers.ts builds them, src/proxy.ts writes them on each page and the offline page writes its own.
// docs/reports/security-zap.md has the ZAP baseline runs that saw them on a running app.

const NONCE = 'bm9uY2Utb2YtYS10ZXN0'
const STORAGE = 'https://files.example.test'

/** The directives of a policy by name: `script-src` → its sources */
function directives(policy: string): Map<string, string[]> {
  const out = new Map<string, string[]>()
  for (const part of policy.split(';')) {
    const [name, ...sources] = part.trim().split(/\s+/)
    if (name) out.set(name, sources)
  }
  return out
}

const policyOf = (over: Partial<Parameters<typeof contentSecurityPolicy>[0]> = {}) =>
  directives(contentSecurityPolicy({ nonce: NONCE, dev: false, https: true, storage: STORAGE, liff: false, ...over }))

describe('Content-Security-Policy of a page', () => {
  it('[NFR-SEC-06] scripts run only with this response nonce: no inline script, no eval, no host list', () => {
    const script = policyOf().get('script-src')
    expect(script).toEqual(["'self'", `'nonce-${NONCE}'`, "'strict-dynamic'"])
    expect(script).not.toContain("'unsafe-inline'")
    expect(script).not.toContain("'unsafe-eval'")
  })

  it('[NFR-SEC-06] next dev alone adds eval (React rebuilds its stacks with it)', () => {
    expect(policyOf({ dev: true }).get('script-src')).toContain("'unsafe-eval'")
  })

  it('[NFR-SEC-06] no plugin, no other base, forms post only here, and no site may frame a page', () => {
    const policy = policyOf()
    expect(policy.get('default-src')).toEqual(["'self'"])
    expect(policy.get('object-src')).toEqual(["'none'"])
    expect(policy.get('base-uri')).toEqual(["'self'"])
    expect(policy.get('form-action')).toEqual(["'self'"])
    expect(policy.get('frame-ancestors')).toEqual(["'none'"])
  })

  it('[NFR-SEC-06] the storage of presigned URLs is reachable for uploads, pictures and PDF frames — nothing else outside', () => {
    const policy = policyOf()
    expect(policy.get('connect-src')).toEqual(["'self'", 'blob:', STORAGE])
    expect(policy.get('img-src')).toEqual(["'self'", 'data:', 'blob:', STORAGE])
    expect(policy.get('frame-src')).toEqual(["'self'", STORAGE])
    expect(policyOf({ storage: null }).get('connect-src')).toEqual(["'self'", 'blob:'])
  })

  it('[NFR-SEC-06] LINE origins are allowed on LIFF pages only', () => {
    const web = policyOf()
    const liff = policyOf({ liff: true })
    const lineOrigins = (sources: string[] | undefined) => (sources ?? []).filter((s) => /line(-scdn)?\.(me|net)/.test(s))
    for (const name of ['script-src', 'connect-src', 'frame-src']) expect(lineOrigins(web.get(name)), name).toEqual([])
    expect(lineOrigins(liff.get('script-src'))).toEqual(['https://static.line-scdn.net'])
    expect(lineOrigins(liff.get('connect-src'))).toEqual(
      expect.arrayContaining(['https://api.line.me', 'https://access.line.me', 'https://liffsdk.line-scdn.net']),
    )
    expect(lineOrigins(liff.get('frame-src'))).toEqual(['https://liff-subwindow.line.me'])
    // Every LINE origin is an https origin of LINE itself, never a wildcard
    for (const name of ['script-src', 'connect-src', 'frame-src']) {
      for (const origin of lineOrigins(liff.get(name))) expect(origin).toMatch(/^https:\/\/[a-z-]+\.line(-scdn)?\.(me|net)$/)
    }
  })

  it('[NFR-SEC-02] over https every sub-resource is upgraded; on a local http server it is not', () => {
    expect(policyOf().has('upgrade-insecure-requests')).toBe(true)
    expect(policyOf({ https: false }).has('upgrade-insecure-requests')).toBe(false)
  })

  it('[NFR-SEC-06] LIFF pages are /liff and below, not a path that only starts with the word', () => {
    expect(isLiffPath('/liff')).toBe(true)
    expect(isLiffPath('/liff/tasks/1')).toBe(true)
    expect(isLiffPath('/liffy')).toBe(false)
    expect(isLiffPath('/portal/simec/liff')).toBe(false)
  })
})

describe('origin of presigned storage URLs', () => {
  it('[NFR-SEC-06] path style keeps the endpoint host (local RustFS); virtual host puts the bucket in front; AWS without endpoint', () => {
    expect(storageOrigin({ endpoint: 'http://localhost:9000', bucket: 'bcs-local', forcePathStyle: true })).toBe('http://localhost:9000')
    expect(storageOrigin({ endpoint: 'https://acc.r2.example.com/', bucket: 'bcs', forcePathStyle: false })).toBe('https://bcs.acc.r2.example.com')
    expect(storageOrigin({ bucket: 'bcs', region: 'ap-southeast-1' })).toBe('https://bcs.s3.ap-southeast-1.amazonaws.com')
    expect(storageOrigin({})).toBeNull()
    expect(storageOrigin({ endpoint: 'not a url' })).toBeNull()
  })

  it('[NFR-SEC-06] read from the environment as src/lib/env.ts reads it (blank is unset, 1 or true is path style)', () => {
    expect(storageSettingsFromEnv({ S3_ENDPOINT: ' ', S3_BUCKET: 'b', S3_REGION: 'r', S3_FORCE_PATH_STYLE: '1' })).toEqual({
      endpoint: undefined,
      bucket: 'b',
      region: 'r',
      forcePathStyle: true,
    })
    expect(storageSettingsFromEnv({ S3_FORCE_PATH_STYLE: 'false' }).forcePathStyle).toBe(false)
  })
})

describe('src/proxy.ts', () => {
  afterEach(() => vi.unstubAllEnvs())

  const run = (path: string) => proxy(new NextRequest(new URL(path, 'https://bcs.example.test')))

  it('[NFR-SEC-06] each page gets a fresh nonce, the same in the policy Next.js reads and the one the browser gets', () => {
    vi.stubEnv('APP_URL', 'https://bcs.example.test')
    const first = run('/requests')
    const second = run('/requests')
    const policy = first.headers.get('content-security-policy') ?? ''
    const nonce = /'nonce-([^']+)'/.exec(policy)?.[1]
    expect(nonce).toBeDefined()
    expect(Buffer.from(nonce ?? '', 'base64')).toHaveLength(16)
    expect(second.headers.get('content-security-policy')).not.toBe(policy)
    // Next.js puts the nonce on its scripts from the request's policy (x-middleware-request-* carries it on)
    expect(first.headers.get('x-middleware-request-content-security-policy')).toBe(policy)
    expect(directives(policy).has('upgrade-insecure-requests')).toBe(true)
  })

  it('[NFR-SEC-06] a LIFF page gets the LINE origins; a Workspace page and the supplier portal do not', () => {
    vi.stubEnv('APP_URL', 'https://bcs.example.test')
    expect(run('/liff/tasks').headers.get('content-security-policy')).toContain('https://api.line.me')
    expect(run('/requests').headers.get('content-security-policy')).not.toContain('line.me')
    expect(run('/portal/simec/login').headers.get('content-security-policy')).not.toContain('line.me')
  })

  it('[NFR-SEC-06] the storage of the environment is in the policy', () => {
    vi.stubEnv('S3_ENDPOINT', 'http://localhost:9000')
    vi.stubEnv('S3_BUCKET', 'bcs-local')
    vi.stubEnv('S3_FORCE_PATH_STYLE', 'true')
    expect(directives(run('/requests').headers.get('content-security-policy') ?? '').get('connect-src')).toContain('http://localhost:9000')
  })

  it('[NFR-SEC-06] runs on every page — Workspace, LIFF, portal, sign-in — and skips files, route handlers, the service worker and the offline page', () => {
    const matches = (url: string, headers = {}) => unstable_doesMiddlewareMatch({ config: proxyConfig, url, headers })
    for (const url of ['/', '/requests/abc', '/liff', '/liff/tasks/1', '/portal/simec/login', '/sign-in', '/admin/line']) {
      expect(matches(url), url).toBe(true)
    }
    for (const url of ['/_next/static/chunks/a.js', '/_next/image?url=x', '/api/health', '/sw.js', '/offline', '/icons/icon-192.png', '/manifest.webmanifest', '/.well-known/assetlinks.json']) {
      expect(matches(url), url).toBe(false)
    }
    expect(matches('/requests', { 'next-router-prefetch': '1' })).toBe(false)
  })
})

describe('headers of every response', () => {
  const byName = (https: boolean) => new Map(staticSecurityHeaders({ https }).map((h) => [h.key.toLowerCase(), h.value]))

  it('[NFR-SEC-02] HSTS for two years with sub-domains over https, none on a local http server', () => {
    expect(byName(true).get('strict-transport-security')).toBe(`max-age=${HSTS_MAX_AGE_SECONDS}; includeSubDomains`)
    expect(HSTS_MAX_AGE_SECONDS).toBeGreaterThanOrEqual(31_536_000)
    expect(byName(false).has('strict-transport-security')).toBe(false)
  })

  it('[NFR-SEC-06] no MIME sniffing, no framing, a short referrer, and no microphone or location', () => {
    const headers = byName(true)
    expect(headers.get('x-content-type-options')).toBe('nosniff')
    expect(headers.get('x-frame-options')).toBe('DENY')
    expect(headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin')
    expect(headers.get('permissions-policy')).toContain('microphone=()')
    expect(headers.get('permissions-policy')).toContain('geolocation=()')
    expect(headers.get('cross-origin-opener-policy')).toBe('same-origin')
  })
})

describe('offline page', () => {
  it('[NFR-SEC-06] its own policy loads nothing and runs only its retry handler, whose hash is in the policy', async () => {
    const res = offlinePage()
    const policy = directives(res.headers.get('content-security-policy') ?? '')
    expect(policy.get('default-src')).toEqual(["'none'"])
    expect(policy.get('frame-ancestors')).toEqual(["'none'"])
    const hash = createHash('sha256').update(OFFLINE_RETRY_HANDLER).digest('base64')
    expect(policy.get('script-src')).toEqual(["'unsafe-hashes'", `'sha256-${hash}'`])
    expect(res.headers.get('content-security-policy')).toBe(OFFLINE_CONTENT_SECURITY_POLICY)
    const html = await res.text()
    // The one inline handler is exactly the hashed text, and there is no inline script
    expect(html).toContain(`onclick="${OFFLINE_RETRY_HANDLER}"`)
    expect(html.match(/ on[a-z]+="/g)).toHaveLength(1)
    expect(html).not.toMatch(/<script/i)
  })
})
