'use client';

import { useState } from 'react';
import { t, tf, type Locale } from '@/lib/i18n';
import { profileStrength } from '@/lib/profile-strength';
import type { VisibilityLevel } from '@/lib/visibility';
import { EmirateSelect, VisibilitySelect, inputClass, splitList } from './ProfileFields';
import { KERALA_DISTRICTS } from '@/lib/constants';

export type EditorInitial = {
  userId: string;
  name: string;
  headline: string;
  bio: string;
  photoUrl: string;
  nativePlace: string;
  emirate: string;
  area: string;
  languages: string[];
  openToWork: boolean;
  phone: string;
  phoneVisibility: VisibilityLevel;
  homeDistrictVisibility: VisibilityLevel;
  cvVisibility: VisibilityLevel;
  cvFileName: string | null;
  cvUploadEnabled: boolean;
  experiences: Array<{ title: string; company: string; startYear: number | null; endYear: number | null; current: boolean }>;
  educations: Array<{ school: string; degree: string; startYear: number | null; endYear: number | null }>;
  skills: string[];
};

type Row = Record<string, string | number | boolean | null>;

export default function ProfileEditor({ locale, initial }: { locale: Locale; initial: EditorInitial }) {
  const [form, setForm] = useState(initial);
  const [experiences, setExperiences] = useState(initial.experiences);
  const [educations, setEducations] = useState(initial.educations);
  const [skillsText, setSkillsText] = useState(initial.skills.join(', '));
  const [languagesText, setLanguagesText] = useState(initial.languages.join(', '));
  const [cvFileName, setCvFileName] = useState(initial.cvFileName);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const skills = splitList(skillsText);
  const languages = splitList(languagesText);
  const strength = profileStrength({
    photoUrl: form.photoUrl || null,
    headline: form.headline || null,
    emirate: form.emirate || null,
    area: form.area || null,
    experienceCount: experiences.filter(e => e.title && e.company).length,
    educationCount: educations.filter(e => e.school).length,
    skillCount: skills.length,
    languageCount: languages.length,
  });
  const missingLabels = strength.missing.join(', ');

  function setField<K extends keyof EditorInitial>(key: K, value: EditorInitial[K]) {
    setForm(prev => ({ ...prev, [key]: value }));
  }

  function updateRow<T extends Row>(list: T[], setList: (rows: T[]) => void, index: number, key: keyof T, value: T[keyof T]) {
    setList(list.map((row, i) => (i === index ? { ...row, [key]: value } : row)));
  }

  async function save() {
    setBusy(true);
    setStatus('');
    setError('');
    try {
      const res = await fetch(`/api/profiles/${form.userId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name,
          headline: form.headline || null,
          bio: form.bio || null,
          photoUrl: form.photoUrl || null,
          nativePlace: form.nativePlace || null,
          emirate: form.emirate || null,
          area: form.area || null,
          languages,
          openToWork: form.openToWork,
          phone: form.phone || null,
          phoneVisibility: form.phoneVisibility,
          homeDistrictVisibility: form.homeDistrictVisibility,
          cvVisibility: form.cvVisibility,
          experiences: experiences.filter(e => e.title && e.company).map(e => ({ ...e, startYear: e.startYear || null, endYear: e.endYear || null })),
          educations: educations.filter(e => e.school).map(e => ({ ...e, degree: e.degree || null, startYear: e.startYear || null, endYear: e.endYear || null })),
          skills,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t(locale, 'onboarding.errorSave'));
      setStatus(t(locale, 'editor.saved'));
    } catch (e) {
      setError(e instanceof Error ? e.message : t(locale, 'onboarding.errorSave'));
    } finally {
      setBusy(false);
    }
  }

  async function uploadCv(file: File) {
    setError('');
    const body = new FormData();
    body.append('cv', file);
    const res = await fetch(`/api/profiles/${form.userId}/cv`, { method: 'POST', body });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || t(locale, 'onboarding.errorSave'));
      return;
    }
    setCvFileName(data.data.fileName);
    setStatus(t(locale, 'editor.cvSaved'));
  }

  async function removeCv() {
    const res = await fetch(`/api/profiles/${form.userId}/cv`, { method: 'DELETE' });
    if (res.ok) setCvFileName(null);
  }

  return (
    <main className="container-content max-w-2xl py-8 space-y-8">
      <header>
        <h1 className="text-2xl font-semibold">{t(locale, 'editor.title')}</h1>
        <p className="text-sm text-text-secondary">
          {tf(locale, 'editor.strength', { score: strength.score })}
          {strength.missing.length > 0 && ` · ${tf(locale, 'editor.missing', { items: missingLabels })}`}
        </p>
      </header>

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {status && <p role="status" className="text-sm text-text-secondary">{status}</p>}

      <section className="space-y-4" aria-label={t(locale, 'editor.basicsSection')}>
        <label htmlFor="pe-name" className="block text-sm font-medium">
          {t(locale, 'onboarding.name')}
          <input id="pe-name" required minLength={2} value={form.name} onChange={e => setField('name', e.target.value)} className={inputClass} />
        </label>
        <label htmlFor="pe-headline" className="block text-sm font-medium">
          {t(locale, 'onboarding.headline')}
          <input id="pe-headline" value={form.headline} onChange={e => setField('headline', e.target.value)} className={inputClass} />
        </label>
        <label htmlFor="pe-bio" className="block text-sm font-medium">
          {t(locale, 'editor.bio')}
          <textarea id="pe-bio" rows={3} value={form.bio} onChange={e => setField('bio', e.target.value)} className={inputClass} />
        </label>
        <label htmlFor="pe-photo" className="block text-sm font-medium">
          {t(locale, 'editor.photo')}
          <input id="pe-photo" type="url" value={form.photoUrl} onChange={e => setField('photoUrl', e.target.value)} className={inputClass} />
        </label>
        <EmirateSelect id="pe-emirate" label={t(locale, 'onboarding.emirate')} value={form.emirate} onChange={v => setField('emirate', v)} locale={locale} />
        <label htmlFor="pe-area" className="block text-sm font-medium">
          {t(locale, 'onboarding.area')}
          <input id="pe-area" value={form.area} onChange={e => setField('area', e.target.value)} className={inputClass} />
        </label>
        <label htmlFor="pe-district" className="block text-sm font-medium">
          {t(locale, 'onboarding.homeDistrict')}
          <select id="pe-district" value={form.nativePlace} onChange={e => setField('nativePlace', e.target.value)} className={inputClass}>
            <option value="">—</option>
            {KERALA_DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
        </label>
        <label htmlFor="pe-languages" className="block text-sm font-medium">
          {t(locale, 'onboarding.languages')}
          <input id="pe-languages" value={languagesText} onChange={e => setLanguagesText(e.target.value)} className={inputClass} />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.openToWork} onChange={e => setField('openToWork', e.target.checked)} />
          {t(locale, 'onboarding.openToWork')}
        </label>
      </section>

      <section className="space-y-4" aria-label={t(locale, 'editor.privacySection')}>
        <label htmlFor="pe-phone" className="block text-sm font-medium">
          {t(locale, 'editor.phone')}
          <input id="pe-phone" inputMode="tel" value={form.phone} onChange={e => setField('phone', e.target.value)} className={inputClass} />
        </label>
        <VisibilitySelect id="pe-vis-phone" label={t(locale, 'onboarding.phoneVisibility')} value={form.phoneVisibility} onChange={v => setField('phoneVisibility', v)} locale={locale} />
        <VisibilitySelect id="pe-vis-home" label={t(locale, 'onboarding.homeVisibility')} value={form.homeDistrictVisibility} onChange={v => setField('homeDistrictVisibility', v)} locale={locale} />
        <VisibilitySelect id="pe-vis-cv" label={t(locale, 'onboarding.cvVisibility')} value={form.cvVisibility} onChange={v => setField('cvVisibility', v)} locale={locale} />
      </section>

      <section className="space-y-3" aria-label={t(locale, 'editor.workSection')}>
        <h2 className="font-semibold">{t(locale, 'editor.workSection')}</h2>
        {experiences.map((exp, i) => (
          <div key={i} className="card space-y-2">
            <label className="block text-sm">{t(locale, 'onboarding.jobTitle')}
              <input aria-label={`${t(locale, 'onboarding.jobTitle')} ${i + 1}`} value={exp.title} onChange={e => updateRow(experiences, setExperiences, i, 'title', e.target.value)} className={inputClass} />
            </label>
            <label className="block text-sm">{t(locale, 'onboarding.company')}
              <input aria-label={`${t(locale, 'onboarding.company')} ${i + 1}`} value={exp.company} onChange={e => updateRow(experiences, setExperiences, i, 'company', e.target.value)} className={inputClass} />
            </label>
            <button type="button" className="text-sm text-red-600" onClick={() => setExperiences(experiences.filter((_, j) => j !== i))}>{t(locale, 'editor.remove')}</button>
          </div>
        ))}
        <button type="button" className="btn-secondary" onClick={() => setExperiences([...experiences, { title: '', company: '', startYear: null, endYear: null, current: false }])}>
          {t(locale, 'editor.addExperience')}
        </button>
      </section>

      <section className="space-y-3" aria-label={t(locale, 'editor.educationSection')}>
        <h2 className="font-semibold">{t(locale, 'editor.educationSection')}</h2>
        {educations.map((edu, i) => (
          <div key={i} className="card space-y-2">
            <label className="block text-sm">{t(locale, 'editor.school')}
              <input aria-label={`${t(locale, 'editor.school')} ${i + 1}`} value={edu.school} onChange={e => updateRow(educations, setEducations, i, 'school', e.target.value)} className={inputClass} />
            </label>
            <label className="block text-sm">{t(locale, 'editor.degree')}
              <input value={edu.degree} onChange={e => updateRow(educations, setEducations, i, 'degree', e.target.value)} className={inputClass} />
            </label>
            <button type="button" className="text-sm text-red-600" onClick={() => setEducations(educations.filter((_, j) => j !== i))}>{t(locale, 'editor.remove')}</button>
          </div>
        ))}
        <button type="button" className="btn-secondary" onClick={() => setEducations([...educations, { school: '', degree: '', startYear: null, endYear: null }])}>
          {t(locale, 'editor.addEducation')}
        </button>
      </section>

      <section className="space-y-2">
        <label htmlFor="pe-skills" className="block text-sm font-medium">
          {t(locale, 'editor.skills')}
          <textarea id="pe-skills" rows={2} value={skillsText} onChange={e => setSkillsText(e.target.value)} placeholder={t(locale, 'onboarding.skillsHint')} className={inputClass} />
        </label>
      </section>

      <section className="space-y-2" aria-label="CV">
        <h2 className="font-semibold">{t(locale, 'editor.cvTitle')}</h2>
        <p className="text-sm text-text-secondary">{cvFileName ?? t(locale, 'editor.cvNone')}</p>
        {initial.cvUploadEnabled ? (
          <div className="flex flex-wrap items-center gap-3">
            <input type="file" accept="application/pdf,.pdf" aria-label={t(locale, 'editor.cvUpload')} onChange={e => { const f = e.target.files?.[0]; if (f) void uploadCv(f); }} className="text-sm" />
            {cvFileName && <button type="button" className="text-sm text-red-600" onClick={() => void removeCv()}>{t(locale, 'editor.cvRemove')}</button>}
          </div>
        ) : (
          <p className="text-sm text-text-secondary">{t(locale, 'editor.cvDisabled')}</p>
        )}
      </section>

      <div className="sticky bottom-0 bg-bg py-3">
        <button type="button" className="btn-primary w-full" disabled={busy} onClick={() => void save()}>
          {busy ? t(locale, 'onboarding.saving') : t(locale, 'editor.save')}
        </button>
      </div>
    </main>
  );
}
