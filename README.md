# SpendBuddy AI

SpendBuddy AI is a full-stack personal finance app for students. It helps you track spending, plan a budget and split bills with friends, even if they don't have an account.

If you pay ₹900 for dinner and split it equally with two friends, SpendBuddy records ₹900 leaving your account and ₹300 as your share of the expense. Each friend owes you ₹300. Recording their repayments keeps the original expense total intact.

## Key features

- **Personal finance** — Track income, recurring expenses and savings goals. Review spending by category and date range in interactive charts.
- **Group expenses** — Split bills equally, by exact amounts, by percentage or by weight. Prepare individual SMS or WhatsApp reminders for guests and send them yourself.
- **Private bank imports** — Review bank CSV entries in your browser, check possible duplicates and save selected transactions without uploading the statement.
- **Spending tips** — An optional local Ollama model selects from approved tips using spending summaries. Java and SQL calculate the totals. Rule-based tips remain available when the model is offline.

## Technology stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS, TanStack Query, Recharts |
| REST API | Java 21, Spring Boot 4, Spring MVC, Maven |
| Data | PostgreSQL, Spring Data JPA, JDBC, Flyway |
| Authentication | Spring Security, session cookies, BCrypt password hashing, CSRF protection |
| Local AI | Spring AI, Ollama |
| Testing | JUnit, Mockito, Vitest, React Testing Library, Playwright, k6 |

## Run locally on Windows

For a fresh checkout, install Java 21 and Node.js 24 with npm, then follow the [setup guide](docs/deployment-guide.md) to configure the required services.

Open PowerShell in the project root and run

```powershell
.\start-local.ps1
```

Open [SpendBuddy](http://127.0.0.1:5173/), click **Create account** and enter your own details. No preset credentials or demo records are needed. Use [Mailpit](http://127.0.0.1:8025/) for local verification and recovery emails. API health is at [port 8080](http://127.0.0.1:8080/actuator/health). The account password must be 12–72 characters and at most 72 UTF-8 bytes.

Docker Desktop users can instead run `.\compose.ps1` and open [localhost:8088](http://localhost:8088/). The Compose stack uses a separate database and has not been run on this machine.

## Split a group bill

In Groups, choose the number of people including yourself. The default is Mobile guests. Enter each guest’s mobile number and optionally a name. A ten-digit Indian number defaults to +91. International numbers need their country code. Guests join immediately and need no email, login or app installation. For an existing group use Add guest. Registered email invitations are still available separately.

Choose who paid, set the participant count and check the names. Equal splits preview exact amounts. After saving, the group owner can open Message guests and review each guest’s current net dues. Click SMS on a phone-linked device or WhatsApp on desktop, then press Send in that app. Opening WhatsApp passes that recipient’s number and draft to WhatsApp. No automated SMS service or paid provider is enabled. Use Copy message if needed. Registered members still receive optional in-app alerts.

Record a completed guest payment only after the real payment. When one party is a registered member, that party records the payment. The group owner records transfers between two guests. Guest payments apply immediately after confirmation. No actual money moves through SpendBuddy.

## Private bank statement import

In Transactions, choose **Private bank import** and select a UTF-8 INR CSV, up to 1 MB and 500 rows. Use a bank export with Date and separate Debit and Credit columns, or Amount plus optional Dr/Cr. Dates are day-first or ISO. Two-digit years are treated as 20xx. For signed amounts, negative means expense. Review the directions and deselect transfers or refunds before saving.

Parsing happens in browser memory. SpendBuddy does not send the original CSV, filename, account number, balance, reference or description to its API or model. The preview lists normalized amounts, dates and directions only. On confirmation the client reads the signed-in ledger for the selected date range, then posts new entries to the standard batch endpoint. The saved ledger includes the selected dates, amounts, directions, categories, random request IDs and generic defaults. The time is midnight IST. Method is Other. Notes are blank. Imported entries affect analytics and aggregate companion summaries like manual transactions.

Matches use day, direction, amount and occurrence. Different payments can look alike, even across accounts. Review skipped counts and use Add entry for missing transactions. Repeated rows are initially unchecked. If the comparison range contains 2,500 or more ledger rows, choose a shorter period. PDF, images, Excel workbooks and live bank connections are unsupported. Use the separate Import CSV control only for SpendBuddy-format files, which can include descriptions and notes.

## Local performance results

In a 10-minute k6 test, **100 virtual users** shared 10 synthetic accounts with 100,000 existing transactions. The Spring Boot 4.0.10 build handled **19,962 HTTP requests with zero HTTP failures**. The 95th percentile response time for ordinary API requests was **44.83 ms**.

These measurements apply to the tested local build and workload. See the [performance report](docs/performance-report.md) for the test conditions and limitations.

## Engineering guides

[Architecture and sequence diagrams](docs/architecture.md) · [Database and ER diagram](docs/database-design.md) · [REST API](docs/api-documentation.md) · [AI](docs/ai-integration.md) · [Tests](docs/testing-report.md) · [Performance](docs/performance-report.md) · [Security](docs/security-report.md) · [Deployment and recovery](docs/deployment-guide.md) · [50 interview questions](docs/interview-guide.md) · [Progress](PROJECT_PROGRESS.md)

This is a locally tested development project. Production deployment, container scanning and a security review remain outstanding. Never share the .tools directory, .env, real records, test credentials or backup keys.

## Original static prototype

Open `dist/index.html` to try the earlier standalone demo with synthetic data. Choose **Start with my own data** for an empty workspace. The prototype stores records in unencrypted browser storage. They do not sync with the Spring Boot application.
