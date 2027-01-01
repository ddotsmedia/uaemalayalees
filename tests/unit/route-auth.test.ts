// Static guard: every API handler that writes, or returns private data, must check the session.
// Fails when a new route is added without a check, or when a guard is removed.
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const API_DIR = path.resolve(__dirname, '../../src/app/api');

function routeFiles(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return routeFiles(full);
    return name === 'route.ts' ? [full] : [];
  });
}

type Handler = { method: string; body: string };

function handlers(source: string): Handler[] {
  const re = /export async function (GET|POST|PUT|PATCH|DELETE)\(/g;
  const starts = [...source.matchAll(re)];
  return starts.map((m, i) => ({
    method: m[1],
    body: source.slice(m.index, i + 1 < starts.length ? starts[i + 1].index : source.length),
  }));
}

const rel = (file: string) => path.relative(API_DIR, file).split(path.sep).join('/').replace(/\/route\.ts$/, '');

// Public by design. Anything else that is a GET must contain a session check.
const PUBLIC_GET = new Set([
  'health',
  'search',
  'posts',
  'posts/[postId]',
  'posts/[postId]/comments',
  'posts/[postId]/comments/[commentId]/reactions',
  'posts/[postId]/reactions',
  'reviews',
  'businesses',
  'follow',
  'profiles',
  'groups', // public group directory
  'events', // public event and festival listing
  'jobs', // open job listing only (drafts and closed jobs are filtered)
  'jobs/[jobId]', // job detail: drafts are visible to the poster only, enforced in the route
  'feedback', // public contact form; the message goes to the staff inbox
  'invite/[code]', // invite link: validates the code and sends the visitor to sign in
  'events/[eventId]/ics', // calendar file for an event; public
  'photos/[userId]', // profile photo, as public as the profile page
]);

// Writes that need no session because they are not tied to a person.
const PUBLIC_WRITE = new Set([
  'feedback', // public contact form
  'auth/email-code', // sends a code; identical response for all emails
  'posts/[postId]/views', // anonymous views are counted; viewer comes from the session only
]);

const SESSION_CHECK = /requireUser\(|requireAdmin\(|requireModerator\(|requirePermission\(|getViewerId\(/;

describe('API route authorisation', () => {
  const files = routeFiles(API_DIR);

  it('finds the API routes', () => {
    expect(files.length).toBeGreaterThan(30);
  });

  for (const file of files) {
    const name = rel(file);
    const source = readFileSync(file, 'utf8');
    for (const h of handlers(source)) {
      if (h.method === 'GET') {
        if (PUBLIC_GET.has(name)) continue;
        it(`GET ${name} checks the session`, () => {
          expect(h.body).toMatch(SESSION_CHECK);
        });
      } else {
        if (PUBLIC_WRITE.has(name)) continue;
        it(`${h.method} ${name} checks the session`, () => {
          expect(h.body).toMatch(SESSION_CHECK);
        });
      }
    }
  }

  it('admin routes use the admin guard, never the user guard', () => {
    for (const file of files.filter(f => rel(f).startsWith('admin/'))) {
      for (const h of handlers(readFileSync(file, 'utf8'))) {
        expect(h.body, `${rel(file)} ${h.method}`).toMatch(/requireAdmin\(|requireModerator\(|requirePermission\(/);
      }
    }
  });

  it('no route takes the acting user from the body, and private reads never take it from the query', () => {
    const identityNames = 'userId|authorId|reporterId|initiatorId|followerId|recipientId|ownerId|viewerId|isAdmin|reviewerId';
    // Destructuring identity from the parsed body, or reading it from the body object
    const fromBody = new RegExp(`const \\{[^}]*\\b(${identityNames})\\b[^}]*\\} = body|body\\??\\.(${identityNames})\\b`);
    // Reading identity from the query string (allowed only on public reads of someone else's public data)
    const fromQuery = new RegExp(`searchParams\\.get\\('(${identityNames})'\\)`);
    const offenders: string[] = [];
    for (const file of files) {
      const name = rel(file);
      const source = readFileSync(file, 'utf8');
      if (fromBody.test(source)) offenders.push(`${name} (body)`);
      if (!PUBLIC_GET.has(name) && fromQuery.test(source)) offenders.push(`${name} (query)`);
    }
    expect(offenders).toEqual([]);
  });
});
