function svgDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

const avatarShadowUrl = svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#1e1136"/>
      <stop offset="100%" stop-color="#090710"/>
    </linearGradient>
  </defs>
  <rect width="128" height="128" rx="28" fill="url(#g)"/>
  <circle cx="64" cy="64" r="42" fill="none" stroke="#8A2BE2" stroke-width="3.5" opacity="0.85"/>
  <circle cx="64" cy="64" r="24" fill="#8A2BE2" opacity="0.22"/>
  <text x="64" y="75" text-anchor="middle" font-family="monospace" font-size="38" font-weight="700" fill="#e9d5ff">S</text>
</svg>
`);

const avatarNikolaUrl = svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
  <rect width="128" height="128" rx="28" fill="#0d1b2a"/>
  <circle cx="64" cy="64" r="42" fill="none" stroke="#38bdf8" stroke-width="3.5"/>
  <text x="64" y="75" text-anchor="middle" font-family="monospace" font-size="38" font-weight="700" fill="#bae6fd">N</text>
</svg>
`);

const avatarOperatorUrl = svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
  <rect width="128" height="128" rx="28" fill="#131924"/>
  <circle cx="64" cy="50" r="18" fill="#cbd5e1"/>
  <path d="M32 104c4-20 18-30 32-30s28 10 32 30" fill="#cbd5e1"/>
</svg>
`);

const avatarLucysUrl = svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
  <rect width="128" height="128" rx="28" fill="#0c1524"/>
  <polygon points="64,20 96,98 64,82 32,98" fill="#38bdf8" opacity="0.88"/>
</svg>
`);

const ue5OrbitalBayUrl = svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#140d24"/>
      <stop offset="100%" stop-color="#070910"/>
    </linearGradient>
  </defs>
  <rect width="640" height="360" fill="url(#bg)"/>
  <g stroke="#8A2BE2" stroke-opacity="0.28" stroke-width="1">
    <line x1="0" y1="90" x2="640" y2="90"/>
    <line x1="0" y1="180" x2="640" y2="180"/>
    <line x1="0" y1="270" x2="640" y2="270"/>
    <line x1="160" y1="0" x2="160" y2="360"/>
    <line x1="320" y1="0" x2="320" y2="360"/>
    <line x1="480" y1="0" x2="480" y2="360"/>
  </g>
  <circle cx="320" cy="180" r="92" fill="none" stroke="#a855f7" stroke-width="2" opacity="0.65"/>
  <circle cx="320" cy="180" r="46" fill="none" stroke="#38bdf8" stroke-width="1.5" opacity="0.7"/>
  <text x="320" y="186" text-anchor="middle" font-family="monospace" font-size="18" fill="#e9d5ff">Linux_Shadow_SI_VM · Mitek_1</text>
</svg>
`);

export const MEDIA_ASSETS = {
  avatar_shadow: avatarShadowUrl,
  avatar_nikola: avatarNikolaUrl,
  avatar_operator: avatarOperatorUrl,
  avatar_lucy_ship: avatarLucysUrl,
  ue5_orbital_bay: ue5OrbitalBayUrl,
} as const;

export type MediaAssetKey = keyof typeof MEDIA_ASSETS;

export function resolveMediaAssetUrl(keyOrUrl?: string): string {
  if (!keyOrUrl) return '';
  if (keyOrUrl in MEDIA_ASSETS) {
    return MEDIA_ASSETS[keyOrUrl as MediaAssetKey];
  }
  return keyOrUrl;
}
