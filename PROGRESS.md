# Progress Tracker

Last updated: 2026-12-13 15:40 IST

## Current phase
Phase 13 COMPLETE (Core SealPaper + Module A Fraud Radar). Security review passed, `docs/demo-recipients.csv`, judge-ready `README.md`, and `docs/SUBMISSION_PACK.md` created, backend unit tests (38/38) and frontend production build passing. Ready for final incognito/phone verification, recording the two demo videos, committing/pushing to GitHub, and submitting before deadline.

## Key decisions log
(Add one line per decision: time, decision, reason.)
- 2026-12-13 10:40 IST | Note: AWS CLI profile `code-quest` is currently configured for Region `ap-southeast-2` (new AWS experience project `901808341890`), whereas `PROJECT_CONTEXT.md` template specifies `ap-south-1`. Confirm final project Region before provisioning AWS resources.
- 2026-12-13 10:47 IST | Confirmed project Region is `ap-southeast-2` (Sydney), GitHub repo (`shadwalsr/Code-Quest`) is Public, and `help_level` is set to `HIGH`. Updated `PROJECT_CONTEXT.md`, `AGENTS.md`, `GEMINI.md`, and `CLAUDE.md`.
- 2026-12-13 12:34 IST | Approved Track 4: Real Paper (Core SealPaper first; Module A Fraud Radar recommended after Gate 1; Module B Attend-to-Earn stretch after Gate 2). Team size = 4. AWS provisioning = Option B (hybrid CLI/MCP + Console walkthroughs). Region = `ap-southeast-2`.
- 2026-12-13 12:35 IST | Completed Build Phase 0 scaffold: `.agent/rules/realpaper.md`, `docs/architecture.md`, `docs/ANTIGRAVITY_BUILD_GUIDE.md`, `.gitignore`, `backend/package.json` + `npm install`. Verified AWS Free Plan (`FREE`, `ACTIVE`, `$200.0 USD` credits remaining until 2027-06-12).
- 2026-12-13 12:44 IST | Completed Build Phase 1 (`backend/shared/canonical.js`, `backend/shared/signer.js`, `backend/test/core.test.js` — 11/11 tests green). Updated `backend/package.json` test script to `node --test` for Windows/Node 24 discovery.
- 2026-12-13 12:50 IST | Updated `.agent/rules/realpaper.md` and scaffolded `frontend/` (Vite + React + Tailwind v4) with consistent black/charcoal palette (`#09090B` bg, `#111113` sidebar, `#18181B` cards, `#60A5FA` electric blue buttons, `#34D399` emerald strictly for verified certificates, `#F87171` invalid, `#FBBF24` pending) and WAAPI-animated `HeroSection`.
- 2026-12-13 12:52 IST | Completed Build Phase 2 (`backend/issuer-api/pdf.js`, `backend/scripts/sample-pdf.mjs`, `backend/test/pdf.test.js` — 13/13 tests green, wrote `backend/tmp/sample.pdf`).
- 2026-12-13 12:55 IST | Completed Build Phase 3 (`backend/shared/geo.js`, `backend/verify-api/index.js`, `backend/test/helpers.js`, `backend/test/verify.test.js` — 24/24 unit tests passing).
- 2026-12-13 13:00 IST | Completed Build Phase 4 (`backend/issuer-api/index.js`, `backend/test/issuer.test.js` — 29/29 unit + integration tests passing).
- 2026-12-13 13:05 IST | Replaced hero horizon with Three.js WebGL `DashDomeField` (`InstancedMesh` + GLSL shaders + additive glow + top-rim scatter + CSS fallback) and monochrome black/charcoal hero (`#070708` -> `#0d0d0f`, `#ffffff` CTA button, staggered fade-up entrance). `vite build` passes; live browser inspection blocked until Chrome remote debugging is enabled.
- 2026-12-13 13:16 IST | Completed Build Phase 5 (`backend/scripts/build.mjs` using `archiver` v8 `ZipArchive`, `backend/scripts/get-token.mjs` using `amazon-cognito-identity-js` v10 `CognitoAuth`, `backend/README.md`). Built `dist/verify-api.zip` (3.9 KB) and `dist/issuer-api.zip` (255.6 KB) with `index.js` at zip root; 29/29 tests passing.
- 2026-12-13 13:32 IST | Provisioned Core AWS stack in `ap-southeast-2`: KMS `alias/realpaper-signing` (ECC_NIST_P256), DynamoDB `Issuers`/`Certificates`/`VerificationLogs` (Streams NEW_IMAGE + TTL), private S3 bucket `realpaper-certs-901808341890-aps2`, Cognito pool `ap-southeast-2_6URTtR6MR` (`issuers` group), `realpaper-verify-api` & `realpaper-issuer-api` Lambdas (`nodejs22.x` + least-privilege IAM roles), and HTTP API Gateway `realpaper-api` (`https://4t9prarwf6.execute-api.ap-southeast-2.amazonaws.com`) with JWT authorizer + 10/20 throttling. Public routes + 401 guard verified live.
- 2026-12-13 13:45 IST | Converted all 6 Stitch screens into React pages in `frontend/src/pages/` (`/`, `/v/:certId`, `/login`, `/issuer`, `/issuer/new`, `/issuer/radar`) using the Real Paper dark palette (`#09090B` bg, `#111113` sidebar, `#18181B` cards, `#60A5FA` electric blue buttons, `#34D399` emerald strictly for verified certificates, `#F87171` invalid, `#FBBF24` pending/alerts), keeping the WebGL `DashDomeField` `HeroSection` at the top of `/`. `npm run build` passed (64 modules).
- 2026-12-13 13:47 IST | Verified Cognito user `594ec478-9031-701f-3a2d-0a338c877844` in group `issuers`, seeded DynamoDB `Issuers` (`AWS Student Builder, Team Felix`, `APPROVED`), and created gitignored `frontend/.env` with `VITE_API_URL`, `VITE_USER_POOL_ID`, `VITE_CLIENT_ID`.
- 2026-12-13 14:56 IST | GATE 1 PASSED: Live E2E backend test succeeded on `RP-1417Q6XX1ZTV` (`VALID` + `DOCUMENT_ALTERED`), verified S3 PDF (6257B, AES256), DynamoDB `verifyCount=2`, `VerificationLogs` (2 entries + TTL), CloudWatch log groups, and CloudTrail `Sign` event.
- 2026-12-13 15:16 IST | Wired live Cognito v10 (`auth.js`, `ProtectedRoute`, `Login`, `Layout`), `html5-qrcode` QR scanner (`Home`), `papaparse` CSV + `jszip` ZIP download (`NewBatch`), `Dashboard` download/revoke/scans, and `FraudRadar` UI; built Module A backend (`fraud-radar/rules.js`, `fraud-radar/index.js`, `issuer-api` Module A routes — 38/38 tests passing) and provisioned Module A AWS stack (`Alerts`, SNS `realpaper-alerts`, EventBridge `realpaper-suspicious-scan`, Stream trigger, CloudFront `E3M93Z07EQA41G`).
- 2026-12-13 15:20 IST | Verified live CloudFront distribution `d2pc0yy73k75ca.cloudfront.net/verify/RP-1417Q6XX1ZTV` -> `VALID`, logged real viewer location (`Bhubaneswar, IN, Odisha`) to `VerificationLogs`, and confirmed `realpaper-fraud-radar` Stream invocation (`/aws/lambda/realpaper-fraud-radar`).
- 2026-12-13 15:25 IST | Phase 12 deployed: Amplify Hosting app `realpaper` (`d93fcat2cbngr`, branch `main`) live at `https://main.d93fcat2cbngr.amplifyapp.com` with SPA 200 rewrite; updated API Gateway `4t9prarwf6` CORS & `realpaper-issuer-api` `PUBLIC_BASE_URL`; verified CloudFront CORS (`access-control-allow-origin: https://main.d93fcat2cbngr.amplifyapp.com`) and confirmed SNS email subscription (`realpaper-alerts`).
- 2026-12-13 15:40 IST | Completed Phase 13 polish & submission pack: ran security/gitignore/budget audit (3 active AWS budgets verified, no leaked secrets/PII), created `docs/demo-recipients.csv` (12 Indian demo recipients), renamed `readme.md` -> `README.md` with accurate 13-service architecture & Mermaid diagram, created `docs/SUBMISSION_PACK.md` (submission copy + <=10 min Project & AWS demo scripts + checklist), and re-verified `backend` `npm test` (38/38 passing) + `frontend` `npm run build`.
- 2026-12-13 15:49 IST | Added `CertificatePreviewCard.jsx` to `/v/:certId` (`Result.jsx`) with a Coursera-style visual credential sheet (masked recipient name, title, event, issuer, issue date, 5 plain-English credential summary lines, status badge/watermark, and copy-link button); deployed to Amplify Job 7 (`SUCCEED`, HTTP 200).

