import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

/**
 * Shared access gate for PRIMA operational APIs.
 * Configure PRIMA_ACCESS_TOKEN as a long random server-only secret.
 * No operational endpoint is enabled when the secret is absent.
 */
export function requirePrimaAccess(request: NextRequest): NextResponse | null {
  const expected = process.env.PRIMA_ACCESS_TOKEN;
  if (!expected || expected.length < 32) {
    return NextResponse.json(
      { error: "PRIMA access is not configured. Set a server-side PRIMA_ACCESS_TOKEN of at least 32 characters." },
      { status: 503 },
    );
  }

  const supplied = request.headers.get("x-prima-access") ?? "";
  const a = Buffer.from(supplied);
  const b = Buffer.from(expected);
  const valid = a.length === b.length && timingSafeEqual(a, b);

  if (!valid) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  return null;
}
