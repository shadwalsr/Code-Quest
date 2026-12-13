# Real Paper — Workspace Rules

## Project
Real Paper is a certificate verification platform for AWS CodeQuest 2026 (Track 4).
Issuers (approved colleges/clubs) bulk-generate certificates from a CSV. Each certificate is a PDF
with a QR code and is digitally signed using AWS KMS. Anyone can verify a certificate publicly.
Read `docs/architecture.md` before every task. It is the source of truth.
Project AWS Region: `ap-southeast-2` (Sydney), AWS CLI profile `code-quest` (new AWS experience).

## Hard rules
1. NEVER write secrets, passwords, access keys or tokens into code or files. NEVER ask me for credentials.
   Config comes from environment variables. For AWS provisioning, follow Option B (hybrid CLI/MCP with `code-quest` profile + clear Console explanations so the team can verify and demo everything).
2. Stack is fixed: React + Vite + Tailwind (frontend); Node.js 20 Lambda (backend, source in ES modules,
   bundled with esbuild to CommonJS); AWS SDK v3 (provided by the Lambda runtime, so mark it external);
   pdf-lib, qrcode; Node built-in `crypto`; Node built-in test runner (`node --test`).
3. Do not add dependencies or features that are not in `docs/architecture.md` without asking me first.
   Forbidden: generative AI, payments, databases other than DynamoDB, extra pages, user sign-up.
4. Developer OS is Windows. All scripts must be cross-platform Node scripts (no bash-only commands).
5. The signed canonical string is built ONLY by `canonicalize()` in `backend/shared/canonical.js`.
   Field order is fixed: `v, certId, issuerId, recipientName, title, eventName, role, issueDate, pdfSha256`.
   `status`, `recipientEmail`, `revokedAt`, `verifyCount` are NEVER part of the signature.
6. Privacy: public API responses NEVER include email, full name, signature, S3 key or issuerId.
   Only the masked holder name (e.g. "Ananya S.").
7. Authorization: `issuerId` is ALWAYS taken from the verified JWT (Cognito `sub`), never from the request body
   or query. An issuer can only list, download or revoke their own certificates.
8. Lambda env vars used: `TABLE_CERTS`, `TABLE_ISSUERS`, `TABLE_LOGS`, `BUCKET`, `KMS_KEY_ID`, `PUBLIC_BASE_URL`,
   and for the optional modules: `TABLE_ALERTS`, `EVENT_BUS`, `ENABLE_DEMO_TOOLS`, `TABLE_EVENTS`, `TABLE_ATTENDEES`.
   Do NOT use `AWS_REGION` as a custom variable (reserved); read it from the runtime.
9. Make backend logic testable: handlers receive dependencies (`db`, `signer`, `s3`, `clock`) via a factory
   `createHandler(deps)`. `index.js` wires the real AWS clients. Tests use fakes and a local ECDSA signer.
10. Code style: small files, clear names, comments that explain WHY. No clever tricks. A beginner must be able to read it.
11. After every task, end with: (a) list of files created/changed, (b) a 5-line plain-English explanation,
    (c) the exact commands I should run to test it.
12. UI style: black/charcoal theme (`#09090B` main background, `#111113` sidebar, `#18181B` dashboard cards), electric blue `#60A5FA` for buttons, `#FAFAFA` headings, `#A1A1AA` body text; status badges strictly `#34D399` emerald ONLY for verified certificates, `#F87171` red for invalid/tampered, `#FBBF24` amber for pending/revoked; rounded-xl cards, large status banners, mobile-first, accessible
    (labels, contrast, focus states). Plain-English copy.
13. Scan logs (`VerificationLogs`): store only `ts, certId, issuerId, result, method, city, country, region, lat, lon, synthetic, ttl`.
    NEVER store an IP address or user agent. TTL 30 days. Log ONLY certificates that exist (never `NOT_FOUND`). Public/issuer API responses never return lat/lon.
14. Optional modules (Module A Fraud Radar, Module B Attend-to-Earn) are built ONLY when I give you that module's prompt.
    Until then, do not add module code. The one exception: Phase 3 writes the extended log fields and `shared/geo.js`.
15. Fraud alert wording is "unusual scan pattern - review". Never write "fraud" in user-visible alert text.

## API contract (frontend and backend must both follow this exactly)
- `GET  /verify/{certId}?sha256=<64 hex, optional>`  (public)
  -> `{ result: VALID|REVOKED|DOCUMENT_ALTERED|RECORD_TAMPERED|NOT_FOUND, fileMatch: true|false|null, certificate?: { certId, holder (masked), title, eventName, issuer (name), issueDate, attendanceVerified }, revokedAt?, revokedReason?, checkedAt }`
- `GET  /public-key`  (public) -> `{ alg: "ECDSA_SHA_256", pem: "-----BEGIN PUBLIC KEY-----..." }`
- `POST /issuer/certificates`  (JWT)
    body: `{ eventName, title, issueDate (YYYY-MM-DD), batchId, rows: [{ name, email?, role }] }`  (max 10 rows)
    -> `{ results: [ { index, ok:true, certId, name, pdfBase64 } | { index, ok:false, error } ] }`
- `GET  /issuer/certificates`  (JWT)
    -> `{ items: [ { certId, recipientName, role, eventName, title, issueDate, status, createdAt, verifyCount, revokedReason? } ] }`
- `GET  /issuer/certificates/{certId}/download`  (JWT) -> `{ url }`   (5-minute presigned S3 URL)
- `POST /issuer/certificates/{certId}/revoke`  (JWT)  body: `{ reason }` -> `{ ok: true }`
- Errors: `{ error: "message" }` with HTTP 400/401/403/404/500.
- Verify response certificate object also has `attendanceVerified` (boolean; true only when the stored source is `"CHECKIN"`).
- (Module A, JWT) `GET /issuer/alerts?status=OPEN|DISMISSED` -> `{ items:[{alertId, certId, rule, summary, details, status, createdAt}] }`
- (Module A, JWT) `POST /issuer/alerts/{alertId}/dismiss` -> `{ ok:true }`
- (Module A, JWT) `GET /issuer/certificates/{certId}/scans` -> `{ items:[{ts, city, country, result, method, synthetic}] }`
- (Module A, JWT) `POST /issuer/demo/simulate-scans`  body `{ certId }` -> `{ ok:true, inserted:4 }`  (404 unless `ENABLE_DEMO_TOOLS=true`)
- (Module B) JWT: `POST/GET /issuer/events`, `POST /issuer/events/{id}/status`, `GET /issuer/events/{id}/qr-token`, `GET /issuer/events/{id}/attendees`
- (Module B) PUBLIC: `GET /checkin/{eventId}` -> `{ eventName, open }`; `POST /checkin` `{ eventId, token, name, email }` -> `{ ok:true }`
- (Module B) `POST /issuer/certificates` may also carry `eventId`; the server then only issues to checked-in emails.
