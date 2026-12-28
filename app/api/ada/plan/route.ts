import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isAdaMachineAuthorized } from "@/lib/ada/auth";
import { isAdaLedgerSchemaPresent } from "@/lib/ada/store";
import { proposeAdaPlan } from "@/lib/ada/runtime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const requestSchema = z.object({
  objective: z.string().trim().min(5).max(12000),
  context: z.string().trim().max(12000).optional(),
}).strict();

export async function POST(request: NextRequest) {
  if (!isAdaMachineAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  if (!process.env.OPENAI_API_KEY || !process.env.ADA_MODEL) {
    return NextResponse.json(
      { error: "ADA model provider is not configured." },
      { status: 503 },
    );
  }

  if (!process.env.DATABASE_URL) {
    return NextResponse.json(
      { error: "ADA task storage is not configured." },
      { status: 503 },
    );
  }

  try {
    if (!await isAdaLedgerSchemaPresent()) {
      return NextResponse.json(
        { error: "ADA task ledger migration 002 is not applied." },
        { status: 503 },
      );
    }
  } catch {
    return NextResponse.json(
      { error: "ADA task storage is unavailable." },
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
    const task = await proposeAdaPlan(parsed.data);
    return NextResponse.json({ task }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "ADA could not create a durable task. Confirm provider configuration and apply migration 002." },
      { status: 503 },
    );
  }
}
