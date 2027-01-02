'use client';

import Link from 'next/link';
import { signOut } from 'next-auth/react';

export default function AdminHeader() {
  return (
    <header className="sticky top-0 z-10 border-b border-border bg-bg-secondary">
      <div className="container-content flex items-center justify-between py-3">
        <h1 className="text-xl font-bold text-primary">UAE Malayalees Admin</h1>
        <div className="flex items-center gap-2">
          <Link href="/" className="btn-secondary px-4 py-2 text-sm">View site</Link>
          <button type="button" onClick={() => signOut({ callbackUrl: '/admin-login' })} className="btn-primary px-4 py-2 text-sm">
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}
