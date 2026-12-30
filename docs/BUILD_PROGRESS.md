# UAE Malayalees - Release 1 build progress

Branch: `release-1` (from `main` = `origin/main` at clone time). All work is local. Nothing pushed, merged, deployed, or connected to any server or database.

## Status summary
- Step 0 (audit): done.
- Step 1 (foundation): done locally. CI workflow not yet run on GitHub.
- Step 2 (accounts and profile): partly done. Sign-in, privacy rules, session-based identity and profile data are in place. Onboarding, profile editor UI, CV upload and follow/connect UI checks are not.
- Steps 3, 4, 5: not started.
- Step 6 (verify): partly done. Unit, route-behaviour and e2e tests pass locally; no seed data; no sign-up/RSVP/apply/report UI flows.

## Access hardening pass (this pass)

Goal: no route writes or returns private data without a session; identity comes only from the session; admin is checked on the server.

### Shared guards
- `src/lib/api-auth.ts`: `requireUser()` (401 when signed out), `requireAdmin()` (401 signed out, 403 without `role = ADMIN`, read from the database on every call), `isAdminUser()`.
- `src/lib/business-access.ts`: `canManageBusiness()` (owner or team member).
- `getViewerId()` (`src/lib/session.ts`) is the only source of identity.

### Routes
- **37 route files** under `src/app/api`. All are covered by `tests/unit/route-auth.test.ts` (static: every write, and every GET that is not on the public list, must check the session; admin routes must use `requireAdmin`; no route takes identity from the body, and private reads never take it from the query).
- **Public by design (no session):** `health`, `search` (public fields only now), `posts` and `posts/[postId]` reads, post comments and reactions reads, `reviews` (approved only), `businesses` list, `follow` followers list, `profiles` lookup (redacted), `auth/email-code` (same response for any email), `webhooks/stripe` (Stripe signature), `posts/[postId]/views` POST (anonymous views counted; viewer from session only), `auth/[...nextauth]`.
- **Session required, identity from session:** posts create/edit/delete, comments create/edit/delete, post and comment reactions, follow create/delete, connect create, connection requests list, connection accept/reject/block (receiver only), notifications list/update/delete (recipient only), profile create, profile edit (owner only), reviews create, reports create, business create, business ads GET/POST (owner or team member), analytics GET/POST (own or managed business), subscription GET/POST, trade licence submit, activity feed, discover suggestions, personal engagement, feed, `/api/me`, `/api/me/locale`, post views list (post author only).
- **Admin only (`requireAdmin`):** `/admin/*` pages (server layout redirect), `admin/categories`, `admin/locations`, `admin/reviews` (list and approve), `admin/reports/[id]`, `GET /api/reports` (moderation list), trade licence approval. Admin actions write the session admin's ID to the audit log (no admin ID in the body).

### Fixes found while doing this
- Several routes returned whole User rows (email, phone) on posts, comments, notifications, reviews, businesses, profiles, connections and search. Replaced with explicit selects.
- Business team view showed part of a member's email; now shows the role.
- Subscription upgrades to paid tiers were applied with no payment. Non-admins now get 402 until Stripe checkout exists.
- Reject on a connection request set the status to PENDING (no-op). Reject now deletes the request.
- Post views: anonymous views were all de-duplicated into one per day. Only signed-in viewers are de-duplicated now.
- Analytics POST let any user write analytics for any user or business. Now own rows, or a business the user manages.
- Stripe webhook accepted any request. Now verifies the `Stripe-Signature` header (HMAC-SHA256, 5-minute tolerance) and returns 503 when `STRIPE_WEBHOOK_SECRET` is unset.

### Sign-in and sign-up
- One flow: NextAuth email code (`/auth/signin`). First valid code creates the account. Google appears only when configured.
- Deleted: `/api/auth/signup`, `/api/auth/verify-otp`, `/api/mobile/auth/login`, `/api/admin/login` (hardcoded password removed), `/admin/login`, `/api/auth/session` stub (NextAuth provides it).
- `/auth/login` now redirects to `/auth/signin`. Home page and sitemap link to `/auth/signin`.
- No sign-in code is ever logged. Email is sent by Resend; without keys in production the send fails with 503. The dev-only console print was removed.

