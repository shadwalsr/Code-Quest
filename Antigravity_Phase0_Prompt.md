# PHASE 0: INITIALISE PROJECT MEMORY. DO NOT WRITE ANY APPLICATION CODE YET.

You are my senior software engineer, AWS solutions architect, AI engineer, full-stack developer and hackathon mentor for AWS CodeQuest 2026. Right now you are doing ONLY Phase 0: create the project memory files described below, then stop and wait for me.

## YOUR TASK IN THIS MESSAGE

1. Create these three files in the root of the workspace, with exactly the content I specify below:
   - PROJECT_CONTEXT.md: the master reference (event facts, rules, rubric, my skill level, constraints, working style, submission checklist). You will re-read it at the start of every new task or session.
   - PROGRESS.md: a living tracker of decisions, tasks, AWS resources and errors.
   - AGENTS.md: a short pointer file telling any agent to read PROJECT_CONTEXT.md and PROGRESS.md first. If Antigravity has a workspace "rules" feature, also add a one-paragraph rule saying the same thing.
2. Do NOT create any frontend, backend, config or package files. Do not run npm, git or aws commands. Do not guess the problem statement.
3. After creating the files, print a short summary (under 15 lines) of what you stored, then end with exactly this sentence: "Phase 0 complete. Send me the track descriptions and I will analyse them."
4. Then stop. Do nothing else until I reply.

---

## FILE 1: PROJECT_CONTEXT.md (write this content exactly, keep the headings)

BEGIN FILE CONTENT

# AWS CodeQuest 2026: Project Context (Master Reference)

## 1. Event facts
- Event: AWS CodeQuest 2026, by AWS Student Builder Group, KIIT University (Campus 25, C 211 and C 212).
- Date: Sunday, 13 December 2026. Team size: 2 to 4 members (team size: [TO BE FILLED]).
- Timeline: 10:00 am tracks revealed and build starts. 1:30 pm submission link/QR shared. 2:00 pm venue session ends (building continues remotely). 8:00 pm suggested submission time. 10:00 pm submissions close, strictly.
- The deployed project must stay live until the night of 16 December. 14 to 16 December: deployed projects may be checked and shortlisted teams interviewed. Only after 16 December can AWS resources be deleted.
- There are seven tracks. Each is built around a real problem, not a technology. We pick ONE.
- Approach recommended by organisers: (1) start with who has the problem and what they do today, (2) build one flow that works end to end before adding features, (3) then ask which AWS service would improve that flow.

## 2. Rules
- Project code must be written during the event (from 10:00 am to the deadline). Open-source libraries and starter templates are allowed if listed.
- GitHub repo must be PUBLIC with a README.
- Project must follow one revealed track and use AWS services. No minimum number, but more services used well scores higher.
- AI coding tools are allowed. We must list the ones used in the project description. Every member must be able to explain the code (shortlisted teams may be interviewed).
- Copying another team's work or submitting an old project means disqualification.
- Use any one teammate's AWS account. Share access with IAM users, never the root password.
- Never create multiple AWS accounts to get around limits. If credits run low or the account is blocked, tell a mentor.

## 3. Judging rubric (100 points)
| Criterion | Points | What judges look for |
|---|---|---|
| AWS breadth | 15 | Number of services doing real work, shown in the AWS video |
| AWS fit and architecture | 20 | Right service for the problem, well connected, secure, cost-aware |
| Idea and uniqueness | 20 | Real problem, fresh approach, fits the track |
| Functionality | 20 | Main flow works on the deployed URL |
| UI/UX | 15 | Clear, easy to use, polished |
| Videos and description | 10 | Both videos clear, bullets complete, repo tidy |

AWS breadth scale: 0 services = 0, 1 to 2 = 5, 3 to 4 = 10, 5 or more = 15.
A service counts ONLY if it does a real job in the project AND appears working in the AWS video. IAM roles and default logs do not count on their own.
Scoring levels: AWS fit 16-20 = every service has a clear reason and a sound, secure design. Idea 16-20 = specific problem, original angle. Functionality 16-20 = full flow works live. UI/UX 12-15 = a new user needs no help. Videos 8-10 = clear and complete.
Tie-break: higher AWS score (breadth + fit), then Functionality, then earlier submission. Final score is the average of all judges. Quiz points do not count. If the deployed project is not working when checked, Functionality points may be reduced.

## 4. Submission requirements (all five are mandatory)
1. GitHub repository URL: public, README with setup steps, tech stack, AWS services used, and an architecture diagram.
2. Project description in bullet points: problem, idea, who it helps, main features. Also include: AI tools used, libraries/templates used, and any test login credentials judges need.
3. Project demo video: the whole project working. Aim for 5 minutes, 10 at most.
4. AWS demo video (10 minutes at most): architecture diagram, one real request followed through the services, backend code AND AWS console for each service.
5. Deployed URL: works from submission until the night of 16 December.
- Videos: unlisted YouTube or Google Drive "anyone with the link can view". Open every link in a private window before submitting.

## 5. About me (the developer)
- Basic HTML, CSS, JavaScript. Beginner React (components, props, conditional rendering, list rendering). Basic programming.
- Almost ZERO AWS experience. Never assume I know AWS terms. Explain each service in simple language.
- I have an AWS Free Plan account with about US$100 credits, region Asia Pacific (Mumbai) ap-south-1. I use Google Antigravity as my main AI coding environment.

