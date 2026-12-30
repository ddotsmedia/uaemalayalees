import { NextRequest } from 'next/server';
import { requireUser } from '@/lib/api-auth';
import redis from '@/lib/redis';
import { userChannel } from '@/lib/realtime';

// Server-sent events for the signed-in member: new messages and alerts, over Redis pub/sub.
// Responses are not buffered by nginx (X-Accel-Buffering: no). Clients fall back to polling if the stream drops.
export async function GET(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const encoder = new TextEncoder();
  const sub = redis.duplicate();
  let timer: ReturnType<typeof setInterval> | undefined;
  let closed = false;

  const stream = new ReadableStream({
    start(controller) {
      const write = (chunk: string) => { if (!closed) controller.enqueue(encoder.encode(chunk)); };
      sub.on('message', (_channel: string, message: string) => write(`data: ${message}\n\n`));
      sub.on('error', () => undefined);
      sub.subscribe(userChannel(auth.userId)).catch(() => undefined);
      write(`data: ${JSON.stringify({ type: 'ready' })}\n\n`);
      timer = setInterval(() => write(': ping\n\n'), 25000);
      const close = () => {
        if (closed) return;
        closed = true;
        if (timer) clearInterval(timer);
        sub.quit().catch(() => undefined);
        try { controller.close(); } catch { /* already closed */ }
      };
      request.signal.addEventListener('abort', close);
    },
    cancel() {
      closed = true;
      if (timer) clearInterval(timer);
      sub.quit().catch(() => undefined);
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
