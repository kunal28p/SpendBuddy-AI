# How SpendBuddy works

The main deliverable is a single Spring application and a separate React client. The old dist directory stays independent and its browser data never uploads automatically.

```mermaid
flowchart LR
 Student --> Browser[React · Router · Query]
 Browser --> Proxy[Caddy or local Vite]
 Proxy --> Web[Nginx static assets]
 Proxy --> API[Spring MVC and Security]
 API --> Accounts[Accounts and sessions]
 API --> Finance[Finance and recurring jobs]
 API --> Groups[Groups and Split]
 API --> Companion[Companion and statistics]
 Accounts --> Postgres[(PostgreSQL)]
 Finance --> Postgres
 Groups --> Postgres
 Companion --> Postgres
 Accounts --> SMTP[SMTP or Mailpit]
 API --> Limits[Valkey in Compose]
 Companion --> Ollama[Local model]
```

## Responsibilities
- TypeScript catches many shape mismatches before shipping. Vite compiles the browser code. Tailwind supplies layout utilities. React Router separates screens, TanStack Query refetches invalidated resources and Recharts renders daily, monthly and category data. React Hook Form and Zod validate registration. Other forms share controlled or native fields and server validation.
- The Java 21 target keeps the runtime portable. Maven pins the parent and starters. Spring MVC binds validated request records. Spring Security authenticates through a JPA user repository, BCrypt and JDBC sessions. Flyway owns schema changes. SQL views and JDBC aggregate balances without iterating over lazy JPA relationships.
- The modules are compact. Several transactional controllers still combine persistence and orchestration. Split is pure Java. For a larger team, move each controller's SQL to a typed repository and extract transaction services before splitting into independently deployed systems.
- Scheduled jobs post due transactions, repeat budgets, issue threshold notices and produce insights. Unique keys suppress duplicates. Every instance can run jobs, which increases read load as replicas are added.
- The companion can only select approved advice. See [AI design](ai-integration.md). Valkey handles shared fixed-window counters in Compose. Recommendation cache entries stay in the API process. PostgreSQL is authoritative.

## Use cases
```mermaid
flowchart LR
 Student --> Register[Register and manage privacy]
 Student --> Record[Record income or expense]
 Student --> Plan[Budget and save]
 Student --> Review[Review analytics or ask SpendBuddy]
 Owner --> Invite[Create group and invite members]
 Member --> Share[Accept and split bills]
 Debtor --> Propose[Record outside payment]
 Creditor --> Confirm[Confirm or decline receipt]
```

## Session sequence
```mermaid
sequenceDiagram
 participant B as Browser
 participant S as Spring Security
 participant P as PostgreSQL
 B->>S: GET csrf
 S->>P: Persist session
 S-->>B: HttpOnly cookie and masked CSRF token
 B->>S: POST login form with CSRF header
 S->>P: Read account and rotate session identity
 S-->>B: 204 with session cookie
 B->>S: GET me
 S-->>B: Public profile fields
 B->>S: POST logout with fresh CSRF token
 S->>P: Invalidate session
```

## Transaction sequence
```mermaid
sequenceDiagram
 participant R as React
 participant F as Finance
 participant P as PostgreSQL
 R->>F: Submit paise, date, metadata and request UUID
 F->>F: Validate and derive user from principal
 F->>P: Insert entry and optional recurrence atomically
 P-->>F: Generated ID
 F-->>R: ID after commit
 R->>F: Refetch ledger and summary
 F->>P: Aggregate owner-scoped rows by local date
 F-->>R: Personal and allocated totals
```

## Group calculation
A ₹100.01 bill contains 10,001 paise. With two equal participants the smaller member ID gets 5,001 and the other gets 5,000. The payer receives a credit for 10,001. Only their allocated share counts as spending. With percentages, 33.33% is 3333 basis points. All weights are multiplied as BigInteger, divided exactly and leftover paise assigned by descending remainder with ID tie breaks.

```mermaid
flowchart TD
 Member --> Lock[Lock group and check membership]
 Lock --> Dedup[Reserve user request UUID]
 Dedup --> Validate[Validate payer and weights]
 Validate --> Allocate[Allocate paise and write shares]
 Allocate --> Balance[Paid minus share plus net confirmed transfers]
 Balance --> Match[Match largest creditor and debtor]
 Match --> Pending[Debtor proposes full or partial payment]
 Pending --> Check[Creditor confirms after locked recheck]
 Check --> Balance
```

Transfers update cash flow and balances without adding spending. Suggestions simplify debts within one group. They are not unique or guaranteed to minimize the number of transfers.