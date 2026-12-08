import { brand } from "@sbgg/core";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { DEFAULT_LOCALE, isLocalizedPath, splitLocalePath } from "@/i18n/config";

export function middleware(request: NextRequest) {
  const publicHost = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "")
    .split(":", 1)[0]
    .toLowerCase();
  if (publicHost === `www.${brand.domain}`) {
    return NextResponse.redirect(
      new URL(`${request.nextUrl.pathname}${request.nextUrl.search}`, `https://${brand.domain}`),
      301,
    );
  }

  const { locale, path, prefixed } = splitLocalePath(request.nextUrl.pathname);
  // /en/... and untranslated pages under a language prefix live at the English URL.
  if (prefixed && (locale === DEFAULT_LOCALE || !isLocalizedPath(path))) {
    const target = request.nextUrl.clone();
    target.pathname = path;
    return NextResponse.redirect(target, 308);
  }

  const requestHeaders = new Headers(request.headers);
  // Always overwrite: a client-sent x-sbgg-locale must never change what an English URL renders (edge caches key on URL).
  requestHeaders.set("x-sbgg-locale", locale);
  requestHeaders.set("x-sbgg-pathname", path);
  if (prefixed) {
    const target = request.nextUrl.clone();
    target.pathname = path;
    return NextResponse.rewrite(target, { request: { headers: requestHeaders } });
  }
  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
