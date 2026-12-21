"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import "./office.css";

type Station = {
  id: string; name: string; role: string; agent: string; state: string; detail: string;
  responsibility: string; inputs: string[]; outputs: string[];
};

const stations: Station[] = [
  { id: "CORE", name: "COSMOS CORE", role: "Mission intake · orchestration", agent: "Core Orchestrator", state: "DESIGNED", detail: "Maintains the mission brief, lifecycle state and handoff context.", responsibility: "Owns the canonical mission record and coordinates bounded subsystem work.", inputs: ["Directive task", "Mission constraints", "Prior cycle evidence"], outputs: ["Mission plan", "Lifecycle state", "Handoff envelope"] },
  { id: "DISCOVERY", name: "DISCOVERY", role: "Research · evidence collection", agent: "Discovery Agent", state: "DESIGNED", detail: "Collects candidate information and records source evidence.", responsibility: "Separate observed facts, derived findings and unresolved claims.", inputs: ["Research question", "Approved sources"], outputs: ["Evidence ledger", "Source references", "Confidence notes"] },
  { id: "ALIGN", name: "SKILL ALIGNMENT", role: "Requirements · evidence mapping", agent: "Alignment Agent", state: "DESIGNED", detail: "Maps verified capabilities to explicit requirements.", responsibility: "Identify evidence-backed matches and gaps without inflating claims.", inputs: ["Requirements", "Verified capability evidence"], outputs: ["Alignment matrix", "Gap list"] },
  { id: "CV", name: "CV WORKSHOP", role: "Master CV · role variants", agent: "CV Agent", state: "DESIGNED", detail: "Prepares draft artifacts from approved source facts.", responsibility: "Preserve factual accuracy and require review before use.", inputs: ["Approved career facts", "Target role"], outputs: ["Draft CV", "Change summary"] },
  { id: "GATE", name: "WARP GATE", role: "Policy · authorization", agent: "Governance Agent", state: "POLICY OWNER", detail: "Checks permissions, evidence and human-approval boundaries.", responsibility: "Deny actions when policy, authorization or evidence requirements are missing.", inputs: ["Proposed action", "Capability grant", "Evidence"], outputs: ["Allow / deny decision", "Audit record"] },
  { id: "SUBMIT", name: "SUBMISSION", role: "Application package", agent: "Submission Agent", state: "APPROVAL REQUIRED", detail: "External submission is not enabled in this workspace.", responsibility: "Prepare a review package; never submit externally without explicit authorization.", inputs: ["Reviewed application package", "Human approval"], outputs: ["Submission-ready package"] },
  { id: "TRACK", name: "TRACKING", role: "Status · follow-up evidence", agent: "Tracking Agent", state: "DESIGNED", detail: "Records only evidence-backed status changes.", responsibility: "Maintain provenance for status updates and follow-up dates.", inputs: ["Verified status event"], outputs: ["Timeline event", "Follow-up candidate"] },
  { id: "REPORT", name: "REPORTING", role: "Insights · next action", agent: "Reporting Agent", state: "DESIGNED", detail: "Produces concise, auditable mission reports.", responsibility: "Report outcomes, blockers and confidence without inventing execution.", inputs: ["Mission state", "Evidence ledger", "Audit events"], outputs: ["Cycle report", "Next-step recommendation"] },
];

const gates = [
  { id: "directive", label: "Directive is explicit", detail: "The task and its boundaries are defined." },
  { id: "evidence", label: "Evidence is available", detail: "Claims and proposed actions have traceable support." },
  { id: "capability", label: "Capability is granted", detail: "The required tool or subsystem is authorized." },
  { id: "approval", label: "Human approval recorded", detail: "Required approval exists for consequential actions." },
] as const;

