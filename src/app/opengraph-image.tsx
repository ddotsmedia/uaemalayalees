import { ImageResponse } from 'next/og';

// The picture shown when the site's link is shared on WhatsApp and social media.
export const alt = 'UAE Malayalees: the professional network for Malayalees in the UAE';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', background: '#0f3d37', color: '#ffffff', textAlign: 'center' }}>
        <div style={{ display: 'flex', fontSize: 40, color: '#f2b84b' }}>UAE Malayalees</div>
        <div style={{ display: 'flex', fontSize: 72, marginTop: 30, maxWidth: 1000, justifyContent: 'center' }}>The professional network for Malayalees in the UAE</div>
        <div style={{ display: 'flex', fontSize: 34, marginTop: 36 }}>Profiles · Connections · Mentors · Jobs</div>
      </div>
    ),
    size,
  );
}
