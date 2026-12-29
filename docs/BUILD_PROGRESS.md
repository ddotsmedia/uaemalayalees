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
- Create `scripts/make-admin.mjs`-based admin only after the first sign-in, locally or on a reviewed run.

## Remaining risks (not access holes, but still open)
1. Signup/login OTP was removed; phone verification (Twilio) is still a stub. Reviews require both email and phone verified, so **reviews are blocked for everyone** until phone verification exists. Behaviour kept from the original rule.
2. Legacy profile creation still lets a user create the profile row for their own account only (fixed), but duplicate creation returns 500 instead of 409.
3. Malayalam strings need a native-speaker check.
4. Admin moderation page does not yet show reporter identity beyond the admin's own view; reporter email is no longer returned in the list (email removed from report selects).
