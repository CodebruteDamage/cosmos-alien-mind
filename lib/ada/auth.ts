import { timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

/** Shared machine-to-machine authentication. This is not end-user identity. */
export function isAdaMachineAuthorized(request: NextRequest): boolean {
  const expected = process.env.ADA_API_TOKEN;
  const authorization = request.headers.get("authorization");
  const supplied = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];

  if (!expected || !supplied) return false;

  const expectedBytes = Buffer.from(expected);
  const suppliedBytes = Buffer.from(supplied);
  return expectedBytes.length === suppliedBytes.length &&
    timingSafeEqual(expectedBytes, suppliedBytes);
}
