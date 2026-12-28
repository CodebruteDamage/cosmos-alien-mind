import { getSql } from "@/lib/db";
import type { AdaPlanResult, AdaTaskStatus } from "./types";

export interface AdaTaskRecord extends AdaPlanResult {
  updatedAt: string;
}

type TaskRow = {
  id: string;
  objective: string;
  status: AdaTaskStatus;
  model: string;
  plan: string;
  created_at: string | Date;
  updated_at: string | Date;
};

function toTask(row: TaskRow): AdaTaskRecord {
  return {
    taskId: row.id,
    status: row.status as "proposed",
    objective: row.objective,
    plan: row.plan,
    model: row.model,
    executionEnabled: false,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

/**
 * Persists a plan and its generation event in one SQL statement.
 * Execution is structurally disabled in the current migration and this store.
 */
export async function createAdaTask(input: {
  taskId: string;
  objective: string;
  model: string;
  plan: string;
  evidenceDescription: string;
}): Promise<AdaTaskRecord> {
  const sql = getSql();
  const rows = await sql`
    WITH inserted AS (
      INSERT INTO ada_task_runs (id, objective, status, model, plan, execution_enabled)
      VALUES (${input.taskId}, ${input.objective}, 'proposed', ${input.model}, ${input.plan}, FALSE)
      RETURNING id, objective, status, model, plan, created_at, updated_at
    ), evidence AS (
      INSERT INTO ada_evidence_records (task_id, evidence_type, description, verified)
      SELECT id, 'observation', ${input.evidenceDescription}, FALSE
      FROM inserted
      RETURNING task_id
    )
    SELECT inserted.*
    FROM inserted
    JOIN evidence ON evidence.task_id = inserted.id
  `;
  if (!rows[0]) throw new Error("ADA task persistence returned no record.");
  return toTask(rows[0] as TaskRow);
}

export async function getAdaTask(taskId: string): Promise<AdaTaskRecord | null> {
  const sql = getSql();
  const rows = await sql`
    SELECT id, objective, status, model, plan, created_at, updated_at
    FROM ada_task_runs
    WHERE id = ${taskId}
    LIMIT 1
  `;
  return rows[0] ? toTask(rows[0] as TaskRow) : null;
}

/** Reports schema presence only; it does not assert migration provenance or data health. */
export async function isAdaLedgerSchemaPresent(): Promise<boolean> {
  const sql = getSql();
  const rows = await sql`
    SELECT
      to_regclass('public.ada_task_runs') IS NOT NULL AS task_table_present,
      to_regclass('public.ada_evidence_records') IS NOT NULL AS evidence_table_present
  `;
  return Boolean(rows[0]?.task_table_present && rows[0]?.evidence_table_present);
}
