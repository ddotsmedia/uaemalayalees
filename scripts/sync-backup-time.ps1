# Records the time of the newest production backup in the site settings, so the admin system page can show it.
# Run by hand after a backup. No scheduled task is created on the server.
param(
  [string]$Vps = 'root@194.164.151.202'
)

$ErrorActionPreference = 'Continue'

# Server step 1: the newest file in the backup folder, as a UTC ISO time.
$stamp = (ssh -o BatchMode=yes $Vps 'cd /root/backups/uaemalayalees && NEWEST=$(ls -t | head -1) && date -u -r "$NEWEST" +%Y-%m-%dT%H:%M:%SZ' 2>$null) | Select-Object -Last 1
if (-not $stamp -or $stamp -notmatch '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$') { throw 'Could not read the newest backup time.' }

# Server step 2: store it. A small script goes over stdin with LF endings; the timestamp is passed as an argument.
$storeScript = @'
set -e
STAMP="$1"
URL=$(grep "^DATABASE_URL=" /opt/uaemalayalees/.env | cut -d= -f2- | tr -d "\"\r")
URL=${URL%%\?*}
URL=$(echo "$URL" | sed "s#@[^:/]*:#@127.0.0.1:#")
psql "$URL" -v ON_ERROR_STOP=1 -q -c "INSERT INTO \"SiteSetting\" (key, value, \"updatedAt\") VALUES ('system.lastBackupAt', to_jsonb('$STAMP'::text), now()) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, \"updatedAt\" = now();"
echo STORED
'@
$storeScript = $storeScript -replace "`r", ''
$result = $storeScript | ssh -o BatchMode=yes $Vps "cat > /tmp/sync-backup.sh && bash /tmp/sync-backup.sh '$stamp'; rm -f /tmp/sync-backup.sh" 2>$null
if (@($result) -notcontains 'STORED') { throw 'Could not store the backup time.' }
Write-Output "Last backup recorded: $stamp"
