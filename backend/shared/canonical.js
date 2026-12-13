import crypto from "node:crypto";

// Crockford base32 alphabet excludes I, L, O, and U to avoid human misreads.
const CROCKFORD_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

// Standard Latin + Latin-1 letters, spaces, and common name punctuation supported by pdf-lib StandardFonts.
const LATIN_NAME_REGEX = /^[A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u00FF .'-]+$/;
const HAS_LETTER_REGEX = /[A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u00FF]/;
const WIN_ANSI_PRINTABLE_REGEX = /^[\x20-\x7E\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u00FF]+$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DATE_YYYY_MM_DD_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

export const CERT_ID_REGEX = /^RP-[0-9A-HJKMNP-TV-Z]{12}$/;

/**
 * Collapse consecutive whitespace into single spaces and trim edges.
 */
function cleanText(value) {
  return String(value).trim().replace(/\s+/g, " ");
}

/**
 * Build the fixed-order canonical JSON string signed by KMS and verified publicly.
 * Keys must never be reordered or trimmed here so signatures stay deterministic.
 */
export function canonicalize(record) {
  const canonicalRecord = {
    v: 1,
    certId: record.certId,
    issuerId: record.issuerId,
    recipientName: record.recipientName,
    title: record.title,
    eventName: record.eventName,
    role: record.role,
    issueDate: record.issueDate,
    pdfSha256: record.pdfSha256,
  };
  return JSON.stringify(canonicalRecord);
}

/**
 * Generate an unguessable 60-bit certificate ID ("RP-" + 12 Crockford base32 chars).
 * Alphabet length is 32, which divides 256 evenly so `byte & 31` has zero modulo bias.
 */
export function makeCertId() {
  const bytes = crypto.randomBytes(12);
  let suffix = "";
  for (let i = 0; i < 12; i += 1) {
    suffix += CROCKFORD_ALPHABET[bytes[i] & 31];
  }
  return `RP-${suffix}`;
}

/**
 * Trim, strip accidental whitespace, normalize Unicode dashes, and uppercase a certificate ID;
 * return null if it fails CERT_ID_REGEX.
 */
export function normalizeCertId(input) {
  if (typeof input !== "string") {
    return null;
  }
  const normalized = input
    .replace(/[\u2010-\u2015\u2212]/g, "-")
    .replace(/\s+/g, "")
    .trim()
    .toUpperCase();
  return CERT_ID_REGEX.test(normalized) ? normalized : null;
}

/**
 * Mask a recipient's full name for public verification responses (privacy by minimisation).
 */
export function maskName(fullName) {
  if (typeof fullName !== "string") {
    return "";
  }
  const cleaned = cleanText(fullName);
  if (!cleaned) {
    return "";
  }
  const parts = cleaned.split(" ");
  if (parts.length === 1) {
    return `${parts[0][0]}***`;
  }
  const firstWord = parts[0];
  const lastInitial = parts[parts.length - 1][0];
  return `${firstWord} ${lastInitial}.`;
}

/**
 * Compute lowercase hex SHA-256 digest of a Buffer, Uint8Array, or UTF-8 string.
 */
export function sha256Hex(bufferOrString) {
  return crypto.createHash("sha256").update(bufferOrString).digest("hex");
}

/**
 * Validate and normalize a single recipient row from CSV or manual form input.
 */
export function validateRow({ name, email, role } = {}) {
  if (typeof name !== "string") {
    return { ok: false, error: "Recipient name is required" };
  }
  const cleanedName = cleanText(name);
  if (cleanedName.length < 2 || cleanedName.length > 80) {
    return { ok: false, error: "Recipient name must be 2 to 80 characters" };
  }
  if (!LATIN_NAME_REGEX.test(cleanedName) || !HAS_LETTER_REGEX.test(cleanedName)) {
    return {
      ok: false,
      error: "Recipient name must use Latin letters, spaces, or . ' - only",
    };
  }

  let cleanedEmail = "";
  if (email !== undefined && email !== null && String(email).trim() !== "") {
    cleanedEmail = String(email).trim().toLowerCase();
    if (cleanedEmail.length > 254 || !EMAIL_REGEX.test(cleanedEmail)) {
      return { ok: false, error: "Invalid email address" };
    }
  }

  let cleanedRole = "Participant";
  if (role !== undefined && role !== null && String(role).trim() !== "") {
    cleanedRole = cleanText(role);
    if (cleanedRole.length > 40) {
      return { ok: false, error: "Role must be at most 40 characters" };
    }
    if (!WIN_ANSI_PRINTABLE_REGEX.test(cleanedRole)) {
      return { ok: false, error: "Role contains unsupported characters" };
    }
  }

  return {
    ok: true,
    value: {
      name: cleanedName,
      email: cleanedEmail,
      role: cleanedRole,
    },
  };
}

/**
 * Check that a YYYY-MM-DD string represents an actual calendar date (e.g. reject Feb 30).
 */
function isRealIsoDate(dateStr) {
  const match = DATE_YYYY_MM_DD_REGEX.exec(dateStr);
  if (!match) {
    return false;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

/**
 * Validate batch-level certificate metadata before processing rows.
 */
export function validateBatchMeta({ eventName, title, issueDate, batchId } = {}) {
  if (typeof eventName !== "string") {
    return { ok: false, error: "Event name is required" };
  }
  const cleanedEvent = cleanText(eventName);
  if (cleanedEvent.length < 3 || cleanedEvent.length > 100) {
    return { ok: false, error: "Event name must be 3 to 100 characters" };
  }
  if (!WIN_ANSI_PRINTABLE_REGEX.test(cleanedEvent)) {
    return { ok: false, error: "Event name contains unsupported characters" };
  }

  if (typeof title !== "string") {
    return { ok: false, error: "Certificate title is required" };
  }
  const cleanedTitle = cleanText(title);
  if (cleanedTitle.length < 3 || cleanedTitle.length > 100) {
    return { ok: false, error: "Certificate title must be 3 to 100 characters" };
  }
  if (!WIN_ANSI_PRINTABLE_REGEX.test(cleanedTitle)) {
    return { ok: false, error: "Certificate title contains unsupported characters" };
  }

  if (typeof issueDate !== "string" || !isRealIsoDate(issueDate.trim())) {
    return { ok: false, error: "Issue date must be a valid YYYY-MM-DD date" };
  }

  if (typeof batchId !== "string") {
    return { ok: false, error: "batchId is required" };
  }
  const cleanedBatchId = batchId.trim();
  if (cleanedBatchId.length < 1 || cleanedBatchId.length > 64) {
    return { ok: false, error: "batchId must be 1 to 64 characters" };
  }

  return {
    ok: true,
    value: {
      eventName: cleanedEvent,
      title: cleanedTitle,
      issueDate: issueDate.trim(),
      batchId: cleanedBatchId,
    },
  };
}
