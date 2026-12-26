"use client";

import { useState, type PointerEvent } from "react";
import styles from "./scene.module.css";

const stations = [
  { id: "THINK", label: "Reasoning", position: "think", state: "OFFLINE", detail: "The model-provider route is not connected. This station is a visual representation only.", role: "COGNITION", tone: "offline" },
  { id: "KNOW", label: "Neural Link", position: "know", state: "GUARDED", detail: "Memory contracts exist. Tenant-isolated retrieval and persistence remain blocked pending verified identity and database controls.", role: "MEMORY", tone: "guarded" },
  { id: "ATTENTION", label: "Awareness", position: "attention", state: "INTEGRATED", detail: "Deterministic signal triage is integrated. Trusted live event ingestion is not connected.", role: "AWARENESS", tone: "integrated" },
  { id: "COSMAXX", label: "Decision Support", position: "cosmaxx", state: "PARTIAL", detail: "Recommendation contracts exist. Recommendations do not authorize actions and remain subject to WARP GATE.", role: "INTELLIGENCE", tone: "partial" },
  { id: "JOB OPS", label: "Career Operations", position: "jobops", state: "PREVIEW", detail: "The Job OS workspace is represented in this spatial preview. Live job feeds and operational actions are not connected here.", role: "WORKFLOW", tone: "preview" },
  { id: "ACT", label: "Execution", position: "act", state: "GATED", detail: "Production host execution is disabled. Protected actions require an independent WARP GATE authorization decision.", role: "EXECUTION", tone: "guarded" },
  { id: "GOVERN", label: "WARP GATE", position: "govern", state: "AUTHORITY", detail: "WARP GATE remains the sole authorization authority. This visual interface cannot issue grants or bypass policy.", role: "GOVERNANCE", tone: "authority" },
] as const;

type StationId = (typeof stations)[number]["id"];
type SceneView = "command" | "agents" | "systems";

