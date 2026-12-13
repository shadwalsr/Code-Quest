# Progress Tracker

Last updated: 2026-12-13 12:35 IST

## Current phase
Build Phase 0 complete — rules, docs, `.gitignore`, and `backend/` scaffold ready. Next: Build Phase 1 (core canonical, signer, validation + tests).

## Key decisions log
(Add one line per decision: time, decision, reason.)
- 2026-12-13 10:40 IST | Note: AWS CLI profile `code-quest` is currently configured for Region `ap-southeast-2` (new AWS experience project `901808341890`), whereas `PROJECT_CONTEXT.md` template specifies `ap-south-1`. Confirm final project Region before provisioning AWS resources.
- 2026-12-13 10:47 IST | Confirmed project Region is `ap-southeast-2` (Sydney), GitHub repo (`shadwalsr/Code-Quest`) is Public, and `help_level` is set to `HIGH`. Updated `PROJECT_CONTEXT.md`, `AGENTS.md`, `GEMINI.md`, and `CLAUDE.md`.
- 2026-12-13 12:34 IST | Approved Track 4: Real Paper (Core SealPaper first; Module A Fraud Radar recommended after Gate 1; Module B Attend-to-Earn stretch after Gate 2). Team size = 4. AWS provisioning = Option B (hybrid CLI/MCP + Console walkthroughs). Region = `ap-southeast-2`.
- 2026-12-13 12:35 IST | Completed Build Phase 0 scaffold: `.agent/rules/realpaper.md`, `docs/architecture.md`, `docs/ANTIGRAVITY_BUILD_GUIDE.md`, `.gitignore`, `backend/package.json` + `npm install`. Verified AWS Free Plan (`FREE`, `ACTIVE`, `$200.0 USD` credits remaining until 2027-06-12).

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
- [ ] Project folder structure created, .gitignore set up BEFORE first commit
- [ ] Frontend essentials built
- [ ] Backend and API built
- [ ] Database set up
- [ ] AWS services integrated and individually tested
- [ ] Main end-to-end flow works locally
- [ ] Deployed to AWS and working on another device (phone, mobile data)
- [ ] README with architecture diagram written
- [ ] Project description written (with AI tools, libraries, test login)
- [ ] Project demo video recorded (10 min max)
- [ ] AWS demo video recorded (10 min max)
- [ ] All links tested in a private window
- [ ] Submitted (target 8:00 pm, deadline 10:00 pm)
- [ ] Services left running until night of 16 December

## AWS resources created
| Service | Resource name | Region | Purpose | Console URL or ID | Created at |
|---|---|---|---|---|---|

## Environment variables (names only, NEVER values)
| Name | Where used | Where the value is stored |
|---|---|---|

## Errors and fixes log
| Time | Error | Cause | Fix |
|---|---|---|---|

## Interview Q&A (update as we build)
(One short answer per question from section 11 of PROJECT_CONTEXT.md.)
