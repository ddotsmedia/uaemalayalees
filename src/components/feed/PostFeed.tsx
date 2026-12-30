'use client';

import { Fragment, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { t, type Locale } from '@/lib/i18n';
import { profilePath } from '@/lib/profile-path';

type FeedPoll = { id: string; closesAt: string; options: Array<{ id: string; text: string; _count: { votes: number } }>; votes: Array<{ optionId: string }> };
type FeedPost = {
  id: string; content: string; createdAt: string; connectionPost: boolean; commentCount: number; reactionCount: number;
  author: { personalProfile: { name: string; username: string; verified: boolean } | null };
  poll: FeedPoll | null;
};

// Renders #hashtags as links to topic pages.
function Content({ text }: { text: string }) {
  const parts = text.split(/(#[\p{L}\p{M}\p{N}_]{2,40})/u);
  return (
    <p className="mt-2 whitespace-pre-line text-sm">
      {parts.map((p, i) => (p.startsWith('#') && p.length > 2
        ? <Link key={i} href={`/topics/${p.slice(1).toLowerCase()}`} className="text-primary underline">{p}</Link>
        : <Fragment key={i}>{p}</Fragment>))}
    </p>
  );
}

function PollBox({ locale, poll, onVoted }: { locale: Locale; poll: FeedPoll; onVoted: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const closed = new Date(poll.closesAt).getTime() <= Date.now();
  const mine = poll.votes[0]?.optionId;
  const total = poll.options.reduce((n, o) => n + o._count.votes, 0);
  async function vote(optionId: string) {
    setBusy(true);
    setError('');
    const res = await fetch(`/api/polls/${poll.id}/vote`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ optionId }) });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError(data.error || t(locale, 'onboarding.errorSave'));
    onVoted();
  }
  return (
    <div className="mt-3 space-y-2">
      {poll.options.map(o => {
        const pct = total ? Math.round((o._count.votes / total) * 100) : 0;
        const canVote = !mine && !closed;
        return (
          <div key={o.id} className="text-sm">
            {canVote ? (
              <button type="button" disabled={busy} onClick={() => void vote(o.id)} className="btn-secondary w-full justify-start px-3 py-2 text-left">{o.text}</button>
            ) : (
              <div className="rounded-lg border border-border px-3 py-2">
                <div className="flex justify-between"><span className={mine === o.id ? 'font-semibold' : ''}>{o.text}{mine === o.id ? ' ✓' : ''}</span><span>{pct}%</span></div>
                <div className="mt-1 h-1.5 rounded bg-bg-secondary"><div className="h-1.5 rounded bg-primary" style={{ width: `${pct}%` }} /></div>
              </div>
            )}
          </div>
        );
      })}
      <p className="text-xs text-text-secondary">{closed ? t(locale, 'feed.pollClosed') : t(locale, 'feed.pollOpen')} · {total}</p>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </div>
  );
}

function SaveButton({ locale, postId }: { locale: Locale; postId: string }) {
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  async function toggle() {
    setBusy(true);
    const res = await fetch(`/api/posts/${postId}/save`, { method: saved ? 'DELETE' : 'POST' });
    setBusy(false);
    if (res.ok) setSaved(!saved);
  }
  return <button type="button" disabled={busy} onClick={() => void toggle()} className="text-xs text-primary underline">{saved ? t(locale, 'feed.unsave') : t(locale, 'feed.save')}</button>;
}

// Posts from the people I follow and my connections. Ranked by default; "Latest" shows newest first.
export default function PostFeed() {
  const [locale, setLocale] = useState<Locale>('en');
  const [sort, setSort] = useState<'ranked' | 'latest'>('ranked');
  const [posts, setPosts] = useState<FeedPost[] | null>(null);

  useEffect(() => {
    setLocale(document.documentElement.lang === 'ml' ? 'ml' : 'en');
  }, []);

  const load = useCallback(async () => {
    const res = await fetch(`/api/posts/feed?sort=${sort}&limit=20`, { cache: 'no-store' });
    const data = await res.json().catch(() => ({}));
    setPosts(res.ok && data.success ? data.data : []);
  }, [sort]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const onRefresh = () => void load();
    window.addEventListener('feed:refresh', onRefresh);
    return () => window.removeEventListener('feed:refresh', onRefresh);
  }, [load]);

  return (
    <section aria-labelledby="feed-posts" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="feed-posts" className="text-lg font-semibold text-deep">{t(locale, 'feed.posts')}</h2>
        <div role="group" aria-label={t(locale, 'feed.sortLabel')} className="flex gap-2 text-sm">
          <button type="button" aria-pressed={sort === 'ranked'} onClick={() => setSort('ranked')} className={sort === 'ranked' ? 'btn-primary px-3 py-1.5' : 'btn-secondary px-3 py-1.5'}>{t(locale, 'feed.ranked')}</button>
          <button type="button" aria-pressed={sort === 'latest'} onClick={() => setSort('latest')} className={sort === 'latest' ? 'btn-primary px-3 py-1.5' : 'btn-secondary px-3 py-1.5'}>{t(locale, 'feed.latest')}</button>
        </div>
      </div>
      {posts === null && <p className="text-sm text-text-secondary">{t(locale, 'feed.loading')}</p>}
      {posts && posts.length === 0 && <p className="text-sm text-text-secondary">{t(locale, 'feed.noPosts')}</p>}
      <ul className="space-y-4">
        {posts?.map(p => (
          <li key={p.id} className="card space-y-1">
            {p.author.personalProfile && (
              <Link href={profilePath(p.author.personalProfile.username)} className="font-semibold text-primary">{p.author.personalProfile.name}</Link>
            )}
            <p className="text-xs text-text-secondary">
              {new Date(p.createdAt).toLocaleDateString(locale === 'ml' ? 'ml-IN' : 'en-GB')}
              {p.connectionPost && <span className="ml-2 badge">{t(locale, 'feed.connection')}</span>}
            </p>
            <Content text={p.content} />
            {p.poll && <PollBox locale={locale} poll={p.poll} onVoted={() => void load()} />}
            <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-text-secondary">
              <span>{p.reactionCount} · {p.commentCount}</span>
              <SaveButton locale={locale} postId={p.id} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
