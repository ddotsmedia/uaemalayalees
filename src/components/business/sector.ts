import { BUSINESS_SECTORS } from '@/lib/constants';

// One colour per sector, so a category looks the same on tiles, cards and banners. White text sits on all of them.
const TONES = ['from-[#0f766e] to-[#0f3d37]', 'from-[#9d3f6b] to-[#4c1d3a]', 'from-[#b45309] to-[#5c2d05]', 'from-[#1d5a8f] to-[#0f2d4a]', 'from-[#5b4b9e] to-[#2b2355]'];

export function toneFor(slug: string): string {
  const i = BUSINESS_SECTORS.findIndex(s => s.slugs.includes(slug));
  return `bg-linear-to-br ${TONES[i] ?? TONES[0]}`;
}
