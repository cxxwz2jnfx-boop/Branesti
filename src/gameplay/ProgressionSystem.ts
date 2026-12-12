import type { EventBus } from '../core/EventBus';

export type PerkId =
  | 'ochi_vultur'
  | 'pas_tacut'
  | 'buzunar_adanc'
  | 'incarcator_rapid'
  | 'imunitate_teama'
  | 'negociator_ilfov'
  | 'mecanic_dacia'
  | 'fotojurnalist_pro'
  | 'rezistenta_ger'
  | 'vanator_folclor'
  | 'alchimist_sare'
  | 'supravietuitor_elita';

export interface XpPerkDef {
  id: PerkId;
  nameRo: string;
  descRo: string;
  branch: 'supravietuire' | 'investigatie' | 'lupta' | 'comunitate';
  minLevel: number;
}

export const XP_PERKS: XpPerkDef[] = [
  {
    id: 'ochi_vultur',
    nameRo: 'Ochi de Vultur',
    descRo: '+25% recompensa Lei la fotografiile DSLR si contracte foto.',
    branch: 'investigatie',
    minLevel: 1,
  },
  {
    id: 'pas_tacut',
    nameRo: 'Pas Tacut',
    descRo: '-25% raza de detectie a entitatilor si patrulelor nocturne.',
    branch: 'supravietuire',
    minLevel: 1,
  },
  {
    id: 'buzunar_adanc',
    nameRo: 'Buzunar Adanc',
    descRo: '+4 sloturi suplimentare permanente in rucsac.',
    branch: 'supravietuire',
    minLevel: 1,
  },
  {
    id: 'negociator_ilfov',
    nameRo: 'Negociator de Ilfov',
    descRo: '-15% preturi la cumparare si +20% preturi la vanzare la negustori.',
    branch: 'comunitate',
    minLevel: 1,
  },
  {
    id: 'incarcator_rapid',
    nameRo: 'Mana Sigura',
    descRo: '+20% daune la armele de foc si recul mai controlat.',
    branch: 'lupta',
    minLevel: 2,
  },
  {
    id: 'imunitate_teama',
    nameRo: 'Sange Rece',
    descRo: '-25% scadere de luciditate in Totalitate si langa entitati.',
    branch: 'supravietuire',
    minLevel: 2,
  },
  {
    id: 'mecanic_dacia',
    nameRo: 'Mecanic de Dacia',
    descRo: '-30% consum de benzina si rezistenta sporita pentru Dacia Logan.',
    branch: 'supravietuire',
    minLevel: 2,
  },
  {
    id: 'fotojurnalist_pro',
    nameRo: 'Fotojurnalist Pro',
    descRo: '+25% XP castigat din orice actiune si +25% credibilitate presa.',
    branch: 'investigatie',
    minLevel: 2,
  },
  {
    id: 'rezistenta_ger',
    nameRo: 'Rezistenta la Ger',
    descRo: '-25% scadere a foamei si recuperare mai rapida a rezistentei.',
    branch: 'supravietuire',
    minLevel: 3,
  },
  {
    id: 'vanator_folclor',
    nameRo: 'Vanator de Folclor',
    descRo: '+35% eficienta impotriva celor 6 entitati de folclor si blit mai puternic.',
    branch: 'lupta',
    minLevel: 3,
  },
  {
    id: 'alchimist_sare',
    nameRo: 'Alchimist de Sare',
    descRo: '+35% protectie la cercurile de sare si aparare sporita in nopti de asediu.',
    branch: 'comunitate',
    minLevel: 3,
  },
  {
    id: 'supravietuitor_elita',
    nameRo: 'Supravietuitor de Elita',
    descRo: '+25% bonus zilnic in Lei la rasarit si rezistenta generala la daune.',
    branch: 'comunitate',
    minLevel: 4,
  },
];

export type FactionId = 'localnici' | 'politie' | 'contrabandisti' | 'presa';

