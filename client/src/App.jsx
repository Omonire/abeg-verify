import { useRef, useState } from "react";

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
  const [preview, setPreview] = useState(null);
  const [status, setStatus] = useState("idle");
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  async function onPick(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    setError(null);
    setResult(null);
    setStatus("idle");

    try {
      const image = await shrinkImage(file);
      setPreview(image);
    } catch {
      setError("Could not open that image. Try a JPEG or PNG photo.");
    }
  }

  async function onCheck() {
    if (!preview) return;

    setStatus("loading");
    setError(null);

    try {
      const response = await fetch("/api/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ image: preview }),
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

  function reset() {
    setPreview(null);
    setResult(null);
    setError(null);
    setStatus("idle");
    if (inputRef.current) inputRef.current.value = "";
  }

  const meta = result ? VERDICT[result.verdict] || VERDICT.suspicious : null;
  const busy = status === "loading";

  return (
    <div className="page">
      <header className="header">
        <div className="brand">
          <span className="brand-mark">AV</span>
          <div>
            <h1>Abeg Verify</h1>
            <p>Photo in, NAFDAC-verified verdict out.</p>
          </div>
        </div>
        <span className="pill">Nigeria · NAFDAC Greenbook</span>
      </header>

      <main className="layout">
        <section className="card">
          <h2>Check a medicine</h2>
          <p className="lede">
            Take a clear photo of the pack. Keep the product name, NAFDAC number
            and expiry date sharp.
          </p>

          <button
            type="button"
            className={`dropzone ${preview ? "has-image" : ""}`}
            onClick={() => inputRef.current?.click()}
            disabled={busy}
          >
            {preview ? (
              <img src={preview} alt="Medicine pack to check" />
            ) : (
              <span className="dropzone-empty">
                <span className="camera">📷</span>
                <strong>Tap to take or choose a photo</strong>
                <small>JPEG or PNG · the photo stays on your device until you check</small>
              </span>
            )}
          </button>

          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={onPick}
            hidden
          />

          <div className="actions">
            <button
              type="button"
              className="primary"
              onClick={onCheck}
              disabled={!preview || busy}
            >
              {busy ? "Reading the label…" : "Check this medicine"}
            </button>
            {preview && (
              <button type="button" className="ghost" onClick={reset} disabled={busy}>
                Clear
              </button>
            )}
          </div>

          {error && <p className="error">{error}</p>}

          <p className="disclaimer">
            Not medical advice. This app reports what the registry says. It never
            calls a medicine fake, because counterfeiters copy real numbers.
          </p>
        </section>

        <section className={`card result ${meta ? `tone-${meta.tone}` : ""}`}>
          {!result && (
            <div className="empty">
              <h2>Verdict</h2>
              <p>
                The check reads the label with AI vision, looks up the NAFDAC
                Greenbook, and compares the details.
              </p>
              <ul className="legend">
                <li>
                  <span className="dot ok" /> Registered
                </li>
                <li>
                  <span className="dot warn" /> Not found
                </li>
                <li>
                  <span className="dot bad" /> Suspicious
                </li>
              </ul>
            </div>
          )}

          {busy && (
            <div className="empty">
              <div className="spinner" />
              <h2>Checking…</h2>
              <p>Reading the label, then asking the NAFDAC Greenbook.</p>
            </div>
          )}

          {result && meta && (
            <>
              <div className="verdict-head">
                <span className={`badge ${meta.tone}`}>{meta.label}</span>
                {result.candidate_count > 1 && (
                  <span className="muted">
                    {result.candidate_count} records matched
                  </span>
                )}
              </div>
              <p className="verdict-note">{meta.note}</p>

              <ul className="reasons">
                {result.reasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>

              {result.product && (
                <dl className="details">
                  <div>
                    <dt>Product</dt>
                    <dd>{result.product.name || "—"}</dd>
                  </div>
                  <div>
                    <dt>NAFDAC no.</dt>
                    <dd>{result.product.nafdac_number || "—"}</dd>
                  </div>
                  <div>
                    <dt>Manufacturer</dt>
                    <dd>{result.product.manufacturer || "—"}</dd>
                  </div>
                  <div>
                    <dt>Status</dt>
                    <dd>{result.product.status || "—"}</dd>
                  </div>
                  <div>
                    <dt>Strength</dt>
                    <dd>{result.product.strength || "—"}</dd>
                  </div>
                  <div>
                    <dt>Pack size</dt>
                    <dd>{result.product.pack_size || "—"}</dd>
                  </div>
                </dl>
              )}

              {result.label && (
                <div className="read">
                  <h3>Read from the photo</h3>
                  <pre>{JSON.stringify(result.label, null, 2)}</pre>
                </div>
              )}

              <p className="disclaimer">
                Report, do not accuse. Keep the pack and photo until you submit a
                report to NAFDAC.
              </p>
            </>
          )}
        </section>
      </main>

      <footer className="footer">
        <span>Abeg Verify</span>
        <span>Registry data: NAFDAC Greenbook</span>
      </footer>
    </div>
  );
}
