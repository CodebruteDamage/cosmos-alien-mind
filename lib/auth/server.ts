import { createNeonAuth } from "@neon/auth/next/server";

let authInstance: ReturnType<typeof createNeonAuth> | undefined;

export function isAuthConfigured(): boolean {
  const baseUrl = process.env.NEON_AUTH_BASE_URL;
  const cookieSecret = process.env.NEON_AUTH_COOKIE_SECRET;
  return Boolean(baseUrl && cookieSecret && cookieSecret.length >= 32);
}

export function getAuth() {
  if (!isAuthConfigured()) {
    throw new Error("Managed Neon Auth is not configured for this environment.");
  }

  if (!authInstance) {
    authInstance = createNeonAuth({
      baseUrl: process.env.NEON_AUTH_BASE_URL!,
      cookies: { secret: process.env.NEON_AUTH_COOKIE_SECRET! },
    });
  }

  return authInstance;
}
