# Release runbook - UAE Malayalees release 1

Document only. Nothing in this file has been run against any server or database. Read the whole file before starting.

## 0. Before you start
- **Host port:** the app publishes `127.0.0.1:3150:3000` (was 3001). Port 3001 is claimed by the malayalidoctor.com nginx upstream, which has no running backend; 3150 had no listener, binding, nginx, PM2, systemd or compose reference when checked. nginx `uaemalayalees.com` must proxy to 3150.
- Merging to `main` **auto-deploys** (`.github/workflows/deploy.yml`). Migrations are not run by the deploy. Everything in section 2 must be finished before the merge.
- Do not run `make-admin`, seeds or migrations against production from a developer machine.
- Keep the previous image tag (section 6). Note the current `docker compose` status on the VPS.

## 1. Backup
1. Take a full PostgreSQL dump of the production database (`pg_dump -Fc`), and copy it off the server. Confirm the dump restores into a scratch database.
2. Note the current image tag running for `/opt/uaemalayalees` (`docker compose -f docker-compose.prod.yml images`).
3. Copy the server `.env` to a secure location (it holds secrets; do not paste it anywhere).

## 2. Migrations (additive only), in this order
Each file is additive: new tables, new columns, one relaxation (`User.phone` becomes nullable). Apply them with `psql`, **not** `prisma db push`, after the backup. Each file runs in its own single transaction and stops on the first error:

```
for f in profile community jobs safety; do
  psql "$PROD_DATABASE_URL" -v ON_ERROR_STOP=1 -1 -q -f docs/migrations/release-1-$f.sql || break
done
```

`$PROD_DATABASE_URL` is typed in by the operator for the session and is not stored in any file.
1. `docs/migrations/release-1-profile.sql`
2. `docs/migrations/release-1-community.sql`
3. `docs/migrations/release-1-jobs.sql`
4. `docs/migrations/release-1-safety.sql`

Check after each: `npx prisma migrate diff --from-url <prod> --to-schema-datamodel prisma/schema.prisma --script` should be empty. (Use a read-only connection for the check, and do not change data.)

## 3. Server environment variables (`/opt/uaemalayalees/.env`)
`docker-compose.prod.yml` loads `.env` with `env_file`; it does not list the variables. Add these before the merge:

| Variable | Needed for | Notes |
|---|---|---|
| `DATABASE_URL` | Everything | Host PostgreSQL. The app container reaches it through `host.docker.internal`. |
| `REDIS_URL` | Rate limits, sign-in codes | **Must be `redis://redis:6379`** inside compose. `localhost` inside the container is wrong. |
| `NEXTAUTH_URL` | Sign-in | `https://<production domain>` |
| `NEXTAUTH_SECRET` | Sign-in, code hashing | Long random value. Required. |
| `EMAIL_FROM`, `RESEND_API_KEY` | Sign-in codes, deletion codes | Without them, production email fails with 503. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google sign-in | Optional; button hidden when unset. |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME` | CV and job-application uploads | Without all four, uploads are off in production (by design). |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook | Without it the webhook returns 503. Paid plans are not live. |

Never set `APP_ENV=test` or `MAIL_STUB=1` in production. Those switch on the test mail stub.

**Flags:** `deploy.yml` does not write any of these variables. It copies `docker-compose.prod.yml` and runs `docker compose up`, so the server `.env` must be edited by hand. `docker-compose.prod.yml` has no new service, port or volume for this release. Uploaded files are in R2, not on disk, so no new volume is needed.

## 4. First admin
There is no safe path from the container. `scripts/make-admin.mjs` is not in the production image, and it refuses non-local databases by design.
1. Ask the first administrator to sign in once at `/auth/signin` (this creates the account).
2. An operator with database access runs, once, in a psql session on the server:
   `UPDATE "User" SET role = 'ADMIN' WHERE email = '<their email>';`
   Record who did it and when.
3. Sign out and back in. `/admin/moderation` should now load.

## 5. Merge and deploy
1. Confirm CI is green on the release branch (`ci.yml`, including the new jobs and safety checks).
2. Merge the release PR. `deploy.yml` builds the image, pushes it to GHCR, and runs `docker compose up -d --wait --wait-timeout 120`. The job fails if the container health check (`/api/health`) does not pass in 120 seconds.
3. Watch the run to the end.

## 6. Health checks
1. `curl -fsS https://<domain>/api/health` returns `{"status":"ok"}`.
2. Open `/`, `/auth/signin`, `/jobs`, `/events`, `/privacy`. Each returns 200.
3. Sign in with a test account. Check `/settings/account` loads and the export downloads.
4. `docker compose -f docker-compose.prod.yml ps` shows `app` and `redis` healthy. Check the logs for `Rate limit check failed` or `Email is not configured`.

