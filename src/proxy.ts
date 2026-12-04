import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

/** Signed-in members are sent home from these. */
const SIGNED_OUT_ONLY = ["/sign-in", "/sign-up"];
/** Open to everyone, signed in or not (a reset link must work either way). */
const PUBLIC_PATHS = [...SIGNED_OUT_ONLY, "/forgot-password", "/reset-password"];

const matches = (pathname: string, paths: string[]) => paths.some((p) => pathname === p || pathname.startsWith(`${p}/`));

/**
 * Optimistic auth gate: redirects visitors without a session cookie.
 * Pages still verify the session server-side via requireUser().
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = Boolean(getSessionCookie(request));
  const isPublic = matches(pathname, PUBLIC_PATHS);

  if (!hasSession && !isPublic) {
    const url = new URL("/sign-in", request.url);
    if (pathname !== "/") url.searchParams.set("next", pathname + request.nextUrl.search);
    return NextResponse.redirect(url);
  }
  if (hasSession && matches(pathname, SIGNED_OUT_ONLY)) {
    return NextResponse.redirect(new URL("/", request.url));
  }
  return NextResponse.next();
}

export const config = {
  // Skip API routes, Next internals and static files.
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico|txt|webmanifest|js|html)$).*)"],
};
