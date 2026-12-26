import express from "express";

import { GreenbookClient, RegistryError } from "./registry.js";
import { verify } from "./verdict.js";
import { readLabel, VisionError } from "./vision.js";

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "6mb" }));

// Locally Vite proxies /api/* here; on Vercel the rewrite sends /api.
// Strip the prefix so one route table works in both places.
app.use((req, _res, next) => {
  if (req.url === "/api") req.url = "/";
  else if (req.url.startsWith("/api/")) req.url = req.url.slice(4);
  next();
});

const config = {
  baseUrl: process.env.NAFDAC_BASE_URL || "https://greenbook.nafdac.gov.ng/",
  timeout: Number(process.env.NAFDAC_TIMEOUT || 15),
  maxResults: Number(process.env.NAFDAC_MAX_RESULTS || 10),
};

function registryClient() {
  return new GreenbookClient({
    baseUrl: config.baseUrl,
    timeout: config.timeout,
  });
}

app.get("/", (_req, res) => {
  res.json({
    service: "abeg-verify-api",
    message: "Photo in, NAFDAC-verified verdict out.",
    endpoints: ["/health", "/api/registry/search?q=", "/api/verify"],
  });
});

app.get("/vision/provider", (_req, res) => {\n  res.json({ provider: process.env.XAI_API_KEY ? "grok" : "puter" });\n});\n\napp.get("/health", (_req, res) => {
  res.json({ ok: true, service: "abeg-verify-api" });
});

app.get("/registry/search", async (req, res) => {
  const query = String(req.query.q || "").trim();
  if (!query) {
    return res.status(400).json({ error: "Query parameter 'q' is required." });
  }

  const rawLimit = Number.parseInt(String(req.query.limit ?? "10"), 10);
  if (Number.isNaN(rawLimit)) {
    return res.status(400).json({ error: "'limit' must be an integer." });
  }
  const limit = Math.max(1, Math.min(rawLimit, config.maxResults));

  try {
    const products = await registryClient().search(query, { limit });
    return res.json({ query, count: products.length, products });
  } catch (error) {
    if (error instanceof RegistryError) {
      return res.status(502).json({ error: error.message });
    }
    throw error;
  }
});

app.post("/verify", async (req, res) => {
  const body = req.body || {};
  let label = body.label || null;
  let usedVision = Boolean(label);

  try {
    if (body.image) {
      label = await readLabel(body.image);
      usedVision = true;
    }
  } catch (error) {
    if (error instanceof VisionError) {
      return res.status(error.status || 502).json({ error: error.message });
    }
    throw error;
  }

  // A photo gives a label. Manual entry sends "query" (number or name).
  const query = String(
    body.nafdac_number ||
      body.product_name ||
      body.query ||
      label?.nafdac_number ||
      label?.product_name ||
      "",
  ).trim();

  if (!query) {
    return res.status(400).json({
      error:
        "Could not read a NAFDAC number or product name. Retake the photo, or send 'query' or 'nafdac_number'.",
      label,
    });
  }

  try {
    const result = await verify(registryClient(), query, label || {});
    return res.json({ ...result, label, used_vision: usedVision });
  } catch (error) {
    if (error instanceof RegistryError) {
      return res.status(502).json({ error: error.message });
    }
    throw error;
  }
});

app.use((_req, res) => {
  res.status(404).json({ error: "Not found." });
});

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ error: "Something went wrong on the server." });
});

export default app;