## 7. Rollback
Rollback is one of two actions, and **the old image is never redeployed**:
1. **Stop this project only:** `cd /opt/uaemalayalees && docker compose -f docker-compose.prod.yml down`. This stops the `uaemalayalees` services (`app`, `redis`) and nothing else on the VPS. Then tell the owner; do not restart the old image.
2. **Or fix forward:** push a fix to `release-1`, let CI pass, and merge again.

The migrations are additive, so no database rollback is needed. Restore from the step 1 dump only if data is lost, and restore into a new database first.
Revert on `main` only through a normal reviewed PR. Do not force-push `main`.

## 8. Other sites on the same VPS
The VPS also runs other projects (for example the `ddotspos-*` and `ddots-ops-*` containers). Before and after the release:
1. Check each domain responds: `curl -sI https://<domain>` returns 200 or the expected redirect.
2. Do not run `docker system prune`, do not stop or restart containers you did not start, and do not change their compose files.
3. Only `uaemalayalees` compose services are touched by this release.

## 9. Known gaps to fix or accept before public launch
- Hardcoded admin password from before release 1 is still in git history on `main`. Treat it as exposed; the login route is removed.
- Malayalam strings need a native-speaker review.
- Legal pages (`/privacy`, `/terms`, `/guidelines`) are drafts and marked as such. Counsel must review before launch.
- Posts have no composer UI yet; post reporting and blocking work through the API and the moderation queue only.
- Group and event edit and delete are in; no bulk tools.
- The R2 path is tested against the AWS signing test vector only; run one upload and one download against the real bucket on staging first.
- Reviews still need phone verification, which is not built. Reviews are blocked for everyone until it is.
- Seed data (`npm run db:seed:demo`) is for local use only; never run it on a server.

## 10. Pre-merge rehearsal (30 Dec 2026)
Read-only check of the server and a local rehearsal. No migration, restart or `.env` change was made on the server.

- **Server:** hostname srv988590; 37 GB free on `/` (82% used), above the 5 GB floor. The app container is `uaemalayalees-app-1` (image `197898c...`, the previous release), with `uaemalayalees-redis-1`. Healthy. `https://uaemalayalees.com` returns 200. Hosted on host PostgreSQL 16.16, database `uaemalayalees` (9.4 MB).
- **Env var names set on the app container:** `DATABASE_URL`, `NEXTAUTH_SECRET`, `NEXTAUTH_URL`, `REDIS_URL`. Values were not read.
- **Backup:** `/root/backups/uaemalayalees/uaemalayalees-20261229T204218Z.dump` on the server (84,702 bytes, mode 600) and a copy at `D:/Backups/uaemalayalees/` with the same SHA-256. The database holds **no users, profiles or posts**, so there was no personal data in this dump.
- **Restore:** into a throwaway local PostgreSQL 16 database. The four release SQL files applied with `ON_ERROR_STOP` in single transactions. `prisma migrate diff` against the committed schema: **no drift**.
- **Image:** `uaemalayalees:release1-check` built locally. Running against the restored copy and local Redis: `/api/health` 200, `/` 200, `/auth/signin` 200, `/jobs` 200, `/events` 200, `/privacy` 200, `/calendar` 200, `/emirates/dubai` 200, `/api/me` 401 signed out. No errors in the container log.
- **Missing on the server for release 1** (no values, names only): `EMAIL_FROM`, `RESEND_API_KEY` (sign-in codes return 503 without them), `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME` (CV and job uploads stay off in production). Optional: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `STRIPE_WEBHOOK_SECRET`.
- **Other notes:** `REDIS_URL` on the server is set; confirm it resolves inside compose (`redis://redis:6379`). `package.json#prisma` is deprecated in Prisma 7 (move the seed to `prisma.config.ts`).

**Decision: NO-GO for merge** until the four R2 and two email variables are set on the server and one real sign-in and one CV upload pass on staging.

## 11. Database network rules (applied 30 Dec 2026, shared host)
Cause of `/jobs` and `/events` returning 500: the app's compose network `uaemalayalees_default` (subnet `172.27.0.0/16`) reaches PostgreSQL at `host.docker.internal` (= `172.17.0.1`). Existing rules only allowed `172.17.0.0/16`, so the connection was dropped by ufw and had no pg_hba entry.

Rules added on the host (narrow; no existing rule edited or removed):
- ufw: `allow from 172.27.0.0/16 to 172.17.0.1 port 5432 proto tcp` (comment "uaemalayalees app -> host postgres")
- pg_hba.conf: `host uaemalayalees uaemalayalees 172.27.0.0/16 scram-sha-256`, followed by `systemctl reload postgresql` (no restart). Backup of the previous file at `/root/backups/postgres/pg_hba.conf-pre-uaemalayalees-*`.

If the app network subnet changes, update both rules to the new subnet (`docker network inspect uaemalayalees_default`). Do not widen them to other projects' networks.
