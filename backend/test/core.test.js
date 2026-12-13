import crypto from "node:crypto";
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  CERT_ID_REGEX,
  canonicalize,
  makeCertId,
  maskName,
  normalizeCertId,
  sha256Hex,
  validateBatchMeta,
  validateRow,
} from "../shared/canonical.js";
import {
  createKmsSigner,
  createLocalSigner,
  verifySignature,
} from "../shared/signer.js";

describe("canonicalize", () => {
  const baseRecord = {
    certId: "RP-7K2M9QX4TB3H",
    issuerId: "issuer-sub-123",
    recipientName: "Ananya Sharma",
    title: "Certificate of Participation",
    eventName: "AWS CodeQuest 2026",
    role: "Participant",
    issueDate: "2026-12-13",
    pdfSha256: "a".repeat(64),
  };

  it("is deterministic regardless of input object key order and ignores extra fields", () => {
    const s1 = canonicalize(baseRecord);
    const reorderedWithExtras = {
      status: "REVOKED",
      recipientEmail: "ananya@example.com",
      pdfSha256: baseRecord.pdfSha256,
      issueDate: baseRecord.issueDate,
      role: baseRecord.role,
      eventName: baseRecord.eventName,
      title: baseRecord.title,
      recipientName: baseRecord.recipientName,
      issuerId: baseRecord.issuerId,
      certId: baseRecord.certId,
    };
    const s2 = canonicalize(reorderedWithExtras);
    assert.equal(s1, s2);

    const parsedKeys = Object.keys(JSON.parse(s1));
    assert.deepEqual(parsedKeys, [
      "v",
      "certId",
      "issuerId",
      "recipientName",
      "title",
      "eventName",
      "role",
      "issueDate",
      "pdfSha256",
    ]);
  });

  it("changes output when any signed field changes", () => {
    const s1 = canonicalize(baseRecord);
    const s2 = canonicalize({ ...baseRecord, recipientName: "Ananya Verma" });
    assert.notEqual(s1, s2);
  });
});

describe("makeCertId and normalizeCertId", () => {
  it("generates unique IDs matching CERT_ID_REGEX", () => {
    const seen = new Set();
    for (let i = 0; i < 1000; i += 1) {
      const id = makeCertId();
      assert.match(id, CERT_ID_REGEX);
      seen.add(id);
    }
    assert.equal(seen.size, 1000);
  });

  it("normalizes lowercase/spaced IDs and rejects invalid ones", () => {
    assert.equal(normalizeCertId("  rp-7k2m9qx4tb3h "), "RP-7K2M9QX4TB3H");
    assert.equal(normalizeCertId("RP- 7K2M9QX4TB3H"), "RP-7K2M9QX4TB3H");
    assert.equal(normalizeCertId("RP\u2013 7K2M9QX4TB3H"), "RP-7K2M9QX4TB3H");
    assert.equal(normalizeCertId("RP-7K2M9QX4TB3I"), null); // I excluded in Crockford
    assert.equal(normalizeCertId("RP-7K2M9QX4TB3L"), null); // L excluded
    assert.equal(normalizeCertId("RP-7K2M9QX4TB3O"), null); // O excluded
    assert.equal(normalizeCertId("RP-7K2M9QX4TB3U"), null); // U excluded
    assert.equal(normalizeCertId("RP-SHORT"), null);
    assert.equal(normalizeCertId(null), null);
  });
});

describe("maskName", () => {
  it("masks multi-word, single-word, and spaced names", () => {
    assert.equal(maskName("Ananya Sharma"), "Ananya S.");
    assert.equal(maskName("Rahul Kumar Das"), "Rahul D.");
    assert.equal(maskName("  Rahul   Kumar   Das  "), "Rahul D.");
    assert.equal(maskName("  Ananya  "), "A***");
    assert.equal(maskName("   "), "");
  });
});

describe("sha256Hex", () => {
  it("hashes strings and buffers to lowercase 64-char hex", () => {
    const fromStr = sha256Hex("real-paper");
    const fromBuf = sha256Hex(Buffer.from("real-paper", "utf8"));
    assert.equal(fromStr, fromBuf);
    assert.match(fromStr, /^[0-9a-f]{64}$/);
  });
});

describe("validateRow", () => {
  it("accepts valid rows and cleans whitespace/defaults", () => {
    const res1 = validateRow({
      name: "  Ananya   Sharma ",
      email: "  ANANYA@Example.COM ",
      role: "  Winner  ",
    });
    assert.equal(res1.ok, true);
    assert.deepEqual(res1.value, {
      name: "Ananya Sharma",
      email: "ananya@example.com",
      role: "Winner",
    });

    const res2 = validateRow({ name: "O'Connor-Smith Jr." });
    assert.equal(res2.ok, true);
    assert.deepEqual(res2.value, {
      name: "O'Connor-Smith Jr.",
      email: "",
      role: "Participant",
    });
  });

  it("rejects empty name, 200-char name, Hindi/emoji chars, and bad email", () => {
    assert.equal(validateRow({ name: "   " }).ok, false);
    assert.equal(validateRow({ name: "A".repeat(200) }).ok, false);
    assert.equal(validateRow({ name: "अनन्या शर्मा" }).ok, false);
    assert.equal(validateRow({ name: "Ananya 🎓" }).ok, false);
    assert.equal(validateRow({ name: "..." }).ok, false);
    assert.equal(
      validateRow({ name: "Ananya Sharma", email: "not-an-email" }).ok,
      false,
    );
  });
});

