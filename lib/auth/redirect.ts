const DEFAULT_REDIRECT = "/";

/**
 * Acepta solo rutas internas: path relativo que empieza con "/" y no con "//".
 * Evita open redirects vía `next` (p. ej. //evil.com o /\evil.com).
 */
export function getSafeRedirectPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/")) return DEFAULT_REDIRECT;
  if (next.startsWith("//") || next.includes("\\")) return DEFAULT_REDIRECT;
  if (next === "/login" || next.startsWith("/login?")) return DEFAULT_REDIRECT;

  return next;
}
