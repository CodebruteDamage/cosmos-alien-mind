import { randomUUID } from "node:crypto";
import { generateAdaPlan } from "./provider";
import type { AdaPlanRequest, AdaPlanResult } from "./types";

export async function proposeAdaPlan(request: AdaPlanRequest): Promise<AdaPlanResult> {
  const result = await generateAdaPlan(request);

  return {
    taskId: randomUUID(),
    status: "proposed",
    objective: request.objective,
    plan: result.text,
    model: result.model,
    executionEnabled: false,
    createdAt: new Date().toISOString(),
  };
}
