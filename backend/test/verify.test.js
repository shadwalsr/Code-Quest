import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { haversineKm, parseViewerLocation } from "../shared/geo.js";
import { createLocalSigner } from "../shared/signer.js";
import { createHandler } from "../verify-api/index.js";
import { createFakeDb, makeSignedRecord } from "./helpers.js";

function makeVerifyEvent(certId, { query, headers } = {}) {
  return {
    rawPath: `/verify/${certId}`,
    requestContext: { http: { method: "GET" } },
    pathParameters: { certId },
    queryStringParameters: query || undefined,
    headers: headers || {},
  };
}

describe("geo helpers", () => {
  it("computes haversineKm accurately for Delhi-Mumbai and identical points", () => {
    const delhiToMumbai = haversineKm(28.6139, 77.209, 19.076, 72.8777);
    assert.ok(Math.abs(delhiToMumbai - 1150) <= 30, `Got ${delhiToMumbai}`);
    assert.equal(haversineKm(28.6139, 77.209, 28.6139, 77.209), 0);
  });

  it("parses CloudFront viewer location headers and falls back safely when missing", () => {
    const loc = parseViewerLocation({
      "CloudFront-Viewer-City": "New%20Delhi",
      "CloudFront-Viewer-Country": "IN",
      "CloudFront-Viewer-Country-Region-Name": "National%20Capital%20Territory",
      "CloudFront-Viewer-Latitude": "28.6139",
      "CloudFront-Viewer-Longitude": "77.2090",
    });
    assert.deepEqual(loc, {
      city: "New Delhi",
      country: "IN",
      region: "National Capital Territory",
      lat: 28.6139,
      lon: 77.209,
    });

    assert.deepEqual(parseViewerLocation({}), {
      city: "Unknown",
      country: "Unknown",
      region: "Unknown",
      lat: null,
      lon: null,
    });

    assert.deepEqual(
      parseViewerLocation({
        "cloudfront-viewer-city": "%E0%A4%A", // malformed percent encoding
        "cloudfront-viewer-latitude": "not-a-number",
        "cloudfront-viewer-longitude": "999",
      }),
      {
        city: "%E0%A4%A",
        country: "Unknown",
        region: "Unknown",
        lat: null,
        lon: null,
      },
    );
  });
});