export interface FactionDef {
  id: FactionId;
  nameRo: string;
  leaderRo: string;
  benefitRo: string;
  color: string;
}

export const FACTIONS: FactionDef[] = [
  {
    id: 'localnici',
    nameRo: 'Localnici Branesti',
    leaderRo: 'Tanasescu David & Mircea Cimpoeas',
    benefitRo: 'Reduceri pana la 20% la Magazinul Mixt si ajutor din partea supravietuitorilor.',
    color: '#4ce8ff',
  },
  {
    id: 'politie',
    nameRo: 'Politia Romana · Post Branesti',
    leaderRo: 'Comisar-Sef Mihai Postolache',
    benefitRo: 'Permis de circulatie la filtre, sprijin 112 rapid si Finalul Evacuarii.',
    color: '#3b82ff',
  },
  {
    id: 'contrabandisti',
    nameRo: 'Reteaua de Contrabanda',
    leaderRo: 'Connect-R & Intermediari DN3',
    benefitRo: 'Scade suprataxa pe marfa rara, arme si munitie de contrabanda.',
    color: '#f5c842',
  },
  {
    id: 'presa',
    nameRo: 'Presa Independenta · Dosarul Pustnicu',
    leaderRo: 'Redactiile din Bucuresti & Ilfov',
    benefitRo: 'Bonusuri crescute la contracte foto DSLR si deblocarea Adevarului Complet.',
    color: '#6ad49a',
  },
];

export interface BestiaryCodexEntry {
  id: string;
  nameRo: string;
  category: 'urban' | 'folclor' | 'elita';
  habitatRo: string;
  counterplayRo: string;
}

export const BESTIARY_CODEX: BestiaryCodexEntry[] = [
  { id: 'pandar', nameRo: 'Oliver Varga Leonard (Pandarul)', category: 'elita', habitatRo: 'Parcul Branesti, DN3 si curti intunecate', counterplayRo: 'Blit DSLR Xenon, Apa Sfintita sau foc sustinut.' },
  { id: 'smiler', nameRo: 'Zambitorul (Smiler)', category: 'urban', habitatRo: 'Alei laturalnice si zona Liceelor', counterplayRo: 'Mentine lumina lanternei directa sau foloseste pusca 12G.' },
  { id: 'revenant', nameRo: 'Strigoiul (Revenant)', category: 'urban', habitatRo: 'Cimitir, Biserica si curti abandonate', counterplayRo: 'Cerc de sare sfintita, arma de foc sau retragere in Casa Sigura.' },
  { id: 'iele', nameRo: 'Ielele', category: 'folclor', habitatRo: 'Poienile din Padurea Pustnicu si malul lacului', counterplayRo: 'Nu te apropia de hora luminoasa; fotografiaza de la distanta.' },
  { id: 'pricolici', nameRo: 'Pricoliciul', category: 'folclor', habitatRo: 'Marginea padurii, Cantonul Silvic si drumuri izolate', counterplayRo: 'Fumigena tactica taie urma; foc rapid din arma de foc.' },
  { id: 'muma_padurii', nameRo: 'Muma Padurii', category: 'folclor', habitatRo: 'Inima Padurii Pustnicu si Cantonul Silvic', counterplayRo: 'Foc, sare sfintita si blit DSLR pentru a intrerupe vraja.' },
  { id: 'corbii', nameRo: 'Corbii', category: 'folclor', habitatRo: 'Halta CFR, linii electrice si acoperisuri', counterplayRo: 'Declanseaza blitul DSLR sau un foc de avertisment pentru a risipi stolul.' },
  { id: 'dublura', nameRo: 'Dublura', category: 'folclor', habitatRo: 'Cartiere rezidentiale si piete in Penumbra', counterplayRo: 'Filtrul IR al camerei DSLR dezvaluie forma reala (+40% daune).' },
  { id: 'doamna_alba', nameRo: 'Doamna Alba', category: 'folclor', habitatRo: 'Podul si Lacul Pustnicu in ceata nocturna', counterplayRo: 'Ingheata cand este privita direct; blitul DSLR o disipeaza.' },
  { id: 'sobolanii', nameRo: 'Sobolanii', category: 'urban', habitatRo: 'Reteaua de canalizare si subsoluri umede', counterplayRo: 'Fasciculul puternic al lanternei sau fumigena ii imprastie.' },
  { id: 'capcaunul', nameRo: 'Capcaunul', category: 'elita', habitatRo: 'Cordonul de Est, zone industriale si nopti de asediu', counterplayRo: 'Evita sarja laterala; loveste cu calibru 12G / AR dupa blocaj.' },
];

