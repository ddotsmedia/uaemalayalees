import { NextRequest, NextResponse } from 'next/server';
import { verifyStripeSignature } from '@/lib/stripe-webhook';

// Stripe events. The signature is checked before anything is parsed or acted on.
// Returns 503 when STRIPE_WEBHOOK_SECRET is not set, so the endpoint never runs unverified.
export async function POST(request: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json({ success: false, error: 'Webhook is not configured' }, { status: 503 });
  }

  try {
    const body = await request.text();
    const signature = request.headers.get('stripe-signature');
    if (!signature || !verifyStripeSignature(body, signature, secret)) {
      return NextResponse.json({ success: false, error: 'Invalid signature' }, { status: 400 });
    }

    const event = JSON.parse(body) as { type?: string; data?: unknown };
    // Event handlers are not implemented yet; verified events are acknowledged only.
    if (typeof event.type !== 'string') {
      return NextResponse.json({ success: false, error: 'Invalid event' }, { status: 400 });
    }
    return NextResponse.json({ success: true, received: true });
  } catch (error) {
    console.error('Webhook error:', error);
    return NextResponse.json({ success: false, error: 'Webhook processing failed' }, { status: 500 });
  }
}
