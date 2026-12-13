# Real Paper — Submission Pack (AWS CodeQuest 2026, Track 4)

Ready-to-paste project description, demo video scripts (Project Demo + AWS Demo), and pre-submission verification checklist.

---

## 1. Project Description (Copy-Paste into Submission Portal)

- **Project Name:** Real Paper
- **Track:** Track 4 — Tamper-Proof Digital Certificates & Public Verification
- **Team:** Team Felix (4 members)
- **Live URL:** `https://main.d93fcat2cbngr.amplifyapp.com`
- **Public Verification Edge URL:** `https://d2pc0yy73k75ca.cloudfront.net`
- **Test Issuer Login:** `shadwalsr@gmail.com` / `<FILL IN YOUR DEMO ISSUER PASSWORD PRIVATELY WHEN SUBMITTING>`
- **Sample Live Certificate ID:** `RP-1417Q6XX1ZTV`

### Problem Statement
- **Certificate forgery is trivial:** Anyone can edit a name on a PDF or copy an event template, leaving recruiters and universities with no fast way to verify authenticity.
- **Public portals expose PII or miss abuse:** Many verification tools reveal full recipient emails or cannot tell if a leaked/revoked certificate is suddenly being probed across multiple countries.

### Solution & Idea
- **Real Paper** issues cryptographically signed PDF certificates backed by **AWS KMS asymmetric signatures (`ECC_NIST_P256` / `ECDSA_SHA_256`)** and **SHA-256 PDF byte digests**, verifiable in under a second with zero login required.
- Built-in **Fraud Radar** streams every public verification through **Amazon CloudFront** viewer-location headers, **DynamoDB Streams**, **EventBridge**, and **Amazon SNS** to detect multi-country bursts, scan spikes, and post-revocation probing in real time.

### Who It Helps
- **Universities, hackathons, bootcamps, and student clubs (Issuers):** Bulk-issue signed PDF certificates from a CSV in seconds, download a ready-to-share ZIP, revoke compromised certificates in one click, and receive instant email alerts on suspicious scan patterns.
- **Employers, admissions teams, and recipients (Verifiers):** Verify any certificate in seconds via Certificate ID, phone QR scan, or local PDF drag-and-drop without creating an account or uploading private PDF files.

### Main Features Built
- **Bulk CSV & Single Issuance (`SealPaper`):** Upload a CSV (see `docs/demo-recipients.csv`), generate A4 landscape PDFs with embedded QR links, sign canonical JSON + `pdfSha256` via AWS KMS (`kms:Sign`), archive in private S3, and download a ZIP batch.
- **Three-Mode Public Verifier (`VALID`, `DOCUMENT_ALTERED`, `REVOKED`, `RECORD_TAMPERED`, `NOT_FOUND`):**
  - Verify by ID (`/v/:certId`), live QR camera scanner (`html5-qrcode`), or client-side PDF drop (`crypto.subtle.digest("SHA-256")` — zero file upload).
  - Masks recipient last names (`Ananya Sharma` -> `Ananya S.`) and omits personal emails on public pages.
- **One-Click Revocation & Tamper Detection:** Revoking updates DynamoDB and re-signs the canonical status; modifying any DynamoDB field directly without KMS immediately returns `RECORD_TAMPERED`.
- **Fraud Radar (Scan Anomaly Detection):** CloudFront forwards coarse viewer city/country/region headers (no raw IP stored) to `verify-api` -> `VerificationLogs` (DynamoDB Streams + 30-day TTL) -> `realpaper-fraud-radar` Lambda -> `Alerts` table + CloudWatch `SuspiciousScans` metric (`RealPaper` namespace) + EventBridge rule `realpaper-suspicious-scan` -> SNS `realpaper-alerts` email. Includes a safe one-click **Simulate suspicious scans** demo tool and per-certificate scan timeline.

### AI Tools Used
- **Google Antigravity (AI Coding Agent):** Planned architecture, scaffolded backend/frontend modules, wrote unit tests, configured AWS CLI/infrastructure deployments, and verified live CORS/API behavior.
- *(Add any additional AI design/coding tools you personally used, e.g., Stitch / Gemini / Claude, before pasting.)*

### Open-Source Libraries Used
- **Backend:** `pdf-lib` (PDF generation), `qrcode` (QR code embedding), `archiver` (Lambda ZIP packaging), `esbuild` (fast JS bundling), `@aws-sdk/client-kms`, `@aws-sdk/client-dynamodb`, `@aws-sdk/lib-dynamodb`, `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`, `@aws-sdk/client-eventbridge`, `amazon-cognito-identity-js`, Node.js built-in `node:test` & `crypto`.
- **Frontend:** `react`, `react-dom`, `react-router-dom`, `vite`, `@tailwindcss/vite` (Tailwind CSS), `three` (WebGL hero backdrop), `amazon-cognito-identity-js` (Cognito SRP login), `papaparse` (CSV parsing), `html5-qrcode` (camera QR scanner), `jszip` (client batch ZIP download), browser Web Crypto API (`crypto.subtle.digest`).

---