export type CollectibleCategory = 'ziar' | 'caseta' | 'relicva';

export interface CollectibleDef {
  id: string;
  category: CollectibleCategory;
  titleRo: string;
  districtRo: string;
  snippetRo: string;
}

const PRESS_TITLES: [string, string, string][] = [
  ['Gazeta de Ilfov — 14 Octombrie', 'Parcul Branesti', 'Primul articol despre oprirea neexplicata a ceasurilor din centrul comunei.'],
  ['Anunt Primaria Branesti #09', 'Primaria Branesti', 'Ordin provizoriu privind limitarea deplasarilor dupa ora 21:00.'],
  ['Buletin Meteo — Eclipsa Persistenta', 'Zona Liceelor', 'Observatorul semnaleaza o refractie atmosferica anormala deasupra Ilfovului.'],
  ['Comunicat CFR — Trenul R 8012', 'Halta CFR Branesti', 'Garniturile nu mai opresc la peronul Branesti-Sat pana la noi dispozitii.'],
  ['Nota Cantonului Silvic #17', 'Cantonul Silvic', 'Padurarii raporteaza marcaje proaspete pe trunchiuri la 2,4 metri inaltime.'],
  ['Raport DSP — Apa Lacului Pustnicu', 'Pod & Lac Pustnicu', 'Probele din lac arata particule feromagnetice necunoscute.'],
  ['Ziarul Curierul DN3', 'Bulevardul DN3', 'Coloanele de masini spre Bucuresti au fost intoarse la filtrul de vest.'],
  ['Biletul Directorului de Liceu', 'Zona Liceelor', 'Elevii au fost trimisi acasa; sala de sport a ramas incuiata cu sigiliu.'],
  ['Foaie de Parcurs Politia Locala', 'Post Politie', 'Echipajele semnaleaza pierderi de semnal radio la fiecare miez de noapte.'],
  ['Decupaj Monitorul Rural', 'Magazin Mixt', 'Stocurile de baterii AA si lumanari s-au epuizat in prima seara.'],
  ['Avertisment Electrica Ilfov', 'Cartier Nord', 'Transformatorul de pe strada principala sufera caderi ciclice de tensiune.'],
  ['Protocol Cordon Sanitar v1', 'Cordon Vest', 'Accesul civililor in afara perimetrului este suspendat pe termen nedeterminat.'],
  ['Scrisoare Catre Redactie', 'Cartier Sud', 'Un localnic sustine ca a vazut silueta lui Oliver Varga langa foisor.'],
  ['Harta Veche a Canalizarii 1984', 'Subteran Canalizare', 'Planul galeriilor colectoare care leaga parcul de zona industriala.'],
  ['Registru Parohial Branesti', 'Biserica Branesti', 'Insemnari din 1952 despre o alta saptamana cu cer intunecat peste Pustnicu.'],
  ['Proces-Verbal Auto Abandonat', 'DN3 Est', 'Vehicul gasit cu motorul cald si farurile aprinse, fara sofer.'],
  ['Comunicat Presa — Dosarul Pustnicu', 'Primaria Branesti', 'Scurgere de informatii despre o statie meteorologica secreta in padure.'],
  ['Extras Jurnal Medical', 'Magazin Mixt', 'Simptome comune: insomnie, tinnitus si halucinatii periferice dupa 02:00.'],
  ['Avertizare Silvica — Lupi', 'Padurea Pustnicu', 'Haitelor li s-a schimbat comportamentul; evita focul dar ataca solitarii.'],
  ['Editie Speciala — Carantina Continua', 'Parcul Branesti', 'Niciun termen oficial de ridicare a filtrului; comuna ramane izolata.'],
];

