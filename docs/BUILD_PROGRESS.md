# UAE Malayalees - Release 1 build progress

Branch: `release-1` (from `main` = `origin/main` at clone time). All work is local. Nothing pushed, merged, deployed, or connected to any server or production database.

## Status summary
- Step 0 (audit): done.
- Step 1 (foundation): done. Tests and build pass locally; CI workflow not yet run on GitHub.
- Step 2 (accounts and profile): partly done. Sign-in, privacy rules and profile data are in place. Onboarding UI, profile editor UI, CV upload and follow/connect UI checks are not.
- Steps 3, 4, 5: not started.
- Step 6 (verify): partly done. Smoke and sign-in e2e only. No seed data, no sign-up/RSVP/apply/report flows.

## Step 0 - Audit (done)

### Repo facts
- Next.js 15.5 (App Router) + React 19 RC, TypeScript strict, Tailwind 4, Prisma 6 on PostgreSQL, ioredis.
- Lockfile: `package-lock.json` (npm). Source under `src/`. Middleware: `src/middleware.ts` (CORS and security headers only, no auth).
- `Dockerfile` (node 22 alpine, standalone output), `docker-compose.prod.yml` (app + redis, host Postgres).
- Existing CI: `.github/workflows/deploy.yml` (push to `main`, builds image, deploys to VPS over SSH). **Unchanged.**

### Sign-in as it was
- Email + phone OTP signup/verify (`/api/auth/signup`, `/api/auth/verify-otp`). OTP stored in Redis; **not sent anywhere** (console.log; Resend/Twilio stubs). Kept as-is.
- Mobile login `/api/mobile/auth/login`: no OTP check; unsigned base64 token. Kept as-is.
- Admin login `/api/admin/login`: **hardcoded `admin` / `admin@123` in source** (also in git history). Not changed (instruction: keep existing sign-in). Must be removed before launch.
- `next-auth` was installed but unwired (session route was a stub). Now wired (Step 2).

### Other audit findings (before changes)
- `tsc` failed (missing jest types); `next lint` had 4 errors; `next.config.ts` hid TS and lint errors during build; route `params` were not Promises (Next 15); Connection includes used the wrong shape; `tests/posts.test.ts` was placeholder with vitest not installed.
- Profile GET returned the whole user row (email and phone) to anyone; profile PATCH had no sign-in check; several list and search routes returned other people's email.
- No better-auth or drizzle code or dependencies in this repo. Remote branch `origin/upgrade/stack-2026-12` (Next 16.5.1 upgrade) is unmerged and was left alone.

### Baseline (before changes)
| Check | Result |
|---|---|
| `prisma generate` | pass |
| `tsc --noEmit` | FAIL: 2 (jest types) |
| `next lint` | FAIL: 4 errors, 82 warnings |
| `next build` | pass, but TS and ESLint errors were ignored |

## Commits on `release-1`
1. `docs: add Step 0 audit and build progress checklist`
2. `fix: clear type, lint and build errors; add vitest unit tests`
3. `ci: add pull request checks and Playwright setup`
4. `feat: English/Malayalam language toggle with Malayalam font`
5. `feat: rate limits on posting, connection, report and login routes`
6. `feat: profile fields, per-field visibility, work/education/skills models`
7. `feat: NextAuth email code and Google sign-in; server-side profile visibility`
8. `feat: save language choice per signed-in user`

## Choices made (log)
1. Branch `release-1` from `main`; local commits only.
2. Vitest 3.2 (not 4/5): newer versions need `@types/node` >= 22; the repo pins 20.
3. TS and ESLint errors are no longer ignored in `next build`.
4. `tests/posts.test.ts` placeholder removed; replaced by real unit tests in `tests/unit/`.
5. `generateSlug` now collapses repeated hyphens (bug found by a test).
6. Language: cookie `uam_locale` for everyone; saved on `User.locale` for signed-in users. Malayalam strings are my translation and need a native-speaker review.
7. Rate limits key on client IP (`x-forwarded-for`). Redis errors fail open and are logged.
8. Schema: `User.phone` made optional (Google users may have none). Other changes are additive. SQL in `docs/migrations/release-1-profile.sql`. `prisma/migrations/` stays gitignored (repo uses `prisma db push`).
9. Visibility defaults: phone = only me, home district = members, CV = connections. Email is never shown to other people.
10. Home district reuses the existing `PersonalProfile.nativePlace` column.
11. Email codes: 6 digits, 10-minute expiry, stored as salted hash in Redis, single use, 3 sends per 15 min, 5 wrong tries per 15 min. Sent via Resend HTTP API (no SDK). Dev without keys prints the code to the console; production without keys refuses to send.
12. Sign-in returns the same response whether or not the account exists.
13. Google sign-in appears only when Google credentials are set, and only for verified Google emails.

