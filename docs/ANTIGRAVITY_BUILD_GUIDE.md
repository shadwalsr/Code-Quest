# REAL PAPER â€” Antigravity Build Guide (v2)

> Companion to `architecture.md`. That file says **what** we build. This file says **how to get Antigravity to build it, phase by phase**, with the exact prompts to paste, the tests that prove each phase works, and the steps only a human can do.
>
> **v2:** adds **Module A (Fraud Radar, recommended)** and **Module B (Attend-to-Earn, stretch)** in Part B2, and updates the core phases so the scan logs carry location. Do the core first. Modules start only after the decision gates in Part B2 and Part D.
>
> Legend: ðŸ¤– = Antigravity does it Â· ðŸ§‘ = you do it (AWS Console / browser / terminal) Â· âœ… = acceptance test (must pass before moving on) Â· ðŸ’¾ = git commit

Antigravity's menus change between versions. If a button is named slightly differently, look for the closest match.

---

## PART A â€” How to work with Antigravity (read once, 5 minutes)

### A1. Setup
1. ðŸ§‘ Create the repo folder `real-paper/`, open it in Antigravity (**File â†’ Open Folder**).
2. ðŸ§‘ Copy `architecture.md` and this guide into `real-paper/docs/` (create the folder). The agent can then read them.
3. ðŸ§‘ Pick the strongest model in the model dropdown. If you hit a rate limit, switch to another model and continue.
4. ðŸ§‘ Settings to choose:
   - **Mode: Planning** for every new phase (the agent writes a plan you can approve). Use **Fast** only for tiny fixes.
   - **Terminal command policy: "Request review"** (it asks before running commands). Do **not** use "Always proceed".
   - **Review policy: "Request review"** (so you approve the implementation plan).
5. ðŸ§‘ Tell me your OS (Windows / macOS) so scripts work. Replace `<OS>` in the rules file below.

### A2. The workflow for every phase
```
1. Open a NEW agent conversation for each phase (keeps context clean).
2. Paste the phase prompt.
3. Read the plan the agent shows. Check: right files? no extra features? Approve.
4. Let it build. Approve terminal commands you understand (npm install, npm test, node scripts).
5. Run the âœ… acceptance test yourself.
6. Pass  â†’ ðŸ’¾ commit, move on.
   Fail  â†’ use a Debug prompt (Part C). Don't move on with a broken step.
```

### A3. Golden rules
- **One phase at a time.** Never paste two phases together.
- **Never give the agent AWS credentials, passwords or tokens.** It must never run `aws` commands. You do all AWS Console work and deploy by uploading zip files.
- **Make it explain.** After each phase paste the *Explain* prompt (Part C) and read the answer. You must be able to defend this code to judges.
- **No extras.** If the agent proposes features not in `architecture.md`, say no.
- **Use Antigravity's browser** (or your own) to test the UI at `http://localhost:5173`, and ask it to take screenshots when debugging layout.

### A4. Config sheet (fill in as you go, keep in a private note, NOT in git)
| Item | Value |
|---|---|
| Region | `ap-southeast-2` |
| KMS alias | `alias/realpaper-signing` |
| KMS key ARN | |
| Tables | `Issuers`, `Certificates` (GSI `issuer-index`), `VerificationLogs` |
| S3 bucket | |
| Cognito User Pool ID | |
| Cognito App Client ID | |
| Your issuer's Cognito `sub` | |
| API Gateway URL | |
| Amplify URL | |
| CloudFront URL (Module A) | |
| `Alerts` table (Module A) | `Alerts` |
| SNS topic (Module A) | `realpaper-alerts` (email subscription confirmed?) |
| `Events`, `Attendees` tables (Module B) | |

---

## PART B â€” The phases

| Phase | What | Who | Time |
|---|---|---|---|
| 0 | Rules file + project scaffold | ðŸ¤– | 15 min |
| 1 | Core logic (canonical, signer, ID, masking) + tests | ðŸ¤– | 30 min |
| 2 | PDF + QR generator | ðŸ¤– | 25 min |
| 3 | `verify-api` Lambda code + tests | ðŸ¤– | 35 min |
| 4 | `issuer-api` Lambda code + tests | ðŸ¤– | 45 min |
| 5 | Build scripts + token helper | ðŸ¤– | 15 min |
| 6 | Deploy backend to AWS + curl tests | ðŸ§‘ (+ðŸ¤– debug) | 60 min |
| 7 | Frontend scaffold + design system | ðŸ¤– | 25 min |
| 8 | Public pages: Home + Result | ðŸ¤– | 50 min |
| 9 | Auth: login + protected routes | ðŸ¤– | 30 min |
| 10 | Dashboard + revoke | ðŸ¤– | 40 min |
| 11 | New batch (CSV â†’ generate â†’ ZIP) | ðŸ¤– | 45 min |
| 12 | Deploy frontend + phone testing | ðŸ§‘ | 40 min |
| **A1â€“A6** | **Module A: Fraud Radar** (rules, Lambda, API, AWS setup, UI, E2E) | ðŸ¤– + ðŸ§‘ | **3â€“4 h** |
| **B1â€“B4** | **Module B: Attend-to-Earn** (stretch) | ðŸ¤– + ðŸ§‘ | 3â€“4 h |
| 13 | Polish, README, demo data, final QA (covers whichever modules are done) | ðŸ¤–+ðŸ§‘ | 60 min |

Core is about 8 hours. Module A adds 3â€“4 hours and is only realistic with 3+ people or fast progress. Decision gates are in Part B2.

Core total about 8 hours of work. If you're tight on time, phases 0â€“6 are one person (backend) and 7â€“11 another (frontend), working in parallel after the **API contract** in Phase 0 is fixed.

---

## PHASE 0 â€” Rules file and scaffold

**Goal:** the agent always knows the project's rules, and the folder structure exists.

### 0.1 ðŸ§‘ Create the rules file
In Antigravity open the **Customizations / Rules** panel and add a **workspace rule**, or create the file manually at `.agent/rules/realpaper.md`. Paste:

```markdown
# Real Paper â€” Workspace Rules

## Project
Real Paper is a certificate verification platform for AWS CodeQuest 2026 (Track 4).
Issuers (approved colleges/clubs) bulk-generate certificates from a CSV. Each certificate is a PDF
with a QR code and is digitally signed using AWS KMS. Anyone can verify a certificate publicly.
Read docs/architecture.md before every task. It is the source of truth.

## Hard rules
1. NEVER write secrets, passwords, access keys or tokens into code or files. NEVER read ~/.aws.
   NEVER run `aws` CLI commands. NEVER ask me for credentials. Config comes from environment variables.
2. Stack is fixed: React + Vite + Tailwind (frontend); Node.js 20 Lambda (backend, source in ES modules,
   bundled with esbuild to CommonJS); AWS SDK v3 (provided by the Lambda runtime, so mark it external);
   pdf-lib, qrcode; Node built-in `crypto`; Node built-in test runner (`node --test`).
3. Do not add dependencies or features that are not in docs/architecture.md without asking me first.
   Forbidden: generative AI, payments, databases other than DynamoDB, extra pages, user sign-up.
4. Developer OS is <OS>. All scripts must be cross-platform Node scripts (no bash-only commands).
5. The signed canonical string is built ONLY by `canonicalize()` in backend/shared/canonical.js.
   Field order is fixed: v, certId, issuerId, recipientName, title, eventName, role, issueDate, pdfSha256.
   `status`, `recipientEmail`, `revokedAt`, `verifyCount` are NEVER part of the signature.
6. Privacy: public API responses NEVER include email, full name, signature, S3 key or issuerId.
   Only the masked holder name (e.g. "Ananya S.").
7. Authorization: `issuerId` is ALWAYS taken from the verified JWT (Cognito `sub`), never from the request body
   or query. An issuer can only list, download or revoke their own certificates.
8. Lambda env vars used: TABLE_CERTS, TABLE_ISSUERS, TABLE_LOGS, BUCKET, KMS_KEY_ID, PUBLIC_BASE_URL,
   and for the optional modules: TABLE_ALERTS, EVENT_BUS, ENABLE_DEMO_TOOLS, TABLE_EVENTS, TABLE_ATTENDEES.
   Do NOT use AWS_REGION as a custom variable (reserved); read it from the runtime.
9. Make backend logic testable: handlers receive dependencies (db, signer, s3, clock) via a factory
   `createHandler(deps)`. `index.js` wires the real AWS clients. Tests use fakes and a local ECDSA signer.
10. Code style: small files, clear names, comments that explain WHY. No clever tricks. A beginner must be able to read it.
11. After every task, end with: (a) list of files created/changed, (b) a 5-line plain-English explanation,
    (c) the exact commands I should run to test it.
12. UI style: white background, indigo accent, rounded-xl cards, large status banners, mobile-first, accessible
    (labels, contrast, focus states). Plain-English copy.
13. Scan logs (VerificationLogs): store only ts, certId, issuerId, result, method, city, country, region, lat, lon, synthetic, ttl.
    NEVER store an IP address or user agent. TTL 30 days. Log ONLY certificates that exist (never NOT_FOUND). Public/issuer API responses never return lat/lon.
14. Optional modules (Module A Fraud Radar, Module B Attend-to-Earn) are built ONLY when I give you that module's prompt.
    Until then, do not add module code. The one exception: Phase 3 writes the extended log fields and shared/geo.js.
15. Fraud alert wording is "unusual scan pattern - review". Never write "fraud" in user-visible alert text.

## API contract (frontend and backend must both follow this exactly)
- GET  /verify/{certId}?sha256=<64 hex, optional>  (public)
  -> { result: VALID|REVOKED|DOCUMENT_ALTERED|RECORD_TAMPERED|NOT_FOUND,
       fileMatch: true|false|null,
       certificate?: { certId, holder (masked), title, eventName, issuer (name), issueDate },
       revokedAt?, revokedReason?, checkedAt }
- GET  /public-key  (public) -> { alg: "ECDSA_SHA_256", pem: "-----BEGIN PUBLIC KEY-----..." }
- POST /issuer/certificates  (JWT)
    body: { eventName, title, issueDate (YYYY-MM-DD), batchId, rows: [{ name, email?, role }] }  (max 10 rows)
    -> { results: [ { index, ok:true, certId, name, pdfBase64 } | { index, ok:false, error } ] }
- GET  /issuer/certificates  (JWT)
    -> { items: [ { certId, recipientName, role, eventName, title, issueDate, status, createdAt, verifyCount, revokedReason? } ] }
- GET  /issuer/certificates/{certId}/download  (JWT) -> { url }   (5-minute presigned S3 URL)
- POST /issuer/certificates/{certId}/revoke  (JWT)  body: { reason } -> { ok: true }
- Errors: { error: "message" } with HTTP 400/401/403/404/500.
- Verify response certificate object also has attendanceVerified (boolean; true only when the stored source is "CHECKIN").
- (Module A, JWT) GET /issuer/alerts?status=OPEN|DISMISSED -> { items:[{alertId, certId, rule, summary, details, status, createdAt}] }
- (Module A, JWT) POST /issuer/alerts/{alertId}/dismiss -> { ok:true }
- (Module A, JWT) GET /issuer/certificates/{certId}/scans -> { items:[{ts, city, country, result, method, synthetic}] }
- (Module A, JWT) POST /issuer/demo/simulate-scans  body { certId } -> { ok:true, inserted:4 }  (404 unless ENABLE_DEMO_TOOLS=true)
- (Module B) JWT: POST/GET /issuer/events, POST /issuer/events/{id}/status, GET /issuer/events/{id}/qr-token, GET /issuer/events/{id}/attendees
- (Module B) PUBLIC: GET /checkin/{eventId} -> { eventName, open }; POST /checkin { eventId, token, name, email } -> { ok:true }
- (Module B) POST /issuer/certificates may also carry eventId; the server then only issues to checked-in emails.
```