## Architecture
```mermaid
flowchart TD
    I[Issuer] --> FE
    V[Verifier] --> FE
    FE["React app on AWS Amplify Hosting"]

    FE -- login --> COG[Amazon Cognito]
    FE -- "issuer calls (JWT)" --> APIGW["Amazon API Gateway<br/>HTTP API (ap-southeast-2)"]
    FE -- "public verify" --> CF["Amazon CloudFront<br/>adds viewer city / country"]
    CF --> APIGW

    APIGW -- JWT check --> COG
    APIGW -- "/issuer/*" --> LI["Lambda issuer-api<br/>generate, sign, revoke, list, alerts"]
    APIGW -- "/verify/*" --> LV["Lambda verify-api<br/>read-only checks + scan log"]

    LI -- Sign --> KMS[("AWS KMS<br/>ECC P-256 key")]
    LV -- GetPublicKey --> KMS
    LI --> S3[("S3 private bucket<br/>certificate PDFs")]
    LI --> DDB[("DynamoDB<br/>Issuers, Certificates,<br/>VerificationLogs, Alerts")]
    LV --> DDB

    DDB -- "Streams: new scan" --> LR["Lambda fraud-radar<br/>(Module A)"]
    LR --> DDB
    LR -- PutEvents --> EB[Amazon EventBridge]
    EB -- rule --> SNS["Amazon SNS<br/>email alert"]
    LR -. metrics .-> CW[CloudWatch]

    LI -. logs .-> CW
    LV -. logs .-> CW
    KMS -. "every use recorded" .-> CT[CloudTrail]
```

