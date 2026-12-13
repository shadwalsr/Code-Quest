import { CognitoAuth } from "amazon-cognito-identity-js";
import { config } from "./config.js";

let authInstance = null;

function getAuth() {
  if (!config.userPoolId || !config.clientId) {
    throw new Error(
      "Cognito is not configured (VITE_USER_POOL_ID / VITE_CLIENT_ID).",
    );
  }
  if (!authInstance) {
    authInstance = new CognitoAuth({
      userPoolId: config.userPoolId,
      clientId: config.clientId,
    });
  }
  return authInstance;
}

export function isAuthConfigured() {
  return (
    Boolean(config.userPoolId) &&
    Boolean(config.clientId) &&
    !config.userPoolId.includes("XXXXXXXXX")
  );
}

function mapAuthError(err) {
  const name = err?.name || "";
  const msg = err?.message || "";
  if (name === "NotAuthorizedException") {
    return new Error("Incorrect email or password.");
  }
  if (name === "UserNotFoundException") {
    return new Error("No issuer account found for that email.");
  }
  if (name === "InvalidPasswordException") {
    return new Error(
      "Password does not meet requirements (8+ chars, uppercase, lowercase, number).",
    );
  }
  if (name === "TooManyRequestsException" || name === "LimitExceededException") {
    return new Error("Too many attempts. Please wait a moment and try again.");
  }
  if (name === "NetworkError") {
    return new Error("Network error while contacting Amazon Cognito.");
  }
  return new Error(msg || "Authentication failed.");
}

export async function login(email, password) {
  const auth = getAuth();
  try {
    let result;
    try {
      result = await auth.signIn({ username: email.trim(), password });
    } catch (err) {
      if (err?.name === "UserAlreadyAuthenticatedException") {
        await auth.signOut();
        result = await auth.signIn({ username: email.trim(), password });
      } else {
        throw err;
      }
    }

    if (result.isSignedIn) {
      return { status: "SIGNED_IN" };
    }
    if (result.nextStep?.signInStep === "CONFIRM_SIGN_IN_WITH_NEW_PASSWORD_REQUIRED") {
      return { status: "NEW_PASSWORD_REQUIRED" };
    }
    throw new Error(
      `Unsupported sign-in step: ${result.nextStep?.signInStep || "unknown"}`,
    );
  } catch (err) {
    throw mapAuthError(err);
  }
}

export async function completeNewPassword(newPassword) {
  const auth = getAuth();
  try {
    const result = await auth.confirmSignIn({
      challengeResponse: newPassword,
    });
    if (!result.isSignedIn) {
      throw new Error(
        `Sign-in incomplete (${result.nextStep?.signInStep || "unknown"}).`,
      );
    }
    return { status: "SIGNED_IN" };
  } catch (err) {
    throw mapAuthError(err);
  }
}

export async function logout() {
  if (!isAuthConfigured()) return;
  try {
    await getAuth().signOut();
  } catch {
    // Best-effort local session clear
  }
}

export async function getIdToken() {
  if (!isAuthConfigured()) return null;
  try {
    const { tokens } = await getAuth().fetchAuthSession();
    return tokens?.idToken?.toString() || null;
  } catch {
    return null;
  }
}

export async function getCurrentUserEmail() {
  if (!isAuthConfigured()) return null;
  try {
    const { tokens } = await getAuth().fetchAuthSession();
    const payloadEmail = tokens?.idToken?.payload?.email;
    if (typeof payloadEmail === "string" && payloadEmail) {
      return payloadEmail;
    }
    const user = await getAuth().getCurrentUser();
    return user?.signInDetails?.loginId || user?.username || null;
  } catch {
    return null;
  }
}
