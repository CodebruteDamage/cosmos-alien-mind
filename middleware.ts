import { auth } from "@/lib/auth/server";

export default auth.middleware({
  loginUrl: "/auth/sign-in",
  // API handlers enforce their own session checks and return JSON 401 responses.
  publicRoutes: ["/", "/auth/sign-in", "/auth/sign-up", "/api/health", "/api/conversations"],
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
