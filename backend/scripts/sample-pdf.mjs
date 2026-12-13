import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { makeCertificatePdf } from "../issuer-api/pdf.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const tmpDir = path.resolve(__dirname, "../tmp");
const outPath = path.join(tmpDir, "sample.pdf");

await fs.mkdir(tmpDir, { recursive: true });

const pdfBytes = await makeCertificatePdf({
  certId: "RP-TESTTESTTEST",
  recipientName: "Ananya Sharma",
  title: "Certificate of Participation",
  eventName: "AWS CodeQuest 2026",
  role: "Participant",
  issueDate: "2026-12-13",
  issuerName: "AWS Student Builder Group, KIIT",
  verifyUrl: "https://example.com/v/RP-TESTTESTTEST",
});

await fs.writeFile(outPath, pdfBytes);
console.log(`Wrote ${pdfBytes.length} bytes to ${outPath}`);
