import * as THREE from 'three';
import { RO } from '../config/Strings_RO';
import type { EventBus } from '../core/EventBus';
import type { BranestiGIS } from '../gis/BranestiGIS';
import type { ItemId } from '../items/ItemDatabase';
import type { InventorySystem } from '../player/InventorySystem';
import {
  createHumanoidRig,
  type AnimatedHumanoid,
  type CivilianLookOptions,
  type NpcAnimState,
} from '../world/HumanoidRig';
import type { EclipsePhaseId } from '../core/QAHooks';
import type { HoboCampSpot } from '../world/StreetFurniture';

export type NpcId = keyof typeof RO.NPCS.LIST;

export type TrustAxis = 'police' | 'friends' | 'ritual';

export interface NpcDialogueChoice {
  id: string;
  labelRo: string;
  trustAxis: TrustAxis;
  trustGain: number;
  rewardItem?: ItemId;
  rewardQty?: number;
  replyRo: string;
}

export interface InteractiveNpc {
  id: NpcId;
  nameRo: string;
  roleRo: string;
  linesRo: readonly string[];
  reminderRo: string;
  giftItems?: { itemId: ItemId; count: number }[];
  choices?: NpcDialogueChoice[];
  chosenId?: string;
  giftGiven: boolean;
  completedStory: boolean;
  dialogueIndex: number;
  position: THREE.Vector3;
  homePos: THREE.Vector3;
  yaw: number;
  rig: AnimatedHumanoid;
  isContrabandDealer?: boolean;
  isStreetNpc?: boolean;
  keepExactPos?: boolean;
  wanderRadius?: number;
  baseAnimState: NpcAnimState;
  voiceTone: 'voice_low' | 'voice_mid' | 'voice_high' | 'voice_radio';
  reactionState: NpcAnimState | null;
  reactionTimer: number;
  fleeDirX: number;
  fleeDirZ: number;
  hp: number;
  maxHp: number;
  isDown: boolean;
  downTimer: number;
  knockVel: THREE.Vector3;
}

export interface NpcUpdateContext {
  eclipsePhase?: EclipsePhaseId;
  threats?: { x: number; z: number }[];
}

export interface NpcHitResult {
  npc: InteractiveNpc;
  hitPos: THREE.Vector3;
  killed: boolean;
  leiDrop: number;
}

export interface ActiveDialogue {
  npcId: NpcId;
  npcX: number;
  npcZ: number;
  npcName: string;
  npcRole: string;
  text: string;
  lineNumber: number;
  totalLines: number;
  isLastLine: boolean;
  remainingSec: number;
  choices?: NpcDialogueChoice[];
}

/**
 * Interactive Branesti Story NPC System (6 detailed 3D survivors led by Tanasescu David):
 * - Tanasescu David stays tied to the entire storyline (Park -> Radio 104.7 FM -> Final Escape)
 * - Clean non-looping dialogue state machine: advancing past the last line closes the popup cleanly,
 *   and walking away (> 7.5 m) or pressing Esc / clicking Close immediately dismisses it
 */
export class NpcSystem {
  public readonly group = new THREE.Group();
  public readonly npcs: InteractiveNpc[] = [];
  public activeDialogue: ActiveDialogue | null = null;
  public trust: { police: number; friends: number; ritual: number } = { police: 0, friends: 0, ritual: 0 };

