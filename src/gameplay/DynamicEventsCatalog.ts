import type { LandmarkId } from '../gis/BranestiGIS';
import type { ItemId } from '../items/ItemDatabase';

export type DynamicEventKind =
  | 'anca_balloons'
  | 'fa_i_poza_chioarei'
  | 'postolache_surge'
  | 'supply_drop'
  | 'convoy_mai'
  | 'blackout_transformer'
  | 'ghost_radio_broadcast'
  | 'cfr_derailed_crate'
  | 'lake_fog_surge'
  | 'smuggler_drop'
  | 'church_bell_omen'
  | 'stray_police_beacon'
  | 'forest_flare_sos'
  | 'abandoned_ambulance'
  | 'eclipse_solar_spike'
  | 'cordon_airdrop';

export interface DynamicEventTemplate {
  kind: DynamicEventKind;
  titleRo: string;
  descRo: string;
  preferredZone: LandmarkId;
  accentHex: number;
  accentCss: string;
  mode: 'supply' | 'relay';
  rewardLei: number;
  rewardItems: { itemId: ItemId; qty: number }[];
}

/**
 * 16 Dynamic Branesti World Events (4 original signature milestones + 12 rotating encounters).
 */
export const DYNAMIC_WORLD_EVENTS: DynamicEventTemplate[] = [
  { kind: 'anca_balloons', titleRo: 'Sparge Baloanele cu Anca', descRo: 'Găsește-o pe Anca și sparge cele 6 baloane plutitoare.', preferredZone: 'parc', accentHex: 0xff5fa2, accentCss: '#f06595', mode: 'supply', rewardLei: 160, rewardItems: [{ itemId: 'talisman_anca', qty: 1 }] },
  { kind: 'fa_i_poza_chioarei', titleRo: 'Fa-i Poza Chioarei', descRo: 'Fotografiază fantoma cu ochi de sticlă cu camera DSLR.', preferredZone: 'biserica', accentHex: 0x62e6ff, accentCss: '#38d9f5', mode: 'relay', rewardLei: 160, rewardItems: [{ itemId: 'ochi_chioara', qty: 1 }] },
  { kind: 'postolache_surge', titleRo: 'Releul lui Mihai Postolache', descRo: 'Stabilizează releul radio MAI de pe strada.', preferredZone: 'primarie', accentHex: 0x4d94ff, accentCss: '#4d94ff', mode: 'relay', rewardLei: 120, rewardItems: [{ itemId: 'permis_comisar', qty: 1 }] },
  { kind: 'supply_drop', titleRo: 'Lada de Provizii de Urgență', descRo: 'Recuperează lada de provizii parasutata în zona.', preferredZone: 'magazin', accentHex: 0x52ff9a, accentCss: '#52ff9a', mode: 'supply', rewardLei: 95, rewardItems: [{ itemId: 'trusa_prim_ajutor', qty: 1 }, { itemId: 'baterie_aa', qty: 2 }] },

  // 12 New Dynamic Branesti Events (Phase 4.3)
  { kind: 'convoy_mai', titleRo: 'Convoi MAI Oprit pe DN3', descRo: 'Recuperează trusa tactică lasata de echipajul de escorta.', preferredZone: 'primarie', accentHex: 0x3b82f6, accentCss: '#60a5fa', mode: 'supply', rewardLei: 110, rewardItems: [{ itemId: 'munitie_9mm', qty: 12 }, { itemId: 'bandaj', qty: 2 }] },
  { kind: 'blackout_transformer', titleRo: 'Transformator Supraincarcat', descRo: 'Resetează transformatorul înainte să cada curentul in cartier.', preferredZone: 'licee', accentHex: 0xf59e0b, accentCss: '#fbbf24', mode: 'relay', rewardLei: 130, rewardItems: [{ itemId: 'baterie_aa', qty: 3 }, { itemId: 'siguranta_40a', qty: 1 }] },
  { kind: 'ghost_radio_broadcast', titleRo: 'Transmisiune Fantoma 98.2 FM', descRo: 'Localizeaza emitatorul clandestin și inregistreaza semnalul.', preferredZone: 'parc', accentHex: 0xa855f7, accentCss: '#c084fc', mode: 'relay', rewardLei: 115, rewardItems: [{ itemId: 'piese_upgrade', qty: 2 }] },
  { kind: 'cfr_derailed_crate', titleRo: 'Lada Cazuta din Trenul CFR', descRo: 'Recuperează proviziile căzute lângă peronul Haltei Brănești-Sat.', preferredZone: 'halta', accentHex: 0xf97316, accentCss: '#fb923c', mode: 'supply', rewardLei: 105, rewardItems: [{ itemId: 'canistra_benzina', qty: 1 }, { itemId: 'conserva', qty: 2 }] },
  { kind: 'lake_fog_surge', titleRo: 'Val de Ceata pe Lacul Pustnicu', descRo: 'Aprinde baliza de orientare de lângă Podul Pustnicu.', preferredZone: 'pod', accentHex: 0x06b6d4, accentCss: '#22d3ee', mode: 'relay', rewardLei: 125, rewardItems: [{ itemId: 'apa_sfintita', qty: 1 }, { itemId: 'sare_sfintita', qty: 1 }] },
  { kind: 'smuggler_drop', titleRo: 'Colet Contrabanda Ascuns', descRo: 'Ridică pachetul pietei negre înainte sa-l gaseasca patrulele.', preferredZone: 'magazin', accentHex: 0xef4444, accentCss: '#f87171', mode: 'supply', rewardLei: 145, rewardItems: [{ itemId: 'munitie_ar', qty: 16 }, { itemId: 'pachet_tigari', qty: 1 }] },
  { kind: 'church_bell_omen', titleRo: 'Clopotul Bisericii Bate Singur', descRo: 'Oprește mecanismul clopotnitei și recuperează tamaia.', preferredZone: 'biserica', accentHex: 0xeab308, accentCss: '#facc15', mode: 'relay', rewardLei: 120, rewardItems: [{ itemId: 'tamaie', qty: 2 }, { itemId: 'apa_sfintita', qty: 1 }] },
  { kind: 'stray_police_beacon', titleRo: 'Baliza SOS Poliție', descRo: 'Recuperează stația de rezerva a unui echipaj de pe DN3.', preferredZone: 'politie', accentHex: 0x2563eb, accentCss: '#3b82f6', mode: 'relay', rewardLei: 115, rewardItems: [{ itemId: 'munitie_12g', qty: 8 }, { itemId: 'baterie_aa', qty: 2 }] },
  { kind: 'forest_flare_sos', titleRo: 'Semnal SOS in Pădurea Pustnicu', descRo: 'Ajungi la rachetă de semnalizare de lângă Cantonul Silvic.', preferredZone: 'canton', accentHex: 0xf43f5e, accentCss: '#fb7185', mode: 'supply', rewardLei: 150, rewardItems: [{ itemId: 'fumigena', qty: 2 }, { itemId: 'piese_upgrade', qty: 2 }] },
  { kind: 'abandoned_ambulance', titleRo: 'Salvare Abandonată lângă Licee', descRo: 'Recuperează trusele medicale din ambulanta oprită.', preferredZone: 'licee', accentHex: 0x10b981, accentCss: '#34d399', mode: 'supply', rewardLei: 100, rewardItems: [{ itemId: 'trusa_prim_ajutor', qty: 1 }, { itemId: 'calmante', qty: 2 }] },
  { kind: 'eclipse_solar_spike', titleRo: 'Vârf Magnetic al Eclipsei', descRo: 'Calibreaza antena meteo din piata centrală.', preferredZone: 'parc', accentHex: 0xf59e0b, accentCss: '#f5b841', mode: 'relay', rewardLei: 135, rewardItems: [{ itemId: 'piese_upgrade', qty: 3 }] },
  { kind: 'cordon_airdrop', titleRo: 'Parasutare Umanitara Cordon', descRo: 'Fii primul la containerul umanitar lansat peste Brănești.', preferredZone: 'pod', accentHex: 0x22c55e, accentCss: '#4ade80', mode: 'supply', rewardLei: 165, rewardItems: [{ itemId: 'conserva', qty: 3 }, { itemId: 'apa_minerala', qty: 2 }, { itemId: 'piese_upgrade', qty: 2 }] },
];
