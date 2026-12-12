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
    descRo: '+25% recompensa Lei la fotografiile DSLR și contracte foto.',
    branch: 'investigatie',
    minLevel: 1,
  },
  {
    id: 'pas_tacut',
    nameRo: 'Pas Tăcut',
    descRo: '-25% raza de detecție a entitatilor și patrulelor nocturne.',
    branch: 'supravietuire',
    minLevel: 1,
  },
  {
    id: 'buzunar_adanc',
    nameRo: 'Buzunar Adânc',
    descRo: '+4 sloturi suplimentare permanente în rucsac.',
    branch: 'supravietuire',
    minLevel: 1,
  },
  {
    id: 'negociator_ilfov',
    nameRo: 'Negociator de Ilfov',
    descRo: '-15% prețuri la cumpărare si +20% prețuri la vânzare la negustori.',
    branch: 'comunitate',
    minLevel: 1,
  },
  {
    id: 'incarcator_rapid',
    nameRo: 'Mână Sigură',
    descRo: '+20% daune la armele de foc și recul mai controlat.',
    branch: 'lupta',
    minLevel: 2,
  },
  {
    id: 'imunitate_teama',
    nameRo: 'Sânge Rece',
    descRo: '-25% scădere de luciditate în Totalitate și lângă entitati.',
    branch: 'supravietuire',
    minLevel: 2,
  },
  {
    id: 'mecanic_dacia',
    nameRo: 'Mecanic de Dacia',
    descRo: '-30% consum de benzina și rezistență sporită pentru Dacia Logan.',
    branch: 'supravietuire',
    minLevel: 2,
  },
  {
    id: 'fotojurnalist_pro',
    nameRo: 'Fotojurnalist Pro',
    descRo: '+25% XP câștigat din orice actiune si +25% credibilitate presa.',
    branch: 'investigatie',
    minLevel: 2,
  },
  {
    id: 'rezistenta_ger',
    nameRo: 'Rezistență la Ger',
    descRo: '-25% scădere a foamei și recuperare mai rapidă a rezistentei.',
    branch: 'supravietuire',
    minLevel: 3,
  },
  {
    id: 'vanator_folclor',
    nameRo: 'Vânător de Folclor',
    descRo: '+35% eficiență împotriva celor 6 entitati de folclor și bliț mai puternic.',
    branch: 'lupta',
    minLevel: 3,
  },
  {
    id: 'alchimist_sare',
    nameRo: 'Alchimist de Sare',
    descRo: '+35% protecție la cercurile de sare și apărare sporită in nopți de asediu.',
    branch: 'comunitate',
    minLevel: 3,
  },
  {
    id: 'supravietuitor_elita',
    nameRo: 'Supraviețuitor de Elita',
    descRo: '+25% bonus zilnic in Lei la răsărit și rezistență generală la daune.',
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
    nameRo: 'Localnici Brănești',
    leaderRo: 'Tănăsescu David & Mircea Cimpoeaș',
    benefitRo: 'Reduceri până la 20% la Magazinul Mixt și ajutor din partea supravietuitorilor.',
    color: '#4ce8ff',
  },
  {
    id: 'politie',
    nameRo: 'Poliția Română · Post Brănești',
    leaderRo: 'Comisar-Șef Mihai Postolache',
    benefitRo: 'Permis de circulație la filtre, sprijin 112 rapid și Finalul Evacuării.',
    color: '#3b82ff',
  },
  {
    id: 'contrabandisti',
    nameRo: 'Rețeaua de Contrabandă',
    leaderRo: 'Connect-R & Intermediari DN3',
    benefitRo: 'Scade suprataxa pe marfa rara, arme și muniție de contrabanda.',
    color: '#f5c842',
  },
  {
    id: 'presa',
    nameRo: 'Presa Independentă · Dosarul Pustnicu',
    leaderRo: 'Redacțiile din București & Ilfov',
    benefitRo: 'Bonusuri crescute la contracte foto DSLR și deblocarea Adevărului Complet.',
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
  { id: 'pandar', nameRo: 'Oliver Varga Leonard (Pândarul)', category: 'elita', habitatRo: 'Parcul Brănești, DN3 și curți întunecate', counterplayRo: 'Bliț DSLR Xenon, Apă Sfințită sau foc sustinut.' },
  { id: 'smiler', nameRo: 'Zâmbitorul (Smiler)', category: 'urban', habitatRo: 'Alei lăturalnice și zona Liceelor', counterplayRo: 'Mentine lumina lanternei directă sau folosește pusca 12G.' },
  { id: 'revenant', nameRo: 'Strigoiul (Revenant)', category: 'urban', habitatRo: 'Cimitir, Biserica și curți abandonate', counterplayRo: 'Cerc de sare sfințită, arma de foc sau retragere in Casă Sigură.' },
  { id: 'iele', nameRo: 'Ielele', category: 'folclor', habitatRo: 'Poienile din Pădurea Pustnicu și malul lacului', counterplayRo: 'Nu te apropia de hora luminoasă; fotografiază de la distanță.' },
  { id: 'pricolici', nameRo: 'Pricoliciul', category: 'folclor', habitatRo: 'Marginea pădurii, Cantonul Silvic și drumuri izolate', counterplayRo: 'Fumigena tactică taie urma; foc rapid din arma de foc.' },
  { id: 'muma_padurii', nameRo: 'Muma Pădurii', category: 'folclor', habitatRo: 'Inima Pădurii Pustnicu și Cantonul Silvic', counterplayRo: 'Foc, sare sfințită și bliț DSLR pentru a întrerupe vraja.' },
  { id: 'corbii', nameRo: 'Corbii', category: 'folclor', habitatRo: 'Halta CFR, linii electrice și acoperișuri', counterplayRo: 'Declanșează blițul DSLR sau un foc de avertisment pentru a risipi stolul.' },
  { id: 'dublura', nameRo: 'Dublura', category: 'folclor', habitatRo: 'Cartiere rezidentiale și piețe în Penumbră', counterplayRo: 'Filtrul IR al camerei DSLR dezvăluie forma reală (+40% daune).' },
  { id: 'doamna_alba', nameRo: 'Doamna Alba', category: 'folclor', habitatRo: 'Podul și Lacul Pustnicu in ceata nocturnă', counterplayRo: 'Îngheață când este privită direct; blițul DSLR o disipeaza.' },
  { id: 'sobolanii', nameRo: 'Sobolanii', category: 'urban', habitatRo: 'Rețeaua de canalizare și subsoluri umede', counterplayRo: 'Fasciculul puternic al lanternei sau fumigena ii împrăștie.' },
  { id: 'capcaunul', nameRo: 'Capcaunul', category: 'elita', habitatRo: 'Cordonul de Est, zone industriale și nopți de asediu', counterplayRo: 'Evită șarjă laterală; lovește cu calibru 12G / AR după blocaj.' },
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
  ['Gazeta de Ilfov — 14 Octombrie', 'Parcul Brănești', 'Primul articol despre oprirea neexplicată a ceasurilor din centrul comunei.'],
  ['Anunț Primaria Brănești #09', 'Primaria Brănești', 'Ordin provizoriu privind limitarea deplasărilor după ora 21:00.'],
  ['Buletin Meteo — Eclipsă Persistentă', 'Zona Liceelor', 'Observatorul semnalează o refracție atmosferică anormală deasupra Ilfovului.'],
  ['Comunicat CFR — Trenul R 8012', 'Halta CFR Brănești', 'Garniturile nu mai opresc la peronul Brănești-Sat până la noi dispozitii.'],
  ['Nota Cantonului Silvic #17', 'Cantonul Silvic', 'Pădurarii raportează marcaje proaspete pe trunchiuri la 2,4 metri înălțime.'],
  ['Raport DSP — Apa Lacului Pustnicu', 'Pod & Lac Pustnicu', 'Probele din lac arata particule feromagnetice necunoscute.'],
  ['Ziarul Curierul DN3', 'Bulevardul DN3', 'Coloanele de mașini spre București au fost întoarse la filtrul de vest.'],
  ['Biletul Directorului de Liceu', 'Zona Liceelor', 'Elevii au fost trimisi acasă; sala de sport a rămas încuiată cu sigiliu.'],
  ['Foaie de Parcurs Poliția Locală', 'Post Poliție', 'Echipajele semnalează pierderi de semnal radio la fiecare miez de noapte.'],
  ['Decupaj Monitorul Rural', 'Magazin Mixt', 'Stocurile de baterii AA și lumânări s-au epuizat in prima seara.'],
  ['Avertisment Electrică Ilfov', 'Cartier Nord', 'Transformatorul de pe strada principală sufera caderi ciclice de tensiune.'],
  ['Protocol Cordon Sanitar v1', 'Cordon Vest', 'Accesul civililor în afară perimetrului este suspendat pe termen nedeterminat.'],
  ['Scrisoare Către Redacție', 'Cartier Sud', 'Un localnic sustine ca a văzut silueta lui Oliver Varga lângă foișor.'],
  ['Harta Veche a Canalizării 1984', 'Subteran Canalizare', 'Planul galeriilor colectoare care leaga parcul de zona industriala.'],
  ['Registru Parohial Brănești', 'Biserica Brănești', 'Însemnări din 1952 despre o altă săptămână cu cer întunecat peste Pustnicu.'],
  ['Proces-Verbal Auto Abandonat', 'DN3 Est', 'Vehicul găsit cu motorul cald și farurile aprinse, fără șofer.'],
  ['Comunicat Presa — Dosarul Pustnicu', 'Primaria Brănești', 'Scurgere de informații despre o stație meteorologica secretă în pădure.'],
  ['Extras Jurnal Medical', 'Magazin Mixt', 'Simptome comune: insomnie, tinnitus și halucinații periferice după 02:00.'],
  ['Avertizare Silvică — Lupi', 'Pădurea Pustnicu', 'Haitelor li s-a schimbat comportamentul; evită focul dar atacă solitarii.'],
  ['Ediție Specială — Carantina Continuă', 'Parcul Brănești', 'Niciun termen oficial de ridicare a filtrului; comuna rămâne izolată.'],
];