const TAPE_TITLES: [string, string, string][] = [
  ['Caseta #01 — Vocea lui Tanasescu David', 'Parcul Branesti', '"Daca gasesti banda asta, tine bateria plina si nu iesi fara blitz."'],
  ['Caseta #02 — Apel 112 Intrerupt', 'Post Politie', 'Zgomot de fond metalic urmat de instructiunile Comisarului Postolache.'],
  ['Caseta #03 — Inregistrare Peron CFR', 'Halta CFR Branesti', 'Fluier de locomotiva in mijlocul noptii, desi linia e inchisa.'],
  ['Caseta #04 — Dialog la Magazin Mixt', 'Magazin Mixt', 'Mircea Cimpoeas si Neagu Andrei inventariaza conservele ramase.'],
  ['Caseta #05 — Turnul de Observatie', 'Cantonul Silvic', 'Padurarul descrie lumini verzi miscandu-se in cerc prin poiana.'],
  ['Caseta #06 — Sub Podul Pustnicu', 'Pod & Lac Pustnicu', 'Sunet de pasi pe asfalt umed si un plans indepartat de femeie.'],
  ['Caseta #07 — Emisie 104.7 FM Pirat', 'Zona Liceelor', 'Muzica intrerupta de o numaratoare calma in limba romana.'],
  ['Caseta #08 — Raport Patrola Gogoasa', 'Bulevardul DN3', 'Alexandru Gogoasa raporteaza o umbra uriasa traversand DN3.'],
  ['Caseta #09 — Raport Pitea Ariana', 'Cordon Vest', 'Confirmare vizuala a unor semne ciudate vizibile doar pe camera termica.'],
  ['Caseta #10 — Clopotul de la 03:00', 'Biserica Branesti', 'Anton Teodor explica de ce sarea sfintita opreste trecerea peste prag.'],
  ['Caseta #11 — Interviu Connect-R', 'Halta CFR Branesti', 'Glume de peron despre trenul spre Amsterdam si linistea stranie din gara.'],
  ['Caseta #12 — Jurnal Canalizare', 'Subteran Canalizare', 'Ecou de picaturi si zgarieturi rapide pe peretii de beton.'],
  ['Caseta #13 — Marturie Banica Victor', 'Cartier Nord', 'Ascunzatoarea DVR si codul seifului pastrat pentru grup.'],
  ['Caseta #14 — Semnalul de la Releu', 'Parcul Branesti', 'Frecventa de 107.9 FM transmite coordonate ale anomaliilor IR.'],
  ['Caseta #15 — Noaptea Penei de Curent', 'Cartier Sud', 'Momentul exact in care toate becurile stradale s-au stins simultan.'],
  ['Caseta #16 — Banda Deteriorata', 'Padurea Pustnicu', 'Soapte suprapuse identice cu vocea celui care asculta inregistrarea.'],
  ['Caseta #17 — Planul de Evacuare', 'Primaria Branesti', 'Lista cu cele 3 rute posibile dincolo de cordonul de vest.'],
  ['Caseta #18 — Nota lui Gherman David', 'Zona Liceelor', 'Sfat despre cum se monteaza baricadele la ferestrele Caselor Sigure.'],
  ['Caseta #19 — Zgomot de Motor Gol', 'DN3 Est', 'O masina fara sofer trece pe langa microfon la 30 km/h.'],
  ['Caseta #20 — Mesaj Final Dosar Pustnicu', 'Cantonul Silvic', '"Nu uita pozele. Fara ele, nimeni din afara nu va crede ce e aici."'],
];

