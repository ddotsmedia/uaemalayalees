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
    </header>
  );
}
