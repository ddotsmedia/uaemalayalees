import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const h = vi.hoisted(() => ({ incr: vi.fn(), expire: vi.fn() }));
vi.mock('@/lib/redis', () => ({ default: { incr: h.incr, expire: h.expire } }));

import { aiEnabled, withinDailyLimit, draft, AI_DAILY_LIMIT } from '@/lib/ai';

describe('AI helper', () => {
  const realKey = process.env.ANTHROPIC_API_KEY;
  beforeEach(() => { h.incr.mockReset(); h.expire.mockReset(); h.expire.mockResolvedValue(1); });
  afterEach(() => { process.env.ANTHROPIC_API_KEY = realKey; vi.unstubAllGlobals(); });

  it('is off unless the key is set', () => {
    delete process.env.ANTHROPIC_API_KEY;
    expect(aiEnabled()).toBe(false);
    process.env.ANTHROPIC_API_KEY = 'test-key-not-real';
    expect(aiEnabled()).toBe(true);
  });

  it('allows requests up to the daily limit, then refuses', async () => {
    h.incr.mockResolvedValueOnce(1);
    expect(await withinDailyLimit('u1')).toBe(true);
    expect(h.expire).toHaveBeenCalledTimes(1);
    h.incr.mockResolvedValueOnce(AI_DAILY_LIMIT + 1);
    expect(await withinDailyLimit('u1')).toBe(false);
  });

  it('refuses to draft when no key is configured', async () => {
    delete process.env.ANTHROPIC_API_KEY;
    await expect(draft('profile', 'I am a nurse in Dubai.')).rejects.toThrow('AI is not enabled');
  });

  it('sends only the member text to the provider and returns the reply text', async () => {
    process.env.ANTHROPIC_API_KEY = 'test-key-not-real';
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ content: [{ type: 'text', text: 'A short summary.' }] }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const out = await draft('profile', 'I am a nurse in Dubai.');
    expect(out).toBe('A short summary.');
    const body = JSON.parse((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(body.messages).toEqual([{ role: 'user', content: 'I am a nurse in Dubai.' }]);
  });
});
