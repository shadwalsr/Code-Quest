import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { sha256Hex } from "../shared/canonical.js";
import { makeCertificatePdf } from "../issuer-api/pdf.js";

describe("makeCertificatePdf", () => {
  const sampleInput = {
    certId: "RP-7K2M9QX4TB3H",
    recipientName: "Ananya Sharma",
    title: "Certificate of Participation",
    eventName: "AWS CodeQuest 2026",
    role: "Participant",
    issueDate: "2026-12-13",
    issuerName: "AWS Student Builder Group, KIIT",
    verifyUrl: "https://example.com/v/RP-7K2M9QX4TB3H",
  };

  it("returns valid %PDF bytes and identical sha256 across calls", async () => {
    const pdf1 = await makeCertificatePdf(sampleInput);
    assert.ok(pdf1 instanceof Uint8Array);
    assert.equal(Buffer.from(pdf1.slice(0, 4)).toString("ascii"), "%PDF");

    await new Promise((resolve) => setTimeout(resolve, 15));
    const pdf2 = await makeCertificatePdf(sampleInput);
    assert.equal(sha256Hex(pdf1), sha256Hex(pdf2));
  });

  it("handles an 80-character recipient name and long event name without throwing", async () => {
    const longName = "A".repeat(39) + " " + "B".repeat(40); // 80 chars
    const longEvent = "AWS CodeQuest 2026 National Inter-University Cloud Innovation Challenge";
    const pdf = await makeCertificatePdf({
      ...sampleInput,
      recipientName: longName,
      eventName: longEvent,
    });
    assert.equal(Buffer.from(pdf.slice(0, 4)).toString("ascii"), "%PDF");
    assert.ok(pdf.length > 1000);
  });
});
