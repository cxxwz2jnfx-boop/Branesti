import type { ItemId } from '../items/ItemDatabase';

/**
 * Shared crisp survival-horror tactical vector SVG icons used by both the 1-6 Hotbar HUD and the Backpack Inventory
 */
export function getItemSvgIcon(id: ItemId, colorHex: number, size = 28): string {
  const c = `#${colorHex.toString(16).padStart(6, '0')}`;
  switch (id) {
    case 'baterie_aa':
    case 'baterie_uzata':
      return `<svg viewBox="0 0 32 32" width="${size}" height="${size}"><rect x="10" y="6" width="12" height="22" rx="1.5" fill="${c}" stroke="#d9e0e8" stroke-width="1.4"/><rect x="13" y="3" width="6" height="3" fill="#cfd6de"/><path d="M16 11v6M13 14h6" stroke="#11151b" stroke-width="2"/></svg>`;
    case 'trusa_prim_ajutor':
      return `<svg viewBox="0 0 32 32" width="${size}" height="${size}"><rect x="4" y="8" width="24" height="18" rx="2" fill="#232830" stroke="#d94848" stroke-width="1.6"/><path d="M12 8V5h8v3" fill="none" stroke="#9aa6b5" stroke-width="1.6"/><path d="M16 12v10M11 17h10" stroke="#e04f4f" stroke-width="3.2"/></svg>`;
    case 'bandaj':
      return `<svg viewBox="0 0 32 32" width="${size}" height="${size}"><rect x="5" y="10" width="22" height="12" rx="4" fill="#d8dde4" stroke="#8b95a3" stroke-width="1.4"/><rect x="12" y="10" width="8" height="12" fill="#e8edf2" stroke="#b84a4a" stroke-width="1.2"/><path d="M16 13v6M13 16h6" stroke="#c93636" stroke-width="1.8"/></svg>`;
    case 'conserva':
    case 'conserva_goala':
      return `<svg viewBox="0 0 32 32" width="${size}" height="${size}"><ellipse cx="16" cy="8" rx="9" ry="3" fill="#b4bec9" stroke="#222" stroke-width="1"/><path d="M7 8v16c0 1.8 4 3 9 3s9-1.2 9-3V8" fill="${c}" stroke="#d6dde6" stroke-width="1.3"/><rect x="8" y="13" width="16" height="7" fill="rgba(12,16,22,0.45)"/></svg>`;
    case 'biscuiti':
      return `<svg viewBox="0 0 32 32" width="${size}" height="${size}"><rect x="6" y="7" width="20" height="18" rx="2.5" fill="${c}" stroke="#f2dec0" stroke-width="1.4"/><circle cx="12" cy="13" r="1.4" fill="#5e3e1c"/><circle cx="20" cy="13" r="1.4" fill="#5e3e1c"/><circle cx="16" cy="19" r="1.4" fill="#5e3e1c"/></svg>`;
    case 'calmante':
      return `<svg viewBox="0 0 32 32" width="${size}" height="${size}"><rect x="9" y="9" width="14" height="18" rx="2" fill="#233245" stroke="#7cb8d9" stroke-width="1.5"/><rect x="11" y="5" width="10" height="4" fill="#cfd8e3"/><rect x="11" y="14" width="10" height="8" fill="#dfe7f0"/><path d="M16 15.5v5M13.5 18h5" stroke="#3b78b8" stroke-width="1.8"/></svg>`;
    case 'canistra_benzina':
      return `<svg viewBox="0 0 32 32" width="${size}" height="${size}"><rect x="7" y="8" width="18" height="20" rx="2" fill="#a62824" stroke="#e8c8c8" stroke-width="1.4"/><path d="M12 8V5h8v3M11 13l10 10M21 13L11 23" stroke="#f0dcdc" stroke-width="1.5"/></svg>`;
    case 'ranga':
      return `<svg viewBox="0 0 32 32" width="${size}" height="${size}"><path d="M7 26L21 9c2-2 5-1 5 2" fill="none" stroke="#9aa8b8" stroke-width="3.6" stroke-linecap="round"/><path d="M21 9c2-2 5-1 5 2" fill="none" stroke="#c93636" stroke-width="3.6" stroke-linecap="round"/></svg>`;
    case 'fumigena':
      return `<svg viewBox="0 0 32 32" width="${size}" height="${size}"><rect x="12" y="10" width="8" height="18" rx="1.5" fill="#c93030" stroke="#e4e8ee" stroke-width="1.3"/><circle cx="16" cy="6.5" r="3.5" fill="#ff922b"/></svg>`;
    case 'apa_minerala':
    case 'apa_sfintita':
      return `<svg viewBox="0 0 32 32" width="${size}" height="${size}"><rect x="11" y="9" width="10" height="19" rx="2.5" fill="${c}" stroke="#e2edf5" stroke-width="1.3"/><rect x="13" y="4" width="6" height="5" fill="#d8e8f2"/>${id === 'apa_sfintita' ? '<path d="M16 13v8M13 16h6" stroke="#ffffff" stroke-width="1.8"/>' : ''}</svg>`;
    case 'sare':
    case 'sare_sfintita':
      return `<svg viewBox="0 0 32 32" width="${size}" height="${size}"><polygon points="16,5 27,25 5,25" fill="${c}" stroke="#dce4ee" stroke-width="1.3"/><circle cx="16" cy="18" r="2.8" fill="#3a4c60"/></svg>`;
    case 'lumanare':
      return `<svg viewBox="0 0 32 32" width="${size}" height="${size}"><rect x="12" y="12" width="8" height="16" rx="1" fill="#e8dfc8" stroke="#9e9278" stroke-width="1.2"/><path d="M16 4c2.4 3.2 2.4 6 0 7.4-2.4-1.4-2.4-4.2 0-7.4z" fill="#ffb84d"/></svg>`;
    case 'tamaie':
      return `<svg viewBox="0 0 32 32" width="${size}" height="${size}"><path d="M9 17h14l-2 9H11z" fill="#9c7a3c" stroke="#e8d6a8" stroke-width="1.3"/><path d="M13 13c0-3 2-3 2-6M18 14c0-3 2-3 2-6" fill="none" stroke="#cfd8e6" stroke-width="1.6" stroke-linecap="round"/></svg>`;
    case 'momeala_sonora':
      return `<svg viewBox="0 0 32 32" width="${size}" height="${size}"><circle cx="16" cy="17" r="8" fill="#293240" stroke="#e8b84b" stroke-width="1.6"/><path d="M7 10a12 12 0 0 1 18 0" fill="none" stroke="#ffcf56" stroke-width="1.6"/><circle cx="16" cy="17" r="3" fill="#ffcf56"/></svg>`;
    case 'torta_improvizata':
      return `<svg viewBox="0 0 32 32" width="${size}" height="${size}"><rect x="14" y="13" width="4" height="15" fill="#6e4b32"/><path d="M16 4c4 4 4 8 0 10-4-2-4-6 0-10z" fill="#ff8c2b"/></svg>`;
    case 'permis_comisar':
      return `<svg viewBox="0 0 32 32" width="${size}" height="${size}"><rect x="4" y="7" width="24" height="18" rx="2" fill="#142648" stroke="#f5c842" stroke-width="1.6"/><polygon points="11,11 12.6,14.5 16.5,14.8 13.5,17.2 14.4,21 11,19 7.6,21 8.5,17.2 5.5,14.8 9.4,14.5" fill="#f5c842"/><line x1="18" y1="13" x2="25" y2="13" stroke="#9ec5ff" stroke-width="2"/><line x1="18" y1="18" x2="24" y2="18" stroke="#9ec5ff" stroke-width="2"/></svg>`;
    case 'talisman_anca':
      return `<svg viewBox="0 0 32 32" width="${size}" height="${size}"><ellipse cx="16" cy="12" rx="7.5" ry="9.5" fill="#e64980" stroke="#f5c842" stroke-width="1.6"/><path d="M16 21.5 Q13 25.5 17 29.5" fill="none" stroke="#f5c842" stroke-width="1.6"/><circle cx="13" cy="9" r="2" fill="rgba(255,255,255,0.65)"/></svg>`;
    case 'ochi_chioara':
      return `<svg viewBox="0 0 32 32" width="${size}" height="${size}"><path d="M3 16 Q16 5 29 16 Q16 27 3 16 Z" fill="#131c29" stroke="#62e6ff" stroke-width="1.6"/><circle cx="16" cy="16" r="6" fill="#d8f6ff"/><circle cx="16" cy="16" r="3.2" fill="#1f8ad4"/><circle cx="16" cy="16" r="1.4" fill="#05080d"/><circle cx="18" cy="14" r="1.1" fill="#ffffff"/></svg>`;
    case 'pistol_9mm':
      return `<svg viewBox="0 0 32 32" width="${size}" height="${size}"><path d="M5 11h21v5H16l-2 10H8l2-10H5z" fill="#3c4654" stroke="#d9e2ec" stroke-width="1.4" stroke-linejoin="round"/><rect x="7" y="12.5" width="16" height="2" fill="#7c8b9e"/><circle cx="24" cy="11" r="1.1" fill="#ff922b"/></svg>`;
    case 'pusca_pompa':
      return `<svg viewBox="0 0 32 32" width="${size}" height="${size}"><path d="M2 17l7-2h20v2.6H16l-1 2H11l-7 3z" fill="#6b4428" stroke="#e4d6c4" stroke-width="1.2" stroke-linejoin="round"/><rect x="11" y="13.5" width="18" height="2.4" fill="#3b4452" stroke="#cfd8e3" stroke-width="0.9"/><rect x="16" y="16.2" width="7" height="2.6" rx="1" fill="#8b5530"/></svg>`;
    case 'pusca_ar':
      return `<svg viewBox="0 0 32 32" width="${size}" height="${size}"><path d="M2 14h28v3.5H19l1 7h-4l-1-7H9l-3 5H2z" fill="#2a3340" stroke="#d6e0ec" stroke-width="1.3" stroke-linejoin="round"/><rect x="11" y="9.5" width="7" height="3.5" rx="1" fill="#18202b" stroke="#62e6ff" stroke-width="1.1"/><line x1="23" y1="15.7" x2="30" y2="15.7" stroke="#9aa8b8" stroke-width="2"/></svg>`;
    case 'munitie_9mm':
      return `<svg viewBox="0 0 32 32" width="${size}" height="${size}"><rect x="7" y="13" width="5" height="13" rx="1" fill="#d9a848" stroke="#f5e3b5" stroke-width="1.1"/><path d="M7 13 Q9.5 7 12 13" fill="#c96b38"/><rect x="13.5" y="13" width="5" height="13" rx="1" fill="#d9a848" stroke="#f5e3b5" stroke-width="1.1"/><path d="M13.5 13 Q16 7 18.5 13" fill="#c96b38"/><rect x="20" y="13" width="5" height="13" rx="1" fill="#d9a848" stroke="#f5e3b5" stroke-width="1.1"/><path d="M20 13 Q22.5 7 25 13" fill="#c96b38"/></svg>`;
    case 'munitie_12g':
      return `<svg viewBox="0 0 32 32" width="${size}" height="${size}"><rect x="6" y="10" width="5.5" height="14" rx="1" fill="#c9302c" stroke="#f0c8c8" stroke-width="1"/><rect x="6" y="21" width="5.5" height="5" fill="#d9a848"/><rect x="13.2" y="10" width="5.5" height="14" rx="1" fill="#c9302c" stroke="#f0c8c8" stroke-width="1"/><rect x="13.2" y="21" width="5.5" height="5" fill="#d9a848"/><rect x="20.5" y="10" width="5.5" height="14" rx="1" fill="#c9302c" stroke="#f0c8c8" stroke-width="1"/><rect x="20.5" y="21" width="5.5" height="5" fill="#d9a848"/></svg>`;
    case 'munitie_ar':
      return `<svg viewBox="0 0 32 32" width="${size}" height="${size}"><rect x="6" y="15" width="4.5" height="12" fill="#c8943a" stroke="#f2dca8" stroke-width="1"/><polygon points="6,15 8.25,6 10.5,15" fill="#d9753b"/><rect x="13.7" y="15" width="4.5" height="12" fill="#c8943a" stroke="#f2dca8" stroke-width="1"/><polygon points="13.7,15 16,6 18.2,15" fill="#d9753b"/><rect x="21.5" y="15" width="4.5" height="12" fill="#c8943a" stroke="#f2dca8" stroke-width="1"/><polygon points="21.5,15 23.75,6 26,15" fill="#d9753b"/></svg>`;
    case 'piese_upgrade':
      return `<svg viewBox="0 0 32 32" width="${size}" height="${size}"><circle cx="16" cy="16" r="7" fill="none" stroke="#62b4d9" stroke-width="3.2"/><circle cx="16" cy="16" r="2.6" fill="#d6e8f5"/><path d="M16 4v4M16 24v4M4 16h4M24 16h4M7.5 7.5l3 3M21.5 21.5l3 3M24.5 7.5l-3 3M10.5 21.5l-3 3" stroke="#9ecae0" stroke-width="2.2" stroke-linecap="round"/></svg>`;
    case 'rucsac_militar':
      return `<svg viewBox="0 0 32 32" width="${size}" height="${size}"><rect x="7" y="9" width="18" height="19" rx="3" fill="#46593d" stroke="#cdd8c5" stroke-width="1.4"/><path d="M11 9V6a5 5 0 0 1 10 0v3" fill="none" stroke="#98a88e" stroke-width="2"/><rect x="10" y="16" width="12" height="8" rx="1.5" fill="#34422d" stroke="#b4c2aa" stroke-width="1.1"/></svg>`;
    case 'joint_amsterdam':
      return `<svg viewBox="0 0 32 32" width="${size}" height="${size}"><polygon points="6,24 9,26 25,10 22,7" fill="#ebe4d2" stroke="#8a7e68" stroke-width="1.2"/><polygon points="6,24 9,26 11,23 8,21" fill="#c79b5b"/><circle cx="24" cy="8.5" r="2.2" fill="#ff6b2b"/><path d="M24 5c0-2 2-2.5 1.5-4M27 7c1.5-1 2.5-2 2-3.5" fill="none" stroke="#8ce99a" stroke-width="1.5" stroke-linecap="round"/></svg>`;
    case 'pachet_tigari':
      return `<svg viewBox="0 0 32 32" width="${size}" height="${size}"><rect x="8" y="8" width="16" height="20" rx="2" fill="#b82e28" stroke="#e6d6bc" stroke-width="1.3"/><rect x="8" y="8" width="16" height="7" fill="#f0ece2"/><rect x="11" y="4" width="3" height="5" fill="#d98a3c"/><rect x="16" y="3" width="3" height="6" fill="#d98a3c"/><line x1="11" y1="21" x2="21" y2="21" stroke="#f0d8a8" stroke-width="1.6"/></svg>`;
    case 'bere_blonda':
      return `<svg viewBox="0 0 32 32" width="${size}" height="${size}"><path d="M13 4h6v5l3 5v13a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2V14l3-5V4z" fill="#6b3812" stroke="#e2c48c" stroke-width="1.3"/><rect x="12" y="16" width="8" height="7" fill="#e8d49c"/><rect x="13" y="3" width="6" height="2.4" fill="#d4a438"/></svg>`;
    default:
      return `<svg viewBox="0 0 32 32" width="${size}" height="${size}"><rect x="6" y="7" width="20" height="18" rx="2" fill="${c}" stroke="#d6dde8" stroke-width="1.3"/></svg>`;
  }
}
