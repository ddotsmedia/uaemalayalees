import { describe, it, expect } from 'vitest';

// The same patterns the post route uses to read hashtags and mentions.
const TAG = /#([\p{L}\p{M}\p{N}_]{2,40})/gu;
const MENTION = /@([A-Za-z0-9_.]{3,30})/g;

describe('hashtags and mentions in posts', () => {
  it('reads unique lowercase hashtags, including non-Latin letters', () => {
    const tags = [...new Set([...'Hiring #Nursing in #Dubai, #nursing #മലയാളം'.matchAll(TAG)].map(m => m[1].toLowerCase()))];
    expect(tags).toEqual(['nursing', 'dubai', 'മലയാളം']);
  });
  it('ignores a lone # and too-short tags', () => {
    expect([...'a # b #x'.matchAll(TAG)]).toHaveLength(0);
  });
  it('reads @mentions by username', () => {
    expect([...'thanks @asha_k and @ravi.m'.matchAll(MENTION)].map(m => m[1])).toEqual(['asha_k', 'ravi.m']);
  });
});
