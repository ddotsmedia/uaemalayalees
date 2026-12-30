'use client';

import { signOut } from 'next-auth/react';

export default function AdminHeader() {
  return (
    <header className="border-b border-border bg-bg-secondary sticky top-0 z-10">
      <div className="container-content py-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-primary">Admin Panel</h1>
        <button
          type="button"
          onClick={() => signOut({ callbackUrl: '/' })}
          className="btn-primary py-2 px-4 text-sm"
        >
          Sign out
        </button>
      </div>
      <nav aria-label="Admin" className="container-content flex flex-wrap gap-2 pb-3 text-sm">
        <a href="/admin/moderation" className="underline">Moderation</a>
        <a href="/admin/analytics" className="underline">Analytics</a>
        <a href="/admin/festivals" className="underline">Festivals</a>
        <a href="/admin/members" className="underline">Members</a>
        <a href="/admin/directory" className="underline">Directory</a>
      </nav>
    </header>
  );
}
