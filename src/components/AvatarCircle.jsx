'use client';

// Round avatar used in Community. Shows the DiceBear avatar when we have a
// URL, otherwise falls back to the old emoji (older posts, other members who
// posted before avatars were stored on posts).
export default function AvatarCircle({ url, emoji = '🌱', size = 36, bg = '#e8d9c4', ring = null }) {
  return (
    <div style={{ width: size, height: size, borderRadius: '50%', background: url ? 'linear-gradient(135deg,#c8ddc8,#a8c4a8)' : bg, border: ring ? `2px solid ${ring}` : 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: Math.round(size * 0.55), flexShrink: 0, overflow: 'hidden' }}>
      {url
        ? <img src={url} alt="" width={size} height={size} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
        : emoji}
    </div>
  );
}
