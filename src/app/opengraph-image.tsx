import { ImageResponse } from 'next/og';
import { siteConfig } from '@/content/site';

export const alt = `${siteConfig.identity.name}, New Media Design portfolio`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

// Shared preview card (link previews on social, chat and search).
// Uses the renderer's built-in sans: Helvetica Now ships as woff2 only,
// which the OG renderer can't read.
export default function OpengraphImage() {
  const [first, second] = siteConfig.home.title;
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '56px 64px',
          background: '#f1efeb',
          color: '#252526',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            color: '#b24a2c',
            fontSize: 112,
            lineHeight: 1,
            letterSpacing: '-0.03em',
            textTransform: 'lowercase',
          }}
        >
          <span>{first}</span>
          <span>{second}</span>
        </div>
        <svg width="1072" height="120" viewBox="0 0 1072 120">
          <path
            d="M0 60 C80 60 100 12 160 12 S240 108 320 108 S400 30 470 30 S540 60 600 60 S680 84 740 84 S820 40 880 40 S980 60 1072 60"
            fill="none"
            stroke="#252526"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </svg>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: 26,
          }}
        >
          <span>Multidisciplinary designer · NID Gandhinagar</span>
          <span>{siteConfig.year}</span>
        </div>
      </div>
    ),
    size
  );
}