const RELIC_TITLES: [string, string, string][] = [
  ['Carte Postala Branesti 1978', 'Parcul Branesti', 'Imagine color cu lacul Pustnicu intr-o vara insorita.'],
  ['Insigna Silvica Ruginita', 'Cantonul Silvic', 'Emblema veche a ocolului silvic din marginea padurii.'],
  ['Cheie de Peron CFR', 'Halta CFR Branesti', 'Cheie patrata din alama pentru cabinele de tren.'],
  ['Fisa de Catalog Liceul Silvic', 'Zona Liceelor', 'Pagina ingalbenita cu note despre flora padurii Pustnicu.'],
  ['Moneda Veche 100 Lei', 'Magazin Mixt', 'Gasita sub tejgheaua magazinului lui Mircea Cimpoeas.'],
  ['Talisman de Sare Impletit', 'Biserica Branesti', 'Punguta de in umpluta cu sare grunjoasa si busuioc uscat.'],
  ['Busola Dereglata', 'Padurea Pustnicu', 'Acul se invarte incet ori de cate ori se apropie o anomalie IR.'],
  ['Bilet de Autobuz Ilfov', 'Bulevardul DN3', 'Cursele regulate catre Bucuresti s-au oprit in prima zi de eclipsa.'],
  ['Ecuson Presa Locala', 'Primaria Branesti', 'Legitimatie plastifiata patata de ploaie.'],
  ['Fluer de Politie Vechi', 'Post Politie', 'Fluer metalic folosit inaintea statiilor digitale.'],
  ['Lampa de Buzunar 1990', 'Cartier Nord', 'Carcasa metalica cu filtru rosu de semnalizare.'],
  ['Pana Neagra de Corb', 'Halta CFR Branesti', 'Pana anormal de mare cu reflexe metalice albastrui.'],
  ['Sticluta cu Apa din Lac', 'Pod & Lac Pustnicu', 'Continutul ramane tulbure si rece chiar si in casa incalzita.'],
  ['Carnet cu Schite de Monstri', 'Cartier Sud', 'Desene rapide facute de un supravietuitor anonim.'],
  ['Breloc Dacia 1310', 'DN3 Est', 'Suvenir metalic gasit intr-un torpedou abandonat.'],
  ['Lumanare de Ceara Neagra', 'Biserica Branesti', 'Arde cu flacara albastra cand se apropie un Strigoi.'],
  ['Cartela Telefonica Romtelecom', 'Parcul Branesti', 'Amintire din cabina telefonica de langa Primarie.'],
  ['Filtru Foto Infrarosu Spart', 'Zona Liceelor', 'Jumatate de lentila de sticla intunecata 720nm.'],
  ['Sigiliu de Plumb Canalizare', 'Subteran Canalizare', 'Eticheta de inspectie rupta din interior.'],
  ['Fotografie Polaroid Ars pe Margini', 'Cantonul Silvic', 'Silueta soarelui negru peste coroana stejarilor din Pustnicu.'],
];

export const COLLECTIBLES_60: CollectibleDef[] = [
  ...PRESS_TITLES.map(([titleRo, districtRo, snippetRo], i) => ({
    id: `ziar_${String(i + 1).padStart(2, '0')}`,
    category: 'ziar' as const,
    titleRo,
    districtRo,
    snippetRo,
  })),
  ...TAPE_TITLES.map(([titleRo, districtRo, snippetRo], i) => ({
    id: `caseta_${String(i + 1).padStart(2, '0')}`,
    category: 'caseta' as const,
    titleRo,
    districtRo,
    snippetRo,
  })),
  ...RELIC_TITLES.map(([titleRo, districtRo, snippetRo], i) => ({
    id: `relicva_${String(i + 1).padStart(2, '0')}`,
    category: 'relicva' as const,
    titleRo,
    districtRo,
    snippetRo,
  })),
];

