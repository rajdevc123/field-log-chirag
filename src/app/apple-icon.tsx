import { ImageResponse } from 'next/og';

export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

// Same mark as icon.svg: an oscilloscope trace on terracotta.
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          background: '#b24a2c',
        }}
      >
        <svg width="180" height="180" viewBox="0 0 64 64">
          <path
            d="M8 34 C14 34 15 18 21 18 S28 46 34 46 S41 24 46 24 S52 34 56 34"
            fill="none"
            stroke="#f1efeb"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    ),
    size
  );
}