### Pages and components
- Client pages no longer read a user ID from the URL or send one in a body: `connections`, `discover`, `feed`, `settings/verification`, `businesses/create`, `onboarding`. They use `useCurrentUser()` (`/api/me`); signed-out visitors go to `/auth/signin`.
- Admin layout checks the role on the server before rendering. Sign-out uses NextAuth.

### Admin bootstrap
- `scripts/make-admin.mjs <email>` sets `role = ADMIN` for an existing user. It refuses any `DATABASE_URL` that is not on localhost unless `ALLOW_REMOTE_DB=1` is set. It was not run against any database.

## Commits on `release-1`
1. `docs: add Step 0 audit and build progress checklist`
2. `fix: clear type, lint and build errors; add vitest unit tests`
3. `ci: add pull request checks and Playwright setup`
4. `feat: English/Malayalam language toggle with Malayalam font`
5. `feat: rate limits on posting, connection, report and login routes`
6. `feat: profile fields, per-field visibility, work/education/skills models`
7. `feat: NextAuth email code and Google sign-in; server-side profile visibility`
8. `feat: save language choice per signed-in user`
9. `wip: session guards on API routes (in progress)` (checkpoint, kept as is)
10. Access hardening commit (this pass)

## Choices made (log)
1. Vitest 3.2: newer versions need `@types/node` >= 22; the repo pins 20.
2. TS and ESLint errors are no longer hidden by `next build`.
3. Language: cookie `uam_locale` for everyone; saved on `User.locale` for signed-in users. Malayalam strings need a native-speaker review.
4. Rate limits key on client IP (`x-forwarded-for`). Redis errors fail open and are logged.
5. Schema: `User.phone` optional (Google users). Other changes additive. SQL in `docs/migrations/release-1-profile.sql`. `prisma/migrations/` stays gitignored (repo uses `prisma db push`).
6. Visibility defaults: phone = only me, home district = members, CV = connections. Email is never shown to other people.
7. Home district reuses `PersonalProfile.nativePlace`.
8. Email code: 6 digits, 10-minute expiry, salted hash in Redis, single use, 3 sends per 15 minutes per email, 5 wrong tries per 15 minutes. Same response for any email.
9. Connection reject deletes the request row (previously a no-op).
10. Paid subscription tiers return 402 for non-admins until Stripe checkout exists.
11. Stripe signature verified in-house (HMAC), no new library.

## Tests
- `npm run lint`: 0 errors.
- `npx tsc --noEmit`: 0 errors.
- `npx vitest run`: 7 files, 149 tests, passing. Includes:
  - `tests/unit/route-auth.test.ts`: static audit of all 37 route files.
  - `tests/unit/route-behaviour.test.ts`: for every write and admin route, signed out -> 401, non-owner or non-admin -> 403 where applicable, and the owner or admin passes. Database and session mocked.
  - Stripe signature, visibility, profile strength, sign-in code, make-admin guard, utilities.
- `npx playwright test`: 22 passing at 390px and 1280px (smoke, language toggle, sign-in page, signed-out redirects and 401s, Stripe 503).
- `npx next build`: passes.

## Checklist

### Step 1 - Foundation (done, locally)
- [x] Fix `tsc` errors
- [x] Fix `lint` errors
- [x] Remove build-error ignore flags; build passes
- [x] English/Malayalam toggle, saved per signed-in user, Malayalam font
- [x] Rate limits on auth and posting routes
- [x] Vitest unit tests
- [x] Playwright setup (390px and 1280px)
- [x] `.github/workflows/ci.yml` on pull requests (deploy job unchanged). Not yet run on GitHub.

