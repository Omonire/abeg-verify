import { useRef, useState } from "react";

const VISION_PROMPT = `You read medicine pack labels for a Nigerian drug verification app.
Extract product_name, nafdac_number, manufacturer, strength, pack_size, and expiry_date.
Copy text exactly. Do not guess. Use null for unclear fields.
Return only one JSON object with those exact keys and no markdown.`;

function parseVisionResponse(response) {
  const content = response?.message?.content ?? response?.content ?? response;
  const text = typeof content === "string"
    ? content
    : Array.isArray(content)
      ? content.map((part) => part?.text || "").join("")
      : "";
  const cleaned = text.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) return JSON.parse(cleaned.slice(start, end + 1));
    throw new Error("Puter could not read the medicine label. Try a clearer photo.");
  }
}

const VERDICT = {
  registered: {
    label: "Registered",
    tone: "ok",
    note: "The details match a NAFDAC record and the pack is not expired.",
  },
  not_found: {
    label: "Not found",
    tone: "warn",
    note: "No record matched. Ask the seller where the pack came from.",
  },
  suspicious: {
    label: "Suspicious",
    tone: "bad",
    note: "A record exists, but something did not match. Do not take it yet.",
  },
};

async function shrinkImage(file) {
  const bitmap = await createImageBitmap(file);
  const max = 1280;
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  if (bitmap.close) bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.82);
}

