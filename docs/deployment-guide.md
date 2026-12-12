# Running and deploying SpendBuddy

## Existing Windows workstation
1. Open the repository root in VS Code, with the Java Extension Pack, Spring Boot Extension Pack and a TypeScript-capable editor. Select a JDK 21 toolchain. This workstation compiled with JDK 25 targeting Java 21 and Node 24.
2. In the integrated PowerShell terminal run `.\start-local.ps1`. Leave the generated .tools folder private. The script checks the database, starts installed companion services, builds the API when stopped, and starts Vite if needed.
3. Open [SpendBuddy](http://127.0.0.1:5173/), choose Create account and use a unique test email. Check [Mailpit](http://127.0.0.1:8025/) for local codes. Anyone able to open that inbox can read them. Keep the app local.
4. To try a split, use two browser profiles and two accounts. Create a group, invite the second email, accept from Groups and reload the owner view. Enter a ₹100.01 bill, pick both participants, then record a transfer from the debtor and confirm as creditor.
5. Use Profile to download a JSON export. The earlier static prototype still opens separately at dist/index.html. No prototype records are automatically imported.

A clean checkout downloads the PostgreSQL binary package using npm and builds with Maven wrapper. Mailpit and Ollama are optional external installations on a fresh checkout. This workspace has portable copies under .tools. For an independent Ollama installation set OLLAMA_NO_CLOUD=1, bind to loopback, start ollama serve, then run ollama pull qwen2.5:0.5b. Start Mailpit with --listen 127.0.0.1:8025 --smtp 127.0.0.1:1025. No cloud account is required.

For foreground development use separate terminals after stopping existing instances. The database must stay on loopback. The port mapping is 15432 for PostgreSQL, 8080 for Java, 5173 for Vite, 11434 for Ollama and 1025 for SMTP.
```powershell
. .\local-db.ps1
Set-Location backend
.\mvnw.cmd -B verify
java -jar target/release/spendbuddy-1.0.0.jar
```
```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```
Use Ctrl+C for foreground processes. For hidden processes inspect the command line and port before stopping only this project's instance. After Java stops, use the pg_ctl binary under .tools/node_modules/@embedded-postgres/windows-x64/native/bin with `stop -D .tools/pg -m fast`. Never delete the pg directory or db.secret to restart. Windows locks a running JAR. Stop its process before rebuilding, or pass the quoted Maven option '-Dbuild.folder=alternate'.

## Docker Desktop or Linux
Use Linux containers and a Compose v2 installation. On Windows run `.\compose.ps1` to generate missing random local secrets and run the build. On Linux copy .env.example to .env, supply independent random secrets and run `docker compose up -d --build`. Inspect `docker compose ps` and open [localhost:8088](http://localhost:8088). Use localhost because Caddy matches that host. Stop the native Mailpit process first to free port 8025. Compose has its own database volume. A blank account list here is expected.

For production, arrange a Linux host, DNS, outbound model download access and firewall rules for ports 80 and 443 only. Use SITE_ADDRESS set to the hostname, COOKIE_SECURE=true, BIND_IP=0.0.0.0, HTTP_PORT=80 and HTTPS_PORT=443. Keep .env owner-readable only. Replace Mailpit with authenticated TLS SMTP and a verified sender, disable the testing inbox, use private service networks, and restrict the database migration role separately from the runtime role. Review current image advisories and pin approved digests. Caddy maintains certificates in its data volume. Confirm redirect and certificate validity from a separate client. Never publish database, Ollama, Valkey or Actuator ports.

The manual deployment workflow requires a protected production environment, DEPLOY_HOST (user@host), DEPLOY_KEY and pinned DEPLOY_KNOWN_HOSTS. Prepare /srv/spendbuddy on the remote host with its own .env and read-only repository access. Do not trigger public deployment until security and recovery checks pass. No public endpoint was provisioned.

Plan for roughly 4 CPU cores, 8 GB RAM and 20 GB free disk as an initial small-host estimate. This is not measured minimum capacity. Docker Desktop needs additional memory. The model can be omitted for limited hardware. No free hosting guarantee.

## Recovery and retention
For the native environment the following PowerShell example creates a one-time encrypted snapshot. Store the key in a separate password manager before closing the shell.
```powershell
. .\local-db.ps1
$env:NODE_PATH=(Resolve-Path .tools/node_modules).Path
$env:ARCHIVE_KEY=node -p "require('crypto').randomBytes(32).toString('hex')"
node database/backup-scripts/archive.cjs backup .tools/student.dump
node database/backup-scripts/archive.cjs restore .tools/student.dump spendbuddy_restore_2026121201
```
The script creates a new database only, validates table contents and balance conservation, and never switches the running database. This small-database tool loads rows into memory. It restores V2 including guest contacts and supports older V1 archives. Before connecting a restored database to Flyway, verify the DDL and baseline that new database at the matching schema version. Keep baseline-on-migrate disabled normally. Never use it against an unknown nonempty database. Backup files omit login sessions, reset and verification tokens. Group invitations are preserved.

For Compose use bash and age. Set AGE_RECIPIENT to an offline-managed public key, run database/backup-scripts/backup.sh, then test restore.sh with AGE_IDENTITY and the encrypted filename. Check the new database, run the invariants and exercise a test account before any cutover. This pg_dump path still requires Docker verification. Suggested operational policy is nightly encrypted backups, 30 days retention and monthly restore drills. No automatic backup rotation is installed.

## Troubleshooting
- A 401 on /me before login is expected. For 403, reload the SPA and use one hostname consistently. Local cookies require the local profile or the Compose local .env settings.
- For a failed bind inspect `netstat -ano`. Change both database port settings together. Do not terminate an unrelated process.
- For unexpected health failures read .tools/api.log, .tools/api-error.log or the foreground log. Confirm DB_PASSWORD and schema. SMTP failures affect email workflows only.
- For stale frontend requests verify the Vite proxy points to 8080. Browser dev tools should show same-origin /api/v1 calls. A 429 clears at the next minute window.
- For inference fallback check ollama list, model availability, logs and CPU memory. A cold start may exceed eight seconds.