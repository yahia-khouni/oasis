// Line icons, drawn for Oasis: inline SVG, no file to download, colour = currentColor.
// icon('vie') -> decorative (aria-hidden). icon('vie', { label: 'Vie' }) -> announced by screen readers.
const P = {
  mission: '<path d="M3 20 12 4l9 16z"/><path d="M12 20v-5"/>',
  cockpit: '<path d="M3.5 18a9 9 0 1 1 17 0"/><path d="M12 14l4-4"/><circle cx="12" cy="14" r="1"/>',
  checklist: '<path d="M4 7l2 2 3-4M4 15l2 2 3-4M13 8h7M13 16h7"/>',
  vie: '<path d="M3 12h4l2-5 4 10 2-5h6"/>',
  hq: '<path d="M4 20V9l8-5 8 5v11z"/><path d="M10 20v-6h4v6"/>',
  traversee: '<rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 11h14M9 14h.01M15 14h.01M8 21l2-4M16 21l-2-4"/>',
  robots: '<rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 4v4M9.5 13h.01M14.5 13h.01M2 13v2M22 13v2"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  thermo: '<path d="M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0z"/>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z"/>',
  alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
  bolt: '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>',
  p2p: '<rect x="2" y="5" width="7" height="13" rx="1.5"/><rect x="15" y="5" width="7" height="13" rx="1.5"/><path d="M5.5 15h.01M18.5 15h.01M10 9.5h4M12.5 8l1.5 1.5-1.5 1.5M14 13.5h-4M11.5 12 10 13.5l1.5 1.5"/>',
  nodes: '<circle cx="6" cy="12" r="3"/><circle cx="18" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><path d="M8.7 10.6l6.6-3.2M8.7 13.4l6.6 3.2"/>',
  offline: '<path d="M2 2l20 20M8.5 16.4a5 5 0 0 1 7 0M5 12.9a10 10 0 0 1 4.8-2.7M19 12.9a10 10 0 0 0-2.4-1.7M2 8.8a15 15 0 0 1 4.3-2.8M10.7 5.1A15 15 0 0 1 22 8.8M12 20h.01"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
  satellite: '<path d="M4 10a7 7 0 0 0 10 10z"/><path d="M8 16l3-3M13 4a7 7 0 0 1 7 7M13 8a3 3 0 0 1 3 3"/>',
  pin: '<path d="M12 22s7-6 7-12a7 7 0 0 0-14 0c0 6 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>',
  chevron: '<path d="M9 6l6 6-6 6"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  drop: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
  map: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L3 21l1.9-6.4A8 8 0 1 1 21 12z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  battery: '<rect x="2" y="7" width="17" height="10" rx="2"/><path d="M22 11v2M6 10v4"/>',
  wind: '<path d="M3 8h11a3 3 0 1 0-3-3M3 12h16a3 3 0 1 1-3 3M3 16h7"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  storm: '<path d="M17 18a5 5 0 0 0-1-9.9A7 7 0 0 0 3 11a4 4 0 0 0 2 7"/><path d="M13 11l-3 5h4l-3 5"/>',
  user: '<circle cx="12" cy="7" r="4"/><path d="M5 21a7 7 0 0 1 14 0"/>',
  bag: '<path d="M6 9a6 6 0 0 1 12 0v11a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1z"/><path d="M9 9V6a3 3 0 0 1 6 0v3M9 15h6"/>',
  dice: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 8h.01M16 16h.01M12 12h.01M16 8h.01M8 16h.01"/>',
  quiz: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17h.01"/>',
  shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/>',
  wrench: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.5-.5-.5-2.5z"/>',
  play: '<path d="M7 4v16l13-8z"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  tent: '<path d="M3 20 12 4l9 16z"/><path d="M12 20l-3-6h6z"/>',
  heli: '<path d="M3 5h18M12 5v3M5 12a7 4 0 0 0 7 4h4a3 3 0 0 0 0-6h-6a5 5 0 0 0-5 2zM16 16v3M9 19h10M2 9l3 3"/>',
  radio: '<rect x="3" y="9" width="18" height="12" rx="2"/><path d="M7 9 17 3M8 15h.01M16 15h3"/>',
  sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
};
// Aliases (names asked by other pages).
for (const [a, b] of [['thermometer', 'thermo'], ['robot', 'robots'], ['train', 'traversee'], ['help', 'quiz'], ['gamepad', 'dice'], ['backpack', 'bag'], ['clipboard', 'checklist'], ['droplet', 'drop'], ['helicopter', 'heli'], ['camp', 'tent'], ['forecast', 'calendar']]) P[a] = P[b];

/** Inline SVG string for an icon name (unknown names give an empty string). */
export function icon(name, { size = 20, label = '', cls = '' } = {}) {
  const p = P[name];
  if (!p) return '';
  const a11y = label ? `role="img" aria-label="${String(label).replace(/"/g, '&quot;')}"` : 'aria-hidden="true"';
  return `<svg class="ico ${cls}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${a11y}>${p}</svg>`;
}

export const ICON_NAMES = Object.keys(P);

/** Raw path markup of an icon, to draw it inside a larger illustration. */
export const iconPaths = (name) => P[name] || '';