## 2. Project Demo Video Script (Max 10 Minutes — Target ~7–8 Minutes)

> **Recording Tip:** Keep two browser windows ready: (1) Main logged-in window on `https://main.d93fcat2cbngr.amplifyapp.com`, (2) Incognito/private window + phone camera ready for QR scan, plus your email inbox tab open for the SNS alert, and an edited copy of one PDF certificate (e.g., opened and saved in a PDF editor or with 1 byte changed) for the `DOCUMENT_ALTERED` test.

### 0:00 – 0:45 | Hook & Problem
- **Show:** Home page (`https://main.d93fcat2cbngr.amplifyapp.com`).
- **Say:** "Hi judges, we are Team Felix presenting **Real Paper** for Track 4. Every year thousands of hackathon and academic certificates get forged by editing a name in a PDF editor, while existing portals either require accounts or leak student PII. Real Paper makes every PDF cryptographically verifiable using AWS KMS and alerts issuers if someone probes or abuses a certificate."

### 0:45 – 2:15 | Issuer Flow: Bulk CSV Issuance & ZIP Download
- **Action:** Click **Issuer Login** -> sign in as `shadwalsr@gmail.com` -> arrive at `/dashboard`.
- **Action:** Click **New Batch** (`/issuer/new`) -> fill Event Name (`AWS CodeQuest 2026`), Title (`Certificate of Achievement`), Issue Date (`2026-12-13`) -> upload `docs/demo-recipients.csv` (12 rows).
- **Action:** Click **Issue Certificates** -> show instant creation of all 12 KMS-signed certificates -> click **Download ZIP** -> open one PDF locally and zoom in on the embedded QR code and Certificate ID (`RP-...`).
- **Say:** "Each row is rendered into a deterministic PDF, hashed with SHA-256, and signed by a non-exportable asymmetric ECC P-256 key inside AWS KMS."

### 2:15 – 4:15 | Verifier Flow: Phone QR (`VALID`), PDF Alteration (`DOCUMENT_ALTERED`), Not Found (`NOT_FOUND`)
- **Action 1 (Phone / QR):** Point your phone camera (or screen QR scanner) at the QR code on the PDF -> show `/v/RP-...` loading on mobile data -> highlight green **Certificate Verified (`VALID`)** banner, masked holder name (e.g., `Aarav D.`), and issuer name `AWS Student Builder, Team Felix`.
- **Action 2 (File Integrity Check):** Back on the desktop home page (`/`), drop the **authentic** PDF into the file drop box -> show `VALID` with `File integrity verified`. Next, drop the **tampered/re-saved** PDF copy -> show red **`DOCUMENT_ALTERED`** ("The file you checked is different from the one the issuer issued").
- **Say:** "Notice the PDF never leaves the browser — Web Crypto computes the SHA-256 hash locally and sends only the hex digest to our verification API."
- **Action 3 (Fake ID):** Enter `RP-DOESNOTEXIST` -> show **`NOT_FOUND`**.

### 4:15 – 6:30 | Fraud Radar Live Demo: Simulate -> SNS Alert -> Scan Timeline -> Revoke
- **Action 1:** Open `/issuer/fraud-radar` (or **Fraud Radar** tab in dashboard) -> pick one issued certificate -> click **Simulate suspicious scans** (creates multi-country burst scans through the live pipeline).
- **Action 2:** Wait ~5–10 seconds and refresh Fraud Radar -> show the new **Alert card** (`Unusual scan pattern — review`, e.g., `Scanned in 4 cities within ... minutes`). Switch briefly to your email inbox showing the real-time **AWS Notification (Amazon SNS)** alert email!
- **Action 3:** Click **View scans** on the certificate -> point out the sanitized city/country/region timeline (zero raw IP addresses stored).
- **Action 4:** Click **Revoke** on that certificate with reason `"Demo compromise — suspected leak"`, confirm, then open its `/v/RP-...` link in the private browser window -> show amber **`REVOKED`** banner with the revocation reason.
- **Action 5 (Permanent Valid Cert):** Also verify `RP-1417Q6XX1ZTV` in the private window to confirm valid certificates remain green **`VALID`**.

### 6:30 – 7:15 | Privacy & Wrap-Up
- **Say:** "No recipient email or raw IP is exposed in public responses or scan timelines, and every key remains safely inside AWS KMS. Thank you!"

---

## 3. AWS Demo Video Script (Max 10 Minutes — Target ~7–8 Minutes)

> **Recording Tip:** Keep AWS Console open in region **`ap-southeast-2` (Sydney)** with tabs ready: **KMS**, **DynamoDB**, **S3**, **Lambda**, **API Gateway**, **CloudFront** (global), **EventBridge**, **SNS**, **CloudWatch**, **CloudTrail**, and **AWS Amplify**. Also open VS Code / editor on `backend/shared/signer.js`, `backend/verify-api/index.js`, and `backend/fraud-radar/rules.js`.

