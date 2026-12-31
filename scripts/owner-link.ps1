# Creates a one-time owner sign-in link for an existing active ADMIN on production.
# The token is generated here. Only its SHA-256 is sent to the app's Redis (10 minutes, single use),
# and the link is written to a local file. The token and the link are never printed.
param(
  [Parameter(Mandatory = $true)][string]$Email,
  [string]$Vps = 'root@194.164.151.202',
  [string]$LinkFile = 'D:\Secrets\admin-link.txt'
)

$ErrorActionPreference = 'Stop'
if ($Email -notmatch '^[A-Za-z0-9._+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$') { throw 'Email format not accepted' }

$bytes = New-Object byte[] 32
[System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
$token = -join ($bytes | ForEach-Object { $_.ToString('x2') })
$sha = [System.Security.Cryptography.SHA256]::Create()
$hash = -join ($sha.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($token)) | ForEach-Object { $_.ToString('x2') })

# Server step 1: find the active admin's id. The script goes over stdin with LF line endings.
$findScript = @'
set -e
EMAIL="$1"
URL=$(grep "^DATABASE_URL=" /opt/uaemalayalees/.env | cut -d= -f2- | tr -d "\"\r")
URL=${URL%%\?*}
URL=$(echo "$URL" | sed "s#@[^:/]*:#@127.0.0.1:#")
psql "$URL" -At -c "select id from \"User\" where email = '$EMAIL' and role = 'ADMIN' and active = true"
'@
$findScript = $findScript -replace "`r", ''
$findScript = $findScript -replace [char]0xFEFF, ''
$OutputEncoding = New-Object System.Text.UTF8Encoding $false
$b64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($findScript))
$found = ssh -o BatchMode=yes $Vps "echo $b64 | base64 -d > /tmp/owner-find.sh && bash /tmp/owner-find.sh '$Email'; rm -f /tmp/owner-find.sh" 2>$null
$uid = @($found) | Where-Object { $_ -match '^[A-Za-z0-9-]+$' } | Select-Object -First 1
if (-not $uid) { throw 'No active ADMIN with that email. Nothing was created.' }

# Server step 2: store the hash in the app's Redis (the compose service 'redis', which the app reaches).
# Only hex and UUID strings are interpolated, so no shell quoting is involved.
$redis = 'uaemalayalees-redis-1'
$stored = ssh -o BatchMode=yes $Vps "docker exec $redis redis-cli SET owner-link:$hash $uid EX 600" 2>$null
if (@($stored) -notcontains 'OK') { throw 'Could not store the link in Redis. No link was written.' }

# Check that the key really exists before handing out the link.
$exists = ssh -o BatchMode=yes $Vps "docker exec $redis redis-cli EXISTS owner-link:$hash" 2>$null
if (@($exists) -notcontains '1') { throw 'The link was not found in Redis after storing it. No link was written.' }

New-Item -ItemType Directory -Force -Path (Split-Path $LinkFile) | Out-Null
Set-Content -Path $LinkFile -Value ('https://uaemalayalees.com/auth/owner#t=' + $token) -Encoding ascii -NoNewline
$token = $null
Write-Output "Owner link written to $LinkFile (valid 10 minutes, single use)."
