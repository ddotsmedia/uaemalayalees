'use client';

import Link from 'next/link';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { KERALA_DISTRICTS } from '@/lib/constants';
import { t, tf, type Locale } from '@/lib/i18n';
import type { VisibilityLevel } from '@/lib/visibility';
import { EmirateSelect, VisibilitySelect, inputClass, splitList } from './ProfileFields';
import { Chips, cleanLinks, LANGUAGE_IDEAS, LinkFields, PhotoPicker, SKILL_IDEAS, uploadPhoto } from './ProfileExtras';
import { profilePath } from '@/lib/profile-path';

const STEPS = 4;

export default function OnboardingWizard({ locale }: { locale: Locale }) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [basics, setBasics] = useState({ name: '', headline: '', emirate: '', area: '', nativePlace: '' });
  const [work, setWork] = useState({ title: '', company: '' });
  const [skills, setSkills] = useState('');
  const [languages, setLanguages] = useState('');
  const [bio, setBio] = useState('');
  const [study, setStudy] = useState({ school: '', degree: '' });
  const [links, setLinks] = useState({ linkedin: '', website: '' });
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [openToWork, setOpenToWork] = useState(false);
  const [phone, setPhone] = useState('');
  const [vis, setVis] = useState<{ phoneVisibility: VisibilityLevel; homeDistrictVisibility: VisibilityLevel; cvVisibility: VisibilityLevel }>({
    phoneVisibility: 'ONLY_ME',
    homeDistrictVisibility: 'MEMBERS',
    cvVisibility: 'CONNECTIONS',
  });

  const basicsOk = basics.name.trim().length >= 2 && basics.emirate !== '';

  async function finish() {
    setBusy(true);
    setError('');
    try {
      const created = await fetch('/api/profiles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: basics.name.trim(),
          headline: basics.headline.trim() || undefined,
          nativePlace: basics.nativePlace || undefined,
        }),
      });
      const createdJson = await created.json();
      if (!created.ok) throw new Error(createdJson.error);

      const me = await (await fetch('/api/me')).json();
      const userId: string = me.data.id;
      const experiences = work.title.trim() && work.company.trim() ? [{ title: work.title.trim(), company: work.company.trim(), current: true }] : undefined;
      const patch = await fetch(`/api/profiles/${userId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          emirate: basics.emirate,
          area: basics.area.trim() || null,
          openToWork,
          languages: splitList(languages),
          skills: splitList(skills),
          experiences,
          educations: study.school.trim() ? [{ school: study.school.trim(), degree: study.degree.trim() || null }] : undefined,
          bio: bio.trim() || null,
          links: cleanLinks(links),
          phone: phone.trim() || undefined,
          ...vis,
        }),
      });
      const patchJson = await patch.json();
      if (!patch.ok) throw new Error(patchJson.error);

      // A failed photo must not undo the profile; it can be added again from settings.
      if (photo) await uploadPhoto(photo.blob).catch(() => null);

      router.push(`${profilePath(createdJson.data.username)}`);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : t(locale, 'onboarding.errorSave'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="container-content max-w-xl py-8">
      <h1 className="text-2xl font-semibold mb-1">{t(locale, 'onboarding.title')}</h1>
      <p className="text-sm text-text-secondary mb-6">{tf(locale, 'onboarding.step', { n: step })} · {[
        t(locale, 'onboarding.basics'),
        t(locale, 'onboarding.work'),
        t(locale, 'onboarding.skills'),
        t(locale, 'onboarding.privacy'),
      ][step - 1]}</p>

      {error && <p role="alert" className="mb-4 text-sm text-red-600">{error}</p>}

      <form
        onSubmit={e => {
          e.preventDefault();
          if (step < STEPS) {
            if (step === 1 && !basicsOk) {
              setError(t(locale, 'onboarding.needName'));
              return;
            }
            setError('');
            setStep(step + 1);
          } else {
            void finish();
          }
        }}
        className="space-y-4"
      >
        {step === 1 && (
          <>
            <PhotoPicker locale={locale} preview={photo?.url ?? ''} onPick={blob => setPhoto({ blob, url: URL.createObjectURL(blob) })} onRemove={() => setPhoto(null)} />
            <label htmlFor="ob-name" className="block text-sm font-medium">
              {t(locale, 'onboarding.name')}
              <input id="ob-name" required minLength={2} value={basics.name} onChange={e => setBasics({ ...basics, name: e.target.value })} className={inputClass} />
            </label>
            <label htmlFor="ob-headline" className="block text-sm font-medium">
              {t(locale, 'onboarding.headline')}
              <input id="ob-headline" value={basics.headline} onChange={e => setBasics({ ...basics, headline: e.target.value })} className={inputClass} />
            </label>
            <label htmlFor="ob-bio" className="block text-sm font-medium">
              {t(locale, 'editor.bio')}
              <textarea id="ob-bio" rows={3} maxLength={500} value={bio} onChange={e => setBio(e.target.value)} className={inputClass} />
            </label>
            <EmirateSelect id="ob-emirate" label={t(locale, 'onboarding.emirate')} value={basics.emirate} onChange={v => setBasics({ ...basics, emirate: v })} locale={locale} required />
            <label htmlFor="ob-area" className="block text-sm font-medium">
              {t(locale, 'onboarding.area')}
              <input id="ob-area" value={basics.area} onChange={e => setBasics({ ...basics, area: e.target.value })} className={inputClass} />
            </label>
            <label htmlFor="ob-district" className="block text-sm font-medium">
              {t(locale, 'onboarding.homeDistrict')}
              <select id="ob-district" value={basics.nativePlace} onChange={e => setBasics({ ...basics, nativePlace: e.target.value })} className={inputClass}>
                <option value="">—</option>
                {KERALA_DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            </label>
          </>
        )}

        {step === 2 && (
          <>
            <label htmlFor="ob-job" className="block text-sm font-medium">
              {t(locale, 'onboarding.jobTitle')}
              <input id="ob-job" value={work.title} onChange={e => setWork({ ...work, title: e.target.value })} className={inputClass} />
            </label>
            <label htmlFor="ob-company" className="block text-sm font-medium">
              {t(locale, 'onboarding.company')}
              <input id="ob-company" value={work.company} onChange={e => setWork({ ...work, company: e.target.value })} className={inputClass} />
            </label>
            <label htmlFor="ob-school" className="block text-sm font-medium">
              {t(locale, 'editor.school')}
              <input id="ob-school" maxLength={120} value={study.school} onChange={e => setStudy({ ...study, school: e.target.value })} className={inputClass} />
            </label>
            <label htmlFor="ob-degree" className="block text-sm font-medium">
              {t(locale, 'editor.degree')}
              <input id="ob-degree" maxLength={120} value={study.degree} onChange={e => setStudy({ ...study, degree: e.target.value })} className={inputClass} />
            </label>
            <LinkFields locale={locale} value={links} onChange={setLinks} />
          </>
        )}

        {step === 3 && (
          <>
            <label htmlFor="ob-skills" className="block text-sm font-medium">
              {t(locale, 'onboarding.skills')}
              <textarea id="ob-skills" rows={2} value={skills} onChange={e => setSkills(e.target.value)} placeholder={t(locale, 'onboarding.skillsHint')} className={inputClass} />
            </label>
            <Chips ideas={SKILL_IDEAS} value={skills} onChange={setSkills} />
            <label htmlFor="ob-languages" className="block text-sm font-medium">
              {t(locale, 'onboarding.languages')}
              <input id="ob-languages" value={languages} onChange={e => setLanguages(e.target.value)} className={inputClass} />
            </label>
            <Chips ideas={LANGUAGE_IDEAS} value={languages} onChange={setLanguages} />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={openToWork} onChange={e => setOpenToWork(e.target.checked)} />
              {t(locale, 'onboarding.openToWork')}
            </label>
          </>
        )}

        {step === 4 && (
          <>
            <label htmlFor="ob-phone" className="block text-sm font-medium">
              {t(locale, 'editor.phone')} <span className="text-text-secondary">({t(locale, 'onboarding.optional')})</span>
              <input id="ob-phone" inputMode="tel" value={phone} onChange={e => setPhone(e.target.value)} className={inputClass} />
            </label>
            <VisibilitySelect id="ob-vis-phone" label={t(locale, 'onboarding.phoneVisibility')} value={vis.phoneVisibility} onChange={v => setVis({ ...vis, phoneVisibility: v })} locale={locale} />
            <VisibilitySelect id="ob-vis-home" label={t(locale, 'onboarding.homeVisibility')} value={vis.homeDistrictVisibility} onChange={v => setVis({ ...vis, homeDistrictVisibility: v })} locale={locale} />
          </>
        )}

        <div className="flex items-center justify-between pt-2">
          {step > 1 ? (
            <button type="button" className="btn-secondary" onClick={() => setStep(step - 1)} disabled={busy}>
              {t(locale, 'onboarding.back')}
            </button>
          ) : <Link href="/" className="text-sm text-primary underline min-h-[44px] inline-flex items-center">{t(locale, 'signin.skip')}</Link>}
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? t(locale, 'onboarding.saving') : step < STEPS ? t(locale, 'onboarding.next') : t(locale, 'onboarding.finish')}
          </button>
        </div>
      </form>
    </main>
  );
}