### 0:00 – 1:00 | Architecture Walkthrough (13 AWS Services)
- **Show:** Architecture Mermaid diagram from `README.md`.
- **Say:** "Real Paper runs 100% serverless in `ap-southeast-2` (Sydney) plus CloudFront global edge, combining 13 AWS services: Amplify Hosting, CloudFront, API Gateway HTTP API, Cognito, 3 Node.js 22 Lambdas, KMS (`ECC_NIST_P256`), DynamoDB + Streams, private S3, EventBridge, SNS, CloudWatch, CloudTrail, and scoped IAM roles."

### 1:00 – 2:30 | Code & Key Security Walk-Through
- **Show (`backend/shared/signer.js` & `backend/shared/canonical.js`):** Highlight `SignCommand` (`ECDSA_SHA_256`) using `KMS_KEY_ID` and local P-256 `crypto.verify` with the cached KMS public key.
- **Show (`backend/issuer-api/index.js`):** Point out `const issuerId = event.requestContext?.authorizer?.jwt?.claims?.sub;` — proving tenant isolation comes strictly from the Cognito JWT, never request inputs.
- **Show (`backend/fraud-radar/rules.js`):** Briefly show the 3 pure anomaly rules (`MULTI_CITY`: 3+ cities in 60 min; `IMPOSSIBLE_TRAVEL`: > 800 km in 30 min; `BURST`: 30+ scans in 10 min).

### 2:30 – 4:30 | AWS Console Tour (`ap-southeast-2` + CloudFront)
1. **AWS KMS:** Show `alias/realpaper-signing` (`ECC_NIST_P256`, `SIGN_VERIFY`) -> emphasize the private key cannot be exported.
2. **Amazon Cognito & API Gateway:** Show User Pool `ap-southeast-2_6URTtR6MR` (`issuers` group) and HTTP API `4t9prarwf6` routes (`GET /verify/{certId}` public, `/issuer/*` JWT-authorizer protected, throttling + CORS).
3. **Amazon S3:** Show `realpaper-certs-901808341890-aps2` with **Block all public access = ON** and stored PDF objects.
4. **Amazon CloudFront:** Show distribution `E3M93Z07EQA41G` (`d2pc0yy73k75ca.cloudfront.net`) and Origin Request Policy `realpaper-location` forwarding `CloudFront-Viewer-City`, `CloudFront-Viewer-Country`, and `CloudFront-Viewer-Country-Region`.

### 4:30 – 6:30 | Live Tamper Proof (`RECORD_TAMPERED`) + Fraud Radar Pipeline
- **Action 1 (Database Tamper Proof):** Open **DynamoDB -> `Certificates` table -> Explore items** -> pick a disposable test item -> change `recipientName` directly in DynamoDB without KMS re-signing -> verify `/v/<certId>` in the browser -> show **`RECORD_TAMPERED`** ("The stored record failed its signature check"). *(Remember to revert the test edit afterward if you want that cert valid again, or keep it as a dedicated tampered showcase!)*
- **Action 2 (Fraud Radar Pipeline):** Open **DynamoDB `VerificationLogs`** (show Streams `NEW_IMAGE` + `ttl` attribute) -> **Lambda `realpaper-fraud-radar`** -> **EventBridge rule `realpaper-suspicious-scan`** -> **SNS topic `realpaper-alerts`**.

### 6:30 – 7:30 | Observability & Auditability (CloudWatch + CloudTrail)
- **Show CloudWatch:** Open log groups `/aws/lambda/realpaper-verify-api`, `/aws/lambda/realpaper-issuer-api`, `/aws/lambda/realpaper-fraud-radar` (structured JSON logs with zero PII) and custom metric **`SuspiciousScans`** under namespace **`RealPaper`**.
- **Show CloudTrail:** Open **Event history** filtered by **Event name = `Sign`** -> prove every certificate issuance leaves an immutable KMS cryptographic audit event.

---

## 4. Final Pre-Submit & Demo Prep Checklist

- [ ] **Prepare demo files on desktop:**
  - `docs/demo-recipients.csv` ready to upload during bulk CSV demo
  - One downloaded authentic PDF + one modified copy (re-saved / 1 byte edited) ready for `VALID` vs `DOCUMENT_ALTERED`
  - Keep `RP-1417Q6XX1ZTV` permanently `VALID` for judges; keep one separate revoked cert (`REVOKED`) ready
- [ ] **Test all public links in an Incognito/Private window (logged out):**
  - `https://main.d93fcat2cbngr.amplifyapp.com`
  - `https://main.d93fcat2cbngr.amplifyapp.com/v/RP-1417Q6XX1ZTV`
  - `https://d2pc0yy73k75ca.cloudfront.net/verify/RP-1417Q6XX1ZTV`
- [ ] **Record & upload videos:**
  - Project Demo Video (<= 10 min)
  - AWS Demo Video (<= 10 min)
- [ ] **Verify security before pushing to GitHub:**
  - Confirm `frontend/.env` and `backend/tmp/` do NOT appear in `git status`
  - Confirm no passwords or AWS access keys appear in `README.md` or `docs/`
  - Commit and push cleanly to GitHub (`shadwalsr/Code-Quest`)
- [ ] **Submit before 10:00 PM deadline (target 8:00 PM) and keep all AWS resources running until night of 16 December 2026.**
