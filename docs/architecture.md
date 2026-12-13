# REAL PAPER â€” Architecture & Build Plan (v2)

> **Tagline:** Every certificate has a story. Make sure it's real.
> **Event:** AWS CodeQuest 2026 Â· **Track 4: Real Paper** Â· 13 Dec 2026
> **Region:** `ap-southeast-2` (Mumbai). Use this one region for everything.

## What changed in v2
- The project is now **a core product plus optional modules**. The core is idea 1 (SealPaper). The new ideas plug in without changing the core.
- **Module A â€” Fraud Radar** (idea 5) is fully designed and **recommended**.
- **Module B â€” Attend-to-Earn** (idea 3) is fully designed as a **stretch** (build only if we are ahead of schedule).
- **Letters & Approvals** (idea 2) and **Credential Wallet** (idea 6) are documented as **future scope** only (Section 14). Building them in one day would put the core at risk.
- Small refinements (so this file matches `ANTIGRAVITY_BUILD_GUIDE.md`):
  - `Issuers.issuerId` = the Cognito user's `sub`.
  - The issue API returns the PDFs (base64) so the browser can build the ZIP.
  - The "Upload PDF" tab asks for the certificate ID plus the file.
  - The Cognito **ID token** is used for the API.
- The `VerificationLogs` table is richer (location, issuerId, synthetic flag) and DynamoDB Streams is switched on. **Do this when you create the table**, even if you only build the radar later.

---

## 0. Decisions already made

| Question | Decision | Why |
|---|---|---|
| Who can issue? | **Only approved issuers.** Accounts are created by us in Cognito. No public sign-up. | Track: "Only trusted issuers may create records." |
| Is verification public? | **Yes, no login.** | Recruiters must verify in seconds. |
| Upload external PDFs? | **No.** Only certificates issued by our platform. | Real cryptographic proof only works for what we issued. |
| Generative AI? | **No.** | Not needed; would hurt "AWS fit". |
| Privacy | Public page shows a **masked name** only. No email, ever. | Track: "Show no more personal detail than the check needs." |
| Scan logging (Module A) | Store **time + city + country only**. No IP address, no device info. Auto-delete after 30 days. Disclose it on the verify page. | Fraud detection needs location; privacy still matters. |
| Location source | **CloudFront viewer-location headers**, not a paid geo-IP service. | Free, built in, city-level. |
| Amazon Location Service | **Not in the core path.** Optional map on the radar page only if everything else is done. | CloudFront already provides coordinates. We don't add services just to raise the count. |

---

## 0.1 Scope tiers: what to build and in what order

Your idea table, with an honest time estimate and my recommendation:

| Tier | Idea | Adds | Extra time | Risk | Verdict |
|---|---|---|---|---|---|
| **Core** | 1. SealPaper (this project) | Bulk issue, KMS signing, QR, public verify, revoke, file check | 5â€“6 h with Antigravity (â‰ˆ8 h if you are new to AWS) | Low | **Must finish first** |
| **Module A** | 5. Fraud Radar | Scan logging with location, suspicious-pattern alerts, dashboard, email alert | **+3â€“4 h** (lite version) | Low | âœ… **Recommended** â€” biggest jump in AWS breadth, great live demo |
| **Module B** | 3. Attend-to-Earn | Rotating check-in QR; certificates only for people who checked in | +3â€“4 h (lite) | Lowâ€“Medium | ðŸŸ¡ Stretch only |
| Future | 2. Letters & Approvals | Step Functions human approval, SES, faculty role | 6â€“7 h | Medium | âŒ Not today (Section 14) |
| Future | 6. Credential Wallet | Student accounts, share links, selective disclosure | 8+ h | Medium | âŒ Not today (Section 14) |

**Why not everything:** the full list is about 25+ hours of work and we have about 10. A half-finished bigger project scores worse than a complete, polished smaller one. Functionality is 20 marks and UI/UX is 15; breadth is only 15.

### Decision gates (check the clock)
| Gate | Rule |
|---|---|
| **Gate 1 â€” core backend live** (curl tests pass) by **~4:30 PM** | If not, **drop Module A**. |
| **Gate 2 â€” core deployed and phone-tested** by **~6:30 PM** | Module A may only continue if it is already half done by then. Otherwise freeze and polish. |
| **Gate 3 â€” 7:00 PM** | Everything freezes. Videos, README, submission. No new features after this. |

**Do the Module A infrastructure in parallel** if you have 3â€“4 people (Section 11). It only depends on the log table, not on the frontend.

---

## 1. The problem (in one paragraph)

Event certificates and letters are easy to fake (a PDF can be edited in 2 minutes) and slow to confirm (someone has to email the college office and wait days).
**Affected:** students, clubs, recruiters, college offices.

**Existing solutions and their weakness**
- *Plain QR code on the PDF:* anyone can copy a real QR onto a fake certificate.
- *Emailing the college office:* slow, manual.
- *Simple hash:* proves nothing unless you trust where the hash is stored.

**Our answer:** every certificate is **digitally signed with a key that lives in AWS KMS**. The QR code opens a public page that re-checks the signature, the document fingerprint and the revocation status. **Fraud Radar** (Module A) watches how certificates are being scanned and warns the issuer when a pattern looks wrong.

