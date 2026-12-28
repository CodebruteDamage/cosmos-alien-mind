import { randomUUID } from "node:crypto";
import { generateAdaPlan } from "./provider";
import { createAdaTask } from "./store";
import type { AdaPlanRequest } from "./types";

export async function proposeAdaPlan(request: AdaPlanRequest) {
  const result = await generateAdaPlan(request);
  const taskId = randomUUID();

  return createAdaTask({
    taskId,
    objective: request.objective,
    model: result.model,
    plan: result.text,
    evidenceDescription: [
      "Plan-generation observation.",
      `Model: ${result.model}.`,
      result.responseId ? `Provider response: ${result.responseId}.` : "Provider response identifier unavailable.",
      "The generated plan is unverified and has not been executed.",
    ].join(" "),
  });
}
