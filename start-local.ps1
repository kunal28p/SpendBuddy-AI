$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
function Test-SpendBuddyPort([int]$Port) {
 $client = [Net.Sockets.TcpClient]::new()
 try { $client.Connect('127.0.0.1',$Port); return $true } catch { return $false } finally { $client.Dispose() }
}
if (!(Test-Path .tools/node_modules/@embedded-postgres/windows-x64/native/bin/pg_ctl.exe)) {
 npm.cmd install --prefix .tools @embedded-postgres/windows-x64@19.0.0-beta.20 pg@8.23.1
 if ($LASTEXITCODE) { throw 'PostgreSQL install failed' }
}
. .\local-db.ps1
if (!(Test-SpendBuddyPort 8025) -and (Test-Path .tools/mailpit-windows-amd64.zip.bin/mailpit.exe)) {
 Start-Process -WindowStyle Hidden -FilePath .tools/mailpit-windows-amd64.zip.bin/mailpit.exe -ArgumentList '--listen 127.0.0.1:8025 --smtp 127.0.0.1:1025 --disable-version-check'
}
$env:OLLAMA_NO_CLOUD='1'
$env:OLLAMA_HOST='127.0.0.1:11434'
if (!(Test-SpendBuddyPort 11434) -and (Test-Path .tools/ollama-windows-amd64.zip.bin/ollama.exe)) {
 $env:OLLAMA_MODELS="$PWD\.tools\models"
 $savedProfile=$env:USERPROFILE
 try {
  $env:USERPROFILE="$PWD\.tools"
  Start-Process -WindowStyle Hidden -FilePath .tools/ollama-windows-amd64.zip.bin/ollama.exe -ArgumentList 'serve'
 } finally { $env:USERPROFILE=$savedProfile }
}
if (!(Test-SpendBuddyPort 8080)) {
 Push-Location backend
 try {
  if (Test-Path ../.tools/apache-maven-3.9.11/bin/mvn.cmd) { & ../.tools/apache-maven-3.9.11/bin/mvn.cmd -B -ntp package }
  else { .\mvnw.cmd -B -ntp package }
  if ($LASTEXITCODE) {throw 'Maven build failed'}
  Start-Process -WindowStyle Hidden -FilePath java -ArgumentList '-jar target/release/spendbuddy-1.0.0.jar' -RedirectStandardOutput ../.tools/api.log -RedirectStandardError ../.tools/api-error.log
 } finally {Pop-Location}
}
for ($i=0;$i -lt 60;$i++) {
 try { if ((Invoke-RestMethod http://127.0.0.1:8080/actuator/health -TimeoutSec 3).status -eq 'UP') { break } } catch {}
 Start-Sleep -Seconds 2
}
if ($i -ge 60) {throw 'API unavailable. See .tools/api.log and .tools/api-error.log'}
if (!(Test-SpendBuddyPort 5173)) {
 Push-Location frontend
 try {
  if (!(Test-Path node_modules/.bin/vite.cmd)) {
   npm.cmd ci
   if ($LASTEXITCODE) {throw 'npm ci failed'}
  }
  Start-Process -WindowStyle Hidden -FilePath node -ArgumentList 'node_modules/vite/bin/vite.js' -RedirectStandardOutput ../.tools/web.log -RedirectStandardError ../.tools/web-error.log
 } finally {Pop-Location}
}
for ($i=0;$i -lt 20;$i++) {
 try { if ((Invoke-WebRequest -UseBasicParsing http://127.0.0.1:5173/).Content.Contains('SpendBuddy')) {break} } catch {}
 Start-Sleep -Seconds 1
}
if ($i -ge 20) {throw 'Frontend unavailable or port 5173 occupied by another app'}
Write-Output 'SpendBuddy is ready at http://127.0.0.1:5173/'