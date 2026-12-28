import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { proposeAdaPlan } from "@/lib/ada/runtime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const requestSchema = z.object({
  objective: z.string().trim().min(5).max(12000),
  context: z.string().trim().max(12000).optional(),
}).strict();

function authorized(request: NextRequest): boolean {
  const expected = process.env.ADA_API_TOKEN;
  const supplied = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");

  if (!expected || !supplied) return false;

  const expectedBuffer = Buffer.from(expected);
  const suppliedBuffer = Buffer.from(supplied);
  return expectedBuffer.length === suppliedBuffer.length &&
    timingSafeEqual(expectedBuffer, suppliedBuffer);
}

export async function POST(request: NextRequest) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  if (!process.env.OPENAI_API_KEY || !process.env.ADA_MODEL) {
    return NextResponse.json(
      { error: "ADA model provider is not configured." },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Provide an objective (5–12,000 characters) and optional context (up to 12,000 characters)." },
      { status: 400 },
    );
  }

  try {
    const result = await proposeAdaPlan(parsed.data);
    return NextResponse.json(result, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "ADA could not produce a plan. Check server provider configuration and logs." },
      { status: 502 },
    );
  }
}
