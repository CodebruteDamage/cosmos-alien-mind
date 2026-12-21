"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

type Finding = { label: string; value: string; severity: "high" | "medium" | "info"; reason: string };
function inspect(raw: string): Finding[] {
  const findings: Finding[] = [];
  const trimmed = raw.trim();
  if (!trimmed) return findings;
  let parsed: unknown;
  try { parsed = JSON.parse(trimmed); } catch { parsed = null; }
  if (parsed !== null) {
    const rows = Array.isArray(parsed) ? parsed : [parsed];
    findings.push({ label: "Structured payload", value: rows.length + " record(s)", severity: "info", reason: "Valid JSON parsed successfully." });
    rows.slice(0, 100).forEach((row, i) => {
      if (row && typeof row === "object") {
        const obj = row as Record<string, unknown>;
        const text = JSON.stringify(obj).toLowerCase();
        const keyNames = Object.keys(obj).map(k=>k.toLowerCase());
        if (keyNames.some(k=>["error","failed","failure","exception","critical"].includes(k)) || /\b(error|failed|failure|critical|exception)\b/.test(text)) findings.push({label:"Failure indicator",value:"Record " + (i+1),severity:"high",reason:"A failure-related field or term was found. Confirm against the source system."});
        if (keyNames.some(k=>["warning","warn","degraded","latency"].includes(k)) || /\b(warn|warning|degraded|timeout)\b/.test(text)) findings.push({label:"Warning indicator",value:"Record " + (i+1),severity:"medium",reason:"A warning or degraded-state indicator was found."});
        if (keyNames.some(k=>["timestamp","time","date","created_at"].includes(k))) findings.push({label:"Time field detected",value:"Record " + (i+1),severity:"info",reason:"A timestamp-like field is present; chronology can be reviewed."});
        if (keyNames.some(k=>["rssi","signal","signal_strength","dbm"].includes(k))) findings.push({label:"Signal metric detected",value:"Record " + (i+1),severity:"info",reason:"Wireless signal-related telemetry field detected; no RF measurement is performed by this page."});
        if (keyNames.some(k=>["mac","mac_address","bssid","ssid"].includes(k))) findings.push({label:"Network identifier detected",value:"Record " + (i+1),severity:"info",reason:"Network identifier-like field found. Avoid uploading personal or sensitive identifiers."});
      }
    });
  } else {
    const lines = trimmed.split(/\r?\n/).filter(Boolean);
    findings.push({label:"Text / CSV input",value:lines.length+" line(s)",severity:"info",reason:"Input was inspected as plain text. CSV columns are not inferred unless valid JSON is supplied."});
    const patterns: [RegExp,string,"high"|"medium",string][] = [
      [/\b(error|failed|failure|critical|exception)\b/gi,"Failure keyword","high","Failure-related wording detected; validate the underlying event."],
      [/\b(warn|warning|degraded|timeout)\b/gi,"Warning keyword","medium","Warning-related wording detected; validate the underlying event."],
      [/\b(rssi|dbm|signal strength|bssid|ssid|mac address)\b/gi,"Wireless telemetry keyword","info" as "medium","Wireless terminology detected; this is text recognition, not live RF sensing."]
    ];
    patterns.forEach(([re,label,severity,reason])=>{ const matches=trimmed.match(re); if(matches) findings.push({label,value:matches.length+" match(es)",severity:severity==="info"?"info":severity,reason}); });
  }
  if (!findings.length) findings.push({label:"No known indicators",value:"No pattern matched",severity:"info",reason:"This detector uses a small transparent rule set. No match does not mean the data is safe or healthy."});
  return findings.slice(0,120);
}

export default function CosmaxxPage() {
  const [input,setInput]=useState('[\n  {"timestamp":"2026-12-21T08:00:00Z","device":"AP-01","rssi":-54,"status":"online"},\n  {"timestamp":"2026-12-21T08:01:00Z","device":"AP-01","rssi":-81,"status":"warning"},\n  {"timestamp":"2026-12-21T08:02:00Z","device":"AP-01","status":"connection failed"}\n]');
  const [scanned,setScanned]=useState(false);
  const findings=useMemo(()=>scanned?inspect(input):[],[input,scanned]);
  const high=findings.filter(f=>f.severity==="high").length, medium=findings.filter(f=>f.severity==="medium").length;
  return <main className="mx-shell"><nav className="mx-nav"><Link href="/portfolio">← Franz Abid Portfolio</Link><span>◈ COSMAXX / VISUAL DATA DETECTORS</span><span className="mx-live"><i/> LOCAL ANALYSIS</span></nav><header className="mx-head"><div className="mx-kicker">COSMOS DISCOVERY+ · DETECTION WORKSPACE</div><h1>See the signal.<br/><em>Verify the evidence.</em></h1><p>Inspect pasted JSON, logs or telemetry-like text with transparent, explainable rules. This is a local demo analyzer—not a live network scanner or security monitor.</p></header><section className="mx-grid"><div className="mx-panel mx-input"><div className="mx-panelhead"><span>01 / INPUT SOURCE</span><span className="mx-tag">USER-SUPPLIED DATA</span></div><label htmlFor="mxdata">Paste JSON, logs or text</label><textarea id="mxdata" value={input} onChange={e=>{setInput(e.target.value);setScanned(false)}} spellCheck={false}/><div className="mx-controls"><button onClick={()=>setScanned(true)} disabled={!input.trim()}>Run detector ↗</button><button className="mx-quiet" onClick={()=>{setInput("");setScanned(false)}}>Clear</button><small>{input.length.toLocaleString()} characters · processed in browser</small></div></div><div className="mx-panel mx-results"><div className="mx-panelhead"><span>02 / DETECTOR OUTPUT</span><span className="mx-tag">{scanned?"SCAN COMPLETE":"AWAITING SCAN"}</span></div><div className="mx-stats"><div><strong>{scanned?findings.length:"—"}</strong><small>FINDINGS</small></div><div><strong className="mx-red">{scanned?high:"—"}</strong><small>HIGH SIGNAL</small></div><div><strong className="mx-amber">{scanned?medium:"—"}</strong><small>WARNINGS</small></div></div>{!scanned?<div className="mx-empty"><span>◎</span><strong>Detector standing by</strong><small>Run an analysis to reveal matched indicators and their reasons.</small></div>:<div className="mx-findings">{findings.map((f,i)=><article className="mx-finding" key={i}><i className={"mx-sev "+f.severity}/><div><strong>{f.label}</strong><small>{f.value}</small><p>{f.reason}</p></div><span>{f.severity.toUpperCase()}</span></article>)}</div>}</div></section><section className="mx-bottom"><div><span>03 / DETECTION MODEL</span><h2>Explainable by design.</h2><p>Every finding includes the matched indicator and a plain-language reason. The rule set is intentionally limited; results are leads for human review, not diagnosis or proof of compromise.</p></div><div className="mx-legend"><div><i className="high"/>High signal · failure indicators</div><div><i className="medium"/>Warning · degraded indicators</div><div><i className="info"/>Info · structure and telemetry fields</div></div></section><footer className="mx-footer"><span>COSMAXX VISUAL DETECTORS · DEMONSTRATION MODE</span><span>NO LIVE DEVICE ACCESS · NO DATA UPLOAD</span><Link href="/portfolio">Return to portfolio ↗</Link></footer></main>;
}
