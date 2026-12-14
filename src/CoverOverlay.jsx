import React from 'react';
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from 'remotion';

export const CoverOverlay = ({
  coverImageFile = '',
  topicBadge = 'FAKTA TEKNOLOGI',
  thumbHeadline = 'RAHASIA TEKNOLOGI TERSEMBUNYI!',
  thumbSubline = 'WAJIB TAU SEBELUM TERLAMBAT',
  coverFrames = 4, // 4 frame di 30fps = 0,13 detik (frame 0 otomatis jadi cover Shorts)
}) => {
  const frame = useCurrentFrame();

  if (frame >= coverFrames) {
    return null;
  }

  // Jika gambar thumbnail 3D berkarakter tersedia, tampilkan penuh di Frame 0-3
  if (coverImageFile) {
    return (
      <AbsoluteFill style={{ zIndex: 999, pointerEvents: 'none', backgroundColor: '#070b16' }}>
        <Img
          src={staticFile(coverImageFile)}
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
      </AbsoluteFill>
    );
  }

  // Cadangan tipografi jika preview manual tanpa coverImageFile
  return (
    <AbsoluteFill
      style={{
        zIndex: 999,
        pointerEvents: 'none',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        padding: '88px 56px 0 56px',
        background:
          'linear-gradient(180deg, rgba(6,11,25,0.95) 0%, rgba(9,16,34,0.84) 48%, rgba(9,16,34,0.12) 72%, rgba(0,0,0,0) 100%)',
        fontFamily: "'Arial Black', 'Segoe UI', sans-serif",
      }}
    >
      <div
        style={{
          border: '4px solid #38bdf8',
          backgroundColor: 'rgba(15, 23, 42, 0.95)',
          borderRadius: 999,
          padding: '12px 44px',
          fontSize: 34,
          fontWeight: 900,
          letterSpacing: 3,
          color: '#ffffff',
          boxShadow: '0 0 28px rgba(56, 189, 248, 0.65)',
        }}
      >
        INFINITE <span style={{ color: '#38bdf8' }}>IT</span>
      </div>
      <div
        style={{
          marginTop: -12,
          backgroundColor: '#dc2626',
          color: '#ffffff',
          padding: '8px 30px',
          borderRadius: 999,
          fontSize: 24,
          fontWeight: 900,
          letterSpacing: 2,
        }}
      >
        {topicBadge}
      </div>
      <div
        style={{
          marginTop: 46,
          textAlign: 'center',
          fontSize: 98,
          fontWeight: 950,
          lineHeight: 1.05,
          textTransform: 'uppercase',
          color: '#facc15',
          WebkitTextStroke: '3px #451a03',
          textShadow: '0 8px 0 #7c2d12, 0 14px 0 #431407, 0 22px 42px rgba(0,0,0,0.92)',
        }}
      >
        {thumbHeadline}
      </div>
      <div
        style={{
          marginTop: 34,
          background: 'linear-gradient(90deg, #dc2626 0%, #ea580c 100%)',
          color: '#ffffff',
          padding: '18px 42px',
          borderRadius: 18,
          border: '3px solid #fef08a',
          fontSize: 36,
          fontWeight: 900,
          transform: 'rotate(-2.5deg)',
        }}
      >
        ⚠️ {thumbSubline} ⚠️
      </div>
    </AbsoluteFill>
  );
};
