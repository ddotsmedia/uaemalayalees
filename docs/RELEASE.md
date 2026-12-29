# Release runbook - UAE Malayalees release 1

Document only. Nothing in this file has been run against any server or database. Read the whole file before starting.

## 0. Before you start
- Merging to `main` **auto-deploys** (`.github/workflows/deploy.yml`). Migrations are not run by the deploy. Everything in section 2 must be finished before the merge.
- Do not run `make-admin`, seeds or migrations against production from a developer machine.
- Keep the previous image tag (section 6). Note the current `docker compose` status on the VPS.

## 1. Backup
1. Take a full PostgreSQL dump of the production database (`pg_dump -Fc`), and copy it off the server. Confirm the dump restores into a scratch database.
2. Note the current image tag running for `/opt/uaemalayalees` (`docker compose -f docker-compose.prod.yml images`).
3. Copy the server `.env` to a secure location (it holds secrets; do not paste it anywhere).

## 2. Migrations (additive only), in this order
Each file is additive: new tables, new columns, one relaxation (`User.phone` becomes nullable). Review the SQL, then apply with `npx prisma db push` from a checkout of the release commit, pointed at production, **after** the backup.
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
1. Find the previous image tag from step 1.
2. On the server: `cd /opt/uaemalayalees && APP_IMAGE=ghcr.io/<owner>/<repo>:<previous-sha> docker compose -f docker-compose.prod.yml up -d --wait --wait-timeout 120`.
3. The migrations are additive, so the old image runs against the new schema. Do not roll back the database unless a restore is needed; if it is, restore the step 1 dump into a new database first and switch over deliberately.
4. Revert the merge on `main` only through a normal reviewed PR. Do not force-push `main`.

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