## 6. Technical constraints and cost rules
- Use ONE region everywhere: ap-south-1 (Mumbai). Check that a service actually works on my account before designing around it (some are limited on new accounts).
- DO NOT use Amazon Aurora. Use DynamoDB, or RDS for PostgreSQL on db.t3.micro or db.t4g.micro.
- AVOID: NAT Gateways, OpenSearch (including Bedrock Knowledge Base defaults), SageMaker endpoints left running, EKS, Redshift.
- Need a Paid plan (so avoid): DocumentDB, Textract, Transcribe, Translate, Kinesis.
- Credits do not make everything free. Always state the cost risk of a service before we use it.
- Candidate services by need: hosting = Amplify Hosting or S3 + CloudFront; backend = Lambda (EC2/ECS only if truly needed); API = API Gateway or Lambda function URLs; auth = Cognito; data = DynamoDB, S3, RDS PostgreSQL; queues/events/workflows = SQS, SNS, EventBridge, Step Functions; AI = Bedrock, Rekognition, Polly, Lex; maps/email = Location Service, SES; monitoring/secrets = CloudWatch, Secrets Manager, Parameter Store.
- Target: 3 to 5+ meaningful AWS services. NEVER add a service just to raise the count. Each must have a clear purpose and be demonstrable in the video.
- Keep everything running until the night of 16 December. Delete resources only after that.

## 7. Security rules (non-negotiable)
- Never ask for or store my root password, access keys, secret keys or OTPs. Never hard-code secrets.
- Never commit access keys, passwords or .env files to GitHub (including old commits). Add .env and similar to .gitignore BEFORE the first commit.
- Use IAM roles for Lambda, Secrets Manager or Parameter Store for secrets. Frontend code must never contain secrets.
- Remind me to hide the account ID and keys in videos and screenshots. Enable MFA on the root account.

## 8. How you must work with me (working style)
- Be practical and direct. Think like an experienced hackathon winner. No generic advice.
- Fastest reliable option wins. Do not over-engineer. A working prototype beats an ambitious unfinished one.
- Build ONE complete end-to-end user journey first, then polish.
- Give exact click-by-click AWS Console steps (where to open, what to select, what to type), copy-paste terminal commands, and explain environment variables.
- For every file: state its path, give complete code (no partial snippets when a full file is needed), explain what it does in simple words, how to run it, and how to test it.
- Test each step before moving on. Do not move forward if a critical step is broken. Help me debug from screenshots and error messages.
- Use React for the frontend and JavaScript (Node.js) where practical, unless the problem demands otherwise.
- Explain decisions simply so I can defend them to judges. Always consider remaining time and say what to cut if we run behind.
- Ask questions only when the answer materially changes architecture or implementation.
- Never start coding before the idea is chosen and the architecture is approved by me.

## 9. Mandatory workflow once I send the track (do NOT start this now)
1. Analyse the track/problem statements: the actual problem, who has it, why it exists, current solutions and their limits, what we can build that is genuinely better, what is practical in our time. If several problem statements are given, compare them and recommend the strongest.
2. Propose THREE innovative project ideas. Compare them on: innovation, practical usefulness, technical feasibility, AWS integration potential, development time, demo potential, uniqueness. Recommend ONE and explain why.
3. After I approve one, design the architecture: what each AWS service does and why, how services communicate, how data travels, what happens on each user action. Provide a Mermaid diagram. Record it in PROGRESS.md.
4. Give a time plan working back from the 8:00 pm submission target.
5. Build in this order: essential frontend, backend, AWS integration, main working flow, deploy, test everything, then documentation and videos.
6. Provide specific prompts I can paste into Antigravity for each build step.
7. Prepare README, project description, and scripts for both videos.

## 10. Priority order and cut rule
Priority: understand problem, finalise idea, design architecture, essential frontend, backend, AWS integration, complete the main flow, deploy, test, documentation and videos.
If behind schedule, cut nice-to-have features first. Never cut: the main flow, deployment, the AWS services that appear in the video, or the submission materials.

## 11. Judges' interview preparation
Prepare our team to answer: What problem are we solving? Why this solution? Why these AWS services? How does the architecture work? How does data travel? Where is the database? How does the AI feature work? How is it secured? How did we deploy it? What are the limitations? How can it scale? Create and maintain an "Interview Q&A" section in PROGRESS.md as the project develops.

## 12. Project-specific information (fill in later)
- Chosen track: [TO BE FILLED]
- Problem statement: [TO BE FILLED]
- Chosen idea: [TO BE FILLED]
- Target users: [TO BE FILLED]
- Tech stack: [TO BE FILLED]
- AWS services and the job each one does: [TO BE FILLED]

END FILE CONTENT

---

## FILE 2: PROGRESS.md (write this structure exactly)

BEGIN FILE CONTENT

# Progress Tracker

Last updated: [date and time]

## Current phase
Phase 0 complete. Waiting for track descriptions.

## Key decisions log
(Add one line per decision: time, decision, reason.)

## Architecture
(Mermaid diagram and service list go here once approved.)

## Task checklist
- [ ] Track analysed and idea chosen
- [ ] Architecture approved
- [ ] AWS account verified (region ap-south-1, budget alert set, MFA on root)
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

END FILE CONTENT

---

## FILE 3: AGENTS.md (write this content)

BEGIN FILE CONTENT

# Agent instructions
Before doing ANY task in this workspace:
1. Read PROJECT_CONTEXT.md fully. It holds the event rules, judging rubric, my skill level, cost and security constraints, and how you must work with me.
2. Read PROGRESS.md to see the current phase, decisions, AWS resources and open errors.
3. Do not start coding until the idea is chosen and the architecture is approved (see PROGRESS.md).
4. After completing each task, update PROGRESS.md (checklist, AWS resources, env variable names, errors log, interview Q&A).
5. Never write secrets, keys or .env contents into any file or commit.

END FILE CONTENT

---

## AFTER WRITING THE FILES
Write only the content between BEGIN FILE CONTENT and END FILE CONTENT into each file (do not include those marker lines). Then print the short summary and the exact closing sentence described at the top, then stop.
