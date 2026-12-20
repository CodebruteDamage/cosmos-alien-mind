import { NextRequest, NextResponse } from "next/server";
import { getAuth, isAuthConfigured } from "@/lib/auth/server";

const publicRoutes = ["/", "/auth/sign-in", "/auth/sign-up", "/api/health", "/api/conversations"];

export default isAuthConfigured()
  ? getAuth().middleware({
      loginUrl: "/auth/sign-in",
      // Conversation APIs enforce their own session checks and return JSON 401 responses.
      publicRoutes,
    })
  : function middleware(request: NextRequest) {
      const pathname = request.nextUrl.pathname;
      const isPublic = publicRoutes.some((path) => pathname === path || pathname.startsWith(path + "/"));
      if (isPublic || pathname.startsWith("/api/auth/")) {
        return NextResponse.next();
      }
      return NextResponse.json({ error: "Authentication is not configured." }, { status: 503 });
    };

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
