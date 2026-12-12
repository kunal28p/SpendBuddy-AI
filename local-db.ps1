$ErrorActionPreference='Stop'
$bin = "$PSScriptRoot\.tools\node_modules\@embedded-postgres\windows-x64\native\bin"
$data = "$PSScriptRoot\.tools\pg"
$secret = "$PSScriptRoot\.tools\db.secret"
if (!(Test-Path $secret)) { [guid]::NewGuid().ToString('N') | Set-Content $secret -Encoding ascii }
if (!(Test-Path "$data\PG_VERSION")) {
 & "$bin\initdb.exe" -D $data -U buddy -A scram-sha-256 "--pwfile=$secret" -E UTF8 --locale=C
 if ($LASTEXITCODE) {throw 'Database initialization failed'}
}
$env:DB_PASSWORD=Get-Content $secret
$env:SPRING_PROFILES_ACTIVE='local'
if (Test-Path "$data\postmaster.pid") {
 node -e "const c=new(require('./.tools/node_modules/pg').Client)({host:'127.0.0.1',port:15432,user:'buddy',database:'postgres',password:process.env.DB_PASSWORD,connectionTimeoutMillis:2500});c.connect().then(()=>c.query('select 1')).catch(()=>process.exitCode=1).finally(()=>c.end())"
 if (!$LASTEXITCODE) { return }
}
& "$bin\pg_ctl.exe" status -D $data
if ($LASTEXITCODE) {
 & "$bin\pg_ctl.exe" start -D $data -l "$PSScriptRoot\.tools\pg.log" -o "-h 127.0.0.1 -p 15432" -w
 if ($LASTEXITCODE) {throw 'Database startup failed'}
}
$env:DB_PASSWORD=Get-Content $secret
$env:SPRING_PROFILES_ACTIVE='local'
