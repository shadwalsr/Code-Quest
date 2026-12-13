import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { canonicalize, sha256Hex } from "../shared/canonical.js";
import { createLocalSigner, verifySignature } from "../shared/signer.js";
import { createHandler as createIssuerHandler } from "../issuer-api/index.js";
import { createHandler as createVerifyHandler } from "../verify-api/index.js";
import { createFakeDb, createFakeS3 } from "./helpers.js";

function makeIssuerEvent(
  method,
  rawPath,
  { sub = "issuer-1", groups = ["issuers"], body, pathParameters } = {},
) {
  return {
    rawPath,
    requestContext: {
      http: { method },
      authorizer:
        sub === null
          ? undefined
          : {
              jwt: {
                claims: {
                  sub,
                  ...(groups !== undefined ? { "cognito:groups": groups } : {}),
                },
              },
            },
    },
    pathParameters,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  };
}

describe("issuer-api handler", () => {
  const fixedNow = () => new Date("2026-12-13T15:00:00.000Z");

  function setup({ enableDemoTools = true } = {}) {
    const db = createFakeDb();
    const s3 = createFakeS3();
    const signer = createLocalSigner();
    db.issuers.set("issuer-1", {
      issuerId: "issuer-1",
      name: "AWS Student Builder Group, KIIT",
      status: "APPROVED",
    });
    db.issuers.set("issuer-2", {
      issuerId: "issuer-2",
      name: "Robotics Club",
      status: "APPROVED",
    });
    db.issuers.set("issuer-pending", {
      issuerId: "issuer-pending",
      name: "Pending Club",
      status: "PENDING",
    });

    const issuerHandler = createIssuerHandler({
      db,
      s3,
      signer,
      now: fixedNow,
      publicBaseUrl: "https://realpaper.example.com",
      keyId: "alias/realpaper-signing",
      enableDemoTools,
    });
    const verifyHandler = createVerifyHandler({ db, signer, now: fixedNow });

    return { db, s3, signer, issuerHandler, verifyHandler };
  }

  it("enforces JWT, group membership, and APPROVED issuer status", async () => {
    const { issuerHandler } = setup();

    const noAuth = await issuerHandler(
      makeIssuerEvent("GET", "/issuer/certificates", { sub: null }),
    );
    assert.equal(noAuth.statusCode, 401);

    const wrongGroupArray = await issuerHandler(
      makeIssuerEvent("GET", "/issuer/certificates", { groups: ["holders"] }),
    );
    assert.equal(wrongGroupArray.statusCode, 403);

    const wrongGroupString = await issuerHandler(
      makeIssuerEvent("GET", "/issuer/certificates", { groups: "[holders]" }),
    );
    assert.equal(wrongGroupString.statusCode, 403);

    const missingIssuer = await issuerHandler(
      makeIssuerEvent("GET", "/issuer/certificates", { sub: "unknown-sub" }),
    );
    assert.equal(missingIssuer.statusCode, 403);

    const pendingIssuer = await issuerHandler(
      makeIssuerEvent("GET", "/issuer/certificates", { sub: "issuer-pending" }),
    );
    assert.equal(pendingIssuer.statusCode, 403);

    // Stringified Cognito group "[issuers]" must be accepted
    const bracketedGroupOk = await issuerHandler(
      makeIssuerEvent("GET", "/issuer/certificates", { groups: "[issuers]" }),
    );
    assert.equal(bracketedGroupOk.statusCode, 200);
  });

  it("issues 3 rows, stores PDFs + signed DynamoDB records, ignores spoofed issuerId", async () => {
    const { db, s3, signer, issuerHandler } = setup();
    const pem = await signer.getPublicKeyPem();

    const res = await issuerHandler(
      makeIssuerEvent("POST", "/issuer/certificates", {
        body: {
          issuerId: "attacker-spoofed-id",
          eventName: "AWS CodeQuest 2026",
          title: "Certificate of Participation",
          issueDate: "2026-12-13",
          batchId: "batch-happy",
          rows: [
            { name: "Ananya Sharma", email: "ananya@example.com", role: "Winner" },
            { name: "Rahul Kumar Das", role: "Participant" },
            { name: "Priya Nair", email: "priya@example.com" },
          ],
        },
      }),
    );

    assert.equal(res.statusCode, 200);
    assert.equal(res.headers["cache-control"], "no-store");
    const { results } = JSON.parse(res.body);
    assert.equal(results.length, 3);
    assert.equal(db.certificates.size, 3);
    assert.equal(s3.objects.size, 3);

    for (const r of results) {
      assert.equal(r.ok, true);
      const record = db.certificates.get(r.certId);
      assert.equal(record.issuerId, "issuer-1"); // never attacker-spoofed-id

      const s3Bytes = s3.objects.get(record.pdfKey);
      const returnedBytes = Buffer.from(r.pdfBase64, "base64");
      assert.equal(record.pdfSha256, sha256Hex(s3Bytes));
      assert.equal(record.pdfSha256, sha256Hex(returnedBytes));
      assert.equal(verifySignature(canonicalize(record), record.signature, pem), true);
    }
  });

  it("fails only invalid rows in a mixed batch and rejects >10 rows", async () => {
    const { db, issuerHandler } = setup();

    const mixedRes = await issuerHandler(
      makeIssuerEvent("POST", "/issuer/certificates", {
        body: {
          eventName: "AWS CodeQuest 2026",
          title: "Certificate of Participation",
          issueDate: "2026-12-13",
          batchId: "batch-mixed",
          rows: [
            { name: "Ananya Sharma", role: "Participant" },
            { name: "Bad 😊 Name", role: "Participant" },
            { name: "Vikram Sen", email: "bad-email" },
          ],
        },
      }),
    );
    assert.equal(mixedRes.statusCode, 200);
    const { results } = JSON.parse(mixedRes.body);
    assert.equal(results[0].ok, true);
    assert.equal(results[1].ok, false);
    assert.equal(results[2].ok, false);
    assert.equal(db.certificates.size, 1);

    const elevenRows = Array.from({ length: 11 }, (_, i) => ({
      name: `Student ${i + 1}`,
    }));
    const tooManyRes = await issuerHandler(
      makeIssuerEvent("POST", "/issuer/certificates", {
        body: {
          eventName: "AWS CodeQuest 2026",
          title: "Certificate of Participation",
          issueDate: "2026-12-13",
          batchId: "batch-11",
          rows: elevenRows,
        },
      }),
    );
    assert.equal(tooManyRes.statusCode, 400);
  });

  it("lists only own certificates, handles revoke (404/409/200) and download (404/200)", async () => {
    const { issuerHandler } = setup();

    const issue1 = await issuerHandler(
      makeIssuerEvent("POST", "/issuer/certificates", {
        sub: "issuer-1",
        body: {
          eventName: "Event One",
          title: "Certificate",
          issueDate: "2026-12-13",
          batchId: "b1",
          rows: [{ name: "Alice Roy" }],
        },
      }),
    );
    const cert1 = JSON.parse(issue1.body).results[0].certId;

    const issue2 = await issuerHandler(
      makeIssuerEvent("POST", "/issuer/certificates", {
        sub: "issuer-2",
        body: {
          eventName: "Event Two",
          title: "Certificate",
          issueDate: "2026-12-13",
          batchId: "b2",
          rows: [{ name: "Bob Paul" }],
        },
      }),
    );
    const cert2 = JSON.parse(issue2.body).results[0].certId;

    // Listing for issuer-1 only returns cert1 and never includes signature
    const listRes = await issuerHandler(
      makeIssuerEvent("GET", "/issuer/certificates", { sub: "issuer-1" }),
    );
    const listBody = JSON.parse(listRes.body);
    assert.equal(listBody.items.length, 1);
    assert.equal(listBody.items[0].certId, cert1);
    assert.equal(listBody.items[0].signature, undefined);

    // Download own cert -> 200; other issuer's cert -> 404
    const dlOwn = await issuerHandler(
      makeIssuerEvent("GET", `/issuer/certificates/${cert1}/download`, {
        sub: "issuer-1",
        pathParameters: { certId: cert1 },
      }),
    );
    assert.equal(dlOwn.statusCode, 200);
    assert.match(JSON.parse(dlOwn.body).url, /^https:\/\//);

    const dlOther = await issuerHandler(
      makeIssuerEvent("GET", `/issuer/certificates/${cert2}/download`, {
        sub: "issuer-1",
        pathParameters: { certId: cert2 },
      }),
    );
    assert.equal(dlOther.statusCode, 404);

    // Revoke other issuer's cert -> 404
    const revOther = await issuerHandler(
      makeIssuerEvent("POST", `/issuer/certificates/${cert2}/revoke`, {
        sub: "issuer-1",
        pathParameters: { certId: cert2 },
        body: { reason: "Not mine" },
      }),
    );
    assert.equal(revOther.statusCode, 404);

    // Revoke own cert -> 200, then second revoke -> 409
    const revOwn = await issuerHandler(
      makeIssuerEvent("POST", `/issuer/certificates/${cert1}/revoke`, {
        sub: "issuer-1",
        pathParameters: { certId: cert1 },
        body: { reason: "Name misspelled" },
      }),
    );
    assert.equal(revOwn.statusCode, 200);
    assert.deepEqual(JSON.parse(revOwn.body), { ok: true });

    const revAgain = await issuerHandler(
      makeIssuerEvent("POST", `/issuer/certificates/${cert1}/revoke`, {
        sub: "issuer-1",
        pathParameters: { certId: cert1 },
        body: { reason: "Repeat revoke" },
      }),
    );
    assert.equal(revAgain.statusCode, 409);
  });

  it("integrates end-to-end with verify-api (VALID -> PDF match -> REVOKED)", async () => {
    const { issuerHandler, verifyHandler } = setup();

    const issueRes = await issuerHandler(
      makeIssuerEvent("POST", "/issuer/certificates", {
        body: {
          eventName: "AWS CodeQuest 2026",
          title: "Certificate of Merit",
          issueDate: "2026-12-13",
          batchId: "batch-e2e",
          rows: [{ name: "Meera Krishnan", role: "First Place" }],
        },
      }),
    );
    const issued = JSON.parse(issueRes.body).results[0];
    const pdfHash = sha256Hex(Buffer.from(issued.pdfBase64, "base64"));

    // Verify by ID + exact PDF hash
    const v1 = await verifyHandler({
      rawPath: `/verify/${issued.certId}`,
      requestContext: { http: { method: "GET" } },
      pathParameters: { certId: issued.certId },
      queryStringParameters: { sha256: pdfHash },
    });
    const v1Body = JSON.parse(v1.body);
    assert.equal(v1Body.result, "VALID");
    assert.equal(v1Body.fileMatch, true);
    assert.equal(v1Body.certificate.holder, "Meera K.");
    assert.equal(v1Body.certificate.issuer, "AWS Student Builder Group, KIIT");

    // Revoke and verify again
    await issuerHandler(
      makeIssuerEvent("POST", `/issuer/certificates/${issued.certId}/revoke`, {
        pathParameters: { certId: issued.certId },
        body: { reason: "Demo revocation" },
      }),
    );
    const v2 = await verifyHandler({
      rawPath: `/verify/${issued.certId}`,
      requestContext: { http: { method: "GET" } },
      pathParameters: { certId: issued.certId },
    });
    const v2Body = JSON.parse(v2.body);
    assert.equal(v2Body.result, "REVOKED");
    assert.equal(v2Body.revokedReason, "Demo revocation");
  });

  it("handles Module A alerts, dismiss, scans (without lat/lon), and demo simulate", async () => {
    const { db, issuerHandler } = setup({ enableDemoTools: true });

    const i1 = await issuerHandler(
      makeIssuerEvent("POST", "/issuer/certificates", {
        sub: "issuer-1",
        body: {
          eventName: "Event One",
          title: "Certificate",
          issueDate: "2026-12-13",
          batchId: "b1",
          rows: [{ name: "Alice Roy" }],
        },
      }),
    );
    const cert1 = JSON.parse(i1.body).results[0].certId;

    const i2 = await issuerHandler(
      makeIssuerEvent("POST", "/issuer/certificates", {
        sub: "issuer-2",
        body: {
          eventName: "Event Two",
          title: "Certificate",
          issueDate: "2026-12-13",
          batchId: "b2",
          rows: [{ name: "Bob Paul" }],
        },
      }),
    );
    const cert2 = JSON.parse(i2.body).results[0].certId;

    db.alerts.push(
      {
        issuerId: "issuer-1",
        alertId: "1765630000000-aa11",
        certId: cert1,
        rule: "MULTI_CITY",
        summary: "Scanned in 4 cities",
        details: {},
        status: "OPEN",
        createdAt: "2026-12-13T15:00:00.000Z",
      },
      {
        issuerId: "issuer-2",
        alertId: "1765630000000-bb22",
        certId: cert2,
        rule: "BURST",
        summary: "30 scans",
        details: {},
        status: "OPEN",
        createdAt: "2026-12-13T15:00:00.000Z",
      },
    );

    // Alerts scoped to caller
    const a1 = await issuerHandler(
      makeIssuerEvent("GET", "/issuer/alerts", { sub: "issuer-1" }),
    );
    assert.equal(JSON.parse(a1.body).items.length, 1);
    assert.equal(JSON.parse(a1.body).items[0].alertId, "1765630000000-aa11");

    // Dismissing another issuer's alert -> 404
    const dForeign = await issuerHandler(
      makeIssuerEvent("POST", "/issuer/alerts/1765630000000-bb22/dismiss", {
        sub: "issuer-1",
        pathParameters: { alertId: "1765630000000-bb22" },
      }),
    );
    assert.equal(dForeign.statusCode, 404);

    // Dismissing own alert -> 200 and moves to DISMISSED
    const dOwn = await issuerHandler(
      makeIssuerEvent("POST", "/issuer/alerts/1765630000000-aa11/dismiss", {
        sub: "issuer-1",
        pathParameters: { alertId: "1765630000000-aa11" },
      }),
    );
    assert.equal(dOwn.statusCode, 200);

    // Simulate scans for own cert -> 4 synthetic scans; foreign cert -> 404
    const simForeign = await issuerHandler(
      makeIssuerEvent("POST", "/issuer/demo/simulate-scans", {
        sub: "issuer-1",
        body: { certId: cert2 },
      }),
    );
    assert.equal(simForeign.statusCode, 404);

    const simOwn = await issuerHandler(
      makeIssuerEvent("POST", "/issuer/demo/simulate-scans", {
        sub: "issuer-1",
        body: { certId: cert1 },
      }),
    );
    assert.equal(simOwn.statusCode, 200);
    assert.deepEqual(JSON.parse(simOwn.body), { ok: true, inserted: 4 });

    // Scans response strips #suffix and omits lat/lon; foreign cert -> 404
    const scansForeign = await issuerHandler(
      makeIssuerEvent("GET", `/issuer/certificates/${cert2}/scans`, {
        sub: "issuer-1",
        pathParameters: { certId: cert2 },
      }),
    );
    assert.equal(scansForeign.statusCode, 404);

    const scansOwn = await issuerHandler(
      makeIssuerEvent("GET", `/issuer/certificates/${cert1}/scans`, {
        sub: "issuer-1",
        pathParameters: { certId: cert1 },
      }),
    );
    const scanItems = JSON.parse(scansOwn.body).items;
    assert.equal(scanItems.length, 4);
    assert.equal(scanItems[0].ts.includes("#"), false);
    assert.equal(scanItems[0].lat, undefined);
    assert.equal(scanItems[0].lon, undefined);
    assert.equal(scanItems[0].synthetic, true);

    // Demo flag off -> 404
    const { issuerHandler: prodHandler } = setup({ enableDemoTools: false });
    const simOff = await prodHandler(
      makeIssuerEvent("POST", "/issuer/demo/simulate-scans", {
        sub: "issuer-1",
        body: { certId: cert1 },
      }),
    );
    assert.equal(simOff.statusCode, 404);
  });
});
