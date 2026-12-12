# Load test results · 12 December 2026

Two local k6 runs completed. Each used 100 virtual users for 10 minutes. Ten synthetic student accounts shared those workers. Each worker used its own group. There were 100,000 synthetic personal entries across the ten accounts before each run. Each iteration slept three to four seconds. These results describe this workload and are not a capacity guarantee.

| Measurement | Initial Spring Boot 3.5 build | Spring Boot 4.0.10 build |
|---|---:|---:|
| HTTP requests including setup | 19,981 | 19,962 |
| HTTP failures | 0 | 0 |
| Ordinary request p95 | 20.92 ms | 44.83 ms |
| All request p95 | 20.95 ms | 44.96 ms |
| Throughput including setup | 32.94/s | 32.89/s |
| Entries after run | 102,896 | 102,898 |
| Group bills | 2,881 | 2,870 |
| Confirmed payments | 2,812 | 2,812 |
| Nonzero net groups | 0 | 0 |
| Share sum mismatches | 0 | 0 |
| Duplicate personal request UUIDs | 0 | 0 |

In the second run all 19,932 application checks passed. Pending items can remain because a worker may stop between creating an expense, recording payment and confirming receipt. The SQL checks do not prove absence of semantic duplicates with different request IDs. The second run used a snapshot before the last carry-forward, query and account hardening changes. It should be repeated with release images. The difference in p95 cannot be attributed solely to the framework upgrade.

Hardware was a Windows laptop with an Intel Core i5-13450HX, 16 logical processors, approximately 16 GB installed RAM, and a 6 GB RTX 3050 Laptop GPU. The dedicated API used Java 25 targeting 21, a 768 MB heap cap, Hikari maximum ten, native PostgreSQL 19, in-process local rate limiting and no TLS proxy. Other local builds and tests shared the host. The scenario interleaved lists, summaries, personal writes, equal group expenses and partial workflow steps for settlement. Login was setup traffic. AI was tested separately. No request saturation bottleneck was established. Large group detail payloads and repeated historical aggregation merit profiling before raising concurrency.

## Reproduce on Windows
Use the project root after provisioning the native database, pg Node package, k6 and a compiled JAR. The scripts only target the separate local test API. Choose an unused numeric run ID. Use the same ID in each terminal.
```powershell
. .\local-db.ps1
$env:NODE_PATH=(Resolve-Path .tools/node_modules).Path
$env:RUN_ID='20261212301'
node tests/load/database.cjs create
$env:DB_URL="jdbc:postgresql://127.0.0.1:15432/spendbuddy_load_$env:RUN_ID"
java -Xmx768m -jar backend/target/release/spendbuddy-1.0.0.jar --server.port=8081
```
In another terminal, wait for http://127.0.0.1:8081/actuator/health to respond UP.
```powershell
. .\local-db.ps1
$env:NODE_PATH=(Resolve-Path .tools/node_modules).Path
$env:RUN_ID='20261212301'
$env:LOAD_PASSWORD=[guid]::NewGuid().ToString()
node tests/load/database.cjs seed
& (Get-ChildItem .tools -Filter k6.exe -Recurse).FullName run --no-usage-report tests/load/scenario.js
node tests/load/database.cjs check
```
A fresh database is required per run. The sample does not send test records to real accounts. If using a system k6 installation, run k6 directly. Verify only the dedicated load process is listening on 8081 before seeding. See [raw second run](k6-summary.json).