export default function JarvisScene() {
  const [selected, setSelected] = useState<StationId>("ATTENTION");
  const [view, setView] = useState<SceneView>("command");
  const [camera, setCamera] = useState({ x: 0, y: 0 });
  const active = stations.find((station) => station.id === selected) ?? stations[2];

  function moveCamera(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse") return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - 0.5;
    const y = (event.clientY - bounds.top) / bounds.height - 0.5;
    setCamera({ x: Number((x * 2.6).toFixed(2)), y: Number((y * -1.8).toFixed(2)) });
  }

  function resetCamera() {
    setCamera({ x: 0, y: 0 });
  }

  return (
    <section className={styles.stage} aria-label="COSMOS JARVIS spatial command environment">
      <div className={styles.stageHead}>
        <div className={styles.brandBlock}>
          <span className={styles.brandMark}>✦</span>
          <div>
            <span className={styles.eyebrow}>COSMOS / SPATIAL OPERATING ENVIRONMENT</span>
            <h2>JARVIS <em>Command Deck</em></h2>
          </div>
        </div>
        <div className={styles.headStatus}>
          <span className={styles.statusDot} />
          <span>PREVIEW BUILD</span>
          <i />
          <span>OBSERVE ONLY</span>
        </div>
      </div>

      <div className={styles.toolbar}>
        <div className={styles.viewTabs} role="tablist" aria-label="JARVIS scene views">
          <button type="button" role="tab" aria-selected={view === "command"} className={view === "command" ? styles.active : ""} onClick={() => setView("command")}>COMMAND DECK</button>
          <button type="button" role="tab" aria-selected={view === "agents"} className={view === "agents" ? styles.active : ""} onClick={() => setView("agents")}>AGENT FLOOR</button>
          <button type="button" role="tab" aria-selected={view === "systems"} className={view === "systems" ? styles.active : ""} onClick={() => setView("systems")}>SYSTEM MAP</button>
        </div>
        <button type="button" className={styles.resetView} onClick={resetCamera}>RESET VIEW ↗</button>
      </div>

      <div className={styles.viewport}>
        <div className={styles.hudTop}>
          <span><b>01</b> / SPATIAL ENVIRONMENT</span>
          <span>7 SUBSYSTEM NODES · SELECT TO INSPECT</span>
          <span className={styles.simulationFlag}>SIMULATED VISUALS</span>
        </div>

        <div className={styles.roomFrame}>
          <div
            className={styles.room}
            data-view={view}
            onPointerMove={moveCamera}
            onPointerLeave={resetCamera}
            style={{ transform: `perspective(1200px) rotateX(${camera.y}deg) rotateY(${camera.x}deg)` }}
          >
            <div className={styles.roomAtmosphere} />
            <div className={styles.backWall}>
              <div className={styles.wallPanel} />
              <div className={styles.wallPanel} />
              <div className={styles.wallPanel} />
              <div className={styles.wallLight} />
            </div>
            <div className={styles.sideWall} />
            <div className={styles.floor} />
            <div className={styles.floorGrid} />
            <div className={styles.floorRing} />
            <div className={styles.coreAssembly}>
              <div className={styles.coreAura} />
              <div className={styles.coreHalo} />
              <div className={styles.coreRingOuter} />
              <div className={styles.coreRing} />
              <div className={styles.coreOrb}><span>✦</span></div>
              <div className={styles.coreBase}><i /><i /><i /></div>
              <div className={styles.coreLabel}>COSMOS CORE<small>UNIFIED INTELLIGENCE FABRIC</small></div>
            </div>

            {stations.map((station, index) => (
              <button
                type="button"
                key={station.id}
                className={[
                  styles.station,
                  styles[station.position],
                  selected === station.id ? styles.chosen : "",
                ].join(" ")}
                onClick={() => setSelected(station.id)}
                aria-pressed={selected === station.id}
                aria-label={`Inspect ${station.id}: ${station.state}`}
              >
                <span className={styles.stationLink} />
                <span className={styles.avatar}>
                  <i className={styles.avatarHead} />
                  <i className={styles.avatarBody} />
                  <i className={styles.avatarCore} />
                </span>
                <span className={styles.stationInfo}>
                  <span className={styles.stationIndex}>NODE / 0{index + 1}</span>
                  <b>{station.id}</b>
                  <small>{station.label}</small>
                  <em className={styles[station.tone]}>{station.state}</em>
                </span>
              </button>
            ))}

            <div className={styles.roomFloorLabel}>COSMOS OPERATIONS DECK <span>MANILA / CLOUD PREVIEW</span></div>
            <div className={styles.scanLine} />
          </div>
        </div>

        <div className={styles.hudBottom}>
          <span>CAMERA · POINTER PARALLAX</span>
          <span>INPUT · LOCAL UI</span>
          <span>EXECUTION · DISABLED</span>
        </div>
      </div>

      <div className={styles.inspector}>
        <div className={styles.inspectorMain}>
          <div className={styles.inspectorEyebrow}>SELECTED SUBSYSTEM / {active.id}</div>
          <div className={styles.inspectorTitleRow}>
            <h3>{active.label}</h3>
            <span className={styles.roleTag}>{active.role}</span>
          </div>
          <p>{active.detail}</p>
        </div>
        <div className={styles.inspectorState}>
          <small>VERIFIED IMPLEMENTATION STATE</small>
          <strong className={styles[active.tone]}>{active.state}</strong>
          <span>Last state snapshot · branch preview</span>
        </div>
      </div>

      <div className={styles.nodeRail} aria-label="Subsystem quick select">
        {stations.map((station) => (
          <button key={station.id} type="button" onClick={() => setSelected(station.id)} className={selected === station.id ? styles.railActive : ""}>
            <span className={styles.railDot} />
            {station.id}
          </button>
        ))}
      </div>

      <div className={styles.governanceBar}>
        <span className={styles.governanceIcon}>◇</span>
        <div><b>GOVERNANCE BOUNDARY ACTIVE</b><small>Visual selection is not an authorization grant. WARP GATE remains the sole authority for protected actions.</small></div>
        <span className={styles.governanceSeal}>L4 CONTROL</span>
      </div>
    </section>
  );
}