const TAPE_TITLES: [string, string, string][] = [
  ['Caseta #01 — Vocea lui Tănăsescu David', 'Parcul Brănești', '"Dacă găsești banda asta, ține bateria plină și nu ieși fără blitz."'],
  ['Caseta #02 — Apel 112 Întrerupt', 'Post Poliție', 'Zgomot de fond metalic urmat de instructiunile Comisarului Postolache.'],
  ['Caseta #03 — Înregistrare Peron CFR', 'Halta CFR Brănești', 'Fluier de locomotiva în mijlocul nopții, desi linia e închisă.'],
  ['Caseta #04 — Dialog la Magazin Mixt', 'Magazin Mixt', 'Mircea Cimpoeaș și Neagu Andrei inventariaza conservele rămase.'],
  ['Caseta #05 — Turnul de Observatie', 'Cantonul Silvic', 'Pădurarul descrie lumini verzi mișcându-se în cerc prin poiana.'],
  ['Caseta #06 — Sub Podul Pustnicu', 'Pod & Lac Pustnicu', 'Sunet de pași pe asfalt umed și un plâns îndepărtat de femeie.'],
  ['Caseta #07 — Emisie 104.7 FM Pirat', 'Zona Liceelor', 'Muzica intrerupta de o numărătoare calma în limba română.'],
  ['Caseta #08 — Raport Patrola Gogoașă', 'Bulevardul DN3', 'Alexandru Gogoașă raportează o umbra uriașă traversând DN3.'],
  ['Caseta #09 — Raport Pitea Ariana', 'Cordon Vest', 'Confirmare vizuală a unor semne ciudate vizibile doar pe camera termică.'],
  ['Caseta #10 — Clopotul de la 03:00', 'Biserica Brănești', 'Anton Teodor explica de ce sarea sfințită oprește trecerea peste prag.'],
  ['Caseta #11 — Interviu Connect-R', 'Halta CFR Brănești', 'Glume de peron despre trenul spre Amsterdam și liniștea stranie din gara.'],
  ['Caseta #12 — Jurnal Canalizare', 'Subteran Canalizare', 'Ecou de picături și zgârieturi rapide pe pereții de beton.'],
  ['Caseta #13 — Mărturie Bănică Victor', 'Cartier Nord', 'Ascunzătoarea DVR și codul seifului pastrat pentru grup.'],
  ['Caseta #14 — Semnalul de la Releu', 'Parcul Brănești', 'Frecventa de 107.9 FM transmite coordonate ale anomaliilor IR.'],
  ['Caseta #15 — Noaptea Penei de Curent', 'Cartier Sud', 'Momentul exact in care toate becurile stradale s-au stins simultan.'],
  ['Caseta #16 — Banda Deteriorată', 'Pădurea Pustnicu', 'Șoapte suprapuse identice cu vocea celui care asculta inregistrarea.'],
  ['Caseta #17 — Planul de Evacuare', 'Primaria Brănești', 'Lista cu cele 3 rute posibile dincolo de cordonul de vest.'],
  ['Caseta #18 — Nota lui Gherman David', 'Zona Liceelor', 'Sfat despre cum se montează baricadele la ferestrele Caselor Sigure.'],
  ['Caseta #19 — Zgomot de Motor Gol', 'DN3 Est', 'O masina fără șofer trece pe lângă microfon la 30 km/h.'],
  ['Caseta #20 — Mesaj Final Dosar Pustnicu', 'Cantonul Silvic', '"Nu uită pozele. Fără ele, nimeni din afară nu vă crede ce e aici."'],
];