Services (Region: `ap-southeast-2`, except global CloudFront):
- Core (9): AWS KMS, AWS Lambda (`issuer-api`, `verify-api`), Amazon API Gateway (HTTP API), Amazon DynamoDB (`Issuers`, `Certificates`, `VerificationLogs`), Amazon S3, Amazon Cognito, AWS Amplify Hosting, Amazon CloudWatch, AWS CloudTrail.
- Module A (+4): Amazon CloudFront, DynamoDB Streams (`fraud-radar` Lambda), Amazon EventBridge, Amazon SNS (+ `Alerts` table).
- Module B (stretch): `Events`, `Attendees` DynamoDB tables (+ optional Amazon SES).

## Task checklist
- [x] Track analysed and idea chosen
- [x] Architecture approved
- [ ] AWS project verified (region ap-southeast-2, budget alert/spend limit checked, MFA on sign-in)
- [x] Project folder structure created, .gitignore set up BEFORE first commit
- [x] Frontend essentials built
- [x] Backend and API built
- [x] Database set up
- [x] AWS services integrated and individually tested
- [ ] Main end-to-end flow works locally
- [ ] Deployed to AWS and working on another device (phone, mobile data)
- [x] README with architecture diagram written
- [x] Project description written (with AI tools, libraries, test login)
- [ ] Project demo video recorded (10 min max)
- [ ] AWS demo video recorded (10 min max)
- [ ] All links tested in a private window
- [ ] Submitted (target 8:00 pm, deadline 10:00 pm)
- [ ] Services left running until night of 16 December

