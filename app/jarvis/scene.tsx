"use client";

import { useState } from "react";
import styles from "./scene.module.css";

const stations = [
  { id: "THINK", label: "Reasoning", position: "think", state: "NOT CONNECTED", detail: "Model-provider route is not connected. This station is visual only." },
  { id: "KNOW", label: "Neural Link", position: "know", state: "PARTIAL", detail: "Memory contracts exist. Tenant-isolated runtime retrieval remains blocked." },
  { id: "ATTENTION", label: "Awareness", position: "attention", state: "INTEGRATED", detail: "Deterministic signal triage is integrated; trusted live events are disconnected." },
  { id: "ACT", label: "Execution", position: "act", state: "GATED", detail: "No production host execution is active. WARP GATE remains mandatory." },
  { id: "GOVERN", label: "WARP GATE", position: "govern", state: "GUARDED", detail: "Authorization authority is not connected to this visual scene." },
] as const;

export default function JarvisScene() {
  const [selected, setSelected] = useState<(typeof stations)[number]["id"]>("ATTENTION");
  const [view, setView] = useState<"command" | "systems">("command");
  const active = stations.find((station) => station.id === selected) ?? stations[2];

  return (
    <section className={styles.stage} aria-label="COSMOS JARVIS 3D environment">
      <div className={styles.stageHead}>
        <div>
          <span className={styles.eyebrow}>COSMOS SPATIAL INTERFACE / 01</span>
          <h2>JARVIS <em>Environment</em></h2>
        </div>
        <div className={styles.controls}>
          <button type="button" className={view === "command" ? styles.active : ""} onClick={() => setView("command")}>COMMAND</button>
          <button type="button" className={view === "systems" ? styles.active : ""} onClick={() => setView("systems")}>SYSTEMS</button>
        </div>
      </div>

      <div className={styles.viewport}>
        <div className={styles.hudTop}><span>SPATIAL PREVIEW</span><span>SIMULATED SCENE · NOT LIVE AGENT ACTIVITY</span></div>
        <div className={styles.room}>
          <div className={styles.backWall} />
          <div className={styles.sideWall} />
          <div className={styles.floor} />
          <div className={styles.floorGrid} />
          <div className={styles.coreAssembly}>
            <div className={styles.coreHalo} />
            <div className={styles.coreRing} />
            <div className={styles.coreOrb}><span>✦</span></div>
            <div className={styles.coreBase} />
            <div className={styles.coreLabel}>COSMOS CORE <small>JARVIS INTERFACE</small></div>
          </div>
          {stations.map((station) => (
            <button
              type="button"
              key={station.id}
              className={styles[station.position] + " " + styles.station + (selected === station.id ? " " + styles.chosen : "")}
              onClick={() => setSelected(station.id)}
              aria-pressed={selected === station.id}
            >
              <span className={styles.stationBeam} />
              <span className={styles.stationNode}><i /></span>
              <span className={styles.stationText}><b>{station.id}</b><small>{station.label}</small></span>
            </button>
          ))}
          <div className={styles.floorCaption}>COSMOS OPERATIONS DECK <span>01 — SPATIAL COMMAND</span></div>
          <div className={styles.scanLine} />
        </div>
        <div className={styles.hudBottom}><span>VIEW: {view.toUpperCase()}</span><span>INPUT: LOCAL UI ONLY</span><span>EXECUTION: DISABLED</span></div>
      </div>

      <div className={styles.detailRow}>
        <div className={styles.selectedInfo}>
          <span className={styles.eyebrow}>SELECTED NODE / {active.id}</span>
          <h3>{active.label}</h3>
          <p>{active.detail}</p>
        </div>
        <div className={styles.nodeState}><small>IMPLEMENTATION STATE</small><strong>{active.state}</strong></div>
      </div>
      <div className={styles.stationLegend}>
        {stations.map((station) => <button key={station.id} type="button" onClick={() => setSelected(station.id)} className={selected === station.id ? styles.legendActive : ""}>{station.id}</button>)}
      </div>
    </section>
  );
}