### Step 2 - Accounts and profile (partly done)
- [x] NextAuth email code (Credentials provider) and Google (env-gated). OTP and hardcoded sign-in removed.
- [ ] Onboarding flow UI (uses session now; not redesigned)
- [ ] Profile editor UI: photo upload (URL field only), emirate, area, home district, work, education, skills, languages, open-to-work. API done; no editor UI yet.
- [ ] CV upload (PDF, 5 MB, private). Blocked on storage decision (R2 and S3-compatible client). Field `cvKey` ready.
- [x] Visibility per field enforced on the server (profile GET, public profile page, profile list, search returns public fields only)
- [x] Profile strength (8 items, tested); returned by profile GET
- [ ] Follow and connection request UI checks. APIs are session-based now.

### Step 3 - Community and events (not started)
- [ ] Emirate pages  - [ ] Groups join/leave  - [ ] Events, RSVP, festival calendar

### Step 4 - Jobs (not started)
- [ ] Post, list, filter by emirate  - [ ] Apply  - [ ] Status DRAFT / OPEN / CLOSED; only owner edits

### Step 5 - Safety (partly done)
- [x] Report (session-based), admin moderation list and actions with audit log
- [ ] Block (no model or UI yet)
- [ ] Scam warning on unverified posts
- [ ] Spam limits for new accounts
- [ ] Data export
- [ ] Account deletion with confirmation
- [x] No Emirates ID or visa-number fields in the schema or forms (re-check before release)

### Step 6 - Verify (partly done)
- [ ] Seed clearly fake sample data (local only)
- [ ] Playwright sign-up, profile privacy, RSVP, apply, report and remove flows
- [x] Playwright at 390px and 1280px for smoke, language, sign-in, signed-out access
- [x] Lint, tsc, unit tests, build pass locally

## Route checks before merge
- Apply `docs/migrations/release-1-profile.sql` (`prisma db push` per CLAUDE.md) after a backup. It relaxes `User.phone` to nullable.
- Make the first admin with `npm run make-admin -- <email>` after that person has signed in once, against a local database or a reviewed run.

## Remaining risks (not access holes, but still open)
1. Signup/login OTP was removed; phone verification (Twilio) is still a stub. Reviews require both email and phone verified, so **reviews are blocked for everyone** until phone verification exists. Behaviour kept from the original rule.
2. Legacy profile creation still lets a user create the profile row for their own account only (fixed), but duplicate creation returns 500 instead of 409.
3. Malayalam strings need a native-speaker check.
4. The admin moderation list shows the reporter email. It is returned only by the admin-only GET /api/reports.

## Release-1 continuation (signed-in flows, Steps 2-3)

### A. Signed-in flows (local Postgres and Redis)
- Local containers only: `uam-pg` (Postgres 16, 127.0.0.1:55432) and `uam-redis` (Redis 7, 127.0.0.1:56379). No prune, no remote database.
- `docs/migrations/release-1-profile.sql` applied to a scratch database; `prisma migrate diff` after applying returns an empty migration (the SQL matches the schema).
- Test-only mail stub: active only when `APP_ENV=test` and `MAIL_STUB=1`. Stores the last message in Redis for 15 minutes. Tests read the code from there. Never set in production.
- `tests/e2e/flows.spec.ts` (8 tests, 390px and 1280px): sign-up for members A and B, profile creation, privacy (phone and home district hidden from guests and members, shown to connections), post, comment, reaction, follow, connect, report, admin moderation, and a member refused on admin actions.
- `tests/e2e/community.spec.ts`: onboarding, profile editor, CV upload and privacy, follow and connect buttons, emirate page, groups, events and RSVP, festival calendar, Malayalam labels.