## Checklist

### Step 1 - Foundation (done, locally)
- [x] Fix `tsc` errors
- [x] Fix `lint` errors
- [x] Remove build-error ignore flags; build passes
- [x] English/Malayalam toggle (`messages/en.json`, `messages/ml.json`), saved per user, Malayalam font
- [x] Rate limits on auth and posting routes (posts, comments, reactions, connect, follow, reports, mobile and admin login; signup and OTP already had limits)
- [x] Vitest unit tests (24 tests)
- [x] Playwright setup (390px and 1280px projects)
- [x] `.github/workflows/ci.yml` on pull requests: lint, types, tests, build (deploy job unchanged). Not yet run on GitHub.

### Step 2 - Accounts and profile (partly done)
- [x] NextAuth email code (Credentials provider) and Google (env-gated). Existing OTP sign-in kept.
- [ ] Onboarding flow (existing `/onboarding` page not updated)
- [ ] Profile UI: photo upload (photo is a URL field only), headline, emirate, area, home district, work, education, skills, languages, open-to-work. API done; no editor UI yet.
- [ ] CV upload (PDF, 5 MB, private). **Blocked on storage decision**: R2 is the locked choice and needs an S3-compatible client or fetch-based signing and R2 credentials. Field `cvKey` is ready.
- [x] Visibility per field (phone, home district, CV) enforced on the server in profile GET and public profile page. CV visibility applies once upload exists.
- [x] Profile strength (8 items, unit tested); returned by profile GET. No UI yet.
- [ ] Follow and connection request UI and checks. Follow/connect APIs exist but still trust `followerId`/`initiatorId` in the request body (see blockers).

### Step 3 - Community and events (not started)
- [ ] Emirate pages
- [ ] Groups: join / leave
- [ ] Events, RSVP, festival calendar

### Step 4 - Jobs (not started)
- [ ] Post, list, filter by emirate
- [ ] Apply
- [ ] Status DRAFT / OPEN / CLOSED; only the owner edits

### Step 5 - Safety (not started)
- [ ] Report, block (report API exists; no block model; no UI)
- [ ] Admin moderation queue with audit log (admin pages are not protected; see blockers)
- [ ] Scam warning on unverified posts
- [ ] Spam limits for new accounts
- [ ] Data export
- [ ] Account deletion with confirmation
- [x] No Emirates ID or visa-number fields exist in the schema or forms (checked by grep; re-check before release)

### Step 6 - Verify (partly done)
- [ ] Seed clearly fake sample data (local only)
- [ ] Playwright: sign-up, profile privacy, RSVP, apply, report and remove
- [x] Playwright at 390px and 1280px for smoke, language toggle, sign-in page, and API checks (12 tests passing locally)
- [x] Lint, tsc, unit tests, build pass locally (last run: tsc 0 errors, lint 0 errors, 24 unit tests, build OK)

## Blockers before release (must fix)
1. **Identity is still trusted from the request body** on posts, comments, reactions, follow, connect, reports, notifications, profile creation (`POST /api/profiles`), and businesses. Anyone can act as anyone. Move each to `getViewerId()`. Only the profile routes are session-based so far.
2. Admin pages and `/api/admin/*` have no sign-in check; admin login uses hardcoded credentials.
3. OTP codes are logged, not sent (signup); mobile login has no OTP check and an unsigned token.
4. `docs/migrations/release-1-profile.sql` must be applied to production with a backup first (`prisma db push` per CLAUDE.md). It relaxes `User.phone` to nullable.
5. Malayalam strings need a native-speaker check.
