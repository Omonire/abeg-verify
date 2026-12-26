export const Verdict = {
  REGISTERED: "registered",
  NOT_FOUND: "not_found",
  SUSPICIOUS: "suspicious",
};

export async function verify(client, query, label = {}) {
  const products = await client.search(query);

  if (products.length === 0) {
    return {
      verdict: Verdict.NOT_FOUND,
      reasons: ["No matching record was found in the NAFDAC Greenbook."],
      product: null,
      candidate_count: 0,
    };
  }

  const product = products[0];
  const reasons = [
    `Found NAFDAC record ${product.nafdac_number} for ${product.name}.`,
  ];
  const warnings = checkLabel(product, label || {});

  if (warnings.length > 0) {
    return {
      verdict: Verdict.SUSPICIOUS,
      reasons: [...reasons, ...warnings],
      product,
      candidate_count: products.length,
    };
  }

  return {
    verdict: Verdict.REGISTERED,
    reasons,
    product,
    candidate_count: products.length,
  };
}

function checkLabel(product, label) {
  const warnings = [];

  if (product.status && product.status.toLowerCase() !== "active") {
    warnings.push(
      `The NAFDAC record status is "${product.status}", not "Active".`,
    );
  }

  const expiry = label.expiry_date;
  if (expiry && isExpired(String(expiry))) {
    warnings.push(`The pack expiry date (${expiry}) has passed.`);
  }

  const checks = [
    ["product_name", "name"],
    ["manufacturer", "manufacturer"],
    ["strength", "strength"],
  ];

  for (const [labelKey, productField] of checks) {
    const claimed = normalise(label[labelKey]);
    const known = normalise(product[productField]);
    if (
      claimed &&
      known &&
      !claimed.includes(known) &&
      !known.includes(claimed)
    ) {
      warnings.push(
        `The label ${labelKey} "${label[labelKey]}" does not match the registry value "${product[productField]}".`,
      );
    }
  }

  return warnings;
}

export function isExpired(value, now = new Date()) {
  const date = parseLabelDate(value);
  if (!date) return false;
  return date < startOfDay(now);
}

// Label dates are often partial ("05/2027"). Unknown formats are not flagged.
export function parseLabelDate(value) {
  const text = String(value || "").trim();

  let match = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }

  match = text.match(/^(\d{1,2})\/(\d{4})$/);
  if (match) {
    const month = Number(match[1]);
    const year = Number(match[2]);
    if (month >= 1 && month <= 12) return new Date(year, month, 0);
  }

  match = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (match) {
    const day = Number(match[1]);
    const month = Number(match[2]);
    const year = Number(match[3]);
    if (month >= 1 && month <= 12) return new Date(year, month - 1, day);
  }

  return null;
}

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function normalise(value) {
  if (!value) return "";
  return String(value).toLowerCase().split(/\s+/).filter(Boolean).join(" ");
}