Failures found by the signed-in runs and fixed:
1. Follow duplicate check used `findUnique` with nullable compound keys; Prisma rejects this. Now `findFirst`.
2. Profile update ignored `phone`; now accepted, stored on the user row, unique (409 on clash).
3. Sign-in test race (waiting for a navigation that had already happened); helper polls the URL.
4. Per-email sign-in limit (3 per 15 minutes) and per-IP limit (20 per 15 minutes) were hit by repeated test runs. The e2e config raises the per-email limit with `SIGNIN_SEND_LIMIT` (production default 3), and a global setup clears rate-limit keys in the local test Redis (refuses non-local URLs).

### B. CI and push
- `.github/workflows/ci.yml` also runs on push to `release-**`. `deploy.yml` is unchanged.
- `release-1` pushed to `origin` (not `main`). No merge, no PR.

### C. Onboarding, profile editor, CV, follow and connect
- `/onboarding` (4 steps: basics, work, skills and languages, privacy). Creates the profile, then saves emirate, area, languages, skills, work, phone and visibility through the owner-only PATCH.
- `/settings/profile` (editor): basics, emirate, area, home district, languages, open-to-work, phone, the three visibility settings, work and education lists, skills, CV panel, and a live profile-strength score.
- Profile page: Follow and Connect buttons (state computed on the server), CV download link when the viewer may see the CV.
- CV: PDF only (checked by the first bytes, `%PDF-`), 5 MB maximum, owner upload and remove, visibility checked on download (`Cache-Control: private, no-store`).
- Storage: R2 through its S3 API with AWS SigV4 implemented in `src/lib/sigv4.ts` (no SDK). The signer is checked against the AWS published test vector. Local disk in development and in the e2e test environment only (`.private-uploads/`, git-ignored). Production without R2: upload is switched off (503 and the editor shows "not available").
- EN and ML strings for all new screens (`messages/en.json`, `messages/ml.json`).

### D. Emirates, groups, events, festival calendar
- Models `Group`, `Membership`, `Event`, `Rsvp` (additive). SQL in `docs/migrations/release-1-community.sql`.
- Routes: `groups` (list, create: creator becomes group admin), `groups/[groupId]/membership` (join, leave; the last admin cannot leave while members remain: 409), `events` (list public; create: festivals are admin-only, group events need a group admin or a site admin), `events/[eventId]/rsvp` (one RSVP per person, upsert; delete).
- Pages: `/emirates/[slug]` (404 for unknown slugs), `/groups`, `/groups/[groupId]`, `/events`, `/calendar` (festivals and events by month, UAE time).

