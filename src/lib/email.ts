import { setWithExpiry } from '@/lib/redis';

// Sends transactional email through Resend's HTTP API (no SDK needed).
// Message bodies are never logged: they contain sign-in codes.

// Test-only mail stub. It keeps the last message in Redis for 15 minutes so end-to-end tests can read the code.
// It runs only when APP_ENV=test AND MAIL_STUB=1. Production never sets APP_ENV=test, so it cannot run there.
export function mailStubEnabled(): boolean {
  return process.env.APP_ENV === 'test' && process.env.MAIL_STUB === '1';
}

export async function sendEmail(to: string, subject: string, text: string): Promise<boolean> {
  if (mailStubEnabled()) {
    await setWithExpiry(`mailstub:${to}`, JSON.stringify({ subject, text }), 15 * 60);
    return true;
  }

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    console.error('Email is not configured: set RESEND_API_KEY and EMAIL_FROM');
    return false;
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [to], subject, text }),
    });
    if (!res.ok) {
      console.error('Resend send failed with status', res.status);
      return false;
    }
    return true;
  } catch {
    console.error('Resend request failed');
    return false;
  }
}
