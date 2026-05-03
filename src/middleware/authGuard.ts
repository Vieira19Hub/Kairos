import { NextRequest, NextResponse } from "next/server";
import type { NextFetchEvent } from "next/server";

export function middleware(request: NextRequest, _event: NextFetchEvent) {
  const { pathname } = request.nextUrl;

  const isDashboardRoute = pathname.startsWith("/dashboard") || pathname.startsWith("/internal");
  if (!isDashboardRoute) return NextResponse.next();

  if (
    pathname === "/dashboard" ||
    pathname === "/dashboard/" ||
    pathname === "/dashboard/onboarding"
  ) {
    return NextResponse.next();
  }

  const sessionToken = request.cookies.get("omni_session")?.value;
  const authHeader = request.headers.get("Authorization");

  if (sessionToken || authHeader?.startsWith("Bearer ")) {
    return NextResponse.next();
  }

  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("redirect", pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/dashboard/:path*", "/internal/:path*"],
};
