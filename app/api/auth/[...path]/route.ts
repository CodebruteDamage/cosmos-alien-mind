import { NextRequest, NextResponse } from "next/server";
import { getAuth } from "@/lib/auth/server";

export const runtime = "nodejs";

async function handleAuthRequest(request: NextRequest) {
  try {
    const handlers = getAuth().handler();
    switch (request.method) {
      case "GET":
        return await handlers.GET(request);
      case "POST":
        return await handlers.POST(request);
      case "PUT":
        return await handlers.PUT(request);
      case "PATCH":
        return await handlers.PATCH(request);
      case "DELETE":
        return await handlers.DELETE(request);
      default:
        return NextResponse.json({ error: "Method not allowed." }, { status: 405 });
    }
  } catch {
    return NextResponse.json({ error: "Authentication is not configured." }, { status: 503 });
  }
}

export const GET = handleAuthRequest;
export const POST = handleAuthRequest;
export const PUT = handleAuthRequest;
export const PATCH = handleAuthRequest;
export const DELETE = handleAuthRequest;
