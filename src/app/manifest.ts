import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'UAE Malayalees',
    short_name: 'UAE Malayalees',
    description: 'Jobs, homes, events and trusted contacts for Malayalees across the UAE.',
    start_url: '/',
    display: 'standalone',
    background_color: '#f5f7f6',
    theme_color: '#0f766e',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
  };
}
