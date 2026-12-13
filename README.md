# Real Paper

**Tamper-proof certificate issuance, sub-second public verification, and real-time scan anomaly alerts — built on AWS.**

Submitted for **AWS CodeQuest 2026 — Track 4** by **Team Felix**.

---

## Live Deployment

- **Live Web App (AWS Amplify Hosting):** [https://main.d93fcat2cbngr.amplifyapp.com](https://main.d93fcat2cbngr.amplifyapp.com)
- **Public Verification Edge Endpoint (Amazon CloudFront):** `https://d2pc0yy73k75ca.cloudfront.net`
- **Sample Live Certificate ID:** `RP-1417Q6XX1ZTV` ([Open direct verification link](https://main.d93fcat2cbngr.amplifyapp.com/v/RP-1417Q6XX1ZTV))
- **Demo Issuer Account:** `shadwalsr@gmail.com` *(password omitted from repository for security — provided privately in the judge submission form)*

---

## The Problem

1. **Academic, hackathon, and training certificates are trivial to forge.** Anyone can edit a name on a PDF or copy a template, and traditional PDFs give verifiers no simple way to tell an authentic credential from an altered copy or a deleted issuer claim.
2. **Existing verification portals either expose too much PII or fail silently.** Public verification pages often leak full recipient emails or personal data, while leaked or shared certificates can be re-verified across dozens of unrelated locations with zero visibility for the issuing organization.

## The Solution: Real Paper

Real Paper turns every certificate PDF into a **cryptographically verifiable credential** backed by **AWS KMS asymmetric signatures (`ECC_NIST_P256` / `ECDSA_SHA_256`)**, **SHA-256 PDF byte-level integrity hashing**, and **Fraud Radar** — an automated DynamoDB Streams + EventBridge + SNS pipeline that alerts issuers when suspicious scan patterns appear.

---

## Key Features

### 1. Issuer Portal (`SealPaper`)
- **Single & Bulk CSV Issuance:** Upload a recipient CSV (see [docs/demo-recipients.csv](docs/demo-recipients.csv)) or issue single certificates for an event.
- **Deterministic PDF Generation & Signing:** Generates clean A4 landscape PDF certificates with embedded QR verification links, computes the PDF `sha256` digest, builds a canonical JSON payload (`certificate` + `pdfSha256`), and signs it inside **AWS KMS** (`Sign` API — private key never leaves KMS).
- **One-Click Batch ZIP Download:** Downloads generated PDFs as a structured ZIP archive plus issuer-ready verification links.
- **Certificate Management & Instant Revocation:** View issued batches and certificates, inspect per-certificate scan telemetry, or revoke a certificate with a reason in one click.

### 2. Public Verifier (No Login Required)
- **Three Ways to Verify:** Enter a Certificate ID (`RP-...`), scan a QR code using the camera scanner, or drag-and-drop the PDF file in the browser.
- **Client-Side SHA-256 Hashing:** When a PDF is dropped, the browser computes its SHA-256 hash locally via Web Crypto API (`crypto.subtle.digest`) and sends **only the hex digest** — never uploading the PDF file itself.
- **5 Clear Verification Verdicts:**
  - `VALID` — Signature verified against AWS KMS public key, record active, and (when provided) PDF SHA-256 matches.
  - `DOCUMENT_ALTERED` — Record is valid, but the dropped PDF's SHA-256 differs from the signed certificate.
  - `REVOKED` — The issuer explicitly revoked this certificate (`revokedAt` + `revokedReason` shown).
  - `RECORD_TAMPERED` — Recomputing the canonical payload and verifying against KMS failed (detects direct database tampering).
  - `NOT_FOUND` — No certificate exists for that ID.
- **Privacy by Design:** Public verification responses mask the holder name (e.g., `Ananya Sharma` -> `Ananya S.`) and omit recipient emails and raw coordinates.

### 3. Fraud Radar (Module A — Scan Anomaly Detection)
- **Edge Geo Telemetry:** Public verification requests route through **Amazon CloudFront** with a custom Origin Request Policy (`realpaper-location`) forwarding `CloudFront-Viewer-City`, `CloudFront-Viewer-Country`, and `CloudFront-Viewer-Country-Region` (without storing raw IP addresses).
- **Automated Anomaly Rules Engine:** Every logged scan triggers **DynamoDB Streams** -> `realpaper-fraud-radar` Lambda, evaluating:
  1. **Multi-City Spread (`MULTI_CITY`):** 3+ distinct known city+country pairs within 60 minutes.
  2. **Impossible Travel (`IMPOSSIBLE_TRAVEL`):** Two known-city scans more than 800 km apart within 30 minutes.
  3. **Scan Burst (`BURST`):** 30+ scans on the same certificate within 10 minutes.
- **Real-Time Alerts & Audit Trail:** Writes alerts to DynamoDB `Alerts`, emits CloudWatch EMF custom metrics (`RealPaper` namespace / `SuspiciousScans` metric), publishes a structured alert to **Amazon EventBridge** (`realpaper-suspicious-scan`) -> **Amazon SNS** (`realpaper-alerts`) email notifications, and lets issuers inspect sanitized city/country scan timelines or dismiss alerts from the dashboard.

---

## How Trust Works

1. **Issuance:**
   - The backend generates the certificate PDF and computes `pdfSha256 = SHA256(pdfBytes)`.
   - A canonical JSON string is constructed from the immutable certificate fields (`v`, `certId`, `issuerId`, `recipientName`, `title`, `eventName`, `role`, `issueDate`, `pdfSha256`).
   - `AWS KMS` signs `SHA256(canonicalPayload)` using the asymmetric ECC P-256 key (`alias/realpaper-signing`). The private key is hardware-protected inside KMS and cannot be exported.
   - The PDF is saved to private **Amazon S3**, and metadata + `signature` + `pdfSha256` are saved to **Amazon DynamoDB** (`Certificates`).
2. **Verification:**
   - The verification Lambda fetches the certificate item from DynamoDB and verifies the stored `signature` against the canonical payload using the **KMS public key** (cached in Lambda memory).
   - If the DynamoDB item was modified directly in the console/database without KMS signing, KMS signature verification fails immediately and returns `RECORD_TAMPERED`.
   - If the verifier also supplies the local PDF `sha256` digest and it mismatches `Certificates.pdfSha256`, the API returns `DOCUMENT_ALTERED`.

---

## Architecture

All regional backend resources run in **Sydney (`ap-southeast-2`)**, paired with **Amazon CloudFront** edge routing and **AWS Amplify Hosting** for the React SPA.

```mermaid
flowchart LR
  User["Public Verifier / Phone QR"] -->|HTTPS + Viewer Geo Headers| CF["Amazon CloudFront\n(realpaper-location ORP)"]
  Issuer["Approved Issuer Browser"] -->|HTTPS + Cognito JWT| APIGW["Amazon API Gateway\n(HTTP API)"]
  CF -->|/verify/*| APIGW
  Frontend["AWS Amplify Hosting\n(React + Vite SPA)"] -.-> User
  Frontend -.-> Issuer

  Issuer -->|Sign-In SRP| Cognito["Amazon Cognito\n(issuers group)"]

  APIGW -->|GET /verify/:certId| VerifyFn["AWS Lambda\nrealpaper-verify-api"]
  APIGW -->|JWT Auth /issuer/*| IssuerFn["AWS Lambda\nrealpaper-issuer-api"]

  IssuerFn -->|Asymmetric Sign| KMS["AWS KMS\n(ECDSA_SHA_256)"]
  VerifyFn -->|GetPublicKey + Verify| KMS

  IssuerFn -->|PutObject / Presigned GET| S3["Amazon S3\n(Private Bucket)"]
  IssuerFn -->|Read/Write| DDB["Amazon DynamoDB\nIssuers · Certificates · Alerts"]
  VerifyFn -->|Read Cert + Put Scan| DDBLogs["DynamoDB\nVerificationLogs (Stream + TTL)"]

  DDBLogs -->|Streams NEW_IMAGE| RadarFn["AWS Lambda\nrealpaper-fraud-radar"]
  RadarFn -->|Write Alert| DDB
  RadarFn -->|Custom Metric| CW["Amazon CloudWatch"]
  RadarFn -->|PutEvents| EB["Amazon EventBridge\nrealpaper-suspicious-scan"]
  EB --> SNS["Amazon SNS\nrealpaper-alerts (Email)"]

  KMS -.->|Audit Trail| CT["AWS CloudTrail"]
  VerifyFn -.-> CW
  IssuerFn -.-> CW
```

---

## AWS Services Used (13 Services)

| # | Service | Role in Real Paper |
|---|---|---|
| 1 | **AWS Amplify Hosting** | Hosts the production React + Vite SPA (`main.d93fcat2cbngr.amplifyapp.com`) |
| 2 | **Amazon CloudFront** | Public verification edge endpoint (`d2pc0yy73k75ca.cloudfront.net`) injecting `CloudFront-Viewer-*` geo headers |
| 3 | **Amazon API Gateway (HTTP API)** | Routes `/verify/*` (public) and `/issuer/*` (Cognito JWT protected) with throttling & CORS |
| 4 | **AWS Lambda** | Three Node.js 22 serverless functions: `verify-api`, `issuer-api`, and `fraud-radar` |
| 5 | **Amazon DynamoDB (+ Streams)** | Four tables (`Issuers`, `Certificates` w/ GSI `issuer-index`, `VerificationLogs` w/ Streams + TTL, `Alerts`) |
| 6 | **Amazon S3** | Private encrypted storage for issued PDF certificates (`Block Public Access` enabled) |
| 7 | **AWS KMS** | Hardware-backed asymmetric `ECC_NIST_P256` key (`alias/realpaper-signing`) for signing & verification |
| 8 | **Amazon Cognito** | Issuer authentication, User Pool groups (`issuers`), and JWT token issuance |
| 9 | **Amazon EventBridge** | Routes suspicious scan events via rule `realpaper-suspicious-scan` |
| 10 | **Amazon SNS** | Delivers real-time email alerts to the issuer via topic `realpaper-alerts` |
| 11 | **Amazon CloudWatch** | Structured JSON logs across all 3 Lambdas + `SuspiciousScans` custom metric (`RealPaper` namespace) |
| 12 | **AWS CloudTrail** | Immutable audit history of KMS `Sign` and IAM/API control-plane actions |
| 13 | **AWS IAM** | Least-privilege execution roles scoped per Lambda function and table/bucket/key |

---

## Project Structure

```text
.
├── backend/
│   ├── shared/
│   │   ├── canonical.js        # Deterministic JSON serialization & SHA-256 helpers
│   │   ├── signer.js           # AWS KMS signing & Node crypto P-256 verification
│   │   └── geo.js              # CloudFront viewer header extraction (city/country/region)
│   ├── issuer-api/
│   │   ├── index.js            # Issuer routes (issue, list, detail, revoke, scans, alerts, demo sim)
│   │   └── pdf.js              # A4 landscape pdf-lib certificate generator + QR embedding
│   ├── verify-api/
│   │   └── index.js            # Public verification, KMS check, tamper detection, scan logging
│   ├── fraud-radar/
│   │   ├── index.js            # DynamoDB Stream processor -> Alerts, CloudWatch, EventBridge
│   │   └── rules.js            # Pure anomaly detection rules (multi-country, burst, post-revoke)
│   ├── scripts/
│   │   ├── build.mjs           # Bundles Lambda ZIP artifacts into backend/dist/
│   │   ├── get-token.mjs       # Helper to retrieve Cognito JWT token via SRP
│   │   └── sample-pdf.mjs      # Generates a local preview PDF certificate
│   ├── test/                   # Node native test suites (38 unit tests across 13 suites)
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/         # Layout, StatusBanner, HeroSection, ProtectedRoute, UI icons
│   │   ├── lib/                # config.js, api.js, auth.js (Cognito SRP), crypto.js (Web Crypto SHA-256)
│   │   ├── pages/              # Home, Result (/v/:certId), Login, Dashboard, NewBatch, FraudRadar
│   │   └── App.jsx
│   ├── .env.example            # Template for Vite environment variables
│   └── package.json
├── docs/
│   ├── architecture.md         # Full system design & threat model
│   ├── ANTIGRAVITY_BUILD_GUIDE.md
│   ├── demo-recipients.csv     # 12 sample recipient rows for live bulk CSV issuance demo
│   └── SUBMISSION_PACK.md      # Submission description & video demo scripts
└── README.md
```

---

## Local Setup & Running Tests

### Prerequisites
- Node.js 20+ (built and tested with Node.js 22/24)
- AWS CLI v2 configured for `ap-southeast-2` (for cloud deployment)

### 1. Backend Unit Tests
No AWS credentials are required to run the backend unit test suite (pure rules, canonical payload, PDF generation, and mocked AWS handler tests):

```bash
cd backend
npm install
npm test
```

### 2. Frontend Local Development
Copy the environment template and set your deployed endpoint/Cognito values in `frontend/.env`:

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Required environment variable names in `frontend/.env` (never commit `.env`):
- `VITE_API_URL` — API Gateway HTTP API invoke URL (`https://4t9prarwf6.execute-api.ap-southeast-2.amazonaws.com`)
- `VITE_VERIFY_URL` — CloudFront verify distribution URL (`https://d2pc0yy73k75ca.cloudfront.net`)
- `VITE_USER_POOL_ID` — Cognito User Pool ID
- `VITE_CLIENT_ID` — Cognito App Client ID
- `VITE_ENABLE_DEMO_TOOLS` — Set to `"true"` to enable the safe Fraud Radar demo simulator button

Build production frontend bundle:

```bash
cd frontend
npm run build
```

---

## Deployment Summary (`ap-southeast-2` + Global Edge)

| Resource | Identifier / Endpoint |
|---|---|
| **Region** | `ap-southeast-2` (Sydney) + CloudFront Global Edge |
| **Amplify App** | `d93fcat2cbngr` (`main` branch) -> `https://main.d93fcat2cbngr.amplifyapp.com` |
| **CloudFront Distribution** | `E3M93Z07EQA41G` -> `https://d2pc0yy73k75ca.cloudfront.net` |
| **API Gateway HTTP API** | `4t9prarwf6` -> `https://4t9prarwf6.execute-api.ap-southeast-2.amazonaws.com` |
| **KMS Signing Key** | `alias/realpaper-signing` |
| **S3 Bucket** | `realpaper-certs-901808341890-aps2` |
| **Cognito User Pool / Client** | `ap-southeast-2_6URTtR6MR` / `gov942gf52katu3ls6oooqof5` |
| **DynamoDB Tables** | `Issuers`, `Certificates`, `VerificationLogs`, `Alerts` |
| **EventBridge / SNS** | `realpaper-suspicious-scan` -> `realpaper-alerts` |

---

## Security & Privacy Design

- **Non-Exportable Signing Key:** Signing happens via `kms:Sign` in AWS KMS; no Lambda or client ever holds the private key.
- **JWT-Enforced Issuer Isolation:** All `/issuer/*` routes validate the Cognito JWT via API Gateway's JWT authorizer, and the Lambda derives `issuerId` exclusively from `requestContext.authorizer.jwt.claims.sub` — never from request bodies or query strings.
- **No Raw PII in Public Endpoints or Scan Logs:** Public `/verify/{certId}` masks holder names (`First L.`) and strips emails. `VerificationLogs` stores only coarse CloudFront viewer city/country/region with 30-day TTL — never raw IP addresses or user emails.
- **Zero-Upload PDF Verification:** Drag-and-drop file verification hashes PDF bytes locally in the browser using `crypto.subtle.digest("SHA-256")`.
- **Private S3 Storage & Scoped IAM:** `Block Public Access` is enabled on S3; PDF downloads use short-lived presigned URLs (15 minutes) generated only for the owning issuer.

---

## Limitations & Future Scope

- **Issuer Approval Onboarding UI:** Currently, approved issuers are seeded in the `Issuers` table by an admin; a future release can add a self-service organization verification workflow.
- **Per-Issuer KMS Keys:** Currently, all approved issuers share `alias/realpaper-signing`; multi-tenant enterprise support can assign each organization its own KMS key ARN.
- **Letters, Approvals & Attend-to-Earn Credentials:** Extending the same canonical KMS-signed pipeline to official offer/bonafide letters and event check-in verification passes.

---

## Team — Team Felix (AWS CodeQuest 2026)

Built by **Team Felix** (4 members) for **AWS CodeQuest 2026 — Track 4**.
