import { NoteBox } from '@/components/people/Extras';
import { WhatsAppShare } from '@/components/jobs/JobActions';
import { JsonLd, SITE_URL } from '@/lib/seo';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { prisma } from '@/lib/db';
import { timeAgo } from '@/lib/utils';
import { getViewerId } from '@/lib/session';
import { relationshipFor } from '@/lib/relationship';
import { redactProfile } from '@/lib/profile-view';
import { getRequestLocale } from '@/lib/locale-server';
import ProfileActions, { type ConnectionState } from '@/components/profile/ProfileActions';
import BlockButton from '@/components/safety/BlockButton';
import ProfileHistory from '@/components/profile/ProfileHistory';
import ProfileTrust from '@/components/trust/ProfileTrust';
import { mutualPeople, networkDegree, recordProfileView } from '@/lib/network';
import ShareCard from '@/components/trust/ShareCard';
import MessageButton from '@/components/messages/MessageButton';
import ReportButton from '@/components/safety/ReportButton';
import { t, tf } from '@/lib/i18n';
import { profilePath, usernameFromParam } from '@/lib/profile-path';

export const revalidate = 60; // ISR: revalidate every 60 seconds

type Props = {
  params: Promise<{ username: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username: param } = await params;
  const profile = await prisma.personalProfile.findUnique({
    where: { username: usernameFromParam(param) },
    include: { user: true },
  });

  if (!profile) {
    return {
      title: 'Profile Not Found - UAE Malayalees',
    };
  }

  const pub = redactProfile(profile, 'guest');
  const index = profile.active && profile.listed && profile.approvalStatus === 'APPROVED';
  const description = pub.headline || pub.bio || `Connect with ${profile.name} on UAE Malayalees`;
  const images = pub.photoUrl ? [pub.photoUrl] : [];
  return {
    title: `${profile.name} - UAE Malayalees`,
    description,
    alternates: { canonical: profilePath(profile.username) },
    robots: index ? undefined : { index: false, follow: false },
    openGraph: { title: profile.name, description, images, url: `${SITE_URL}${profilePath(profile.username)}`, type: 'profile' },
    twitter: { card: 'summary', title: profile.name, description, images },
  };
}

async function getProfileData(username: string) {
  const raw = await prisma.personalProfile.findUnique({
    where: { username },
    include: {
      user: {
        select: {
          id: true,
          phone: true,
          email: true,
          createdAt: true,
        },
      },
      category: true,
      location: true,
      followers: {
        select: { followerId: true },
      },
      following: {
        select: { followerId: true },
      },
    },
  });
  if (!raw) return null;
  const relationship = await relationshipFor(await getViewerId(), raw.user.id);
  if (!raw.active && relationship !== 'self') return null;
  const guest = redactProfile(raw, 'guest');
  return {
    ...redactProfile(raw, relationship),
    publicData: raw.active && raw.listed && raw.approvalStatus === 'APPROVED' ? { headline: guest.headline, photoUrl: guest.photoUrl } : null,
    followers: raw.followers,
    following: raw.following,
    joinedAt: raw.user.createdAt,
  };
}

