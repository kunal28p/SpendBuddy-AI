# Placement interview guide

## Portfolio description
Built a student spending and group expense application with a React and TypeScript client, Spring Boot API and PostgreSQL ledger. Implemented session authentication, integer-paise allocation, transactional settlement confirmation and constrained local recommendations through Spring AI and Ollama. Tested multi-account flows with Playwright and reconciled SQL invariants after a synthetic k6 run.

Use the measured performance report when discussing capacity. Describe this as a locally tested project. Do not claim a hosted production service.

## Questions and answers
1. **What problem does the app solve?** It separates personal spending from bills shared with classmates, so a payer can see both cash movement and their own share.
2. **Why use a modular monolith?** Groups, transfers and spending summaries share consistency requirements. One application and database let them use local transactions.
3. **Why PostgreSQL?** Foreign keys, row locks, exact arithmetic, views and transactional DDL fit financial records.
4. **Why Java 21?** It provides records for immutable request objects and a supported runtime for the selected Spring stack.
5. **What does Maven manage?** The parent manages related dependency versions. Plugins compile, test, report coverage and package the executable.
6. **What is Flyway for?** Versioned scripts make database changes repeatable and detect edits to applied scripts.
7. **Why disable Hibernate schema updates?** The schema must change through reviewed migrations. Hibernate validates mapped tables at startup.
8. **Where is JPA used?** The user repository loads accounts for login and registration. JDBC handles most financial queries.
9. **Why use JDBC as well?** Aggregate views and explicit row locks are easier to inspect as SQL.
10. **What prevents an N+1 query per member?** The balances view aggregates member amounts in one query. Detail reads use a fixed set of collection queries.
11. **Why integer paise?** Each unit is exact and addition conserves value without binary floating-point rounding.
12. **How does an equal split handle one extra paise?** The largest-remainder allocator resolves equal remainders by member ID.
13. **Why BigInteger?** Multiplying an amount and a large weight can overflow a signed long even if the final share fits.
14. **How do percentages work?** Each hundredth of a percentage point is one basis point. The total must be 10,000.
15. **What validates an exact split?** The sum of the supplied positive or zero allocations must equal the bill total.
16. **Can the payer skip participation?** Yes. Payer identity and participant weights are separate fields.
17. **How is a balance derived?** Subtract obligations from payments made, then add confirmed outgoing transfers and subtract incoming ones.
18. **What does a positive balance mean?** The group owes that member money.
19. **How are transfers simplified?** Match the most negative balance with the largest credit and transfer the smaller magnitude. Repeat until balanced.
20. **Is the greedy algorithm optimal?** It conserves money but may use more transfers than a globally minimal solution.
21. **Why does a settlement need confirmation?** The debtor can propose a payment. Only the creditor can mark it received.
22. **How is double confirmation prevented?** Lock the group, then select an unconfirmed payment for the signed-in creditor and recheck the available amount.
23. **What is an idempotency key?** It identifies one intended write. A unique database constraint rejects duplicate submissions.
24. **What if a share insert fails?** The transaction rolls back the expense, allocated rows and reserved request key.
25. **How do cash and spending differ?** Paying a shared bill reduces cash by the whole bill. Spending includes only the participant’s allocation.
26. **Why are confirmed transfers absent from expenses?** They repay an existing obligation and would otherwise count the bill twice.
27. **How are recurring entries posted?** A scheduled worker locks due rows, inserts independent entries and advances each due date in the same transaction.
28. **Why SKIP LOCKED?** A second worker can process other due rows without waiting for an already claimed rule.
29. **What does a monthly budget include?** Personal expenses and allocated shares since the first day of the local month.
30. **How does rollover work?** Opt-in repeats the base and carries unused base from the preceding period once.
31. **How are notification duplicates avoided?** Unique event identifiers combine the user, event and relevant period or object.
32. **Why server-managed sessions?** Revocation and timeout are managed centrally. The browser retains an opaque HttpOnly cookie.
33. **How does CSRF protection work here?** The SPA requests a masked token and sends it in a header on every state change.
34. **What protects password storage?** BCrypt hashes with cost 12. Excessive UTF-8 byte length is rejected.
35. **How is a reset code protected?** Only a SHA-256 digest of a random code is stored. Redemption deletes a matching unexpired row.
36. **How is ownership enforced?** The signed-in principal determines the account, and queries include an owner or membership predicate.
37. **Why allowlist sort fields?** Bound SQL parameters cannot safely stand in for arbitrary SQL identifiers.
38. **How is CSV formula risk handled?** The exporter quotes fields, doubles quotes and prefixes potential spreadsheet formula text.
39. **What does React Router provide?** URLs map to the dashboard, ledger, group views and other screens without full document navigation.
40. **What does TanStack Query do?** It caches API reads and refreshes dependent views after successful writes.
41. **Where is schema validation used?** React Hook Form uses Zod for account fields. The API independently validates its request records.
42. **Why code-split charts?** Lazy route loading keeps Recharts out of the initial account screen bundle.
43. **What does the language model calculate?** No authoritative money values. It chooses one of the allowed recommendation keys.
44. **What reaches Ollama?** A derived intent, aggregate values and optional count. Free-form descriptions and raw user prompts stay out.
45. **How is malformed model output handled?** The parser checks a one-key JSON response against an allowlist and falls back to deterministic copy.
46. **How is next month estimated?** The previous 28 days of spending are scaled by next month's length once seven spending days exist.
47. **Why use Valkey?** Fixed-window request counters can be shared across application replicas.
48. **What does p95 mean?** At least 95% of observed durations fell at or below the reported percentile for the specified test.
49. **Why test with two browser contexts?** Independent cookies model separate students and reveal account isolation and invitation problems.
50. **What would you improve before release?** Validate production images and HTTPS, separate migration privileges, automate recovery drills and add pagination for large group histories.