---

## 2. User flows

### Flow A â€” Issuer creates certificates
1. Log in (Cognito).
2. **New batch** â†’ Event name, title, date.
3. Upload CSV (`name,email,role`) or add one person. *(Module B adds a third option: "From event check-in".)*
4. Preview table â†’ **Generate & Sign** â†’ progress bar.
5. Results: per-certificate download + **Download all (ZIP)**.

### Flow B â€” Verifier checks a certificate (public)
1. Open the site (or scan the certificate's QR with a phone, which opens the result directly).
2. Tabs: **Certificate ID** Â· **Scan QR** Â· **Upload PDF** (ID + file; the file never leaves the browser).
3. Result: one big coloured banner and masked details. Small note: *"We log the time and approximate city of each check to protect certificate holders from misuse."*

### Flow C â€” Issuer revokes
Dashboard â†’ **Revoke** â†’ reason â†’ confirm. The next verification shows **REVOKED**.

### Flow D â€” Fraud Radar (Module A)
1. Every verification is logged with time and approximate city.
2. If a certificate shows a suspicious pattern, an **alert** appears on the issuer's **Fraud Radar** page and an **email** is sent.
3. Issuer opens the alert â†’ sees the scan timeline (city, time) â†’ chooses **Revoke**, **Dismiss** or leaves it open.

### Flow E â€” Attend-to-Earn (Module B, stretch)
1. Issuer creates an **Event** and clicks **Open check-in** â†’ a big QR appears (for the projector); it **changes every 5 minutes**.
2. Participants scan it, type name + email, and are checked in.
3. Issuer clicks **Close check-in** â†’ **New batch â†’ From event check-in** â†’ certificates are issued only to people who checked in. Those certificates show **"Attendance verified âœ”"** on the public page.

---

## 3. Architecture overview

### 3.1 AWS services and the job each one does

| # | Service | Job | Part | Proof for judges |
|---|---|---|---|---|
| 1 | **AWS KMS** | Holds the signing key (ECC P-256). Never exportable. | Core | Key config; CloudTrail `Sign` events |
| 2 | **AWS Lambda** | `issuer-api`, `verify-api` (+ `fraud-radar`) | Core / A | Code + logs |
| 3 | **Amazon API Gateway** (HTTP API) | Front door; JWT authorizer on issuer routes; throttling | Core | Routes, authorizer |
| 4 | **Amazon DynamoDB** | Issuers, Certificates, VerificationLogs, Alerts (+ Events, Attendees) | Core / A / B | Items, tamper demo |
| 5 | **Amazon S3** | Private bucket for certificate PDFs | Core | Block public access ON |
| 6 | **Amazon Cognito** | Issuer login (admin-created users, group `issuers`) | Core | User pool + JWT |
| 7 | **AWS Amplify Hosting** | Hosts the React app | Core | Live URL on a phone |
| 8 | **Amazon CloudWatch** | Logs; custom metric `SuspiciousScans`; error alarm | Core / A | Logs + metric graph |
| 9 | **AWS CloudTrail** | Audit of KMS key use (Event history, on by default) | Core | `Sign` events |
| 10 | **Amazon CloudFront** | In front of the public verify API; adds the viewer's **city/country/lat/long** headers | A | Header values in Lambda logs |
| 11 | **DynamoDB Streams** | Fires the radar when a new scan is logged | A | Stream enabled; Lambda trigger |
| 12 | **Amazon EventBridge** | Receives the `SuspiciousScan` event and routes it | A | Rule + matched events metric |
| 13 | **Amazon SNS** | Emails the alert | A | Email in inbox |
| optional | **Amazon SES** | Email certificates to attendees (sandbox: verified addresses only) | B/stretch | One demo email |
| optional | **Amazon Location Service** | Map of scan points on the radar page | A/stretch | Only if time remains |

Every service in the table does a real job. If a module is dropped, its services drop out of the diagram and the pitch. The core alone is 9 services.

### 3.2 Architecture diagram (full system)

```mermaid
flowchart TD
    I[Issuer] --> FE
    V[Verifier] --> FE
    FE["React app on AWS Amplify Hosting"]

    FE -- login --> COG[Amazon Cognito]
    FE -- "issuer calls (JWT)" --> APIGW["Amazon API Gateway<br/>HTTP API"]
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

    subgraph "Module B (stretch)"
        EV[("DynamoDB<br/>Events, Attendees")]
    end
    LI -.-> EV
    APIGW -. "public /checkin" .-> LI
```

Separate Lambdas on purpose (least privilege, easy to explain):
- `issuer-api`: can **sign, write S3, write DynamoDB** (the only function that can sign).
- `verify-api`: can **read** certificates, fetch the public key, and **write scan logs only**.
- `fraud-radar`: can **read logs**, **write alerts**, and **publish events**. It cannot sign or read PDFs.

### 3.3 How trust works

1. At issue time we build a fixed-order text of the certificate's important fields (the **canonical string**), including the **SHA-256 fingerprint of the PDF**.
2. **KMS signs** that string. The private key never leaves KMS.
3. We store the fields + fingerprint + signature in DynamoDB and the PDF in S3.
4. On verification we rebuild the canonical string from the stored record and check the signature with the **public key**.
   - Record edited â†’ signature fails â†’ **RECORD_TAMPERED**.
   - PDF edited â†’ fingerprint differs â†’ **DOCUMENT_ALTERED**.
   - Issuer withdrew it â†’ **REVOKED** (status is stored *outside* the signature because it must change).
   - Unknown ID â†’ **NOT_FOUND**.

> **Honest limitation:** one platform key signs for all issuers; the issuer identity is inside the signed data. Production: one KMS key per issuer, published public keys.

### 3.4 Sequence: issuing a batch

```mermaid
sequenceDiagram
    actor Issuer
    participant FE as React app
    participant API as API Gateway
    participant L as Lambda issuer-api
    participant K as KMS
    participant S3 as S3
    participant D as DynamoDB

    Issuer->>FE: Upload CSV, click Generate
    loop chunks of 10 rows
        FE->>API: POST /issuer/certificates (ID token + rows)
        API->>API: JWT authorizer validates token
        API->>L: invoke
        loop each row
            L->>L: certId, PDF with QR, SHA-256
            L->>K: Sign(canonical string)
            K-->>L: signature
            L->>S3: PutObject (PDF)
            L->>D: PutItem (certificate record)
        end
        L-->>FE: certIds + PDFs (base64)
    end
    FE-->>Issuer: Done. Download PDFs / ZIP
```

### 3.5 Sequence: verifying (now with scan logging)

```mermaid
sequenceDiagram
    actor Verifier
    participant FE as React app
    participant CF as CloudFront
    participant API as API Gateway
    participant L as Lambda verify-api
    participant D as DynamoDB
    participant K as KMS

    Verifier->>FE: Scan QR -> /v/RP-XXXX
    FE->>CF: GET /verify/RP-XXXX
    CF->>API: forward + CloudFront-Viewer-City/Country/Lat/Long
    API->>L: invoke (throttled, no login)
    L->>D: GetItem certificate
    L->>K: GetPublicKey (cached)
    L->>L: signature, file hash, revocation checks
    L->>D: PutItem VerificationLogs (time, city, country, result)
    L-->>FE: result + masked details
```

### 3.6 Fraud Radar pipeline (Module A)

```mermaid
sequenceDiagram
    participant D as DynamoDB VerificationLogs
    participant S as DynamoDB Stream
    participant R as Lambda fraud-radar
    participant A as DynamoDB Alerts
    participant E as EventBridge
    participant N as SNS
    actor Issuer

    D->>S: new scan item (INSERT)
    S->>R: trigger (batch of new items)
    R->>D: Query scans of this certificate, last 60 min
    R->>R: apply 3 rules
    alt suspicious and not alerted in last 6 h
        R->>D: mark certificate lastAlertAt (conditional)
        R->>A: PutItem alert (OPEN)
        R->>E: PutEvents SuspiciousScan
        E->>N: rule -> publish
        N-->>Issuer: email "Unusual scan pattern..."
        R->>R: log CloudWatch metric SuspiciousScans
    end
    Issuer->>A: sees alert on Fraud Radar page
```

**The three rules (constants at the top of the Lambda so they are easy to tune):**

| Rule | Trigger | Why |
|---|---|---|
| `MULTI_CITY` | **â‰¥ 3 different cities** scanned for one certificate within **60 min** | One physical certificate is rarely checked from many cities at once. |
| `IMPOSSIBLE_TRAVEL` | Two scans **> 800 km apart** within **30 min** (haversine on CloudFront lat/long) | Same idea, with geography. |
| `BURST` | **â‰¥ 30 scans** in **10 min** | Bots / scraping / a leaked QR going viral. |

Alerts say **"unusual scan pattern â€” review"**, never "fraud". A genuine certificate posted on LinkedIn can legitimately be checked from many cities, so the issuer decides.

### 3.7 Attend-to-Earn flow (Module B, stretch)

```mermaid
sequenceDiagram
    actor Issuer
    actor Attendee
    participant FE as React app
    participant L as Lambda issuer-api
    participant D as DynamoDB

    Issuer->>FE: Create event, Open check-in
    loop every 60 s
        FE->>L: GET /issuer/events/{id}/qr-token
        L-->>FE: token (valid for current 5-min window)
        FE->>FE: redraw QR for /checkin/{id}?t=token
    end
    Attendee->>FE: scan QR, enter name + email
    FE->>L: POST /checkin {eventId, token, name, email}
    L->>L: event open? token valid (current or previous window)?
    L->>D: PutItem Attendees (conditional: one per email)
    Issuer->>FE: Close check-in, New batch -> From event check-in
    FE->>L: POST /issuer/certificates (rows from Attendees, eventId, source CHECKIN)
```

Rotating token = `HMAC-SHA256(eventSecret, floor(unixTime / 300))`, first 10 chars. A link forwarded to someone who is not in the room stops working within 5â€“10 minutes. This is the only anti-cheat we promise. It is not a guarantee against someone who photographs the projector.

---

## 4. Data model (DynamoDB, on-demand billing)

### `Issuers` â€” PK `issuerId`
`issuerId` (= Cognito `sub`), `name`, `status` (`APPROVED`), `alertEmail` (optional, informational), `createdAt`.

### `Certificates` â€” PK `certId`
| Attribute | Notes |
|---|---|
| certId | `RP-` + 12 random Crockford-base32 chars (not guessable) |
| issuerId | issuer's Cognito `sub` |
| recipientName, recipientEmail | email is never returned publicly |
| title, eventName, role, issueDate | |
| pdfSha256, pdfKey | fingerprint and S3 key |
| signature, sigAlg, keyId | KMS signature |
| status | `ACTIVE` / `REVOKED`; `revokedAt`, `revokedReason` |
| batchId, createdAt, verifyCount | |
| **lastAlertAt** *(A)* | for alert de-duplication |
| **source**, **eventId** *(B)* | `CSV` (default) or `CHECKIN`; event the attendee came from |

GSI `issuer-index`: PK `issuerId`, SK `createdAt`.

### `VerificationLogs` â€” PK `certId`, SK `ts` Â· **Streams: NEW_IMAGE** Â· TTL `ttl`
| Attribute | Notes |
|---|---|
| ts | ISO time + `#` + 4 random chars (avoids clashes) |
| issuerId | copied from the certificate so the radar needs no extra lookup |
| result | VALID / REVOKED / DOCUMENT_ALTERED / RECORD_TAMPERED |
| method | `id` or `file` |
| city, country, region | from CloudFront headers; `"Unknown"` if absent |
| lat, lon | numbers or null |
| synthetic | `true` only for demo-simulated scans |
| ttl | epoch seconds, 30 days |

We log **only existing certificates** (not NOT_FOUND) so strangers cannot fill our table with random IDs. **No IP address, no user agent.**

### `Alerts` *(Module A)* â€” PK `issuerId`, SK `alertId`
`alertId` = 13-digit epoch ms + `-` + 4 random chars (sorts by time), `certId`, `rule`, `summary` (plain text), `details` (cities, window, distance), `status` (`OPEN` / `DISMISSED`), `createdAt`.

### `Events` *(Module B)* â€” PK `eventId`
`issuerId`, `name`, `date`, `status` (`DRAFT` / `CHECKIN_OPEN` / `CLOSED`), `secret` (random, never returned), `createdAt`. GSI `issuer-index` on `issuerId`.

### `Attendees` *(Module B)* â€” PK `eventId`, SK `emailLower`
`name`, `email`, `checkedInAt`. A conditional write enforces one check-in per email.

### Signed canonical string (never change)
```json
{"v":1,"certId":"...","issuerId":"...","recipientName":"...","title":"...","eventName":"...","role":"...","issueDate":"...","pdfSha256":"..."}
```
`status`, `email`, `source`, `eventId`, `lastAlertAt` are deliberately **not** signed (they change or are not integrity-critical).

---

## 5. API design

### Public
| Method & path | Via | Purpose |
|---|---|---|
| `GET /verify/{certId}?sha256=` | **CloudFront â†’ API GW** | Verify; logs the scan with location |
| `GET /public-key` | API GW | PEM public key |
| `POST /checkin` *(B)* | API GW | Body `{eventId, token, name, email}` |
| `GET /checkin/{eventId}` *(B)* | API GW | `{eventName, open}` for the check-in page |

Verify response (unchanged, plus one optional field):
```json
{
  "result": "VALID", "fileMatch": null,
  "certificate": { "certId": "RP-7K2M9QX4TB3H", "holder": "Ananya S.", "title": "Certificate of Participation",
                   "eventName": "AWS CodeQuest 2026", "issuer": "AWS Student Builder Group, KIIT",
                   "issueDate": "2026-12-13", "attendanceVerified": false },
  "checkedAt": "2026-12-13T14:02:11Z"
}
```
`result` âˆˆ `VALID | REVOKED | DOCUMENT_ALTERED | RECORD_TAMPERED | NOT_FOUND`.

### Issuer (JWT = Cognito **ID token**) â†’ `issuer-api`
| Method & path | Purpose |
|---|---|
| `POST /issuer/certificates` | â‰¤ 10 rows. Returns `{results:[{index, ok, certId, name, pdfBase64} \| {index, ok:false, error}]}` |
| `GET /issuer/certificates` | List own certificates |
| `GET /issuer/certificates/{certId}/download` | 5-min presigned URL |
| `POST /issuer/certificates/{certId}/revoke` | `{reason}` |
| `GET /issuer/alerts` *(A)* | Own alerts, newest first |
| `POST /issuer/alerts/{alertId}/dismiss` *(A)* | Set status DISMISSED |
| `GET /issuer/certificates/{certId}/scans` *(A)* | Last 50 scans (time, city, country, result) of **own** certificate |
| `POST /issuer/demo/simulate-scans` *(A, demo)* | `{certId}` â†’ inserts 4 synthetic scans from different cities in the last 20 min to trigger the radar. Only when env `ENABLE_DEMO_TOOLS=true`; own certificates only. |
| `POST /issuer/events`, `GET /issuer/events` *(B)* | Create / list events |
| `POST /issuer/events/{id}/status` *(B)* | `{status:"CHECKIN_OPEN"\|"CLOSED"}` |
| `GET /issuer/events/{id}/qr-token` *(B)* | `{token, url, expiresAt}` |
| `GET /issuer/events/{id}/attendees` *(B)* | Own event's attendees |

**Rules enforced in code:** `issuerId` always comes from the verified JWT, never the request. Every read/write of a certificate, alert, scan list or event checks ownership. Not-yours returns **404**, not 403.

---

## 6. UI / UX plan

**Style:** white background, indigo accent, rounded cards, big status banners, mobile-first, Tailwind.

**Screens**
```
Core
1. Home / Verify      /              tabs: ID Â· Scan QR Â· Upload PDF
2. Result             /v/:certId     banner + masked details + checks list + "check a PDF" panel
3. Login              /login
4. Dashboard          /issuer        stats, search, table, Download / Revoke, "Scans" button per row
5. New batch          /issuer/new    Details â†’ Recipients â†’ Generate & sign â†’ ZIP

Module A
6. Fraud Radar        /issuer/radar  alert cards + "Simulate scans" demo button
   â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
   â”‚ Fraud Radar        [Open alerts: 2]          â”‚
   â”‚ â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â” â”‚
   â”‚ â”‚ ðŸŸ  Unusual scan pattern                  â”‚ â”‚
   â”‚ â”‚ RP-7K2Mâ€¦  scanned in 4 cities within     â”‚ â”‚
   â”‚ â”‚ 18 min: Delhi, Mumbai, London, Dubai     â”‚ â”‚
   â”‚ â”‚ [View scans] [Revoke] [Dismiss]          â”‚ â”‚
   â”‚ â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜ â”‚
   â”‚ (No alerts? "All quiet. We're watching.")    â”‚
   â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜
   "View scans" opens a side panel: time Â· city Â· country Â· result.
   Dashboard navbar shows a red badge with the open-alert count.

Module B
7. Events             /issuer/events         list + create
8. Event live         /issuer/events/:id     big rotating QR, live attendee count, Close check-in
9. Check-in           /checkin/:eventId      name + email â†’ "You're checked in âœ”" (public, mobile)
```
Public verify page gets a one-line privacy note, and "Attendance verified âœ”" when applicable.

---

## 7. Security & privacy checklist

| Risk | Control |
|---|---|
| Private key leaked | Key lives only in KMS; only `issuer-api` can `kms:Sign`. |
| Fake issuer | No public sign-up; admin-created Cognito users; Lambda also checks `Issuers.status == APPROVED`. |
| Issuer sees another issuer's data | `issuerId` from JWT; ownership check on certificates, alerts, scans, events; 404 on mismatch. |
| Public data leak | Masked name only; no email, signature, S3 key, issuerId. PDFs private; presigned URLs for the owner only. |
| Enumeration / spam | 60-bit random IDs; API Gateway throttling (10 req/s, burst 20); only existing certificates are logged. |
| **Scan-log privacy (A)** | City/country only, no IP, no device data, 30-day TTL, visible disclosure on the verify page. |
| **Alert spam (A)** | One alert per certificate per 6 hours (conditional write on `lastAlertAt`). |
| **Demo tool abuse (A)** | JWT-protected, own certificates only, flag `ENABLE_DEMO_TOOLS`; synthetic rows are marked. Switch the flag off after judging. |
| **Forwarded check-in link (B)** | Rotating 5-minute token; open/closed state; one check-in per email. |
| Secrets in GitHub | None in code. Config via Lambda env vars; frontend `.env` holds public IDs only. Never share root password or access keys. |
| IAM | One role per Lambda, minimum actions only (Guide Phase 6 has the policies). |

---

## 8. Cost (about $100 credit; this will cost cents)

| Service | Expected cost |
|---|---|
| Lambda, API GW, DynamoDB (on-demand, incl. Streams reads), S3, Cognito, Amplify, CloudFront, EventBridge, SNS (email), CloudWatch | Free tier / pennies |
| KMS | ~$1 per key per month + ~$0.15 per 10,000 requests |

Set an **AWS Budget alert at $10** first. Do not use: Aurora, NAT Gateway, OpenSearch, SageMaker, EKS, Redshift, Textract/Transcribe/Translate/DocumentDB/Kinesis. Do not confuse **Kinesis** with DynamoDB Streams: Streams is fine and is what we use.
**Fallback if KMS is blocked on the Free Plan:** an ECDSA key in **Secrets Manager** (~$0.40/month) signed with Node `crypto`.

---

## 9. Tech stack & project structure

**Frontend:** React + Vite, Tailwind, `react-router-dom`, `papaparse`, `html5-qrcode`, `jszip`, `amazon-cognito-identity-js`. *(Module B adds `qrcode` for drawing the check-in QR in the browser.)*
**Backend:** Node.js 20 Lambda, `pdf-lib`, `qrcode`, AWS SDK v3 (provided by the runtime), built-in `crypto`.

```
real-paper/
â”œâ”€â”€ README.md
â”œâ”€â”€ docs/ (architecture.md, ANTIGRAVITY_BUILD_GUIDE.md, screenshots)
â”œâ”€â”€ frontend/src/
â”‚   â”œâ”€â”€ lib/ (api.js, auth.js, config.js)
â”‚   â”œâ”€â”€ pages/ Home, Result, Login, Dashboard, NewBatch
â”‚   â”‚         Radar            (A)
â”‚   â”‚         Events, EventLive, Checkin   (B)
â”‚   â””â”€â”€ components/ (StatusBanner, QrScanner, ScanHistoryPanel (A), AlertCard (A), ...)
â””â”€â”€ backend/
    â”œâ”€â”€ shared/ canonical.js, signer.js, geo.js (A: haversine, header parsing)
    â”œâ”€â”€ issuer-api/ index.js, pdf.js
    â”œâ”€â”€ verify-api/ index.js
    â”œâ”€â”€ fraud-radar/ index.js, rules.js      (A)
    â””â”€â”€ test/
```

---

## 10. Build order

### 10.1 Core (follow `ANTIGRAVITY_BUILD_GUIDE.md`, Phases 0â€“13)
Backend tests â†’ deploy backend â†’ frontend â†’ deploy â†’ phone test.

**Two things to do during core so Module A is cheap later:**
1. When creating `VerificationLogs`, enable **DynamoDB Streams (New image)** now.
2. Write the verify log item with the **extended fields** (issuerId, city, country, region, lat, lon, ts suffix). Parse location from headers `cloudfront-viewer-city`, `cloudfront-viewer-country`, `cloudfront-viewer-country-region-name`, `cloudfront-viewer-latitude`, `cloudfront-viewer-longitude` (HTTP API lower-cases header names; missing â†’ `"Unknown"`/null).

### 10.2 Module A â€” Fraud Radar (â‰ˆ 3â€“4 h; start only after Gate 1)

| Step | Who | What | âœ… Test |
|---|---|---|---|
| A1 | ðŸ¤– | `shared/geo.js` (haversine, header parser) and `fraud-radar/rules.js` (pure functions: `evaluate(scans, now) â†’ alert or null`) with unit tests for each of the 3 rules, plus "no alert for 2 cities" and "unknown cities ignored" | `npm test` green |
| A2 | ðŸ¤– | `fraud-radar/index.js`: handles stream records (INSERT only), queries last 60 min, runs rules, conditional dedupe on `Certificates.lastAlertAt`, writes `Alerts`, sends EventBridge `PutEvents`, prints a CloudWatch EMF metric line. Dependency-injected so it is testable. | unit tests with fakes |
| A3 | ðŸ¤– | `issuer-api` additions: `GET /issuer/alerts`, `POST â€¦/dismiss`, `GET â€¦/scans`, `POST /issuer/demo/simulate-scans` | unit tests |
| A4 | ðŸ§‘ | **AWS setup** (below): `Alerts` table, SNS topic + email subscription, EventBridge rule, `fraud-radar` Lambda + stream trigger, IAM, CloudFront | see A4 checks |
| A5 | ðŸ¤– | Frontend: Radar page, alert cards, scan-history panel, navbar badge, privacy note on Result page; verify calls go to the **CloudFront URL** (`VITE_VERIFY_URL`) | visual check |
| A6 | ðŸ§‘ | End-to-end demo test | below |

**A4 â€” AWS setup (click-by-click outline; I will expand any step on request)**
1. **DynamoDB** â†’ create `Alerts` (PK `issuerId` string, SK `alertId` string, on-demand). Open `VerificationLogs` â†’ **Exports and streams â†’ DynamoDB stream details â†’ Turn on â†’ New image**.
2. **SNS** â†’ *Topics â†’ Create topic* â†’ type **Standard** â†’ name `realpaper-alerts` â†’ create. *Create subscription* â†’ protocol **Email** â†’ your address â†’ **confirm the email** AWS sends.
3. **Lambda** â†’ create `realpaper-fraud-radar` (Node 20, handler `index.handler`, 256 MB, 30 s timeout). Env vars: `TABLE_LOGS`, `TABLE_CERTS`, `TABLE_ALERTS`, `EVENT_BUS=default`. Upload the zip.
   - **Add trigger â†’ DynamoDB** â†’ table `VerificationLogs`, batch size 10, **Filter criteria** `{"eventName":["INSERT"]}`, starting position *Latest*.
   - **IAM** (inline policy on its role; the console adds the stream-read permissions when you add the trigger): `dynamodb:Query` on `VerificationLogs`; `dynamodb:UpdateItem` on `Certificates`; `dynamodb:PutItem` on `Alerts`; `events:PutEvents` on the default bus.
4. **EventBridge** â†’ *Rules â†’ Create rule* â†’ default bus â†’ event pattern:
   ```json
   { "source": ["realpaper.fraud"], "detail-type": ["SuspiciousScan"] }
   ```
   Target: **SNS topic** `realpaper-alerts`. Under *Additional settings â†’ Configure target input â†’ Input transformer*, so the email is readable:
   - Input path: `{"cert":"$.detail.certId","rule":"$.detail.rule","summary":"$.detail.summary"}`
   - Template: `"Real Paper alert: <summary> (certificate <cert>, rule <rule>). Open the Fraud Radar page to review."`
5. **issuer-api permissions:** add `dynamodb:Query` on `Alerts` + `dynamodb:UpdateItem` on `Alerts`; `dynamodb:Query` on `VerificationLogs`; for the demo tool also `dynamodb:PutItem` on `VerificationLogs`. Env vars: `TABLE_ALERTS`, `TABLE_LOGS`, `ENABLE_DEMO_TOOLS=true`. Add the 4 new routes in API Gateway (JWT authorizer on all).
6. **CloudFront** â†’ *Create distribution*:
   - Origin domain: your API Gateway domain (`<id>.execute-api.ap-southeast-2.amazonaws.com`, no path), protocol HTTPS only.
   - Viewer protocol: Redirect HTTP to HTTPS; allowed methods **GET, HEAD, OPTIONS**.
   - Cache policy: **CachingDisabled**.
   - **Origin request policy: create a custom one** â†’ Query strings: **All**; Headers: **Include the following headers**: `Origin`, `CloudFront-Viewer-City`, `CloudFront-Viewer-Country`, `CloudFront-Viewer-Country-Region-Name`, `CloudFront-Viewer-Latitude`, `CloudFront-Viewer-Longitude`. **Do not forward `Host`** (API Gateway rejects a mismatched Host).
   - WAF: **do not enable** (extra cost). Create. Wait for status *Deployed* (a few minutes).
   - Copy the `https://dxxxx.cloudfront.net` URL â†’ set it as `VITE_VERIFY_URL` in the frontend, and add it to API Gateway CORS only if the browser reports a CORS error (the browser origin is the Amplify URL, which you already allow).
   - **Test:** `curl https://dxxxx.cloudfront.net/verify/<certId>` works; in CloudWatch, `verify-api` logs show a non-empty `cloudfront-viewer-city`.

**A6 â€” End-to-end demo test**
1. Issue a certificate. Open the Radar page â†’ "All quiet".
2. Click **Simulate suspicious scans** on that certificate.
3. Within ~10â€“20 seconds: an **OPEN alert** appears ("4 cities within 18 minutes: Delhi, Mumbai, London, Dubai"), an **email** arrives, and CloudWatch shows metric `RealPaper / SuspiciousScans`.
4. Click **View scans** â†’ see the timeline â†’ **Revoke** from the alert â†’ verify page shows REVOKED.
5. Real-scan check: scan a real QR from your phone â†’ a log row with your actual city appears (View scans).

**Cut list for Module A, in this order:** SNS email â†’ `BURST` rule â†’ `IMPOSSIBLE_TRAVEL` rule â†’ navbar badge â†’ scan-history panel. **Never cut:** logging with location + the `MULTI_CITY` rule + the Radar page + the simulate button (you need something to demo).

### 10.3 Module B â€” Attend-to-Earn (stretch; â‰ˆ 3â€“4 h; start only if Gate 2 is passed with time to spare)
| Step | What | âœ… Test |
|---|---|---|
| B1 | ðŸ§‘ Create `Events` (GSI `issuer-index`) and `Attendees` tables | tables active |
| B2 | ðŸ¤– Backend: `shared/checkinToken.js` (HMAC window token, accepts current + previous window) + tests; events handlers in `issuer-api`; public `POST /checkin` and `GET /checkin/{eventId}` (put these on the `issuer-api` function but **without** the authorizer, with strict validation and 10 req/s throttling); `attendanceVerified` in the verify response when `source == "CHECKIN"` | tests: wrong/expired token rejected, closed event rejected, duplicate email rejected |
| B3 | ðŸ¤– Frontend: Events list, EventLive (rotating QR, attendee counter polling every 10 s), public Check-in page, third tab in New batch ("From event check-in") that loads attendees as rows (sets `eventId`, `source:"CHECKIN"`) | check in from a phone, issue, verify shows "Attendance verified âœ”" |
| B4 | ðŸ§‘ IAM: `issuer-api` gets Get/Put/Query/Update on `Events` and `Attendees`; add routes | |
| B5 (optional) | SES: email each attendee their verify link (sandbox: only verified addresses, so demo with your own) | one email received |

Cut list for B: SES â†’ live counter â†’ rotation (keep a static token). If B is cut mid-way, delete its UI links before submitting. A half-working feature costs marks.

---

## 11. Team split and timeline

| Person | Owns |
|---|---|
| **A: Cloud/backend** | Core Phases 0â€“6, then Module A Lambda + rules |
| **B: Frontend** | Core Phases 7â€“11 (against the API contract), then Radar UI |
| **C: Cloud ops** (if 3+ people) | Module A AWS setup (A4) in parallel as soon as the log schema is fixed; CloudFront; SNS/EventBridge |
| **D: Docs & demo** | README, diagram, videos, judge Q&A, demo data, QA matrix |

2 people: you do backend + AWS, teammate does frontend + docs. Module A only if Gate 1 passes on time.

**Timeline** (assuming build from ~12:00; submission target 8 PM, hard deadline 10 PM)

| Time | Target |
|---|---|
| 12:00â€“1:00 | AWS foundations (incl. Streams on `VerificationLogs`) + Phase 0 |
| 1:00â€“4:30 | Backend code, deploy, curl tests â†’ **Gate 1** |
| 4:30â€“6:30 | Frontend core + deploy + phone test â†’ **Gate 2** |
| 4:30â€“6:30 (parallel) | Module A (A1â€“A4 backend/AWS) |
| 6:30â€“7:00 | Radar UI + end-to-end test |
| 7:00 | **Gate 3: feature freeze** |
| 7:00â€“9:00 | Videos, README, submission (recommended submit by 8 PM, safe by 9) |

**Core cut list:** ZIP download â†’ stat cards â†’ "Add one person" tab â†’ camera QR scanner â†’ Home file-upload tab. **Never cut:** issue â†’ sign â†’ verify â†’ revoke, the Result page, the live deployment.

---

## 12. Submission pack

### GitHub README
Problem Â· Solution Â· Screenshots Â· Mermaid diagram (3.2) Â· AWS services table (3.1; list only modules that are actually working) Â· How trust works (3.3) Â· Fraud Radar explanation (3.6) Â· Setup & deploy Â· Privacy design Â· Limitations Â· Team.

### Project description outline
- **Problem:** fake, slow-to-verify certificates.
- **Solution:** KMS-signed certificates, QR + public verification, instant revocation, tamper detection, **Fraud Radar** alerts.
- **Users:** clubs and colleges (issuers), recruiters (verifiers), students (holders).
- **Innovation:** two independent proofs (signature on the record + fingerprint of the exact PDF) with a key that cannot be stolen, plus live monitoring of how certificates are checked.

### Project demo video (â‰¤ 10 min)
1. Problem (30 s, show an easily edited fake).
2. Issuer logs in, uploads CSV, generates certificates.
3. Phone scans a QR â†’ green VALID (mention the privacy-masked name).
4. Edited PDF â†’ DOCUMENT ALTERED.
5. **Radar:** click Simulate â†’ alert appears + email on phone â†’ View scans â†’ Revoke.
6. Re-scan â†’ REVOKED. Fake ID â†’ NOT FOUND.
7. *(If Module B is built)* check-in QR â†’ certificates only for attendees.

### AWS demo video (â‰¤ 10 min)
1. Diagram: one sentence per service.
2. KMS key (not exportable), Cognito (admin-created users), S3 (private), DynamoDB tables.
3. Show `sign` and `verify` code, then the `fraud-radar` rules code.
4. Trigger an issue request â†’ **CloudWatch logs** â†’ **DynamoDB item** â†’ **S3 object** â†’ **CloudTrail `Sign`**.
5. Trigger a scan â†’ show **CloudFront-Viewer-City in the log**, **DynamoDB Stream trigger**, **EventBridge rule matched**, **SNS email**, **CloudWatch metric**.
6. Tamper demo in DynamoDB â†’ RECORD TAMPERED.

### Final checklist
- [ ] Public GitHub repo, README complete, no secrets committed
- [ ] Deployed URL opens on another device and on mobile data
- [ ] QR codes on PDFs point to the **live** URL
- [ ] Demo issuer account works; one VALID and one REVOKED certificate prepared
- [ ] SNS email subscription **confirmed**
- [ ] Project description + both videos submitted (each â‰¤ 10 min)
- [ ] App stays live until the night of 16 Dec (do not delete resources)
- [ ] Budget alert active
- [ ] Anything not finished is **removed from the UI and the README**

---

## 13. Judge Q&A cheat sheet

| Question | Short answer |
|---|---|
| What problem? | Fake, slow-to-verify certificates. |
| Why not just a QR code? | A QR can be copied onto a fake. We sign the data and fingerprint the PDF. |
| Why KMS? | The private key never leaves AWS; every use is logged in CloudTrail. |
| Why DynamoDB? | Key lookups by certificate ID, serverless, on-demand, and Streams gives us event-driven fraud detection. |
| Why two Lambdas for the main path? | Least privilege: the public one cannot sign. |
| How does Fraud Radar work? | Each verification is logged with city/country (from CloudFront headers). A DynamoDB Stream triggers a Lambda that applies three rules; if one fires it saves an alert, publishes an EventBridge event, and SNS emails the issuer. |
| Why CloudFront in front of the API? | It adds the viewer's approximate location for free; we need no geo-IP vendor. |
| Why EventBridge instead of calling SNS directly? | It decouples detection from delivery; new targets (Slack, SES, a ticket) can be added with a rule and no code change. |
| What about false alarms? | Alerts say "review", not "fraud"; the issuer decides; one alert per certificate per 6 hours. |
| Privacy of verifiers? | City/country only, no IP, no device data, 30-day auto-delete, disclosed on the page. |
| Why did you not build Letters/Wallet? | Scoped to a finished, secure product in one day. Architecture already supports them (Section 14). |
| Limitations? | One platform key (not per issuer); manual issuer approval; city-level location is approximate; shared alert topic; no external PDFs; SES sandbox. |
| How does it scale? | Every service is serverless and auto-scaling. |

---

## 14. Future scope (documented, not built)

**Letters & Approvals** (idea 2): a student requests a letter (bonafide, NOC, recommendation) â†’ **Step Functions** waits for a faculty member's approval using a task token (Cognito group `faculty`) â†’ on approval the existing `issuer-api` signing path generates a signed letter with QR â†’ **SES** emails the student. *Fit with our design:* the signing/verification core is reused as is; only a request table, a state machine and an approval page are added.

**Credential Wallet** (idea 6): students get Cognito accounts (group `holders`), see all certificates linked to their verified email, and create **time-limited share links** that reveal chosen fields only (a share record with `expiresAt`, `fields[]` and an unguessable token; the verify Lambda returns only those fields). *Fit:* needs a certificate-to-holder link (email match), a share-links table and a student UI. About 8+ hours, which is why it is not in today's scope.
