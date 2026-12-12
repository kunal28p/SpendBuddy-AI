# SpendBuddy AI • 12 December 2026
## Recovery and master requirements audit
No .git directory. History and uncommitted changes cannot be established. Preserved dist, README, local cluster and all existing source.
- Stack and architecture (1, 10, 11) partial. Maven Java 21 target on Java 25, Spring Boot, JPA accounts, JDBC ledger, Flyway V1 and npm lock exist. No verified migration yet.
- Accounts, transactions, analytics, groups, budgets, notifications (2–6, 8) have API code. UI, verification, allowance and reporting work remains.
- AI (7) current task. Configuration exists. Interrupted Companion.java write did not persist.
- UX (9) pending. frontend/src empty.
- Security and performance (12–13) partial session, CSRF, throttling, ownership and SQL indexes. Pending tests, scans, benchmarks and hardening.
- Testing, infrastructure and docs (14–18) pending. Previous package log successful, zero tests. PostgreSQL log ends during recovery.
Changed PROJECT_PROGRESS.md. Next resume the existing cluster, add Companion and run Flyway through Spring.
## Backend recovery and companion
Completed local-db.ps1 and application.properties port fix, App.java bean name repair and Companion.java guarded recommendation selection, statistics, fallback and scheduled summaries. Maven package passed, existing PostgreSQL 19 recovered, Flyway V1 applied, Spring started, GET csrf returned 200. No model service verified. Current work is React integration. Next implement account shell and transaction workflows, then group and analytics UI, tests, infrastructure and docs.

## Core tests and client foundations
Six JUnit tests passed in SplitTest and CompanionTest including invalid model output and cache isolation. Fixed local health settings for optional mail and Redis in application-local.properties. Stopped our locked Java process before repackaging successfully. Added frontend index, tsconfig, Vite config and src/core.tsx. Current task React forms and routes. Next verify restarted health and build UI. Pending integrated browser, container, model, load and security checks.

## Account and navigation
Spring health UP after restart. Added src/main.tsx, style.css and pages/Account.tsx. React auth, reset, verification, profile, privacy, navigation, inbox and companion screen coded. Build deferred until route modules exist. Next add ledger and planning forms then analytics and groups. Mail and model still unavailable.

## Personal ledger and planning screens
Added pages/Transactions.tsx and Plans.tsx for entry editing, CSV, filters, budgeting, allowances, goals and recurrence. No new verified tests yet. Next implement group and analytics views and run tsc/Vite. Pending service and browser checks.

## Group and reporting UI
Added pages/Groups.tsx and Dashboard.tsx with membership flows, four split modes, settlement confirmation, charts, history and range filters. npm run build passed tsc and Vite. Current task end-to-end testing. Next launch Vite and exercise two isolated browser sessions. Pending live AI, SMTP, scans, deployment and load work.

## Integrated workflow and first security review
Added frontend/playwright.config.ts and e2e/student.spec.ts. Fixed stale compiled group code via isolated Maven build directory in pom.xml and SQL aliases in Companion.java. Edge passed two-account end-to-end testing (26.5 s) including edit, privacy, 75% alert, invites, equal and exact splits, partial and full settlement, fallback and re-login. npm audit clean. Trivy flagged Spring 6.2.19 and transitive libraries. tests/load/database.cjs and scenario.js use a separate database and API port. Current task patch dependencies. Next rebuild and repeat checks, then finalize infrastructure, docs, live AI and performance results.

## Dependency upgrade and regression fixes
Updated backend pom.xml to Boot 4.0.10, Spring AI 2.0.3, springdoc 3.0.3, Jackson 3 and Boot 4 starters. Re-scanned pom and lockfile with Trivy, zero high/critical matches. Separate packaged JAR scan declined. Added frontend/src/core.test.tsx and vitest.config.ts, four tests passed. Added tests/security/local.mjs and PostgresTest.java. Local model downloaded. Boot 4 testing revealed date conversion and nested session deletion lock. Corrected Finance, Groups, Accounts and application.properties. Formatted backend Java. Maven package passed six tests, Docker test skipped. Next verify fixed application, mail, model and re-run Edge. Pending load report, Compose, backup, docs.

## Integration and deployment configuration
Edge passed again on Boot 4 in 27.6 s. Local security script passed account isolation, duplicate checks, concurrent payments, Mailpit verification/reset and deletion. Cold inference returned offline fallback in 8034 ms. Added backend and frontend Dockerfiles, dockerignore files, nginx.conf, database/init.sh, reverse-proxy/Caddyfile, docker-compose.yml, compose.ps1 and .env.example. Docker CLI unavailable, configuration unexecuted. Current work live inference and backup verification. Next test CPU mode, encrypted restore, complete CI and documentation.

## Recovery drill
Added database/backup-scripts/archive.cjs, backup.sh and restore.sh. Executed encrypted AES-GCM local PostgreSQL backup and restore into fresh spendbuddy_restore_1212262114, verified all 15 tables and zero unbalanced groups. Compose age/pg_dump path still untested. Next configure CPU inference for this laptop after GPU stalled, rerun tests and collect k6.

