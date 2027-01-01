'use client';

import { t, type Locale } from '@/lib/i18n';
import { inputClass, splitList } from './ProfileFields';

export const SKILL_IDEAS = ['Accounting', 'Nursing', 'Sales', 'Driving', 'IT support', 'Engineering', 'Teaching', 'HR', 'Marketing', 'Cooking', 'Excel', 'Customer service'];
export const LANGUAGE_IDEAS = ['Malayalam', 'English', 'Arabic', 'Hindi', 'Tamil', 'Urdu'];

// Tap a suggestion to add it to a comma separated list.
export function Chips({ ideas, value, onChange }: { ideas: string[]; value: string; onChange: (v: string) => void }) {
  const chosen = splitList(value);
  const has = (x: string) => chosen.some(c => c.toLowerCase() === x.toLowerCase());
  return (
    <div className="flex flex-wrap gap-2">
      {ideas.filter(x => !has(x)).map(x => (
        <button key={x} type="button" className="badge min-h-[36px]" onClick={() => onChange([...chosen, x].join(', '))}>+ {x}</button>
      ))}
    </div>
  );
}

// Crops to a centred square of 400px and returns a JPEG. Re-drawing also removes location data from the file.
export async function squareJpeg(file: File): Promise<Blob> {
  const image = await createImageBitmap(file);
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 400;
  canvas.getContext('2d')!.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 400, 400);
  return new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('photo'))), 'image/jpeg', 0.85));
}

export async function uploadPhoto(blob: Blob): Promise<string | null> {
  const res = await fetch('/api/me/photo', { method: 'PUT', headers: { 'Content-Type': 'image/jpeg' }, body: blob });
  const body = await res.json().catch(() => ({}));
  return res.ok ? body.data.photoUrl : null;
}

export function PhotoPicker({ locale, preview, onPick, onRemove }: { locale: Locale; preview: string; onPick: (b: Blob) => void; onRemove: () => void }) {
  return (
    <div className="flex items-center gap-4">
      <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border border-border bg-bg-secondary">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {preview ? <img src={preview} alt="" className="h-full w-full object-cover" /> : <span className="text-3xl">👤</span>}
      </div>
      <div className="space-y-2 text-sm">
        <label className="btn-secondary inline-flex min-h-[44px] cursor-pointer items-center px-4">
          {t(locale, 'editor.choosePhoto')}
          <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={async e => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) await squareJpeg(file).then(onPick).catch(() => undefined);
          }} />
        </label>
        {preview && <button type="button" className="block text-text-secondary underline" onClick={onRemove}>{t(locale, 'editor.remove')}</button>}
      </div>
    </div>
  );
}

export type Links = { linkedin: string; website: string };

// Only web addresses are kept; "linkedin.com/in/x" is accepted and gets https://.
export function cleanLinks(links: Links): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, raw] of Object.entries(links)) {
    const v = raw.trim();
    if (v) out[key] = /^https?:\/\//i.test(v) ? v : `https://${v}`;
  }
  return out;
}

export function LinkFields({ locale, value, onChange }: { locale: Locale; value: Links; onChange: (v: Links) => void }) {
  return (
    <>
      {(['linkedin', 'website'] as const).map(k => (
        <label key={k} htmlFor={`ln-${k}`} className="block text-sm font-medium">
          {t(locale, `editor.${k}`)}
          <input id={`ln-${k}`} inputMode="url" maxLength={280} value={value[k]} onChange={e => onChange({ ...value, [k]: e.target.value })} className={inputClass} />
        </label>
      ))}
    </>
  );
}