## AWS resources created
| Service | Resource name | Region | Purpose | Console URL or ID | Created at |
|---|---|---|---|---|---|
| AWS KMS | `alias/realpaper-signing` | `ap-southeast-2` | ECC P-256 signing key (non-exportable) | `arn:aws:kms:ap-southeast-2:901808341890:key/60d65f7f-e23e-4285-a2b4-b432f848d224` | 2026-12-13 13:26 IST |
| Amazon DynamoDB | `Issuers` | `ap-southeast-2` | Approved issuers lookup | `Issuers` (on-demand) | 2026-12-13 13:26 IST |
| Amazon DynamoDB | `Certificates` | `ap-southeast-2` | Certificate records + GSI `issuer-index` | `Certificates` (on-demand) | 2026-12-13 13:27 IST |
| Amazon DynamoDB | `VerificationLogs` | `ap-southeast-2` | Public scan logs (Streams `NEW_IMAGE` + TTL `ttl`) | `VerificationLogs` (on-demand) | 2026-12-13 13:27 IST |
| Amazon S3 | `realpaper-certs-901808341890-aps2` | `ap-southeast-2` | Private PDF storage (Block Public Access ON) | `arn:aws:s3:::realpaper-certs-901808341890-aps2` | 2026-12-13 13:27 IST |
| Amazon Cognito | `realpaper-issuers` (`realpaper-web`) | `ap-southeast-2` | Admin-only issuer auth + `issuers` group | Pool `ap-southeast-2_6URTtR6MR` / Client `gov942gf52katu3ls6oooqof5` | 2026-12-13 13:27 IST |
| AWS IAM | `realpaper-verify-api-role`, `realpaper-issuer-api-role` | Global | Least-privilege Lambda execution roles | Inline policies scoped to specific resources | 2026-12-13 13:28 IST |
| AWS Lambda | `realpaper-verify-api` | `ap-southeast-2` | Public verification + KMS `GetPublicKey` + scan log | `arn:aws:lambda:ap-southeast-2:901808341890:function:realpaper-verify-api` | 2026-12-13 13:28 IST |
| AWS Lambda | `realpaper-issuer-api` | `ap-southeast-2` | Authenticated issue, sign, list, download, revoke | `arn:aws:lambda:ap-southeast-2:901808341890:function:realpaper-issuer-api` | 2026-12-13 13:28 IST |
| Amazon API Gateway | `realpaper-api` | `ap-southeast-2` | HTTP API ($default, throttling 10/20, JWT authorizer) | `https://4t9prarwf6.execute-api.ap-southeast-2.amazonaws.com` (ID `4t9prarwf6`) | 2026-12-13 13:29 IST |
| Amazon DynamoDB | `Alerts` | `ap-southeast-2` | Fraud Radar alerts (PK `issuerId`, SK `alertId`) | `Alerts` (on-demand) | 2026-12-13 15:12 IST |
| Amazon SNS | `realpaper-alerts` | `ap-southeast-2` | Email alert delivery (`shadwalsr@gmail.com`) | `arn:aws:sns:ap-southeast-2:901808341890:realpaper-alerts` | 2026-12-13 15:12 IST |
| AWS Lambda + ESM | `realpaper-fraud-radar` | `ap-southeast-2` | Stream consumer (`VerificationLogs` INSERT) + EMF metric | ESM `b5ef6674-6e31-4f3f-9953-bdaf20051241` | 2026-12-13 15:13 IST |
| Amazon EventBridge | `realpaper-suspicious-scan` | `ap-southeast-2` | Routes `SuspiciousScan` events to SNS | `arn:aws:events:ap-southeast-2:901808341890:rule/realpaper-suspicious-scan` | 2026-12-13 15:13 IST |
| Amazon CloudFront | `realpaper-verify` (`realpaper-location` ORP) | Global | Injects `CloudFront-Viewer-*` city/country/lat/lon headers | `https://d2pc0yy73k75ca.cloudfront.net` (`E3M93Z07EQA41G`) | 2026-12-13 15:14 IST |
| AWS Amplify Hosting | `realpaper` (`main`) | `ap-southeast-2` | React SPA hosting + 200 SPA rewrite rule | `https://main.d93fcat2cbngr.amplifyapp.com` (`d93fcat2cbngr`) | 2026-12-13 15:24 IST |

