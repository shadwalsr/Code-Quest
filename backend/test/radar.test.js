import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { marshall } from "@aws-sdk/util-dynamodb";

import { createHandler } from "../fraud-radar/index.js";

function streamRecord(eventName, item) {
  return {
    eventName,
    dynamodb: {
      NewImage: marshall(item),
    },
  };
}

describe("fraud-radar lambda", () => {
  const now = new Date("2026-12-13T15:00:00.000Z");
  const minsAgo = (m) => new Date(now.getTime() - m * 60_000).toISOString();

  function makeEnv({ canMark = true, failCert = null } = {}) {
    const scansByCert = new Map();
    const alerts = [];
    const published = [];

    const db = {
      async queryScans(certId) {
        if (certId === failCert) {
          throw new Error("Simulated DynamoDB error");
        }
        return scansByCert.get(certId) || [];
      },
      async tryMarkAlerted() {
        return canMark;
      },
      async putAlert(alertItem) {
        alerts.push(alertItem);
      },
    };
    const events = {
      async putSuspiciousScan(detail) {
        published.push(detail);
      },
    };

    const handler = createHandler({ db, events, now: () => now });
    return { scansByCert, alerts, published, handler };
  }

  it("emits exactly one alert and one EventBridge event for a 4-city batch", async () => {
    const { scansByCert, alerts, published, handler } = makeEnv();
    const batch = [
      { certId: "RP-CERT11111111", issuerId: "iss-1", ts: `${minsAgo(18)}#1111`, city: "Delhi", country: "IN" },
      { certId: "RP-CERT11111111", issuerId: "iss-1", ts: `${minsAgo(12)}#2222`, city: "Mumbai", country: "IN" },
      { certId: "RP-CERT11111111", issuerId: "iss-1", ts: `${minsAgo(6)}#3333`, city: "London", country: "GB" },
      { certId: "RP-CERT11111111", issuerId: "iss-1", ts: `${minsAgo(1)}#4444`, city: "Dubai", country: "AE" },
    ];
    scansByCert.set("RP-CERT11111111", batch);

    const res = await handler({
      Records: batch.map((item) => streamRecord("INSERT", item)),
    });
    assert.deepEqual(res, { processed: 1, alerts: 1 });
    assert.equal(alerts.length, 1);
    assert.equal(published.length, 1);
    assert.equal(alerts[0].status, "OPEN");
    assert.equal(alerts[0].summary.toLowerCase().includes("fraud"), false);
  });

  it("deduplicates alerts when tryMarkAlerted returns false", async () => {
    const { scansByCert, alerts, published, handler } = makeEnv({ canMark: false });
    const batch = [
      { certId: "RP-CERT11111111", issuerId: "iss-1", ts: `${minsAgo(18)}#1111`, city: "Delhi", country: "IN" },
      { certId: "RP-CERT11111111", issuerId: "iss-1", ts: `${minsAgo(12)}#2222`, city: "Mumbai", country: "IN" },
      { certId: "RP-CERT11111111", issuerId: "iss-1", ts: `${minsAgo(6)}#3333`, city: "London", country: "GB" },
    ];
    scansByCert.set("RP-CERT11111111", batch);

    const res = await handler({
      Records: batch.map((item) => streamRecord("INSERT", item)),
    });
    assert.deepEqual(res, { processed: 1, alerts: 0 });
    assert.equal(alerts.length, 0);
    assert.equal(published.length, 0);
  });

  it("ignores normal 1-city scans and REMOVE/MODIFY stream records", async () => {
    const { scansByCert, alerts, handler } = makeEnv();
    const item = { certId: "RP-NORMAL111111", issuerId: "iss-1", ts: `${minsAgo(2)}#1111`, city: "Sydney", country: "AU" };
    scansByCert.set("RP-NORMAL111111", [item]);

    const res = await handler({
      Records: [
        streamRecord("REMOVE", item),
        streamRecord("MODIFY", item),
        streamRecord("INSERT", item),
      ],
    });
    assert.deepEqual(res, { processed: 1, alerts: 0 });
    assert.equal(alerts.length, 0);
  });

  it("isolates errors per certificate so one failure does not block others", async () => {
    const { scansByCert, alerts, handler } = makeEnv({ failCert: "RP-FAIL00000000" });
    const bad = { certId: "RP-FAIL00000000", issuerId: "iss-1", ts: `${minsAgo(2)}#0000`, city: "Delhi", country: "IN" };
    const goodBatch = [
      { certId: "RP-GOOD00000001", issuerId: "iss-1", ts: `${minsAgo(18)}#1111`, city: "Delhi", country: "IN" },
      { certId: "RP-GOOD00000001", issuerId: "iss-1", ts: `${minsAgo(10)}#2222`, city: "Mumbai", country: "IN" },
      { certId: "RP-GOOD00000001", issuerId: "iss-1", ts: `${minsAgo(3)}#3333`, city: "London", country: "GB" },
    ];
    scansByCert.set("RP-GOOD00000001", goodBatch);

    const res = await handler({
      Records: [
        streamRecord("INSERT", bad),
        ...goodBatch.map((item) => streamRecord("INSERT", item)),
      ],
    });
    assert.deepEqual(res, { processed: 2, alerts: 1 });
    assert.equal(alerts.length, 1);
    assert.equal(alerts[0].certId, "RP-GOOD00000001");
  });
});
