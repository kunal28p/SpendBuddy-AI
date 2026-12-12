# Verification record

This report records observed local execution on 12 December 2026.

| Check | Observed outcome |
|---|---|
| JUnit 5.13.4 compatibility | 6 core tests passed separately using the version override below |
| Maven verify with separate PostgreSQL database and Boot 4 managed JUnit 6.0.3 | 13 passed, one Testcontainers case skipped because Docker was unavailable |
| JaCoCo line coverage | 514 of 582 lines, about 88.3% across measured Java classes. This does not measure all security paths or frontend coverage |
| Vitest and React Testing Library | 4 passed covering currency, CSV, form submission and CSRF handling |
| TypeScript and Vite production build | Passed with a non-blocking Zod annotation warning |
| Playwright in Edge | Latest expanded two-account flow passed in 21.8 s including a 390 px viewport |
| API security and mail integration | Passed private access checks, forged write rejection, invalid data, duplicate requests, concurrent payment submission, verification, reset, session revocation and deletion |
| Local model | Ollama selected an approved recommendation. Timeout and malformed output fallback tested |
| Process restart | The same session and a 1201-paise record survived a full API restart on the isolated test database |
| Backup round trip | 15 application tables matched, group balance invariant passed |
| k6 | Two completed ten-minute tests. See performance-report.md |
| Public deployment, Docker and CI | Not run |

The browser scenario registers two accounts, records and edits a private transaction, checks isolation, sets a budget, accepts an invitation, splits an odd-paise bill, records and confirms partial and final payments, uses an exact split, queries SpendBuddy signs in again, exports and reimports a changed CSV row, updates a saving goal, checks the analytics chart and dark mode, and reads notifications. Browser results do not imply every route or screen size was tested.

## Running the tests
- Run `npm.cmd test`, `npm.cmd run build` and `npm.cmd run e2e` from frontend. The browser test expects the running local application. On Linux install Chromium using `npx playwright install --with-deps chromium`.
- Run `node tests/security/local.mjs` from the root with local Mailpit and the API running. This script uses random test addresses, exercises one intentional duplicate payment, then deletes the two test accounts. One denied payment is expected. Avoid running repeatedly in the same minute because of the authentication rate limit.
- For JUnit 5 compatibility, from backend run `.\mvnw.cmd '-Djunit-jupiter.version=5.13.4' '-Dtest=SplitTest,CompanionTest' '-Dbuild.folder=junit5' test`. These six tests overlap the main suite.
- In backend run `.\mvnw.cmd verify`. Docker enables PostgresTest. For the live JDBC integration suite, create a new empty PostgreSQL database matching spendbuddy_test_ plus digits on 127.0.0.1 port 15432. Set DB_URL to its JDBC address, DB_PASSWORD to the development role password, SPRING_PROFILES_ACTIVE to local and run `.\mvnw.cmd '-Dbuild.folder=verified' verify`. The integration tests use Spring transactions rolled back after each case. Open target/verified/site/jacoco/index.html.
- With the same dedicated test environment, run `node tests/e2e/restart.mjs` from the root. It takes port 8081, starts the verified JAR twice and checks the same cookie and transaction.
- Browser runs leave synthetic records in test accounts. Use an isolated local database before testing a deployed account flow. Never enable these tests on a live public service.
## Bank import follow-up
After adding statement import, npm test passed 8 tests, the frontend build passed and Playwright passed both browser workflows in 21.8 seconds. The new case uses synthetic details only and checks the save payload, duplicate behavior and ledger reload.

## Group notification follow-up
Maven verified 14 passing tests with one Docker skip. Eight frontend tests passed. Both browser flows passed in 21.9 seconds, including group creation with a registered invitee, split count changes and personal payer and recipient messages. Database tests also covered nonparticipants and disabled notifications.

## Guest membership
15 Java tests passed, 1 Docker test skipped, 8 frontend tests passed and 3 Edge flows passed. Synthetic guests joined without login and received correct draft links. No SMS or WhatsApp message was transmitted. V2 archive restore verified 15 tables and group balance consistency.
