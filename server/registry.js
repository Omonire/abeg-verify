export class RegistryError extends Error {
  constructor(message) {
    super(message);
    this.name = "RegistryError";
  }
}

function clean(value) {
  if (!value) return "";
  return String(value)
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCharCode(parseInt(code, 16)))
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/#/g, "")
    .replace(/\*/g, "")
    .trim();
}

function toProduct(row) {
  const manufacturer = row.manufacturer || {};
  const applicant = row.applicant || {};
  const form = row.form || {};

  return {
    product_id: row.product_id ?? null,
    name: clean(row.product_name),
    nafdac_number: row.NAFDAC || "",
    manufacturer: manufacturer.name || applicant.name || null,
    applicant: applicant.name || null,
    strength: row.strength || null,
    form: form.name || null,
    pack_size: clean(row.pack_size),
    status: row.status || null,
    approval_date: row.approval_date || null,
    expiry_date: row.expiry_date || null,
    composition: row.composition || null,
  };
}

export class GreenbookClient {
  constructor({ baseUrl, timeout = 15 }) {
    this.baseUrl = baseUrl;
    this.timeout = timeout;
  }

  async search(query, { limit = 10, ingredient = null } = {}) {
    const url = new URL(this.baseUrl);
    url.searchParams.set("draw", "1");
    url.searchParams.set("start", "0");
    url.searchParams.set("length", String(limit));
    url.searchParams.set("search[value]", query);
    if (ingredient) url.searchParams.set("search_ingredient", ingredient);

    let response;
    try {
      response = await fetch(url, {
        headers: {
          Accept: "application/json",
          "X-Requested-With": "XMLHttpRequest",
          "User-Agent":
            "AbegVerify/1.0 (+https://github.com/Omonire/abeg-verify)",
        },
        signal: AbortSignal.timeout(this.timeout * 1000),
      });
    } catch (error) {
      throw new RegistryError(`NAFDAC Greenbook request failed: ${error.message}`);
    }

    if (!response.ok) {
      throw new RegistryError(
        `NAFDAC Greenbook returned HTTP ${response.status}.`,
      );
    }

    let payload;
    try {
      payload = await response.json();
    } catch {
      throw new RegistryError("NAFDAC Greenbook returned an invalid response.");
    }

    const rows = Array.isArray(payload.data) ? payload.data : [];
    return rows.map(toProduct);
  }
}
