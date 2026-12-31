import { prisma } from '@/lib/db';

// The blocked-word rule that applies to this text, if any. REJECT wins over HOLD.
export async function blockedWordAction(text: string): Promise<'REJECT' | 'HOLD' | null> {
  const terms = await prisma.blockedTerm.findMany({ select: { term: true, action: true }, take: 500 });
  const lowered = text.toLowerCase();
  const hits = terms.filter(t => lowered.includes(t.term));
  if (hits.some(h => h.action === 'REJECT')) return 'REJECT';
  if (hits.length) return 'HOLD';
  return null;
}

export const BLOCKED_TEXT_MESSAGE = 'This text contains a word that is not allowed';
