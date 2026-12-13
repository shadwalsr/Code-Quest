// Central configuration reader for public frontend environment variables.
// Only public IDs/URLs belong in VITE_* variables — never secrets.

const apiUrl = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");
const verifyUrl =
  (import.meta.env.VITE_VERIFY_URL || "").replace(/\/+$/, "") || apiUrl;

export const config = {
  apiUrl,
  verifyUrl,
  userPoolId: import.meta.env.VITE_USER_POOL_ID || "",
  clientId: import.meta.env.VITE_CLIENT_ID || "",
  enableDemoTools: import.meta.env.VITE_ENABLE_DEMO_TOOLS === "true",
};
