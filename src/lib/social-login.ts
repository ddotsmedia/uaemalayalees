import { prisma } from '@/lib/db';
import { normalizeEmail } from '@/lib/email-code';
import { liftExpiredSuspensions } from '@/lib/sanctions';

// Social sign-in providers. Each one is offered only when its client keys are set.
export const SOCIAL_PROVIDERS = ['google', 'linkedin', 'facebook'] as const;
export type SocialProvider = (typeof SOCIAL_PROVIDERS)[number];

export function isSocialProvider(value: string): value is SocialProvider {
  return (SOCIAL_PROVIDERS as readonly string[]).includes(value);
}

const KEY_NAMES: Record<SocialProvider, [string, string]> = {
  google: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'],
  linkedin: ['LINKEDIN_CLIENT_ID', 'LINKEDIN_CLIENT_SECRET'],
  facebook: ['FACEBOOK_CLIENT_ID', 'FACEBOOK_CLIENT_SECRET'],
};

export function socialCredentials(provider: SocialProvider): { clientId: string; clientSecret: string } | null {
  const [idName, secretName] = KEY_NAMES[provider];
  const clientId = process.env[idName]?.trim();
  const clientSecret = process.env[secretName]?.trim();
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

export function enabledSocialProviders(): SocialProvider[] {
  return SOCIAL_PROVIDERS.filter(p => socialCredentials(p) !== null);
}

export type SocialIdentity = {
  provider: SocialProvider;
  providerAccountId: string;
  email: string | null | undefined;
  // Only true when the provider says the email is verified. Facebook does not say this, so it never links by email.
  emailVerified: boolean;
};

export type LinkOutcome =
  | { ok: true; userId: string }
  | { ok: false; reason: 'no-email' | 'original-method' | 'suspended' };

// Called when someone proves they own an email that was never verified before. Any social login or session
// created without that proof is removed, so nobody else can keep access to the account.
export async function claimUnverified(userId: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { emailVerified: true } });
  if (user?.emailVerified !== false) return;
  await prisma.account.deleteMany({ where: { userId } });
  // A second back, so the sign-in happening now is not revoked with the old ones.
  await prisma.user.update({ where: { id: userId }, data: { emailVerified: true, sessionsRevokedAt: new Date(Date.now() - 1000) } });
}

// Linking rules:
// 1. No email from the provider: refuse.
// 2. A provider account already linked to a member: sign that member in (suspended members are refused).
// 3. Otherwise match the email. A member with that email is linked only when the provider verified the email;
//    if not, refuse and ask for the original method. No member with that email: create one.
export async function linkSocialLogin(identity: SocialIdentity): Promise<LinkOutcome> {
  const email = normalizeEmail(identity.email ?? '');
  if (!email) return { ok: false, reason: 'no-email' };

  const linked = await prisma.account.findUnique({
    where: { provider_providerAccountId: { provider: identity.provider, providerAccountId: identity.providerAccountId } },
    select: { userId: true },
  });

  let user = linked
    ? await prisma.user.findUnique({ where: { id: linked.userId }, select: { id: true } })
    : await prisma.user.findUnique({ where: { email }, select: { id: true } });

  if (!linked && user && !identity.emailVerified) return { ok: false, reason: 'original-method' };

  if (user) {
    if (!linked && identity.emailVerified) await claimUnverified(user.id);
    await liftExpiredSuspensions(user.id);
    const current = await prisma.user.findUnique({ where: { id: user.id }, select: { active: true } });
    if (!current?.active) return { ok: false, reason: 'suspended' };
  } else {
    user = await prisma.user.create({ data: { email, emailVerified: identity.emailVerified }, select: { id: true } });
  }

  if (!linked) {
    await prisma.account.create({
      data: { userId: user.id, type: 'oauth', provider: identity.provider, providerAccountId: identity.providerAccountId },
    });
  }
  if (identity.emailVerified) {
    await prisma.user.update({ where: { id: user.id }, data: { emailVerified: true } });
  }
  return { ok: true, userId: user.id };
}
