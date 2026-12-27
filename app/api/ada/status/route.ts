import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const providerConfigured = Boolean(process.env.OPENAI_API_KEY && process.env.ADA_MODEL);
  const accessConfigured = Boolean(process.env.ADA_API_TOKEN);
  const databaseConfigured = Boolean(process.env.DATABASE_URL);

  return NextResponse.json({
    service: "cosmos-ada",
    state: providerConfigured && accessConfigured ? "configured" : "setup_required",
    capabilities: {
      planGeneration: providerConfigured && accessConfigured,
      autonomousToolExecution: false,
      persistentTaskLedger: false,
      multiAgentExecution: false,
      warpGateIntegration: false,
    },
    dependencies: {
      modelProvider: providerConfigured ? "configured" : "missing_configuration",
      apiAccessToken: accessConfigured ? "configured" : "missing_configuration",
      database: databaseConfigured ? "configured" : "missing_configuration",
      warpGate: "integration_required",
    },
    safety: {
      planOnly: true,
      executionEnabled: false,
      note: "This foundation proposes plans only. It does not execute tools or issue Green Cards.",
    },
  });
}
