const EARTH_RADIUS_KM = 6371;

function toRadians(degrees) {
  return (degrees * Math.PI) / 180;
}

/**
 * Great-circle distance between two coordinates in kilometers (Haversine formula).
 */
export function haversineKm(lat1, lon1, lat2, lon2) {
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

function decodeHeaderString(raw) {
  if (typeof raw !== "string") {
    return "Unknown";
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return "Unknown";
  }
  try {
    const decoded = decodeURIComponent(trimmed).trim();
    return decoded || "Unknown";
  } catch {
    return trimmed;
  }
}

function parseCoordinate(raw, min, max) {
  if (typeof raw !== "string" && typeof raw !== "number") {
    return null;
  }
  const str = String(raw).trim();
  if (!str) {
    return null;
  }
  const num = Number(str);
  if (!Number.isFinite(num) || num < min || num > max) {
    return null;
  }
  return num;
}

/**
 * Extract approximate viewer location from CloudFront headers.
 * Never reads or returns IP addresses or user-agent headers.
 */
export function parseViewerLocation(headers = {}) {
  const lowerHeaders = {};
  if (headers && typeof headers === "object") {
    for (const [key, value] of Object.entries(headers)) {
      lowerHeaders[key.toLowerCase()] = value;
    }
  }

  return {
    city: decodeHeaderString(lowerHeaders["cloudfront-viewer-city"]),
    country: decodeHeaderString(lowerHeaders["cloudfront-viewer-country"]),
    region: decodeHeaderString(
      lowerHeaders["cloudfront-viewer-country-region-name"],
    ),
    lat: parseCoordinate(lowerHeaders["cloudfront-viewer-latitude"], -90, 90),
    lon: parseCoordinate(lowerHeaders["cloudfront-viewer-longitude"], -180, 180),
  };
}
