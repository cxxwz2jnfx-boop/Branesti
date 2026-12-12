/**
 * Shared 45-icon monochrome/accent tactical inline SVG icon set for Branesti UI (zero emojis).
 */
export type UiIconName =
  | 'flashlight'
  | 'camera'
  | 'ir'
  | 'battery'
  | 'bolt'
  | 'heart'
  | 'sanity'
  | 'hunger'
  | 'stamina'
  | 'shield'
  | 'phone'
  | 'map'
  | 'pin'
  | 'home'
  | 'bed'
  | 'vault'
  | 'bag'
  | 'gun'
  | 'ammo'
  | 'gear'
  | 'wrench'
  | 'medkit'
  | 'bandage'
  | 'salt'
  | 'smoke'
  | 'flame'
  | 'eye'
  | 'ghost'
  | 'skull'
  | 'siren'
  | 'badge'
  | 'radio'
  | 'car'
  | 'fuel'
  | 'sewer'
  | 'key'
  | 'lock'
  | 'book'
  | 'trophy'
  | 'star'
  | 'clock'
  | 'moon'
  | 'sun'
  | 'alert'
  | 'check'
  | 'close'
  | 'balloon'
  | 'coin'
  | 'volume'
  | 'compass';

const PATHS: Record<UiIconName, string> = {
  flashlight: '<path d="M5 9h9l4-3h2v12h-2l-4-3H5a1.5 1.5 0 0 1-1.5-1.5v-3A1.5 1.5 0 0 1 5 9z"/><circle cx="9.5" cy="12" r="1.2" fill="currentColor"/>',
  camera: '<rect x="3" y="7" width="18" height="12" rx="2"/><path d="M8 7l1.5-2.5h5L16 7"/><circle cx="12" cy="13" r="3.5"/>',
  ir: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  battery: '<rect x="3" y="7" width="16" height="10" rx="1.5"/><path d="M21 10v4"/><rect x="6" y="10" width="8" height="4" fill="currentColor" stroke="none"/>',
  bolt: '<polygon points="13 2 5 13 11 13 10 22 19 10 13 10 13 2" fill="currentColor" stroke="none"/>',
  heart: '<path d="M12 20s-7-4.5-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.5-9 9-9 9z"/>',
  sanity: '<path d="M9 5a4 4 0 0 0-4 4c0 2 1 3 1 5a3 3 0 0 0 3 3h6a3 3 0 0 0 3-3c0-2 1-3 1-5a4 4 0 0 0-4-4"/><path d="M12 5v12M8.5 10h7"/>',
  hunger: '<path d="M7 3v8M5 3v4a2 2 0 0 0 4 0V3M7 11v10M16 3v18M16 3c2.5 1.5 3 4.5 3 7h-3"/>',
  stamina: '<path d="M13 4l-2 5 4 2-3 9M9 9l-4 3M15 7l4 1"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6l8-3z"/>',
  phone: '<path d="M6.5 4h3l1.5 4-2 1.5a11 11 0 0 0 5.5 5.5L16 13l4 1.5v3a2 2 0 0 1-2 2C10.5 19.5 4.5 13.5 4.5 6a2 2 0 0 1 2-2z"/>',
  map: '<polygon points="3 6 9 4 15 6 21 4 21 18 15 20 9 18 3 20"/><path d="M9 4v14M15 6v14"/>',
  pin: '<path d="M12 21s-6-5.6-6-11a6 6 0 1 1 12 0c0 5.4-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/>',
  home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><rect x="10" y="14" width="4" height="6"/>',
  bed: '<path d="M3 17v-7h18v7M3 14h18M6 10V8a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v2M3 17v3M21 17v3"/>',
  vault: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="12" cy="12" r="3.5"/><path d="M12 8.5v7M8.5 12h7"/>',
  bag: '<rect x="5" y="7" width="14" height="14" rx="2.5"/><path d="M9 7V5a3 3 0 0 1 6 0v2M8 13h8"/>',
  gun: '<path d="M3 9h17v4h-8l-1.5 6H7l1.5-6H3z"/><path d="M14 13l1 2.5"/>',
  ammo: '<path d="M7 20V10l2-5 2 5v10H7zM14 20V10l2-5 2 5v10h-4z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1"/>',
  wrench: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L4 17l3 3 5.3-5.3a4 4 0 0 0 5.4-5.4l-2.2 2.2-2.4-2.4 2.2-2.2z"/>',
  medkit: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5h6v2M12 10v7M8.5 13.5h7"/>',
  bandage: '<rect x="3" y="8" width="18" height="8" rx="4"/><path d="M9 8v8M15 8v8M12 10.5v3M10.5 12h3"/>',
  salt: '<polygon points="12 4 20 19 4 19"/><circle cx="12" cy="14" r="1.5" fill="currentColor" stroke="none"/>',
  smoke: '<rect x="9" y="10" width="6" height="11" rx="1"/><path d="M12 10V7M8 5c1-2 3-2 4 0s3 2 4 0"/>',
  flame: '<path d="M12 3c3 4 6 6.5 6 11a6 6 0 1 1-12 0c0-2.8 1.6-5.2 3-7 0 2 1.2 3 2 3 0-2.5.4-5 1-7z"/>',
  eye: '<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  ghost: '<path d="M5 20V11a7 7 0 1 1 14 0v9l-3-2-2 2-2-2-2 2-2-2-3 2z"/><circle cx="9.5" cy="11" r="1.1" fill="currentColor"/><circle cx="14.5" cy="11" r="1.1" fill="currentColor"/>',
  skull: '<circle cx="12" cy="10" r="7"/><path d="M9 17v3h6v-3M9.5 10h.1M14.5 10h.1M12 13v2"/>',
  siren: '<path d="M6 17h12l-1-8a5 5 0 0 0-10 0l-1 8z"/><path d="M4 20h16M12 2v2M4 5l1.5 1.5M20 5l-1.5 1.5"/>',
  badge: '<polygon points="12 3 19 6 17 16 12 21 7 16 5 6"/><circle cx="12" cy="11" r="2.2"/>',
  radio: '<rect x="4" y="8" width="16" height="12" rx="2"/><path d="M8 8l8-4"/><circle cx="9" cy="14" r="2.2"/><path d="M14 12h4M14 16h4"/>',
  car: '<path d="M3 14l2-5h14l2 5v5h-2v-2H5v2H3v-5z"/><circle cx="7" cy="15" r="1.2" fill="currentColor"/><circle cx="17" cy="15" r="1.2" fill="currentColor"/>',
  fuel: '<rect x="5" y="5" width="11" height="15" rx="1.5"/><path d="M8 5V3h5v2M16 9l3 2v7a1 1 0 0 1-2 0v-5"/>',
  sewer: '<circle cx="12" cy="12" r="8"/><path d="M6 10h12M6 14h12M10 6v12M14 6v12"/>',
  key: '<circle cx="8" cy="12" r="4"/><path d="M12 12h9M17 12v3M20 12v2"/>',
  lock: '<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h13v17H6a2 2 0 0 0-2 2V5z"/><path d="M8 7h8M8 11h6"/>',
  trophy: '<path d="M7 4h10v6a5 5 0 0 1-10 0V4zM7 6H4v3a3 3 0 0 0 3 3M17 6h3v3a3 3 0 0 1-3 3M12 15v4M8 20h8"/>',
  star: '<polygon points="12 3 14.8 8.8 21 9.6 16.5 14 17.6 20.2 12 17.2 6.4 20.2 7.5 14 3 9.6 9.2 8.8"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3.5 2"/>',
  moon: '<path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
  alert: '<polygon points="12 3 22 20 2 20"/><path d="M12 9v5M12 17v.5"/>',
  check: '<polyline points="4 12.5 9.5 18 20 6.5"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  balloon: '<ellipse cx="12" cy="10" rx="6" ry="7"/><path d="M12 17c-1 2 1 3 0 5"/>',
  coin: '<circle cx="12" cy="12" r="8"/><path d="M12 7v10M9.5 9.5h4a1.5 1.5 0 0 1 0 3h-3a1.5 1.5 0 0 0 0 3h4"/>',
  volume: '<polygon points="4 9 9 9 14 5 14 19 9 15 4 15"/><path d="M17 9a4 4 0 0 1 0 6M19.5 6.5a7.5 7.5 0 0 1 0 11"/>',
  compass: '<circle cx="12" cy="12" r="9"/><polygon points="15.5 8.5 13 13 8.5 15.5 11 11"/>',
};

export const UI_ICON_COUNT = Object.keys(PATHS).length;

export function uiIcon(name: UiIconName, size = 15, color = 'currentColor'): string {
  const p = PATHS[name] ?? PATHS.star;
  return `<svg class="ui-svg-icon" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:-2px;flex-shrink:0;">${p}</svg>`;
}
