import type { ComponentChildren, JSX } from 'preact';

/** رسوم التطبيق: زيتون ونجمة ثمانية ونبتة. لا شخصيات بجوار النص القرآني. */
type At = { x?: number; y?: number; k?: number };
const tr = ({ x = 0, y = 0, k = 1 }: At) => `translate(${x} ${y}) scale(${k})`;

export const Olive = (p: At) => (
  <g transform={tr(p)}>
    <path d="M-7 0 C-5 -18 -10 -26 -14 -36 L-4 -30 L0 -44 L5 -30 L15 -37 C10 -26 6 -16 8 0 Z" fill="#6B4F3A" />
    <circle cx="-18" cy="-48" r="19" fill="#3F7355" /><circle cx="18" cy="-50" r="20" fill="#3F7355" />
    <circle cx="0" cy="-66" r="24" fill="#4F8A66" /><circle cx="-12" cy="-54" r="14" fill="#5E9A74" />
    <g fill="#22382D"><circle cx="-22" cy="-44" r="3" /><circle cx="16" cy="-46" r="3" /><circle cx="4" cy="-70" r="3" /><circle cx="-8" cy="-58" r="3" /><circle cx="24" cy="-58" r="3" /></g>
  </g>
);
export const Star8 = ({ fill, ...p }: At & { fill: string }) => (
  <g transform={tr(p)} fill={fill}><rect x="-26" y="-26" width="52" height="52" rx="5" /><rect x="-26" y="-26" width="52" height="52" rx="5" transform="rotate(45)" /></g>
);
export const Sprout = (p: At) => (
  <g transform={tr(p)}>
    <path d="M0 0 C-1 -10 1 -16 0 -24" stroke="#3F7355" stroke-width="5" fill="none" stroke-linecap="round" />
    <path d="M0 -20 C-18 -20 -20 -34 -20 -36 C-6 -38 0 -30 0 -20 Z" fill="#4F8A66" /><path d="M0 -22 C16 -22 20 -36 20 -40 C6 -42 0 -34 0 -22 Z" fill="#5E9A74" />
  </g>
);
export const Medal = (p: At) => <><Star8 fill="#F2A93B" x={p.x} y={p.y} k={1.35 * (p.k ?? 1)} /><Star8 fill="#FFF6DF" x={p.x} y={p.y} k={1.02 * (p.k ?? 1)} /><Sprout x={p.x} y={(p.y ?? 0) + 18 * (p.k ?? 1)} k={1.05 * (p.k ?? 1)} /></>;

const paths: Record<string, JSX.Element> = {
  go: <><path d="M27 16 H6" /><path d="M14 7 L5 16 L14 25" /></>,
  back: <><path d="M5 16 H26" /><path d="M18 7 L27 16 L18 25" /></>,
  sound: <><path d="M5 12 H10 L17 6 V26 L10 20 H5 Z" /><path d="M21 12 C23 14 23 18 21 20" /><path d="M24.5 8.5 C29 13 29 19 24.5 23.5" /></>,
  stop: <path d="M9 9 H23 V23 H9 Z" />,
  moon: <path d="M26 19.5 A11 11 0 1 1 13 6 A9 9 0 0 0 26 19.5 Z" />,
  again: <><path d="M26 16 A10 10 0 1 1 22 8" /><path d="M22 2 V9 H15" /></>,
  star: <path d="M16 4 L19.6 12 L28 12.8 L21.6 18.4 L23.6 27 L16 22.4 L8.4 27 L10.4 18.4 L4 12.8 L12.4 12 Z" />,
  eye: <><path d="M4 16 C8 9 12 7 16 7 C20 7 24 9 28 16 C24 23 20 25 16 25 C12 25 8 23 4 16 Z" /><circle cx="16" cy="16" r="4" /></>,
  hide: <><path d="M4 16 C8 9 12 7 16 7 C20 7 24 9 28 16 C24 23 20 25 16 25 C12 25 8 23 4 16 Z" /><path d="M6 27 L26 5" /></>,
  hint: <><path d="M12 24 H20 M13 28 H19" /><path d="M11 20 C6 16 7 6 16 5 C25 6 26 16 21 20 Z" /></>,
  ok: <path d="M6 17 L13 24 L27 8" />,
  play: <path d="M24 16 L9 25 V7 Z" fill="currentColor" />,
};
export const Icon = ({ n, size = 26, w = 2.8 }: { n: keyof typeof paths; size?: number; w?: number }) => (
  <svg class="icon" width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width={w} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{paths[n]}</svg>
);
export const Scene = ({ children, align = 'xMidYMax' }: { children: ComponentChildren; align?: string }) => (
  <svg class="scene" viewBox="0 0 390 844" preserveAspectRatio={`${align} slice`} aria-hidden="true">{children}</svg>
);
export const Face = ({ m }: { m: 0 | 1 | 2 }) => (
  <svg width="62" height="62" viewBox="0 0 62 62" fill="none" stroke="#12343B" stroke-width="4" stroke-linecap="round" aria-hidden="true">
    <circle cx="31" cy="31" r="27" /><path d="M22 24 V28 M40 24 V28" /><path d={['M19 38 C24 48 38 48 43 38', 'M21 41 H41', 'M20 44 C25 36 37 36 42 44'][m]} />
  </svg>
);
