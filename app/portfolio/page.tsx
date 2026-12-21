"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

const projects = [
  { name: "COSMOS AI Flagship", type: "AI Systems", status: "Engineering", detail: "Modular assistant architecture covering reasoning, knowledge, orchestration, governance and controlled execution.", proof: "Architecture and component-level test evidence" },
  { name: "WARP GATE", type: "Governance", status: "Engineering", detail: "Policy and authorization layer for capability grants, permission checks, human approvals and auditability.", proof: "Policy design and validation work" },
  { name: "COSMAXX Visual Detectors", type: "Data Intelligence", status: "Interactive demo", detail: "Visual inspection workspace for structured telemetry, event records and anomaly-like patterns.", proof: "Interactive JSON/CSV/text ingestion demo" },
  { name: "COSMOS WiFi Radar", type: "Networking", status: "Prototype concept", detail: "Evidence-first wireless visibility concept separating observed access-point data from simulated visualization.", proof: "Design specification; live RF sensing not claimed" },
  { name: "COSMOS Job Ops", type: "Automation", status: "Product concept", detail: "Career workflow for capability mapping, opportunity matching and evidence-backed professional development.", proof: "Workflow and evaluation framework" },
  { name: "Local Automation", type: "Automation", status: "Prototype work", detail: "Local workflow orchestration experiments using Node.js, Python and connected tools.", proof: "Repository and test evidence where available" },
];

const skills = ["Microsoft 365", "Entra ID", "Exchange Online", "SharePoint Online", "Microsoft Teams", "Windows support", "IT troubleshooting", "PowerShell", "Python", "JavaScript / Node.js", "AI tool orchestration", "Workflow automation"];

export default function PortfolioPage() {
  const [filter, setFilter] = useState("All");
  const [expanded, setExpanded] = useState("");
  const visible = useMemo(() => projects.filter(p => filter === "All" || p.type === filter), [filter]);
  return <main className="pf-shell">
    <nav className="pf-nav"><Link href="/">✦ COSMOS</Link><div><a href="#work">Projects</a><a href="#capabilities">Capabilities</a><Link href="/cosmaxx">COSMAXX Detectors ↗</Link></div></nav>
    <section className="pf-hero"><div className="pf-kicker">PROFESSIONAL PORTFOLIO · DISCOVERY+ JOB OPS</div><h1>Franz <em>Abid.</em></h1><h2>IT Systems · Microsoft 365 · AI-assisted Automation</h2><p>IT support and systems operations professional building toward intelligent automation and governed AI systems. This portfolio separates professional experience, demonstrated technical work and projects still under development.</p><div className="pf-actions"><a className="pf-primary" href="#work">Explore engineering work</a><Link className="pf-secondary" href="/cosmaxx">Open visual detectors ↗</Link></div><div className="pf-meta"><span>METRO MANILA, PHILIPPINES</span><span>CAREER TRACK · IT SYSTEMS / AI AUTOMATION</span><span>PORTFOLIO STATUS · ACTIVE DEVELOPMENT</span></div></section>
    <section className="pf-section" id="capabilities"><div className="pf-heading"><span>01 / CAPABILITIES</span><h2>Operational foundation.<br/><em>Engineering direction.</em></h2></div><div className="pf-skillgrid">{skills.map(s=><div key={s}><i>◈</i>{s}</div>)}</div><p className="pf-note">Skills are listed as areas of experience or active development, not as independent certifications. Depth should be validated against the relevant project, work history or assessment.</p></section>
    <section className="pf-section" id="work"><div className="pf-heading"><span>02 / SELECTED WORK</span><h2>Builds, systems and experiments.</h2></div><div className="pf-filters">{["All", ...Array.from(new Set(projects.map(p=>p.type)))].map(f=><button className={filter===f?"active":""} onClick={()=>setFilter(f)} key={f}>{f}</button>)}</div><div className="pf-projectgrid">{visible.map((p,i)=><article className="pf-project" key={p.name}><div className="pf-projecttop"><span>0{i+1}</span><span>{p.status}</span></div><small>{p.type}</small><h3>{p.name}</h3><p>{p.detail}</p><button onClick={()=>setExpanded(expanded===p.name?"":p.name)}>{expanded===p.name?"Close evidence":"View evidence basis"} <b>↗</b></button>{expanded===p.name&&<div className="pf-evidence"><strong>Evidence basis</strong><p>{p.proof}</p></div>}</article>)}</div></section>
    <section className="pf-section pf-builder"><div><span>03 / BUILDER ASSESSMENT</span><h2>COSMOS Builder Track</h2><p>Proposed internal assessment framework: architecture, engineering, integration, automation, governance, testing and deployment.</p></div><div className="pf-status"><strong>ASSESSMENT STATUS</strong><b>Pending validation</b><small>No certification awarded yet. Evidence review and repeatable verification are required.</small></div></section>
    <footer className="pf-footer"><span>FRANZ ABID · PROFESSIONAL PORTFOLIO</span><span>OBSERVE · BUILD · VERIFY · IMPROVE</span><a href="https://github.com/CodebruteDamage/cosmos-alien-mind" target="_blank" rel="noreferrer">GitHub ↗</a></footer>
  </main>;
}
