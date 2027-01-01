import { canSeePost } from '@/lib/post-access';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';
import { logServerError } from '@/lib/error-log';

// Save or unsave a post for later. Only the member's own saved list shows it.
export async function POST(_request: NextRequest, { params }: { params: Promise<{ postId: string }> }) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  try {
    const { postId } = await params;
    if (!(await canSeePost(postId))) return NextResponse.json({ success: false, error: 'Post not found' }, { status: 404 });
    const post = await prisma.post.findFirst({ where: { id: postId, deletedAt: null }, select: { id: true } });
    if (!post) return NextResponse.json({ success: false, error: 'Post not found' }, { status: 404 });
    await prisma.savedPost.upsert({ where: { userId_postId: { userId: auth.userId, postId } }, create: { userId: auth.userId, postId }, update: {} });
    return NextResponse.json({ success: true, data: { saved: true } }, { status: 201 });
  } catch (error) {
    logServerError('Save post error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ postId: string }> }) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  try {
    const { postId } = await params;
    await prisma.savedPost.deleteMany({ where: { userId: auth.userId, postId } });
    return NextResponse.json({ success: true, data: { saved: false } });
  } catch (error) {
    logServerError('Unsave post error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