## Environment variables (names only, NEVER values)
| Name | Where used | Where the value is stored |
|---|---|---|
| `TABLE_CERTS`, `TABLE_ISSUERS`, `TABLE_LOGS`, `KMS_KEY_ID` | `realpaper-verify-api` | AWS Lambda configuration (`ap-southeast-2`) |
| `TABLE_CERTS`, `TABLE_ISSUERS`, `TABLE_ALERTS`, `TABLE_LOGS`, `BUCKET`, `KMS_KEY_ID`, `PUBLIC_BASE_URL`, `ENABLE_DEMO_TOOLS` | `realpaper-issuer-api` | AWS Lambda configuration (`ap-southeast-2`) |
| `TABLE_LOGS`, `TABLE_CERTS`, `TABLE_ALERTS`, `EVENT_BUS` | `realpaper-fraud-radar` | AWS Lambda configuration (`ap-southeast-2`) |
| `VITE_API_URL`, `VITE_VERIFY_URL`, `VITE_USER_POOL_ID`, `VITE_CLIENT_ID`, `VITE_ENABLE_DEMO_TOOLS` | `frontend/src/lib/config.js` | `frontend/.env` (local) / Amplify Console env vars |

## Errors and fixes log
| Time | Error | Cause | Fix |
|---|---|---|---|
| 2026-12-13 14:47 IST | `UV_HANDLE_CLOSING` assertion & `NotAuthorizedException` in `get-token.mjs` | Creating multiple `readline` interfaces on Windows Node 24 + multi-line paste swallowing prompt | Switched `get-token.mjs` to single `readline/promises` async iterator (`rl.close()` in `finally`); set permanent password via `admin-set-user-password` |
| 2026-12-13 15:12 IST | `CreateEventSourceMapping` trusted entity error on `realpaper-fraud-radar-role` | Trust policy had `ArnLike aws:SourceArn` matching function ARN during ESM check | Updated trust policy to `aws:SourceAccount` only (`update-assume-role-policy`), then created ESM |
| 2026-12-13 15:27 IST | Blank white page on Amplify (`assets/index-*.js` 404) | Windows `.NET ZipFile::CreateFromDirectory` wrote `\` backslashes in zip entries (`assets\...`) | Rebuilt zip with Node `archiver` (`assets/...` POSIX forward slashes) and redeployed (`SUCCEED`, 200 OK) |
| 2026-12-13 15:32 IST | `Failed to fetch` on `/v/RP-1417Q6XX1ZTV` via CloudFront | `api.js` sent `Content-Type` on `GET` (triggering `OPTIONS` preflight) and CloudFront ORP didn't forward `Access-Control-Request-*` | Omitted `Content-Type` on bodyless `GET` in `api.js`, added CORS preflight headers to CloudFront ORP `realpaper-location`, redeployed (`OPTIONS` 204 & `GET` 200 ACAO verified) |
| 2026-12-13 15:43 IST | `NOT_FOUND` on iPhone when viewing `RP- 1417Q6XX1ZTV` | Mobile copy-paste / iOS text selection inserted a space (or Unicode dash) after `RP-` before passing to `/verify/` | Updated `normalizeCertId` in `frontend/src/lib/crypto.js`, `frontend/src/pages/Result.jsx`, and `backend/shared/canonical.js` to strip whitespace and normalize Unicode dashes; redeployed `realpaper-verify-api` & Amplify Job 6 (`SUCCEED`, spaced ID live test `VALID`) |

## Interview Q&A (update as we build)
- **Why do we sign a canonical string, and what does the signature prove?** `canonicalize()` outputs certificate fields (including `pdfSha256`) in one fixed JSON key order so the exact same bytes are signed at issue time and rebuilt at verification time. The AWS KMS ECDSA P-256 signature proves the record was issued with our unexportable KMS key and was not modified in DynamoDB; `pdfSha256` proves the PDF itself was not altered. `status`, `recipientEmail`, and `verifyCount` sit outside the signature so revocation and scan counts can update without breaking the signature.
- **How is the frontend secured?** Public pages never hold secrets or private keys; `frontend/.env` stores only public Cognito pool/client IDs and the API Gateway URL, while issuer routes attach a Cognito ID token via `src/lib/api.js`.
