import { canonicalize, makeCertId, sha256Hex } from "../shared/canonical.js";
import { createLocalSigner } from "../shared/signer.js";

/**
 * In-memory fake DynamoDB adapter implementing verify-api and issuer-api operations.
 */
export function createFakeDb() {
  const issuers = new Map();
  const certificates = new Map();
  const logs = [];
  const alerts = [];

  return {
    issuers,
    certificates,
    logs,
    alerts,

    async getCertificate(certId) {
      const item = certificates.get(certId);
      return item ? { ...item } : null;
    },

    async getIssuer(issuerId) {
      const item = issuers.get(issuerId);
      return item ? { ...item } : null;
    },

    async putLog(logItem) {
      logs.push({ ...logItem });
    },

    async bumpVerifyCount(certId) {
      const item = certificates.get(certId);
      if (item) {
        item.verifyCount = (item.verifyCount || 0) + 1;
      }
    },

    async putCertificate(item) {
      if (certificates.has(item.certId)) {
        const err = new Error("ConditionalCheckFailedException");
        err.name = "ConditionalCheckFailedException";
        throw err;
      }
      certificates.set(item.certId, { ...item });
    },

    async listCertificatesByIssuer(issuerId) {
      return [...certificates.values()]
        .filter((c) => c.issuerId === issuerId)
        .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""))
        .slice(0, 200)
        .map((c) => ({ ...c }));
    },

    async revokeCertificate(certId, issuerId, { revokedAt, revokedReason }) {
      const item = certificates.get(certId);
      if (!item || item.issuerId !== issuerId) {
        return { outcome: "NOT_FOUND" };
      }
      if (item.status !== "ACTIVE") {
        return { outcome: "ALREADY_REVOKED" };
      }
      item.status = "REVOKED";
      item.revokedAt = revokedAt;
      item.revokedReason = revokedReason;
      return { outcome: "OK" };
    },

    async listAlertsByIssuer(issuerId, status) {
      return alerts
        .filter((a) => a.issuerId === issuerId && a.status === status)
        .sort((a, b) => (b.alertId || "").localeCompare(a.alertId || ""))
        .slice(0, 50)
        .map((a) => ({ ...a }));
    },

    async dismissAlert(issuerId, alertId) {
      const target = alerts.find(
        (a) => a.issuerId === issuerId && a.alertId === alertId,
      );
      if (!target) {
        return false;
      }
      target.status = "DISMISSED";
      return true;
    },

    async listScansByCert(certId) {
      return logs
        .filter((l) => l.certId === certId)
        .sort((a, b) => (b.ts || "").localeCompare(a.ts || ""))
        .slice(0, 50)
        .map((l) => ({ ...l }));
    },

    async batchPutLogs(logItems) {
      for (const item of logItems) {
        logs.push({ ...item });
      }
    },
  };
}

/**
 * In-memory fake S3 adapter storing PDF bytes in a Map.
 */
export function createFakeS3() {
  const objects = new Map();
  return {
    objects,
    async putPdf(key, bytes) {
      objects.set(key, Buffer.from(bytes));
    },
    async getPresignedUrl(key) {
      return `https://fake-s3.local/${encodeURIComponent(key)}?signed=300`;
    },
  };
}

/**
 * Build and cryptographically sign a certificate record for tests.
 */
export async function makeSignedRecord({
  signer = createLocalSigner(),
  overrides = {},
} = {}) {
  const certId = overrides.certId || makeCertId();
  const base = {
    certId,
    issuerId: "issuer-sub-1",
    recipientName: "Ananya Sharma",
    recipientEmail: "ananya@example.com",
    title: "Certificate of Participation",
    eventName: "AWS CodeQuest 2026",
    role: "Participant",
    issueDate: "2026-12-13",
    pdfSha256: sha256Hex("sample-pdf-bytes"),
    pdfKey: `certs/${certId}.pdf`,
    status: "ACTIVE",
    batchId: "batch-1",
    createdAt: "2026-12-13T10:00:00.000Z",
    verifyCount: 0,
    sigAlg: "ECDSA_SHA_256",
    keyId: "alias/realpaper-signing",
    source: "CSV",
    ...overrides,
  };

  const signature = await signer.sign(canonicalize(base));
  return { ...base, signature };
}
