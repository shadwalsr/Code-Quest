import crypto from "node:crypto";
import { GetPublicKeyCommand, SignCommand } from "@aws-sdk/client-kms";

/**
 * Signer backed by an unexportable ECDSA P-256 key inside AWS KMS.
 * Caches the PEM public key after the first lookup to minimize KMS calls.
 */
export function createKmsSigner({ kmsClient, keyId }) {
  let cachedPublicKeyPromise = null;

  return {
    async sign(canonicalString) {
      const digest = crypto.createHash("sha256").update(canonicalString, "utf8").digest();
      const response = await kmsClient.send(
        new SignCommand({
          KeyId: keyId,
          Message: digest,
          MessageType: "DIGEST",
          SigningAlgorithm: "ECDSA_SHA_256",
        }),
      );
      return Buffer.from(response.Signature).toString("base64");
    },

    async getPublicKeyPem() {
      if (!cachedPublicKeyPromise) {
        cachedPublicKeyPromise = kmsClient
          .send(new GetPublicKeyCommand({ KeyId: keyId }))
          .then((response) => {
            const keyObj = crypto.createPublicKey({
              key: Buffer.from(response.PublicKey),
              format: "der",
              type: "spki",
            });
            return keyObj.export({ format: "pem", type: "spki" });
          })
          .catch((err) => {
            // Reset cache on failure so a transient error can recover on retry.
            cachedPublicKeyPromise = null;
            throw err;
          });
      }
      return cachedPublicKeyPromise;
    },
  };
}

/**
 * In-memory ECDSA P-256 signer matching the KMS signer interface.
 * Used exclusively in unit tests so no AWS calls are needed.
 */
export function createLocalSigner() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ec", {
    namedCurve: "prime256v1",
  });
  const publicKeyPem = publicKey.export({ format: "pem", type: "spki" });

  return {
    async sign(canonicalString) {
      const sig = crypto.sign("sha256", Buffer.from(canonicalString, "utf8"), {
        key: privateKey,
        dsaEncoding: "der",
      });
      return sig.toString("base64");
    },

    async getPublicKeyPem() {
      return publicKeyPem;
    },
  };
}

/**
 * Verify a base64 DER-encoded ECDSA-SHA256 signature against a PEM public key.
 * Never throws; returns false on any malformed input or mismatch.
 */
export function verifySignature(canonicalString, signatureBase64, publicKeyPem) {
  try {
    if (
      typeof canonicalString !== "string" ||
      typeof signatureBase64 !== "string" ||
      typeof publicKeyPem !== "string" ||
      !signatureBase64.trim()
    ) {
      return false;
    }
    const signatureBuffer = Buffer.from(signatureBase64, "base64");
    if (signatureBuffer.length === 0) {
      return false;
    }
    return crypto.verify(
      "sha256",
      Buffer.from(canonicalString, "utf8"),
      { key: publicKeyPem, dsaEncoding: "der" },
      signatureBuffer,
    );
  } catch {
    return false;
  }
}
