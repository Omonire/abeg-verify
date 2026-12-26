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

export async function readLabel(image) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new VisionError(
      "Photo reading is not configured. Add ANTHROPIC_API_KEY on the server.",
      503,
    );
  }

  const { mediaType, data } = parseDataUrl(image);
  const model = process.env.ANTHROPIC_MODEL || "claude-haiku-5-5";

  let response;
  try {
    response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2026-10-21",
        "content-type": "application/json",
      },
      body: JSON.stringify({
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
      }),
      signal: AbortSignal.timeout(45000),
    });
  } catch (error) {
    throw new VisionError(`Claude vision request failed: ${error.message}`);
  }

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new VisionError(
      `Claude vision failed with HTTP ${response.status}. ${body.slice(0, 300)}`.trim(),
    );
  }

  const payload = await response.json();
  const text = Array.isArray(payload.content)
    ? payload.content
        .filter((block) => block.type === "text")
        .map((block) => block.text)
        .join("")
    : "";

  return normaliseLabel(extractJson(text));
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

  throw new VisionError("Claude did not return a readable label.");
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
