'use client';

import { useState } from 'react';
import { signIn } from 'next-auth/react';

export default function AdminLoginForm() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const res = await signIn('admin-password', { username, password, redirect: false });
    if (res?.ok && !res.error) return window.location.assign('/admin');
    setBusy(false);
    setError('Username or password is not correct. After several tries, wait 15 minutes.');
  }

  return (
    <form onSubmit={e => void submit(e)} className="space-y-3">
      <label className="block text-sm font-medium">Username
        <input value={username} onChange={e => setUsername(e.target.value)} required autoComplete="username" autoCapitalize="none" className="input mt-1 w-full" />
      </label>
      <label className="block text-sm font-medium">Password
        <input type="password" value={password} onChange={e => setPassword(e.target.value)} required autoComplete="current-password" className="input mt-1 w-full" />
      </label>
      {error && <p role="alert" className="rounded-lg bg-warning-bg p-3 text-sm text-warning-text">{error}</p>}
      <button type="submit" disabled={busy} className="btn-primary min-h-[48px] w-full">{busy ? 'Signing in…' : 'Sign in'}</button>
    </form>
  );
}
