import { NextRequest, NextResponse } from "next/server";
import { isAdaMachineAuthorized } from "@/lib/ada/auth";
import { getAdaTask } from "@/lib/ada/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ taskId: string }> },
) {
  if (!isAdaMachineAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { taskId } = await context.params;
  if (!UUID_PATTERN.test(taskId)) {
    return NextResponse.json({ error: "Invalid task identifier." }, { status: 400 });
  }

  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: "ADA task storage is not configured." }, { status: 503 });
  }

  try {
    const task = await getAdaTask(taskId);
    if (!task) return NextResponse.json({ error: "Task not found." }, { status: 404 });
    return NextResponse.json({ task }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Could not load ADA task. Confirm the ADA migration has been applied." },
      { status: 503 },
    );
  }
}