  private gis: BranestiGIS;
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];

  constructor(
    gis: BranestiGIS,
    private inventory: InventorySystem,
    private bus: EventBus,
    hoboCamps: HoboCampSpot[] = []
  ) {
    this.gis = gis;
    this.group.name = 'InteractiveNPCs';

    const parc = gis.getLandmark('parc');
    const magazin = gis.getLandmark('magazin');
    const primarie = gis.getLandmark('primarie');
    const halta = gis.getLandmark('halta');
    const pod = gis.getLandmark('pod');
    const licee = gis.getLandmark('licee');
    const biserica = gis.getLandmark('biserica');
    const politie = gis.getLandmark('politie');

    const camp = (idx: number, fallbackX: number, fallbackZ: number) =>
      hoboCamps[idx] ? { x: hoboCamps[idx].x, z: hoboCamps[idx].z } : { x: fallbackX, z: fallbackZ };
    const camp0 = camp(0, parc.x - 24, parc.z + 18);
    const camp1 = camp(1, magazin.x - 19, magazin.z - 12);
    const camp2 = camp(2, licee.x + 22, licee.z + 15);
    const camp3 = camp(3, primarie.x + 22, primarie.z - 14);
    const camp4 = camp(4, halta.x - 18, halta.z + 14);

    const specs: {
      id: NpcId;
      x: number;
      z: number;
      yaw: number;
      look: CivilianLookOptions;
      giftItems?: { itemId: ItemId; count: number }[];
      isContrabandDealer?: boolean;
      isStreetNpc?: boolean;
      wanderRadius?: number;
      keepExactPos?: boolean;
    }[] = [
      {
        id: 'tanasescu_david',
        x: parc.x + 1.2,
        z: parc.z + 9.2,
        yaw: 0.35,
        look: {
          skinColor: 0xcfa88b,
          garment: 'parka',
          jacketColor: 0x384a36,
          shirtColor: 0x6b3a24,
          pantsColor: 0x202630,
          hatColor: 0x26211d,
          scarfColor: 0x8a2c28,
          hairStyle: 'beanie',
          glasses: true,
          hasBackpack: true,
          prop: 'lantern',
        },
        giftItems: [
          { itemId: 'baterie_aa', count: 2 },
          { itemId: 'bandaj', count: 1 },
        ],
      },
      {
        id: 'neagu_andrei',
        x: magazin.x + 7.6,
        z: magazin.z + 6.4,
        yaw: -0.25,
        look: {
          skinColor: 0xd9b89c,
          garment: 'puffer',
          jacketColor: 0x7a2a30,
          shirtColor: 0x5c6470,
          pantsColor: 0x232934,
          hatColor: 0x2b221c,
          hairStyle: 'cap',
          hasBackpack: true,
          prop: 'clipboard',
        },
        giftItems: [
          { itemId: 'conserva', count: 1 },
          { itemId: 'apa_minerala', count: 1 },
        ],
      },
      {
        id: 'abujohar_victor',
        x: primarie.x + 3.2,
        z: primarie.z + 6.6,
        yaw: 0.14,
        look: {
          skinColor: 0xb68a69,
          garment: 'denim',
          jacketColor: 0x274060,
          shirtColor: 0x355c78,
          pantsColor: 0x1b212c,
          hatColor: 0x1e1814,
          scarfColor: 0x2a394d,
          hairStyle: 'curly',
          mustache: true,
          glasses: true,
          hasBackpack: true,
          prop: 'radio',
        },
        giftItems: [{ itemId: 'baterie_aa', count: 1 }],
      },
      {
        id: 'manceriu_alex',
        x: halta.x - 4.2,
        z: halta.z - 4.8,
        yaw: 0.1,
        look: {
          skinColor: 0xcfa88b,
          garment: 'cfr_vest',
          jacketColor: 0x3a3c42,
          shirtColor: 0x232730,
          pantsColor: 0x1f242c,
          hatColor: 0x1a2840,
          hairStyle: 'cap',
          cfrVest: true,
          hasBackpack: true,
          prop: 'radio',
        },
        giftItems: [{ itemId: 'fumigena', count: 1 }],
      },
      {
        id: 'chirea_radu',
        x: pod.x + 30.5,
        z: pod.z - 2.6,
        yaw: -1.45,
        look: {
          skinColor: 0x94684a,
          garment: 'flannel',
          jacketColor: 0x2c4a2e,
          shirtColor: 0x4f3e2e,
          pantsColor: 0x26251f,
          hatColor: 0x3a2d20,
          scarfColor: 0x4a3928,
          hairStyle: 'ushanka',
          beard: true,
          hasBackpack: true,
          prop: 'lantern',
        },
        giftItems: [{ itemId: 'sare', count: 2 }],
      },
      {
        id: 'gherman_david',
        x: licee.x - 4.5,
        z: licee.z + 6.8,
        yaw: -0.18,
        look: {
          skinColor: 0xe4c7ae,
          garment: 'trenchcoat',
          jacketColor: 0x735942,
          shirtColor: 0x9c9282,
          pantsColor: 0x252830,
          hatColor: 0x5c5e66,
          scarfColor: 0x2e4a3e,
          hairStyle: 'short',
          glasses: true,
          mustache: true,
          longCoat: true,
          hasBackpack: false,
          prop: 'clipboard',
        },
        giftItems: [{ itemId: 'apa_sfintita', count: 1 }],
      },
      {
        id: 'anton_teodor',
        x: biserica.x + 5.2,
        z: biserica.z + 9.4,
        yaw: 0.28,
        look: {
          skinColor: 0xcfa88b,
          garment: 'cassock',
          jacketColor: 0x181a20,
          shirtColor: 0x6b222a,
          pantsColor: 0x15181e,
          hatColor: 0x26211c,
          hairStyle: 'short',
          beard: true,
          hasBackpack: false,
          prop: 'cross',
        },
        giftItems: [
          { itemId: 'apa_sfintita', count: 1 },
          { itemId: 'tamaie', count: 1 },
        ],
      },
      {
        id: 'mihai_postolache',
        x: politie.x - 3.8,
        z: politie.z + 6.4,
        yaw: 0.08,
        look: {
          skinColor: 0xb68a69,
          garment: 'commissioner_tunic',
          jacketColor: 0x111e36,
          shirtColor: 0xe6ecf5,
          pantsColor: 0x0f1728,
          hatColor: 0x111e36,
          hairStyle: 'commissioner',
          aviatorShades: true,
          mustache: true,
          goldEpaulets: true,
          hasBackpack: false,
          prop: 'badge',
        },
        giftItems: [
          { itemId: 'permis_comisar', count: 1 },
          { itemId: 'baterie_aa', count: 2 },
        ],
      },
      {
        id: 'mircea_cimpoeas',
        x: parc.x - 14.5,
        z: parc.z + 4.5,
        yaw: 0.72,
        look: {
          skinColor: 0xcfa88b,
          garment: 'apron_shop',
          jacketColor: 0x4d2e1e,
          shirtColor: 0xc27434,
          pantsColor: 0x242a34,
          hatColor: 0x2a1f18,
          hairStyle: 'short',
          mustache: true,
          bodyBuild: 'heavy',
          hasBackpack: false,
          prop: 'snack',
        },
        giftItems: [
          { itemId: 'conserva', count: 2 },
          { itemId: 'biscuiti', count: 2 },
          { itemId: 'bandaj', count: 1 },
        ],
      },
      {
        id: 'connect_r',
        x: halta.x + 3.2,
        z: halta.z - 5.1,
        yaw: 0.15,
        keepExactPos: true,
        look: {
          skinColor: 0x94684a,
          garment: 'bomber',
          jacketColor: 0x1b212a,
          shirtColor: 0x3b8c4c,
          pantsColor: 0x181c22,
          hatColor: 0x1a1e24,
          scarfColor: 0xd9a838,
          hairStyle: 'beanie',
          aviatorShades: true,
          beard: true,
          goldChain: true,
          bodyBuild: 'normal',
          hasBackpack: false,
          prop: 'cigarette',
        },
        giftItems: [{ itemId: 'joint_amsterdam', count: 1 }],
      },
      // 12 Named Branesti Street People, Hobo Camp Dwellers & Contraband Dealers
      {
        id: 'baroian_sergiu',
        x: camp0.x - 1.3,
        z: camp0.z + 1.4,
        yaw: 0.6,
        isContrabandDealer: true,
        isStreetNpc: true,
        look: {
          skinColor: 0xb68a69,
          garment: 'leather_biker',
          jacketColor: 0x1c1f26,
          shirtColor: 0x822828,
          pantsColor: 0x181b22,
          hatColor: 0x16171c,
          hairStyle: 'mohawk',
          aviatorShades: true,
          prop: 'cigarette',
        },
      },
      {
        id: 'juglan_darius',
        x: camp0.x + 1.5,
        z: camp0.z + 1.2,
        yaw: -0.7,
        isStreetNpc: true,
        wanderRadius: 3.5,
        look: {
          skinColor: 0xd9b89c,
          garment: 'hoodie',
          jacketColor: 0x4b5c42,
          shirtColor: 0x2b3036,
          pantsColor: 0x23262e,
          hatColor: 0x3b2c20,
          hairStyle: 'hood',
          prop: 'coffee',
        },
      },
      {
        id: 'bejenaru_andreea',
        x: camp1.x - 1.2,
        z: camp1.z + 1.5,
        yaw: 0.5,
        isContrabandDealer: true,
        isStreetNpc: true,
        look: {
          skinColor: 0xe4c7ae,
          garment: 'puffer',
          jacketColor: 0x732d4c,
          shirtColor: 0xd6cfc2,
          pantsColor: 0x1e2430,
          hatColor: 0x452218,
          hairStyle: 'ponytail',
          bodyBuild: 'slim',
          prop: 'phone',
        },
      },
      {
        id: 'miron_constantin',
        x: camp1.x + 1.6,
        z: camp1.z + 1.1,
        yaw: -0.5,
        isContrabandDealer: true,
        isStreetNpc: true,
        look: {
          skinColor: 0x94684a,
          garment: 'trenchcoat',
          jacketColor: 0x333c48,
          shirtColor: 0x5c4632,
          pantsColor: 0x1c2028,
          hatColor: 0x2c2520,
          hairStyle: 'ushanka',
          beard: true,
          longCoat: true,
          prop: 'lantern',
        },
      },
      {
        id: 'bonta_patrick',
        x: camp2.x - 1.3,
        z: camp2.z + 1.3,
        yaw: 0.4,
        isContrabandDealer: true,
        isStreetNpc: true,
        look: {
          skinColor: 0xb68a69,
          garment: 'tracksuit',
          jacketColor: 0x22467a,
          shirtColor: 0xc29238,
          pantsColor: 0x1a3258,
          hatColor: 0x1b1e24,
          hairStyle: 'cap',
          bodyBuild: 'muscular',
          goldChain: true,
          prop: 'phone',
        },
      },
      {
        id: 'milita_andrei',
        x: camp2.x + 1.6,
        z: camp2.z + 1.3,
        yaw: -0.6,
        isStreetNpc: true,
        wanderRadius: 4.0,
        look: {
          skinColor: 0xcfa88b,
          garment: 'flannel',
          jacketColor: 0x824428,
          shirtColor: 0x36404a,
          pantsColor: 0x21242b,
          hatColor: 0x4a3424,
          hairStyle: 'curly',
          prop: 'coffee',
        },
      },
      {
        id: 'ciochina_andrei',
        x: camp3.x - 1.2,
        z: camp3.z + 1.4,
        yaw: 0.3,
        isStreetNpc: true,
        wanderRadius: 4.5,
        look: {
          skinColor: 0xd9b89c,
          garment: 'parka',
          jacketColor: 0x3f574b,
          shirtColor: 0x6e665a,
          pantsColor: 0x1f242c,
          hatColor: 0x2b221a,
          hairStyle: 'beanie',
          glasses: true,
          prop: 'radio',
        },
      },
      {
        id: 'dragne_mihai',
        x: camp4.x - 1.2,
        z: camp4.z + 1.5,
        yaw: 0.5,
        isContrabandDealer: true,
        isStreetNpc: true,
        look: {
          skinColor: 0x6b4732,
          garment: 'trenchcoat',
          jacketColor: 0x2d2436,
          shirtColor: 0x456b4c,
          pantsColor: 0x181c24,
          hatColor: 0x1f1a18,
          hairStyle: 'detective',
          mustache: true,
          longCoat: true,
          prop: 'cigarette',
        },
      },
      {
        id: 'mataranga_ianis',
        x: camp4.x + 1.5,
        z: camp4.z + 1.2,
        yaw: -0.45,
        isContrabandDealer: true,
        isStreetNpc: true,
        look: {
          skinColor: 0xb68a69,
          garment: 'tracksuit',
          jacketColor: 0x732622,
          shirtColor: 0x262b34,
          pantsColor: 0x1b2029,
          hatColor: 0x1d1a18,
          hairStyle: 'hood',
          glasses: true,
          prop: 'phone',
        },
      },
      {
        id: 'carausu_stefanno',
        x: parc.x + 22,
        z: parc.z + 11,
        yaw: -1.1,
        isContrabandDealer: true,
        isStreetNpc: true,
        wanderRadius: 6.0,
        look: {
          skinColor: 0x94684a,
          garment: 'leather_biker',
          jacketColor: 0x33221a,
          shirtColor: 0xb58932,
          pantsColor: 0x161920,
          hatColor: 0x161514,
          hairStyle: 'short',
          aviatorShades: true,
          goldChain: true,
          prop: 'cigarette',
        },
      },
      {
        id: 'constantinescu_serban',
        x: parc.x - 14,
        z: parc.z - 12,
        yaw: 0.9,
        isStreetNpc: true,
        wanderRadius: 7.5,
        look: {
          skinColor: 0xe4c7ae,
          garment: 'denim',
          jacketColor: 0x345275,
          shirtColor: 0x8c867a,
          pantsColor: 0x20252e,
          hatColor: 0x4f3928,
          hairStyle: 'bob',
          bodyBuild: 'slim',
          glasses: true,
          prop: 'coffee',
        },
      },
      {
        id: 'dobromir_teodor',
        x: licee.x - 16,
        z: licee.z + 12,
        yaw: 0.25,
        isStreetNpc: true,
        wanderRadius: 6.5,
        look: {
          skinColor: 0xcfa88b,
          garment: 'hoodie',
          jacketColor: 0x4c3f63,
          shirtColor: 0x627385,
          pantsColor: 0x1e222b,
          hatColor: 0x241d18,
          hairStyle: 'cap',
          hasBackpack: true,
          prop: 'phone',
        },
      },
    ];

    const NPC_CHOICES: Partial<Record<NpcId, NpcDialogueChoice[]>> = {
      tanasescu_david: [
        {
          id: 'david_friends',
          labelRo: '[1] Promit sa scot tot grupul din Branesti! (+25 Incredere Grup · +2 Piese Upgrade)',
          trustAxis: 'friends',
          trustGain: 25,
          rewardItem: 'piese_upgrade',
          rewardQty: 2,
          replyRo: 'Tanasescu David: "Asa te vreau! Ia piesele astea pentru upgrade. Cand strangi 60 Incredere Grup, suna-ma din Telefon [Tab] pentru Evadarea Grupului!"',
        },
        {
          id: 'david_police',
          labelRo: '[2] Colaborez cu Comisar-Sef Mihai Postolache (+20 Incredere Politie · +12 Cartuse 9 mm)',
          trustAxis: 'police',
          trustGain: 20,
          rewardItem: 'munitie_9mm',
          rewardQty: 12,
          replyRo: 'Tanasescu David: "Inteleg, Postolache are oameni seriosi. Ia munitia asta 9 mm si tine legatura pe 112!"',
        },
      ],
      mihai_postolache: [
        {
          id: 'postolache_ally',
          labelRo: '[1] Lucrez oficial cu Politia Romana! (+30 Incredere Politie · +18 Cartuse 9 mm)',
          trustAxis: 'police',
          trustGain: 30,
          rewardItem: 'munitie_9mm',
          rewardQty: 18,
          replyRo: 'Comisar-Sef Mihai Postolache: "Excelent! Ai spatele asigurat — suna 112 oricand vrei intariri si cand atingi 60 Incredere, pornim Evacuarea Oficiala!"',
        },
        {
          id: 'postolache_ritual',
          labelRo: '[2] Monstrii nu cad doar cu gloante — merg pe calea Bisericii (+20 Ritual · +2 Apa Sfintita)',
          trustAxis: 'ritual',
          trustGain: 20,
          rewardItem: 'apa_sfintita',
          rewardQty: 2,
          replyRo: 'Comisar-Sef Mihai Postolache: "Daca Anton Teodor are dreptate despre Pustnicu, ia sticlele astea. Ai grija de tine!"',
        },
      ],
      anton_teodor: [
        {
          id: 'anton_ritual',
          labelRo: '[1] Te ajut sa curatam Padurea Pustnicu! (+30 Incredere Ritual · +3 Piese Upgrade)',
          trustAxis: 'ritual',
          trustGain: 30,
          rewardItem: 'piese_upgrade',
          rewardQty: 3,
          replyRo: 'Anton Teodor: "Dumnezeu sa te tina! Cand atingi 60 Incredere Ritual, suna-ma din Telefon [Tab] ca sa batem clopotele si sa rupem blestemul!"',
        },
        {
          id: 'anton_friends',
          labelRo: '[2] Mai bine salvam prietenii lui David mai intai (+20 Incredere Grup · +1 Trusa Medicala)',
          trustAxis: 'friends',
          trustGain: 20,
          rewardItem: 'trusa_prim_ajutor',
          rewardQty: 1,
          replyRo: 'Anton Teodor: "Viata oamenilor e pe primul loc. Ia trusa asta si ai grija de Tanasescu David si ceilalti!"',
        },
      ],
      neagu_andrei: [
        {
          id: 'andrei_friends',
          labelRo: '[1] Impart proviziile cu grupul de supravietuitori (+20 Incredere Grup · +2 Piese Upgrade)',
          trustAxis: 'friends',
          trustGain: 20,
          rewardItem: 'piese_upgrade',
          rewardQty: 2,
          replyRo: 'Neagu Andrei: "Respect! Iti las piesele astea de upgrade — upgradeaza Lanterna si Rucsacul din [I]!"',
        },
        {
          id: 'andrei_police',
          labelRo: '[2] Predau caseta DVR direct la Politie (+20 Incredere Politie · +16 Munitie AR)',
          trustAxis: 'police',
          trustGain: 20,
          rewardItem: 'munitie_ar',
          rewardQty: 16,
          replyRo: 'Neagu Andrei: "Buna miscare! Ia si munitia asta de AR pe care am gasit-o in depozit."',
        },
      ],
      mircea_cimpoeas: [
        {
          id: 'mircea_ritual',
          labelRo: '[1] O sa fotografiez Chioara si o sa opresc blestemul (+20 Incredere Ritual · +2 Tamaie)',
          trustAxis: 'ritual',
          trustGain: 20,
          rewardItem: 'tamaie',
          rewardQty: 2,
          replyRo: 'Mircea Cimpoeas: "Curajos esti, frate! Ia tamaia asta si nu uita sa o cauti pe Anca si pe Chioara in Ora Speciala!"',
        },
        {
          id: 'mircea_friends',
          labelRo: '[2] Mergem impreuna spre Evadare cu David (+20 Incredere Grup · +2 Conserve)',
          trustAxis: 'friends',
          trustGain: 20,
          rewardItem: 'conserva',
          rewardQty: 2,
          replyRo: 'Mircea Cimpoeas: "Ahaaa, asa da! Sa nu fugim pe stomacul gol — ia doua conserve extra de la mine!"',
        },
      ],
      connect_r: [
        {
          id: 'connectr_amsterdam',
          labelRo: '[1] "Mergem cu trenul spre Amsterdam, frate!" (+1 Joint "Amsterdam" · +15 Incredere Grup)',
          trustAxis: 'friends',
          trustGain: 15,
          rewardItem: 'joint_amsterdam',
          rewardQty: 1,
          replyRo: 'Connect-R: "AAAAAAAAA! Asa te vreau, frate! N-avem avion, luam CFR-ul! Ia inca un Joint «Amsterdam» si deschide taraba mea [E] oricand mai vrei!"',
        },
        {
          id: 'connectr_ritual',
          labelRo: '[2] "Pana vine trenul, ajuta-ne sa alungam fantomele!" (+20 Incredere Ritual · +1 Apa Sfintita)',
          trustAxis: 'ritual',
          trustGain: 20,
          rewardItem: 'apa_sfintita',
          rewardQty: 1,
          replyRo: 'Connect-R: "Respect, frate! Nu le lasam pe fantome sa strice vibe-ul din gara Branesti — tine si sticla asta!"',
        },
      ],
    };

    for (const sp of specs) {
      const textEntry = RO.NPCS.LIST[sp.id];
      const rig = createHumanoidRig('civilian', sp.look);
      const needsOffRoad = !sp.keepExactPos && (sp.id === 'anton_teodor' || sp.id === 'mircea_cimpoeas' || sp.isStreetNpc);
      const safePt = needsOffRoad ? gis.pushOffRoad(sp.x, sp.z, 1.5, 16, true) : null;
      const nx = safePt ? safePt[0] : sp.x;
      const nz = safePt ? safePt[1] : sp.z;
      const y = gis.elevation.getWalkableHeight(nx, nz);
      rig.root.position.set(nx, y, nz);
      rig.root.rotation.y = sp.yaw;

      const baseAnimState: NpcAnimState =
        sp.id === 'mircea_cimpoeas'
          ? 'shopkeeper_tend'
          : sp.look.prop === 'cigarette'
          ? 'smoke_idle'
          : sp.look.prop === 'phone'
          ? 'phone_check'
          : sp.id === 'juglan_darius' || sp.id === 'milita_andrei' || sp.id === 'miron_constantin'
          ? 'hobo_warm_hands'
          : sp.id === 'mihai_postolache'
          ? 'police_patrol'
          : 'idle_shift';

      const voiceTone: InteractiveNpc['voiceTone'] =
        sp.id === 'bejenaru_andreea'
          ? 'voice_high'
          : sp.id === 'mihai_postolache' || sp.id === 'mircea_cimpoeas' || sp.id === 'chirea_radu' || sp.id === 'miron_constantin'
          ? 'voice_low'
          : sp.look.prop === 'radio'
          ? 'voice_radio'
          : 'voice_mid';

      this.group.add(rig.root);
      this.npcs.push({
        id: sp.id,
        nameRo: textEntry.name,
        roleRo: textEntry.role,
        linesRo: textEntry.lines,
        reminderRo: textEntry.reminder,
        giftItems: sp.giftItems,
        choices: NPC_CHOICES[sp.id],
        chosenId: undefined,
        giftGiven: false,
        completedStory: false,
        dialogueIndex: 0,
        position: new THREE.Vector3(nx, y, nz),
        homePos: new THREE.Vector3(nx, y, nz),
        yaw: sp.yaw,
        rig,
        isContrabandDealer: sp.isContrabandDealer,
        isStreetNpc: sp.isStreetNpc,
        keepExactPos: sp.keepExactPos,
        wanderRadius: sp.wanderRadius,
        baseAnimState,
        voiceTone,
        reactionState: null,
        reactionTimer: 0,
        fleeDirX: 0,
        fleeDirZ: 0,
        hp: 100,
        maxHp: 100,
        isDown: false,
        downTimer: 0,
        knockVel: new THREE.Vector3(),
      });
    }
  }

  public reset(): void {
    this.activeDialogue = null;
    this.trust = { police: 0, friends: 0, ritual: 0 };
    for (const n of this.npcs) {
      n.giftGiven = false;
      n.completedStory = false;
      n.dialogueIndex = 0;
      n.chosenId = undefined;
      n.hp = n.maxHp;
      n.isDown = false;
      n.downTimer = 0;
      n.reactionState = null;
      n.reactionTimer = 0;
      n.knockVel.set(0, 0, 0);
      n.position.copy(n.homePos);
      n.rig.root.position.copy(n.position);
      n.rig.setKnockedDown?.(false);
    }
  }

  public addTrust(axis: TrustAxis, amount: number): void {
    this.trust[axis] = Math.max(0, Math.min(100, this.trust[axis] + amount));
  }

  public chooseOption(choiceIndex: number): boolean {
    if (!this.activeDialogue || !this.activeDialogue.choices) return false;
    const ch = this.activeDialogue.choices[choiceIndex];
    if (!ch) return false;
    const npc = this.npcs.find((n) => n.id === this.activeDialogue?.npcId);
    if (!npc || npc.chosenId) return false;
    npc.chosenId = ch.id;
    npc.completedStory = true;
    this.addTrust(ch.trustAxis, ch.trustGain);
    if (ch.rewardItem) {
      this.inventory.addItem(ch.rewardItem, ch.rewardQty ?? 1);
    }
    this.bus.emit('sfxTrigger', { id: 'event_win', volume: 0.6 });
    const axisLabel = ch.trustAxis === 'police' ? 'Politie' : ch.trustAxis === 'friends' ? 'Grup' : 'Ritual';
    this.bus.emit('toast', {
      text: `Alegere salvata! +${ch.trustGain} Incredere ${axisLabel} (Total: ${this.trust[ch.trustAxis]}/60)`,
      kind: 'success',
    });
    this.activeDialogue = {
      ...this.activeDialogue,
      text: ch.replyRo,
      choices: undefined,
      isLastLine: true,
      remainingSec: 7.0,
    };
    return true;
  }

  public serializeChoices(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const n of this.npcs) {
      if (n.chosenId) out[n.id] = n.chosenId;
    }
    return out;
  }

  public deserializeState(
    ids?: string[],
    trust?: { police: number; friends: number; ritual: number },
    choices?: Record<string, string>
  ): void {
    this.deserializeCompleted(ids);
    if (trust) {
      this.trust = { police: trust.police ?? 0, friends: trust.friends ?? 0, ritual: trust.ritual ?? 0 };
    }
    if (choices) {
      for (const n of this.npcs) {
        if (choices[n.id]) n.chosenId = choices[n.id];
      }
    }
  }

  public serializeCompleted(): string[] {
    return this.npcs.filter((n) => n.completedStory).map((n) => n.id);
  }

  public deserializeCompleted(ids?: string[]): void {
    this.reset();
    if (!ids) return;
    const set = new Set(ids);
    for (const n of this.npcs) {
      if (set.has(n.id)) {
        n.completedStory = true;
        n.giftGiven = true;
      }
    }
  }

  public closeDialogue(): void {
    this.activeDialogue = null;
  }

  public findNearestNpc(x: number, z: number, maxDist: number): InteractiveNpc | null {
    let best: InteractiveNpc | null = null;
    let bestD = maxDist;
    for (const npc of this.npcs) {
      if (npc.isDown) continue;
      const d = Math.hypot(npc.position.x - x, npc.position.z - z);
      if (d < bestD) {
        bestD = d;
        best = npc;
      }
    }
    return best;
  }

  public shootRay(origin: THREE.Vector3, dir: THREE.Vector3, damage: number, maxRange: number): NpcHitResult | null {
    let bestNpc: InteractiveNpc | null = null;
    let bestT = maxRange;
    const hitPos = new THREE.Vector3();

    for (const npc of this.npcs) {
      if (npc.isDown) continue;
      const cx = npc.position.x;
      const cy = npc.position.y + 1.05;
      const cz = npc.position.z;
      const ox = cx - origin.x;
      const oy = cy - origin.y;
      const oz = cz - origin.z;
      const proj = ox * dir.x + oy * dir.y + oz * dir.z;
      if (proj < 0.4 || proj > bestT) continue;
      const px = origin.x + dir.x * proj - cx;
      const py = origin.y + dir.y * proj - cy;
      const pz = origin.z + dir.z * proj - cz;
      if (px * px + pz * pz <= 0.48 * 0.48 && Math.abs(py) <= 0.92) {
        bestT = proj;
        bestNpc = npc;
        hitPos.set(origin.x + dir.x * proj, origin.y + dir.y * proj, origin.z + dir.z * proj);
      }
    }

    if (!bestNpc) return null;
    bestNpc.hp = Math.max(0, bestNpc.hp - damage);
    const killed = bestNpc.hp <= 0;
    bestNpc.knockVel.set(dir.x * (killed ? 7.5 : 2.8), killed ? 3.2 : 0.8, dir.z * (killed ? 7.5 : 2.8));
    if (killed) {
      bestNpc.isDown = true;
      bestNpc.downTimer = 48;
      bestNpc.rig.setKnockedDown?.(true);
      if (this.activeDialogue?.npcId === bestNpc.id) this.activeDialogue = null;
    }
    return {
      npc: bestNpc,
      hitPos,
      killed,
      leiDrop: killed ? (bestNpc.isContrabandDealer ? 95 : 40) : 0,
    };
  }

  public applyVehicleHit(
    carPos: THREE.Vector3,
    carFwdX: number,
    carFwdZ: number,
    carSpeed: number
  ): NpcHitResult[] {
    const absSpeed = Math.abs(carSpeed);
    if (absSpeed < 3.2) return [];
    const hits: NpcHitResult[] = [];
    const sign = Math.sign(carSpeed) || 1;
    for (const npc of this.npcs) {
      if (npc.isDown) continue;
      const dist = Math.hypot(npc.position.x - carPos.x, npc.position.z - carPos.z);
      if (dist < 2.25) {
        npc.hp = 0;
        npc.isDown = true;
        npc.downTimer = 50;
        npc.rig.setKnockedDown?.(true);
        const launch = Math.min(16, absSpeed * 1.15);
        npc.knockVel.set(carFwdX * sign * launch + (Math.random() - 0.5) * 4, 4.8 + absSpeed * 0.18, carFwdZ * sign * launch + (Math.random() - 0.5) * 4);
        if (this.activeDialogue?.npcId === npc.id) this.activeDialogue = null;
        hits.push({
          npc,
          hitPos: npc.position.clone().add(new THREE.Vector3(0, 1.0, 0)),
          killed: true,
          leiDrop: npc.isContrabandDealer ? 95 : 40,
        });
      }
    }
    return hits;
  }

  public reviveAllAtDawn(): void {
    for (const npc of this.npcs) {
      if (npc.isDown) {
        npc.isDown = false;
        npc.hp = npc.maxHp;
        npc.downTimer = 0;
        npc.knockVel.set(0, 0, 0);
        npc.position.copy(npc.homePos);
        npc.rig.root.position.copy(npc.position);
        npc.rig.setKnockedDown?.(false);
      }
    }
  }

  /**
   * Clean non-repeating dialogue interaction:
   * - Advances line-by-line during story dialogue and closes automatically after the final line
   * - After story dialogue is finished, displays a single concise contextual hint (dynamic for Tanasescu David)
   *   and closes immediately on next [E] press or after 5.5 s.
   */
  public talkTo(npc: InteractiveNpc, dynamicHintRo?: string): void {
    // If already showing the LAST line for this NPC: keep open if branching [1]/[2] choices are awaiting pick, otherwise close cleanly
    if (this.activeDialogue && this.activeDialogue.npcId === npc.id && this.activeDialogue.isLastLine) {
      if (this.activeDialogue.choices && this.activeDialogue.choices.length > 0) {
        this.activeDialogue.remainingSec = 16.0;
        return;
      }
      this.activeDialogue = null;
      npc.completedStory = true;
      npc.dialogueIndex = 0;
      return;
    }

    // If story already completed, offer unpicked branching choice OR brief reminder
    if (npc.completedStory) {
      const pendingChoices = npc.choices && !npc.chosenId ? npc.choices : undefined;
      const hintText = npc.id === 'tanasescu_david' && dynamicHintRo ? dynamicHintRo : npc.reminderRo;
      this.activeDialogue = {
        npcId: npc.id,
        npcX: npc.position.x,
        npcZ: npc.position.z,
        npcName: npc.nameRo,
        npcRole: npc.roleRo,
        text: hintText,
        lineNumber: 1,
        totalLines: 1,
        isLastLine: true,
        remainingSec: pendingChoices ? 16.0 : 5.5,
        choices: pendingChoices,
      };
      this.bus.emit('sfxTrigger', { id: npc.voiceTone, x: npc.position.x, y: npc.position.y + 1.6, z: npc.position.z, volume: 0.6 });
      return;
    }

    // Starting fresh or advancing through the story lines
    const isContinuingSame = this.activeDialogue && this.activeDialogue.npcId === npc.id;
    const lineIdx = isContinuingSame ? npc.dialogueIndex : 0;
    const clampedIdx = Math.min(lineIdx, npc.linesRo.length - 1);
    const isLastLine = clampedIdx >= npc.linesRo.length - 1;
    npc.dialogueIndex = clampedIdx + 1;
    const showChoices = isLastLine && npc.choices && !npc.chosenId ? npc.choices : undefined;

    this.activeDialogue = {
      npcId: npc.id,
      npcX: npc.position.x,
      npcZ: npc.position.z,
      npcName: npc.nameRo,
      npcRole: npc.roleRo,
      text: npc.linesRo[clampedIdx],
      lineNumber: clampedIdx + 1,
      totalLines: npc.linesRo.length,
      isLastLine,
      remainingSec: showChoices ? 16.0 : 9.5,
      choices: showChoices,
    };

    if (isLastLine) {
      npc.completedStory = true;
    }

    this.bus.emit('sfxTrigger', { id: npc.voiceTone, x: npc.position.x, y: npc.position.y + 1.6, z: npc.position.z, volume: 0.65 });

    if (!npc.giftGiven && npc.giftItems && npc.giftItems.length > 0) {
      npc.giftGiven = true;
      for (const g of npc.giftItems) {
        this.inventory.addItem(g.itemId, g.count);
      }
      this.bus.emit('toast', {
        text: `${RO.NPCS.GIFT_PREFIX} ${npc.nameRo}: ${RO.NPCS.GIFT_SUFFIX}`,
        kind: 'success',
      });
    }
  }

  /**
   * DSLR flash blind/flinch reaction for nearby NPCs within radius.
   */
  public reactToFlash(origin: THREE.Vector3, radius = 14): number {
    let affected = 0;
    let firstSpeaker: InteractiveNpc | null = null;
    for (const npc of this.npcs) {
      if (npc.isDown) continue;
      const dist = Math.hypot(npc.position.x - origin.x, npc.position.z - origin.z);
      if (dist <= radius) {
        npc.reactionState = 'flinch';
        npc.reactionTimer = 2.4;
        affected++;
        if (!firstSpeaker) firstSpeaker = npc;
      }
    }
    if (firstSpeaker) {
      this.bus.emit('sfxTrigger', {
        id: 'voice_gasp',
        x: firstSpeaker.position.x,
        y: firstSpeaker.position.y + 1.6,
        z: firstSpeaker.position.z,
        volume: 0.55,
      });
      this.bus.emit('subtitle', {
        text: `${firstSpeaker.nameRo}: "Au! Opreste blitul ala, m-ai orbit!"`,
        duration: 3.4,
      });
    }
    return affected;
  }

  /**
   * Gunshot / street-crime reaction: nearby NPCs flinch, sprint away to shelter, and witness crimes.
   */
  public reactToGunshot(origin: THREE.Vector3, radius = 28, byPlayer = true): { affected: number; witnessName: string | null } {
    let affected = 0;
    let witnessName: string | null = null;
    for (const npc of this.npcs) {
      if (npc.isDown) continue;
      const dx = npc.position.x - origin.x;
      const dz = npc.position.z - origin.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= radius) {
        affected++;
        const len = Math.max(0.01, dist);
        npc.fleeDirX = dx / len;
        npc.fleeDirZ = dz / len;
        npc.reactionState = npc.keepExactPos ? 'crouch_scared' : 'flee_sprint';
        npc.reactionTimer = 5.5;
        if (byPlayer && !witnessName && !npc.isContrabandDealer && dist < 24) {
          witnessName = npc.nameRo;
        }
      }
    }
    if (affected > 0) {
      this.bus.emit('sfxTrigger', { id: 'voice_gasp', x: origin.x, y: origin.y + 1.5, z: origin.z, volume: 0.65 });
    }
    return { affected, witnessName };
  }

  public update(dt: number, timeSec: number, playerPos: THREE.Vector3, ctx?: NpcUpdateContext): void {
    const eclipsePhase: EclipsePhaseId = ctx?.eclipsePhase ?? 'TOTALITATE';
    const threats = ctx?.threats ?? [];

    if (this.activeDialogue) {
      this.activeDialogue.remainingSec -= dt;
      const distSpeaker = Math.hypot(playerPos.x - this.activeDialogue.npcX, playerPos.z - this.activeDialogue.npcZ);
      // Automatically close dialogue cleanly when timer expires OR player steps away (> 7.5 m)
      if (this.activeDialogue.remainingSec <= 0 || distSpeaker > 7.5) {
        this.activeDialogue = null;
      }
    }

    for (let i = 0; i < this.npcs.length; i++) {
      const npc = this.npcs[i];

      // Ragdoll tumble / knockback physics when hit by bullets or Dacia Logan
      if (npc.knockVel.lengthSq() > 0.04) {
        npc.position.x += npc.knockVel.x * dt;
        npc.position.z += npc.knockVel.z * dt;
        npc.position.y += npc.knockVel.y * dt;
        const groundY = this.gis.elevation.getWalkableHeight(npc.position.x, npc.position.z);
        if (npc.position.y <= groundY + (npc.isDown ? 0.16 : 0)) {
          npc.position.y = groundY + (npc.isDown ? 0.16 : 0);
          npc.knockVel.y = 0;
          npc.knockVel.x *= Math.max(0, 1 - dt * 6.5);
          npc.knockVel.z *= Math.max(0, 1 - dt * 6.5);
        } else {
          npc.knockVel.y -= 14.5 * dt;
        }
        npc.rig.root.position.copy(npc.position);
        if (npc.isDown) {
          npc.rig.root.rotation.z += dt * 2.5 * Math.min(1, npc.knockVel.length() * 0.25);
        }
      }

      if (npc.isDown) {
        npc.downTimer -= dt;
        if (npc.downTimer <= 0) {
          npc.isDown = false;
          npc.hp = npc.maxHp;
          npc.reactionState = null;
          npc.reactionTimer = 0;
          npc.position.copy(npc.homePos);
          npc.rig.root.position.copy(npc.position);
          npc.rig.root.rotation.set(0, npc.yaw, 0);
          npc.rig.setKnockedDown?.(false);
        }
        continue;
      }

      const dx = playerPos.x - npc.position.x;
      const dz = playerPos.z - npc.position.z;
      const distSq = dx * dx + dz * dz;
      const dist = Math.sqrt(distSq);
      npc.rig.setLodDistance?.(distSq);

      // Threat proximity panic check (monsters within 14m)
      if (threats.length > 0 && npc.reactionTimer <= 0) {
        for (let t = 0; t < threats.length; t++) {
          const tdx = npc.position.x - threats[t].x;
          const tdz = npc.position.z - threats[t].z;
          const tdSq = tdx * tdx + tdz * tdz;
          if (tdSq < 14 * 14) {
            const td = Math.max(0.1, Math.sqrt(tdSq));
            npc.fleeDirX = tdx / td;
            npc.fleeDirZ = tdz / td;
            npc.reactionState = npc.keepExactPos ? 'crouch_scared' : 'flee_sprint';
            npc.reactionTimer = 3.2;
            break;
          }
        }
      }

      let walkSpeed = 0;
      let desiredAnim: NpcAnimState = npc.baseAnimState;
      const isSpeaking = this.activeDialogue?.npcId === npc.id;

      // Active timed reaction (flinch -> flee -> crouch shelter)
      if (npc.reactionTimer > 0) {
        npc.reactionTimer = Math.max(0, npc.reactionTimer - dt);
        desiredAnim = npc.reactionState ?? 'crouch_scared';
        if (desiredAnim === 'flee_sprint' && !npc.keepExactPos) {
          const fleeSpeed = 4.2;
          const nx = npc.position.x + npc.fleeDirX * fleeSpeed * dt;
          const nz = npc.position.z + npc.fleeDirZ * fleeSpeed * dt;
          const homeDist = Math.hypot(nx - npc.homePos.x, nz - npc.homePos.z);
          if (homeDist < 22 && !this.gis.isRoadOrRail(nx, nz, 0.7)) {
            npc.position.set(nx, this.gis.elevation.getWalkableHeight(nx, nz), nz);
            npc.yaw = Math.atan2(npc.fleeDirX, npc.fleeDirZ);
            npc.rig.root.position.copy(npc.position);
            npc.rig.root.rotation.y = npc.yaw;
            walkSpeed = fleeSpeed;
          } else {
            desiredAnim = 'crouch_scared';
          }
        }
        if (npc.reactionTimer <= 0) npc.reactionState = null;
      } else if (isSpeaking) {
        desiredAnim = 'talk_gesture';
      } else {
        // Eclipse-clock routine scheduling
        const isDarkEclipse = eclipsePhase === 'TOTALITATE';
        const isDusk = eclipsePhase === 'INTUNECARE';

        // Wandering street locals stroll during PENUMBRA/ZORI, retreat home during TOTALITATE
        if (npc.wanderRadius && dist > 4.2 && !npc.keepExactPos) {
          const targetX = isDarkEclipse
            ? npc.homePos.x
            : npc.homePos.x + Math.cos(timeSec * 0.22 + i * 1.9) * npc.wanderRadius * (isDusk ? 0.5 : 1.0);
          const targetZ = isDarkEclipse
            ? npc.homePos.z
            : npc.homePos.z + Math.sin((timeSec * 0.22 + i * 1.9) * 0.7) * (npc.wanderRadius * 0.7) * (isDusk ? 0.5 : 1.0);
          const wx = targetX - npc.position.x;
          const wz = targetZ - npc.position.z;
          const wd = Math.hypot(wx, wz);
          if (wd > 0.65) {
            const stepSpd = isDarkEclipse ? 1.85 : 1.35;
            const step = Math.min(wd, stepSpd * dt);
            const nx = npc.position.x + (wx / wd) * step;
            const nz = npc.position.z + (wz / wd) * step;
            if (!this.gis.isRoadOrRail(nx, nz, 0.8)) {
              npc.position.set(nx, this.gis.elevation.getWalkableHeight(nx, nz), nz);
              npc.yaw = Math.atan2(wx, wz);
              npc.rig.root.position.copy(npc.position);
              npc.rig.root.rotation.y = npc.yaw;
              walkSpeed = stepSpd;
              desiredAnim = 'walk';
            }
          }
        }

        if (walkSpeed === 0) {
          // Ambient character-specific pose cycles
          if (npc.baseAnimState === 'smoke_idle') {
            desiredAnim = ((timeSec + i * 2.3) % 9.0) < 2.6 ? 'smoke_drag' : 'smoke_idle';
          } else if (npc.baseAnimState === 'hobo_warm_hands') {
            desiredAnim = isDarkEclipse || isDusk ? 'hobo_warm_hands' : 'idle_shift';
          } else if (npc.baseAnimState === 'shopkeeper_tend') {
            desiredAnim = isDarkEclipse ? 'idle_shift' : 'shopkeeper_tend';
          } else if (!npc.completedStory && !npc.isStreetNpc && dist > 4.2 && dist < 9.5) {
            // Story guides wave to catch the player's attention before first talk
            desiredAnim = 'wave';
          } else if (npc.completedStory && npc.id === 'tanasescu_david' && dist < 5.5) {
            desiredAnim = 'point';
          } else if (isDarkEclipse && npc.isStreetNpc && !npc.isContrabandDealer) {
            desiredAnim = 'hobo_warm_hands';
          }
        }
      }

      // >= 2.0m personal spacing separation against other NPCs (prevents overlapping clusters)
      if (!npc.keepExactPos && dist < 45) {
        for (let j = i + 1; j < this.npcs.length; j++) {
          const other = this.npcs[j];
          if (other.isDown) continue;
          const sx = npc.position.x - other.position.x;
          const sz = npc.position.z - other.position.z;
          const sdSq = sx * sx + sz * sz;
          if (sdSq > 0.0001 && sdSq < 2.15 * 2.15) {
            const sd = Math.sqrt(sdSq);
            const push = (2.15 - sd) * Math.min(1, dt * 3.5);
            const px = (sx / sd) * push;
            const pz = (sz / sd) * push;
            const candX = npc.position.x + px;
            const candZ = npc.position.z + pz;
            if (!this.gis.isRoadOrRail(candX, candZ, 0.7)) {
              npc.position.set(candX, this.gis.elevation.getWalkableHeight(candX, candZ), candZ);
              npc.rig.root.position.copy(npc.position);
            }
          }
        }
      }

      // 8m smooth look-at head tracking + natural body turn
      let lookYawOffset = 0;
      if (dist < 8.0 && walkSpeed === 0 && npc.reactionTimer <= 0) {
        const targetYaw = Math.atan2(dx, dz);
        let diff = targetYaw - npc.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        lookYawOffset = Math.max(-0.78, Math.min(0.78, diff));
        npc.yaw += diff * Math.min(1, dt * 4.2);
        npc.rig.root.rotation.y = npc.yaw;
      }

      npc.rig.setTalking?.(isSpeaking);
      npc.rig.setLookAtYaw?.(lookYawOffset);
      npc.rig.setAnimState?.(desiredAnim);
      npc.rig.animate(timeSec + i * 1.1, walkSpeed, false);
    }
  }

  public dispose(): void {
    for (const n of this.npcs) n.rig.dispose();
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.geometries = [];
    this.materials = [];
  }
}
