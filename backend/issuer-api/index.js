import crypto from "node:crypto";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  BatchWriteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";
import { KMSClient } from "@aws-sdk/client-kms";
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

import {
  canonicalize,
  makeCertId,
  normalizeCertId,
  sha256Hex,
  validateBatchMeta,
  validateRow,
} from "../shared/canonical.js";
import { createKmsSigner } from "../shared/signer.js";
import { makeCertificatePdf } from "./pdf.js";

const MAX_ROWS_PER_BATCH = 10;
const MAX_CERT_ID_RETRIES = 3;

function jsonResponse(statusCode, body) {
  return {
    statusCode,
    headers: {
      "content-type": "application/json",
      "cache-control": "no-store",
    },
    body: JSON.stringify(body),
  };
}

function parseJsonBody(event) {
  if (!event?.body) {
    return null;
  }
  try {
    const raw = event.isBase64Encoded
      ? Buffer.from(event.body, "base64").toString("utf8")
      : event.body;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed
      : null;
  } catch {
    return null;
  }
}

/**
 * Check whether the Cognito JWT `cognito:groups` claim contains a required group.
 * Handles arrays, JSON strings, and API Gateway's "[group1, group2]" string serialization.
 */
function hasCognitoGroup(claims, targetGroup) {
  const raw = claims?.["cognito:groups"];
  if (Array.isArray(raw)) {
    return raw.includes(targetGroup);
  }
  if (typeof raw !== "string") {
    return false;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return false;
  }
  if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.includes(targetGroup);
      }
    } catch {
      const inner = trimmed.slice(1, -1);
      const parts = inner
        .split(/[\s,]+/)
        .map((s) => s.replace(/^["']|["']$/g, "").trim())
        .filter(Boolean);
      return parts.includes(targetGroup);
    }
  }
  return trimmed === targetGroup;
}

function extractCertIdParam(event, suffix) {
  if (event?.pathParameters?.certId) {
    return event.pathParameters.certId;
  }
  const rawPath = event?.rawPath || "";
  const escaped = suffix ? `\\/${suffix}` : "";
  const match = new RegExp(`^\\/issuer\\/certificates\\/([^/]+)${escaped}$`).exec(
    rawPath,
  );
  return match ? decodeURIComponent(match[1]) : "";
}

function extractAlertIdParam(event) {
  if (event?.pathParameters?.alertId) {
    return event.pathParameters.alertId;
  }
  const match = /^\/issuer\/alerts\/([^/]+)\/dismiss$/.exec(event?.rawPath || "");
  return match ? decodeURIComponent(match[1]) : "";
}

const SIMULATE_CITIES = [
  { city: "Delhi", country: "IN", region: "Delhi", lat: 28.61, lon: 77.21, minsAgo: 18 },
  { city: "Mumbai", country: "IN", region: "Maharashtra", lat: 19.08, lon: 72.88, minsAgo: 12 },
  { city: "London", country: "GB", region: "England", lat: 51.51, lon: -0.13, minsAgo: 6 },
  { city: "Dubai", country: "AE", region: "Dubai", lat: 25.2, lon: 55.27, minsAgo: 1 },
];

/**
 * Create the issuer-api Lambda handler with injected dependencies for unit testing.
 */
export function createHandler({
  db,
  s3,
  signer,
  now = () => new Date(),
  publicBaseUrl = "",
  keyId = "alias/realpaper-signing",
  enableDemoTools = false,
}) {
  const normalizedBaseUrl = String(publicBaseUrl || "").replace(/\/+$/, "");

  return async (event) => {
    try {
      const claims = event?.requestContext?.authorizer?.jwt?.claims;
      const issuerId = claims?.sub;
      if (!issuerId) {
        return jsonResponse(401, { error: "Unauthorized" });
      }
      if (!hasCognitoGroup(claims, "issuers")) {
        return jsonResponse(403, { error: "Forbidden: issuer access required" });
      }

      const issuer = await db.getIssuer(issuerId);
      if (!issuer || issuer.status !== "APPROVED") {
        return jsonResponse(403, { error: "Forbidden: issuer not approved" });
      }

      const method = (event?.requestContext?.http?.method || "").toUpperCase();
      const rawPath = event?.rawPath || "";

      // POST /issuer/certificates
      if (method === "POST" && rawPath === "/issuer/certificates") {
        const body = parseJsonBody(event);
        if (!body) {
          return jsonResponse(400, { error: "Invalid JSON request body" });
        }

        const metaResult = validateBatchMeta(body);
        if (!metaResult.ok) {
          return jsonResponse(400, { error: metaResult.error });
        }

        if (
          !Array.isArray(body.rows) ||
          body.rows.length < 1 ||
          body.rows.length > MAX_ROWS_PER_BATCH
        ) {
          return jsonResponse(400, {
            error: `rows must be an array with 1 to ${MAX_ROWS_PER_BATCH} items`,
          });
        }

        const meta = metaResult.value;
        const createdAt = new Date(now()).toISOString();
        const results = [];

        // Process rows sequentially so one bad row never fails the rest of the batch.
        for (let index = 0; index < body.rows.length; index += 1) {
          const rawRow = body.rows[index];
          const rowResult = validateRow(rawRow);
          if (!rowResult.ok) {
            results.push({ index, ok: false, error: rowResult.error });
            continue;
          }

          const row = rowResult.value;
          try {
            let saved = null;
            for (let attempt = 0; attempt < MAX_CERT_ID_RETRIES; attempt += 1) {
              const certId = makeCertId();
              const verifyUrl = `${normalizedBaseUrl}/v/${certId}`;
              const pdfBytes = await makeCertificatePdf({
                certId,
                recipientName: row.name,
                title: meta.title,
                eventName: meta.eventName,
                role: row.role,
                issueDate: meta.issueDate,
                issuerName: issuer.name,
                verifyUrl,
              });
              const pdfSha256 = sha256Hex(pdfBytes);
              const pdfKey = `certs/${certId}.pdf`;
              const record = {
                certId,
                issuerId,
                recipientName: row.name,
                recipientEmail: row.email || "",
                title: meta.title,
                eventName: meta.eventName,
                role: row.role,
                issueDate: meta.issueDate,
                pdfSha256,
                pdfKey,
                status: "ACTIVE",
                batchId: meta.batchId,
                createdAt,
                verifyCount: 0,
                sigAlg: "ECDSA_SHA_256",
                keyId,
                source: "CSV",
              };
              const signature = await signer.sign(canonicalize(record));
              await s3.putPdf(pdfKey, pdfBytes);

              try {
                await db.putCertificate({ ...record, signature });
                saved = {
                  index,
                  ok: true,
                  certId,
                  name: row.name,
                  pdfBase64: Buffer.from(pdfBytes).toString("base64"),
                };
                break;
              } catch (err) {
                if (
                  err?.name === "ConditionalCheckFailedException" &&
                  attempt < MAX_CERT_ID_RETRIES - 1
                ) {
                  continue;
                }
                throw err;
              }
            }
            results.push(saved);
          } catch (err) {
            console.error(`Error issuing row ${index}:`, err);
            results.push({
              index,
              ok: false,
              error: "Failed to generate and store certificate",
            });
          }
        }

        return jsonResponse(200, { results });
      }

      // GET /issuer/certificates
      if (method === "GET" && rawPath === "/issuer/certificates") {
        const items = await db.listCertificatesByIssuer(issuerId);
        const mapped = items.map((c) => {
          const out = {
            certId: c.certId,
            recipientName: c.recipientName,
            role: c.role,
            eventName: c.eventName,
            title: c.title,
            issueDate: c.issueDate,
            status: c.status,
            createdAt: c.createdAt,
            verifyCount: c.verifyCount || 0,
          };
          if (c.revokedReason) {
            out.revokedReason = c.revokedReason;
          }
          return out;
        });
        return jsonResponse(200, { items: mapped });
      }

      // GET /issuer/certificates/{certId}/download
      if (
        method === "GET" &&
        /^\/issuer\/certificates\/[^/]+\/download$/.test(rawPath)
      ) {
        const certId = normalizeCertId(extractCertIdParam(event, "download"));
        if (!certId) {
          return jsonResponse(404, { error: "Certificate not found" });
        }
        const cert = await db.getCertificate(certId);
        // Return 404 (not 403) when owned by another issuer to avoid leaking existence.
        if (!cert || cert.issuerId !== issuerId) {
          return jsonResponse(404, { error: "Certificate not found" });
        }
        const url = await s3.getPresignedUrl(cert.pdfKey, cert.certId);
        return jsonResponse(200, { url });
      }

      // POST /issuer/certificates/{certId}/revoke
      if (
        method === "POST" &&
        /^\/issuer\/certificates\/[^/]+\/revoke$/.test(rawPath)
      ) {
        const certId = normalizeCertId(extractCertIdParam(event, "revoke"));
        if (!certId) {
          return jsonResponse(404, { error: "Certificate not found" });
        }
        const body = parseJsonBody(event);
        const reason =
          typeof body?.reason === "string" ? body.reason.trim() : "";
        if (reason.length < 3 || reason.length > 200) {
          return jsonResponse(400, {
            error: "Revocation reason must be 3 to 200 characters",
          });
        }

        const revokedAt = new Date(now()).toISOString();
        const result = await db.revokeCertificate(certId, issuerId, {
          revokedAt,
          revokedReason: reason,
        });

        if (result.outcome === "NOT_FOUND") {
          return jsonResponse(404, { error: "Certificate not found" });
        }
        if (result.outcome === "ALREADY_REVOKED") {
          return jsonResponse(409, { error: "Certificate is already revoked" });
        }
        return jsonResponse(200, { ok: true });
      }

      // GET /issuer/alerts?status=OPEN|DISMISSED
      if (method === "GET" && rawPath === "/issuer/alerts") {
        const rawStatus = String(
          event?.queryStringParameters?.status || "OPEN",
        ).toUpperCase();
        const status = rawStatus === "DISMISSED" ? "DISMISSED" : "OPEN";
        const items = await db.listAlertsByIssuer(issuerId, status);
        const mapped = items.map((a) => ({
          alertId: a.alertId,
          certId: a.certId,
          rule: a.rule,
          summary: a.summary,
          details: a.details || {},
          status: a.status,
          createdAt: a.createdAt,
        }));
        return jsonResponse(200, { items: mapped });
      }

      // POST /issuer/alerts/{alertId}/dismiss
      if (
        method === "POST" &&
        /^\/issuer\/alerts\/[^/]+\/dismiss$/.test(rawPath)
      ) {
        const alertId = extractAlertIdParam(event);
        if (!alertId) {
          return jsonResponse(404, { error: "Alert not found" });
        }
        const ok = await db.dismissAlert(issuerId, alertId);
        if (!ok) {
          return jsonResponse(404, { error: "Alert not found" });
        }
        return jsonResponse(200, { ok: true });
      }

      // GET /issuer/certificates/{certId}/scans
      if (
        method === "GET" &&
        /^\/issuer\/certificates\/[^/]+\/scans$/.test(rawPath)
      ) {
        const certId = normalizeCertId(extractCertIdParam(event, "scans"));
        if (!certId) {
          return jsonResponse(404, { error: "Certificate not found" });
        }
        const cert = await db.getCertificate(certId);
        if (!cert || cert.issuerId !== issuerId) {
          return jsonResponse(404, { error: "Certificate not found" });
        }
        const logs = await db.listScansByCert(certId);
        // Strip #xxxx suffix from ts and never expose lat/lon coordinates.
        const items = logs.map((log) => ({
          ts: String(log.ts || "").split("#")[0],
          city: log.city || "Unknown",
          country: log.country || "Unknown",
          result: log.result,
          method: log.method || "id",
          synthetic: Boolean(log.synthetic),
        }));
        return jsonResponse(200, { items });
      }

      // POST /issuer/demo/simulate-scans
      if (method === "POST" && rawPath === "/issuer/demo/simulate-scans") {
        if (!enableDemoTools) {
          return jsonResponse(404, { error: "Not found" });
        }
        const body = parseJsonBody(event);
        const certId = normalizeCertId(body?.certId);
        if (!certId) {
          return jsonResponse(404, { error: "Certificate not found" });
        }
        const cert = await db.getCertificate(certId);
        if (!cert || cert.issuerId !== issuerId) {
          return jsonResponse(404, { error: "Certificate not found" });
        }

        const nowMs = new Date(now()).getTime();
        const ttl = Math.floor(nowMs / 1000) + 30 * 24 * 60 * 60;
        const resultLabel = cert.status === "REVOKED" ? "REVOKED" : "VALID";

        const logItems = SIMULATE_CITIES.map((loc) => ({
          certId,
          ts: `${new Date(nowMs - loc.minsAgo * 60_000).toISOString()}#${crypto.randomBytes(2).toString("hex")}`,
          issuerId,
          result: resultLabel,
          method: "id",
          city: loc.city,
          country: loc.country,
          region: loc.region,
          lat: loc.lat,
          lon: loc.lon,
          synthetic: true,
          ttl,
        }));

        await db.batchPutLogs(logItems);
        return jsonResponse(200, { ok: true, inserted: logItems.length });
      }

      return jsonResponse(404, { error: "Not found" });
    } catch (err) {
      console.error("issuer-api error:", err);
      return jsonResponse(500, { error: "Internal server error" });
    }
  };
}

let cachedRealHandler = null;

function getRealHandler() {
  if (cachedRealHandler) {
    return cachedRealHandler;
  }

  const TABLE_CERTS = process.env.TABLE_CERTS;
  const TABLE_ISSUERS = process.env.TABLE_ISSUERS;
  const TABLE_ALERTS = process.env.TABLE_ALERTS;
  const TABLE_LOGS = process.env.TABLE_LOGS;
  const BUCKET = process.env.BUCKET;
  const KMS_KEY_ID = process.env.KMS_KEY_ID;
  const PUBLIC_BASE_URL = process.env.PUBLIC_BASE_URL || "";
  const ENABLE_DEMO_TOOLS = process.env.ENABLE_DEMO_TOOLS === "true";

  const ddbClient = new DynamoDBClient({});
  const docClient = DynamoDBDocumentClient.from(ddbClient);
  const s3Client = new S3Client({});
  const kmsClient = new KMSClient({});
  const signer = createKmsSigner({ kmsClient, keyId: KMS_KEY_ID });

  const db = {
    async getIssuer(issuerId) {
      const res = await docClient.send(
        new GetCommand({
          TableName: TABLE_ISSUERS,
          Key: { issuerId },
        }),
      );
      return res.Item || null;
    },

    async getCertificate(certId) {
      const res = await docClient.send(
        new GetCommand({
          TableName: TABLE_CERTS,
          Key: { certId },
        }),
      );
      return res.Item || null;
    },

    async putCertificate(item) {
      await docClient.send(
        new PutCommand({
          TableName: TABLE_CERTS,
          Item: item,
          ConditionExpression: "attribute_not_exists(certId)",
        }),
      );
    },

    async listCertificatesByIssuer(issuerId) {
      const res = await docClient.send(
        new QueryCommand({
          TableName: TABLE_CERTS,
          IndexName: "issuer-index",
          KeyConditionExpression: "issuerId = :issuerId",
          ExpressionAttributeValues: { ":issuerId": issuerId },
          ScanIndexForward: false,
          Limit: 200,
        }),
      );
      return res.Items || [];
    },

    async revokeCertificate(certId, issuerId, { revokedAt, revokedReason }) {
      try {
        await docClient.send(
          new UpdateCommand({
            TableName: TABLE_CERTS,
            Key: { certId },
            UpdateExpression:
              "SET #st = :revoked, revokedAt = :revokedAt, revokedReason = :revokedReason",
            ConditionExpression: "issuerId = :issuerId AND #st = :active",
            ExpressionAttributeNames: { "#st": "status" },
            ExpressionAttributeValues: {
              ":revoked": "REVOKED",
              ":revokedAt": revokedAt,
              ":revokedReason": revokedReason,
              ":issuerId": issuerId,
              ":active": "ACTIVE",
            },
          }),
        );
        return { outcome: "OK" };
      } catch (err) {
        if (err?.name !== "ConditionalCheckFailedException") {
          throw err;
        }
        const existing = await this.getCertificate(certId);
        if (!existing || existing.issuerId !== issuerId) {
          return { outcome: "NOT_FOUND" };
        }
        return { outcome: "ALREADY_REVOKED" };
      }
    },

    async listAlertsByIssuer(issuerId, status) {
      const res = await docClient.send(
        new QueryCommand({
          TableName: TABLE_ALERTS,
          KeyConditionExpression: "issuerId = :issuerId",
          FilterExpression: "#st = :status",
          ExpressionAttributeNames: { "#st": "status" },
          ExpressionAttributeValues: {
            ":issuerId": issuerId,
            ":status": status,
          },
          ScanIndexForward: false,
          Limit: 50,
        }),
      );
      return res.Items || [];
    },

    async dismissAlert(issuerId, alertId) {
      try {
        await docClient.send(
          new UpdateCommand({
            TableName: TABLE_ALERTS,
            Key: { issuerId, alertId },
            UpdateExpression: "SET #st = :dismissed",
            ConditionExpression: "attribute_exists(alertId)",
            ExpressionAttributeNames: { "#st": "status" },
            ExpressionAttributeValues: { ":dismissed": "DISMISSED" },
          }),
        );
        return true;
      } catch (err) {
        if (err?.name === "ConditionalCheckFailedException") {
          return false;
        }
        throw err;
      }
    },

    async listScansByCert(certId) {
      const res = await docClient.send(
        new QueryCommand({
          TableName: TABLE_LOGS,
          KeyConditionExpression: "certId = :certId",
          ExpressionAttributeValues: { ":certId": certId },
          ScanIndexForward: false,
          Limit: 50,
        }),
      );
      return res.Items || [];
    },

    async batchPutLogs(logItems) {
      await docClient.send(
        new BatchWriteCommand({
          RequestItems: {
            [TABLE_LOGS]: logItems.map((Item) => ({ PutRequest: { Item } })),
          },
        }),
      );
    },
  };

  const s3 = {
    async putPdf(key, bytes) {
      await s3Client.send(
        new PutObjectCommand({
          Bucket: BUCKET,
          Key: key,
          Body: Buffer.from(bytes),
          ContentType: "application/pdf",
        }),
      );
    },

    async getPresignedUrl(key, certId) {
      return getSignedUrl(
        s3Client,
        new GetObjectCommand({
          Bucket: BUCKET,
          Key: key,
          ResponseContentDisposition: `attachment; filename="${certId}.pdf"`,
        }),
        { expiresIn: 300 },
      );
    },
  };

  cachedRealHandler = createHandler({
    db,
    s3,
    signer,
    publicBaseUrl: PUBLIC_BASE_URL,
    keyId: KMS_KEY_ID,
    enableDemoTools: ENABLE_DEMO_TOOLS,
  });
  return cachedRealHandler;
}

export const handler = async (event, context) =>
  getRealHandler()(event, context);
