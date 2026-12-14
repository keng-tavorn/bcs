/**
 * How Better Auth writes its cookies (the Workspace and LIFF sessions): named bcs.*, and Secure — with the
 * __Secure- prefix — whenever the app is served over https, however the scheme was written (NFR-SEC-02). Better Auth
 * makes them HttpOnly and SameSite=Lax itself; tests/security/cookies.test.ts checks all of it through Better Auth.
 */
export function authCookieOptions(appUrl: string) {
  return { cookiePrefix: 'bcs', useSecureCookies: new URL(appUrl).protocol === 'https:' } as const
}
