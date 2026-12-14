import { getCookies } from 'better-auth/cookies'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { preferenceCookie } from '@/lib/preference-cookie'
import { authCookieOptions } from '@/server/auth/cookie-options'

// NEW-141 (security plan part 2 · NFR-SEC-02): every cookie the app writes is Secure over https, HttpOnly when only
// the server reads it, and SameSite=Lax — the Workspace and LIFF sessions (Better Auth), the supplier portal's
// cookies (BR-PORTAL-03), the language cookie, and the sidebar preference the page writes itself.

const ENV = vi.hoisted(() => ({ APP_URL: 'https://bcs.example.test' }))
vi.mock('@/lib/env', () => ({ getEnv: () => ENV }))
// The portal's session module reads the database elsewhere; its cookie options do not
vi.mock('@/server/db/tenant', () => ({ forTenant: () => ({}) }))
vi.mock('@/server/db/portal', () => ({ organizationOfCode: async () => null }))

const { localeCookieOptions } = await import('@/lib/locale-cookie')
const { portalCookieOptions } = await import('@/server/portal/session')

const ORG = { organizationId: 'org-1', code: 'simec' } as Parameters<typeof portalCookieOptions>[0]

afterEach(() => {
  ENV.APP_URL = 'https://bcs.example.test'
})

describe('Better Auth sessions (Workspace and LIFF)', () => {
  it('[NFR-SEC-02] over https: __Secure- prefix, Secure, HttpOnly, SameSite=Lax', () => {
    const appUrl = 'https://bcs.example.test'
    const cookies = getCookies({ baseURL: appUrl, advanced: authCookieOptions(appUrl) })
    for (const cookie of [cookies.sessionToken, cookies.sessionData, cookies.dontRememberToken]) {
      expect(cookie.name).toMatch(/^__Secure-bcs\./)
      expect(cookie.attributes).toMatchObject({ secure: true, httpOnly: true, sameSite: 'lax' })
    }
  })

  it('[NFR-SEC-02] the scheme decides, however it is written', () => {
    expect(authCookieOptions('HTTPS://BCS.example.test').useSecureCookies).toBe(true)
    expect(authCookieOptions('http://localhost:3000').useSecureCookies).toBe(false)
  })
})

describe('supplier portal (BR-PORTAL-03)', () => {
  it('[NFR-SEC-02] session and one-time-code cookies: Secure, HttpOnly, SameSite=Lax, only under the organization path', () => {
    expect(portalCookieOptions(ORG)).toMatchObject({ secure: true, httpOnly: true, sameSite: 'lax', path: '/portal/simec' })
  })

  it('[NFR-SEC-06] the CSRF token cookie is read by the page (it sends the token back), still Secure and SameSite=Lax', () => {
    expect(portalCookieOptions(ORG, { httpOnly: false })).toMatchObject({ secure: true, httpOnly: false, sameSite: 'lax' })
  })

  it('[NFR-SEC-02] not Secure on a local http server, where the browser would drop it', () => {
    ENV.APP_URL = 'http://localhost:3000'
    expect(portalCookieOptions(ORG).secure).toBe(false)
  })
})

describe('language cookie', () => {
  it('[NFR-SEC-02] HttpOnly (only the server reads it), Secure over https, SameSite=Lax', () => {
    expect(localeCookieOptions()).toMatchObject({ secure: true, httpOnly: true, sameSite: 'lax', path: '/' })
    ENV.APP_URL = 'http://localhost:3000'
    expect(localeCookieOptions().secure).toBe(false)
  })
})

describe('preference cookie the page writes (sidebar)', () => {
  it('[NFR-SEC-02] SameSite=Lax always, Secure on an https page', () => {
    expect(preferenceCookie('sidebar_state', 'true', 60, true)).toBe('sidebar_state=true; path=/; max-age=60; samesite=lax; secure')
    expect(preferenceCookie('sidebar_state', 'false', 60, false)).toBe('sidebar_state=false; path=/; max-age=60; samesite=lax')
  })
})
