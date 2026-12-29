// Sends transactional email through Resend's HTTP API (no SDK needed).
// Message bodies are never logged: they contain sign-in codes.
export async function sendEmail(to: string, subject: string, text: string): Promise<boolean> {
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
