'use client';

import { useState } from 'react';
import { t, type Locale } from '@/lib/i18n';
import { inputClass } from '@/components/profile/ProfileFields';

// Writing help. Shown only when the server has the AI key. The text is shown back for the member to edit.
export default function AiAssist({ locale }: { locale: Locale }) {
  const [kind, setKind] = useState<'profile' | 'translate' | 'intro'>('profile');
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function run(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const res = await fetch('/api/ai/assist', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind, text: input }) });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError(data.error || t(locale, 'onboarding.errorSave'));
    setOutput(data.data.text);
  }
  return (
    <section aria-labelledby="ai-title" className="card space-y-3">
      <h2 id="ai-title" className="font-semibold">{t(locale, 'ai.title')}</h2>
      <p className="text-sm text-text-secondary">{t(locale, 'ai.notice')}</p>
      <form onSubmit={e => void run(e)} className="space-y-2">
        <label htmlFor="ai-kind" className="block text-sm font-medium">{t(locale, 'ai.kind')}
          <select id="ai-kind" value={kind} onChange={e => setKind(e.target.value as typeof kind)} className={inputClass}>
            <option value="profile">{t(locale, 'ai.kinds.profile')}</option>
            <option value="translate">{t(locale, 'ai.kinds.translate')}</option>
            <option value="intro">{t(locale, 'ai.kinds.intro')}</option>
          </select>
        </label>
        <textarea id="ai-input" required minLength={10} maxLength={1000} rows={4} value={input} onChange={e => setInput(e.target.value)} className={inputClass} aria-label={t(locale, 'ai.input')} />
        <button type="submit" disabled={busy} className="btn-secondary px-4 py-2 text-sm">{t(locale, 'ai.run')}</button>
      </form>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {output && <textarea rows={5} readOnly value={output} className={inputClass} aria-label={t(locale, 'ai.output')} />}
    </section>
  );
}
