import { describe, it, expect } from 'vitest';
import { MESSAGE_MAX, isParticipant, otherParticipant, pairIds, validateBody } from '@/lib/messages';

describe('conversation pairs', () => {
  it('stores the lower id first, whichever side starts', () => {
    expect(pairIds('b', 'a')).toEqual({ userAId: 'a', userBId: 'b' });
    expect(pairIds('a', 'b')).toEqual({ userAId: 'a', userBId: 'b' });
  });
  it('finds the other participant and refuses outsiders', () => {
    const c = { userAId: 'a', userBId: 'b' };
    expect(otherParticipant(c, 'a')).toBe('b');
    expect(otherParticipant(c, 'b')).toBe('a');
    expect(isParticipant(c, 'c')).toBe(false);
  });
});

describe('message body', () => {
  it('trims and accepts text up to the limit', () => {
    expect(validateBody('  hello  ')).toEqual({ ok: true, body: 'hello' });
    expect(validateBody('x'.repeat(MESSAGE_MAX)).ok).toBe(true);
  });
  it('refuses empty, missing and over-long messages', () => {
    expect(validateBody('   ').ok).toBe(false);
    expect(validateBody(undefined).ok).toBe(false);
    expect(validateBody('x'.repeat(MESSAGE_MAX + 1)).ok).toBe(false);
  });
});
