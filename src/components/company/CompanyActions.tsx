'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { profilePath } from '@/lib/profile-path';

type Update = { id: string; body: string; createdAt: string; author: { personalProfile: { name: string; username: string } | null } };
type Data = { name: string; followers: number; following: boolean; updates: Update[] };

// Follow button, follower count, updates, and a composer for people who list work at the company.
export default function CompanyActions({ slug }: { slug: string }) {
  const [data, setData] = useState<Data | null>(null);
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('');

  async function load() {
    const r = await fetch(`/api/companies/${slug}`, { cache: 'no-store' });
    const d = await r.json().catch(() => ({}));
    if (r.ok && d.success) setData(d.data);
  }
  useEffect(() => { void load(); }, [slug]); // eslint-disable-line react-hooks/exhaustive-deps

  async function follow() {
    if (!data) return;
    await fetch(`/api/companies/${slug}/follow`, { method: data.following ? 'DELETE' : 'POST' });
    void load();
  }

  async function post(e: React.FormEvent) {
    e.preventDefault();
    const r = await fetch(`/api/companies/${slug}/updates`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ body: text }) });
    const d = await r.json().catch(() => ({}));
    setMsg(r.ok ? 'Update posted.' : (d.error ?? 'Could not post.'));
    if (r.ok) { setText(''); void load(); }
  }

  if (!data) return null;
  return (
    <section aria-labelledby="company-updates" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-text-secondary">{data.followers} following this company</p>
        <button type="button" onClick={() => void follow()} className={data.following ? 'btn-secondary px-4 py-2 text-sm' : 'btn-primary px-4 py-2 text-sm'}>
          {data.following ? 'Unfollow' : 'Follow'}
        </button>
      </div>
      <h2 id="company-updates" className="text-lg font-semibold">Updates</h2>
      <form onSubmit={e => void post(e)} className="card space-y-2">
        <label htmlFor="cu-text" className="sr-only">Post an update</label>
        <textarea id="cu-text" required minLength={10} maxLength={1000} rows={3} value={text} onChange={e => setText(e.target.value)} className="input w-full" placeholder="Share news for people who follow this company" />
        <button type="submit" className="btn-secondary px-4 py-2 text-sm" disabled={text.trim().length < 10}>Post update</button>
        {msg && <p role="status" className="text-sm">{msg}</p>}
      </form>
      {data.updates.length === 0 && <p className="text-sm text-text-secondary">No updates yet.</p>}
      <ul className="space-y-3">
        {data.updates.map(u => (
          <li key={u.id} className="card text-sm">
            {u.author.personalProfile && <Link href={profilePath(u.author.personalProfile.username)} className="font-semibold text-primary">{u.author.personalProfile.name}</Link>}
            <p className="mt-1 whitespace-pre-line">{u.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
