import { LOCALE_COOKIE_MAX_AGE_SECONDS } from '@/lib/constants'
import { getEnv } from '@/lib/env'

/**
 * The options of the language cookie (FR-PLT-002 AC2) wherever it is written: the Workspace switch and the portal.
 * Only the server reads it (src/i18n/request.ts), so it is HttpOnly, and Secure whenever the app is served over https
 * (NFR-SEC-02 · NEW-141).
 */
export function localeCookieOptions() {
  return {
    path: '/',
    sameSite: 'lax' as const,
    httpOnly: true,
    secure: getEnv().APP_URL.startsWith('https://'),
    maxAge: LOCALE_COOKIE_MAX_AGE_SECONDS,
  }
}
