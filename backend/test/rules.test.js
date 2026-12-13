import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { evaluateScans } from "../fraud-radar/rules.js";

describe("fraud-radar rules", () => {
  const now = new Date("2026-12-13T15:00:00.000Z");
  const minsAgo = (m) => new Date(now.getTime() - m * 60_000).toISOString();

  it("returns null for empty or normal 2-city scans", () => {
    assert.equal(evaluateScans({ scans: [], now }), null);
    const twoCities = [
      { ts: `${minsAgo(15)}#a1b2`, city: "Delhi", country: "IN" },
      { ts: `${minsAgo(5)}#c3d4`, city: "Gurgaon", country: "IN" },
    ];
    assert.equal(evaluateScans({ scans: twoCities, now }), null);
  });

  it("triggers MULTI_CITY for 3+ cities within 60 minutes and ignores older scans", () => {
    const scans = [
      { ts: `${minsAgo(40)}#1111`, city: "Delhi", country: "IN" },
      { ts: `${minsAgo(20)}#2222`, city: "Mumbai", country: "IN" },
      { ts: `${minsAgo(5)}#3333`, city: "London", country: "GB" },
    ];
    const res = evaluateScans({ scans, now });
    assert.equal(res.rule, "MULTI_CITY");
    assert.match(res.summary, /Delhi/);
    assert.match(res.summary, /Mumbai/);
    assert.match(res.summary, /London/);
    assert.equal(res.summary.toLowerCase().includes("fraud"), false);

    // Spread over 3 hours -> only 1 in last 60 min -> null
    const spreadOut = [
      { ts: `${minsAgo(180)}#1111`, city: "Delhi", country: "IN" },
      { ts: `${minsAgo(90)}#2222`, city: "Mumbai", country: "IN" },
      { ts: `${minsAgo(5)}#3333`, city: "London", country: "GB" },
    ];
    assert.equal(evaluateScans({ scans: spreadOut, now }), null);
  });

  it("triggers IMPOSSIBLE_TRAVEL for distant scans within 30 min but allows nearby cities", () => {
    const delhiLondon = [
      { ts: `${minsAgo(15)}#aa11`, city: "Delhi", country: "IN", lat: 28.61, lon: 77.21 },
      { ts: `${minsAgo(5)}#bb22`, city: "London", country: "GB", lat: 51.51, lon: -0.13 },
    ];
    const r1 = evaluateScans({ scans: delhiLondon, now });
    assert.equal(r1.rule, "IMPOSSIBLE_TRAVEL");

    const delhiMumbai = [
      { ts: `${minsAgo(15)}#aa11`, city: "Delhi", country: "IN", lat: 28.6139, lon: 77.209 },
      { ts: `${minsAgo(5)}#bb22`, city: "Mumbai", country: "IN", lat: 19.076, lon: 72.8777 },
    ];
    const r2 = evaluateScans({ scans: delhiMumbai, now });
    assert.equal(r2.rule, "IMPOSSIBLE_TRAVEL");

    const delhiGurgaon = [
      { ts: `${minsAgo(15)}#aa11`, city: "Delhi", country: "IN", lat: 28.6139, lon: 77.209 },
      { ts: `${minsAgo(5)}#bb22`, city: "Gurgaon", country: "IN", lat: 28.4595, lon: 77.0266 },
    ];
    assert.equal(evaluateScans({ scans: delhiGurgaon, now }), null);
  });

  it("ignores Unknown cities for rules 1-2 but counts them for BURST", () => {
    const unknownBurst = Array.from({ length: 30 }, (_, i) => ({
      ts: `${minsAgo(i % 9)}#${String(i).padStart(4, "0")}`,
      city: "Unknown",
      country: "Unknown",
      lat: null,
      lon: null,
    }));
    const res = evaluateScans({ scans: unknownBurst, now });
    assert.equal(res.rule, "BURST");
    assert.equal(res.details.scanCount, 30);
    assert.equal(res.summary.toLowerCase().includes("fraud"), false);
  });
});
