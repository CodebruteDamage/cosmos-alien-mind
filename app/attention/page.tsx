import Link from "next/link";
import {
  ATTENTION_ENGINE_VERSION,
  ATTENTION_ROUTES,
  ATTENTION_THRESHOLDS,
  ATTENTION_WEIGHTS,
} from "@/lib/cosmos/attention-engine";
import styles from "./attention.module.css";

const routeDetails = {
  FOCUS: { title: "Focus", description: "Prioritized signal selected for active attention.", rule: "Score ≥" + ATTENTION_THRESHOLDS.focus + "; source must not be degraded or unavailable." },
  MONITOR: { title: "Monitor", description: "Retain context and reassess when new evidence arrives.", rule: "Default route, including unavailable or degraded sources." },
  SUPPRESS: { title: "Suppress", description: "Low-priority or duplicate signal; preserve its reason and reference.", rule: "Score <" + ATTENTION_THRESHOLDS.suppress + " with urgency <" + ATTENTION_THRESHOLDS.suppressUrgencyMax + ", impact <" + ATTENTION_THRESHOLDS.suppressImpactMax + " and low risk; duplicates are separately marked." },
  ESCALATE: { title: "Escalate", description: "High-risk signal requiring governance review.", rule: "Critical risk, or high risk with urgency ≥" + ATTENTION_THRESHOLDS.escalateUrgencyMin + "." },
} as const;

const integrationStatus = [
  { name: "Attention engine", state: "Implemented candidate; CI validated", tone: "partial" },
  { name: "COSMOS Core runtime", state: "Host integration pending", tone: "pending" },
  { name: "COSMAXX", state: "Recommendation bridge validated; live runtime wiring pending", tone: "partial" },
  { name: "WARP GATE", state: "Authority retained; host authorization integration pending", tone: "guarded" },
  { name: "PURIFY / Evidence", state: "Evidence contracts validated; live evidence feed pending", tone: "partial" },
  { name: "Live telemetry", state: "Not connected", tone: "offline" },
  { name: "Benchmark", state: "CI microbenchmark passed; production baseline pending", tone: "partial" },
] as const;

export default function AttentionPage() {
  return (
    <main className={styles.shell}>
      <header className={styles.header}>
        <Link className={styles.brand} href="/">✦ COSMOS <span>/ CONTROL CORE</span></Link>
        <div className={styles.version}>ATTENTION ENGINE v{ATTENTION_ENGINE_VERSION}</div>
      </header>
      <section className={styles.hero}>
        <div className={styles.eyebrow}>CORE CAPABILITY · DETERMINISTIC ROUTING</div>
        <h1>Attention <em>Control</em></h1>
        <p>Context-aware relevance, urgency, impact, risk and confidence scoring. The engine recommends where attention should go; it does not authorize or execute work.</p>
        <div className={styles.liveState}><span /> LIVE SIGNAL FEED NOT CONNECTED</div>
      </section>
      <section className={styles.metrics} aria-label="Runtime metrics">
        <article><small>ACTIVE SIGNALS</small><strong>—</strong><span>No live feed connected</span></article>
        <article><small>FOCUS QUEUE</small><strong>—</strong><span>Awaiting runtime events</span></article>
        <article><small>ESCALATIONS</small><strong>—</strong><span>No live evaluation data</span></article>
        <article><small>ENGINE LATENCY</small><strong>—</strong><span>Not measured</span></article>
      </section>
      <section className={styles.section}>
        <div className={styles.sectionHead}>
          <div><div className={styles.kicker}>01 / DECISION MODEL</div><h2>Attention scoring</h2></div>
          <span className={styles.modelTag}>WEIGHTED · 0–100</span>
        </div>
        <div className={styles.scoring}>
          {Object.entries(ATTENTION_WEIGHTS).map(([key, value]) => (
            <div className={styles.scoreRow} key={key}>
              <div><span>{key}</span><strong>{Math.round(value * 100)}%</strong></div>
              <div className={styles.track}><i style={{ width: String(value * 100) + "%" }} /></div>
            </div>
          ))}
        </div>
        <p className={styles.note}>Weights are the configured deterministic heuristic. Scores are not probabilities of truth or measures of intelligence.</p>
      </section>
      <section className={styles.section}>
        <div className={styles.sectionHead}>
          <div><div className={styles.kicker}>02 / ROUTING FABRIC</div><h2>Four attention routes</h2></div>
          <span className={styles.modelTag}>ROUTE POLICY</span>
        </div>
        <div className={styles.routes}>
          {ATTENTION_ROUTES.map((route) => (
            <article className={styles.routeCard} key={route}>
              <div className={styles.routeName + " " + styles[route.toLowerCase()]}>{routeDetails[route].title}</div>
              <p>{routeDetails[route].description}</p>
              <small>{routeDetails[route].rule}</small>
            </article>
          ))}
        </div>
      </section>
      <section className={styles.section}>
        <div className={styles.sectionHead}>
          <div><div className={styles.kicker}>03 / INTEGRATION HEALTH</div><h2>System connection status</h2></div>
          <span className={styles.modelTag}>NO PLACEHOLDER HEALTH CLAIMS</span>
        </div>
        <div className={styles.statusList}>
          {integrationStatus.map((item) => (
            <div className={styles.statusRow} key={item.name}>
              <span className={styles.indicator + " " + styles[item.tone]} />
              <strong>{item.name}</strong>
              <span>{item.state}</span>
            </div>
          ))}
        </div>
      </section>
      <section className={styles.governance}>
        <div className={styles.kicker}>04 / GOVERNANCE INVARIANT</div>
        <h2>Attention is not authority.</h2>
        <p>FOCUS and ESCALATE are recommendations only. Every protected action still requires an independent WARP GATE authorization check. Consequential actions retain human approval. This engine never issues execution grants.</p>
        <div className={styles.gateLine}><span>ATTENTION</span><b>→</b><span>COSMAXX</span><b>→</b><span>WARP GATE</span><b>→</b><span>AUTHORIZED HOST</span></div>
      </section>
      <footer className={styles.footer}>
        <span>COSMOS · ATTENTION ENGINE</span>
        <span>ENGINE STATUS: IMPLEMENTATION CANDIDATE</span>
      </footer>
    </main>
  );
}
