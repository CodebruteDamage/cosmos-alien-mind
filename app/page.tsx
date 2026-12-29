"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";

type Applicant = {
  id: string; full_name: string; email: string; target_role: string;
  status: string; owner: "AI" | "HUMAN"; next_action: string; deadline: string | null;
};
type StoreItem = {
  id: string; name: string; category: string; unit: string; quantity: number;
  cost_price: string; selling_price: string; reorder_level: number;
};
type Daily = { revenue: string; puhunan: string; tubo: string; transaction_count: number };

export default function Home() {
  const [token, setToken] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [branch, setBranch] = useState<"jobs" | "stores">("jobs");
  const [applicants, setApplicants] = useState<Applicant[]>([]);
  const [items, setItems] = useState<StoreItem[]>([]);
  const [daily, setDaily] = useState<Daily>({ revenue: "0", puhunan: "0", tubo: "0", transaction_count: 0 });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [targetRole, setTargetRole] = useState("");
  const [resumeText, setResumeText] = useState("");
  const [itemName, setItemName] = useState("");
  const [category, setCategory] = useState("SOFTDRINK");
  const [unit, setUnit] = useState("bote");
  const [quantity, setQuantity] = useState("12");
  const [costPrice, setCostPrice] = useState("15");
  const [sellingPrice, setSellingPrice] = useState("20");
  const [reorderLevel, setReorderLevel] = useState("5");

  const request = useCallback(async (url: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    headers.set("x-prima-access", token);
    if (init.body) headers.set("Content-Type", "application/json");
    const response = await fetch(url, { ...init, headers, cache: "no-store" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error ?? "Hindi natuloy. Pakisubukan ulit.");
    return data;
  }, [token]);

  const refresh = useCallback(async () => {
    const [jobData, storeData] = await Promise.all([
      request("/api/prima/jobs"), request("/api/prima/stores"),
    ]);
    setApplicants(jobData.applicants ?? []);
    setItems(storeData.items ?? []);
    setDaily(storeData.today ?? { revenue: "0", puhunan: "0", tubo: "0", transaction_count: 0 });
  }, [request]);

  useEffect(() => {
    if (unlocked) void refresh().catch(e => setNotice(e.message));
  }, [unlocked, refresh]);

  async function unlock(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setNotice("");
    try { await refresh(); setUnlocked(true); setNotice("Connected sa PRIMA."); }
    catch (e) { setNotice(e instanceof Error ? e.message : "Access check failed."); }
    finally { setBusy(false); }
  }

  async function submitApplicant(event: FormEvent) {
    event.preventDefault(); setBusy(true); setNotice("");
    try {
      const data = await request("/api/prima/jobs", { method: "POST", body: JSON.stringify({
        fullName, email, targetRole, resumeText, consentToStore: true,
      }) });
      setNotice(`Resume received. Applicant reference: ${data.applicant.id}`);
      setFullName(""); setEmail(""); setTargetRole(""); setResumeText("");
      await refresh();
    } catch (e) { setNotice(e instanceof Error ? e.message : "Resume intake failed."); }
    finally { setBusy(false); }
  }

  async function createItem(event: FormEvent) {
    event.preventDefault(); setBusy(true); setNotice("");
    try {
      await request("/api/prima/stores", { method: "POST", body: JSON.stringify({
        action: "create_item", item: { name: itemName, category, unit,
          quantity: Number(quantity), costPrice: Number(costPrice),
          sellingPrice: Number(sellingPrice), reorderLevel: Number(reorderLevel) },
      }) });
      setNotice("Na-save ang paninda sa inventory.");
      setItemName(""); await refresh();
    } catch (e) { setNotice(e instanceof Error ? e.message : "Hindi na-save ang item."); }
    finally { setBusy(false); }
  }

  async function recordSale(item: StoreItem) {
    setBusy(true); setNotice("");
    try {
      const data = await request("/api/prima/stores", { method: "POST", body: JSON.stringify({
        action: "record_sale", sale: { itemId: item.id, quantity: 1 },
      }) });
      setNotice(`Sale recorded: ₱${Number(data.sale.revenue).toFixed(2)} kita, ₱${Number(data.sale.profit).toFixed(2)} tubo.`);
      await refresh();
    } catch (e) { setNotice(e instanceof Error ? e.message : "Hindi na-record ang benta."); }
    finally { setBusy(false); }
  }

  if (!unlocked) return (
    <main className="prima-lock">
      <div className="prima-lock-card">
        <div className="prima-mark">P</div>
        <p className="prima-kicker">COSMOS GOVERNED OPERATIONS</p>
        <h1>PRIMA</h1>
        <p className="prima-muted">One system. Two branches.</p>
        <form onSubmit={unlock}>
          <label htmlFor="prima-token">ACCESS TOKEN</label>
          <input id="prima-token" type="password" value={token} onChange={e => setToken(e.target.value)} autoComplete="off" required />
          <button disabled={busy || !token}>{busy ? "Checking…" : "Unlock PRIMA"}</button>
        </form>
        {notice && <p className="prima-notice" role="status">{notice}</p>}
        <small>Session-only token. It is not saved in browser storage.</small>
      </div>
    </main>
  );

  return (
    <main className="prima-app">
      <header className="prima-header">
        <div><span className="prima-kicker">COSMOS · GOVERNED WORKSPACE</span><h1>PRIMA</h1></div>
        <button className="prima-lock-btn" onClick={() => { setUnlocked(false); setToken(""); }}>Lock</button>
      </header>
      <nav className="prima-tabs" aria-label="PRIMA branches">
        <button className={branch === "jobs" ? "active" : ""} onClick={() => setBranch("jobs")}>Job Ops</button>
        <button className={branch === "stores" ? "active" : ""} onClick={() => setBranch("stores")}>Micro Stores</button>
      </nav>

      {notice && <div className="prima-notice" role="status">{notice}</div>}

      {branch === "jobs" ? (
        <section className="prima-section">
          <div className="prima-section-heading"><div><span className="prima-kicker">BRANCH 01</span><h2>PRIMA Job Ops</h2><p>Resume in. Verified opportunity out.</p></div><span className="prima-count">{applicants.length} applicants</span></div>
          <form className="prima-panel" onSubmit={submitApplicant}>
            <h3>Resume intake</h3>
            <p className="prima-muted">I-paste ang resume text. Walang external application na isusumite sa intake stage.</p>
            <label htmlFor="candidate-name">Full name</label><input id="candidate-name" value={fullName} onChange={e => setFullName(e.target.value)} required />
            <label htmlFor="candidate-email">Email</label><input id="candidate-email" type="email" value={email} onChange={e => setEmail(e.target.value)} required />
            <label htmlFor="target-role">Target role</label><input id="target-role" value={targetRole} onChange={e => setTargetRole(e.target.value)} placeholder="e.g. IT Support Specialist" required />
            <label htmlFor="resume-text">Resume text</label><textarea id="resume-text" value={resumeText} onChange={e => setResumeText(e.target.value)} minLength={100} maxLength={50000} rows={7} required />
            <button disabled={busy || resumeText.trim().length < 100}>{busy ? "Processing…" : "Submit resume"}</button>
          </form>
          <div className="prima-panel">
            <h3>Applicant queue</h3>
            {applicants.length === 0 ? <p className="prima-muted">Wala pang applicant records.</p> : applicants.map(a => (
              <article className="prima-record" key={a.id}>
                <div><strong>{a.full_name}</strong><small>{a.target_role} · {a.email}</small></div>
                <span className="prima-status">{a.status}</span>
                <p>Next: {a.next_action}</p><small>Owner: {a.owner} · Deadline: {a.deadline ? new Date(a.deadline).toLocaleString() : "Not assigned"}</small>
              </article>
            ))}
          </div>
        </section>
      ) : (
        <section className="prima-section">
          <div className="prima-section-heading"><div><span className="prima-kicker">BRANCH 02</span><h2>Micro Stores</h2><p>Simple lang. Bilang, benta, kita.</p></div></div>
          <div className="prima-metrics">
            <div><small>Daily kita</small><strong>₱{Number(daily.revenue).toFixed(2)}</strong></div>
            <div><small>Puhunan sold</small><strong>₱{Number(daily.puhunan).toFixed(2)}</strong></div>
            <div><small>Tubo</small><strong>₱{Number(daily.tubo).toFixed(2)}</strong></div>
          </div>
          <div className="prima-vendo">
            <div className="vendo-machine"><div className="vendo-top">ICE DRINKS</div><div className="vendo-window"><span>🥤</span><span>🧊</span><span>🥤</span></div><div className="vendo-slot">PILI · BAYAD · KUHA</div><div className="vendo-base">PRIMA VENDO</div></div>
            <div><span className="prima-kicker">ICE DRINK CATEGORY</span><h3>Virtual 3D Vendo</h3><p>Visual category preview lang. Ang actual stock at sales ay galing sa inventory records.</p></div>
          </div>
          <form className="prima-panel" onSubmit={createItem}>
            <h3>Add paninda</h3>
            <label htmlFor="item-name">Pangalan</label><input id="item-name" value={itemName} onChange={e => setItemName(e.target.value)} placeholder="e.g. Softdrink 290ml" required />
            <div className="prima-form-grid">
              <div><label htmlFor="item-category">Category</label><select id="item-category" value={category} onChange={e => setCategory(e.target.value)}><option value="SOFTDRINK">Softdrinks</option><option value="TUBE_ICE">Tube ice</option><option value="ICE_DRINK">Ice drinks</option><option value="OTHER">Other</option></select></div>
              <div><label htmlFor="item-unit">Unit</label><input id="item-unit" value={unit} onChange={e => setUnit(e.target.value)} required /></div>
              <div><label htmlFor="item-qty">Stock</label><input id="item-qty" type="number" min="0" value={quantity} onChange={e => setQuantity(e.target.value)} required /></div>
              <div><label htmlFor="item-cost">Puhunan / unit ₱</label><input id="item-cost" type="number" min="0" step="0.01" value={costPrice} onChange={e => setCostPrice(e.target.value)} required /></div>
              <div><label htmlFor="item-price">Benta / unit ₱</label><input id="item-price" type="number" min="0" step="0.01" value={sellingPrice} onChange={e => setSellingPrice(e.target.value)} required /></div>
              <div><label htmlFor="item-reorder">Alert at stock</label><input id="item-reorder" type="number" min="0" value={reorderLevel} onChange={e => setReorderLevel(e.target.value)} required /></div>
            </div>
            <button disabled={busy}>{busy ? "Saving…" : "Save paninda"}</button>
          </form>
          <div className="prima-panel">
            <h3>Inventory at benta</h3>
            {items.length === 0 ? <p className="prima-muted">Wala pang paninda. Mag-add muna sa taas.</p> : items.map(item => (
              <article className="prima-record store-record" key={item.id}>
                <div><strong>{item.name}</strong><small>{item.category.replace("_", " ")} · ₱{Number(item.selling_price).toFixed(2)} / {item.unit}</small></div>
                <span className={item.quantity <= item.reorder_level ? "prima-status low" : "prima-status"}>{item.quantity} {item.unit}</span>
                <small>Puhunan ₱{Number(item.cost_price).toFixed(2)} · Tubo/unit ₱{(Number(item.selling_price) - Number(item.cost_price)).toFixed(2)}</small>
                {item.quantity <= item.reorder_level && <p className="prima-alert">⚠ Reorder na — stock is at or below alert level.</p>}
                <button className="prima-sale-btn" disabled={busy || item.quantity < 1} onClick={() => void recordSale(item)}>Record 1 sale</button>
              </article>
            ))}
          </div>
        </section>
      )}
      <footer className="prima-footer">PRIMA · TWO BRANCHES · EVIDENCE FIRST</footer>
    </main>
  );
}