export interface LifetimeStats {
  daysSurvived: number;
  nightsSurvived: number;
  monstersDefeated: number;
  photosTaken: number;
  anomaliesCaptured: number;
  questsCompleted: number;
  contractsCompleted: number;
  itemsCrafted: number;
  siegesSurvived: number;
  metersDriven: number;
  leiEarned: number;
  leiSpent: number;
  endingsUnlocked: string[];
}

export interface SerializedProgression {
  xp: number;
  level: number;
  perkPoints: number;
  unlockedPerks: PerkId[];
  reputations: Record<FactionId, number>;
  discoveredCreatures: string[];
  collectibles: string[];
  stats: LifetimeStats;
}

export function xpNeededForLevel(level: number): number {
  return 120 + Math.max(0, level - 1) * 80;
}

export function getFactionTierRo(rep: number): string {
  if (rep >= 85) return 'Legenda';
  if (rep >= 60) return 'Respectat';
  if (rep >= 35) return 'Aliat';
  if (rep >= 15) return 'Cunoscut';
  return 'Necunoscut';
}

/**
 * Long-form survival progression system (Phase 4.4):
 * - XP, Survivor Levels & 12 gameplay-impacting Perks
 * - 4 Faction Reputation tracks affecting shop economy & endings
 * - Lifetime Stats tracker
 * - Bestiary Codex (11 entities) & 60 Branesti Archive Collectibles
 */
export class ProgressionSystem {
  public xp = 0;
  public level = 1;
  public perkPoints = 1;
  public unlockedPerks = new Set<PerkId>();
  public reputations: Record<FactionId, number> = {
    localnici: 15,
    politie: 15,
    contrabandisti: 5,
    presa: 10,
  };
  public discoveredCreatures = new Set<string>();
  public collectibles = new Set<string>();
  public stats: LifetimeStats = {
    daysSurvived: 1,
    nightsSurvived: 0,
    monstersDefeated: 0,
    photosTaken: 0,
    anomaliesCaptured: 0,
    questsCompleted: 0,
    contractsCompleted: 0,
    itemsCrafted: 0,
    siegesSurvived: 0,
    metersDriven: 0,
    leiEarned: 120,
    leiSpent: 0,
    endingsUnlocked: [],
  };

  constructor(private bus?: EventBus) {}

  public reset(): void {
    this.xp = 0;
    this.level = 1;
    this.perkPoints = 1;
    this.unlockedPerks.clear();
    this.reputations = { localnici: 15, politie: 15, contrabandisti: 5, presa: 10 };
    this.discoveredCreatures.clear();
    this.collectibles.clear();
    this.stats = {
      daysSurvived: 1,
      nightsSurvived: 0,
      monstersDefeated: 0,
      photosTaken: 0,
      anomaliesCaptured: 0,
      questsCompleted: 0,
      contractsCompleted: 0,
      itemsCrafted: 0,
      siegesSurvived: 0,
      metersDriven: 0,
      leiEarned: 120,
      leiSpent: 0,
      endingsUnlocked: [],
    };
  }

  public hasPerk(id: PerkId): boolean {
    return this.unlockedPerks.has(id);
  }

  public addXp(baseAmount: number, reasonRo?: string): boolean {
    const mult = this.hasPerk('fotojurnalist_pro') ? 1.25 : 1.0;
    const gain = Math.max(1, Math.round(baseAmount * mult));
    this.xp += gain;
    let leveledUp = false;
    while (this.xp >= xpNeededForLevel(this.level)) {
      this.xp -= xpNeededForLevel(this.level);
      this.level++;
      this.perkPoints++;
      leveledUp = true;
      this.bus?.emit('sfxTrigger', { id: 'event_win', volume: 0.72 });
      this.bus?.emit('toast', {
        text: `NIVEL NOU (${this.level})! Ai primit +1 Punct de Abilitate (Tab -> Progres & Codex).`,
        kind: 'success',
      });
    }
    if (!leveledUp && reasonRo && gain >= 40) {
      this.bus?.emit('toast', { text: `+${gain} XP (${reasonRo})`, kind: 'info' });
    }
    return leveledUp;
  }

