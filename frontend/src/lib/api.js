import { getIdToken, logout } from "./auth.js";
import { config } from "./config.js";

/**
 * Fetch wrapper for the Real Paper backend API.
 * Adds JSON headers and optional Cognito ID token Authorization header.
 */
export async function api(
  path,
  { method = "GET", body, auth = false, baseUrl } = {},
) {
  const targetBase = (baseUrl || config.apiUrl || "").replace(/\/+$/, "");
  if (!targetBase) {
    throw new Error("Backend API URL is not configured (VITE_API_URL).");
  }

  const headers = {};
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (auth) {
    const token = await getIdToken();
    if (!token) {
      throw new Error("Session expired. Please sign in again.");
    }
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${targetBase}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (response.status === 401 && auth) {
    await logout();
    if (typeof window !== "undefined") {
      window.location.assign("/login?expired=1");
    }
    throw new Error("Session expired. Please sign in again.");
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      data.error || data.message || `Request failed with status ${response.status}`,
    );
  }

  return data;
}