Replace `<OS>` with `Windows` or `macOS`.

### 0.2 ðŸ¤– Scaffold prompt
```text
Read .agent/rules/realpaper.md and docs/architecture.md fully first.

Task: create the project scaffold only. Do not write business logic yet.

1. Create this structure:
   backend/
     package.json            (type: module; scripts: test, build, zip)
     shared/                 (empty for now, with .gitkeep)
     verify-api/             (empty)
     issuer-api/             (empty)
     test/                   (empty)
     scripts/                (empty)
   frontend/                 (do NOT create yet)
   docs/
   .gitignore                (node_modules, dist, .env, .env.*, !.env.example, *.zip, tmp/, .DS_Store)
   README.md                 (title + one-line description only for now)
2. backend/package.json dependencies: pdf-lib, qrcode.
   devDependencies: esbuild, archiver.
   Do NOT add the AWS SDK as a dependency of the bundle (the Lambda runtime provides it), but add
   @aws-sdk/client-kms, @aws-sdk/client-dynamodb, @aws-sdk/lib-dynamodb, @aws-sdk/client-s3,
   @aws-sdk/s3-request-presigner as devDependencies so local imports resolve.
3. Run `npm install` inside backend/ (ask me for review).
4. Initialise nothing in git; I will do that.

End with the files-created list and the commands to test.
```

âœ… **Test:** `cd backend && npm install` finishes with no errors; folders exist.
ðŸ’¾ `git init`, create a **public** GitHub repo, then `git add . && git commit -m "phase 0: scaffold + rules" && git push`.

---

## PHASE 1 â€” Core logic (no AWS needed)

**Goal:** the cryptographic heart works locally with tests. This is the most important code in the project.

### 1.1 ðŸ¤– Prompt
```text
Read .agent/rules/realpaper.md and docs/architecture.md (sections 3.3 and 4).

Task: implement the shared core with unit tests. Pure Node, no AWS calls except inside the KMS signer factory.

Create backend/shared/canonical.js exporting:
- canonicalize(record): returns a JSON string with keys in EXACT order:
  v (always 1), certId, issuerId, recipientName, title, eventName, role, issueDate, pdfSha256.
  Build it manually with an explicit object literal so key order can never change. Trim nothing here.
- makeCertId(): "RP-" + 12 random characters using crypto.randomBytes and the Crockford base32 alphabet
  "0123456789ABCDEFGHJKMNPQRSTVWXYZ" (no I, L, O, U). Must be unbiased (use rejection sampling or 32 divides 256 evenly:
  32 symbols so `byte & 31` is unbiased).
- CERT_ID_REGEX: /^RP-[0-9A-HJKMNP-TV-Z]{12}$/
- normalizeCertId(input): trim, uppercase, return the id or null if it does not match the regex.
- maskName(fullName): two or more words -> first word + " " + first letter of the last word + "." (e.g. "Ananya Sharma" -> "Ananya S.",
  "Rahul Kumar Das" -> "Rahul D."); one word -> first letter + "***". Handle extra spaces.
- sha256Hex(bufferOrString): lowercase hex using crypto.createHash.
- validateRow({name,email,role}): returns {ok:true, value} with trimmed/cleaned values, or {ok:false, error}.
  Rules: name required, 2 to 80 chars, collapse inner whitespace, only printable Latin characters (letters, spaces, . ' -)
  because the PDF font supports Latin only; email optional but must look like an email if present; role defaults to "Participant",
  max 40 chars.
- validateBatchMeta({eventName,title,issueDate,batchId}): eventName 3-100 chars, title 3-100 chars,
  issueDate YYYY-MM-DD and a real date, batchId non-empty string up to 64 chars.

Create backend/shared/signer.js exporting:
- createKmsSigner({kmsClient, keyId}): returns { sign(canonicalString) -> base64 signature, getPublicKeyPem() -> PEM string (cached after first call) }.
  Sign with SignCommand: MessageType "DIGEST", Message = sha256 digest of the canonical string (Buffer), SigningAlgorithm "ECDSA_SHA_256".
  getPublicKeyPem uses GetPublicKeyCommand (returns DER SPKI) and converts to PEM.
- createLocalSigner(): generates an ECDSA P-256 key pair with crypto.generateKeyPairSync, same interface. For tests only.
- verifySignature(canonicalString, signatureBase64, publicKeyPem): boolean using crypto.verify("sha256", data,
  {key: publicKeyPem, dsaEncoding: "der"}, signatureBuffer). Never throws; returns false on any error.

Write tests in backend/test/core.test.js using `node --test`:
- canonicalize is stable: same input -> same string; changing one field changes the string; extra fields are ignored.
- makeCertId matches the regex; 1000 generated ids are all unique.
- normalizeCertId handles lowercase/spaces and rejects bad input.
- maskName cases above plus odd input (leading/trailing spaces, single name).
- validateRow accepts good rows and rejects: empty name, 200-char name, Hindi/emoji characters, bad email.
- local signer: sign then verify -> true; modify one character of the canonical string -> false; modify signature -> false; garbage signature -> false (no throw).

Add "test": "node --test backend/test" style script that works from the backend folder.
End with the files list, a plain-English explanation of how signing and verification work, and the test command.
```

âœ… **Test:** `cd backend && npm test` â†’ all tests pass (green).
ðŸ§‘ Read the explanation. Be able to answer: *"Why do we sign a canonical string, and what does the signature prove?"*
ðŸ’¾ `git commit -m "phase 1: canonical string, signer, validation + tests"`

---

## PHASE 2 â€” PDF + QR generator

**Goal:** a good-looking certificate PDF with a QR code, generated locally.

### 2.1 ðŸ¤– Prompt
```text
Read the rules and docs/architecture.md.

Task: implement backend/issuer-api/pdf.js with
  async makeCertificatePdf({ certId, recipientName, title, eventName, role, issueDate, issuerName, verifyUrl })
returns a Uint8Array of a one-page A4 LANDSCAPE PDF, using pdf-lib (StandardFonts only, no external fonts) and the `qrcode` package
(generate the QR as a PNG buffer and embed it).

Design (clean, professional, print-friendly):
- Double border in indigo; plenty of white space.
- Top: small caps "CERTIFICATE" + the `title` text large, in Times Roman Bold.
- "This is to certify that" then the recipient name very large and centred.
- Below: "has successfully participated as {role} in" then eventName in bold.
- Bottom-left: issue date and issuer name.
- Bottom-right: QR code about 90pt square, with the label "Scan to verify" under it.
- Footer centre, small grey: "Certificate ID: {certId}" and "Verify at {verifyUrl}".
- Shrink the name/event font size automatically if the text is too wide (measure with font.widthOfTextAtSize).
- IMPORTANT: the PDF must be deterministic apart from the content; do NOT embed any timestamp-based metadata
  that changes bytes between calls except what pdf-lib adds by default. Set creator/producer to "Real Paper" and
  creation/modification date to the issueDate (so regenerating gives identical bytes).
- The QR encodes ONLY the verifyUrl (which contains the certId). It must NOT contain any hash or signature.

Also create backend/scripts/sample-pdf.mjs that writes tmp/sample.pdf with fake data
(verifyUrl "https://example.com/v/RP-TESTTESTTEST"), and add an npm script "sample".
Add a test: makeCertificatePdf returns bytes starting with "%PDF", and calling it twice with the same input yields identical sha256.
Also test that a very long (80 char) name does not throw.
```

âœ… **Test:** `npm run sample` then open `backend/tmp/sample.pdf` â€” does it look good? Scan the QR with your phone (it should show the example URL). `npm test` is still green.
ðŸ§‘ If the layout looks off, send the agent a screenshot: *"Fix the layout: <what looks wrong>."*
ðŸ’¾ `git commit -m "phase 2: certificate pdf + qr"`

---

## PHASE 3 â€” `verify-api` Lambda (the public side)

**Goal:** the function that returns VALID / REVOKED / ALTERED / TAMPERED / NOT_FOUND.

### 3.1 ðŸ¤– Prompt
```text
Read the rules and docs/architecture.md (sections 3.3, 3.5, 5).

Task: implement backend/verify-api/index.js and tests.

Structure:
- export function createHandler({ db, signer, now }) returning async (event) => response.
  `db` is a small interface I define: getCertificate(certId), getIssuer(issuerId), putLog(logItem), bumpVerifyCount(certId).
- export const handler = createHandler(real deps) built lazily with the AWS SDK v3 DynamoDB DocumentClient and the KMS signer
  (env: TABLE_CERTS, TABLE_ISSUERS, TABLE_LOGS, KMS_KEY_ID). Reuse clients across invocations (create outside the handler body).

Event format: API Gateway HTTP API payload v2.0 (event.rawPath, event.requestContext.http.method,
event.pathParameters.certId, event.queryStringParameters).

Routes:
1. GET /public-key -> 200 { alg:"ECDSA_SHA_256", pem }
2. GET /verify/{certId}
   a. normalizeCertId(certId); invalid format -> 200 with result NOT_FOUND (do not hit the database).
   b. sha256 query param optional: must be 64 hex chars (lowercase it) else 400.
   c. Load certificate; none -> NOT_FOUND.
   d. Rebuild canonical string from the stored fields with canonicalize() and verify the signature with the public key.
      Failure -> RECORD_TAMPERED.
   e. If sha256 was given and differs from stored pdfSha256 -> DOCUMENT_ALTERED with fileMatch:false. If equal, fileMatch:true; if not given, fileMatch:null.
   f. If status === "REVOKED" -> REVOKED with revokedAt and revokedReason.
   g. Else VALID.
   Order of checks: NOT_FOUND, RECORD_TAMPERED, DOCUMENT_ALTERED, REVOKED, VALID.
   For every result except NOT_FOUND include `certificate` with ONLY: certId, holder (maskName), title, eventName,
   issuer (issuer name from the Issuers table, fallback "Unknown issuer"), issueDate.
   For NOT_FOUND include no certificate object.
   Never return email, full name, signature, pdfKey, issuerId.
   For every result EXCEPT NOT_FOUND write a VerificationLogs item:
   { certId, ts (ISO + "#" + 4 random chars), issuerId (from the certificate), result, method: sha256 ? "file" : "id",
     city, country, region, lat, lon (from parseViewerLocation(event.headers); "Unknown"/null when missing), ttl: now + 30 days in epoch seconds }
   NEVER store the IP address or user agent. Then bump verifyCount.
   Logging is best effort: wrap in try/catch so logging failures never break verification.
3. Unknown route -> 404 { error }. Always return JSON with header content-type application/json and
   `cache-control: no-store`. CORS is handled by API Gateway, do not add CORS headers here.

Tests (backend/test/verify.test.js) with an in-memory fake db and createLocalSigner:
- VALID for a properly signed record; check the response has masked holder and NO email/fullname/signature.
- NOT_FOUND for unknown id and for malformed id.
- RECORD_TAMPERED when recipientName in the stored record is changed after signing.
- DOCUMENT_ALTERED when sha256 differs; VALID + fileMatch:true when it matches.
- REVOKED with reason; and REVOKED does not hide a tampered record (tampered wins).
- 400 on a bad sha256 param.
- Logging failure does not break the response.
- /public-key returns a PEM.
Create a small test helper that builds a signed fake record (backend/test/helpers.js) because the issuer tests will reuse it.

Additional requirements for this phase:
- Create backend/shared/geo.js exporting haversineKm(lat1, lon1, lat2, lon2) and parseViewerLocation(headers) which reads the (lower-case) headers
  cloudfront-viewer-city, cloudfront-viewer-country, cloudfront-viewer-country-region-name, cloudfront-viewer-latitude, cloudfront-viewer-longitude
  and returns { city, country, region, lat, lon } (numbers parsed, "Unknown" strings / null when missing or invalid; decode percent-encoded values safely).
  Add tests: Delhi-Mumbai is about 1150 km (+/- 30), same point is 0, missing headers -> Unknown/null.
- Add attendanceVerified (boolean) to the certificate object in responses: true only when the stored record has source === "CHECKIN" (false for all current records).
- Extra tests: a log item is written for VALID, REVOKED and tampered results, NOT written for NOT_FOUND, contains the location fields and issuerId and no IP-like fields;
  the response never includes lat/lon or any log fields.
```

