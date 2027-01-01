import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';
import { logServerError } from '@/lib/error-log';

// Everything the platform holds about you, as one JSON file. Other people's private data is not included.
export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  try {
    const me = auth.userId;
    const [user, profile, posts, comments, reactions, following, connections, blocks, memberships, rsvps, applications, jobs, reportsFiled, blocksAgainstMe] = await Promise.all([
      prisma.user.findUnique({ where: { id: me }, select: { id: true, email: true, phone: true, locale: true, createdAt: true } }),
      prisma.personalProfile.findUnique({
        where: { userId: me },
        select: {
          username: true, name: true, headline: true, bio: true, photoUrl: true, links: true, nativePlace: true, emirate: true, area: true,
          languages: true, openToWork: true, phoneVisibility: true, homeDistrictVisibility: true, cvVisibility: true, cvFileName: true,
          createdAt: true,
          experiences: { select: { title: true, company: true, startYear: true, endYear: true, current: true } },
          educations: { select: { school: true, degree: true, startYear: true, endYear: true } },
          skills: { select: { name: true } },
        },
      }),
      prisma.post.findMany({ where: { authorId: me }, select: { id: true, content: true, createdAt: true, deletedAt: true } }),
      prisma.comment.findMany({ where: { authorId: me }, select: { id: true, postId: true, content: true, createdAt: true } }),
      prisma.reaction.findMany({ where: { authorId: me }, select: { postId: true, commentId: true, type: true, createdAt: true } }),
      prisma.follow.findMany({ where: { followerId: me }, select: { targetPersonalProfileId: true, targetBusinessPageId: true, createdAt: true } }),
      prisma.connection.findMany({ where: { OR: [{ initiatorId: me }, { receiverId: me }] }, select: { initiatorId: true, receiverId: true, status: true, createdAt: true } }),
      prisma.block.findMany({ where: { blockerId: me }, select: { blockedId: true, createdAt: true } }),
      prisma.membership.findMany({ where: { userId: me }, select: { groupId: true, role: true, createdAt: true } }),
      prisma.rsvp.findMany({ where: { userId: me }, select: { eventId: true, status: true, createdAt: true } }),
      prisma.application.findMany({ where: { applicantId: me }, select: { jobId: true, note: true, cvFileName: true, createdAt: true } }),
      prisma.job.findMany({ where: { posterId: me }, select: { id: true, title: true, status: true, createdAt: true } }),
      prisma.report.findMany({ where: { reporterId: me }, select: { reason: true, message: true, status: true, createdAt: true } }),
      prisma.block.count({ where: { blockedId: me } }),
    ]);

    const sentMessages = await prisma.message.findMany({ where: { senderId: me }, select: { conversationId: true, body: true, createdAt: true } });
    const conversations = await prisma.conversation.findMany({ where: { OR: [{ userAId: me }, { userBId: me }] }, select: { id: true, userAId: true, userBId: true, listingId: true, lastMessageAt: true } });
    const [endorsementsGiven, recommendationsWritten, recommendationsReceived, profileViewsMade, profileViewsReceived] = await Promise.all([
      prisma.endorsement.findMany({ where: { fromUserId: me }, select: { skillId: true, createdAt: true } }),
      prisma.recommendation.findMany({ where: { fromUserId: me }, select: { toUserId: true, body: true, status: true, createdAt: true } }),
      prisma.recommendation.findMany({ where: { toUserId: me }, select: { fromUserId: true, body: true, status: true, createdAt: true } }),
      prisma.profileView.findMany({ where: { viewerId: me }, select: { profileUserId: true, day: true } }),
      prisma.profileView.count({ where: { profileUserId: me } }),
    ]);
    const payload = {
      exportedAt: new Date().toISOString(),
      note: 'Contains your own data only. Counts of other people who blocked you are included, not who they are.',
      account: user,
      profile: profile && { ...profile, cvStored: !!profile.cvFileName },
      posts,
      comments,
      reactions,
      following,
      connections,
      blocksYouMade: blocks,
      blockedByOthersCount: blocksAgainstMe,
      groupMemberships: memberships,
      eventRsvps: rsvps,
      jobApplications: applications,
      jobsPosted: jobs,
      reportsYouFiled: reportsFiled,
      messagesYouSent: sentMessages,
      endorsementsYouGave: endorsementsGiven,
      recommendationsYouWrote: recommendationsWritten,
      recommendationsAboutYou: recommendationsReceived,
      profilesYouViewed: profileViewsMade,
      profileViewsOfYouCount: profileViewsReceived,
      conversations,
    };
    return new Response(JSON.stringify(payload, null, 2), {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': 'attachment; filename="my-data.json"',
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (error) {
    logServerError('Export error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