describe("verify-api handler", () => {
  const fixedNow = () => new Date("2026-12-13T14:02:11.000Z");

  it("returns PEM public key on GET /public-key", async () => {
    const signer = createLocalSigner();
    const db = createFakeDb();
    const handler = createHandler({ db, signer, now: fixedNow });

    const res = await handler({
      rawPath: "/public-key",
      requestContext: { http: { method: "GET" } },
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.headers["content-type"], "application/json");
    assert.equal(res.headers["cache-control"], "no-store");
    const body = JSON.parse(res.body);
    assert.equal(body.alg, "ECDSA_SHA_256");
    assert.match(body.pem, /^-----BEGIN PUBLIC KEY-----/);
  });

  it("returns VALID with masked holder, privacy rules, and writes VerificationLogs", async () => {
    const signer = createLocalSigner();
    const db = createFakeDb();
    db.issuers.set("issuer-sub-1", {
      issuerId: "issuer-sub-1",
      name: "AWS Student Builder Group, KIIT",
      status: "APPROVED",
    });
    const cert = await makeSignedRecord({ signer });
    db.certificates.set(cert.certId, cert);

    const handler = createHandler({ db, signer, now: fixedNow });
    const res = await handler(
      makeVerifyEvent(cert.certId.toLowerCase(), {
        headers: {
          "cloudfront-viewer-city": "Bhubaneswar",
          "cloudfront-viewer-country": "IN",
          "cloudfront-viewer-country-region-name": "Odisha",
          "cloudfront-viewer-latitude": "20.2961",
          "cloudfront-viewer-longitude": "85.8245",
          "x-forwarded-for": "203.0.113.5",
          "user-agent": "SecretBrowser/1.0",
        },
      }),
    );

    assert.equal(res.statusCode, 200);
    const body = JSON.parse(res.body);
    assert.equal(body.result, "VALID");
    assert.equal(body.fileMatch, null);
    assert.equal(body.checkedAt, "2026-12-13T14:02:11.000Z");
    assert.deepEqual(body.certificate, {
      certId: cert.certId,
      holder: "Ananya S.",
      title: "Certificate of Participation",
      eventName: "AWS CodeQuest 2026",
      issuer: "AWS Student Builder Group, KIIT",
      issueDate: "2026-12-13",
      attendanceVerified: false,
    });

    // Ensure sensitive/internal/location fields never leak in response
    const serialized = JSON.stringify(body);
    assert.equal(serialized.includes("ananya@example.com"), false);
    assert.equal(serialized.includes("Ananya Sharma"), false);
    assert.equal(serialized.includes(cert.signature), false);
    assert.equal(serialized.includes("issuer-sub-1"), false);
    assert.equal(serialized.includes("lat"), false);
    assert.equal(serialized.includes("lon"), false);

    // Ensure VerificationLogs captured location, issuerId, and NO IP/UA
    assert.equal(db.logs.length, 1);
    const log = db.logs[0];
    assert.equal(log.certId, cert.certId);
    assert.equal(log.issuerId, "issuer-sub-1");
    assert.equal(log.result, "VALID");
    assert.equal(log.method, "id");
    assert.equal(log.city, "Bhubaneswar");
    assert.equal(log.country, "IN");
    assert.equal(log.region, "Odisha");
    assert.equal(log.lat, 20.2961);
    assert.equal(log.lon, 85.8245);
    assert.equal(log.synthetic, false);
    assert.match(log.ts, /^2026-12-13T14:02:11\.000Z#[0-9a-f]{4}$/);
    assert.equal(log.ip, undefined);
    assert.equal(log.userAgent, undefined);
    assert.equal(db.certificates.get(cert.certId).verifyCount, 1);
  });

  it("sets attendanceVerified true when certificate source is CHECKIN", async () => {
    const signer = createLocalSigner();
    const db = createFakeDb();
    const cert = await makeSignedRecord({
      signer,
      overrides: { source: "CHECKIN" },
    });
    db.certificates.set(cert.certId, cert);

    const handler = createHandler({ db, signer, now: fixedNow });
    const res = await handler(makeVerifyEvent(cert.certId));
    const body = JSON.parse(res.body);
    assert.equal(body.result, "VALID");
    assert.equal(body.certificate.attendanceVerified, true);
  });

  it("returns NOT_FOUND for unknown or malformed IDs and writes no log", async () => {
    const signer = createLocalSigner();
    const db = createFakeDb();
    const handler = createHandler({ db, signer, now: fixedNow });

    const res1 = await handler(makeVerifyEvent("RP-000000000000"));
    assert.equal(res1.statusCode, 200);
    assert.equal(JSON.parse(res1.body).result, "NOT_FOUND");
    assert.equal(JSON.parse(res1.body).certificate, undefined);

    const res2 = await handler(makeVerifyEvent("BAD-ID"));
    assert.equal(res2.statusCode, 200);
    assert.equal(JSON.parse(res2.body).result, "NOT_FOUND");

    assert.equal(db.logs.length, 0);
  });

  it("detects RECORD_TAMPERED and does not let REVOKED hide tampering", async () => {
    const signer = createLocalSigner();
    const db = createFakeDb();
    const cert = await makeSignedRecord({
      signer,
      overrides: {
        status: "REVOKED",
        revokedAt: "2026-12-13T12:00:00.000Z",
        revokedReason: "Issued by mistake",
      },
    });
    // Tamper recipientName after signing
    cert.recipientName = "Eve Hacker";
    db.certificates.set(cert.certId, cert);

    const handler = createHandler({ db, signer, now: fixedNow });
    const res = await handler(makeVerifyEvent(cert.certId));
    const body = JSON.parse(res.body);
    assert.equal(body.result, "RECORD_TAMPERED");
    assert.equal(db.logs.length, 1);
    assert.equal(db.logs[0].result, "RECORD_TAMPERED");
  });

  it("handles DOCUMENT_ALTERED, matching sha256, and 400 on malformed sha256", async () => {
    const signer = createLocalSigner();
    const db = createFakeDb();
    const cert = await makeSignedRecord({ signer });
    db.certificates.set(cert.certId, cert);

    const handler = createHandler({ db, signer, now: fixedNow });

    const badQueryRes = await handler(
      makeVerifyEvent(cert.certId, { query: { sha256: "xyz" } }),
    );
    assert.equal(badQueryRes.statusCode, 400);

    const alteredRes = await handler(
      makeVerifyEvent(cert.certId, { query: { sha256: "f".repeat(64) } }),
    );
    const alteredBody = JSON.parse(alteredRes.body);
    assert.equal(alteredBody.result, "DOCUMENT_ALTERED");
    assert.equal(alteredBody.fileMatch, false);
    assert.equal(db.logs.at(-1).result, "DOCUMENT_ALTERED");
    assert.equal(db.logs.at(-1).method, "file");

    const matchRes = await handler(
      makeVerifyEvent(cert.certId, {
        query: { sha256: cert.pdfSha256.toUpperCase() },
      }),
    );
    const matchBody = JSON.parse(matchRes.body);
    assert.equal(matchBody.result, "VALID");
    assert.equal(matchBody.fileMatch, true);
  });

  it("returns REVOKED with reason and still logs the check", async () => {
    const signer = createLocalSigner();
    const db = createFakeDb();
    const cert = await makeSignedRecord({
      signer,
      overrides: {
        status: "REVOKED",
        revokedAt: "2026-12-13T13:00:00.000Z",
        revokedReason: "Duplicate entry",
      },
    });
    db.certificates.set(cert.certId, cert);

    const handler = createHandler({ db, signer, now: fixedNow });
    const res = await handler(makeVerifyEvent(cert.certId));
    const body = JSON.parse(res.body);
    assert.equal(body.result, "REVOKED");
    assert.equal(body.revokedAt, "2026-12-13T13:00:00.000Z");
    assert.equal(body.revokedReason, "Duplicate entry");
    assert.equal(db.logs.length, 1);
    assert.equal(db.logs[0].result, "REVOKED");
  });

  it("never breaks verification when logging or verifyCount update fails", async () => {
    const signer = createLocalSigner();
    const db = createFakeDb();
    const cert = await makeSignedRecord({ signer });
    db.certificates.set(cert.certId, cert);
    db.putLog = async () => {
      throw new Error("DynamoDB throttled");
    };
    db.bumpVerifyCount = async () => {
      throw new Error("Update failed");
    };

    const handler = createHandler({ db, signer, now: fixedNow });
    const res = await handler(makeVerifyEvent(cert.certId));
    assert.equal(res.statusCode, 200);
    assert.equal(JSON.parse(res.body).result, "VALID");
  });

  it("returns 404 for unknown routes", async () => {
    const handler = createHandler({
      db: createFakeDb(),
      signer: createLocalSigner(),
      now: fixedNow,
    });
    const res = await handler({
      rawPath: "/unknown",
      requestContext: { http: { method: "GET" } },
    });
    assert.equal(res.statusCode, 404);
  });
});
