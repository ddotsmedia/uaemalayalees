'use client';

import { signOut } from 'next-auth/react';

export default function AdminHeader() {
  return (
    <header className="sticky top-0 z-10 border-b border-border bg-bg-secondary">
      <div className="container-content flex items-center justify-between py-3">
        <h1 className="text-xl font-bold text-primary">Admin</h1>
        <button type="button" onClick={() => signOut({ callbackUrl: '/' })} className="btn-primary px-4 py-2 text-sm">
          Sign out
        </button>
      </div>
    </header>
  );
}
