"use client";

import { useState } from "react";
import Link from "next/link";
import registry from "../../config/cosmos-multiboard.registry.json";
import "./multiboard.css";

type Board = (typeof registry.headquarters)[number];

const boards: Board[] = registry.headquarters;
const statusLegend = [
  { label: "GREEN", detail: "Implemented and evidence-verified", tone: "green" },
  { label: "AMBER", detail: "Specified, pending implementation or verification", tone: "amber" },
  { label: "RED", detail: "Blocked, rejected, or unsafe to proceed", tone: "red" },
];

export default function MultiboardPage() {
  const [activeId, setActiveId] = useState(boards[0]?.slug ?? "");
  const [view, setView] = useState<"overview" | "registry">("overview");
  const active = boards.find((board) => board.slug === activeId) ?? boards[0];

  if (!active) {
    return <main className="mb-shell"><section className="mb-main"><div className="mb-content"><h1>COSMOS MULTIBOARD</h1><p>No headquarters are registered. Check the multiboard registry configuration.</p></div></section></main>;
  }

  return (
    <main className="mb-shell">
      <aside className="mb-sidebar">
        <Link className="mb-brand" href="/" aria-label="Cosmos home">
          <span className="mb-brand-mark">✦</span>
          <span><strong>COSMOS</strong><small>MULTIVERSE COMMAND</small></span>
        </Link>
        <div className="mb-nav-label">HEADQUARTERS / {String(boards.length).padStart(2, "0")}</div>
        <nav className="mb-nav" aria-label="Headquarters">
          {boards.map((board) => (
            <button
              className={`mb-nav-item ${activeId === board.slug ? "is-active" : ""}`}
              key={board.id}
              onClick={() => { setActiveId(board.slug); setView("overview"); }}
              aria-current={activeId === board.slug ? "page" : undefined}
            >
              <span className={`mb-nav-icon tone-${board.accent}`}>{board.icon}</span>
              <span className="mb-nav-copy"><strong>{board.name}</strong><small>{board.role}</small></span>
              <span className="mb-nav-code">{board.code}</span>
            </button>
          ))}
        </nav>
        <div className="mb-sidebar-bottom">
          <div className="mb-connection"><span className="mb-pulse" /> LOCAL UI SHELL</div>
          <p>Independent headquarters.<br />Shared contracts. Governed exchange.</p>
          <Link href="/">← Return to Cosmos home</Link>
        </div>
      </aside>

      <section className="mb-main">
        <header className="mb-topbar">
          <div className="mb-crumb">COSMOS <span>/</span> MULTIBOARD <span>/</span> {active.code}</div>
          <div className="mb-top-actions"><span className="mb-architecture">{registry.architecture.toUpperCase()} ARCHITECTURE</span><span className="mb-version">V{registry.version} · FOUNDATION</span></div>
        </header>

        <div className="mb-content">
          <section className="mb-hero">
            <div className="mb-eyebrow"><span /> MULTIVERSE OPERATIONS NETWORK</div>
            <div className="mb-hero-row">
              <div>
                <p className="mb-kicker">{active.code} / HEADQUARTERS</p>
                <h1>{active.name}<span className={`tone-${active.accent}`}>.</span></h1>
                <p className="mb-description">{active.description}</p>
              </div>
              <div className={`mb-emblem tone-${active.accent}`} aria-hidden="true">{active.icon}</div>
            </div>
            <div className="mb-board-tabs" role="tablist" aria-label="Board views">
              <button role="tab" aria-selected={view === "overview"} className={view === "overview" ? "selected" : ""} onClick={() => setView("overview")}>COMMAND OVERVIEW</button>
              <button role="tab" aria-selected={view === "registry"} className={view === "registry" ? "selected" : ""} onClick={() => setView("registry")}>BOARD REGISTRY</button>
            </div>
          </section>

          {view === "overview" ? (
            <>
              <section className="mb-stats" aria-label="Multiboard status">
                <article><span>REGISTERED HQs</span><strong>{String(boards.length).padStart(2, "0")}</strong><small>Independent workspaces</small></article>
                <article><span>GOVERNANCE TARGET</span><strong>{registry.governance_target}</strong><small>Mandatory control layer</small></article>
                <article><span>GLOBAL STATUS</span><strong className="tone-amber">AMBER</strong><small>Foundation shell / runtime pending</small></article>
              </section>
              <section className="mb-panel-grid">
                <article className="mb-panel mb-modules">
                  <div className="mb-panel-head"><div><span className="mb-section-index">01 / CAPABILITY DECK</span><h2>HQ MODULES</h2></div><span className="mb-panel-mark">▤</span></div>
                  <div className="mb-module-list">
                    {active.modules.map((module, index) => <div className="mb-module" key={module}><span>{String(index + 1).padStart(2, "0")}</span><strong>{module}</strong><span className="mb-module-state">DEFINED</span></div>)}
                  </div>
                </article>
                <article className="mb-panel mb-output">
                  <div className="mb-panel-head"><div><span className="mb-section-index">02 / DELIVERY CONTRACT</span><h2>PRIMARY OUTPUT</h2></div><span className="mb-panel-mark">↗</span></div>
                  <div className="mb-output-symbol">{active.icon}</div>
                  <p>{active.output}</p>
                  <small>Output contract is specified; runtime delivery is not connected.</small>
                </article>
              </section>
              <section className="mb-panel mb-governance">
                <div className="mb-panel-head"><div><span className="mb-section-index">03 / SHARED CONTROL PLANE</span><h2>GOVERNANCE SIGNALS</h2></div><span className="mb-warp">WARP GATE</span></div>
                <div className="mb-status-list">{statusLegend.map((item) => <div className="mb-status" key={item.label}><span className={`mb-status-dot ${item.tone}`} /><strong>{item.label}</strong><small>{item.detail}</small></div>)}</div>
              </section>
            </>
          ) : (
            <section className="mb-panel mb-registry">
              <div className="mb-panel-head"><div><span className="mb-section-index">04 / SYSTEM DIRECTORY</span><h2>HEADQUARTERS REGISTRY</h2></div><span className="mb-panel-mark">⌘</span></div>
              {boards.map((board) => <button className={`mb-registry-row ${activeId === board.slug ? "current" : ""}`} key={board.id} onClick={() => setActiveId(board.slug)}><span className={`mb-registry-icon tone-${board.accent}`}>{board.icon}</span><span className="mb-registry-copy"><strong>{board.name}</strong><small>{board.description}</small></span><span className="mb-registry-code">{board.code}</span></button>)}
            </section>
          )}

          <section className="mb-contract">
            <div><span className="mb-section-index">INTER-HQ CONTRACT</span><strong>Independent ownership · Shared event contracts · Single source of truth</strong></div>
            <p>No direct database sharing by default. Cross-board exchange occurs through versioned, authorized events and references.</p>
          </section>
        </div>
        <footer className="mb-footer"><span>COSMOS MULTIBOARD / FOUNDATION SHELL</span><span>OBSERVE · VERIFY · EVOLVE</span></footer>
      </section>
    </main>
  );
}