const RELIC_TITLES: [string, string, string][] = [
  ['Carte Poștală Brănești 1978', 'Parcul Brănești', 'Imagine color cu lacul Pustnicu într-o vara insorita.'],
  ['Insignă Silvică Ruginită', 'Cantonul Silvic', 'Emblema veche a ocolului silvic din marginea pădurii.'],
  ['Cheie de Peron CFR', 'Halta CFR Brănești', 'Cheie patrata din alama pentru cabinele de tren.'],
  ['Fisa de Catalog Liceul Silvic', 'Zona Liceelor', 'Pagina îngălbenită cu note despre flora pădurii Pustnicu.'],
  ['Moneda Veche 100 Lei', 'Magazin Mixt', 'Găsită sub tejgheaua magazinului lui Mircea Cimpoeaș.'],
  ['Talisman de Sare Împletit', 'Biserica Brănești', 'Punguță de in umpluta cu sare grunjoasă și busuioc uscat.'],
  ['Busola Dereglată', 'Pădurea Pustnicu', 'Acul se invarte încet ori de câte ori se apropie o anomalie IR.'],
  ['Bilet de Autobuz Ilfov', 'Bulevardul DN3', 'Cursele regulate către București s-au oprit in prima zi de eclipsă.'],
  ['Ecuson Presa Locală', 'Primaria Brănești', 'Legitimație plastifiată pătată de ploaie.'],
  ['Fluier de Poliție Vechi', 'Post Poliție', 'Fluier metalic folosit înaintea stațiilor digitale.'],
  ['Lampă de Buzunar 1990', 'Cartier Nord', 'Carcasa metalică cu filtru roșu de semnalizare.'],
  ['Pană Neagră de Corb', 'Halta CFR Brănești', 'Pana anormal de mare cu reflexe metalice albastrui.'],
  ['Sticluță cu Apa din Lac', 'Pod & Lac Pustnicu', 'Conținutul rămâne tulbure și rece chiar si în casă încălzită.'],
  ['Carnet cu Schițe de Monștri', 'Cartier Sud', 'Desene rapide făcute de un supraviețuitor anonim.'],
  ['Breloc Dacia 1310', 'DN3 Est', 'Suvenir metalic găsit într-un torpedou abandonat.'],
  ['Lumânare de Ceara Neagra', 'Biserica Brănești', 'Arde cu flacara albastra când se apropie un Strigoi.'],
  ['Cartela Telefonică Romtelecom', 'Parcul Brănești', 'Amintire din cabina telefonică de lângă Primărie.'],
  ['Filtru Foto Infraroșu Spart', 'Zona Liceelor', 'Jumătate de lentila de sticla intunecata 720nm.'],
  ['Sigiliu de Plumb Canalizare', 'Subteran Canalizare', 'Etichetă de inspecție ruptă din interior.'],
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
    if (!def) return { ok: false, reasonRo: 'Abilitate necunoscută.' };
    if (this.unlockedPerks.has(id)) return { ok: false, reasonRo: 'Deja deblocată.' };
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
      text: `Abilitate deblocată: ${def.nameRo} — ${def.descRo}`,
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
      text: `Arhiva Brănești (${this.collectibles.size}/60): ${def.titleRo}`,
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
