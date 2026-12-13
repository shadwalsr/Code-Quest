export const CERT_ID_REGEX = /^RP-[0-9A-HJKMNP-TV-Z]{12}$/;

export function normalizeCertId(value) {
  return String(value || "")
    .replace(/[\u2010-\u2015\u2212]/g, "-")
    .replace(/\s+/g, "")
    .trim()
    .toUpperCase();
}

export function isValidCertIdFormat(value) {
  const id = normalizeCertId(value);
  return CERT_ID_REGEX.test(id);
}

/**
 * Extract a normalized certificate ID from either a bare ID or a /v/<certId> QR URL.
 */
export function extractCertIdFromQr(decodedText) {
  const raw = String(decodedText || "").trim();
  if (!raw) return null;

  const direct = normalizeCertId(raw);
  if (CERT_ID_REGEX.test(direct)) {
    return direct;
  }

  const match = /\/v\/(RP-[0-9A-Za-z]+)/i.exec(raw);
  if (match) {
    const candidate = normalizeCertId(match[1]);
    if (CERT_ID_REGEX.test(candidate)) {
      return candidate;
    }
  }
  return null;
}

export async function sha256File(file) {
  const buffer = await file.arrayBuffer();
  const digest = await window.crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
