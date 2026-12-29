# UAE Malayalees - Release 1 build progress

Branch: `release-1` (created from `main`, which equals `origin/main` at clone time; 0 ahead / 0 behind).
Working tree at start: clean. Nothing has been pushed, merged, deployed, or connected to any server.

## Step 0 - Audit (done)

### Repo facts
- Next.js 15 (App Router) + React 19 RC, TypeScript strict, Tailwind 4, Prisma 6 on PostgreSQL, Redis (ioredis).
- Lockfile: `package-lock.json` (npm). No yarn/pnpm lock.
- Source lives under `src/` (not root `app/`). Middleware: `src/middleware.ts` (CORS + security headers only, no auth).
- `Dockerfile` (node 22 alpine, standalone output) and `docker-compose.prod.yml` (app + redis, host Postgres).
- CI: `.github/workflows/deploy.yml` only. Runs on push to `main`: builds image to GHCR and deploys to a VPS over SSH. **Not modified.**
- `.env.example` lists DATABASE_URL, REDIS_URL, NEXTAUTH_URL/SECRET, Resend, Twilio, R2, VERCEL_ENV.

### Auth as it exists today (kept, per instructions)
- Email + phone OTP signup/verify: `src/app/api/auth/signup`, `src/app/api/auth/verify-otp`. OTP stored in Redis. **OTP is not sent anywhere; it is console.logged.** Resend/Twilio are stubs.
- Mobile login `src/app/api/mobile/auth/login`: checks email+phone+verified flags, returns an unsigned base64 "token" and a refresh token row. No OTP check (TODO in code).
- Admin login `src/app/api/admin/login`: **hardcoded credentials `admin` / `admin@123` in source** (also in git history). Flagged as a security issue; not changed in this release because the instruction was to keep existing sign-in methods. Recommend removing before any public launch.
- `next-auth` v4 is installed but not wired: `src/app/api/auth/session/route.ts` returns `null` (stub). No `[...nextauth]` route exists.
- Prisma `Account` and `Session` models exist for NextAuth but are unused.

### Other findings
- `tsconfig.json` lists `jest` and `@testing-library/jest-dom` types, which are not installed -> `tsc` fails (TS2688 x2).
- `next lint`: 4 errors, 82 warnings. Errors: unescaped apostrophes in `src/app/not-found.tsx`, `prefer-const` in `src/lib/prisma.ts`.
- `next.config.ts` sets `typescript.ignoreBuildErrors` and `eslint.ignoreDuringBuilds`, so the build hides these.
- `tests/posts.test.ts` imports `vitest`, which is not installed; all its tests are `expect(true).toBe(true)` placeholders.
- `.gitignore` ignores `prisma/migrations/`; the project uses `prisma db push` (CLAUDE.md).
- Remote branches not merged: `origin/upgrade/stack-2026-12` (Next 16.5.1 + React 19.3 upgrade, 1 commit) and a dependabot branch. Left untouched.
- No better-auth or drizzle code or dependencies exist in this repo. Nothing to revert.
- Existing models reusable for the brief: `PersonalProfile` (= Profile), `Follow`, `Connection`, `Report`, `AuditLog`, `Notification`, `Post`. Missing: Skill, Experience, Education, Group, Membership, Event, Rsvp, Job, Application, Block, ModerationAction.

### Baseline results (before any change)
| Check | Result |
|---|---|
| `prisma generate` | pass |
| `tsc --noEmit` | FAIL: 2 errors (missing jest type packages) |
| `next lint` | FAIL: 4 errors, 82 warnings |
| `next build` | PASS (only because TS/ESLint errors are ignored; Redis not running locally so ioredis logs noise) |

All commands ran with `DATABASE_URL=postgresql://localhost:5432/uaemalayalees_local` set in the shell only. No `.env` file was written. The production PostgreSQL was never contacted.

## Choices made (log)
1. Branch `release-1` created locally from `main`. Commits are local only.
2. `docs/BUILD_PROGRESS.md` is the progress file; it is committed.
3. Existing OTP and mobile sign-in are kept as-is. NextAuth email code and Google are the Step 2 work item (see checklist).
4. Admin hardcoded credentials are reported, not removed (instruction: keep existing sign-in).

## Checklist

### Step 1 - Foundation
- [ ] Fix `tsc` errors (tsconfig types)
- [ ] Fix `lint` errors
- [ ] Remove build-error ignore flags from `next.config.ts`; build still passes
- [ ] English/Malayalam toggle (`messages/en.json`, `messages/ml.json`), saved per user, Malayalam font
- [ ] Rate limits on auth and posting routes
- [ ] Vitest unit tests (replace placeholder tests)
- [ ] Playwright setup
- [ ] `.github/workflows/ci.yml` on pull requests: lint, types, tests, build (deploy job unchanged)

### Step 2 - Accounts and profile
- [ ] NextAuth email code + Google (keep OTP sign-in)
- [ ] Onboarding
- [ ] Profile: photo, headline, emirate, area, home district (optional), work, education, skills, languages, open-to-work
- [ ] CV upload (PDF, 5 MB max, private)
- [ ] Visibility per field (everyone / members / connections / only me) for phone, home district, CV, enforced server-side
- [ ] Profile strength
- [ ] Follow and connection requests (APIs exist; UI and visibility checks to verify)

### Step 3 - Community and events
- [ ] Emirate pages
- [ ] Groups: join / leave
- [ ] Events, RSVP, festival calendar

### Step 4 - Jobs
- [ ] Post, list, filter by emirate
- [ ] Apply
- [ ] Status DRAFT / OPEN / CLOSED; only the owner edits

### Step 5 - Safety
- [ ] Report, block
- [ ] Admin moderation queue with audit log
- [ ] Scam warning on unverified posts
- [ ] Spam limits for new accounts
- [ ] Data export
- [ ] Account deletion with confirmation
- [ ] Never collect Emirates ID or visa numbers (verified by grep)

### Step 6 - Verify
- [ ] Seed clearly fake sample data (local only)
- [ ] Playwright: sign-up, profile privacy, RSVP, apply, report and remove
- [ ] Playwright at 390px and 1280px, both languages
- [ ] Lint, tsc, tests, build pass
