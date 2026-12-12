# Database guide
[Flyway V1](../backend/src/main/resources/db/migration/V1__ledger.sql) is the exact DDL. Use new numbered migrations for changes. Hibernate validates on startup. Never edit a migration already applied to a database.

```mermaid
erDiagram
 USERS ||--o{ TOKENS : receives
 USERS ||..o{ SPRING_SESSION : principal_name
 SPRING_SESSION ||--o{ SPRING_SESSION_ATTRIBUTES : stores
 USERS ||--o{ TRANSACTIONS : owns
 CATEGORIES ||--o{ TRANSACTIONS : labels
 TRANSACTIONS ||--o| RECURRING_TRANSACTIONS : template
 USERS ||--o{ RECURRING_TRANSACTIONS : schedules
 USERS ||--o{ BUDGETS : sets
 USERS ||--o{ SAVING_GOALS : tracks
 USERS ||--o{ EXPENSE_GROUPS : owns
 USERS ||--o{ GROUP_MEMBERS : joins
 EXPENSE_GROUPS ||--o{ GROUP_MEMBERS : includes
 USERS ||--o{ GROUP_INVITATIONS : receives
 EXPENSE_GROUPS ||--o{ GROUP_INVITATIONS : grants
 USERS ||--o{ GROUP_EXPENSES : authors
 GROUP_MEMBERS ||--o{ GROUP_EXPENSES : pays
 CATEGORIES ||--o{ GROUP_EXPENSES : labels
 GROUP_EXPENSES ||--o{ EXPENSE_SHARES : allocates
 GROUP_MEMBERS ||--o{ EXPENSE_SHARES : owes
 GROUP_MEMBERS ||--o{ SETTLEMENTS : debtor
 GROUP_MEMBERS ||--o{ SETTLEMENTS : creditor
 USERS ||--o{ IDEMPOTENCY_KEYS : reserves
 USERS ||--o{ NOTIFICATIONS : reads
 USERS ||--o{ AI_INSIGHTS : receives
 USERS o|--o{ AUDIT_EVENTS : performs
 EXPENSE_GROUPS ||--o{ AUDIT_EVENTS : records
```

| Storage | Purpose and constraints |
|---|---|
| users, tokens | Unique normalized email, BCrypt hash, notification flag, verification flag. Code digests expire in 20 minutes and are unique per user and purpose. |
| spring_session, spring_session_attributes | Session expiry index, principal lookup and separately serialized attributes. Email is a logical link rather than a foreign key. |
| transactions, categories | Unique request per account, category FK, positive paise, local calendar day and time, method, priority, notes and audit timestamps. Owner/date index supports history. |
| recurring_transactions | One due date per template. Uses a locked batch. A template deletion cancels its rule. Short months can move the next day earlier. |
| budgets | Primary key includes user, cadence, period start and category. Empty category means all. Opt-in repeats the base and adds one period of unused base. Monday starts a week. |
| saving_goals | Saved paise are bounded by target. Progress is entered manually. |
| expense_groups, group_members, group_invitations | Owner column grants invitation and rename authority. Composite membership keys restrict group references. Invitations expire in 48 hours and require the intended signed-in account. |
| group_expenses, expense_shares | One payer, recorded author and one allocation per selected member. Composite foreign keys prevent cross-group references. |
| settlements, audit_events | Unconfirmed payments have no balance effect. Declining removes the proposal and writes an audit event. Confirmations recheck balances under lock. |
| notifications, ai_insights | Event keys suppress repeated alerts. Scheduled summaries store daily text without model transcripts. |
| idempotency_keys | Group writes reserve a UUID in the same transaction. Repeats are rejected. |
| ledger, balances | SQL views derive personal cash movements, allocated expenses and per-group balances from source rows. |

Amounts are integer paise, capped at 100 billion paise per positive amount. Transaction wall times use India time. PostgreSQL timestamptz stores instants. User-selectable time zones are not implemented.

To check conservation, run the following on an isolated copy. Both queries should return no rows.
```sql
select gid from balances group by gid having sum(balance) <> 0;
select g.id from group_expenses g left join expense_shares s on s.expense=g.id
group by g.id having coalesce(sum(s.amount),0) <> max(g.amount);
```
## V2 mobile guests
[V2](../backend/src/main/resources/db/migration/V2__mobile_guests.sql) permits a group-only ledger identity with no email, password, verification or in-app alerts. It cannot log in. The mobile number is on group_members with a partial unique index per group. The group detail endpoint returns contacts only for its owner. Guest numbers are stored in PostgreSQL and included in encrypted database backups. They are not included in the group balance view or AI prompts. Deleting the owner clears guest phone numbers before ownership transfer.
