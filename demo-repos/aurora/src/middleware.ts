import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifySession } from "@/lib/session";

const PROTECTED = ["/dashboard", "/settings", "/api/checkout"];

export function middleware(request: NextRequest) {
  const needsAuth = PROTECTED.some((path) => request.nextUrl.pathname.startsWith(path));
  if (!needsAuth) return NextResponse.next();

  const token = request.cookies.get("aurora_session")?.value;
  if (!token || !verifySession(token)) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/settings/:path*", "/api/checkout"]
};
