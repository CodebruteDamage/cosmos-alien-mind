import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSql } from "@/lib/db";
import { requirePrimaAccess } from "@/lib/prima-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const intakeSchema = z.object({
  fullName: z.string().trim().min(2).max(160),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().max(40).optional(),
  resumeText: z.string().trim().min(100).max(50000),
  targetRole: z.string().trim().min(2).max(160),
  consentToStore: z.literal(true),
});

function extractEvidenceTerms(text: string): string[] {
  const terms = new Set<string>();
  const patterns = [
    /microsoft\s*365/ig, /entra\s*id/ig, /active\s*directory/ig,
    /exchange\s*online/ig, /sharepoint/ig, /teams/ig,
    /powershell/ig, /service\s*desk/ig, /help\s*desk/ig,
    /intune/ig, /azure/ig, /ticketing/ig, /networking/ig,
  ];
  for (const pattern of patterns) {
    for (const match of text.matchAll(pattern)) terms.add(match[0].toLowerCase());
  }
  return [...terms];
}

export async function GET(request: NextRequest) {
  const denied = requirePrimaAccess(request);
  if (denied) return denied;
  if (!process.env.DATABASE_URL) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });

  try {
    const sql = getSql();
    const rows = await sql`
      SELECT a.id, a.full_name, a.email, a.target_role, a.status,
             a.owner, a.next_action, a.deadline, a.created_at, a.updated_at
      FROM prima_applicants a
      ORDER BY a.updated_at DESC
      LIMIT 100
    `;
    return NextResponse.json({ applicants: rows });
  } catch {
    return NextResponse.json({ error: "Could not load applicants. Apply the PRIMA schema migration." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const denied = requirePrimaAccess(request);
  if (denied) return denied;
  if (!process.env.DATABASE_URL) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });

  let body: unknown;
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 }); }

  const parsed = intakeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Provide name, valid email, resume text (100–50,000 characters), target role and explicit storage consent." }, { status: 400 });
  }

  try {
    const sql = getSql();
    const terms = extractEvidenceTerms(parsed.data.resumeText);
    const rows = await sql`
      WITH created AS (
        INSERT INTO prima_applicants
          (full_name, email, phone, resume_text, target_role, evidence_terms, status, owner, next_action)
        VALUES
          (${parsed.data.fullName}, ${parsed.data.email}, ${parsed.data.phone ?? null},
           ${parsed.data.resumeText}, ${parsed.data.targetRole}, ${JSON.stringify(terms)}::jsonb,
           'INTAKE_RECEIVED', 'AI', 'Validate resume evidence and identify verified job matches')
        RETURNING id, full_name, email, target_role, status, owner, next_action, deadline, created_at
      ), audit AS (
        INSERT INTO prima_audit_events (branch, entity_type, entity_id, event_type, evidence)
        SELECT 'PRIMA_JOB_OPS', 'applicant', id, 'RESUME_INTAKE_RECEIVED',
               ${JSON.stringify({ source: "user_submission", evidence_terms: terms, external_submission: false })}::jsonb
        FROM created RETURNING id
      )
      SELECT created.* FROM created
    `;
    const applicant = rows[0];
    return NextResponse.json({ applicant, extractedEvidenceTerms: terms, externalApplicationSubmitted: false }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Applicant intake failed. Confirm the PRIMA schema is applied." }, { status: 503 });
  }
}
