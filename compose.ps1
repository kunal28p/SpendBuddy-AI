$ErrorActionPreference="Stop"
Set-Location $PSScriptRoot
if (!(Test-Path .env)) {
 $config=[IO.File]::ReadAllText("$PSScriptRoot\.env.example")
 $config=$config.Replace("POSTGRES_PASSWORD=","POSTGRES_PASSWORD="+[guid]::NewGuid().ToString("N")).Replace("DB_PASSWORD=","DB_PASSWORD="+[guid]::NewGuid().ToString("N"))
 [IO.File]::WriteAllText("$PSScriptRoot\.env",$config)
}
docker compose up -d --build
if ($LASTEXITCODE) {throw "Docker Compose failed"}