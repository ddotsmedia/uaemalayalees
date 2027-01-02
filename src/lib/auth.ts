import type { NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import GoogleProvider from 'next-auth/providers/google';
import FacebookProvider from 'next-auth/providers/facebook';
import type { OAuthConfig } from 'next-auth/providers/oauth';
import { prisma } from '@/lib/db';
import { normalizeEmail, verifyEmailCode } from '@/lib/email-code';
import { checkAdminPassword } from '@/lib/admin-password';
import { consumeOwnerToken, ownerAttemptAllowed } from '@/lib/owner-link';
import { liftExpiredSuspensions } from '@/lib/sanctions';
import { claimUnverified, isSocialProvider, linkSocialLogin, socialCredentials, type SocialIdentity, type SocialProvider } from '@/lib/social-login';

type LinkedInClaims = { sub: string; name?: string; email?: string; email_verified?: boolean; picture?: string };

// LinkedIn through OpenID Connect (the current LinkedIn sign-in), not the retired v2 API.
function linkedInProvider(clientId: string, clientSecret: string): OAuthConfig<LinkedInClaims> {
  return {
    id: 'linkedin',
    name: 'LinkedIn',
    type: 'oauth',
    wellKnown: 'https://www.linkedin.com/oauth/.well-known/openid-configuration',
    authorization: { params: { scope: 'openid profile email' } },
    idToken: true,
    checks: ['state'],
    client: { token_endpoint_auth_method: 'client_secret_post' },
    clientId,
    clientSecret,
    profile(p) {
      return { id: p.sub, name: p.name ?? null, email: p.email ?? null, image: p.picture ?? null };
    },
  };
}

const providers: NextAuthOptions['providers'] = [
  CredentialsProvider({
    id: 'email-code',
    name: 'Email code',
    credentials: {
      email: { label: 'Email', type: 'email' },
      code: { label: 'Code', type: 'text' },
    },
    async authorize(credentials) {
      const email = normalizeEmail(credentials?.email);
      const code = typeof credentials?.code === 'string' ? credentials.code : '';
      if (!email || !/^\d{6}$/.test(code.trim())) return null;
      if (!(await verifyEmailCode(email, code))) return null;

      const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
      if (existing) await claimUnverified(existing.id);
      // First successful code creates the account (sign-up and sign-in are the same step).
      const user = await prisma.user.upsert({
        where: { email },
        update: { emailVerified: true },
        create: { email, emailVerified: true },
        select: { id: true, email: true, active: true },
      });
      await liftExpiredSuspensions(user.id);
      await prisma.loginEvent.create({ data: { userId: user.id, method: 'email-code' } }).catch(() => undefined);
      const current = await prisma.user.findUnique({ where: { id: user.id }, select: { active: true } });
      if (!current?.active) return null;
      return { id: user.id, email: user.email };
    },
  }),
  // Admin panel username and password. Only for active admins and moderators who set one.
  CredentialsProvider({
    id: 'admin-password',
    name: 'Admin password',
    credentials: { username: { label: 'Username', type: 'text' }, password: { label: 'Password', type: 'password' } },
    async authorize(credentials, req) {
      const userId = await checkAdminPassword(credentials?.username, credentials?.password, String(req?.headers?.['x-forwarded-for'] ?? ''));
      if (!userId) return null;
      const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, email: true } });
      if (!user) return null;
      await prisma.auditLog.create({ data: { userId, action: 'admin_password_sign_in', resource: 'auth', resourceId: userId } }).catch(() => undefined);
      return { id: user.id, email: user.email };
    },
  }),
  // Owner link: a one-time token for an existing active ADMIN. No password. Every sign-in is audited.
  CredentialsProvider({
    id: 'owner-link',
    name: 'Owner link',
    credentials: { token: { label: 'Token', type: 'text' } },
    async authorize(credentials) {
      const token = typeof credentials?.token === 'string' ? credentials.token.trim() : '';
      if (!(await ownerAttemptAllowed())) return null;
      const userId = await consumeOwnerToken(token);
      if (!userId) return null;
      const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, email: true, role: true, active: true } });
      if (!user || !user.active || user.role !== 'ADMIN') return null;
      await prisma.auditLog.create({ data: { userId: user.id, action: 'owner_link_sign_in', resource: 'auth', resourceId: user.id } }).catch(() => undefined);
      return { id: user.id, email: user.email };
    },
  }),
];

// Social providers are added only when their client keys exist.
const google = socialCredentials('google');
if (google) providers.push(GoogleProvider({ clientId: google.clientId, clientSecret: google.clientSecret }));
const linkedin = socialCredentials('linkedin');
if (linkedin) providers.push(linkedInProvider(linkedin.clientId, linkedin.clientSecret));
const facebook = socialCredentials('facebook');
if (facebook) providers.push(FacebookProvider({ clientId: facebook.clientId, clientSecret: facebook.clientSecret }));

// Builds the linking input from the provider's answer. Only Google and LinkedIn say whether an email is verified.
function identityFrom(provider: SocialProvider, providerAccountId: string, profile: unknown): SocialIdentity {
  const claims = (profile ?? {}) as { email?: unknown; email_verified?: unknown };
  return {
    provider,
    providerAccountId,
    email: typeof claims.email === 'string' ? claims.email : null,
    emailVerified: (provider === 'google' || provider === 'linkedin') && claims.email_verified === true,
  };
}

export const authOptions: NextAuthOptions = {
  providers,
  session: { strategy: 'jwt', maxAge: 30 * 24 * 60 * 60 },
  pages: { signIn: '/auth/signin' },
  callbacks: {
    async signIn({ account, profile }) {
      if (!account || !isSocialProvider(account.provider)) return true;
      const outcome = await linkSocialLogin(identityFrom(account.provider, account.providerAccountId, profile));
      return outcome.ok ? true : `/auth/signin?error=${outcome.reason}`;
    },
    async jwt({ token, user, account, profile }) {
      // Every request: a suspended account, or sessions revoked after this token was issued, lose their sign-in.
      if (typeof token.uid === 'string' && !user && !account) {
        await liftExpiredSuspensions(token.uid);
        const row = await prisma.user.findUnique({ where: { id: token.uid }, select: { active: true, sessionsRevokedAt: true } });
        const issuedMs = typeof token.iat === 'number' ? token.iat * 1000 : 0;
        if (!row || !row.active || (row.sessionsRevokedAt && issuedMs < row.sessionsRevokedAt.getTime())) {
          delete token.uid;
          return token;
        }
      }
      if (account) token.via = account.provider;
      if (account && isSocialProvider(account.provider)) {
        const outcome = await linkSocialLogin(identityFrom(account.provider, account.providerAccountId, profile));
        if (outcome.ok) token.uid = outcome.userId;
        else delete token.uid;
      } else if (user?.id) {
        token.uid = user.id;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && typeof token.uid === 'string') {
        session.user.id = token.uid;
      }
      return session;
    },
  },
};
