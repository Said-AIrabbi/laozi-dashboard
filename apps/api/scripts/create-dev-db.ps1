# 開發機專用：建立後端使用的資料庫帳號與資料庫（只需執行一次）
#
# 執行方式（在 repo 根目錄的 PowerShell）：
#   powershell -ExecutionPolicy Bypass -File apps\api\scripts\create-dev-db.ps1
#
# 帳號、密碼、資料庫名稱讀自 apps\api\.env 的 DATABASE_URL；
# 執行時 psql 會詢問 postgres（安裝 PostgreSQL 時設定的）密碼。

$ErrorActionPreference = 'Stop'

$envFile = Join-Path $PSScriptRoot '..\.env'
if (-not (Test-Path $envFile)) { throw "找不到 $envFile，請先把 .env.example 複製成 .env 並填入密碼" }

$line = Get-Content $envFile -Encoding UTF8 | Where-Object { $_ -match '^DATABASE_URL=' } | Select-Object -First 1
if (-not ($line -match 'postgresql://([^:]+):([^@]+)@[^/]+/([^?"]+)')) { throw 'DATABASE_URL 格式不正確' }
$appUser = $Matches[1]; $appPassword = $Matches[2]; $dbName = $Matches[3]

$psql = Get-ChildItem 'C:\Program Files\PostgreSQL\*\bin\psql.exe' | Sort-Object FullName -Descending | Select-Object -First 1
if (-not $psql) { throw '找不到 psql.exe，請確認 PostgreSQL 已安裝' }

Write-Host "將建立資料庫帳號 $appUser 與資料庫 $dbName"
Write-Host '請輸入 postgres 的密碼（輸入時畫面不會顯示）：'

# CREATEDB：Prisma 產生 migration 時需要建立暫用的比對資料庫（shadow database）
& $psql.FullName -h localhost -U postgres -d postgres -v ON_ERROR_STOP=1 `
  -c "CREATE ROLE $appUser LOGIN CREATEDB PASSWORD '$appPassword';" `
  -c "CREATE DATABASE $dbName OWNER $appUser ENCODING 'UTF8' TEMPLATE template0;"

if ($LASTEXITCODE -eq 0) { Write-Host '完成！' -ForegroundColor Green } else { Write-Host '失敗，請把上面的錯誤訊息貼給 Claude' -ForegroundColor Red }
