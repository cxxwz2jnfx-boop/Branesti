import * as THREE from 'three';
import { RO } from '../config/Strings_RO';
import type { EventBus } from '../core/EventBus';
import type { BranestiGIS } from '../gis/BranestiGIS';
import type { ItemId } from '../items/ItemDatabase';
import type { InventorySystem } from '../player/InventorySystem';
import { createHumanoidRig, type AnimatedHumanoid, type CivilianLookOptions } from '../world/HumanoidRig';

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
  yaw: number;
  rig: AnimatedHumanoid;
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

  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];

  constructor(
    gis: BranestiGIS,
    private inventory: InventorySystem,
    private bus: EventBus
  ) {
    this.group.name = 'InteractiveNPCs';

    const parc = gis.getLandmark('parc');
    const magazin = gis.getLandmark('magazin');
    const primarie = gis.getLandmark('primarie');
    const halta = gis.getLandmark('halta');
    const pod = gis.getLandmark('pod');
    const licee = gis.getLandmark('licee');
    const biserica = gis.getLandmark('biserica');
    const politie = gis.getLandmark('politie');

    const specs: {
      id: NpcId;
      x: number;
      z: number;
      yaw: number;
      look: CivilianLookOptions;
      giftItems?: { itemId: ItemId; count: number }[];
    }[] = [
      {
        id: 'tanasescu_david',
        x: parc.x + 1.2,
        z: parc.z + 9.2,
        yaw: 0.35,
        look: {
          jacketColor: 0x384a36,
          shirtColor: 0x6b3a24,
          pantsColor: 0x202630,
          hatColor: 0x26211d,
          scarfColor: 0x7c2f2a,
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
        x: magazin.x + 5.8,
        z: magazin.z + 4.8,
        yaw: -0.25,
        look: {
          jacketColor: 0x782c30,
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
          jacketColor: 0x22334a,
          shirtColor: 0x355c78,
          pantsColor: 0x1b212c,
          hatColor: 0x2b211a,
          scarfColor: 0x2a394d,
          hairStyle: 'short',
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
          jacketColor: 0x2d422c,
          shirtColor: 0x4f3e2e,
          pantsColor: 0x26251f,
          hatColor: 0x3a2d20,
          scarfColor: 0x4a3928,
          hairStyle: 'ushanka',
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
          jacketColor: 0x6b533e,
          shirtColor: 0x9c9282,
          pantsColor: 0x252830,
          hatColor: 0x28211b,
          scarfColor: 0x2e4a3e,
          hairStyle: 'short',
          glasses: true,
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
          jacketColor: 0x1f2228,
          shirtColor: 0x6b222a,
          pantsColor: 0x191c22,
          hatColor: 0x26211c,
          scarfColor: 0x6e242c,
          hairStyle: 'beanie',
          longCoat: true,
          hasBackpack: true,
          prop: 'lantern',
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
          jacketColor: 0x111e36,
          shirtColor: 0xe6ecf5,
          pantsColor: 0x0f1728,
          hatColor: 0x111e36,
          hairStyle: 'commissioner',
          aviatorShades: true,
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
          jacketColor: 0x4d2e1e,
          shirtColor: 0xb86f32,
          pantsColor: 0x242a34,
          hatColor: 0x2a1f18,
          scarfColor: 0x82302b,
          hairStyle: 'short',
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
        z: halta.z + 3.6,
        yaw: -0.32,
        look: {
          jacketColor: 0x1e242c,
          shirtColor: 0x458c4c,
          pantsColor: 0x181c22,
          hatColor: 0x1a1e24,
          scarfColor: 0xd9a838,
          hairStyle: 'beanie',
          aviatorShades: true,
          bodyBuild: 'normal',
          hasBackpack: false,
          prop: 'lantern',
        },
        giftItems: [{ itemId: 'joint_amsterdam', count: 1 }],
      },
    ];

    const NPC_CHOICES: Partial<Record<NpcId, NpcDialogueChoice[]>> = {
      tanasescu_david: [
        {
          id: 'david_friends',
          labelRo: '[1] Promit să scot tot grupul din Brănești! (+25 Încredere Grup · +2 Piese Upgrade)',
          trustAxis: 'friends',
          trustGain: 25,
          rewardItem: 'piese_upgrade',
          rewardQty: 2,
          replyRo: 'Tănăsescu David: „Așa te vreau! Ia piesele astea pentru upgrade. Când strângi 60 Încredere Grup, sună-mă din Telefon [Tab] pentru Evadarea Grupului!”',
        },
        {
          id: 'david_police',
          labelRo: '[2] Colaborez cu Comisar-Șef Mihai Postolache (+20 Încredere Poliție · +12 Cartușe 9 mm)',
          trustAxis: 'police',
          trustGain: 20,
          rewardItem: 'munitie_9mm',
          rewardQty: 12,
          replyRo: 'Tănăsescu David: „Înțeleg, Postolache are oameni serioși. Ia muniția asta 9 mm și ține legătura pe 112!”',
        },
      ],
      mihai_postolache: [
        {
          id: 'postolache_ally',
          labelRo: '[1] Lucrez oficial cu Poliția Română! (+30 Încredere Poliție · +18 Cartușe 9 mm)',
          trustAxis: 'police',
          trustGain: 30,
          rewardItem: 'munitie_9mm',
          rewardQty: 18,
          replyRo: 'Comisar-Șef Mihai Postolache: „Excelent! Ai spatele asigurat — sună 112 oricând vrei întăriri și când atingi 60 Încredere, pornim Evacuarea Oficială!”',
        },
        {
          id: 'postolache_ritual',
          labelRo: '[2] Monștrii nu cad doar cu gloanțe — merg pe calea Bisericii (+20 Ritual · +2 Apă Sfințită)',
          trustAxis: 'ritual',
          trustGain: 20,
          rewardItem: 'apa_sfintita',
          rewardQty: 2,
          replyRo: 'Comisar-Șef Mihai Postolache: „Dacă Anton Teodor are dreptate despre Pustnicu, ia sticlele astea. Ai grijă de tine!”',
        },
      ],
      anton_teodor: [
        {
          id: 'anton_ritual',
          labelRo: '[1] Te ajut să curățăm Pădurea Pustnicu! (+30 Încredere Ritual · +3 Piese Upgrade)',
          trustAxis: 'ritual',
          trustGain: 30,
          rewardItem: 'piese_upgrade',
          rewardQty: 3,
          replyRo: 'Anton Teodor: „Dumnezeu să te țină! Când atingi 60 Încredere Ritual, sună-mă din Telefon [Tab] ca să batem clopotele și să rupem blestemul!”',
        },
        {
          id: 'anton_friends',
          labelRo: '[2] Mai bine salvăm prietenii lui David mai întâi (+20 Încredere Grup · +1 Trusă Medicală)',
          trustAxis: 'friends',
          trustGain: 20,
          rewardItem: 'trusa_prim_ajutor',
          rewardQty: 1,
          replyRo: 'Anton Teodor: „Viața oamenilor e pe primul loc. Ia trusa asta și ai grijă de Tănăsescu David și ceilalți!”',
        },
      ],
      neagu_andrei: [
        {
          id: 'andrei_friends',
          labelRo: '[1] Împart proviziile cu grupul de supraviețuitori (+20 Încredere Grup · +2 Piese Upgrade)',
          trustAxis: 'friends',
          trustGain: 20,
          rewardItem: 'piese_upgrade',
          rewardQty: 2,
          replyRo: 'Neagu Andrei: „Respect! Îți las piesele astea de upgrade — upgradează Lanterna și Rucsacul din [I]!”',
        },
        {
          id: 'andrei_police',
          labelRo: '[2] Predau caseta DVR direct la Poliție (+20 Încredere Poliție · +16 Muniție AR)',
          trustAxis: 'police',
          trustGain: 20,
          rewardItem: 'munitie_ar',
          rewardQty: 16,
          replyRo: 'Neagu Andrei: „Bună mișcare! Ia și muniția asta de AR pe care am găsit-o în depozit.”',
        },
      ],
      mircea_cimpoeas: [
        {
          id: 'mircea_ritual',
          labelRo: '[1] O să fotografiez Chioara și o să opresc blestemul (+20 Încredere Ritual · +2 Tămâie)',
          trustAxis: 'ritual',
          trustGain: 20,
          rewardItem: 'tamaie',
          rewardQty: 2,
          replyRo: 'Mircea Cimpoeaș: „Curajos ești, frate! Ia tămâia asta și nu uita să o cauți pe Anca și pe Chioara în Ora Specială!”',
        },
        {
          id: 'mircea_friends',
          labelRo: '[2] Mergem împreună spre Evadare cu David (+20 Încredere Grup · +2 Conserve)',
          trustAxis: 'friends',
          trustGain: 20,
          rewardItem: 'conserva',
          rewardQty: 2,
          replyRo: 'Mircea Cimpoeaș: „Ahaaa, așa da! Să nu fugim pe stomacul gol — ia două conserve extra de la mine!”',
        },
      ],
      connect_r: [
        {
          id: 'connectr_amsterdam',
          labelRo: '[1] „Mergem cu trenul spre Amsterdam, frate!” (+1 Joint „Amsterdam” · +15 Încredere Grup)',
          trustAxis: 'friends',
          trustGain: 15,
          rewardItem: 'joint_amsterdam',
          rewardQty: 1,
          replyRo: 'Connect-R: „AAAAAAAAA! Așa te vreau, frate! N-avem avion, luăm CFR-ul! Ia încă un Joint «Amsterdam» și deschide taraba mea [E] oricând mai vrei!”',
        },
        {
          id: 'connectr_ritual',
          labelRo: '[2] „Până vine trenul, ajută-ne să alungăm fantomele!” (+20 Încredere Ritual · +1 Apă Sfințită)',
          trustAxis: 'ritual',
          trustGain: 20,
          rewardItem: 'apa_sfintita',
          rewardQty: 1,
          replyRo: 'Connect-R: „Respect, frate! Nu le lăsăm pe fantome să strice vibe-ul din gara Brănești — ține și sticla asta!”',
        },
      ],
    };

    for (const sp of specs) {
      const textEntry = RO.NPCS.LIST[sp.id];
      const rig = createHumanoidRig('civilian', sp.look);
      const needsOffRoad = sp.id === 'anton_teodor' || sp.id === 'mircea_cimpoeas' || sp.id === 'connect_r';
      const safePt = needsOffRoad ? gis.pushOffRoad(sp.x, sp.z, 1.6, 18, true) : null;
      const nx = safePt ? safePt[0] : sp.x;
      const nz = safePt ? safePt[1] : sp.z;
      const y = gis.elevation.getWalkableHeight(nx, nz);
      rig.root.position.set(nx, y, nz);
      rig.root.rotation.y = sp.yaw;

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
        yaw: sp.yaw,
        rig,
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
    const axisLabel = ch.trustAxis === 'police' ? 'Poliție' : ch.trustAxis === 'friends' ? 'Grup' : 'Ritual';
    this.bus.emit('toast', {
      text: `Alegere salvată! +${ch.trustGain} Încredere ${axisLabel} (Total: ${this.trust[ch.trustAxis]}/60)`,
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
      const d = Math.hypot(npc.position.x - x, npc.position.z - z);
      if (d < bestD) {
        bestD = d;
        best = npc;
      }
    }
    return best;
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
      this.bus.emit('sfxTrigger', { id: 'pickup', volume: 0.45 });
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

    this.bus.emit('sfxTrigger', { id: 'pickup', volume: 0.55 });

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

  public update(dt: number, timeSec: number, playerPos: THREE.Vector3): void {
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
      const dx = playerPos.x - npc.position.x;
      const dz = playerPos.z - npc.position.z;
      const dist = Math.hypot(dx, dz);

      // Smoothly turn to face the player when nearby
      if (dist < 14) {
        const targetYaw = Math.atan2(dx, dz);
        let diff = targetYaw - npc.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        npc.yaw += diff * Math.min(1, dt * 4.5);
        npc.rig.root.rotation.y = npc.yaw;
      }

      npc.rig.animate(timeSec + i * 1.1, 0, false);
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
