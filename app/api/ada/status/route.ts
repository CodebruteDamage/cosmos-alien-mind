import { NextResponse } from "next/server";
import { isAdaLedgerSchemaPresent } from "@/lib/ada/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const providerConfigured = Boolean(process.env.OPENAI_API_KEY && process.env.ADA_MODEL);
  const accessConfigured = Boolean(process.env.ADA_API_TOKEN);
  const databaseConfigured = Boolean(process.env.DATABASE_URL);

  let ledgerSchemaPresent = false;
  if (databaseConfigured) {
    try {
      ledgerSchemaPresent = await isAdaLedgerSchemaPresent();
    } catch {
      ledgerSchemaPresent = false;
    }
  }

  const planGenerationReady = providerConfigured && accessConfigured &&
    databaseConfigured && ledgerSchemaPresent;

  return NextResponse.json({
    service: "cosmos-ada",
    state: planGenerationReady ? "configured" : "setup_required",
    capabilities: {
      planGeneration: planGenerationReady,
      persistentTaskLedger: ledgerSchemaPresent,
      taskRetrieval: ledgerSchemaPresent && accessConfigured,
      autonomousToolExecution: false,
      multiAgentExecution: false,
      warpGateIntegration: false,
    },
    dependencies: {
      modelProvider: providerConfigured ? "configured" : "missing_configuration",
      apiAccessToken: accessConfigured ? "configured" : "missing_configuration",
      database: databaseConfigured ? "configured" : "missing_configuration",
      adaLedgerSchema: ledgerSchemaPresent ? "present" : "missing_or_unavailable",
      warpGate: "integration_required",
    },
    safety: {
      planOnly: true,
      executionEnabled: false,
      note: "ADA persists proposed plans and unverified generation observations. It does not execute tools or issue Green Cards.",
    },
  });
}
