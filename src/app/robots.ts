import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/seo';

// Search engines and AI answer engines may read public pages; private areas are closed to all of them.
export default function robots(): MetadataRoute.Robots {
  const bots = ['*', 'GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Google-Extended', 'Applebot-Extended', 'Bingbot'];
  return {
    rules: bots.map(userAgent => ({ userAgent, allow: ['/', '/api/photos/'], disallow: ['/admin/', '/api/', '/auth/', '/settings/', '/messages', '/network', '/invite/'] })),
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
