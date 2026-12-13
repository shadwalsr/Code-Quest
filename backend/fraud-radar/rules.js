import { haversineKm } from "../shared/geo.js";

// Tunable fraud-radar detection thresholds
export const WINDOW_MULTI_CITY_MIN = 60;
export const MULTI_CITY_THRESHOLD = 3;
export const WINDOW_TRAVEL_MIN = 30;
export const TRAVEL_DISTANCE_KM = 800;
export const WINDOW_BURST_MIN = 10;
export const BURST_THRESHOLD = 30;

function parseScanTimeMs(ts) {
  if (typeof ts !== "string" || !ts) {
    return null;
  }
  const isoPart = ts.split("#")[0];
  const ms = Date.parse(isoPart);
  return Number.isFinite(ms) ? ms : null;
}

function isKnownCity(city) {
  if (typeof city !== "string") return false;
  const trimmed = city.trim();
  return Boolean(trimmed) && trimmed.toLowerCase() !== "unknown";
}

function formatLocationLabel(scan) {
  const city = String(scan.city || "").trim();
  const country = String(scan.country || "").trim();
  if (!country || country.toLowerCase() === "unknown") {
    return city;
  }
  return `${city}, ${country}`;
}

/**
 * Evaluate recent verification scans for unusual activity.
 * Returns null or { rule, summary, details }. Never uses the word "fraud".
 */
export function evaluateScans({ scans = [], now = new Date() } = {}) {
  const nowMs = new Date(now).getTime();
  if (!Number.isFinite(nowMs) || !Array.isArray(scans) || scans.length === 0) {
    return null;
  }

  const parsed = scans
    .map((s) => ({ ...s, ms: parseScanTimeMs(s?.ts) }))
    .filter((s) => s.ms !== null && s.ms <= nowMs + 60_000);

  // 1. MULTI_CITY: >= 3 distinct city+country pairs within 60 minutes
  const multiCityCutoff = nowMs - WINDOW_MULTI_CITY_MIN * 60_000;
  const recent60 = parsed
    .filter((s) => s.ms >= multiCityCutoff && isKnownCity(s.city))
    .sort((a, b) => a.ms - b.ms);

  if (recent60.length >= MULTI_CITY_THRESHOLD) {
    const cityMap = new Map();
    for (const scan of recent60) {
      const country = String(scan.country || "Unknown").trim();
      const key = `${scan.city.trim().toLowerCase()}|${country.toLowerCase()}`;
      if (!cityMap.has(key)) {
        cityMap.set(key, scan.city.trim());
      }
    }

    if (cityMap.size >= MULTI_CITY_THRESHOLD) {
      const cities = [...cityMap.values()];
      const spanMs = recent60[recent60.length - 1].ms - recent60[0].ms;
      const windowMinutes = Math.max(1, Math.ceil(spanMs / 60_000));
      return {
        rule: "MULTI_CITY",
        summary: `Scanned in ${cities.length} cities within ${windowMinutes} minutes: ${cities.join(", ")}`,
        details: {
          cities,
          windowMinutes,
          scanCount: recent60.length,
        },
      };
    }
  }

  // 2. IMPOSSIBLE_TRAVEL: two scans > 800 km apart within 30 minutes of each other
  const geoScans = recent60.filter(
    (s) =>
      typeof s.lat === "number" &&
      Number.isFinite(s.lat) &&
      typeof s.lon === "number" &&
      Number.isFinite(s.lon),
  );

  for (let i = 0; i < geoScans.length; i += 1) {
    for (let j = i + 1; j < geoScans.length; j += 1) {
      const a = geoScans[i];
      const b = geoScans[j];
      const diffMs = Math.abs(b.ms - a.ms);
      if (diffMs > WINDOW_TRAVEL_MIN * 60_000) {
        continue;
      }
      const distKm = Math.round(haversineKm(a.lat, a.lon, b.lat, b.lon));
      if (distKm > TRAVEL_DISTANCE_KM) {
        const minutesApart = Math.max(1, Math.ceil(diffMs / 60_000));
        const from = formatLocationLabel(a);
        const to = formatLocationLabel(b);
        return {
          rule: "IMPOSSIBLE_TRAVEL",
          summary: `Unusual scan pattern: scans from ${from} and ${to}, ${distKm} km apart, only ${minutesApart} minutes apart`,
          details: {
            from,
            to,
            distanceKm: distKm,
            minutesApart,
          },
        };
      }
    }
  }

  // 3. BURST: >= 30 scans in the last 10 minutes (includes Unknown cities)
  const burstCutoff = nowMs - WINDOW_BURST_MIN * 60_000;
  const recent10 = parsed.filter((s) => s.ms >= burstCutoff);
  if (recent10.length >= BURST_THRESHOLD) {
    return {
      rule: "BURST",
      summary: `Unusual scan pattern: ${recent10.length} scans in the last ${WINDOW_BURST_MIN} minutes`,
      details: {
        scanCount: recent10.length,
        windowMinutes: WINDOW_BURST_MIN,
      },
    };
  }

  return null;
}