âœ… **Test:** `npm test` all green.
ðŸ§‘ Ask the agent *Explain* (Part C) and read how the check order works.
ðŸ’¾ `git commit -m "phase 3: verify-api + tests"`

---

## PHASE 4 â€” `issuer-api` Lambda (the signing side)

### 4.1 ðŸ¤– Prompt
```text
Read the rules and docs/architecture.md (sections 3.4, 4, 5, 7).

Task: implement backend/issuer-api/index.js and tests. Reuse backend/shared/* and backend/issuer-api/pdf.js.

Structure: export createHandler({ db, s3, signer, now, publicBaseUrl }) and a lazily-wired real `handler`
(env: TABLE_CERTS, TABLE_ISSUERS, BUCKET, KMS_KEY_ID, PUBLIC_BASE_URL).

Authentication/authorization (applies to every route):
- API Gateway has already verified the JWT. Read claims from event.requestContext.authorizer.jwt.claims.
  issuerId = claims.sub. Require claims["cognito:groups"] to include "issuers" (the claim may be a string like "[issuers]" or an array: handle both).
- Load the issuer from Issuers table by issuerId; it must exist with status "APPROVED", else 403.

Routes:
1. POST /issuer/certificates
   - Parse JSON body (400 if invalid). validateBatchMeta, rows must be 1..10 else 400.
   - For each row independently (one bad row must NOT fail the batch; catch per row and return {ok:false, error}):
       a. validateRow
       b. certId = makeCertId()
       c. verifyUrl = `${publicBaseUrl}/v/${certId}`
       d. pdfBytes = makeCertificatePdf({..., issuerName: issuer.name, verifyUrl})
       e. pdfSha256 = sha256Hex(pdfBytes)
       f. record = { certId, issuerId, recipientName, recipientEmail (or ""), title, eventName, role, issueDate, pdfSha256,
                     pdfKey: `certs/${certId}.pdf`, status:"ACTIVE", batchId, createdAt: ISO now, verifyCount: 0, sigAlg:"ECDSA_SHA_256", keyId }
       g. signature = await signer.sign(canonicalize(record))
       h. s3.putPdf(pdfKey, pdfBytes)  (ContentType application/pdf, server-side default encryption)
       i. db.putCertificate({...record, signature}) with ConditionExpression attribute_not_exists(certId);
          on conflict generate a new certId and retry up to 3 times.
       j. result { index, ok:true, certId, name: recipientName, pdfBase64 }
   - Process rows sequentially (simple and safe).
2. GET /issuer/certificates -> Query GSI "issuer-index" (issuerId, newest first, limit 200). Return only the fields in the API contract (never signature).
3. GET /issuer/certificates/{certId}/download -> load cert; 404 if missing OR cert.issuerId !== caller (return 404 not 403, do not leak existence);
   return { url } = presigned GET URL valid 300 seconds, with ResponseContentDisposition `attachment; filename="{certId}.pdf"`.
4. POST /issuer/certificates/{certId}/revoke -> body { reason } (3 to 200 chars). Conditional update: only if issuerId == caller and status == "ACTIVE".
   Set status REVOKED, revokedAt (ISO), revokedReason. Already revoked -> 409. Not found / not yours -> 404.
Unknown route -> 404. JSON responses, cache-control no-store, no CORS headers (API Gateway does it).

Tests (backend/test/issuer.test.js) with fakes (fake db, fake s3 that stores bytes in a Map, local signer):
- Not in group / issuer not APPROVED / issuer missing -> 403.
- Happy path with 3 rows: 3 results, 3 DynamoDB records, 3 PDFs stored, the stored pdfSha256 equals sha256 of the stored bytes AND of the returned pdfBase64 bytes,
  signature verifies with verifySignature, record contains no data from the request body's issuerId even if the body tries to send one.
- One invalid row among valid rows: that row returns ok:false, others succeed.
- More than 10 rows -> 400.
- Revoke: own cert OK; another issuer's cert -> 404; already revoked -> 409.
- Download: other issuer's cert -> 404.
- Integration with verify: a certificate issued here verifies as VALID using verify-api's createHandler with the same fake db and signer.
```

âœ… **Test:** `npm test` all green, especially the "issued here verifies as VALID in verify-api" test.
ðŸ’¾ `git commit -m "phase 4: issuer-api + tests"`

---

## PHASE 5 â€” Build scripts and token helper

### 5.1 ðŸ¤– Prompt
```text
Read the rules.

Task:
1. backend/scripts/build.mjs: for each function (verify-api, issuer-api) bundle index.js with esbuild:
   bundle:true, platform:"node", target:"node20", format:"cjs", external:["@aws-sdk/*"], minify:false, sourcemap:false,
   outfile: backend/dist/<function>/index.js. Then zip each dist folder with `archiver` into backend/dist/<function>.zip
   with index.js at the ZIP ROOT (not inside a folder). Print the zip sizes. npm scripts: "build".
2. backend/scripts/get-token.mjs: a developer helper that logs in to Cognito and prints the ID token.
   Use amazon-cognito-identity-js (add as devDependency). Read USER_POOL_ID and CLIENT_ID from environment variables.
   Prompt interactively (readline) for the email and password; never store or log the password. Handle the NEW_PASSWORD_REQUIRED challenge
   by prompting for a new password and completing it. Print ONLY the ID token (a JWT) at the end.
   Add npm script "token". (Note: the API authorizer expects the ID token.)
3. Add a short backend/README section: how to build, how to run tests.
```

âœ… **Test:** `npm run build` creates `backend/dist/verify-api.zip` and `issuer-api.zip` (each a few hundred KB). Open a zip: `index.js` is at the top level.
ðŸ’¾ `git commit -m "phase 5: build scripts"`

---

## PHASE 6 â€” Deploy backend to AWS (ðŸ§‘ mostly manual)

You must already have done Phase 1 of `architecture.md` (KMS, tables, S3, Cognito, issuer item). **Also confirm that `VerificationLogs` has DynamoDB Streams turned on (New image).** It is needed for Module A and easy to forget (DynamoDB â†’ table â†’ Exports and streams â†’ DynamoDB stream details). **Double-check the issuer item:** set `issuerId` = your Cognito user's **`sub`** (a UUID), `name` (e.g. "AWS Student Builder Group, KIIT"), `status` = `APPROVED`. *(Small change from architecture.md: using the `sub` as `issuerId` removes the need for a lookup index.)*