describe("validateBatchMeta", () => {
  it("accepts valid metadata and rejects invalid dates or lengths", () => {
    const ok = validateBatchMeta({
      eventName: "  AWS CodeQuest 2026 ",
      title: "Certificate of Participation",
      issueDate: "2026-12-13",
      batchId: "batch-01",
    });
    assert.equal(ok.ok, true);
    assert.equal(ok.value.eventName, "AWS CodeQuest 2026");

    assert.equal(
      validateBatchMeta({
        eventName: "Hi",
        title: "Certificate",
        issueDate: "2026-12-13",
        batchId: "b1",
      }).ok,
      false,
    );
    assert.equal(
      validateBatchMeta({
        eventName: "AWS CodeQuest",
        title: "Certificate",
        issueDate: "2026-02-30",
        batchId: "b1",
      }).ok,
      false,
    );
    assert.equal(
      validateBatchMeta({
        eventName: "AWS CodeQuest",
        title: "Certificate",
        issueDate: "2026-12-13",
        batchId: "",
      }).ok,
      false,
    );
  });
});

describe("signer and verifySignature", () => {
  const sampleCanonical = canonicalize({
    certId: "RP-7K2M9QX4TB3H",
    issuerId: "issuer-1",
    recipientName: "Ananya Sharma",
    title: "Certificate of Participation",
    eventName: "AWS CodeQuest 2026",
    role: "Participant",
    issueDate: "2026-12-13",
    pdfSha256: "b".repeat(64),
  });

  it("signs and verifies with createLocalSigner and rejects tampering", async () => {
    const signer = createLocalSigner();
    const pem = await signer.getPublicKeyPem();
    const sig = await signer.sign(sampleCanonical);

    assert.match(pem, /^-----BEGIN PUBLIC KEY-----/);
    assert.equal(verifySignature(sampleCanonical, sig, pem), true);

    // Modify one character of the canonical string
    const tampered = `${sampleCanonical.slice(0, -2)}X}`;
    assert.equal(verifySignature(tampered, sig, pem), false);

    // Modify the signature
    const badSig = `${sig.slice(0, -2)}${sig.endsWith("AA") ? "BB" : "AA"}`;
    assert.equal(verifySignature(sampleCanonical, badSig, pem), false);

    // Garbage inputs must never throw
    assert.equal(verifySignature(sampleCanonical, "not-valid-b64!!!", pem), false);
    assert.equal(verifySignature(sampleCanonical, "", pem), false);
    assert.equal(verifySignature(sampleCanonical, sig, "bad-pem"), false);
  });

  it("createKmsSigner uses DIGEST ECDSA_SHA_256 and caches public key", async () => {
    const { publicKey, privateKey } = crypto.generateKeyPairSync("ec", {
      namedCurve: "prime256v1",
    });
    const spkiDer = publicKey.export({ format: "der", type: "spki" });

    let signCalls = 0;
    let getPubCalls = 0;
    const fakeKmsClient = {
      async send(command) {
        if (command.constructor.name === "SignCommand") {
          signCalls += 1;
          assert.equal(command.input.KeyId, "alias/realpaper-signing");
          assert.equal(command.input.MessageType, "DIGEST");
          assert.equal(command.input.SigningAlgorithm, "ECDSA_SHA_256");
          const sig = crypto.sign("sha256", Buffer.from(sampleCanonical, "utf8"), {
            key: privateKey,
            dsaEncoding: "der",
          });
          return { Signature: sig };
        }
        if (command.constructor.name === "GetPublicKeyCommand") {
          getPubCalls += 1;
          return { PublicKey: spkiDer };
        }
        throw new Error(`Unexpected command: ${command.constructor.name}`);
      },
    };

    const kmsSigner = createKmsSigner({
      kmsClient: fakeKmsClient,
      keyId: "alias/realpaper-signing",
    });

    const sig = await kmsSigner.sign(sampleCanonical);
    const pem1 = await kmsSigner.getPublicKeyPem();
    const pem2 = await kmsSigner.getPublicKeyPem();

    assert.equal(signCalls, 1);
    assert.equal(getPubCalls, 1);
    assert.equal(pem1, pem2);
    assert.equal(verifySignature(sampleCanonical, sig, pem1), true);
  });
});
