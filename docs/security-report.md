# Security review · 12 December 2026

Status is local development only. No independent ASVS assessment has been completed.

| Concern | Implemented and checked |
|---|---|
| Account takeover | BCrypt cost 12, Spring Security session rotation, HttpOnly cookies, 30-minute inactivity timeout, CSRF token header, mail proof digest and 20-minute expiry. Tested session invalidation and code replay. |
| Data isolation | Principal-derived IDs, scoped SQL, composite membership foreign keys, tested denied reads and writes across synthetic accounts. |
| Financial integrity | Paise constraints, atomic entry and rule changes, group locks, request uniqueness, creditor confirmation. Concurrent payment test and balance reconciliation passed. |
| Untrusted content | React escapes text, category FK, allowlisted sort clauses, bound values, input length checks, CSV formula escaping and import caps. Caddy defines CSP and request size limits. |
| Abuse and privacy | Rate counters in memory locally and Valkey in Compose, bounded AI executor, no external analytics, no unrestricted tool access for the model. Production cookie security is enabled by default. |
| Availability | Hikari maximum ten connections, database statement timeout, bounded batch processing and offline recommendations. |

The first Trivy manifest scan flagged high-severity dependencies in Spring, Spring AI, Jackson, Netty, Tomcat and the PostgreSQL driver. Upgrading to Spring Boot 4.0.10, Spring AI 2.0.3 and springdoc 3.0.3 removed high/critical matches from the scanned pom and npm lockfile. npm audit reported zero known vulnerabilities in the installed frontend packages. Gitleaks found no leaks in scanned browser sources, Java sources, tests, database scripts, infrastructure, workflows and guides. There is no Git history to scan. Trivy's offline Dockerfile rules identified a missing explicit user in frontend/Dockerfile. Added USER 101:101 and rescanned both Dockerfiles with zero high/critical findings under the embedded rules. A separate packaged-JAR scan was declined. No container scan, CodeQL run or broad automated dynamic scan was completed. The local dynamic checks used only fresh synthetic accounts and application requests.

Outstanding work before public use includes container and packaged artifact scanning, CI execution, TLS and proxy verification, SMTP configuration, dependency pinning for container digests, a review of registration and account enumeration behavior, and a least-privilege split for schema migration. Local credentials and backup keys under .tools are private development material. Never include that directory in a share. Limit database error logging in production. Email verification is optional, and Mailpit is appropriate only on a private development machine.

Deleting an account erases private ledger rows and preserves anonymized group history. Shared descriptions previously written by users can still contain identifying text. The local archive recovery drill verified integrity. An operational retention schedule, off-machine backup storage and production incident procedures are still required.