### 6.1 ðŸ§‘ Create the two Lambda functions
For each function:
1. AWS Console â†’ search **Lambda** â†’ **Create function** â†’ **Author from scratch**.
2. Names: `realpaper-verify-api` and `realpaper-issuer-api`. Runtime **Node.js 20.x** (or newer if 20 isn't offered). Architecture x86_64. Leave "Create a new role with basic Lambda permissions".
3. **Code** tab â†’ **Upload from â†’ .zip file** â†’ choose the matching zip from `backend/dist/` â†’ Save.
4. **Runtime settings â†’ Edit** â†’ Handler `index.handler`.
5. **Configuration â†’ General configuration â†’ Edit**: Memory **512 MB**, Timeout **25 sec** for issuer-api (**10 sec** for verify-api).
6. **Configuration â†’ Environment variables â†’ Edit**:

| Variable | verify-api | issuer-api |
|---|---|---|
| `TABLE_CERTS` | `Certificates` | `Certificates` |
| `TABLE_ISSUERS` | `Issuers` | `Issuers` |
| `TABLE_LOGS` | `VerificationLogs` | â€” |
| `BUCKET` | â€” | your bucket name |
| `KMS_KEY_ID` | `alias/realpaper-signing` | `alias/realpaper-signing` |
| `PUBLIC_BASE_URL` | â€” | `https://placeholder.example` (we change this in Phase 12) |

### 6.2 ðŸ§‘ Give each function its minimum permissions
Lambda â†’ function â†’ **Configuration â†’ Permissions â†’ click the Role name** (opens IAM) â†’ **Add permissions â†’ Create inline policy â†’ JSON**. Replace the `<...>` placeholders with your real values (account ID, key ARN, bucket).

**verify-api role** (name the policy `realpaper-verify-policy`):
```json
{
  "Version": "2012-10-17",
  "Statement": [
    { "Effect": "Allow", "Action": ["kms:GetPublicKey"], "Resource": "<KMS_KEY_ARN>" },
    { "Effect": "Allow", "Action": ["dynamodb:GetItem", "dynamodb:UpdateItem"],
      "Resource": "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/Certificates" },
    { "Effect": "Allow", "Action": ["dynamodb:GetItem"],
      "Resource": "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/Issuers" },
    { "Effect": "Allow", "Action": ["dynamodb:PutItem"],
      "Resource": "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/VerificationLogs" }
  ]
}
```

**issuer-api role** (policy `realpaper-issuer-policy`):
```json
{
  "Version": "2012-10-17",
  "Statement": [
    { "Effect": "Allow", "Action": ["kms:Sign", "kms:GetPublicKey"], "Resource": "<KMS_KEY_ARN>" },
    { "Effect": "Allow", "Action": ["s3:PutObject", "s3:GetObject"],
      "Resource": "arn:aws:s3:::<BUCKET_NAME>/certs/*" },
    { "Effect": "Allow",
      "Action": ["dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:UpdateItem", "dynamodb:Query"],
      "Resource": [
        "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/Certificates",
        "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/Certificates/index/*"
      ] },
    { "Effect": "Allow", "Action": ["dynamodb:GetItem"],
      "Resource": "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/Issuers" }
  ]
}
```

### 6.3 ðŸ§‘ Quick Lambda console test
In `realpaper-verify-api` â†’ **Test** tab â†’ new event, paste:
```json
{
  "rawPath": "/verify/RP-AAAAAAAAAAAA",
  "requestContext": { "http": { "method": "GET" } },
  "pathParameters": { "certId": "RP-AAAAAAAAAAAA" }
}
```
âœ… Response body contains `"result":"NOT_FOUND"` with statusCode 200.
If you see "Cannot find module", the zip has `index.js` inside a folder. Rebuild/re-zip.

### 6.4 ðŸ§‘ Create the API (API Gateway)
1. Console â†’ **API Gateway** â†’ **Create API** â†’ **HTTP API â†’ Build**.
2. **Integrations â†’ Add integration â†’ Lambda**: add `realpaper-verify-api` and `realpaper-issuer-api`. API name `realpaper-api`. Next.
3. **Routes** (delete defaults and add exactly these):

| Method | Path | Integration |
|---|---|---|
| GET | `/verify/{certId}` | verify-api |
| GET | `/public-key` | verify-api |
| POST | `/issuer/certificates` | issuer-api |
| GET | `/issuer/certificates` | issuer-api |
| GET | `/issuer/certificates/{certId}/download` | issuer-api |
| POST | `/issuer/certificates/{certId}/revoke` | issuer-api |

4. Stage: `$default`, **auto-deploy ON**. Create. Copy the **Invoke URL** into your config sheet.
5. **Authorization â†’ Manage authorizers â†’ Create** â†’ type **JWT**, name `cognito-jwt`, **Issuer URL** `https://cognito-idp.ap-southeast-2.amazonaws.com/<USER_POOL_ID>`, **Audience** = your App Client ID. Then **Attach** it to the four `/issuer/...` routes only (not `/verify` or `/public-key`).
6. **CORS â†’ Configure**: Allow origins `http://localhost:5173` (we add the Amplify URL later), allow headers `authorization, content-type`, allow methods `GET, POST, OPTIONS`. Save.
7. **Stages â†’ $default â†’ Edit â†’ Throttling**: rate `10`, burst `20`. Save.

### 6.5 âœ… Backend end-to-end tests (ðŸ§‘ in terminal)
```bash
# public routes (use curl.exe on Windows PowerShell)
curl <API_URL>/verify/RP-AAAAAAAAAAAA          # -> {"result":"NOT_FOUND",...}
curl <API_URL>/public-key                      # -> PEM text
curl -i <API_URL>/issuer/certificates          # -> 401 Unauthorized (no token) âœ”

# get a token (you type your email/password in the terminal; the agent never sees them)
cd backend
# set USER_POOL_ID and CLIENT_ID in your shell first, then:
npm run token                                  # copy the printed token into TOKEN

# issue one certificate
curl -X POST <API_URL>/issuer/certificates -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d '{"eventName":"AWS CodeQuest 2026","title":"Certificate of Participation","issueDate":"2026-12-13","batchId":"test1","rows":[{"name":"Ananya Sharma","role":"Participant"}]}'
# note the certId from the response
curl <API_URL>/verify/<certId>                 # -> VALID, holder "Ananya S."
```
Windows PowerShell is fussy about quotes. Easier: put the JSON in `body.json` and use `-d "@body.json"`, or ask the agent for a PowerShell version.

**Then the demo-critical checks:**
1. DynamoDB â†’ Certificates â†’ edit `recipientName` â†’ verify â†’ **RECORD_TAMPERED**. Change it back â†’ VALID.
2. Download the PDF from S3 (or from the response), then `curl "<API_URL>/verify/<certId>?sha256=<wrong 64-hex>"` â†’ **DOCUMENT_ALTERED**.
3. CloudWatch â†’ Log groups â†’ `/aws/lambda/realpaper-issuer-api` â†’ you see the invocation.
4. CloudTrail â†’ Event history â†’ filter Event name `Sign` â†’ your call appears.

### 6.6 Debugging this phase
Paste the error and which step failed into the **Debug prompt** (Part C). Common causes:

| Symptom | Likely cause |
|---|---|
| `AccessDeniedException` in logs | IAM policy resource/ARN typo, missing action |
| 401 on a protected route with a valid token | Used the *access* token instead of the *ID* token; authorizer audience â‰  App Client ID; wrong Issuer URL |
| 403 from the function | User not in group `issuers`, or Issuers item `issuerId` â‰  token `sub`, or `status` â‰  `APPROVED` |
| `ResourceNotFoundException` | Table name or region mismatch in env vars |
| `Cannot find module 'index'` | Zip structure wrong |
| Timeout | Memory too low (use 512 MB) or timeout too short |

ðŸ’¾ `git commit -m "phase 6: backend deployed and verified"` (nothing new in code unless you fixed bugs)

> â›” **Do not start the frontend until 6.5 passes.** A broken backend wastes hours later.

---

## PHASE 7 â€” Frontend scaffold and design system

### 7.1 ðŸ¤– Prompt
```text
Read the rules and docs/architecture.md (section 6 UI/UX). The backend is already deployed; follow the API contract in the rules exactly.

Task: create the frontend project in frontend/ with Vite + React (JavaScript, not TypeScript), Tailwind CSS (use the current
Tailwind v4 setup with the @tailwindcss/vite plugin, follow the official docs), react-router-dom, amazon-cognito-identity-js,
papaparse, html5-qrcode, jszip.

1. Environment: frontend/.env.example with VITE_API_URL, VITE_USER_POOL_ID, VITE_CLIENT_ID (placeholder values). Read them via import.meta.env in one file src/lib/config.js.
2. Routes (src/App.jsx, BrowserRouter):
   /            Home (public)          - placeholder for now
   /v/:certId   Result (public)        - placeholder
   /login       Login                  - placeholder
   /issuer      Dashboard (protected)  - placeholder
   /issuer/new  NewBatch (protected)   - placeholder
   *            NotFound
3. src/lib/api.js: fetch wrapper `api(path, {method, body, auth})`; adds JSON headers; if auth:true adds `Authorization: Bearer <idToken>`
   (token getter will come from src/lib/auth.js in a later phase; for now stub it). Throws an Error with the server's `error` message on non-2xx.
4. Design system components in src/components/ui/: Button (primary/secondary/danger, loading state), Card, Input (with label + error text),
   Spinner, Badge, Modal, Toast (simple provider), EmptyState.
5. Layout: Navbar (logo "Real Paper" with a small certificate/shield icon drawn with inline SVG, links: Verify; Issuer login or Dashboard/Logout)
   and Footer ("Built for AWS CodeQuest 2026"). Max content width ~ 72rem, mobile-first.
6. StatusBanner component: props `result` -> big banner with icon, title and one-line plain-English explanation:
   VALID: green, "Valid certificate", "This certificate was issued by a trusted issuer and has not been changed."
   REVOKED: orange, "Certificate revoked", "The issuer has withdrawn this certificate."
   DOCUMENT_ALTERED: red, "Document altered", "The file you checked is different from the one the issuer issued."
   RECORD_TAMPERED: red, "Record tampered", "The stored record failed its signature check. Do not trust this certificate."
   NOT_FOUND: grey, "Certificate not found", "No certificate with this ID was issued through Real Paper."
7. Make sure `npm run dev` works at http://localhost:5173 and `npm run build` succeeds.
```

âœ… **Test:** `cd frontend && npm install && npm run dev` â†’ open `http://localhost:5173`; navbar/footer show; each route renders its placeholder; `npm run build` succeeds.
ðŸ§‘ Create `frontend/.env` (not committed) with your real `VITE_API_URL`, `VITE_USER_POOL_ID`, `VITE_CLIENT_ID`.
ðŸ’¾ `git commit -m "phase 7: frontend scaffold + design system"`

---

## PHASE 8 â€” Public pages: Home and Result (the most-judged screens)

### 8.1 ðŸ¤– Prompt
```text
Read the rules and docs/architecture.md (sections 2 Flow B and 6). Use the existing UI components.

Task: build the public verification experience.

HOME (/):
- Hero: headline "Verify a certificate in seconds", one-sentence subtitle, and a Card with three tabs:
  1. "Certificate ID": one input (auto-uppercase, trims spaces) + "Verify" button. Validate with the CERT_ID_REGEX
     (^RP-[0-9A-HJKMNP-TV-Z]{12}$). Invalid -> inline error "That doesn't look like a Real Paper ID (example: RP-7K2M9QX4TB3H)".
     Submit navigates to /v/<id>.
  2. "Scan QR": html5-qrcode camera scanner in a component QrScanner. When it decodes a URL, extract the certId after "/v/" (or accept a bare ID),
     validate, stop the camera, navigate to /v/<id>. If camera permission is denied or unsupported, show a friendly message and suggest the ID tab.
     Stop the camera when the tab unmounts.
  3. "Upload PDF": a certificate ID input AND a file picker (accept .pdf). Compute SHA-256 in the browser with crypto.subtle.digest
     (the file is NEVER uploaded, say so in the UI: "Your file stays on your device"). On submit navigate to /v/<id>?sha256=<hex>.
- Below the card: "How it works" with 3 simple steps (Issuer signs -> QR on certificate -> Anyone verifies) and a short privacy note.

RESULT (/v/:certId):
- Read optional ?sha256= from the URL. Call GET /verify/{certId}?sha256=... on mount. Skeleton loading state. Network error -> friendly retry card.
- Show StatusBanner for `result`, then a details Card (holder, title, event, issuer with a "Trusted issuer" check badge, issue date, certificate ID with a copy button).
  When REVOKED show the date and reason. When NOT_FOUND show no details and a "Verify another certificate" button.
- Show a small "Checks performed" list: Issuer recognised / Signature valid / Not revoked / File matches (only if a file was checked)
  with ticks or crosses derived from `result` and `fileMatch`.
- A "Check a PDF file against this certificate" panel (file picker) that computes the hash and updates the URL with ?sha256=, re-running the check.
  If fileMatch is true show "This file is identical to the one issued."
- A "Technical details" collapsible with plain explanation: "Signed with ECDSA P-256 using AWS KMS" and a link to /public-key.
- Page title updates, works well at 375px width, big touch targets.

Do not add any other pages or features. Provide test steps for each state: use a real VALID id, a fake id (NOT_FOUND),
and a wrong sha256 (DOCUMENT_ALTERED).
```

âœ… **Test (browser):**
- Paste a real certId â†’ **green VALID**.
- Type `RP-AAAAAAAAAAAA` â†’ grey **NOT FOUND**.
- Upload the **original** PDF in the upload tab with its ID â†’ still **VALID, file identical**.
- Open the PDF in any editor / print-to-PDF again and upload â†’ **DOCUMENT ALTERED**.
- Revoke in DynamoDB console (`status` = `REVOKED`, `revokedReason`, `revokedAt`) â†’ **REVOKED** orange. (Set it back after.)
- Resize the window to phone width; no horizontal scrolling.

ðŸ’¾ `git commit -m "phase 8: public verify pages"`

---

## PHASE 9 â€” Authentication

### 9.1 ðŸ¤– Prompt
```text
Read the rules and docs/architecture.md.

Task: implement issuer login with Amazon Cognito using amazon-cognito-identity-js (no hosted UI, our own login form).

1. src/lib/auth.js: login(email, password), completeNewPassword(newPassword), logout(), getIdToken() (returns a fresh valid ID token,
   refreshing the session if needed; returns null if not logged in), getCurrentUserEmail().
   Handle the NEW_PASSWORD_REQUIRED challenge (admin-created users start with a temporary password): login() resolves
   { status:"NEW_PASSWORD_REQUIRED" } and the UI shows a "Set your new password" form (min 8 chars, with confirm field), then calls completeNewPassword.
   Map errors to friendly messages (wrong password, user not found, network).
2. src/lib/AuthContext.jsx: provider exposing { user, loading, login, completeNewPassword, logout }. Restore session on page load.
3. ProtectedRoute component: while loading show Spinner; if not logged in redirect to /login and return after login.
4. Login page (/login): centered Card, email + password, show/hide password, loading state, error text, the new-password step.
   After login go to /issuer. If already logged in, redirect to /issuer.
5. Wire api.js so `auth:true` requests use getIdToken(). On 401 response, log out and redirect to /login with a message "Session expired".
6. Navbar: shows "Issuer login" when logged out; shows email + "Dashboard" + "Log out" when logged in.
Note: use the Cognito ID token (not the access token) because the API authorizer checks the `aud` claim.
```

âœ… **Test:** log in with your Cognito user (set a new password if asked) â†’ lands on `/issuer`; refresh the page â†’ still logged in; **Log out** â†’ `/issuer` redirects to `/login`.
ðŸ§‘ If login fails with an "auth flow not enabled" error: Cognito â†’ User pool â†’ **App clients** â†’ your client â†’ make sure **ALLOW_USER_SRP_AUTH** (and ALLOW_REFRESH_TOKEN_AUTH) are enabled.
ðŸ’¾ `git commit -m "phase 9: cognito auth"`

---

## PHASE 10 â€” Issuer dashboard and revocation

### 10.1 ðŸ¤– Prompt
```text
Read the rules and docs/architecture.md (section 2 Flow C and 6).

Task: build the Dashboard at /issuer using GET /issuer/certificates.

- Top row: page title "Your certificates", primary button "+ New batch" (navigates to /issuer/new).
- Stat cards (computed client-side from the list): Total issued, Active, Revoked, Total verifications (sum of verifyCount).
- Search box that filters the loaded list by name or certificate ID (case-insensitive) and a status filter (All / Active / Revoked).
- Table (cards on mobile): Certificate ID (copy button), Recipient, Event, Issue date, Status badge, Verifications,
  and actions: "Download" and "Revoke" (Revoke hidden for revoked items).
  Sorted newest first as returned by the API.
- Download: call GET /issuer/certificates/{id}/download, then open the returned URL (window.location.assign) to start the download. Show a spinner on that row.
- Revoke: opens a Modal explaining "This cannot be undone. Anyone verifying this certificate will see it as revoked." with a required reason
  textarea (3-200 chars) and a red confirm button. On success update the row in place and show a Toast.
- Empty state: friendly illustration-free message + "Create your first batch" button.
- Loading skeleton rows; error state with Retry.
No pagination needed (API returns up to 200).
```

âœ… **Test:** list appears; search works; revoke a test certificate â†’ status badge changes; open the verify page for it â†’ **REVOKED** with your reason; Download opens the PDF.
ðŸ’¾ `git commit -m "phase 10: dashboard + revoke"`

---

## PHASE 11 â€” New batch (CSV â†’ generate â†’ ZIP)

### 11.1 ðŸ¤– Prompt
```text
Read the rules and docs/architecture.md (section 2 Flow A and 6).

Task: build /issuer/new as a 3-step wizard.

STEP 1 Details: form with Event name, Certificate title (default "Certificate of Participation"), Issue date (default today, date input).
Client-side validation matching validateBatchMeta rules (3-100 chars etc.). Generate a batchId (crypto.randomUUID()) when the wizard starts.

STEP 2 Recipients: two options as tabs:
  a. "Upload CSV": drag-and-drop or file picker; parse with papaparse (header:true, skipEmptyLines). Required column `name`; optional `email`, `role`
     (case-insensitive headers). A "Download CSV template" link generates a file with the header row and two sample rows.
  b. "Add one person": name, email (optional), role inputs + "Add" button appending to the list.
  Show a preview table with row number, name, email, role, and a per-row validity icon with the error text
  (empty name, name over 80 chars, only Latin letters/spaces . ' - allowed, invalid email, duplicate names flagged as a warning only).
  Allow deleting a row. Show "X valid, Y with problems". Max 100 valid rows total (show a clear message beyond that). "Next" is disabled until there is at least 1 valid row;
  rows with problems are excluded and the user is told.

STEP 3 Generate & sign: summary card (event, title, date, N certificates) and a "Generate & sign certificates" button.
  Send valid rows to POST /issuer/certificates in chunks of 10, SEQUENTIALLY, with a progress bar ("Signed 20 of 45") and the ability to see failures live.
  If a chunk request fails (network/5xx) retry once, then mark those rows as failed.
  Keep the returned results (certId, name, pdfBase64).
  When finished show: success count, failed rows list with reasons and a "Retry failed" button, and a results table (Name, Certificate ID,
  Download PDF button decoding the base64 into a Blob download named "<certId>.pdf"), plus "Download all (ZIP)" which uses jszip to bundle all PDFs
  (file name "<Name>-<certId>.pdf" with unsafe characters removed) and an extra CSV `certificates.csv` mapping name -> certId.
  Warn the user not to close the tab before finishing. Button "Go to dashboard".
Handle a user refreshing mid-way by simply restarting (no persistence needed).
Do not store PDFs in localStorage.
```

âœ… **Test:** use a 12-row CSV with 2 bad rows (include one with an emoji and one empty name): preview flags 2 problems; generating produces 10 certificates; ZIP downloads and opens; scan one PDF's QR (on screen, with your phone) â†’ it opens `â€¦/v/<id>` (the domain is a placeholder until Phase 12; the ID is what matters); the dashboard now lists 10 more rows.
ðŸ’¾ `git commit -m "phase 11: new batch wizard"`

---

## PHASE 12 â€” Deploy the frontend and test on a real phone (ðŸ§‘)

### 12.1 Build
```bash
cd frontend
# make sure .env has the real values, then
npm run build
```
Open the `dist/` folder. **Zip the contents (index.html and assets must be at the zip root, not inside a "dist" folder).**

### 12.2 Amplify Hosting
1. Console â†’ **AWS Amplify** â†’ **Create new app** â†’ choose **Deploy without Git** (if the console labels it differently: "Manual deploy / drag and drop") â†’ app name `realpaper`, branch `main` â†’ upload the zip â†’ **Save and deploy**.
2. Copy the live URL (like `https://main.dxxxxxxxx.amplifyapp.com`) into your config sheet.
3. **Single-page-app rewrite (critical, otherwise QR links like `/v/RP-...` show 404):** Amplify â†’ your app â†’ **Hosting â†’ Rewrites and redirects â†’ Manage redirects â†’ Add**:
   - Source address: `</^[^.]+$|\.(?!(css|gif|ico|jpg|js|png|txt|svg|woff|woff2|ttf|map|json|webp)$)([^.]+$)/>`
   - Target address: `/index.html`
   - Type: **200 (Rewrite)**
4. **API Gateway â†’ CORS**: add the Amplify URL to allowed origins (keep localhost too).
5. **Issuer Lambda â†’ Environment variables:** set `PUBLIC_BASE_URL` to the Amplify URL (no trailing slash).
6. Add the Amplify URL to the project's CORS list, then retest.

### 12.3 âœ… Real-world test (the one that matters)
On your **phone, using mobile data (not Wi-Fi)**:
1. Open `<Amplify URL>/v/<an id>` â†’ verify page loads.
2. Log in as an issuer, issue **one new certificate** (the old ones contain a placeholder QR URL; re-issue them).
3. Open the ZIP/PDF on a laptop screen, scan the QR with the phone camera â†’ opens the live verify page â†’ **VALID**.
4. Ask a teammate on their own device to repeat it.
5. Revoke it â†’ scan again â†’ **REVOKED**.

### 12.4 Updating the site later
Rebuild â†’ re-zip â†’ Amplify â†’ **Deploy updates** â†’ upload the new zip.
ðŸ’¾ `git commit -m "phase 12: deployed"`

---

## PART B2 â€” OPTIONAL MODULES (after Gate 1; stop at Gate 3)

> These modules are **optional**. The core (Phases 0â€“12) must be live and phone-tested first. Module A is recommended; Module B is stretch only.
> **Gate 1** (~4:30 PM): core backend live and `curl` tests pass, otherwise skip Module A.
> **Gate 2** (~6:30 PM): core deployed and phone-tested, otherwise freeze modules.
> **Gate 3** (~7:00 PM): feature freeze for everything.
> If a module is not finished at the gate, **remove its UI links and README mentions**. A half-working feature costs marks.

Parallel work: once Phase 3 is done, a second person can start **A1â€“A3** (pure code, tests only) while the first finishes Phases 4â€“6. A4 (AWS setup) can start as soon as the `VerificationLogs` table exists.

---

## MODULE A â€” FRAUD RADAR

**What it does:** every verification of an existing certificate is logged with time and approximate city. A DynamoDB Stream triggers a `fraud-radar` Lambda that applies three rules. If one fires, an alert is saved, an EventBridge event is published, and SNS emails the team. The issuer sees alerts on a **Fraud Radar** page.

**Prerequisites from the core:** Phase 3 already writes the extended log fields and created `backend/shared/geo.js`. `VerificationLogs` has Streams enabled.

### Phase A1 â€” Rules engine (pure code, no AWS)

#### A1.1 ðŸ¤– Prompt
```text
Read .agent/rules/realpaper.md and docs/architecture.md (sections 3.6 and 4).

Task: implement backend/fraud-radar/rules.js and tests. Pure functions only, no AWS.

Export constants (easy to tune, with comments):
  WINDOW_MULTI_CITY_MIN = 60, MULTI_CITY_THRESHOLD = 3,
  WINDOW_TRAVEL_MIN = 30, TRAVEL_DISTANCE_KM = 800,
  WINDOW_BURST_MIN = 10, BURST_THRESHOLD = 30.

Export evaluateScans({ scans, now }) -> null | { rule, summary, details }.
- `scans`: array of log items { ts (ISO string, possibly with "#xxxx" suffix: parse only the part before "#"), city, country, lat, lon }.
- `now`: a Date.
- Ignore scans older than the relevant window. Ignore scans whose city is "Unknown" or empty for MULTI_CITY and IMPOSSIBLE_TRAVEL
  (but count them for BURST).
- Rules are checked in this order; return the FIRST that matches:
  1. MULTI_CITY: number of distinct "city, country" pairs within the last 60 min >= 3.
     summary: "Scanned in N cities within M minutes: City1, City2, ..." where M = minutes between the earliest and latest scan considered (at least 1, rounded up).
     details: { cities: [...], windowMinutes: M, scanCount }.
  2. IMPOSSIBLE_TRAVEL: any two scans within 30 min of each other whose coordinates (need non-null lat/lon) are more than 800 km apart,
     using haversineKm from backend/shared/geo.js.
     summary: "Scans from A and B, X km apart, only Y minutes apart". details: { from, to, distanceKm, minutesApart }.
  3. BURST: >= 30 scans in the last 10 minutes. summary: "N scans in the last 10 minutes". details: { scanCount, windowMinutes: 10 }.
- Wording must say "unusual scan pattern", never "fraud".

Tests (backend/test/rules.test.js, node --test):
- No scans -> null. Two cities -> null. Three cities in 60 min -> MULTI_CITY with the city names in the summary.
- Three cities spread over 3 hours -> null.
- Delhi and London scans 10 minutes apart -> IMPOSSIBLE_TRAVEL (and only 2 cities, so MULTI_CITY does not fire).
- Delhi and Mumbai (about 1150 km) 10 minutes apart -> IMPOSSIBLE_TRAVEL; Delhi and Gurgaon (about 30 km) -> null.
- Unknown cities are ignored by rules 1 and 2 but 30 unknown-city scans in 10 minutes -> BURST.
- Timestamps with a "#abcd" suffix are parsed correctly.
Also confirm that backend/shared/geo.js tests exist for haversineKm and parseViewerLocation; add them if missing.
```

âœ… **Test:** `npm test` all green.
ðŸ’¾ `git commit -m "module A1: fraud rules + tests"`

### Phase A2 â€” `fraud-radar` Lambda code

#### A2.1 ðŸ¤– Prompt
```text
Read the rules and docs/architecture.md (section 3.6).

Task: implement backend/fraud-radar/index.js and tests.

Structure: export createHandler({ db, events, now }) and a lazily-wired real `handler`
(env: TABLE_LOGS, TABLE_CERTS, TABLE_ALERTS, EVENT_BUS (default "default")). Reuse AWS clients across invocations.
`db` interface: queryScans(certId, sinceIso) -> items (Query on VerificationLogs, PK certId, SK ts >= sinceIso, limit 200),
tryMarkAlerted(certId, nowIso, cutoffIso) -> boolean (UpdateItem on Certificates setting lastAlertAt = nowIso with
ConditionExpression "attribute_not_exists(lastAlertAt) OR lastAlertAt < :cutoff"; return false on ConditionalCheckFailedException),
putAlert(alertItem).
`events` interface: putSuspiciousScan(detail) -> EventBridge PutEvents with Source "realpaper.fraud", DetailType "SuspiciousScan", Detail JSON string.

Handler input is a DynamoDB Streams event: { Records: [ { eventName, dynamodb: { NewImage } } ] }.
1. Keep only INSERT records. Unmarshal NewImage with @aws-sdk/util-dynamodb `unmarshall` (add as a devDependency; the Lambda runtime provides it, so mark it external in esbuild).
2. Collect unique certIds (with their issuerId from the log item) so each certificate is evaluated ONCE per invocation.
3. For each certId, wrapped in its own try/catch (one failure must not stop the others; log the error with console.error):
   a. scans = db.queryScans(certId, now - 60 minutes)
   b. verdict = evaluateScans({ scans, now })
   c. if null -> continue
   d. cutoff = now - 6 hours; if !(await db.tryMarkAlerted(certId, nowIso, cutoffIso)) -> continue (already alerted recently)
   e. alertId = 13-digit epoch ms + "-" + 4 random chars; alert = { issuerId, alertId, certId, rule, summary, details, status:"OPEN", createdAt: nowIso }
   f. db.putAlert(alert); events.putSuspiciousScan({ certId, issuerId, rule, summary })
   g. print ONE line of CloudWatch Embedded Metric Format JSON for metric "SuspiciousScans" (Namespace "RealPaper", dimension "Rule", value 1).
4. Return { processed, alerts } counts.

Tests (backend/test/radar.test.js) with fakes:
- A stream batch with 4 INSERT scans from 4 cities for one certificate -> exactly ONE alert, one event, one metric line.
- Same batch again when tryMarkAlerted returns false -> no alert.
- Normal scans (1 city) -> no alert. REMOVE/MODIFY records are ignored.
- Two certificates in one batch, one raising an exception in db.queryScans -> the other is still processed.
- The alert text never contains the word "fraud".

Also update backend/scripts/build.mjs to bundle and zip fraud-radar like the other functions (external: ["@aws-sdk/*"]).
```

âœ… **Test:** `npm test` green; `npm run build` produces `backend/dist/fraud-radar.zip`.
ðŸ’¾ `git commit -m "module A2: fraud-radar lambda + tests"`

### Phase A3 â€” `issuer-api` additions (alerts, scans, demo simulator)

#### A3.1 ðŸ¤– Prompt
```text
Read the rules and docs/architecture.md (sections 5 and 7).

Task: extend backend/issuer-api/index.js (same auth rules as the existing routes: issuerId from the JWT, issuer must be APPROVED,
not-yours -> 404). New env vars: TABLE_ALERTS, TABLE_LOGS, ENABLE_DEMO_TOOLS. Extend the injected `db` interface accordingly.

Routes:
1. GET /issuer/alerts?status=OPEN|DISMISSED (default OPEN): Query Alerts by issuerId, newest first, limit 50.
   Return { items: [ { alertId, certId, rule, summary, details, status, createdAt } ] }.
2. POST /issuer/alerts/{alertId}/dismiss: conditional update setting status DISMISSED where issuerId == caller; missing -> 404.
3. GET /issuer/certificates/{certId}/scans: load the certificate; 404 if missing or not the caller's; Query VerificationLogs newest first, limit 50.
   Return { items: [ { ts (ISO without the #suffix), city, country, result, method, synthetic } ] }. Never return lat/lon.
4. POST /issuer/demo/simulate-scans  body { certId }:
   - If process.env.ENABLE_DEMO_TOOLS !== "true" -> 404.
   - Certificate must belong to the caller (else 404).
   - BatchWrite 4 VerificationLogs items for that certificate in ONE batch call, with synthetic:true, issuerId, result "VALID" (or REVOKED if it is revoked), method "id", ttl 30 days, and
     timestamps spread over the last 18 minutes in this order: Delhi/IN (28.61,77.21), Mumbai/IN (19.08,72.88), London/GB (51.51,-0.13), Dubai/AE (25.20,55.27).
     ts = ISO + "#" + 4 random chars.
   - Return { ok:true, inserted:4 }.

Tests (add to backend/test/issuer.test.js or a new file) with fakes: alerts are scoped to the caller; dismiss someone else's alert -> 404;
scans of someone else's certificate -> 404; the scans response contains no lat/lon; simulate -> 404 when the flag is off, 4 synthetic items when on, 404 for a foreign certificate.
```

âœ… **Test:** `npm test` green.
ðŸ’¾ `git commit -m "module A3: alerts, scans, demo simulator endpoints"`

### Phase A4 â€” AWS setup for Module A (ðŸ§‘)

Do these in order. Test after each.

**1. Alerts table.** DynamoDB â†’ Create table â†’ name `Alerts`, partition key `issuerId` (String), sort key `alertId` (String), **On-demand** â†’ Create.
**Confirm** `VerificationLogs` â†’ **Exports and streams** tab â†’ **DynamoDB stream details** shows *On* with *New image*. If not: Turn on â†’ **New image**.

**2. SNS topic and email.**
1. Console â†’ **SNS** â†’ *Topics* â†’ **Create topic** â†’ **Standard** â†’ name `realpaper-alerts` â†’ Create.
2. **Create subscription** â†’ Protocol **Email** â†’ your address â†’ Create.
3. Open the email AWS sends and click **Confirm subscription**. (Unconfirmed subscriptions never deliver.)

**3. The `realpaper-fraud-radar` Lambda.**
1. Lambda â†’ Create function â†’ name `realpaper-fraud-radar`, Node.js 20.x, default role.
2. Upload `backend/dist/fraud-radar.zip`; Handler `index.handler`; Memory 256 MB; Timeout 30 s.
3. Environment variables: `TABLE_LOGS=VerificationLogs`, `TABLE_CERTS=Certificates`, `TABLE_ALERTS=Alerts`, `EVENT_BUS=default`.
4. **Permissions:** role â†’ Add permissions â†’ Create inline policy â†’ JSON (name it `realpaper-radar-policy`):
```json
{
  "Version": "2012-10-17",
  "Statement": [
    { "Effect": "Allow", "Action": ["dynamodb:Query"],
      "Resource": "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/VerificationLogs" },
    { "Effect": "Allow", "Action": ["dynamodb:UpdateItem"],
      "Resource": "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/Certificates" },
    { "Effect": "Allow", "Action": ["dynamodb:PutItem"],
      "Resource": "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/Alerts" },
    { "Effect": "Allow", "Action": ["events:PutEvents"],
      "Resource": "arn:aws:events:ap-southeast-2:<ACCOUNT_ID>:event-bus/default" }
  ]
}
```
5. Also attach the AWS managed policy **AWSLambdaDynamoDBExecutionRole** (it lets the function read the stream).
6. **Add trigger** â†’ DynamoDB â†’ table `VerificationLogs` â†’ batch size `10` â†’ starting position **Latest** â†’ expand **Additional settings â†’ Filter criteria â†’ Add** â†’ pattern `{ "eventName": ["INSERT"] }` â†’ Add.

**4. EventBridge rule â†’ SNS.**
1. Console â†’ **EventBridge** â†’ **Rules** â†’ **Create rule** â†’ name `realpaper-suspicious-scan`, event bus `default`, type *Rule with an event pattern*.
2. Event pattern â†’ *Custom pattern (JSON editor)*:
```json
{ "source": ["realpaper.fraud"], "detail-type": ["SuspiciousScan"] }
```
3. Target: **SNS topic** â†’ `realpaper-alerts`. Expand **Additional settings â†’ Configure target input â†’ Input transformer**:
   - Input path: `{"cert":"$.detail.certId","rule":"$.detail.rule","summary":"$.detail.summary"}`
   - Template: `"Real Paper alert: <summary> (certificate <cert>, rule <rule>). Open the Fraud Radar page to review."`
4. Create rule. (If asked about permissions, let the console create them.)

**5. issuer-api updates.**
- IAM: edit the inline policy `realpaper-issuer-policy` and add statements:
```json
{ "Effect": "Allow", "Action": ["dynamodb:Query", "dynamodb:UpdateItem"],
  "Resource": "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/Alerts" },
{ "Effect": "Allow", "Action": ["dynamodb:Query", "dynamodb:BatchWriteItem", "dynamodb:PutItem"],
  "Resource": "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/VerificationLogs" }
```
- Env vars: add `TABLE_ALERTS=Alerts`, `TABLE_LOGS=VerificationLogs`, `ENABLE_DEMO_TOOLS=true`.
- Rebuild (`npm run build`) and **re-upload both zips** for `issuer-api` and `verify-api` if their code changed since Phase 6.
- API Gateway â†’ Routes â†’ add, each with the `realpaper-issuer-api` integration **and the JWT authorizer attached**:
  `GET /issuer/alerts`, `POST /issuer/alerts/{alertId}/dismiss`, `GET /issuer/certificates/{certId}/scans`, `POST /issuer/demo/simulate-scans`.

**6. CloudFront in front of the public verify API** (gives us viewer city/country).
1. Console â†’ **CloudFront** â†’ **Create distribution** (choose the **Free** or pay-as-you-go plan; do **not** enable extras such as WAF).
2. **Origin domain:** type your API's domain, `<api-id>.execute-api.ap-southeast-2.amazonaws.com` (no `https://`, no path). Protocol **HTTPS only**.
3. **Default cache behavior:** Viewer protocol policy *Redirect HTTP to HTTPS*; Allowed HTTP methods **GET, HEAD, OPTIONS**; Cache policy **CachingDisabled**.
4. **Origin request policy â†’ Create policy:** name `realpaper-location`; Headers â†’ *Include the following headers*: `Origin`, `CloudFront-Viewer-City`, `CloudFront-Viewer-Country`, `CloudFront-Viewer-Country-Region-Name`, `CloudFront-Viewer-Latitude`, `CloudFront-Viewer-Longitude`; Query strings â†’ **All**; Cookies â†’ None. **Do not include `Host`.** Select this policy.
5. Create, then wait until the status shows **Deployed** (a few minutes). Copy the URL `https://dxxxxxxxx.cloudfront.net` into your config sheet.

âœ… **Checks for A4**
1. `curl https://dxxxxxxxx.cloudfront.net/verify/RP-AAAAAAAAAAAA` â†’ `NOT_FOUND` JSON (proves CloudFront â†’ API Gateway works).
2. Verify a real certificate through the CloudFront URL, then DynamoDB â†’ `VerificationLogs` â†’ Explore items: a new row with a real `city`/`country` (not "Unknown"). If it says Unknown: the origin request policy is missing the headers.
3. Lambda `realpaper-fraud-radar` â†’ Monitor â†’ Logs: an invocation appeared for that new row (no alert, which is correct).
4. Test the alert plumbing without any app code: EventBridge â†’ Event buses â†’ **Send events** â†’ source `realpaper.fraud`, detail type `SuspiciousScan`, detail `{"certId":"RP-TEST","rule":"MULTI_CITY","summary":"test"}` â†’ within a minute the email arrives.

**Common problems**
| Symptom | Likely cause |
|---|---|
| CloudFront returns 403 | `Host` header was forwarded, or the origin domain contains a path |
| City is "Unknown" | Headers not in the origin request policy, or the browser is calling API Gateway directly instead of CloudFront |
| Radar Lambda never runs | Trigger not enabled; stream not on; filter pattern typo |
| Radar runs but `AccessDenied` | Inline policy ARN typos |
| Alert row but no email | SNS subscription not confirmed; rule target missing; input transformer syntax error (remove it and retry) |

### Phase A5 â€” Frontend for Module A

#### A5.1 ðŸ¤– Prompt
```text
Read the rules and docs/architecture.md (section 6, screen 6). Follow the API contract.

Task:
1. Config: add VITE_VERIFY_URL (CloudFront URL) and VITE_ENABLE_DEMO_TOOLS to src/lib/config.js and .env.example.
   The public verify call (GET /verify/{id}) must use VITE_VERIFY_URL when set, otherwise fall back to VITE_API_URL. All issuer calls keep using VITE_API_URL.
2. Result page: under the details card add a small grey note: "We log the time and approximate city of each check to protect certificate holders from misuse."
3. New protected page /issuer/radar "Fraud Radar":
   - Header with the title, a short description ("We watch how your certificates are being checked and flag unusual patterns."), and tabs Open | Dismissed.
   - Alert cards: warning icon, rule label (MULTI_CITY "Scanned from many cities", IMPOSSIBLE_TRAVEL "Impossible travel", BURST "Burst of scans"),
     the summary text, certificate ID with copy button, "x minutes ago" with the exact time as a tooltip, and buttons:
     "View scans" (opens ScanHistoryPanel), "Revoke certificate" (reuse the existing revoke Modal and then dismiss the alert), "Dismiss".
   - Wording must be "Unusual scan pattern - review". Never use the word "fraud" in alert text.
   - Empty state: "All quiet. We're watching." Loading skeletons; error with Retry. Auto-refresh every 30 seconds.
   - Demo tools Card (render ONLY when import.meta.env.VITE_ENABLE_DEMO_TOOLS === "true"): a select listing the issuer's ACTIVE certificates and a button
     "Simulate suspicious scans" -> POST /issuer/demo/simulate-scans. On success show a toast "4 simulated scans sent. An alert should appear in 10-20 seconds",
     and poll alerts every 5 seconds for up to 60 seconds until a new alert appears. Label this card clearly as "Demo tool".
4. ScanHistoryPanel component (slide-over from the right on desktop, full-screen on mobile): loads GET /issuer/certificates/{id}/scans,
   lists time (relative + tooltip), city, country, result badge, and a "Simulated" badge for synthetic scans. Empty state "No scans yet".
5. Dashboard: add a "Scans" button on each row that opens ScanHistoryPanel.
6. Navbar: when logged in add a "Fraud Radar" link with a red badge showing the number of OPEN alerts (fetch on load and every 60 seconds; hide the badge when 0).
No other pages or features.
```

âœ… **Test:** log in â†’ Radar page shows "All quiet"; the Scans button on the dashboard shows real scan rows (with your actual city) after you verified a certificate through the live site.
ðŸ’¾ `git commit -m "module A5: fraud radar UI"`

Rebuild and redeploy the frontend (Phase 12.4). Put `VITE_VERIFY_URL` and `VITE_ENABLE_DEMO_TOOLS=true` in `frontend/.env`.

### Phase A6 â€” End-to-end test of Module A (ðŸ§‘)
1. Issue a fresh certificate. Open **Fraud Radar** â†’ "All quiet".
2. In **Demo tools**, select it â†’ **Simulate suspicious scans**.
3. Within 10â€“20 seconds: an OPEN alert appears ("Scanned in 4 cities within â€¦"). The **email** arrives. The navbar badge shows **1**.
4. **View scans** â†’ 4 rows marked "Simulated".
5. CloudWatch â†’ Metrics â†’ **RealPaper â†’ Rule** â†’ `SuspiciousScans` has a data point (can take a minute). Also open the radar Lambda's log stream for the demo video.
6. Click the alert's **Revoke certificate** â†’ verify page shows **REVOKED**.
7. Simulate again on the *same* certificate â†’ **no second alert** (6-hour dedupe). Simulate on a different certificate â†’ a new alert.
8. Scan a real QR on your phone through the live site â†’ new real row with your city.

**Cut list for Module A** (in this order): SNS email â†’ BURST rule â†’ IMPOSSIBLE_TRAVEL rule â†’ navbar badge â†’ scan-history panel. **Never cut:** logging with location + the MULTI_CITY rule + the Radar page + the Simulate button.
**Turn off the demo flag after judging** (set `ENABLE_DEMO_TOOLS=false`), not before, since the judges may want to try it.
ðŸ’¾ `git commit -m "module A6: verified end to end"`

---

## MODULE B â€” ATTEND-TO-EARN (stretch)

**Start only if Gate 2 is passed with at least 2.5 hours to spare.** Certificates are issued only to people who actually checked in through a QR that rotates every 5 minutes.

### Phase B1 â€” Tables (ðŸ§‘)
DynamoDB â†’ create:
- `Events`: partition key `eventId` (String), on-demand. Add GSI `issuer-index`: partition key `issuerId` (String), sort key `createdAt` (String).
- `Attendees`: partition key `eventId` (String), sort key `emailLower` (String), on-demand.

### Phase B2 â€” Backend

#### B2.1 ðŸ¤– Prompt
```text
Read the rules and docs/architecture.md (sections 3.7, 4, 5, 7).

Task: implement Module B in the backend with tests. New env vars: TABLE_EVENTS, TABLE_ATTENDEES.

1. backend/shared/checkinToken.js:
   - WINDOW_SECONDS = 300.
   - makeToken(secretHex, nowSeconds): HMAC-SHA256 of String(Math.floor(nowSeconds/300)) keyed with the secret; return the first 10 hex characters.
   - isTokenValid(secretHex, token, nowSeconds): true if the token equals the current OR previous window's token (compare with crypto.timingSafeEqual on equal-length buffers; return false for wrong lengths).
   - makeEventId(): "EV-" + 8 Crockford base32 characters via crypto.randomBytes.
2. issuer-api routes (authenticated, issuerId from the JWT, 404 for events that are not the caller's):
   - POST /issuer/events { name, date } -> creates { eventId, issuerId, name, date, status:"DRAFT", secret: 32 random bytes hex, createdAt }. Response never contains `secret`.
   - GET /issuer/events -> list via the GSI (no secret). Include the attendee count only if cheap (Query Select COUNT per event); otherwise omit.
   - POST /issuer/events/{id}/status { status: "CHECKIN_OPEN" | "CLOSED" } -> valid transitions only (DRAFT->CHECKIN_OPEN, CHECKIN_OPEN->CLOSED, CLOSED->CHECKIN_OPEN allowed).
   - GET /issuer/events/{id}/qr-token -> only when status is CHECKIN_OPEN (else 409). Return { token, url: `${publicBaseUrl}/checkin/${eventId}?t=${token}`, expiresAt }.
   - GET /issuer/events/{id}/attendees -> { items: [ { name, email, checkedInAt } ] }.
3. PUBLIC routes (no JWT; these handlers must NOT read JWT claims):
   - GET /checkin/{eventId} -> { eventName, open: boolean }. Unknown event -> 404.
   - POST /checkin { eventId, token, name, email }:
       * event must exist and be CHECKIN_OPEN, else 403 with a friendly message ("Check-in is closed").
       * isTokenValid else 403 ("This QR has expired. Please scan the current QR on screen.").
       * name via the same rules as validateRow (Latin only, 2-80 chars); email REQUIRED and must be valid; lowercase it as emailLower.
       * PutItem into Attendees with ConditionExpression attribute_not_exists(emailLower); duplicate -> 200 { ok:true, alreadyCheckedIn:true } (idempotent).
       * Never reveal other attendees. Response { ok:true }.
4. Issuing from check-in: POST /issuer/certificates accepts an optional body.eventId. If present: the event must belong to the caller and be CLOSED;
   for EACH row, the lowercase email must exist in Attendees for that event, otherwise that row returns { ok:false, error:"Not checked in" }.
   Certificates created this way get source:"CHECKIN" and eventId. Rows without eventId behave exactly as before (source "CSV").
5. verify-api: set certificate.attendanceVerified = (record.source === "CHECKIN") (already added in Phase 3; confirm it works).

Tests: token valid now, valid in the previous window, invalid after two windows, invalid when tampered; closed event -> 403; duplicate email idempotent;
another issuer's event -> 404; `secret` never appears in any response; issuing with eventId rejects a non-attendee row and accepts an attendee row;
the resulting certificate has source CHECKIN and still verifies as VALID.
```

âœ… **Test:** `npm test` green.
ðŸ’¾ `git commit -m "module B2: checkin backend + tests"`

### Phase B3 â€” Frontend

#### B3.1 ðŸ¤– Prompt
```text
Read the rules and docs/architecture.md (section 6, screens 7-9). Add the dependency `qrcode` to the frontend.

Task:
1. /issuer/events (protected): list events (name, date, status badge) + "Create event" modal (name, date) + buttons "Open" -> /issuer/events/:id.
2. /issuer/events/:id (protected) "Event live":
   - If DRAFT or CLOSED: a big "Open check-in" button. If open: a large QR (draw the `url` from GET /issuer/events/{id}/qr-token with the qrcode library onto a canvas),
     the text "This QR changes every 5 minutes", an attendee counter that polls /attendees every 10 seconds, a list of the latest 5 check-ins,
     and a "Close check-in" button. Re-fetch the token every 60 seconds and redraw.
   - When CLOSED: the attendee list and a primary button "Issue certificates to attendees" -> /issuer/new?eventId=<id>.
   - Make the QR view fullscreen-friendly (projector): a "Full screen" button using the Fullscreen API.
3. /checkin/:eventId (PUBLIC, mobile first): reads ?t= from the URL, calls GET /checkin/{eventId} to show the event name, a form with name + email,
   submit -> POST /checkin. Success: big green "You're checked in" screen. Errors show the server's friendly message. If the event is closed show "Check-in is closed".
4. New batch wizard: add a third source tab "From event check-in" (also pre-selected when ?eventId= is present): choose a CLOSED event, load its attendees as rows
   (name, email, role "Participant"), and send eventId in the POST body so the server enforces attendance. The preview shows an info line:
   "Only people who checked in can receive certificates for this event."
5. Result page: when certificate.attendanceVerified is true show a badge "Attendance verified" with a check icon and tooltip "The holder checked in at the event."
6. Navbar: add "Events" link for logged-in issuers. No other changes.
```

âœ… **Test:** create an event â†’ open check-in â†’ scan the QR on your phone and check in with a name and email â†’ counter goes to 1 â†’ close check-in â†’ New batch â†’ From event check-in â†’ generate â†’ verify page shows **Attendance verified**. Also: try issuing a CSV row for an email that did not check in via the API/`curl` with `eventId` and confirm "Not checked in".
ðŸ’¾ `git commit -m "module B3: events + checkin UI"`

### Phase B4 â€” AWS setup for Module B (ðŸ§‘)
1. **issuer-api IAM** â†’ add to `realpaper-issuer-policy`:
```json
{ "Effect": "Allow", "Action": ["dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:UpdateItem", "dynamodb:Query"],
  "Resource": [
    "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/Events",
    "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/Events/index/*",
    "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/Attendees"
  ] }
```
2. **issuer-api environment variables:** `TABLE_EVENTS=Events`, `TABLE_ATTENDEES=Attendees`. Rebuild and re-upload `issuer-api.zip` and `verify-api.zip`.
3. **API Gateway routes** (integration `realpaper-issuer-api`):
   - **With the JWT authorizer:** `POST /issuer/events`, `GET /issuer/events`, `POST /issuer/events/{id}/status`, `GET /issuer/events/{id}/qr-token`, `GET /issuer/events/{id}/attendees`.
   - **WITHOUT an authorizer (public):** `GET /checkin/{eventId}` and `POST /checkin`.
4. Public routes should be protected by throttling: Stages â†’ `$default` â†’ throttling already 10/20 per second. Keep it.
5. **Frontend:** redeploy (Phase 12.4). Add the Amplify URL to CORS if not already there.

âœ… **Test:** `curl -X POST <API>/checkin -H "Content-Type: application/json" -d '{"eventId":"EV-FAKE","token":"x","name":"A B","email":"a@b.co"}'` â†’ a 403/404 JSON error (not a 401, which would mean the authorizer is wrongly attached).

**Optional B5 â€” SES emails (only if everything else is finished):** SES â†’ Identities â†’ verify **your own** email address (sandbox accounts can only send to verified addresses), then ask the agent: *"Add a backend function that emails a certificate's verification link to the recipient with SES (SendEmail), env var SES_FROM; show a 'Send emails' button on the batch results screen; failures per recipient are reported, never block the batch."* Add `ses:SendEmail` to the issuer role. For the demo, send one email to yourself.

**Cut list for Module B:** SES â†’ live counter â†’ token rotation (keep a fixed token) â†’ event list polish. If B isn't working by Gate 3, hide the Events link and remove it from the README.

---

## PHASE 13 â€” Polish, README, demo data, final QA

### 13.1 ðŸ¤– Prompt â€” UI polish pass (small and safe)
```text
Read the rules. Review the frontend for consistency only; do NOT add features.
Fix: inconsistent spacing/typography, missing loading/empty/error states, buttons without disabled states during requests,
missing labels and focus outlines, text that is too small on mobile, colour contrast problems, any horizontal scrolling at 375px width.
Make the VALID/REVOKED/ALTERED banners the visual centrepiece of the Result page. Use the browser tool to take screenshots at 375px and 1280px
of Home, Result (all 5 states if possible), Login, Dashboard and New batch, and list what you changed.
```

### 13.2 ðŸ¤– Prompt â€” README
```text
Read docs/architecture.md and the code. Write README.md for judges:
title + tagline; the problem; the solution; screenshots section (placeholders such as docs/screenshots/home.png);
live demo URL placeholder; demo issuer login placeholder (I will fill in); key features; how trust works (signature + fingerprint + revocation); Fraud Radar and Attend-to-Earn ONLY if they are built and working (explain the pipeline CloudFront -> DynamoDB Streams -> Lambda -> EventBridge -> SNS);
architecture diagram (Mermaid from architecture.md section 3.2) and the AWS services table; project structure; local setup (backend tests, frontend env vars, how to run);
deployment summary; security and privacy design; limitations and future work (per-issuer keys, SES delivery, Step Functions for big batches, external PDFs);
team. Keep it professional and concise. Do not include any secret values.
```

### 13.3 ðŸ¤– Prompt â€” demo CSV and security review
```text
1. Create docs/demo-recipients.csv with 12 realistic fake Indian names (name,email,role), using only Latin letters and fake example.com emails.
2. Review the whole repo for security issues against the rules: secrets in code/git, any place where issuerId comes from the request, any public response that leaks
   email/full name/signature/S3 key, missing input validation, overly broad IAM suggested anywhere in docs, CORS. Report findings with file and line. Fix only clear bugs; ask me about anything else.
```

### 13.4 ðŸ§‘ Final QA matrix (tick every line)
| # | Test | Expected |
|---|---|---|
| 1 | Verify a good certificate by ID | VALID, masked name |
| 2 | Verify via QR on a phone, mobile data | VALID |
| 3 | Upload original PDF + ID | VALID, file identical |
| 4 | Upload an edited PDF + ID | DOCUMENT ALTERED |
| 5 | Edit the DynamoDB record's name | RECORD TAMPERED (then restore it!) |
| 6 | Revoke a certificate | REVOKED with reason |
| 7 | Random/invalid ID | NOT FOUND |
| 8 | `/issuer/certificates` with no token | 401 |
| 9 | Issuer B (if you create one) cannot see/revoke issuer A's certificates | 404 |
| 10 | 12-row CSV with 2 bad rows | 10 issued, 2 flagged |
| 11 | Public response contains no email / full name | confirmed in browser dev tools â†’ Network |
| 12 | Site loads on a teammate's device | yes |
| 13 | *(A)* Simulate suspicious scans | One alert, one email, metric in CloudWatch, no second alert |
| 14 | *(A)* Real scan from phone | Log row with real city; no IP stored |
| 15 | *(B)* Check-in with expired token | Rejected with friendly message |
| 16 | *(B)* Issue to a non-attendee | "Not checked in" |

### 13.5 ðŸ§‘ Demo preparation
- Create these permanent demo certificates in your live system: **one VALID, one REVOKED**. Keep their IDs in the demo script.
- Keep an **edited copy of a PDF** ready for the "altered document" demo (e.g. change the name with a PDF editor, or print-to-PDF).
- Prepare the DynamoDB tamper demo (copy the original name first).
- Follow the video scripts in `architecture.md` section 12.

---

## PART C â€” Prompt library (copy as needed)

### Debug prompt
```text
I'm stuck. Context: Phase <N>, step <what I was doing>.
What I expected: <...>
What happened: <exact error text / HTTP status / screenshot>
Where: <browser console | terminal | CloudWatch logs | Lambda test>
Please: 1) explain the likely cause in plain English, 2) point to the exact file/line, 3) propose the smallest fix, 4) tell me how to confirm it's fixed.
Do not rewrite unrelated code. Do not suggest running `aws` commands; tell me which console page to open instead.
```

### Explain prompt (after every phase, so you can defend it)
```text
Explain what we just built in this phase as if I'm a beginner who must present it to AWS judges.
Cover: what each file does, how data flows through the code, why we chose this design, what could go wrong, and give me
3 likely judge questions with short model answers.
```

### Security review prompt
```text
Act as a security reviewer. Check the changes in this phase against the workspace rules (secrets, issuerId from JWT only, public data minimisation,
input validation, error messages that leak internals, CORS). List problems by severity with file and line, then fix the real ones.
```

### "Agent went off the rails" prompt
```text
Stop. You changed or added things I didn't ask for. Revert to the scope of the current phase only. List what you will undo before doing it.
Follow .agent/rules/realpaper.md. No new dependencies, pages or features.
```

### Tiny-fix prompt (use Fast mode)
```text
In <file>, <exactly what to change>. Change nothing else. Show me the diff.
```

### Screenshot UI fix prompt
```text
Here is a screenshot of <page> at <width>. Problem: <what looks wrong>. Fix only that, keep the existing design system, and verify at 375px and 1280px.
```

---

## PART D â€” Time plan, gates and emergency cuts

Assuming you start at about 12:00 and submit at about 8 PM (deadline 10 PM):

| Clock | Milestone |
|---|---|
| 12:00â€“1:00 | AWS foundations (with **Streams on `VerificationLogs`**) + Phase 0 |
| 1:00â€“4:30 | Phases 1â€“6: backend code, deploy, curl tests â†’ **GATE 1** |
| 4:30â€“6:30 | Phases 7â€“12: frontend core, deploy, phone test â†’ **GATE 2** |
| 4:30â€“6:30 (parallel) | **Module A** A1â€“A4 (rules, Lambda, API, AWS setup) by a second/third person |
| 6:30â€“7:00 | Module A UI (A5) + end-to-end test (A6) |
| **7:00** | **GATE 3: feature freeze** |
| 7:00â€“9:00 | Phase 13 polish, README, videos, submission (aim to submit by 8â€“9 PM) |

**Gates**
| Gate | Check | If it fails |
|---|---|---|
| 1 (~4:30 PM) | Backend live; curl tests pass incl. tamper demo | Skip Module A entirely |
| 2 (~6:30 PM) | Core deployed and tested on a phone over mobile data | Freeze Module A where it stands; hide unfinished UI |
| 3 (~7:00 PM) | â€” | Nothing new gets added. Fix bugs, record videos |

**Who does what (3â€“4 people):** A = backend core (Phases 1â€“6) then fraud-radar code; B = frontend core (Phases 7â€“11), then Radar UI; C = AWS ops for Module A (A4) in parallel; D = docs, demo data, QA, videos. With 2 people: you do backend + AWS, your teammate does frontend + docs, and Module A only if Gate 1 is on time.

**If you fall behind, cut in this order:**
1. Module B entirely (it is stretch).
2. Module A extras: SNS email â†’ BURST rule â†’ IMPOSSIBLE_TRAVEL rule â†’ navbar badge â†’ scan-history panel.
3. "Download all (ZIP)" â†’ keep per-row PDF download.
4. Dashboard stat cards and status filter.
5. "Add one person" tab (CSV only).
6. Camera QR scanner (the phone's own camera + link already works).
7. File-upload verification on the Home page (keep it only on the Result page).
8. Module A entirely (only if the core itself is in trouble).

**Never cut:** issue â†’ sign â†’ verify â†’ revoke, the Result page, the live deployment.

## PART E â€” Definition of done
- [ ] All backend tests pass (`npm test`)
- [ ] Backend deployed; tamper and altered-file demos work
- [ ] Frontend deployed on Amplify; SPA rewrite rule works (open `/v/<id>` directly)
- [ ] QR codes on PDFs point to the **live** URL
- [ ] Phone test on mobile data passed
- [ ] README, diagram and screenshots committed; no secrets in git history
- [ ] Two videos recorded; project description written
- [ ] Budget alert active; nothing deleted until after 16 December
- [ ] *(Module A, if built)* `VerificationLogs` shows real cities; Simulate â†’ one alert + one email + CloudWatch metric; SNS subscription **confirmed**; privacy note visible on the verify page
- [ ] *(Module B, if built)* rotating check-in works on a phone; non-attendees cannot receive certificates
- [ ] Anything unfinished is **removed from the UI, README and videos**
