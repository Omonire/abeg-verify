export class VisionError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.name = "VisionError";
    this.status = status;
  }
}

const PROMPT = `You read medicine pack labels for a Nigerian drug verification app.
Extract these fields from the photo:
- product_name
- nafdac_number (the NAFDAC registration number, for example "B4-4561")
- manufacturer
- strength (for example "500 mg")
- pack_size
- expiry_date (copy it exactly as printed)

Rules:
- Copy text exactly. Do not guess or complete a field.
- Use null for any field you cannot read clearly.
- Return only a JSON object, with no prose and no code fences.`;

export function parseDataUrl(image) {
  const match = /^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/.exec(
    image || "",
  );
  if (!match) {
    throw new VisionError(
      "Send the photo as a base64 image data URL (JPEG, PNG, WebP or GIF).",
      400,
    );
  }
  return { mediaType: match[1], data: match[2].replace(/\s/g, "") };
}

// Pick a provider: VISION_PROVIDER wins, then whichever key exists.
export function activeProvider() {
  const forced = String(process.env.VISION_PROVIDER || "").toLowerCase();
  if (forced === "grok" || forced === "claude") return forced;
  if (process.env.XAI_API_KEY) return "grok";
  if (process.env.ANTHROPIC_API_KEY) return "claude";
  return null;
}

export async function readLabel(image) {
  const provider = activeProvider();

  if (!provider) {
    throw new VisionError(
      "Photo reading is not configured. Add XAI_API_KEY (Grok) or ANTHROPIC_API_KEY (Claude) on the server.",
      503,
    );
  }

  const { mediaType, data } = parseDataUrl(image);
  return provider === "grok"
    ? readWithGrok(mediaType, data)
    : readWithClaude(mediaType, data);
}

async function readWithGrok(mediaType, data) {
  const apiKey = process.env.XAI_API_KEY;
  const model = process.env.XAI_MODEL || "grok-4.7";
  const dataUrl = `data:${mediaType};base64,${data}`;

  const response = await send(
    "https://api.x.ai/v1/chat/completions",
    {
      Authorization: `Bearer ${apiKey}`,
      "content-type": "application/json",
    },
    {
      model,
      temperature: 0,
      messages: [
        {
          role: "user",
          content: [
            { type: "image_url", image_url: { url: dataUrl, detail: "high" } },
            { type: "text", text: PROMPT },
          ],
        },
      ],
    },
    "Grok",
  );

  const message = response?.choices?.[0]?.message?.content;
  return normaliseLabel(extractJson(contentToText(message)));
}

async function readWithClaude(mediaType, data) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  const model = process.env.ANTHROPIC_MODEL || "claude-haiku-5-5";

  const response = await send(
    "https://api.anthropic.com/v1/messages",
    {
      "x-api-key": apiKey,
      "anthropic-version": "2026-10-21",
      "content-type": "application/json",
    },
    {
      model,
      max_tokens: 1024,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image",
              source: { type: "base64", media_type: mediaType, data },
            },
            { type: "text", text: PROMPT },
          ],
        },
      ],
    },
    "Claude",
  );

  const text = Array.isArray(response?.content)
    ? response.content
        .filter((block) => block.type === "text")
        .map((block) => block.text)
        .join("")
    : "";

  return normaliseLabel(extractJson(text));
}

async function send(url, headers, body, label) {
  let response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(45000),
    });
  } catch (error) {
    throw new VisionError(`${label} vision request failed: ${error.message}`);
  }

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new VisionError(
      `${label} vision failed with HTTP ${response.status}. ${text.slice(0, 300)}`.trim(),
    );
  }

  return response.json();
}

function contentToText(content) {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part === "string" ? part : part?.text || ""))
      .join("");
  }
  return "";
}

function extractJson(text) {
  const cleaned = String(text || "")
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/, "")
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        /* fall through */
      }
    }
  }

  throw new VisionError("The vision model did not return a readable label.");
}

function normaliseLabel(raw) {
  const pick = (key) => {
    const value = raw?.[key];
    if (value === undefined || value === null) return null;
    const text = String(value).trim();
    return text === "" ? null : text;
  };

  return {
    product_name: pick("product_name"),
    nafdac_number: pick("nafdac_number"),
    manufacturer: pick("manufacturer"),
    strength: pick("strength"),
    pack_size: pick("pack_size"),
    expiry_date: pick("expiry_date"),
  };
}
