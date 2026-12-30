'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { profilePath } from '@/lib/profile-path';

type GroupPost = { id: string; content: string; createdAt: string; author: { personalProfile: { name: string; username: string } | null } };
type Request = { userId: string; user: { personalProfile: { name: string; username: string } | null } };

// Posts for active members, a composer, and (for the owner) the join requests waiting for a decision.
export default function GroupPosts({ groupId, isMember, canManage }: { groupId: string; isMember: boolean; canManage: boolean }) {
  const [posts, setPosts] = useState<GroupPost[]>([]);
  const [requests, setRequests] = useState<Request[]>([]);
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('');

  async function load() {
    if (isMember) {
      const r = await fetch(`/api/groups/${groupId}/posts`, { cache: 'no-store' });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.success) setPosts(d.data);
    }
    if (canManage) {
      const r = await fetch(`/api/groups/${groupId}/requests`, { cache: 'no-store' });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.success) setRequests(d.data);
    }
  }
  useEffect(() => { void load(); }, [groupId, isMember, canManage]); // eslint-disable-line react-hooks/exhaustive-deps

  async function publish(e: React.FormEvent) {
    e.preventDefault();
    const r = await fetch('/api/posts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content: text.trim(), groupId }) });
    const d = await r.json().catch(() => ({}));
    setMsg(r.ok ? 'Posted to the group.' : (d.error ?? 'Could not post.'));
    if (r.ok) { setText(''); void load(); }
  }

  async function decide(userId: string, decision: 'approve' | 'decline') {
    await fetch(`/api/groups/${groupId}/requests`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId, decision }) });
    void load();
  }

  return (
    <section aria-labelledby="group-posts" className="space-y-4">
      {canManage && requests.length > 0 && (
        <div className="card space-y-2">
          <h2 className="font-semibold">Join requests</h2>
          <ul className="space-y-2 text-sm">
            {requests.map(r => (
              <li key={r.userId} className="flex flex-wrap items-center justify-between gap-2">
                <span>{r.user.personalProfile?.name ?? '—'}</span>
                <span className="flex gap-2">
                  <button type="button" className="btn-primary px-3 py-1 text-sm" onClick={() => void decide(r.userId, 'approve')}>Approve</button>
                  <button type="button" className="btn-secondary px-3 py-1 text-sm" onClick={() => void decide(r.userId, 'decline')}>Decline</button>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <h2 id="group-posts" className="text-lg font-semibold">Group posts</h2>
      {!isMember && <p className="text-sm text-text-secondary">Join the group to see and write posts.</p>}
      {isMember && (
        <form onSubmit={e => void publish(e)} className="card space-y-2">
          <label htmlFor="gp-text" className="sr-only">Write to the group</label>
          <textarea id="gp-text" required maxLength={500} rows={3} value={text} onChange={e => setText(e.target.value)} className="input w-full" placeholder="Share something with the group" />
          <button type="submit" className="btn-primary px-4 py-2 text-sm" disabled={!text.trim()}>Post</button>
          {msg && <p role="status" className="text-sm">{msg}</p>}
        </form>
      )}
      <ul className="space-y-3">
        {posts.map(p => (
          <li key={p.id} className="card text-sm">
            {p.author.personalProfile && <Link href={profilePath(p.author.personalProfile.username)} className="font-semibold text-primary">{p.author.personalProfile.name}</Link>}
            <p className="mt-1 whitespace-pre-line">{p.content}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