export default async function ProfilePage({ params }: Props) {
  const profile = await getProfileData(usernameFromParam((await params).username));

  if (!profile) {
    notFound();
  }

  const followersCount = profile.followers.length;

  // Viewer state, computed on the server
  const viewerId = await getViewerId();
  const locale = await getRequestLocale();
  const isSelf = viewerId === profile.userId;
  if (viewerId && !isSelf) await recordProfileView(viewerId, profile.userId);
  const degree = viewerId && !isSelf ? await networkDegree(viewerId, profile.userId) : null;
  const mutuals = degree && degree.mutual > 0 ? await mutualPeople(viewerId!, profile.userId) : [];
  const blockRow = viewerId && !isSelf
    ? await prisma.block.findUnique({ where: { blockerId_blockedId: { blockerId: viewerId, blockedId: profile.userId } }, select: { id: true } })
    : null;
  const followRow = viewerId && !isSelf
    ? await prisma.follow.findFirst({ where: { followerId: viewerId, targetPersonalProfileId: profile.userId }, select: { id: true } })
    : null;
  const link = viewerId && !isSelf
    ? await prisma.connection.findFirst({
        where: {
          OR: [
            { initiatorId: viewerId, receiverId: profile.userId },
            { initiatorId: profile.userId, receiverId: viewerId },
          ],
        },
        select: { status: true, initiatorId: true },
      })
    : null;
  const connection: ConnectionState = !link
    ? 'none'
    : link.status === 'ACCEPTED'
      ? 'connected'
      : link.initiatorId === viewerId
        ? 'requested'
        : 'incoming';
  const followingCount = profile.following.length;

  return (
    <main className="container-content">
      {profile.publicData && (
        <JsonLd data={{ '@context': 'https://schema.org', '@type': 'ProfilePage', mainEntity: { '@type': 'Person', name: profile.name, url: `${SITE_URL}${profilePath(profile.username)}`, ...(profile.publicData.headline ? { jobTitle: profile.publicData.headline } : {}), ...(profile.publicData.photoUrl ? { image: profile.publicData.photoUrl } : {}) } }} />
      )}
      <div className="grid gap-8 md:grid-cols-3">
        {/* Main Profile */}
        <div className="md:col-span-2 space-y-6">
          {/* Hero Section */}
          <div className="card relative overflow-hidden">
            {/* Cover placeholder */}
            <div className="h-32 bg-gradient-to-r from-primary to-accent" />

            {/* Profile Info */}
            <div className="relative -mt-16 px-6 pb-6">
              <div className="flex flex-col gap-4 md:flex-row md:items-end md:gap-6">
                {/* Avatar */}
                <div className="h-32 w-32 rounded-lg border-4 border-bg bg-bg-secondary overflow-hidden flex items-center justify-center">
                  {profile.photoUrl ? (
                    <img
                      src={profile.photoUrl}
                      alt={profile.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-4xl">👤</span>
                  )}
                </div>

                {/* Name & Badge */}
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h1 className="text-3xl font-bold text-text">{profile.name}</h1>
                    {degree && (
                      <p className="mt-1 text-sm text-text-secondary">
                        <span className="badge">{t(locale, `network.degree${degree.degree}`)}</span>
                        {degree.mutual > 0 && <span className="ml-2">{tf(locale, 'network.mutual', { count: degree.mutual })}</span>}
                      </p>
                    )}
                    {profile.verified && (
                      <span
                        className="flex items-center gap-1 text-sm font-medium text-primary"
                        title="Verified email & phone"
                      >
                        ✓
                      </span>
                    )}
                  </div>
                  {profile.headline && (
                    <p className="text-lg text-text-secondary">{profile.headline}</p>
                  )}
                </div>
              </div>

              {mutuals.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-2 text-sm">
                  {mutuals.map(m => <li key={m.username}><a href={profilePath(m.username)} className="badge">{m.name}</a></li>)}
                </ul>
              )}

              {/* About */}
              {profile.bio && (
                <div className="mt-4 text-text">
                  <p>{profile.bio}</p>
                </div>
              )}

              {/* Meta Info */}
              <div className="mt-4 flex flex-wrap gap-4 text-sm text-text-secondary">
                {profile.homeDistrict && (
                  <span>📍 From {profile.homeDistrict}</span>
                )}
                {profile.location && (
                  <span>🌍 Based in {profile.location.area}</span>
                )}
                {profile.category && (
                  <span>💼 {profile.category.name}</span>
                )}
                <span>📅 Joined {timeAgo(profile.joinedAt)}</span>
                {profile.phone && <span>📞 {profile.phone}</span>}
                {profile.cv && (
                  <a href={`/api/profiles/${profile.userId}/cv`} className="text-primary underline">{t(locale, 'profile.downloadCv')}</a>
                )}
              </div>
              {!isSelf && (
                <div className="mt-4">
                  <ProfileActions
                    locale={locale}
                    targetUserId={profile.userId}
                    viewerSignedIn={!!viewerId}
                    initialFollowing={!!followRow}
                    initialConnection={connection}
                  />
                </div>
              )}
              {!isSelf && viewerId && (
                <div className="mt-3 flex flex-wrap items-center gap-4">
                  <MessageButton locale={locale} targetUserId={profile.userId} signedIn />
                  <BlockButton locale={locale} targetUserId={profile.userId} initialBlocked={!!blockRow} />
                  <ReportButton locale={locale} targetType="profile" targetId={profile.userId} signedIn />
                </div>
              )}

              {/* Stats */}
              <div className="mt-4 flex gap-6 border-t border-border pt-4">
                <div>
                  <div className="text-xl font-bold text-primary">
                    {followersCount}
                  </div>
                  <div className="text-sm text-text-secondary">Followers</div>
                </div>
                <div>
                  <div className="text-xl font-bold text-primary">
                    {followingCount}
                  </div>
                  <div className="text-sm text-text-secondary">Following</div>
                </div>
              </div>
            </div>
          </div>

          <ProfileHistory locale={locale} profileId={profile.id} />

          {/* Skills, endorsements and recommendations */}
          <ProfileTrust locale={locale} profileId={profile.id} userId={profile.userId} viewerId={viewerId} />
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Share link and QR code */}
          <ShareCard locale={locale} username={profile.username} />
          <WhatsAppShare locale={locale} text={`${profile.name} · ${SITE_URL}${profilePath(profile.username)}`} />
          {profile.workDomain && <p className="card text-sm font-semibold">✓ {t(locale, 'more.verifiedAt')} {profile.workDomain}</p>}
          {viewerId && !isSelf && <NoteBox locale={locale} targetId={profile.userId} initial={(await prisma.privateNote.findUnique({ where: { userId_targetId: { userId: viewerId, targetId: profile.userId } }, select: { text: true } }))?.text ?? ''} />}
        </div>
      </div>
    </main>
  );
}