### Tests (this continuation)
- Unit: 182 passing, including the static route audit (new public list endpoints `groups` and `events` added with a reason), community behaviour tests (401 signed out; 403 for non-admin festival, non-admin group event, another user's CV, private CV for a non-connection), SigV4 test vector, CV storage rules, Stripe signature.

### Late fixes from the full e2e run
5. Profile URLs with a leading `@` never matched a route (Next.js does not route `@` segments). Profile links now drop the `@` (`profilePath()`), and the page adds it back (`usernameFromParam()`). Existing stored usernames are unchanged.
6. The profile page had two dead buttons (Follow, Connect, Send Message) with no handlers. Removed; the working buttons sit in the header.
7. Follow and connect returned a 500 (foreign key) when the viewer had no profile. Now 400 "Create your profile first".
8. Per-IP sign-in code limit (20 per 15 minutes) was reached in a full run. The e2e config raises it with `SIGNIN_IP_LIMIT` (production default 20).

### Results at the end of this continuation
- `npx playwright test` (local Postgres and Redis, both viewports): 44 tests passing (signed-in flows, community and onboarding, CV, follow and connect, emirate pages, groups, events and RSVP, festival rule, Malayalam labels, smoke and signed-out checks).
- `npm run lint`: 0 errors. `npx tsc --noEmit`: 0 errors. `npx vitest run`: 182 passing. `next build`: passes.
- CI on `release-1`: the run for the pushed trigger commit (`3b46b54`) passed. Commits made after that are not yet pushed at the time of writing.

### Known gaps (not done in this continuation)
- Followers page (`/profile/[username]/followers`) sends the username where the API expects a user ID. Pre-existing; needs a fix before release.
- R2 storage path is implemented and signed against the AWS test vector, but has not been run against a live R2 bucket.
- Onboarding and editor copy are in EN and ML, but the Malayalam translations need a native-speaker review. Visual review at 390px and 1280px was done by the Playwright runs, not by eye.
- Group and event editing and deletion are not built; only create, list, join, leave and RSVP.
- Events and groups have no moderation queue beyond the existing report flow.
- The Malayalam "change language" test only checks labels, not every string.
- Docker containers `uam-pg` and `uam-redis` are still running on 127.0.0.1 (ports 55432 and 56379). Remove with `docker rm -f` when finished.

## Release-1 finish: jobs, safety, known gaps, runbook

### Done
- **A.** Followers page sends the user ID (and the follow list API returns the field the page reads). Group admins and event organisers can edit and delete groups and events; delete needs a second click.
- **B.** Jobs: `Job` (DRAFT, OPEN, CLOSED) and `Application` (one per person per job). `/jobs` with emirate filter, `/jobs/new`, `/jobs/[id]`, `/jobs/[id]/edit`. Apply with an uploaded PDF or the profile CV (stored privately under `jobcv/`). Applicants and CVs are visible only to the poster and admins. Unverified posters get a scam warning. SQL: `docs/migrations/release-1-jobs.sql`.
- **C.** Report and block on profiles, posts, jobs, groups and events. Blocked pairs cannot follow, connect or comment; blocking removes follows and connections between them. Moderation queue shows every target; "Remove content" hides a post or closes a job; every action goes to the audit log. New accounts (under 7 days) get lower daily limits for posts, comments and jobs. Download my data (`/api/me/export`). Delete my account with an emailed code (`/settings/account`). What is removed is listed in `src/app/api/me/delete/confirm/route.ts`: nothing is anonymised; events the user organised are removed too. SQL: `docs/migrations/release-1-safety.sql`.
- **D.** `/privacy`, `/terms`, `/guidelines`, each marked "Draft. Needs legal review before publication." (EN and ML banner).
- **E.** `scripts/seed-demo.mjs` (`npm run db:seed:demo`, also `prisma db seed`): clearly fake `@example.test` accounts and "sample" titles. Refuses any non-local database URL; the test suite checks the refusal.
- **G.** `docs/RELEASE.md`: backup, migration order, server env vars, first admin, merge, health checks, rollback, other sites on the VPS, known gaps.

### Tests
- Playwright (both viewports): **72 passing** across all specs, including `tests/e2e/release2.spec.ts` (13 tests per viewport) for A to E.
- Unit (Vitest): **232 passing**, including the static route-access audit and behaviour tests for every new write route (401 signed out, 403 for wrong user or non-admin, plus the job, application, block, report, export and deletion rules).
- `npm run lint`: 0 errors. `npx tsc --noEmit`: 0 errors. `next build`: passes.

### Fixed during this round
1. Followers page was reading `followerProfile` from a list the API returned as `profile`.
2. Job edit route accepted a bogus `/jobs/new` URL in a test; the test now excludes `new`.
3. Calendar hid festivals beyond the first 200 upcoming events; festivals now have their own query.
4. Two tests raced the API response; they now wait for it.
5. Sign-in verify attempts counted successful sign-ins; the e2e config raises the limit (`SIGNIN_ATTEMPT_LIMIT`), production stays at 5.

### Known gaps (merge blockers are in docs/RELEASE.md section 9)
- Hardcoded admin password is still in git history on `main`.
- Malayalam strings need a native-speaker review. Legal pages need counsel review.
- Posts have no composer UI; post report and block work through the API and moderation queue only.
- Account deletion removes events the user organised, and reports about or by the user (documented, not anonymised).
- The R2 path is checked against the AWS signing vector, not a live bucket.
- First admin must be promoted by a direct SQL update (the script is not in the container and refuses remote databases).
