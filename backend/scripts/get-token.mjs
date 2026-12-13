import readline from "node:readline/promises";
import { CognitoAuth } from "amazon-cognito-identity-js";

async function main() {
  const userPoolId = process.env.USER_POOL_ID?.trim();
  const clientId = process.env.CLIENT_ID?.trim();

  if (!userPoolId || !clientId) {
    console.error(
      "Missing USER_POOL_ID or CLIENT_ID environment variables.\n" +
        'PowerShell example: $env:USER_POOL_ID="ap-southeast-2_xxx"; $env:CLIENT_ID="xxx"; npm run token',
    );
    process.exitCode = 1;
    return;
  }

  let hideInput = false;
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stderr,
    terminal: Boolean(process.stdin.isTTY),
  });

  const originalWriteToOutput = rl._writeToOutput?.bind(rl);
  if (originalWriteToOutput) {
    rl._writeToOutput = (stringToWrite) => {
      if (!hideInput) {
        originalWriteToOutput(stringToWrite);
        return;
      }
      if (stringToWrite === "\r\n" || stringToWrite === "\n" || stringToWrite === "\r") {
        process.stderr.write("\n");
      }
    };
  }

  const lineIterator = rl[Symbol.asyncIterator]();

  async function ask(label, { hidden = false } = {}) {
    process.stderr.write(label);
    hideInput = hidden;
    try {
      const next = await lineIterator.next();
      return next.done ? "" : next.value;
    } finally {
      hideInput = false;
      if (hidden && process.stdin.isTTY) {
        process.stderr.write("\n");
      }
    }
  }

  try {
    const email = (await ask("Issuer email: ")).trim();
    const password = await ask(
      "Password (use temporary password on first login): ",
      { hidden: true },
    );

    if (!email || !password) {
      console.error("Email and password are required.");
      process.exitCode = 1;
      return;
    }

    const auth = new CognitoAuth({ userPoolId, clientId });
    let result = await auth.signIn({ username: email, password });

    if (!result.isSignedIn) {
      const step = result.nextStep?.signInStep;
      if (step === "CONFIRM_SIGN_IN_WITH_NEW_PASSWORD_REQUIRED") {
        const newPassword = await ask(
          "Temporary password accepted. Enter your NEW permanent password (8+ chars, upper+lower+number): ",
          { hidden: true },
        );
        if (!newPassword || newPassword.length < 8) {
          throw new Error("New password must be at least 8 characters.");
        }
        result = await auth.confirmSignIn({ challengeResponse: newPassword });
      }
    }

    if (!result.isSignedIn) {
      throw new Error(
        `Sign-in incomplete (step: ${result.nextStep?.signInStep || "unknown"}).`,
      );
    }

    const { tokens } = await auth.fetchAuthSession();
    const idToken = tokens?.idToken?.toString();
    if (!idToken) {
      throw new Error("Sign-in succeeded, but no ID token was returned.");
    }

    // Print ONLY the Cognito ID token to stdout.
    console.log(idToken);
  } catch (err) {
    console.error(`Login failed: ${err?.name || "Error"} - ${err?.message || err}`);
    process.exitCode = 1;
  } finally {
    rl.close();
  }
}

await main();