export default function App() {
  const inputRef = useRef(null);
  const [mode, setMode] = useState("photo");
  const [preview, setPreview] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [manual, setManual] = useState("");
  const [status, setStatus] = useState("idle");
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  async function onPick(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    setError(null);
    setResult(null);
    setStatus("idle");
    setSelectedFile(file);

    try {
      const image = await shrinkImage(file);
      setPreview(image);
    } catch {
      setError("Could not open that image. Try a JPEG or PNG photo.");
    }
  }

  async function runCheck(body) {
    setStatus("loading");
    setError(null);

    try {
      const response = await fetch("/api/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || "The check failed. Try again.");
      }

      setResult(payload);
      setStatus("done");
    } catch (problem) {
      setError(problem.message);
      setStatus("idle");
    }
  }

  async function onCheckPhoto() {
    if (!preview || !selectedFile) return;
    setStatus("loading");
    setError(null);

    try {
      const configResponse = await fetch("/api/vision/provider");
      if (!configResponse.ok) throw new Error("Could not check AI provider configuration.");
      const config = await configResponse.json();

      if (config.provider === "grok") {
        await runCheck({ image: preview });
        return;
      }

      if (!window.puter?.ai?.chat) {
        throw new Error("Puter.js could not load. Refresh the page and try again.");
      }

      const response = await window.puter.ai.chat(
        VISION_PROMPT,
        selectedFile,
        { model: "gpt-4o-mini" },
      );
      const label = parseVisionResponse(response);
      const verifyResponse = await fetch("/api/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ label }),
      });
      const payload = await verifyResponse.json();
      if (!verifyResponse.ok) throw new Error(payload.error || "The check failed.");
      setResult({ ...payload, used_vision: true, vision_provider: "puter" });
      setStatus("done");
    } catch (problem) {
      setError(problem.message || "Photo reading failed. Try again or use Type it.");
      setStatus("idle");
    }
  }

  function onCheckManual(event) {
    event.preventDefault();
    const text = manual.trim();

    if (!text) {
      setError("Type a NAFDAC number or a product name.");
      return;
    }

    setResult(null);
    runCheck({ query: text });
  }

  function switchMode(next) {
    setMode(next);
    setError(null);
  }

  function reset() {
    setPreview(null);
    setSelectedFile(null);
    setManual("");
    setResult(null);
    setError(null);
    setStatus("idle");
    if (inputRef.current) inputRef.current.value = "";
  }

  const meta = result ? VERDICT[result.verdict] || VERDICT.suspicious : null;
  const busy = status === "loading";

  return (
    <div className="site-shell">
  <header className="topbar">
    <a className="brand" href="#"><span className="brand-mark">AV</span><span className="brand-name">abeg<span>verify</span></span></a>
    <nav className="nav-links"><a href="#how-it-works">How it works</a><a href="#why-abeg">Why Abeg Verify</a><a href="#checker">Medicine check</a></nav>
    <a className="nav-cta" href="#checker">Start a check ↗</a>
  </header>
  <main>
    <section className="hero">
      <div className="hero-copy">
        <div className="eyebrow"><i /> MADE FOR MORE INFORMED MEDICINE CHECKS</div>
        <h1>Before you take it,<br/><span>check it.</span></h1>
        <p className="hero-description">A clearer way to cross-check medicine details against Nigeria’s NAFDAC Greenbook. Scan a pack or search by name — then see what the registry says.</p>
        <div className="hero-actions"><a className="button-primary" href="#checker">Check a medicine ↗</a><a className="button-secondary" href="#how-it-works">See how it works ↓</a></div>
        <div className="hero-footnote">✳ Registry information, made easier to understand.</div>
      </div>
      <div className="hero-visual">
        <div className="scan-card">
          <div className="scan-topline"><span>ABEG VERIFY / SCAN</span><span>● LIVE PREVIEW</span></div>
          <div className="scan-product"><div className="pack-illustration"><div className="pack-band"/><b>✳</b><div className="pack-lines"><i/><i/><i/></div><small>MEDICINE PACK</small></div><div className="scan-beam"/></div>
          <div className="scan-result"><span className="result-icon">✓</span><span><small>REGISTRY LOOKUP</small><strong>Details ready to review</strong></span><b>↗</b></div>
          <div className="scan-meta"><span>NAFDAC GREENBOOK</span><span>REFERENCE CHECK</span></div>
        </div>
        <div className="float-chip chip-top">● AI-assisted label reading</div><div className="float-chip chip-bottom">↗ Search by product name too</div>
      </div>
      <div className="hero-bottom"><span>01 / A MORE INFORMED FIRST STEP</span><span>SCROLL TO EXPLORE ↓</span></div>
    </section>
    <section className="trust-strip"><span>BUILT AROUND PUBLIC REGISTRY INFORMATION</span><strong>◉ NAFDAC GREENBOOK</strong><span>Independent lookup · Clear explanations · No guesswork</span></section>
    <section className="section-block" id="why-abeg">
      <div className="section-kicker">01 — WHY ABEG VERIFY</div>
      <div className="section-heading-row"><h2>Clarity should be<br/>part of every check.</h2><p>Medicine packaging can be confusing. Abeg Verify helps you read the details and compare them with the public registry — without pretending a database can prove what is inside a pack.</p></div>
      <div className="feature-grid">
        <article className="feature-card"><span>01</span><div className="feature-icon">⌕</div><h3>Read the label</h3><p>Use a photo to extract visible product details, or enter a name or NAFDAC number yourself.</p><small>PHOTO OR MANUAL ENTRY ↗</small></article>
        <article className="feature-card"><span>02</span><div className="feature-icon">◎</div><h3>Check the registry</h3><p>Compare the details you provide with matching information in the NAFDAC Greenbook.</p><small>PUBLIC REGISTRY LOOKUP ↗</small></article>
        <article className="feature-card"><span>03</span><div className="feature-icon">⌁</div><h3>Understand the result</h3><p>See what matched, what did not, and which details may need another look.</p><small>CLEARER CONTEXT ↗</small></article>
      </div>
    </section>
    <section className="how-section" id="how-it-works">
      <div className="section-kicker">02 — HOW IT WORKS</div><div className="how-layout">
        <div><h2>Three steps.<br/><span>More context.</span></h2><p>No complicated process. Start with the information printed on the medicine pack.</p><a className="text-link" href="#checker">Try the checker ↗</a></div>
        <div className="steps-list">
          <article className="step"><span>01</span><div><h3>Choose how to check</h3><p>Take a clear photo of the pack or type its product name or registration number.</p></div></article>
          <article className="step"><span>02</span><div><h3>Review the extracted details</h3><p>AI-assisted reading can help identify printed details. Always review them for accuracy.</p></div></article>
          <article className="step"><span>03</span><div><h3>Compare with the registry</h3><p>View available registry matches and the reasons behind the result.</p></div></article>
        </div>
      </div>
    </section>
    <section className="checker-section" id="checker">
      <div className="checker-intro"><div className="section-kicker">03 — THE MEDICINE CHECKER</div><h2>Let’s look it up.</h2><p>Enter a medicine detail or upload a clear photo of its packaging to begin.</p></div>
      <div className="layout">
        <section className="card"><h2>Check a medicine</h2>
          <div className="modes" role="tablist" aria-label="How to enter the medicine">
            <button type="button" role="tab" aria-selected={mode === "photo"} className={"mode " + (mode === "photo" ? "active" : "")} onClick={() => switchMode("photo")} disabled={busy}>Photo</button>
            <button type="button" role="tab" aria-selected={mode === "manual"} className={"mode " + (mode === "manual" ? "active" : "")} onClick={() => switchMode("manual")} disabled={busy}>Type it</button>
          </div>
          {mode === "photo" ? <>
            <p className="lede">Take a clear photo of the pack. Keep the product name, NAFDAC number and expiry date sharp. If the photo cannot be read, switch to <strong>Type it</strong>.</p>
            <button type="button" className={"dropzone " + (preview ? "has-image" : "")} onClick={() => inputRef.current?.click()} disabled={busy}>{preview ? <img src={preview} alt="Medicine pack to check"/> : <span className="dropzone-empty"><span className="camera">＋</span><strong>Tap to take or choose a photo</strong><small>JPEG or PNG · your photo is sent only when you start the check</small></span>}</button>
            <input ref={inputRef} type="file" accept="image/*" capture="environment" onChange={onPick} hidden/>
            <div className="actions"><button type="button" className="primary" onClick={onCheckPhoto} disabled={!preview || busy}>{busy ? "Reading the label…" : "Check this medicine ↗"}</button>{preview && <button type="button" className="ghost" onClick={reset} disabled={busy}>Clear</button>}</div>
          </> : <>
            <p className="lede">Type the NAFDAC number from the pack, for example <strong>B4-4561</strong>. If you cannot find the number, type the product name instead.</p>
            <form className="manual" onSubmit={onCheckManual}><label htmlFor="manual-query">NAFDAC number or product name</label><input id="manual-query" type="text" value={manual} onChange={e => setManual(e.target.value)} placeholder="e.g. B4-4561 or product name" autoComplete="off" spellCheck="false" disabled={busy}/><div className="actions"><button type="submit" className="primary" disabled={busy}>{busy ? "Checking…" : "Check this medicine ↗"}</button>{(manual || preview) && <button type="button" className="ghost" onClick={reset} disabled={busy}>Clear</button>}</div></form>
            <p className="hint">A typed check cannot compare the pack details, so the result comes from the registry record only.</p>
          </>}
          {error && <p className="error">{error}</p>}
          <p className="disclaimer">Not medical advice. Registry matches do not prove that a physical medicine pack is genuine. If you have concerns, ask a pharmacist or contact NAFDAC.</p>
        </section>
        <section className={"card result " + (meta ? "tone-" + meta.tone : "")}>
          {!result && <div className="empty"><span className="result-placeholder">◎</span><h2>Your result appears here</h2><p>After the lookup, you’ll see the registry match and the details that informed it.</p><ul className="legend"><li><span className="dot ok"/> Registered match</li><li><span className="dot warn"/> No matching record</li><li><span className="dot bad"/> Details need review</li></ul></div>}
          {busy && <div className="empty"><div className="spinner"/><h2>Checking the details…</h2><p>Reading the label, then looking up the NAFDAC Greenbook.</p></div>}
          {result && meta && <><div className="verdict-head"><span className={"badge " + meta.tone}>{meta.label}</span>{result.candidate_count > 1 && <span className="muted">{result.candidate_count} records matched</span>}</div><p className="verdict-note">{meta.note}</p><ul className="reasons">{result.reasons.map(reason => <li key={reason}>{reason}</li>)}</ul>{result.product && <dl className="details"><div><dt>Product</dt><dd>{result.product.name || "—"}</dd></div><div><dt>NAFDAC no.</dt><dd>{result.product.nafdac_number || "—"}</dd></div><div><dt>Manufacturer</dt><dd>{result.product.manufacturer || "—"}</dd></div><div><dt>Status</dt><dd>{result.product.status || "—"}</dd></div><div><dt>Strength</dt><dd>{result.product.strength || "—"}</dd></div><div><dt>Pack size</dt><dd>{result.product.pack_size || "—"}</dd></div></dl>}{result.label && <div className="read"><h3>Read from the photo</h3><pre>{JSON.stringify(result.label, null, 2)}</pre></div>}<p className="disclaimer">Report concerns to NAFDAC. A registry match alone cannot authenticate a physical pack.</p></>}
        </section>
      </div>
    </section>
  </main>
  <footer className="site-footer"><a className="brand" href="#"><span className="brand-mark">AV</span><span className="brand-name">abeg<span>verify</span></span></a><span>Built for clearer medicine information in Nigeria.</span><a href="#checker">Start a check ↑</a><small>Registry data: NAFDAC Greenbook · Not a substitute for professional advice.</small></footer>
</div>
  );
}