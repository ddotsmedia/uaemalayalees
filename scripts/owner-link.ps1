# Creates a one-time owner sign-in link for an existing active ADMIN on production.
# The token is generated here, only its SHA-256 is sent to the app's Redis (10 minutes, single use),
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

# Runs on the server: finds the active admin, then stores the token hash in the app's own Redis through the app container.
$remote = @'
set -e
EMAIL="$1"
HASH="$2"
URL=$(grep '^DATABASE_URL=' /opt/uaemalayalees/.env | cut -d= -f2- | tr -d '"\r')
URL=${URL%%\?*}
URL=$(echo "$URL" | sed 's#@[^:/]*:#@127.0.0.1:#')
UIDV=$(psql "$URL" -At -c "select id from \"User\" where email='$EMAIL' and role='ADMIN' and active=true")
if [ -z "$UIDV" ]; then echo NO_ACTIVE_ADMIN; exit 3; fi
printf '%s %s' "$HASH" "$UIDV" | docker exec -i uaemalayalees-app-1 node -e "const R=require('ioredis');const r=new R(process.env.REDIS_URL);let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',async()=>{const [h,u]=d.trim().split(/\s+/);await r.set('owner-link:'+h,u,'EX',600);await r.quit();console.log('STORED');});"
'@

$result = $remote | ssh -o BatchMode=yes $Vps "bash -s -- '$Email' '$hash'"
if ($result -notmatch 'STORED') { throw "Could not create the link: $result" }

New-Item -ItemType Directory -Force -Path (Split-Path $LinkFile) | Out-Null
Set-Content -Path $LinkFile -Value ('https://uaemalayalees.com/auth/owner#t=' + $token) -Encoding ascii -NoNewline
$token = $null
Write-Output "Owner link written to $LinkFile (valid 10 minutes, single use)."