export default function CosmosOfficePage() {
  const [selected, setSelected] = useState("CORE");
  const [mission, setMission] = useState("");
  const [draft, setDraft] = useState("");
  const [gateState, setGateState] = useState<Record<string, boolean>>({});
  const [notice, setNotice] = useState("Workspace initialized in local preview mode.");
  const [missionId, setMissionId] = useState("");

  const active = stations.find((station) => station.id === selected) ?? stations[0];
  const passed = gates.filter((gate) => gateState[gate.id]).length;
  const ready = passed === gates.length;
  const missionState = useMemo(() => missionId ? "DRAFT CREATED" : "NO ACTIVE MISSION", [missionId]);

  function createDraft() {
    const clean = mission.trim();
    if (!clean) {
      setNotice("Enter a directive before creating a mission draft.");
      return;
    }
    const id = `CSM-${new Date().toISOString().replace(/[-:.TZ]/g, "").slice(0, 14)}`;
    setMissionId(id);
    setDraft(clean);
    setNotice(`Mission ${id} created in this browser session only. No agent was invoked.`);
  }

  return (
    <main className="office-shell">
      <header className="office-topbar">
        <Link href="/" className="office-back">← COSMOS CONTROL CORE</Link>
        <div className="office-title"><span className="office-live-dot" /> COSMOS OFFICE <small>COMMAND WORKSPACE</small></div>
        <div className="office-mode">LOCAL PREVIEW · NO EXECUTION</div>
      </header>

      <section className="office-intro">
        <div className="office-kicker">WORKFORCE ORCHESTRATION / GOVERNED WORKSPACE</div>
        <h1>One mission.<br /><em>Explicit control.</em></h1>
        <p>Inspect the subsystem contract, prepare a mission draft and evaluate its governance gates. Runtime execution remains disabled until real services, identity and authorization are connected.</p>
      </section>

      <section className="office-command-strip" aria-label="Workspace status">
        <div><span>WORKSPACE</span><strong>OFFICE / JOB OPS</strong></div>
        <div><span>MISSION</span><strong>{missionState}</strong></div>
        <div><span>GOVERNANCE</span><strong>WARP GATE · POLICY OWNER</strong></div>
        <div><span>RUNTIME</span><strong className="warning-text">NOT CONNECTED</strong></div>
      </section>

      <section className="office-main-grid">
        <div className="office-panel station-directory">
          <div className="panel-heading"><div><span className="office-kicker">01 / SUBSYSTEM REGISTRY</span><h2>Office stations</h2></div><span className="panel-count">08 MODULES</span></div>
          <div className="station-list">
            {stations.map((station, index) => (
              <button key={station.id} className={`station-row ${selected === station.id ? "selected" : ""}`} onClick={() => setSelected(station.id)}>
                <span className="station-index">{String(index + 1).padStart(2, "0")}</span>
                <span className="station-copy"><strong>{station.name}</strong><small>{station.role}</small></span>
                <span className={`registry-state ${station.id === "GATE" ? "gate" : station.id === "SUBMIT" ? "locked" : ""}`}>{station.state}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="office-panel station-detail">
          <div className="panel-heading"><div><span className="office-kicker">02 / MODULE CONTRACT</span><h2>{active.name}</h2></div><span className="detail-id">{active.id}</span></div>
          <p className="detail-lead">{active.detail}</p>
          <div className="detail-agent"><span className="agent-orb" /><div><strong>{active.agent}</strong><small>Defined role · runtime not connected</small></div></div>
          <h3>Responsibility</h3><p className="detail-body">{active.responsibility}</p>
          <div className="io-grid">
            <div><h3>Inputs</h3>{active.inputs.map((item) => <span key={item} className="io-chip">{item}</span>)}</div>
            <div><h3>Outputs</h3>{active.outputs.map((item) => <span key={item} className="io-chip output">{item}</span>)}</div>
          </div>
          {active.id === "GATE" && <div className="gate-note">WARP GATE is the policy authority. Interface state is not an authorization grant.</div>}
          {active.id === "SUBMIT" && <div className="gate-note warning">External submission is disabled. A review package is the maximum supported outcome here.</div>}
        </div>
      </section>

      <section className="office-lower-grid">
        <div className="office-panel mission-panel">
          <div className="panel-heading"><div><span className="office-kicker">03 / MISSION INTAKE</span><h2>Define the directive</h2></div><span className="panel-count">SESSION ONLY</span></div>
          <label className="field-label" htmlFor="mission">MISSION TASK</label>
          <textarea id="mission" value={mission} onChange={(event) => setMission(event.target.value)} maxLength={4000} placeholder="Describe the task, expected outcome, constraints and what must not happen…" />
          <div className="mission-actions"><span>{mission.length} / 4,000</span><button onClick={createDraft} disabled={!mission.trim()}>Create mission draft</button></div>
          {missionId && <div className="mission-result"><strong>{missionId}</strong><span>{draft}</span></div>}
          <p className="workspace-notice" role="status">{notice}</p>
        </div>

        <div className="office-panel governance-panel">
          <div className="panel-heading"><div><span className="office-kicker">04 / WARP GATE</span><h2>Readiness gates</h2></div><span className={`gate-score ${ready ? "pass" : ""}`}>{passed} / 4</span></div>
          <p className="detail-lead">Manual checklist for this preview. Checking a box records a local review mark only; it does not grant permissions or approve external actions.</p>
          <div className="gate-list">
            {gates.map((gate) => <label key={gate.id} className="gate-row"><input type="checkbox" checked={!!gateState[gate.id]} onChange={(event) => setGateState((current) => ({ ...current, [gate.id]: event.target.checked }))} /><span><strong>{gate.label}</strong><small>{gate.detail}</small></span></label>)}
          </div>
          <div className={`gate-outcome ${ready ? "review" : ""}`}>{ready ? "CHECKLIST COMPLETE · HUMAN REVIEW STILL REQUIRED" : "BLOCKED · COMPLETE REQUIRED CHECKS"}</div>
        </div>
      </section>

      <section className="office-status-grid">
        <div><span className="status-label">DATABASE</span><strong>EXISTING NEON API</strong><small>Conversation endpoints exist; no mission persistence has been added.</small></div>
        <div><span className="status-label">AGENT EXECUTION</span><strong>NOT CONNECTED</strong><small>No autonomous agent, tool handoff or external action is claimed.</small></div>
        <div><span className="status-label">SECURITY READINESS</span><strong>NOT PRODUCTION READY</strong><small>Authentication, per-user isolation and audit-backed authorization remain prerequisites.</small></div>
      </section>
      <footer className="office-footer"><span>AXIOM 6 · NEVER DUPLICATE</span><span>EVIDENCE BEFORE ACTION</span><span>COSMOS / OFFICE</span></footer>
    </main>
  );
}
