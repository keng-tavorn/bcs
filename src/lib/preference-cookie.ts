/**
 * A cookie the browser itself writes to remember a screen preference, such as whether the sidebar is open. The
 * page's script writes it, so it cannot be HttpOnly; it carries no secret, never leaves this site (SameSite=Lax) and
 * travels only over https when the page is on https (NFR-SEC-02 · NEW-141 · docs/reports/security-zap.md).
 */
export function preferenceCookie(name: string, value: string, maxAgeSeconds: number, https: boolean): string {
  return `${name}=${value}; path=/; max-age=${maxAgeSeconds}; samesite=lax${https ? '; secure' : ''}`
}