  public unlockPerk(id: PerkId): { ok: boolean; reasonRo?: string } {
    const def = XP_PERKS.find((p) => p.id === id);
    if (!def) return { ok: false, reasonRo: 'Abilitate necunoscuta.' };
    if (this.unlockedPerks.has(id)) return { ok: false, reasonRo: 'Deja deblocata.' };
    if (this.level < def.minLevel) {
      return { ok: false, reasonRo: `Necesita Nivel ${def.minLevel}.` };
    }
    if (this.perkPoints < 1) {
      return { ok: false, reasonRo: 'Nu ai puncte de abilitate disponibile.' };
    }
    this.perkPoints--;
    this.unlockedPerks.add(id);
    this.bus?.emit('sfxTrigger', { id: 'event_win', volume: 0.65 });
    this.bus?.emit('toast', {
      text: `Abilitate deblocata: ${def.nameRo} — ${def.descRo}`,
      kind: 'success',
    });
    return { ok: true };
  }

  public addReputation(faction: FactionId, delta: number): number {
    const prev = this.reputations[faction] ?? 0;
    const next = Math.max(0, Math.min(100, Math.round(prev + delta)));
    this.reputations[faction] = next;
    return next;
  }

  public discoverCreature(creatureId: string): boolean {
    const norm = creatureId.toLowerCase().trim();
    if (!BESTIARY_CODEX.some((b) => b.id === norm)) return false;
    if (this.discoveredCreatures.has(norm)) return false;
    this.discoveredCreatures.add(norm);
    this.addXp(45, 'Bestiar Codex');
    const entry = BESTIARY_CODEX.find((b) => b.id === norm);
    this.bus?.emit('toast', {
      text: `Codex actualizat (${this.discoveredCreatures.size}/11): ${entry?.nameRo ?? norm}`,
      kind: 'info',
    });
    return true;
  }

  public collectItem(id: string): CollectibleDef | null {
    const def = COLLECTIBLES_60.find((c) => c.id === id);
    if (!def || this.collectibles.has(id)) return null;
    this.collectibles.add(id);
    this.addXp(25);
    this.addReputation('presa', 2);
    this.bus?.emit('toast', {
      text: `Arhiva Branesti (${this.collectibles.size}/60): ${def.titleRo}`,
      kind: 'success',
    });
    return def;
  }

  public collectNextInCategoryOrDistrict(districtHint?: string, category?: CollectibleCategory): CollectibleDef | null {
    const pool = COLLECTIBLES_60.filter((c) => {
      if (this.collectibles.has(c.id)) return false;
      if (category && c.category !== category) return false;
      return true;
    });
    if (pool.length === 0) return null;
    const normHint = (districtHint ?? '').toLowerCase();
    const matched = normHint
      ? pool.find((c) => normHint.includes(c.districtRo.toLowerCase().split(' ')[0]))
      : undefined;
    const chosen = matched ?? pool[0];
    return this.collectItem(chosen.id);
  }

  public recordEnding(endingId: string): void {
    if (!this.stats.endingsUnlocked.includes(endingId)) {
      this.stats.endingsUnlocked.push(endingId);
      this.addXp(180, 'Final de Poveste');
    }
  }

