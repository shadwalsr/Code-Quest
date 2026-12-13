import crypto from "node:crypto";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";
import { KMSClient } from "@aws-sdk/client-kms";

import {
  canonicalize,
  maskName,
  normalizeCertId,
} from "../shared/canonical.js";
import { parseViewerLocation } from "../shared/geo.js";
import { createKmsSigner, verifySignature } from "../shared/signer.js";

const SHA256_HEX_REGEX = /^[0-9a-f]{64}$/;
const THIRTY_DAYS_SECONDS = 30 * 24 * 60 * 60;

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

function makeLogSuffix() {
  return crypto.randomBytes(2).toString("hex");
}

function extractVerifyCertId(event) {
  if (event?.pathParameters?.certId) {
    return event.pathParameters.certId;
  }
  const rawPath = event?.rawPath || "";
  const match = /^\/verify\/([^/]+)$/.exec(rawPath);
  return match ? decodeURIComponent(match[1]) : "";
}

/**
 * Create the verify-api Lambda handler with injected dependencies for unit testing.
 */
export function createHandler({ db, signer, now = () => new Date() }) {
  return async (event) => {
    try {
      const method = (event?.requestContext?.http?.method || "GET").toUpperCase();
      const rawPath = event?.rawPath || "";

      if (method === "GET" && rawPath === "/public-key") {
        const pem = await signer.getPublicKeyPem();
        return jsonResponse(200, { alg: "ECDSA_SHA_256", pem });
      }

      if (method === "GET" && rawPath.startsWith("/verify/")) {
        const nowDate = new Date(now());
        const checkedAt = nowDate.toISOString();
        const rawCertId = extractVerifyCertId(event);
        const certId = normalizeCertId(rawCertId);

        if (!certId) {
          return jsonResponse(200, {
            result: "NOT_FOUND",
            fileMatch: null,
            checkedAt,
          });
        }

        const rawSha = event?.queryStringParameters?.sha256;
        let expectedSha256 = null;
        if (rawSha !== undefined && String(rawSha).trim() !== "") {
          const normalizedSha = String(rawSha).trim().toLowerCase();
          if (!SHA256_HEX_REGEX.test(normalizedSha)) {
            return jsonResponse(400, {
              error: "Invalid sha256 parameter: expected 64 hex characters",
            });
          }
          expectedSha256 = normalizedSha;
        }

        const cert = await db.getCertificate(certId);
        if (!cert) {
          return jsonResponse(200, {
            result: "NOT_FOUND",
            fileMatch: null,
            checkedAt,
          });
        }

        const [publicKeyPem, issuer] = await Promise.all([
          signer.getPublicKeyPem(),
          db.getIssuer(cert.issuerId),
        ]);

        const signatureValid = verifySignature(
          canonicalize(cert),
          cert.signature,
          publicKeyPem,
        );

        const fileMatch =
          expectedSha256 === null ? null : expectedSha256 === cert.pdfSha256;

        // Strict verification order: RECORD_TAMPERED -> DOCUMENT_ALTERED -> REVOKED -> VALID.
        let result = "VALID";
        if (!signatureValid) {
          result = "RECORD_TAMPERED";
        } else if (fileMatch === false) {
          result = "DOCUMENT_ALTERED";
        } else if (cert.status === "REVOKED") {
          result = "REVOKED";
        }

        const loc = parseViewerLocation(event?.headers);
        const logItem = {
          certId: cert.certId,
          ts: `${checkedAt}#${makeLogSuffix()}`,
          issuerId: cert.issuerId,
          result,
          method: expectedSha256 ? "file" : "id",
          city: loc.city,
          country: loc.country,
          region: loc.region,
          lat: loc.lat,
          lon: loc.lon,
          synthetic: false,
          ttl: Math.floor(nowDate.getTime() / 1000) + THIRTY_DAYS_SECONDS,
        };

        // Best-effort logging and counter update: never fail verification if telemetry errors.
        try {
          await Promise.allSettled([
            db.putLog(logItem),
            db.bumpVerifyCount(cert.certId),
          ]);
        } catch {
          // Swallow telemetry errors intentionally.
        }

        const responseBody = {
          result,
          fileMatch,
          certificate: {
            certId: cert.certId,
            holder: maskName(cert.recipientName),
            title: cert.title,
            eventName: cert.eventName,
            issuer: issuer?.name || "Unknown issuer",
            issueDate: cert.issueDate,
            attendanceVerified: cert.source === "CHECKIN",
          },
          checkedAt,
        };

        if (result === "REVOKED") {
          responseBody.revokedAt = cert.revokedAt || null;
          responseBody.revokedReason = cert.revokedReason || "";
        }

        return jsonResponse(200, responseBody);
      }

      return jsonResponse(404, { error: "Not found" });
    } catch (err) {
      console.error("verify-api error:", err);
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
  const TABLE_LOGS = process.env.TABLE_LOGS;
  const KMS_KEY_ID = process.env.KMS_KEY_ID;

  const ddbClient = new DynamoDBClient({});
  const docClient = DynamoDBDocumentClient.from(ddbClient);
  const kmsClient = new KMSClient({});
  const signer = createKmsSigner({ kmsClient, keyId: KMS_KEY_ID });

  const db = {
    async getCertificate(certId) {
      const res = await docClient.send(
        new GetCommand({
          TableName: TABLE_CERTS,
          Key: { certId },
        }),
      );
      return res.Item || null;
    },

    async getIssuer(issuerId) {
      const res = await docClient.send(
        new GetCommand({
          TableName: TABLE_ISSUERS,
          Key: { issuerId },
        }),
      );
      return res.Item || null;
    },

    async putLog(logItem) {
      await docClient.send(
        new PutCommand({
          TableName: TABLE_LOGS,
          Item: logItem,
        }),
      );
    },

    async bumpVerifyCount(certId) {
      await docClient.send(
        new UpdateCommand({
          TableName: TABLE_CERTS,
          Key: { certId },
          UpdateExpression: "ADD verifyCount :one",
          ExpressionAttributeValues: { ":one": 1 },
        }),
      );
    },
  };

  cachedRealHandler = createHandler({ db, signer });
  return cachedRealHandler;
}

export const handler = async (event, context) =>
  getRealHandler()(event, context);
