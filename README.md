# SpendBuddy AI

A student finance app with a React and TypeScript interface, Spring Boot, PostgreSQL and an optional local Ollama companion. The application tracks personal cash flow separately from each student's share of group spending.

## Run on this Windows workspace

Open PowerShell in the project root and run

```powershell
.\start-local.ps1
```

Open [SpendBuddy](http://127.0.0.1:5173/), click **Create account** and enter your own details. No preset credentials or demo records are needed. Use [Mailpit](http://127.0.0.1:8025/) for local verification and recovery emails. API health is at [port 8080](http://127.0.0.1:8080/actuator/health). The account password must be 12–72 characters and at most 72 UTF-8 bytes.

For a fresh checkout install Java 21 and Node 24 with npm. Read the [Windows and deployment guide](docs/deployment-guide.md) for external services and troubleshooting. Docker Desktop users can instead run `.\compose.ps1` and open [localhost:8088](http://localhost:8088/). The Compose stack uses a separate database and has not been run on this machine.

## What to explore

- Record personal income or an expense in rupees, assign a priority and optionally repeat it each month.
- Open Budgets & goals to set period or category limits, save towards a goal and record an allowance.
- Invite another registered account under Groups. Split by equal portions, exact amounts, percentages or weights. Confirm transfers only after payment outside the app.
- Review Analytics by date range. SpendBuddy AI shows calculated values and selects an approved recommendation. Offline mode remains available.

## Split a group bill

In Groups, choose the number of people including yourself. The default is Mobile guests. Enter each guest’s mobile number and optionally a name. A ten-digit Indian number defaults to +91. International numbers need their country code. Guests join immediately and need no email, login or app installation. For an existing group use Add guest. Registered email invitations are still available separately.

Choose who paid, set the participant count and check the names. Equal splits preview exact amounts. After saving, the group owner can open Message guests and review each guest’s current net dues. Click SMS on a phone-linked device or WhatsApp on desktop, then press Send in that app. Opening WhatsApp passes that recipient’s number and draft to WhatsApp. No automated SMS service or paid provider is enabled. Use Copy message if needed. Registered members still receive optional in-app alerts.

Record a completed guest payment only after the real payment. When one party is a registered member, that party records the payment. The group owner records transfers between two guests. Guest payments apply immediately after confirmation. No actual money moves through SpendBuddy.

## Private bank statement import

In Transactions, choose **Private bank import** and select a UTF-8 INR CSV, up to 1 MB and 500 rows. Use a bank export with Date and separate Debit and Credit columns, or Amount plus optional Dr/Cr. Dates are day-first or ISO. Two-digit years are treated as 20xx. For signed amounts, negative means expense. Review the directions and deselect transfers or refunds before saving.

Parsing happens in browser memory. SpendBuddy does not send the original CSV, filename, account number, balance, reference or description to its API or model. The preview lists normalized amounts, dates and directions only. On confirmation the client reads the signed-in ledger for the selected date range, then posts new entries to the standard batch endpoint. The saved ledger includes the selected dates, amounts, directions, categories, random request IDs and generic defaults. The time is midnight IST. Method is Other. Notes are blank. Imported entries affect analytics and aggregate companion summaries like manual transactions.

Matches use day, direction, amount and occurrence. Different payments can look alike, even across accounts. Review skipped counts and use Add entry for missing transactions. Repeated rows are initially unchecked. If the comparison range contains 2,500 or more ledger rows, choose a shorter period. PDF, images, Excel workbooks and live bank connections are unsupported. Use the separate Import CSV control only for SpendBuddy-format files, which can include descriptions and notes.

## Engineering guides

[Architecture and sequence diagrams](docs/architecture.md) · [Database and ER diagram](docs/database-design.md) · [REST API](docs/api-documentation.md) · [AI](docs/ai-integration.md) · [Tests](docs/testing-report.md) · [Performance](docs/performance-report.md) · [Security](docs/security-report.md) · [Deployment and recovery](docs/deployment-guide.md) · [50 interview questions](docs/interview-guide.md) · [Progress](PROJECT_PROGRESS.md)

This is a locally tested development project. Production deployment, container scanning and a security review remain outstanding. Never share the .tools directory, .env, real records, test credentials or backup keys.

---

# Original static prototype (preserved separately)

The following instructions describe only the original files inside dist. They are independent of the Spring application.

A private student spending companion. The hosted prototype is a static responsive web app using HTML, CSS, and JavaScript. It starts with labelled synthetic demo data; choose "Start with my own data" to switch to an empty workspace.

## Run locally
Open the `dist/index.html` file or serve the `dist` directory on a local HTTP development server. All application records stay in browser local storage. No API credentials, third-party scripts, bank connections, or external AI calls are required.

## Key design
- Money is held in integer paise. Equal splits distribute any remainder one paise at a time to conserve the exact amount. Custom splits must sum to the original bill.
- Group balances are payer credits minus each participant's allocated share. A greedy debtor/creditor matching algorithm suggests settlement payments. Recording a payment changes the ledger only, never the expense totals.
- Personal expense totals include the user's allocated group share, not the whole group's payment. Settlements are not duplicate expenses.
- Budget limits and financial views are per calendar month.
- Optional-spending recommendations respect explicit Essential/Optional classifications and conservative title-based heuristics for unclassified items.
- A weighted nearest-neighbor regression uses recent recorded optional spending, trailing average and weekend status for a rough next-day forecast. It requires enough historical data. It is not a generative model.
- Topic-based companion answers use the current locally stored records.
- CSV export is month-specific; JSON backup and import cover the entire workspace. Local storage is not encrypted and does not synchronize.

## Further development for a Java full-stack portfolio
The current build is an interactive prototype, not a deployed Spring Boot service.
Recommended backend: Java 21, Spring Boot, Spring MVC REST controllers, Spring Data JPA, PostgreSQL, Bean Validation, Spring Security and JWT/account identity, JUnit and Mockito. Suggested services: TransactionService, BudgetService, GroupExpenseService, SettlementService, AnalyticsService, InsightService. For a real multi-user version, add access-controlled group membership, invitation consent, database transactions and concurrency-safe settlement recording. A server-side generative AI adapter could receive a minimal, consented, aggregated summary rather than raw records, with credentials held on the server; keep numeric totals deterministic.
