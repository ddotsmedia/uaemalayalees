import type { NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import GoogleProvider from 'next-auth/providers/google';
import { prisma } from '@/lib/db';
import { normalizeEmail, verifyEmailCode } from '@/lib/email-code';
import { consumeOwnerToken, ownerAttemptAllowed } from '@/lib/owner-link';
import { liftExpiredSuspensions } from '@/lib/sanctions';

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

// Google sign-in is offered only when its credentials are configured.
if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  providers.push(
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    })
  );
}

export const authOptions: NextAuthOptions = {
  providers,
  session: { strategy: 'jwt', maxAge: 30 * 24 * 60 * 60 },
  pages: { signIn: '/auth/signin' },
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider !== 'google') return true;
      // Only accept Google accounts whose email Google has verified.
      return (profile as { email_verified?: boolean } | undefined)?.email_verified === true;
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
      if (account?.provider === 'google' && profile?.email) {
        const email = normalizeEmail(profile.email);
        if (email) {
          const dbUser = await prisma.user.upsert({
            where: { email },
            update: { emailVerified: true },
            create: { email, emailVerified: true },
            select: { id: true },
          });
          token.uid = dbUser.id;
        }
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
