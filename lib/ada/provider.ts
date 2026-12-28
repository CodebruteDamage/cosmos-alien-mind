export interface AdaModelResult {
  text: string;
  responseId: string | null;
  model: string;
}

interface ResponsesApiPayload {
  id?: string;
  output_text?: string;
  output?: Array<{
    type?: string;
    content?: Array<{ type?: string; text?: string }>;
  }>;
}

const ADA_INSTRUCTIONS = [
  "You are ADA, the discovery and engineering intelligence layer of COSMOS.",
  "Be evidence-first. Separate verified facts, assumptions, inferences, and unknowns.",
  "Do not claim to have executed tools, changed files, run tests, or verified systems.",
  "Return a practical plan with objective, assumptions, ordered steps, risks,",
  "acceptance criteria, and evidence required for completion.",
  "Never treat a proposed plan as authorization to execute it.",
  "Do not claim to be the proprietary OpenAI GPT-Ada model.",
].join(" ");

function extractText(payload: ResponsesApiPayload): string {
  if (typeof payload.output_text === "string" && payload.output_text.trim()) {
    return payload.output_text.trim();
  }

  const chunks = (payload.output ?? []).flatMap((item) =>
    (item.content ?? [])
      .filter((part) => part.type === "output_text" && typeof part.text === "string")
      .map((part) => part.text as string),
  );

  return chunks.join("\n").trim();
}

/**
 * Server-only OpenAI Responses API adapter.
 * Secrets are read only from server environment variables.
 */
export async function generateAdaPlan(input: {
  objective: string;
  context?: string;
}): Promise<AdaModelResult> {
  const apiKey = process.env.OPENAI_API_KEY;
  const model = process.env.ADA_MODEL;

  if (!apiKey || !model) {
    throw new Error("ADA provider is not configured. Set OPENAI_API_KEY and ADA_MODEL.");
  }

  const prompt = [
    "OBJECTIVE:",
    input.objective,
    input.context ? "\nUSER CONTEXT:\n" + input.context : "",
    "\nProduce a bounded plan only. Do not execute actions.",
  ].join("\n");

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      instructions: ADA_INSTRUCTIONS,
      input: prompt,
      max_output_tokens: 2200,
      store: false,
    }),
    signal: AbortSignal.timeout(60000),
  });

  if (!response.ok) {
    // Do not return upstream response bodies, which may contain provider details.
    throw new Error(`ADA provider request failed with status ${response.status}.`);
  }

  const payload = (await response.json()) as ResponsesApiPayload;
  const text = extractText(payload);

  if (!text) {
    throw new Error("ADA provider returned no text output.");
  }

  return {
    text,
    responseId: typeof payload.id === "string" ? payload.id : null,
    model,
  };
}
