"use client";

import Link from "next/link";
import "./office.css";

const stations = [
  { id: "CORE", name: "COSMOS CORE", role: "Mission intake · orchestration", agent: "Core Orchestrator", state: "ACTIVE", detail: "Maintains task context and lifecycle state." },
  { id: "DISCOVERY", name: "DISCOVERY", role: "Research · opportunity scan", agent: "Discovery Agent", state: "READY", detail: "Collects candidate opportunities and source evidence." },
  { id: "ALIGN", name: "SKILL ALIGNMENT", role: "Requirements · evidence mapping", agent: "Alignment Agent", state: "READY", detail: "Maps verified skills to role requirements." },
  { id: "CV", name: "CV WORKSHOP", role: "Master CV · role variants", agent: "CV Agent", state: "READY", detail: "Prepares a role-specific CV from approved source facts." },
  { id: "GATE", name: "WARP GATE", role: "Policy · authorization", agent: "Governance Agent", state: "GATE", detail: "Checks permissions, evidence and human-approval gates." },
  { id: "SUBMIT", name: "SUBMISSION", role: "Application package", agent: "Submission Agent", state: "LOCKED", detail: "External submission remains human-authorized." },
  { id: "TRACK", name: "TRACKING", role: "Status · follow-up evidence", agent: "Tracking Agent", state: "READY", detail: "Records only evidence-backed application status changes." },
  { id: "REPORT", name: "REPORTING", role: "Insights · next action", agent: "Reporting Agent", state: "READY", detail: "Produces an auditable application report." },
];

export default function CosmosOfficePage() {
  return (
    <main className="office-shell">
      <header className="office-topbar">
        <Link href="/" className="office-back">← COSMOS CONTROL CORE</Link>
        <div className="office-title"><span className="office-live-dot" /> COSMOS OFFICE <small>3D WORKFORCE VIEW</small></div>
        <div className="office-mode">VISUAL PREVIEW · READ ONLY</div>
      </header>
      <section className="office-intro">
        <div className="office-kicker">WORKFORCE ORCHESTRATION / JOB OPS</div>
        <h1>One mission.<br /><em>Connected intelligence.</em></h1>
        <p>Observe the COSMOS Job Operations lifecycle as a connected workspace. Stations show their intended responsibility and governance boundary.</p>
      </section>
      <section className="office-stage-wrap" aria-label="Three dimensional COSMOS office preview">
        <div className="office-stage">
          <div className="office-grid" />
          <div className="office-ring ring-a" /><div className="office-ring ring-b" />
          <div className="office-hub"><div className="hub-core">✦</div><strong>COSMOS CORE</strong><small>MISSION CONTEXT</small></div>
          <div className="office-route route-one" /><div className="office-route route-two" /><div className="office-route route-three" />
          {stations.map((station, index) => (
            <article className={`office-station station-${index + 1}`} key={station.id}>
              <div className="station-head"><span className="station-node">{String(index + 1).padStart(2,"0")}</span><span className={`station-state state-${station.state.toLowerCase()}`}>{station.state}</span></div>
              <h2>{station.name}</h2><p>{station.role}</p>
              <div className="station-agent"><span className="agent-orb" /><span><b>{station.agent}</b><small>{station.detail}</small></span></div>
            </article>
          ))}
          <div className="office-floor-label">COSMOS JOB OPS · LIFECYCLE MAP</div>
        </div>
      </section>
      <section className="office-status-grid">
        <div><span className="status-label">RUNTIME CONNECTION</span><strong>NOT CONNECTED</strong><small>No live agent events are being consumed by this page.</small></div>
        <div><span className="status-label">HANDOFF VISUALS</span><strong>PREVIEW ONLY</strong><small>Animated routes are illustrative, not evidence of agent execution.</small></div>
        <div><span className="status-label">GOVERNANCE</span><strong>WARP GATE</strong><small>External actions require verified authorization and human approval.</small></div>
      </section>
      <footer className="office-footer"><span>AXIOM 6 · NEVER DUPLICATE</span><span>EVIDENCE BEFORE ACTION</span><span>COSMOS / OFFICE 3D</span></footer>
    </main>
  );
}