  /**
   * 2+ hour survival economy price curve:
   * - Localnici reputation lowers Mircea prices up to -20%
   * - Contrabandisti reputation lowers black-market surcharge up to -22%
   * - Negociator de Ilfov perk gives an extra -15% buy discount & +20% sell bonus
   * - Late-game quarantine scarcity gently nudges prices +2% per week (capped +20%)
   */
  public getBuyPriceMultiplier(vendor: 'mircea' | 'connect_r' | 'contraband', day = 1): number {
    const weeks = Math.max(0, Math.floor((day - 1) / 7));
    const scarcity = Math.min(0.2, weeks * 0.02);
    let repDiscount = 0;
    if (vendor === 'mircea') {
      repDiscount = (this.reputations.localnici / 100) * 0.2;
    } else {
      repDiscount = (this.reputations.contrabandisti / 100) * 0.22;
    }
    const perkDiscount = this.hasPerk('negociator_ilfov') ? 0.15 : 0;
    return Math.max(0.62, Number((1 + scarcity - repDiscount - perkDiscount).toFixed(2)));
  }

  public getSellPriceMultiplier(): number {
    const repBonus = (this.reputations.localnici / 100) * 0.15;
    const perkBonus = this.hasPerk('negociator_ilfov') ? 0.2 : 0;
    return Number((1 + repBonus + perkBonus).toFixed(2));
  }

  public getPhotoPayoutMultiplier(): number {
    const pressBonus = (this.reputations.presa / 100) * 0.25;
    const perkBonus = this.hasPerk('ochi_vultur') ? 0.25 : 0;
    return Number((1 + pressBonus + perkBonus).toFixed(2));
  }

  public getDamageMultiplier(isFolklore = false): number {
    let m = 1;
    if (this.hasPerk('incarcator_rapid')) m *= 1.2;
    if (isFolklore && this.hasPerk('vanator_folclor')) m *= 1.35;
    return m;
  }

  public getStealthNoiseMultiplier(): number {
    return this.hasPerk('pas_tacut') ? 0.75 : 1.0;
  }

  public getSanityDrainMultiplier(): number {
    return this.hasPerk('imunitate_teama') ? 0.75 : 1.0;
  }

  public getFuelDrainMultiplier(): number {
    return this.hasPerk('mecanic_dacia') ? 0.7 : 1.0;
  }

  public getMorningLeiBonus(baseLei: number): number {
    const mult = this.hasPerk('supravietuitor_elita') ? 1.25 : 1.0;
    return Math.round(baseLei * mult);
  }

  public serialize(): SerializedProgression {
    return {
      xp: this.xp,
      level: this.level,
      perkPoints: this.perkPoints,
      unlockedPerks: Array.from(this.unlockedPerks),
      reputations: { ...this.reputations },
      discoveredCreatures: Array.from(this.discoveredCreatures),
      collectibles: Array.from(this.collectibles),
      stats: { ...this.stats, endingsUnlocked: [...this.stats.endingsUnlocked] },
    };
  }

  public deserialize(raw?: SerializedProgression): void {
    this.reset();
    if (!raw) return;
    this.xp = raw.xp ?? 0;
    this.level = Math.max(1, raw.level ?? 1);
    this.perkPoints = Math.max(0, raw.perkPoints ?? 0);
    if (Array.isArray(raw.unlockedPerks)) {
      for (const p of raw.unlockedPerks) this.unlockedPerks.add(p);
    }
    if (raw.reputations) {
      this.reputations = {
        localnici: raw.reputations.localnici ?? 15,
        politie: raw.reputations.politie ?? 15,
        contrabandisti: raw.reputations.contrabandisti ?? 5,
        presa: raw.reputations.presa ?? 10,
      };
    }
    if (Array.isArray(raw.discoveredCreatures)) {
      for (const c of raw.discoveredCreatures) this.discoveredCreatures.add(c);
    }
    if (Array.isArray(raw.collectibles)) {
      for (const c of raw.collectibles) this.collectibles.add(c);
    }
    if (raw.stats) {
      this.stats = {
        ...this.stats,
        ...raw.stats,
        endingsUnlocked: Array.isArray(raw.stats.endingsUnlocked) ? [...raw.stats.endingsUnlocked] : [],
      };
    }
  }
}
