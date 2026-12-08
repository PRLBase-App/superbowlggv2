import { env } from "@sbgg/core";

/** Public origin for provider return URLs (never taken from the request). */
export function appUrl(): string {
  return new URL(env().APP_URL).origin;
}

/** Browser POSTs must come from our own pages (CSRF guard for cookie-authenticated routes). */
export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  return origin === appUrl() || (process.env.NODE_ENV !== "production" && origin === new URL(request.url).origin);
}
