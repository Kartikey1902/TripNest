import { ImageResponse } from 'next/og';

export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(145deg, #1e5a4d 0%, #123c33 60%, #0c2923 100%)',
          borderRadius: 38,
        }}
      >
        <svg width="136" height="136" viewBox="0 0 512 512">
          <circle cx="256" cy="256" r="176" fill="none" stroke="#e09a38" strokeWidth="22" />
          <polygon points="354,158 278,278 234,234" fill="#e09a38" />
          <polygon points="158,354 234,234 278,278" fill="#f6f2e9" />
          <circle cx="256" cy="256" r="22" fill="#0c2923" />
          <circle cx="256" cy="256" r="11" fill="#f2bc64" />
        </svg>
      </div>
    ),
    { ...size }
  );
}