## Live model and baseline load
CPU mode in application.properties returned a validated Spring AI and Ollama tip in 1269 ms. Security checks passed again. Initial build k6 100 VUs / 10 min, 19,981 HTTP requests, zero failures, ordinary p95 20.92 ms. SQL verified zero inconsistent groups, invalid splits and duplicate transaction keys. Started new run on upgraded JAR with fresh load database. Current work local startup, CI, remaining tests and docs. Next check build outputs and browser workflows.

## Test coverage, budgeting and automation
Added Windows start-local.ps1 with verified already-running check, monitoring script and GitHub workflows. Expanded LedgerIntegrationTest, enabled JaCoCo, updated Accounts, Groups, App, Finance, Companion, frontend pages and core. Optional budget rollover now carries unused base once. Added category increases, subscription review and question-specific explanations. Maven verify passed 13 tests with one Docker skip, JaCoCo 514/582 lines. npm build passed after typing the CSV parser. Next verify final browser and security scripts, generate OpenAPI and reports, check k6 and package sources.

## API and architecture documentation
Latest Edge workflow passed in 19.5 s. Security and email checks passed again, Ollama 1651 ms. Added docs/architecture.md, database-design.md, api-documentation.md and generated openapi.json. Current task final checks and supporting guides. Next scan sources for secrets and validate startup, package and reports.

## Performance, regression and release notes
Second 100-user k6 run completed after ten minutes with 19,962 requests, 0 HTTP failures, 44.83 ms ordinary p95 and no measured SQL invariant failures. See docs/performance-report.md for snapshot differences and shared sessions. Added tests/e2e/restart.mjs, verified session and entry survived restart. Extended frontend/e2e/student.spec.ts to import/export CSV, edit goals, check charts, dark mode and alerts. Latest Edge pass 21.8 seconds. Updated README, test, security, model, deployment, performance and interview guides, saved raw k6 and coverage reports. Gitleaks source directories clean. Trivy embedded Dockerfile rules flagged frontend user declaration, fixed frontend/Dockerfile and reran clean. Current task final source packaging. Pending Docker, image and JAR checks, hosted CI, public TLS deployment. Next verify archive, final launch and unit version compatibility.

## Source handoff
Maven reran SplitTest and CompanionTest with JUnit Jupiter 5.13.4, six passed. Boot 4 default integration version is Jupiter 6.0.3. Updated docs/testing-report.md. Local development stack is operational, Windows launcher verified, source archive includes the preserved prototype and excludes databases, keys, caches and compiled artifacts. No repository history was available. Release work remains blocked on Docker tooling, packaged artifact scan approval, configured CI and an authorized production host. Next run Docker Compose in a Linux container environment, repeat security and workflow checks, test production recovery and rebenchmark the exact release before deployment. Remaining design limits include constrained AI responses, unpaginated group details, per-process AI cache, India time and thin service/repository separation.

## Private bank CSV import
Implemented and locally verified the Transactions import panel, local parser, sanitized preview, row selection, category overrides, duplicate checks and batch save. Files updated include frontend/src/statement.ts, frontend/src/pages/Statement.tsx, Transactions.tsx, frontend/src/statement.test.tsx, frontend/e2e/bank.spec.ts, README and the CI test schedule. Production frontend build passed, 8 Vitest tests and both Edge scenarios passed. Synthetic request inspection verified no POST on selection, an explicit minimal payload on save, repeated imports skipped and saved entries persisted across reload. CI itself has not been run. No bank API access or database migration. Current scope is INR CSV only. Equal amounts on one date may require manual review. Next extension would be a separately tested parser for additional bank export formats.

## Group headcounts and personal split notifications
Updated Groups.java, Finance.java, LedgerIntegrationTest, React Groups and Account pages, core query refresh, student.spec.ts, README and API guides. Group creation supports 1–100 people with invitations to registered emails. Joined and pending counts are separate. Expense selection and equal share previews reflect checked names. Each active member with notifications enabled gets an individual in-app message in the expense transaction. Payment instructions use net balances at posting and link to live settlements. No email, SMS, external payment or retroactive alerts. Corrected deleted-account test fixtures and made the browser locator target the Accept button explicitly. Maven verify passed 14 tests with 1 Docker skip, 8 frontend tests passed, production web build passed, and both Edge workflows passed in 21.9 seconds. Updated API is live locally. Remaining release checks are unchanged. Next verify in Docker when available.

## Mobile guests
Added V2 migration, guest creation and contact editing, owner-only numbers, immediate membership, individual SMS and WhatsApp drafts and completed guest payments. Updated Groups.java, Accounts.java, LedgerIntegrationTest, Groups.tsx, GuestMessages.tsx, guest and student browser tests, README, backup utility and guides. Verified 15 Java tests with one Docker skip, eight frontend tests, production build, guest browser flow and a 15-table V2 backup round trip. No live messages sent. Draft delivery requires a messaging app and manual Send. Next finish registered-account regression and package source.

## Guest feature handoff
Restarted Vite after the prior long-running dev process stopped. Reran all three browser workflows successfully in 37.4 seconds, including mobile guests, registered invitations, settlement and CSV import. Verified SMS and WhatsApp draft targets and contents without contacting any real numbers. Created SpendBuddy-mobile-guests.zip. Live delivery remains a manual action in the messaging app. No SMS gateway is configured.
