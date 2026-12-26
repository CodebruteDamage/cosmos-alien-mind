"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import styles from "./jarvis.module.css";
import JarvisScene from "./scene";

type DatabaseStatus = "checking" | "connected" | "not_configured" | "unavailable";

const systems = [
  { code: "THINK", name: "Reasoning", state: "PENDING", tone: "pending", detail: "A live model-provider route is not connected to this application." },
  { code: "KNOW", name: "Neural Link", state: "PARTIAL", tone: "partial", detail: "Neural Link adapters exist, but no inspected database branch has RLS enabled; tenant-isolated persistence remains blocked." },
  { code: "ATTENTION", name: "Situational awareness", state: "INTEGRATED", tone: "integrated", detail: "Deterministic triage is integrated. Trusted live event ingestion is not connected." },
  { code: "ACT", name: "Execution runtime", state: "PARTIAL", tone: "partial", detail: "A bounded runtime slice exists; production host execution is not active." },
  { code: "GOVERN", name: "WARP GATE", state: "GUARDED", tone: "guarded", detail: "WARP GATE remains the authority. Trusted host integration is still pending." },
  { code: "EVOLVE", name: "Evaluation", state: "PARTIAL", tone: "partial", detail: "CI tests and an attention benchmark run; full L4 qualification is incomplete." },
  { code: "VOICE", name: "Voice and multimodal", state: "PENDING", tone: "pending", detail: "No verified voice or multimodal application integration." },
  { code: "SPATIAL", name: "COSMOS Office", state: "PREVIEW", tone: "preview", detail: "The 3D spatial scene is an interactive visual preview, not a live agent control plane." },
] as const;

export default function JarvisCommandCenter() {
  const [database, setDatabase] = useState<DatabaseStatus>("checking");

  useEffect(() => {
    let active = true;
    fetch("/api/health", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Health check failed");
        return response.json() as Promise<{ database?: string }>;
      })
      .then((data) => {
        if (!active) return;
        setDatabase(
          data.database === "connected" ? "connected" :
          data.database === "not_configured" ? "not_configured" : "unavailable"
        );
      })
      .catch(() => {
        if (active) setDatabase("unavailable");
      });
    return () => { active = false; };
  }, []);

  const databaseLabel = database === "checking" ? "Checking" :
    database === "connected" ? "Connected" :
    database === "not_configured" ? "Not configured" : "Unavailable";

  return (
    <main className={styles.shell}>
      <header className={styles.topbar}>
        <Link href="/" className={styles.brand}>✦ COSMOS</Link>
        <div className={styles.topbarLabel}>JARVIS / COMMAND CENTER</div>
        <div className={styles.modePill}><span /> PREVIEW · OBSERVE ONLY</div>
      </header>

      <section className={styles.hero}>
        <div className={styles.eyebrow}>PERSONAL INTELLIGENCE OPERATING SYSTEM</div>
        <h1>Situational awareness.<br /><em>Governed intelligence.</em></h1>
        <p>
          One COSMOS intelligence fabric. Context, attention, reasoning and execution
          are composed under one governance boundary. This console reports verified
          implementation state rather than simulated activity.
        </p>
      </section>

      <section className={styles.overview} aria-label="System overview">
        <article><small>APPLICATION</small><strong>Preview reachable</strong><span>Current deployment</span></article>
        <article><small>DATABASE</small><strong>{databaseLabel}</strong><span>Health endpoint check</span></article>
        <article><small>LIVE EVENT FEED</small><strong>Disconnected</strong><span>No trusted signal source</span></article>
        <article><small>EXECUTION</small><strong>Gated</strong><span>No production activation</span></article>
      </section>

      <JarvisScene />

      <section className={styles.contentGrid}>
        <div className={styles.mainColumn}>
          <section className={styles.panel}>
            <div className={styles.panelHead}>
              <div><div className={styles.kicker}>01 / INTELLIGENCE FABRIC</div><h2>Subsystem status</h2></div>
              <span className={styles.panelMeta}>IMPLEMENTATION EVIDENCE</span>
            </div>
            <div className={styles.systemGrid}>
              {systems.map((system) => (
                <article className={styles.systemCard} key={system.code}>
                  <div className={styles.systemTop}>
                    <span className={styles.systemCode}>{system.code}</span>
                    <span className={styles.state + " " + styles[system.tone]}>{system.state}</span>
                  </div>
                  <h3>{system.name}</h3>
                  <p>{system.detail}</p>
                </article>
              ))}
            </div>
          </section>

          <section className={styles.panel}>
            <div className={styles.panelHead}>
              <div><div className={styles.kicker}>02 / ATTENTION CONTROL</div><h2>Signal prioritization</h2></div>
              <span className={styles.panelMeta}>DETERMINISTIC · NO LIVE FEED</span>
            </div>
            <div className={styles.attentionRow}>
              <div><strong>FOCUS</strong><span>Prioritize supported signals</span></div>
              <div><strong>MONITOR</strong><span>Retain context for reassessment</span></div>
              <div><strong>SUPPRESS</strong><span>Reduce low-priority duplication</span></div>
              <div><strong>ESCALATE</strong><span>Route high-risk signals for review</span></div>
            </div>
            <Link href="/attention" className={styles.textLink}>Open Attention Console ↗</Link>
          </section>
        </div>

        <aside className={styles.sideColumn}>
          <section className={styles.panel}>
            <div className={styles.kicker}>03 / OPERATING MODE</div>
            <h2>Observe → Analyze → Prepare</h2>
            <p className={styles.sideText}>The current application can display verified system status and deterministic attention logic. It does not yet provide live reasoning or tool execution.</p>
            <div className={styles.boundary}>
              <span className={styles.boundaryDot} />
              <div><strong>WARP GATE remains authoritative</strong><small>Missing grants, identity or trusted host checks must block protected operations.</small></div>
            </div>
          </section>

          <section className={styles.panel}>
            <div className={styles.kicker}>04 / COMMAND INTERFACE</div>
            <h2>Reasoning is not connected</h2>
            <p className={styles.sideText}>The model-provider route is not integrated into this application branch. The command surface remains inactive rather than pretending to generate or execute responses.</p>
            <div className={styles.disabledConsole}>
              <span>COMMAND INPUT</span>
              <div>Awaiting governed reasoning integration…</div>
              <small>Provider · authenticated context · policy boundary required</small>
            </div>
          </section>

          <section className={styles.panel}>
            <div className={styles.kicker}>05 / NEXT INTEGRATION GATES</div>
            <ol className={styles.nextSteps}>
              <li>Connect a trusted, tenant-scoped event source.</li>
              <li>Wire Neural Link through verified identity and access context.</li>
              <li>Integrate server-side reasoning behind approved provider controls.</li>
              <li>Complete WARP GATE host verification before protected execution.</li>
            </ol>
          </section>
        </aside>
      </section>

      <footer className={styles.footer}>
        <span>COSMOS JARVIS · A GOVERNED INTELLIGENCE PROFILE</span>
        <span>NO SIMULATED TELEMETRY · NO SELF-AUTHORIZATION</span>
      </footer>
    </main>
  );
}
