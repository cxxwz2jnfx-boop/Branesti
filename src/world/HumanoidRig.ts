import * as THREE from 'three';
import { CONSTANTS } from '../config/Constants';
import { PALETTE } from '../config/Palette';

export type HairStyleType =
  | 'cap'
  | 'beanie'
  | 'short'
  | 'ushanka'
  | 'ponytail'
  | 'commissioner'
  | 'detective'
  | 'balaclava'
  | 'curly'
  | 'bob'
  | 'mohawk'
  | 'hood';

export type GarmentStyleType =
  | 'field_jacket'
  | 'puffer'
  | 'leather_biker'
  | 'denim'
  | 'hoodie'
  | 'trenchcoat'
  | 'flannel'
  | 'parka'
  | 'cassock'
  | 'bomber'
  | 'tracksuit'
  | 'cfr_vest'
  | 'police_patrol'
  | 'commissioner_tunic'
  | 'sas_armor'
  | 'apron_shop';

export type NpcAnimState =
  | 'idle_breathe'
  | 'idle_shift'
  | 'walk'
  | 'run'
  | 'crouch_scared'
  | 'sit_bench'
  | 'smoke_idle'
  | 'smoke_drag'
  | 'talk_gesture'
  | 'wave'
  | 'point'
  | 'phone_check'
  | 'police_patrol'
  | 'police_aim'
  | 'police_megaphone'
  | 'gendarme_shield'
  | 'shopkeeper_tend'
  | 'hobo_warm_hands'
  | 'flinch'
  | 'flee_sprint'
  | 'knocked_down';

export interface AnimatedHumanoid {
  root: THREE.Group;
  head: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftForearm?: THREE.Object3D;
  rightForearm?: THREE.Object3D;
  leftCalf?: THREE.Object3D;
  rightCalf?: THREE.Object3D;
  lanternLight?: THREE.PointLight;
  flashlightBeam?: THREE.Mesh;
  animate: (timeSec: number, speed: number, stunned?: boolean) => void;
  setKnockedDown?: (down: boolean) => void;
  setAnimState?: (state: NpcAnimState) => void;
  setTalking?: (talking: boolean) => void;
  setLookAtYaw?: (yawOffsetRad: number) => void;
  setLodDistance?: (distSq: number) => void;
  dispose: () => void;
}

export interface CivilianLookOptions {
  jacketColor: number;
  shirtColor?: number;
  pantsColor: number;
  skinColor?: number;
  hatColor?: number;
  scarfColor?: number;
  hasCap?: boolean;
  hairStyle?: HairStyleType;
  garment?: GarmentStyleType;
  bodyBuild?: 'normal' | 'heavy' | 'slim' | 'muscular';
  aviatorShades?: boolean;
  glasses?: boolean;
  nvgVisor?: boolean;
  beard?: boolean;
  mustache?: boolean;
  goldChain?: boolean;
  goldEpaulets?: boolean;
  policeUniform?: boolean;
  sasVest?: boolean;
  cfrVest?: boolean;
  hasBackpack?: boolean;
  longCoat?: boolean;
  prop?: 'lantern' | 'radio' | 'clipboard' | 'snack' | 'badge' | 'cigarette' | 'phone' | 'cross' | 'coffee' | 'none';
}

export type HumanoidVariant =
  | 'pandar'
  | 'chioara'
  | 'smiler'
  | 'revenant'
  | 'iele'
  | 'police'
  | 'mascati'
  | 'civilian';

// Shared procedural fabric & uniform textures (generated once and reused across all rigs)
const textureCache = new Map<string, THREE.CanvasTexture>();
let cachedClothBump: THREE.CanvasTexture | null = null;

function getClothBumpTexture(): THREE.CanvasTexture {
  if (cachedClothBump) return cachedClothBump;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 2) {
    for (let x = 0; x < 64; x += 2) {
      const v = 114 + (((x * 13 + y * 29) & 31) - 16);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  cachedClothBump = tex;
  return tex;
}

function getGarmentTexture(
  kind: 'patrol' | 'mascati' | 'commissioner' | 'flannel' | 'puffer' | 'denim' | 'tracksuit' | 'leather_biker' | 'apron_shop' | 'cassock',
  baseHex = 0x384a36
): THREE.CanvasTexture {
  const key = `${kind}_${baseHex.toString(16)}`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const hexCss = `#${baseHex.toString(16).padStart(6, '0')}`;

  if (kind === 'mascati') {
    ctx.fillStyle = '#141820';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#1d232e';
    ctx.fillRect(16, 20, 224, 210);
    ctx.fillStyle = '#0e1117';
    for (let y = 115; y < 220; y += 22) ctx.fillRect(24, y, 208, 10);
    ctx.fillStyle = '#090c12';
    ctx.fillRect(28, 44, 200, 52);
    ctx.strokeStyle = '#3b82ff';
    ctx.lineWidth = 3;
    ctx.strokeRect(28, 44, 200, 52);
    ctx.fillStyle = '#f2f6fc';
    ctx.font = '900 32px Bahnschrift, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('POLITIA', 128, 76);
    ctx.fillStyle = '#5ea2ff';
    ctx.font = '800 13px Bahnschrift, sans-serif';
    ctx.fillText('INTERVENTIE · SAS', 128, 92);
  } else if (kind === 'commissioner') {
    ctx.fillStyle = '#111e36';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#e5ebf4';
    ctx.beginPath();
    ctx.moveTo(92, 0);
    ctx.lineTo(164, 0);
    ctx.lineTo(128, 86);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0c1424';
    ctx.beginPath();
    ctx.moveTo(120, 4);
    ctx.lineTo(136, 4);
    ctx.lineTo(140, 74);
    ctx.lineTo(128, 92);
    ctx.lineTo(116, 74);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#1f3358';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(86, 0);
    ctx.lineTo(128, 95);
    ctx.lineTo(170, 0);
    ctx.stroke();
    ctx.fillStyle = '#f5c842';
    for (let y = 112; y <= 214; y += 34) {
      ctx.beginPath();
      ctx.arc(128, y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#1c3f94';
    ctx.fillRect(156, 102, 16, 10);
    ctx.fillStyle = '#fcd116';
    ctx.fillRect(172, 102, 16, 10);
    ctx.fillStyle = '#ce1126';
    ctx.fillRect(188, 102, 16, 10);
    ctx.fillStyle = '#f5c842';
    ctx.font = '800 18px Bahnschrift, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('POLITIA', 180, 134);
    ctx.font = '700 12px Bahnschrift, sans-serif';
    ctx.fillStyle = '#cfdcf0';
    ctx.fillText('COMISAR-SEF', 180, 150);
    ctx.strokeStyle = '#243a63';
    ctx.lineWidth = 3;
    ctx.strokeRect(36, 118, 62, 54);
    ctx.strokeRect(154, 158, 62, 46);
  } else if (kind === 'patrol') {
    ctx.fillStyle = '#162542';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#1d3258';
    ctx.fillRect(0, 0, 256, 46);
    ctx.fillStyle = '#d4e83a';
    ctx.fillRect(0, 74, 256, 52);
    ctx.fillStyle = '#d6e2ee';
    ctx.fillRect(0, 68, 256, 6);
    ctx.fillRect(0, 126, 256, 6);
    ctx.fillStyle = '#0d182e';
    ctx.font = '900 34px Bahnschrift, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('POLITIA', 128, 112);
    ctx.fillStyle = '#1c3f94';
    ctx.fillRect(28, 148, 14, 10);
    ctx.fillStyle = '#fcd116';
    ctx.fillRect(42, 148, 14, 10);
    ctx.fillStyle = '#ce1126';
    ctx.fillRect(56, 148, 14, 10);
    ctx.fillStyle = '#0d1526';
    ctx.fillRect(126, 134, 4, 122);
    ctx.strokeStyle = '#253c66';
    ctx.lineWidth = 3;
    ctx.strokeRect(26, 168, 72, 58);
    ctx.strokeRect(158, 168, 72, 58);
  } else if (kind === 'flannel') {
    ctx.fillStyle = hexCss;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgba(14,16,20,0.42)';
    for (let i = 0; i < 256; i += 32) {
      ctx.fillRect(i, 0, 10, 256);
      ctx.fillRect(0, i, 256, 10);
    }
    ctx.fillStyle = 'rgba(230,220,195,0.22)';
    for (let i = 16; i < 256; i += 32) {
      ctx.fillRect(i, 0, 3, 256);
      ctx.fillRect(0, i, 256, 3);
    }
  } else if (kind === 'puffer') {
    ctx.fillStyle = hexCss;
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 36) {
      const grad = ctx.createLinearGradient(0, y, 0, y + 36);
      grad.addColorStop(0, 'rgba(0,0,0,0.34)');
      grad.addColorStop(0.35, 'rgba(255,255,255,0.12)');
      grad.addColorStop(0.85, 'rgba(0,0,0,0.06)');
      grad.addColorStop(1, 'rgba(0,0,0,0.38)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, y, 256, 36);
    }
    ctx.fillStyle = 'rgba(15,18,24,0.65)';
    ctx.fillRect(125, 0, 6, 256);
  } else if (kind === 'denim') {
    ctx.fillStyle = hexCss;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(218,168,94,0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(36, 62, 68, 56);
    ctx.strokeRect(152, 62, 68, 56);
    ctx.beginPath();
    ctx.moveTo(122, 0);
    ctx.lineTo(122, 256);
    ctx.moveTo(134, 0);
    ctx.lineTo(134, 256);
    ctx.stroke();
    ctx.fillStyle = '#c89e48';
    for (let y = 32; y < 240; y += 44) {
      ctx.beginPath();
      ctx.arc(128, y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'tracksuit') {
    ctx.fillStyle = hexCss;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#e8ecf2';
    ctx.fillRect(12, 0, 8, 256);
    ctx.fillRect(26, 0, 8, 256);
    ctx.fillRect(222, 0, 8, 256);
    ctx.fillRect(236, 0, 8, 256);
    ctx.fillStyle = 'rgba(245,248,255,0.8)';
    ctx.fillRect(126, 0, 4, 256);
  } else if (kind === 'leather_biker') {
    ctx.fillStyle = hexCss;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#b4c0cf';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(154, 18);
    ctx.lineTo(116, 248);
    ctx.stroke();
    ctx.strokeStyle = '#92a0b2';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(46, 134);
    ctx.lineTo(96, 152);
    ctx.moveTo(164, 148);
    ctx.lineTo(212, 132);
    ctx.stroke();
  } else if (kind === 'apron_shop') {
    ctx.fillStyle = hexCss;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#254a36';
    ctx.fillRect(54, 52, 148, 204);
    ctx.fillStyle = '#1b3828';
    ctx.fillRect(72, 140, 112, 58);
    ctx.strokeStyle = '#d4c39a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(64, 52);
    ctx.lineTo(84, 0);
    ctx.moveTo(192, 52);
    ctx.lineTo(172, 0);
    ctx.stroke();
  } else if (kind === 'cassock') {
    ctx.fillStyle = '#15171c';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#6c1e26';
    ctx.fillRect(114, 0, 28, 256);
    ctx.strokeStyle = '#d4a946';
    ctx.lineWidth = 3;
    ctx.strokeRect(116, 2, 24, 252);
    ctx.fillStyle = '#d4a946';
    for (let y = 50; y < 230; y += 56) {
      ctx.fillRect(126, y - 9, 4, 18);
      ctx.fillRect(120, y - 3, 16, 4);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

function resolveGarment(variant: HumanoidVariant, look?: CivilianLookOptions): GarmentStyleType {
  if (variant === 'police' || look?.policeUniform) return 'police_patrol';
  if (variant === 'mascati' || look?.sasVest) return 'sas_armor';
  if (look?.goldEpaulets) return 'commissioner_tunic';
  if (look?.garment) return look.garment;
  if (look?.cfrVest) return 'cfr_vest';
  if (look?.longCoat) return 'trenchcoat';
  return 'field_jacket';
}

interface FaceControls {
  lids: THREE.Mesh[];
  brows: THREE.Mesh[];
  mouth: THREE.Mesh;
  jaw: THREE.Mesh;
}

/**
 * Character Kit v2 — 7.5-head stylized survival-horror humanoid builder.
 * - Articulated upper/lower limbs (shoulders, elbows, hips, knees) for 20+ natural poses
 * - Sculpted face with blinking eyelids, expressive brows, and speech-animated mouth
 * - 12 hair/hat styles, 16 garment silhouettes, 6 skin tones, 4 body builds
 * - Automatic 30m LOD detail group toggling to slash draw calls across town
 */
export function createHumanoidRig(
  variant: HumanoidVariant,
  civilianLook?: CivilianLookOptions
): AnimatedHumanoid {
  const root = new THREE.Group();
  const bodyDetailGroup = new THREE.Group();
  const headDetailGroup = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const isHeavy = variant === 'civilian' && civilianLook?.bodyBuild === 'heavy';
  const isSlim = variant === 'civilian' && civilianLook?.bodyBuild === 'slim';
  const isMuscular = variant === 'civilian' && civilianLook?.bodyBuild === 'muscular';
  const isHuman = variant === 'civilian' || variant === 'police' || variant === 'mascati';
  const garment = resolveGarment(variant, civilianLook);
  const isCommissioner = garment === 'commissioner_tunic';
  const clothBump = getClothBumpTexture();

  let scale = 1.0;
  let bodyColor: number = PALETTE.policeNavy;
  let headColor: number = civilianLook?.skinColor ?? 0xcfa88b;
  let accentColor: number = 0x1e2530;
  let isTranslucent = false;

  switch (variant) {
    case 'pandar':
      scale = CONSTANTS.PANDAR.HEIGHT / 1.8;
      bodyColor = 0x0e1013;
      headColor = 0x8f969a;
      accentColor = 0x191d22;
      break;
    case 'chioara':
      scale = 1.04;
      bodyColor = 0x181722;
      headColor = 0xcbd3dc;
      accentColor = 0x262436;
      isTranslucent = true;
      break;
    case 'smiler':
      scale = 1.08;
      bodyColor = 0x1e2128;
      headColor = 0xbec4cc;
      accentColor = 0x12151a;
      break;
    case 'revenant':
      scale = 0.99;
      bodyColor = 0x353b30;
      headColor = 0x626b58;
      accentColor = 0x292d25;
      break;
    case 'iele':
      scale = 1.02;
      bodyColor = PALETTE.ieleIce;
      headColor = 0xc9eff7;
      accentColor = 0x7dffb0;
      isTranslucent = true;
      break;
    case 'police':
      scale = isSlim ? 0.96 : 1.01;
      bodyColor = 0x162542;
      headColor = civilianLook?.skinColor ?? 0xcfa88b;
      accentColor = 0x111a2e;
      break;
    case 'mascati':
      scale = 1.06;
      bodyColor = 0x141820;
      headColor = 0x10131a;
      accentColor = 0x1f2633;
      break;
    case 'civilian':
      scale = isSlim ? 0.96 : isHeavy ? 1.03 : isMuscular ? 1.06 : 1.0;
      bodyColor = civilianLook?.jacketColor ?? 0x3c4d3e;
      headColor = civilianLook?.skinColor ?? 0xcfa88b;
      accentColor = civilianLook?.pantsColor ?? 0x232934;
      break;
  }

  let garmentTex: THREE.CanvasTexture | null = null;
  if (garment === 'police_patrol') garmentTex = getGarmentTexture('patrol');
  else if (garment === 'sas_armor') garmentTex = getGarmentTexture('mascati');
  else if (garment === 'commissioner_tunic') garmentTex = getGarmentTexture('commissioner');
  else if (garment === 'flannel') garmentTex = getGarmentTexture('flannel', bodyColor);
  else if (garment === 'puffer') garmentTex = getGarmentTexture('puffer', bodyColor);
  else if (garment === 'denim') garmentTex = getGarmentTexture('denim', bodyColor);
  else if (garment === 'tracksuit') garmentTex = getGarmentTexture('tracksuit', bodyColor);
  else if (garment === 'leather_biker') garmentTex = getGarmentTexture('leather_biker', bodyColor);
  else if (garment === 'apron_shop') garmentTex = getGarmentTexture('apron_shop', civilianLook?.shirtColor ?? 0xb86f32);
  else if (garment === 'cassock') garmentTex = getGarmentTexture('cassock');

  const isGlossyLeather = garment === 'leather_biker' || garment === 'bomber';
  const bodyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: garmentTex ? 0xffffff : bodyColor,
      map: garmentTex ?? undefined,
      bumpMap: !isTranslucent ? clothBump : undefined,
      bumpScale: isGlossyLeather ? 0.012 : 0.025,
      roughness: isTranslucent ? 0.42 : isGlossyLeather ? 0.48 : 0.88,
      metalness: isGlossyLeather ? 0.14 : 0.03,
      transparent: isTranslucent,
      opacity: variant === 'chioara' ? 0.88 : isTranslucent ? 0.45 : 1.0,
      emissive: variant === 'iele' ? PALETTE.ieleIce : variant === 'chioara' ? 0x151e34 : 0x000000,
      emissiveIntensity: variant === 'iele' ? 0.55 : variant === 'chioara' ? 0.35 : 0,
    })
  );

  const sleeveColor =
    garment === 'police_patrol'
      ? 0x162542
      : garment === 'sas_armor'
      ? 0x141820
      : garment === 'commissioner_tunic'
      ? 0x111e36
      : garment === 'cassock'
      ? 0x15171c
      : garment === 'apron_shop'
      ? civilianLook?.shirtColor ?? 0xb86f32
      : bodyColor;

  const sleeveMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: sleeveColor,
      bumpMap: !isTranslucent ? clothBump : undefined,
      bumpScale: 0.02,
      roughness: isGlossyLeather ? 0.5 : 0.9,
      metalness: isGlossyLeather ? 0.12 : 0.02,
      transparent: isTranslucent,
      opacity: variant === 'chioara' ? 0.82 : isTranslucent ? 0.48 : 1.0,
    })
  );

  const headMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: headColor,
      roughness: 0.94,
      metalness: 0.0,
      transparent: variant === 'iele',
      opacity: variant === 'iele' ? 0.6 : 1.0,
      emissive: variant === 'iele' ? PALETTE.ieleIce : variant === 'chioara' ? 0x263248 : 0x000000,
      emissiveIntensity: variant === 'iele' ? 0.65 : variant === 'chioara' ? 0.28 : 0,
    })
  );

  const pantsMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: accentColor,
      bumpMap: !isTranslucent ? clothBump : undefined,
      bumpScale: 0.02,
      roughness: 0.92,
      metalness: 0.0,
      transparent: isTranslucent,
      opacity: variant === 'chioara' ? 0.78 : isTranslucent ? 0.42 : 1.0,
    })
  );

  // 1. 7.5-HEAD ANATOMICAL TORSO, GARMENT SILHOUETTE & PELVIS
  const pufferBoost = garment === 'puffer' || garment === 'parka' ? 1.12 : 1.0;
  const torsoW = (isHeavy ? 0.54 : isMuscular ? 0.49 : isSlim ? 0.35 : variant === 'pandar' ? 0.5 : 0.41) * pufferBoost;
  const torsoH = variant === 'pandar' ? 0.92 : isMuscular ? 0.62 : 0.58;
  const torsoD = (isHeavy ? 0.34 : isMuscular ? 0.26 : isSlim ? 0.19 : 0.22) * pufferBoost;

  const torsoPivot = new THREE.Group();
  torsoPivot.position.y = 0.86;
  root.add(torsoPivot);

  let torso: THREE.Mesh;
  if (isHuman) {
    const torsoGeo = trackGeo(new THREE.CylinderGeometry(torsoW * 0.56, torsoW * 0.44, torsoH, 10));
    torsoGeo.scale(1.0, 1.0, torsoD / torsoW);
    torso = new THREE.Mesh(torsoGeo, bodyMat);
  } else {
    torso = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(torsoW, torsoH, torsoD)), bodyMat);
  }
  torso.position.y = variant === 'pandar' ? 0.32 : 0.3;
  torso.castShadow = !isTranslucent;
  torsoPivot.add(torso);
  torsoPivot.add(bodyDetailGroup);

  if (isHuman) {
    // Sloped shoulder yoke
    const yokeGeo = trackGeo(new THREE.CylinderGeometry(torsoW * 0.34, torsoW * 0.55, 0.13, 10));
    yokeGeo.scale(1.04, 1.0, (torsoD / torsoW) * 0.96);
    const yoke = new THREE.Mesh(yokeGeo, sleeveMat);
    yoke.position.set(0, 0.59, 0);
    torsoPivot.add(yoke);

    if (isMuscular) {
      const chestPlate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(torsoW * 0.82, 0.22, torsoD + 0.04)), bodyMat);
      chestPlate.position.set(0, 0.45, 0.015);
      bodyDetailGroup.add(chestPlate);
    }

    // Sculpted pelvis
    const pelvisGeo = trackGeo(new THREE.CylinderGeometry(torsoW * 0.45, torsoW * 0.42, 0.2, 10));
    pelvisGeo.scale(1.0, 1.0, torsoD / torsoW);
    const pelvis = new THREE.Mesh(pelvisGeo, pantsMat);
    pelvis.position.y = 0.82;
    root.add(pelvis);

    // Belt + buckle (in LOD detail group)
    const beltMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x161412, roughness: 0.72 }));
    const buckleMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: isCommissioner || civilianLook?.goldChain ? 0xf5c842 : 0xadb5bf,
        roughness: 0.32,
        metalness: 0.78,
      })
    );
    const beltGeo = trackGeo(new THREE.CylinderGeometry(torsoW * 0.46, torsoW * 0.46, 0.055, 10));
    beltGeo.scale(1.02, 1.0, (torsoD / torsoW) * 1.04);
    const belt = new THREE.Mesh(beltGeo, beltMat);
    belt.position.y = 0.02;
    const buckle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.058, 0.046, 0.024)), buckleMat);
    buckle.position.set(0, 0.02, torsoD * 0.49);
    bodyDetailGroup.add(belt, buckle);

    // Neck + collar/scarf
    const neck = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(isHeavy ? 0.068 : 0.052, isHeavy ? 0.08 : 0.062, 0.13, 10)),
      headMat
    );
    neck.position.y = 0.67;
    torsoPivot.add(neck);

    const collarColor =
      garment === 'parka'
        ? 0x7c6852
        : civilianLook?.scarfColor ?? (variant === 'police' || isCommissioner ? 0x101c33 : 0x222730);
    const collarMat = trackMat(new THREE.MeshStandardMaterial({ color: collarColor, roughness: 0.92 }));
    const collar = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(isHeavy ? 0.108 : 0.09, isHeavy ? 0.136 : 0.118, garment === 'parka' ? 0.11 : 0.08, 10)),
      collarMat
    );
    collar.position.y = 0.63;
    bodyDetailGroup.add(collar);

    if (civilianLook?.scarfColor) {
      const scarfTail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.072, 0.24, 0.028)), collarMat);
      scarfTail.position.set(0.068, 0.48, torsoD * 0.5 + 0.01);
      bodyDetailGroup.add(scarfTail);
    }

    // Garment-specific 3D silhouette modifiers
    if (isHeavy) {
      const bellyMat =
        garment === 'apron_shop'
          ? bodyMat
          : trackMat(
              new THREE.MeshStandardMaterial({
                color: civilianLook?.shirtColor ?? 0xb86f32,
                bumpMap: clothBump,
                bumpScale: 0.03,
                roughness: 0.94,
              })
            );
      const belly = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.265, 12, 10)), bellyMat);
      belly.scale.set(1.04, 0.88, 0.8);
      belly.position.set(0, 0.21, 0.11);
      torsoPivot.add(belly);
    } else if (
      variant === 'civilian' &&
      garment !== 'commissioner_tunic' &&
      garment !== 'hoodie' &&
      garment !== 'cassock' &&
      garment !== 'puffer' &&
      garment !== 'tracksuit' &&
      garment !== 'police_patrol' &&
      garment !== 'sas_armor'
    ) {
      const shirtMat = trackMat(
        new THREE.MeshStandardMaterial({ color: civilianLook?.shirtColor ?? 0x262c36, roughness: 0.92 })
      );
      const shirtPanel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.105, 0.5, 0.022)), shirtMat);
      shirtPanel.position.set(0, 0.31, torsoD * 0.485);
      const lapelGeo = trackGeo(new THREE.BoxGeometry(0.044, 0.5, 0.025));
      const lapL = new THREE.Mesh(lapelGeo, sleeveMat);
      lapL.position.set(-0.076, 0.31, torsoD * 0.49);
      const lapR = new THREE.Mesh(lapelGeo, sleeveMat);
      lapR.position.set(0.076, 0.31, torsoD * 0.49);
      bodyDetailGroup.add(shirtPanel, lapL, lapR);
    }

    if (garment === 'hoodie') {
      // Kangaroo pouch + draped hood fold behind neck + drawstrings
      const pocket = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(torsoW * 0.62, 0.14, 0.032)), sleeveMat);
      pocket.position.set(0, 0.14, torsoD * 0.49);
      const backHood = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.125, 8, 6)), sleeveMat);
      backHood.scale.set(1.15, 0.7, 0.95);
      backHood.position.set(0, 0.58, -torsoD * 0.48);
      const strMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e6ee, roughness: 0.9 }));
      const sGeo = trackGeo(new THREE.CylinderGeometry(0.005, 0.005, 0.17, 4));
      const sL = new THREE.Mesh(sGeo, strMat);
      sL.position.set(-0.035, 0.5, torsoD * 0.5 + 0.01);
      const sR = new THREE.Mesh(sGeo, strMat);
      sR.position.set(0.035, 0.5, torsoD * 0.5 + 0.01);
      bodyDetailGroup.add(pocket, backHood, sL, sR);
    } else if (garment === 'cfr_vest') {
      const vestMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd9601c, roughness: 0.82 }));
      const stripMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe0e9f2, roughness: 0.35 }));
      const vestGeo = trackGeo(new THREE.CylinderGeometry(torsoW * 0.58, torsoW * 0.48, 0.46, 10));
      vestGeo.scale(1.0, 1.0, (torsoD / torsoW) * 1.04);
      const vest = new THREE.Mesh(vestGeo, vestMat);
      vest.position.y = 0.3;
      const stGeo = trackGeo(new THREE.CylinderGeometry(torsoW * 0.56, torsoW * 0.54, 0.044, 10));
      stGeo.scale(1.0, 1.0, (torsoD / torsoW) * 1.06);
      const st1 = new THREE.Mesh(stGeo, stripMat);
      st1.position.y = 0.16;
      const st2 = new THREE.Mesh(stGeo, stripMat);
      st2.position.y = 0.32;
      torsoPivot.add(vest);
      bodyDetailGroup.add(st1, st2);
    } else if (garment === 'trenchcoat' || garment === 'parka') {
      const skirtH = garment === 'trenchcoat' ? 0.46 : 0.24;
      const skirtGeo = trackGeo(new THREE.CylinderGeometry(torsoW * 0.47, torsoW * 0.6, skirtH, 10));
      skirtGeo.scale(1.0, 1.0, (torsoD / torsoW) * 1.05);
      const skirt = new THREE.Mesh(skirtGeo, sleeveMat);
      skirt.position.y = garment === 'trenchcoat' ? -0.18 : -0.07;
      torsoPivot.add(skirt);
    } else if (garment === 'cassock') {
      const robeGeo = trackGeo(new THREE.CylinderGeometry(torsoW * 0.48, torsoW * 0.72, 0.76, 10));
      robeGeo.scale(1.0, 1.0, (torsoD / torsoW) * 1.08);
      const robe = new THREE.Mesh(robeGeo, bodyMat);
      robe.position.y = -0.34;
      torsoPivot.add(robe);
      // Golden Orthodox pectoral cross
      const crossMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf5c842, roughness: 0.26, metalness: 0.85 }));
      const cv = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.018, 0.12, 0.014)), crossMat);
      cv.position.set(0, 0.4, torsoD * 0.52);
      const ch = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.074, 0.018, 0.014)), crossMat);
      ch.position.set(0, 0.425, torsoD * 0.52);
      bodyDetailGroup.add(cv, ch);
    } else if (garment === 'bomber' || civilianLook?.goldChain) {
      const chainMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf5c842, roughness: 0.24, metalness: 0.88 }));
      const chain = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.075, 0.008, 6, 14)), chainMat);
      chain.position.set(0, 0.51, torsoD * 0.44);
      chain.rotation.x = 0.45;
      bodyDetailGroup.add(chain);
    }

    if (isCommissioner) {
      const goldMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf5c842, roughness: 0.3, metalness: 0.8 }));
      const epGeo = trackGeo(new THREE.BoxGeometry(0.125, 0.028, 0.075));
      const epL = new THREE.Mesh(epGeo, goldMat);
      epL.position.set(-0.185, 0.61, 0);
      const epR = new THREE.Mesh(epGeo, goldMat);
      epR.position.set(0.185, 0.61, 0);
      const holster = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.076, 0.15, 0.095)), beltMat);
      holster.position.set(torsoW * 0.52, -0.06, 0.02);
      bodyDetailGroup.add(epL, epR, holster);
    }

    if (variant === 'police') {
      const rad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.052, 0.115, 0.038)), beltMat);
      rad.position.set(-torsoW * 0.38, 0.52, torsoD * 0.5 + 0.025);
      const led = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.012, 6, 6)),
        trackMat(new THREE.MeshBasicMaterial({ color: 0x48ff8d }))
      );
      led.position.set(-torsoW * 0.38, 0.57, torsoD * 0.5 + 0.044);
      const holster = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.074, 0.15, 0.09)), beltMat);
      holster.position.set(torsoW * 0.52, -0.06, 0.02);
      bodyDetailGroup.add(rad, led, holster);
    }

    if (variant === 'civilian' && civilianLook?.hasBackpack) {
      const packMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2a323b, roughness: 0.9 }));
      const matMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4e5942, roughness: 0.9 }));
      const pack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.3, 0.42, 0.16)), packMat);
      pack.position.set(0, 0.29, -(torsoD * 0.5 + 0.085));
      const roll = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.052, 0.052, 0.32, 8)), matMat);
      roll.rotation.z = Math.PI / 2;
      roll.position.set(0, 0.54, -(torsoD * 0.5 + 0.085));
      torsoPivot.add(pack);
      bodyDetailGroup.add(roll);
    }
  } else if (variant === 'pandar') {
    const coatSkirt = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.46, 1.05, 8)), bodyMat);
    coatSkirt.position.y = -0.24;
    const cape = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.44, 0.52, 8)), bodyMat);
    cape.position.set(0, 0.56, -0.04);
    torsoPivot.add(coatSkirt, cape);
  } else if (variant === 'chioara' || variant === 'iele') {
    const gown = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.42, 1.18, 9)), bodyMat);
    gown.position.y = -0.22;
    const shawl = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.36, 0.42, 8)), pantsMat);
    shawl.position.y = 0.46;
    torsoPivot.add(gown, shawl);
  } else if (variant === 'revenant') {
    const ribMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x7b7e6d, roughness: 0.9 }));
    for (let r = 0; r < 3; r++) {
      const rib = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.035, 0.04)), ribMat);
      rib.position.set(0, 0.2 + r * 0.11, 0.14);
      torsoPivot.add(rib);
    }
  }

  // 2. EXPRESSIVE 7.5-HEAD SCULPTED HEAD, 12 HAIR/HAT STYLES & BLINKING/TALKING FACE
  const headGroup = new THREE.Group();
  headGroup.position.set(0, variant === 'pandar' ? 0.86 : 0.79, 0);
  torsoPivot.add(headGroup);
  headGroup.add(headDetailGroup);

  const headRadius = isHuman ? 0.124 : 0.14;
  const headMesh =
    isHuman || variant === 'chioara'
      ? new THREE.Mesh(trackGeo(new THREE.SphereGeometry(headRadius, 12, 10)), headMat)
      : new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.3, 0.26)), headMat);
  if (isHuman) headMesh.scale.set(isHeavy ? 1.07 : 0.91, 1.1, 0.98);
  else if (variant === 'chioara') headMesh.scale.set(0.86, 1.15, 0.95);
  headMesh.castShadow = !isTranslucent;
  headGroup.add(headMesh);

  let faceControls: FaceControls | null = null;

  if (variant === 'chioara') {
    const veilHairMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0b0c12, roughness: 0.95 }));
    const hairTop = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.155, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58)),
      veilHairMat
    );
    hairTop.position.set(0, 0.02, -0.015);
    const strandL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.44, 0.14)), veilHairMat);
    strandL.position.set(-0.13, -0.14, -0.02);
    const strandR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.44, 0.14)), veilHairMat);
    strandR.position.set(0.13, -0.14, -0.02);
    const strandB = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.48, 0.08)), veilHairMat);
    strandB.position.set(0, -0.16, -0.12);

    const voidMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x030305 }));
    const hollowEye = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.032, 8, 6)), voidMat);
    hollowEye.position.set(-0.048, 0.026, 0.125);

    const glassEyeOrb = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.044, 12, 10)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xdff6ff,
          emissive: 0x74d8ff,
          emissiveIntensity: 0.85,
          roughness: 0.05,
          metalness: 0.25,
        })
      )
    );
    glassEyeOrb.position.set(0.048, 0.028, 0.126);
    const glassIris = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.024, 8, 8)),
      trackMat(new THREE.MeshBasicMaterial({ color: 0x2b95d6 }))
    );
    glassIris.position.set(0.048, 0.028, 0.162);
    const glassPupil = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.011, 6, 6)), voidMat);
    glassPupil.position.set(0.048, 0.028, 0.178);
    const openMouth = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.034, 8, 6)), voidMat);
    openMouth.scale.set(0.7, 1.35, 0.4);
    openMouth.position.set(0, -0.068, 0.13);

    headGroup.add(hairTop, strandL, strandR, strandB, hollowEye, glassEyeOrb, glassIris, glassPupil, openMouth);
  } else if (variant === 'smiler') {
    const voidMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x040508 }));
    const toothMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd8dfd4, roughness: 0.45 }));
    const eyeGeo = trackGeo(new THREE.SphereGeometry(0.036, 7, 6));
    const eyeL = new THREE.Mesh(eyeGeo, voidMat);
    eyeL.position.set(-0.064, 0.044, 0.128);
    const eyeR = new THREE.Mesh(eyeGeo, voidMat);
    eyeR.position.set(0.064, 0.044, 0.128);
    const smile = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.21, 0.044, 0.024)), voidMat);
    smile.position.set(0, -0.068, 0.132);
    headGroup.add(eyeL, eyeR, smile);
    // Jagged pale grin teeth inside stretched jaw
    const toothGeo = trackGeo(new THREE.ConeGeometry(0.011, 0.024, 4));
    toothGeo.rotateX(Math.PI);
    for (let t = -3; t <= 3; t++) {
      const tooth = new THREE.Mesh(toothGeo, toothMat);
      tooth.position.set(t * 0.025, -0.056, 0.145);
      headGroup.add(tooth);
    }
  } else if (variant === 'pandar') {
    const hatMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x101318, roughness: 0.94 }));
    const brim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.45, 0.038, 12)), hatMat);
    brim.position.y = 0.145;
    brim.rotation.set(0.05, 0, 0.07);
    const crown = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.22, 0.22, 10)), hatMat);
    crown.position.y = 0.245;
    const socketMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x050608 }));
    const ghostEyeMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x9ef6ff }));
    for (const sx of [-0.058, 0.058]) {
      const sock = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.036, 7, 6)), socketMat);
      sock.position.set(sx, 0.03, 0.12);
      const eye = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.019, 7, 6)), ghostEyeMat);
      eye.position.set(sx, 0.03, 0.148);
      headGroup.add(sock, eye);
    }
    headGroup.add(brim, crown);
  } else if (variant === 'iele') {
    // Luminous cyan-violet mist crown + orbital halo ring for unmistakable twilight visibility
    const ringMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x8ef2ff,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const crownHalo = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.24, 0.018, 6, 18)), ringMat);
    crownHalo.rotation.x = Math.PI * 0.48;
    crownHalo.position.y = 0.16;
    const waistRibbon = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.46, 0.024, 6, 20)), ringMat);
    waistRibbon.rotation.x = Math.PI * 0.42;
    waistRibbon.position.y = -0.58;
    headGroup.add(crownHalo, waistRibbon);
  } else if (variant === 'revenant') {
    const eyeMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xe6b85c }));
    for (const sx of [-0.055, 0.055]) {
      const e = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.018, 6, 6)), eyeMat);
      e.position.set(sx, 0.03, 0.135);
      headGroup.add(e);
    }
  } else if (variant === 'police') {
    const capNavy = trackMat(new THREE.MeshStandardMaterial({ color: 0x13203b, roughness: 0.72 }));
    const capBand = trackMat(new THREE.MeshStandardMaterial({ color: 0xd4e83a, roughness: 0.45 }));
    const capTop = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.155, 0.132, 0.088, 12)), capNavy);
    capTop.position.set(0, 0.135, -0.008);
    const band = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.135, 0.135, 0.019, 12)), capBand);
    band.position.set(0, 0.098, -0.004);
    const capBrim = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.124, 0.138, 0.016, 10)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x0b0e14, roughness: 0.28 }))
    );
    capBrim.position.set(0, 0.086, 0.072);
    headGroup.add(capTop, band, capBrim);

    if (civilianLook?.hairStyle === 'ponytail') {
      const hairMat = trackMat(
        new THREE.MeshStandardMaterial({ color: civilianLook.hatColor ?? 0x2e1e16, roughness: 0.88 })
      );
      const tail = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.058, 0.28, 8)), hairMat);
      tail.position.set(0, -0.035, -0.15);
      tail.rotation.x = 0.34;
      headGroup.add(tail);
    }
    faceControls = addHumanFaceFeatures(
      headDetailGroup,
      headMat,
      civilianLook?.hatColor ?? 0x241c16,
      trackGeo,
      trackMat,
      Boolean(civilianLook?.aviatorShades),
      Boolean(civilianLook?.glasses),
      Boolean(civilianLook?.beard),
      Boolean(civilianLook?.mustache)
    );
  } else if (variant === 'mascati') {
    const helmet = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.15, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58)),
      sleeveMat
    );
    helmet.position.y = 0.026;
    const visor = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.188, 0.048, 0.036)),
      trackMat(new THREE.MeshBasicMaterial({ color: 0x3f7cff }))
    );
    visor.position.set(0, 0.025, 0.122);
    headGroup.add(helmet, visor);
  } else if (variant === 'civilian') {
    const hairStyle: HairStyleType = civilianLook?.hairStyle ?? (civilianLook?.hasCap ? 'cap' : 'short');
    const hairMat = trackMat(
      new THREE.MeshStandardMaterial({ color: civilianLook?.hatColor ?? 0x2b221b, roughness: 0.88 })
    );

    if (hairStyle === 'beanie') {
      const beanie = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.135, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52)),
        hairMat
      );
      beanie.position.y = 0.04;
      const cuff = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.132, 0.132, 0.04, 12)), hairMat);
      cuff.position.y = 0.062;
      headGroup.add(beanie, cuff);
    } else if (hairStyle === 'ushanka') {
      const crown = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.138, 0.138, 0.11, 10)), hairMat);
      crown.position.y = 0.092;
      const flapGeo = trackGeo(new THREE.BoxGeometry(0.044, 0.125, 0.105));
      const fL = new THREE.Mesh(flapGeo, hairMat);
      fL.position.set(-0.134, 0.025, 0);
      const fR = new THREE.Mesh(flapGeo, hairMat);
      fR.position.set(0.134, 0.025, 0);
      headGroup.add(crown, fL, fR);
    } else if (hairStyle === 'commissioner') {
      const capTop = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.165, 0.135, 0.092, 12)), sleeveMat);
      capTop.position.set(0, 0.138, -0.008);
      const goldBand = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.138, 0.138, 0.022, 12)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xf5c842, roughness: 0.28, metalness: 0.82 }))
      );
      goldBand.position.set(0, 0.098, -0.004);
      const peak = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.132, 0.145, 0.018, 10)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x0b0e14, roughness: 0.22, metalness: 0.4 }))
      );
      peak.position.set(0, 0.086, 0.074);
      headGroup.add(capTop, goldBand, peak);
    } else if (hairStyle === 'detective') {
      const fedoraMat = trackMat(
        new THREE.MeshStandardMaterial({ color: civilianLook?.hatColor ?? 0x241f1c, roughness: 0.85 })
      );
      const bandMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc99848, roughness: 0.45 }));
      const brim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.215, 0.225, 0.02, 14)), fedoraMat);
      brim.position.set(0, 0.086, 0.004);
      brim.rotation.x = 0.08;
      const crown = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.118, 0.14, 0.125, 12)), fedoraMat);
      crown.position.set(0, 0.148, 0);
      const band = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.142, 0.142, 0.024, 12)), bandMat);
      band.position.set(0, 0.104, 0);
      headGroup.add(brim, crown, band);
    } else if (hairStyle === 'balaclava') {
      const maskMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x12161f, roughness: 0.88 }));
      const hood = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.136, 12, 10)), maskMat);
      hood.scale.set(0.95, 1.12, 1.01);
      const helm = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.15, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56)),
        sleeveMat
      );
      helm.position.y = 0.032;
      const goggles = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.18, 0.046, 0.04)),
        trackMat(new THREE.MeshBasicMaterial({ color: 0x4589ff }))
      );
      goggles.position.set(0, 0.026, 0.124);
      headGroup.add(hood, helm, goggles);
    } else if (hairStyle === 'ponytail') {
      const crown = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.135, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6)),
        hairMat
      );
      crown.position.set(0, 0.024, -0.01);
      const bun = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.046, 8, 8)), hairMat);
      bun.position.set(0, 0.036, -0.132);
      const tail = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.062, 0.3, 8)), hairMat);
      tail.position.set(0, -0.09, -0.165);
      tail.rotation.x = 0.24;
      headGroup.add(crown, bun, tail);
    } else if (hairStyle === 'curly') {
      const puff = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.148, 1)), hairMat);
      puff.scale.set(1.04, 0.86, 1.02);
      puff.position.set(0, 0.068, -0.016);
      headGroup.add(puff);
    } else if (hairStyle === 'bob') {
      const top = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.138, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6)),
        hairMat
      );
      top.position.set(0, 0.026, -0.01);
      const sideGeo = trackGeo(new THREE.BoxGeometry(0.045, 0.22, 0.13));
      const sL = new THREE.Mesh(sideGeo, hairMat);
      sL.position.set(-0.115, -0.055, -0.015);
      const sR = new THREE.Mesh(sideGeo, hairMat);
      sR.position.set(0.115, -0.055, -0.015);
      const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.24, 0.06)), hairMat);
      back.position.set(0, -0.06, -0.108);
      headGroup.add(top, sL, sR, back);
    } else if (hairStyle === 'mohawk') {
      const ridge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.044, 0.095, 0.22)), hairMat);
      ridge.position.set(0, 0.138, -0.01);
      const backRidge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 0.12, 0.05)), hairMat);
      backRidge.position.set(0, 0.04, -0.125);
      headGroup.add(ridge, backRidge);
    } else if (hairStyle === 'hood') {
      const hoodShell = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.156, 12, 10, -Math.PI * 0.15, Math.PI * 1.3, 0, Math.PI * 0.82)),
        sleeveMat
      );
      hoodShell.rotation.y = Math.PI * 0.5;
      hoodShell.position.set(0, 0.022, -0.012);
      const hoodRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.134, 0.022, 6, 14)), sleeveMat);
      hoodRim.position.set(0, 0.015, 0.055);
      headGroup.add(hoodShell, hoodRim);
    } else {
      const hair = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.133, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.54)),
        hairMat
      );
      hair.position.set(0, 0.028, -0.01);
      headGroup.add(hair);
      if (hairStyle === 'cap') {
        const brim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.125, 0.138, 0.016, 10)), hairMat);
        brim.position.set(0, 0.076, 0.064);
        brim.scale.set(0.95, 1, 1.24);
        headGroup.add(brim);
      }
    }

    if (hairStyle !== 'balaclava') {
      faceControls = addHumanFaceFeatures(
        headDetailGroup,
        headMat,
        civilianLook?.hatColor ?? 0x241c16,
        trackGeo,
        trackMat,
        Boolean(civilianLook?.aviatorShades),
        Boolean(civilianLook?.glasses),
        Boolean(civilianLook?.beard),
        Boolean(civilianLook?.mustache)
      );
    }

    if (civilianLook?.nvgVisor) {
      const nvgFrame = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.195, 0.055, 0.048)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x141922, roughness: 0.38, metalness: 0.72 }))
      );
      nvgFrame.position.set(0, 0.028, 0.124);
      const lensMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x52ff9a }));
      const lensGeo = trackGeo(new THREE.CylinderGeometry(0.021, 0.021, 0.036, 8));
      lensGeo.rotateX(Math.PI / 2);
      const l1 = new THREE.Mesh(lensGeo, lensMat);
      l1.position.set(-0.046, 0.028, 0.152);
      const l2 = new THREE.Mesh(lensGeo, lensMat);
      l2.position.set(0.046, 0.028, 0.152);
      headDetailGroup.add(nvgFrame, l1, l2);
    }
  }

  // 3. ARTICULATED TWO-SEGMENT ARMS (UPPER + ELBOW/FOREARM) & TWO-SEGMENT LEGS (THIGH + KNEE/CALF)
  const armR = isHeavy ? 0.066 : isMuscular ? 0.07 : isSlim ? 0.044 : 0.052;
  const legR = isHeavy ? 0.082 : isMuscular ? 0.078 : isSlim ? 0.058 : 0.068;

  const upperArmLen = 0.29;
  const foreArmLen = 0.27;
  const thighLen = 0.36;
  const calfLen = 0.36;

  const upperArmGeo = isHuman
    ? trackGeo(new THREE.CylinderGeometry(armR, armR * 0.84, upperArmLen, 8))
    : trackGeo(new THREE.BoxGeometry(armR * 2, upperArmLen, armR * 2));
  upperArmGeo.translate(0, -upperArmLen * 0.5, 0);

  const foreArmGeo = isHuman
    ? trackGeo(new THREE.CylinderGeometry(armR * 0.82, armR * 0.68, foreArmLen, 8))
    : trackGeo(new THREE.BoxGeometry(armR * 1.75, foreArmLen, armR * 1.75));
  foreArmGeo.translate(0, -foreArmLen * 0.5, 0);

  const thighGeo = isHuman
    ? trackGeo(new THREE.CylinderGeometry(legR, legR * 0.84, thighLen, 8))
    : trackGeo(new THREE.BoxGeometry(legR * 2, thighLen, legR * 2));
  thighGeo.translate(0, -thighLen * 0.5, 0);

  const calfGeo = isHuman
    ? trackGeo(new THREE.CylinderGeometry(legR * 0.82, legR * 0.66, calfLen, 8))
    : trackGeo(new THREE.BoxGeometry(legR * 1.7, calfLen, legR * 1.7));
  calfGeo.translate(0, -calfLen * 0.5, 0);

  const armX = torsoW * 0.5 + armR * 0.65;
  const legX = isHeavy ? 0.14 : isSlim ? 0.092 : 0.108;

  const leftArm = new THREE.Group();
  leftArm.position.set(-armX, 0.56, 0);
  const leftUpperArmMesh = new THREE.Mesh(upperArmGeo, sleeveMat);
  const leftForearm = new THREE.Group();
  leftForearm.position.set(0, -upperArmLen, 0);
  leftForearm.add(new THREE.Mesh(foreArmGeo, sleeveMat));
  leftArm.add(leftUpperArmMesh, leftForearm);
  torsoPivot.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(armX, 0.56, 0);
  const rightUpperArmMesh = new THREE.Mesh(upperArmGeo, sleeveMat);
  const rightForearm = new THREE.Group();
  rightForearm.position.set(0, -upperArmLen, 0);
  rightForearm.add(new THREE.Mesh(foreArmGeo, sleeveMat));
  rightArm.add(rightUpperArmMesh, rightForearm);
  torsoPivot.add(rightArm);

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-legX, 0.78, 0);
  leftLeg.add(new THREE.Mesh(thighGeo, pantsMat));
  const leftCalf = new THREE.Group();
  leftCalf.position.set(0, -thighLen, 0);
  leftCalf.add(new THREE.Mesh(calfGeo, pantsMat));
  leftLeg.add(leftCalf);
  root.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(legX, 0.78, 0);
  rightLeg.add(new THREE.Mesh(thighGeo, pantsMat));
  const rightCalf = new THREE.Group();
  rightCalf.position.set(0, -thighLen, 0);
  rightCalf.add(new THREE.Mesh(calfGeo, pantsMat));
  rightLeg.add(rightCalf);
  root.add(rightLeg);

  if (variant === 'chioara' || variant === 'iele') {
    leftLeg.visible = false;
    rightLeg.visible = false;
  }

  const limbDetailMeshes: THREE.Object3D[] = [];

  if (isHuman) {
    const cuffGeo = trackGeo(new THREE.CylinderGeometry(armR * 0.76, armR * 0.74, 0.042, 8));
    const handGeo = trackGeo(new THREE.SphereGeometry(armR * 0.74, 8, 6));
    handGeo.scale(0.8, 1.15, 0.72);
    const cuffL = new THREE.Mesh(cuffGeo, sleeveMat);
    cuffL.position.y = -foreArmLen + 0.015;
    const cuffR = new THREE.Mesh(cuffGeo, sleeveMat);
    cuffR.position.y = -foreArmLen + 0.015;
    const handL = new THREE.Mesh(handGeo, headMat);
    handL.position.y = -foreArmLen - 0.032;
    const handR = new THREE.Mesh(handGeo, headMat);
    handR.position.y = -foreArmLen - 0.032;
    leftForearm.add(cuffL, handL);
    rightForearm.add(cuffR, handR);
    limbDetailMeshes.push(cuffL, cuffR);

    const bootMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x16191f, roughness: 0.76 }));
    const bootGeo = trackGeo(new THREE.BoxGeometry(legR * 1.48, 0.1, 0.22));
    const bootL = new THREE.Mesh(bootGeo, bootMat);
    bootL.position.set(0, -calfLen - 0.01, 0.04);
    const bootR = new THREE.Mesh(bootGeo, bootMat);
    bootR.position.set(0, -calfLen - 0.01, 0.04);
    leftCalf.add(bootL);
    rightCalf.add(bootR);
  } else if (variant === 'smiler' || variant === 'revenant' || variant === 'pandar') {
    const clawMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: variant === 'pandar' ? 0x15181e : 0xb8beb6,
        roughness: 0.45,
        metalness: 0.25,
      })
    );
    const clawGeo = trackGeo(new THREE.ConeGeometry(0.014, 0.16, 5));
    clawGeo.rotateX(Math.PI);
    for (const forearm of [leftForearm, rightForearm]) {
      for (let c = -1; c <= 1; c++) {
        const claw = new THREE.Mesh(clawGeo, clawMat);
        claw.position.set(c * 0.026, -foreArmLen - 0.05, 0.03);
        claw.rotation.x = 0.28;
        forearm.add(claw);
      }
    }
    if (variant === 'revenant' || variant === 'smiler') {
      const ribMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xcbd0c6, roughness: 0.72 }));
      for (let r = 0; r < 3; r++) {
        const rib = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(torsoW * 0.82, 0.028, torsoD + 0.03)),
          ribMat
        );
        rib.position.set(0, 0.18 + r * 0.12, 0.01);
        torsoPivot.add(rib);
      }
    }
    if (variant === 'pandar') {
      const mantle = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.46, 0.56, 7)), bodyMat);
      mantle.position.y = 0.62;
      torsoPivot.add(mantle);
    }
  }

  // 4. SIGNATURE PROPS (attached to rightForearm hand pivot for accurate elbow bending)
  let lanternLight: THREE.PointLight | undefined;
  let flashlightBeam: THREE.Mesh | undefined;
  let cigTipMat: THREE.MeshBasicMaterial | undefined;
  const handY = -foreArmLen - 0.035;

  if (variant === 'pandar') {
    const lanternFrame = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 8)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x181b20, roughness: 0.6 }))
    );
    lanternFrame.position.set(0, handY - 0.02, 0.14);
    const lanternGlass = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.085, 0.072, 0.24, 8)),
      trackMat(new THREE.MeshBasicMaterial({ color: PALETTE.pandarLantern }))
    );
    lanternGlass.position.set(0, handY - 0.14, 0.14);
    const lanternHalo = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.28, 8, 8)),
      trackMat(
        new THREE.MeshBasicMaterial({
          color: PALETTE.pandarLantern,
          transparent: true,
          opacity: 0.24,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      )
    );
    lanternHalo.position.set(0, handY - 0.14, 0.14);
    rightForearm.add(lanternFrame, lanternGlass, lanternHalo);
  } else if (variant === 'police' || variant === 'mascati') {
    const torchBody = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.024, 0.02, 0.19, 8)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x20252e, roughness: 0.4, metalness: 0.7 }))
    );
    torchBody.rotation.x = Math.PI / 2;
    torchBody.position.set(0, handY, 0.08);
    rightForearm.add(torchBody);

    // Gendarme / SAS Tactical Polycarbonate Riot Shield on left forearm
    if (variant === 'mascati') {
      const shieldMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x101622, roughness: 0.42, metalness: 0.55 }));
      const visorGlassMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0x6296c8, roughness: 0.12, metalness: 0.3, transparent: true, opacity: 0.62 })
      );
      const shieldBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.88, 0.045)), shieldMat);
      shieldBody.position.set(-0.08, handY + 0.1, 0.16);
      const viewport = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.12, 0.052)), visorGlassMat);
      viewport.position.set(-0.08, handY + 0.34, 0.165);
      const stripe = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.38, 0.055, 0.052)),
        trackMat(new THREE.MeshBasicMaterial({ color: 0x3b82f6 }))
      );
      stripe.position.set(-0.08, handY + 0.18, 0.165);
      leftForearm.add(shieldBody, viewport, stripe);
    }

    const beamGeo = trackGeo(new THREE.ConeGeometry(0.7, 4.4, 10, 1, true));
    beamGeo.rotateX(-Math.PI / 2);
    beamGeo.translate(0, 0, 2.2);
    const beamMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: variant === 'mascati' ? 0xdbeeff : 0xfff3d1,
        transparent: true,
        opacity: variant === 'mascati' ? 0.11 : 0.07,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      })
    );
    flashlightBeam = new THREE.Mesh(beamGeo, beamMat);
    flashlightBeam.position.set(0.28, 1.06, 0.42);
    flashlightBeam.rotation.x = 0.14;
    flashlightBeam.visible = false;
    root.add(flashlightBeam);
  } else if (variant === 'civilian') {
    const prop = civilianLook?.prop ?? 'none';
    if (prop === 'lantern') {
      const lanternCap = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.06, 0.07, 0.04, 8)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x252b34, roughness: 0.5, metalness: 0.6 }))
      );
      lanternCap.position.set(0, handY - 0.01, 0.08);
      const lanternGlass = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.048, 0.045, 0.14, 8)),
        trackMat(new THREE.MeshBasicMaterial({ color: 0xffd280 }))
      );
      lanternGlass.position.set(0, handY - 0.1, 0.08);
      rightForearm.add(lanternCap, lanternGlass);
    } else if (prop === 'radio') {
      const radioBody = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.06, 0.13, 0.038)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x1d222b, roughness: 0.5, metalness: 0.5 }))
      );
      radioBody.position.set(0, handY, 0.05);
      const ant = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.005, 0.005, 0.15, 4)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x11151b, roughness: 0.4 }))
      );
      ant.position.set(0.02, handY + 0.11, 0.05);
      const led = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.011, 6, 6)),
        trackMat(new THREE.MeshBasicMaterial({ color: 0x52ff9a }))
      );
      led.position.set(-0.015, handY + 0.03, 0.072);
      rightForearm.add(radioBody, ant, led);
    } else if (prop === 'clipboard') {
      const board = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.19, 0.25, 0.018)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x6e4e35, roughness: 0.85 }))
      );
      board.position.set(0, handY, 0.09);
      board.rotation.x = -0.75;
      const paper = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.15, 0.2, 0.022)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xe2dccb, roughness: 0.9 }))
      );
      paper.position.set(0, handY, 0.09);
      paper.rotation.x = -0.75;
      rightForearm.add(board, paper);
    } else if (prop === 'snack') {
      const bag = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.17, 0.22, 0.1)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xb98a52, roughness: 0.92 }))
      );
      bag.position.set(0, handY - 0.07, 0.06);
      const tin = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.1, 8)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xc93b34, roughness: 0.35, metalness: 0.6 }))
      );
      tin.position.set(0, handY + 0.04, 0.1);
      rightForearm.add(bag, tin);
    } else if (prop === 'badge') {
      const wallet = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.11, 0.15, 0.028)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x161b24, roughness: 0.45 }))
      );
      wallet.position.set(0, handY, 0.08);
      const star = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.034, 0.034, 0.014, 6)),
        trackMat(
          new THREE.MeshStandardMaterial({
            color: 0xf5c842,
            emissive: 0xb8860b,
            emissiveIntensity: 0.4,
            metalness: 0.85,
            roughness: 0.2,
          })
        )
      );
      star.rotation.x = Math.PI / 2;
      star.position.set(0, handY, 0.098);
      rightForearm.add(wallet, star);
    } else if (prop === 'cigarette') {
      const cig = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.005, 0.005, 0.075, 6)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xe6e1d5, roughness: 0.9 }))
      );
      cig.rotation.x = Math.PI * 0.48;
      cig.position.set(0.01, handY, 0.06);
      cigTipMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xff6229 }));
      const ember = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.007, 6, 6)), cigTipMat);
      ember.position.set(0.01, handY, 0.098);
      rightForearm.add(cig, ember);
    } else if (prop === 'phone') {
      const phone = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.056, 0.11, 0.012)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x161920, roughness: 0.35, metalness: 0.6 }))
      );
      phone.position.set(0, handY + 0.01, 0.055);
      phone.rotation.x = -0.65;
      const scr = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(0.048, 0.092)),
        trackMat(new THREE.MeshBasicMaterial({ color: 0x56a8ff }))
      );
      scr.position.set(0, handY + 0.01, 0.062);
      scr.rotation.x = -0.65;
      rightForearm.add(phone, scr);
    } else if (prop === 'coffee') {
      const cup = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.036, 0.028, 0.1, 8)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xd9cbb8, roughness: 0.85 }))
      );
      cup.position.set(0, handY, 0.06);
      const lid = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.039, 0.039, 0.016, 8)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.6 }))
      );
      lid.position.set(0, handY + 0.056, 0.06);
      rightForearm.add(cup, lid);
    } else if (prop === 'cross') {
      const cMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd4a946, roughness: 0.3, metalness: 0.8 }));
      const v = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.022, 0.18, 0.016)), cMat);
      v.position.set(0, handY + 0.05, 0.06);
      const h = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.022, 0.016)), cMat);
      h.position.set(0, handY + 0.085, 0.06);
      rightForearm.add(v, h);
    }
  }

  root.scale.setScalar(scale);

  let isKnockedDown = false;
  let animState: NpcAnimState = variant === 'police' || variant === 'mascati' ? 'police_patrol' : 'idle_breathe';
  let isTalking = false;
  let lookAtYawOffset = 0;
  let lodDetailed = true;

  const setLodDistance = (distSq: number) => {
    const wantDetail = distSq < 30 * 30;
    if (wantDetail === lodDetailed) return;
    lodDetailed = wantDetail;
    bodyDetailGroup.visible = wantDetail;
    headDetailGroup.visible = wantDetail;
    for (const m of limbDetailMeshes) m.visible = wantDetail;
  };

  return {
    root,
    head: headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    leftForearm,
    rightForearm,
    leftCalf,
    rightCalf,
    lanternLight,
    flashlightBeam,
    setLodDistance,
    setAnimState: (st: NpcAnimState) => {
      animState = st;
    },
    setTalking: (talking: boolean) => {
      isTalking = talking;
    },
    setLookAtYaw: (yawOffsetRad: number) => {
      lookAtYawOffset = Math.max(-0.95, Math.min(0.95, yawOffsetRad));
    },
    setKnockedDown: (down: boolean) => {
      isKnockedDown = down;
      if (down) {
        animState = 'knocked_down';
        root.rotation.x = -Math.PI / 2;
        leftArm.rotation.set(-0.35, 0, -0.85);
        rightArm.rotation.set(-0.5, 0, 0.85);
        leftForearm.rotation.set(-0.3, 0, 0);
        rightForearm.rotation.set(-0.25, 0, 0);
        leftLeg.rotation.set(0, 0, -0.25);
        rightLeg.rotation.set(0, 0, 0.25);
        leftCalf.rotation.x = 0.25;
        rightCalf.rotation.x = 0.15;
      } else {
        root.rotation.x = 0;
        leftArm.rotation.set(0, 0, 0);
        rightArm.rotation.set(0, 0, 0);
        leftForearm.rotation.set(0, 0, 0);
        rightForearm.rotation.set(0, 0, 0);
        leftLeg.rotation.set(0, 0, 0);
        rightLeg.rotation.set(0, 0, 0);
        leftCalf.rotation.x = 0;
        rightCalf.rotation.x = 0;
        torsoPivot.position.y = 0.86;
        torsoPivot.rotation.set(0, 0, 0);
        animState = variant === 'police' || variant === 'mascati' ? 'police_patrol' : 'idle_breathe';
      }
    },
    animate: (timeSec: number, speed: number, stunned = false) => {
      if (isKnockedDown || animState === 'knocked_down') return;

      // Natural blinking & talk mouth modulation (only when LOD detail is active)
      if (faceControls && lodDetailed) {
        const blinkCycle = timeSec % 4.1;
        const blinking = blinkCycle > 3.94 && blinkCycle < 4.06;
        const lidScale = blinking ? 3.2 : 1.0;
        for (const lid of faceControls.lids) lid.scale.y = lidScale;

        const scared = animState === 'crouch_scared' || animState === 'flinch' || animState === 'flee_sprint';
        const angry = animState === 'police_aim' || animState === 'police_megaphone';
        faceControls.brows[0].rotation.z = scared ? 0.22 : angry ? -0.2 : 0;
        faceControls.brows[1].rotation.z = scared ? -0.22 : angry ? 0.2 : 0;

        if (isTalking || animState === 'talk_gesture' || animState === 'police_megaphone') {
          const talkWave = 0.5 + 0.5 * Math.sin(timeSec * 16.5) * Math.cos(timeSec * 6.3);
          faceControls.mouth.scale.y = 1.0 + talkWave * 2.4;
          faceControls.jaw.position.y = -0.064 - talkWave * 0.008;
        } else {
          faceControls.mouth.scale.y = 1.0;
          faceControls.jaw.position.y = -0.064;
        }
      }

      if (stunned) {
        torsoPivot.rotation.set(0.12, 0, 0);
        headGroup.rotation.set(-0.35, 0, 0);
        leftArm.rotation.set(-2.0, 0, -0.25);
        rightArm.rotation.set(-2.0, 0, 0.25);
        leftForearm.rotation.set(-0.8, 0, 0);
        rightForearm.rotation.set(-0.8, 0, 0);
        return;
      }

      const breath = Math.sin(timeSec * 2.15) * 0.01;
      const stride = Math.min(1.4, speed / 3.2);
      const gaitFreq = 4.6 + Math.min(1, stride) * 4.4;
      const swing = Math.sin(timeSec * gaitFreq) * 0.56 * Math.min(1.2, stride);
      const kneeBendL = Math.max(0, -Math.cos(timeSec * gaitFreq)) * 0.65 * Math.min(1, stride);
      const kneeBendR = Math.max(0, Math.cos(timeSec * gaitFreq)) * 0.65 * Math.min(1, stride);

      // Reset base transforms smoothly
      torsoPivot.position.y = 0.86 + breath;
      torsoPivot.rotation.set(0, 0, 0);
      leftArm.rotation.set(0, 0, 0.05);
      rightArm.rotation.set(0, 0, -0.05);
      leftForearm.rotation.set(-0.18, 0, 0);
      rightForearm.rotation.set(-0.18, 0, 0);
      leftLeg.rotation.set(swing, 0, 0);
      rightLeg.rotation.set(-swing, 0, 0);
      leftCalf.rotation.x = kneeBendL;
      rightCalf.rotation.x = kneeBendR;
      headGroup.rotation.set(0, lookAtYawOffset, 0);

      // Non-human monster base animations
      if (!isHuman) {
        leftArm.rotation.x = -swing * 0.78;
        if (variant === 'pandar') {
          rightArm.rotation.x = -0.75 + Math.sin(timeSec * 2.2) * 0.06;
          rightForearm.rotation.x = -0.35;
          headGroup.rotation.z = Math.sin(timeSec * 1.4) * 0.08;
        } else if (variant === 'chioara') {
          leftArm.rotation.x = -0.62 + Math.sin(timeSec * 2.1) * 0.14;
          rightArm.rotation.x = -0.74 + Math.cos(timeSec * 2.4) * 0.16;
          leftForearm.rotation.x = -0.38;
          rightForearm.rotation.x = -0.42;
          headGroup.rotation.z = 0.28 + Math.sin(timeSec * 1.9) * 0.07;
          headGroup.rotation.x = -0.08 + Math.sin(timeSec * 2.7) * 0.04;
        } else if (variant === 'revenant') {
          torsoPivot.rotation.x = 0.22;
          leftArm.rotation.x = -0.95 + swing * 0.25;
          rightArm.rotation.x = -0.95 - swing * 0.25;
          leftForearm.rotation.x = -0.45;
          rightForearm.rotation.x = -0.45;
        } else if (variant === 'smiler') {
          headGroup.rotation.x = Math.sin(timeSec * 1.1) * 0.06;
          headGroup.rotation.z = 0.18 + Math.sin(timeSec * 3.3) * 0.04;
          rightArm.rotation.x = swing * 0.8;
        } else if (variant === 'iele') {
          root.position.y += Math.sin(timeSec * 2.3) * 0.004;
          leftArm.rotation.z = -0.35 - Math.sin(timeSec * 1.8) * 0.12;
          rightArm.rotation.z = 0.35 + Math.sin(timeSec * 1.8) * 0.12;
        }
        return;
      }

      // Human 21-state skeletal pose machine
      const effectiveState: NpcAnimState =
        speed > 3.6
          ? animState === 'flee_sprint'
            ? 'flee_sprint'
            : 'run'
          : speed > 0.35
          ? animState === 'police_patrol' || animState === 'police_aim'
            ? animState
            : 'walk'
          : animState;

      const holdsProp = variant === 'civilian' && civilianLook?.prop && civilianLook.prop !== 'none';

      switch (effectiveState) {
        case 'walk':
          leftArm.rotation.x = -swing * 0.72;
          rightArm.rotation.x = holdsProp ? -0.36 + swing * 0.15 : swing * 0.72;
          leftForearm.rotation.x = -0.25 - Math.max(0, swing) * 0.35;
          rightForearm.rotation.x = holdsProp ? -0.52 : -0.25 - Math.max(0, -swing) * 0.35;
          torsoPivot.rotation.z = Math.sin(timeSec * gaitFreq) * 0.025;
          break;

        case 'run':
          torsoPivot.rotation.x = 0.14;
          leftArm.rotation.x = -swing * 1.05;
          rightArm.rotation.x = swing * 1.05;
          leftForearm.rotation.x = -1.15;
          rightForearm.rotation.x = -1.15;
          break;

        case 'flee_sprint':
          torsoPivot.rotation.x = 0.22;
          leftArm.rotation.set(-swing * 1.25 - 0.2, 0, -0.18);
          rightArm.rotation.set(swing * 1.25 - 0.2, 0, 0.18);
          leftForearm.rotation.x = -1.3;
          rightForearm.rotation.x = -1.3;
          headGroup.rotation.y = Math.sin(timeSec * 5.2) * 0.42;
          break;

        case 'crouch_scared':
          torsoPivot.position.y = 0.56 + breath;
          torsoPivot.rotation.x = 0.38;
          leftLeg.rotation.x = -0.88;
          rightLeg.rotation.x = -0.88;
          leftCalf.rotation.x = 1.48;
          rightCalf.rotation.x = 1.48;
          leftArm.rotation.set(-1.15, 0, 0.22);
          rightArm.rotation.set(-1.15, 0, -0.22);
          leftForearm.rotation.x = -1.25;
          rightForearm.rotation.x = -1.25;
          headGroup.rotation.x = -0.25;
          headGroup.rotation.y = lookAtYawOffset + Math.sin(timeSec * 4.5) * 0.16;
          break;

        case 'sit_bench':
          torsoPivot.position.y = 0.58 + breath;
          leftLeg.rotation.x = -1.45;
          rightLeg.rotation.x = -1.42;
          leftCalf.rotation.x = 1.45;
          rightCalf.rotation.x = 1.42;
          leftArm.rotation.x = -0.45;
          rightArm.rotation.x = -0.48;
          leftForearm.rotation.x = -0.55;
          rightForearm.rotation.x = -0.58;
          headGroup.rotation.y = lookAtYawOffset + Math.sin(timeSec * 0.65) * 0.18;
          break;

        case 'smoke_idle':
          torsoPivot.rotation.z = Math.sin(timeSec * 0.8) * 0.02;
          leftArm.rotation.set(-0.22, 0, 0.08);
          leftForearm.rotation.x = -0.65;
          rightArm.rotation.set(-0.48, 0.12, -0.14);
          rightForearm.rotation.x = -1.15 + Math.sin(timeSec * 1.4) * 0.06;
          if (cigTipMat) cigTipMat.color.setHex(0xc9421c);
          break;

        case 'smoke_drag': {
          const drag = 0.5 + 0.5 * Math.sin(timeSec * 2.4);
          rightArm.rotation.set(-0.78 - drag * 0.45, 0.24, -0.24);
          rightForearm.rotation.x = -1.45 - drag * 0.35;
          headGroup.rotation.x = -0.06 * drag;
          if (cigTipMat) cigTipMat.color.setHex(drag > 0.55 ? 0xff9b3d : 0xd6481c);
          break;
        }

        case 'talk_gesture':
          torsoPivot.rotation.z = Math.sin(timeSec * 1.4) * 0.028;
          leftArm.rotation.set(-0.45 + Math.sin(timeSec * 3.1) * 0.18, 0, -0.12);
          leftForearm.rotation.x = -0.95 + Math.cos(timeSec * 3.8) * 0.22;
          rightArm.rotation.set(-0.52 + Math.cos(timeSec * 2.8) * 0.22, 0, 0.14);
          rightForearm.rotation.x = -1.05 + Math.sin(timeSec * 4.1) * 0.24;
          headGroup.rotation.x = Math.sin(timeSec * 3.4) * 0.07;
          headGroup.rotation.y = lookAtYawOffset;
          break;

        case 'wave':
          rightArm.rotation.set(-2.35, 0, -0.35 + Math.sin(timeSec * 8.5) * 0.28);
          rightForearm.rotation.set(-0.45, 0, Math.sin(timeSec * 8.5) * 0.22);
          headGroup.rotation.y = lookAtYawOffset;
          break;

        case 'point':
          rightArm.rotation.set(-1.42, 0.08, -0.05);
          rightForearm.rotation.x = -0.08;
          torsoPivot.rotation.y = -0.16;
          headGroup.rotation.y = lookAtYawOffset;
          break;

        case 'phone_check':
          rightArm.rotation.set(-0.75, 0.22, -0.2);
          rightForearm.rotation.x = -1.32;
          headGroup.rotation.x = 0.28;
          headGroup.rotation.y = lookAtYawOffset * 0.4;
          break;

        case 'police_patrol':
          leftArm.rotation.x = -swing * 0.7;
          rightArm.rotation.x = -0.58 + Math.sin(timeSec * 1.8) * 0.04;
          rightForearm.rotation.x = -0.52;
          headGroup.rotation.y = stride < 0.1 ? lookAtYawOffset + Math.sin(timeSec * 0.85) * 0.24 : lookAtYawOffset * 0.5;
          break;

        case 'police_aim':
          torsoPivot.rotation.y = 0.24;
          rightArm.rotation.set(-1.45, 0.18, -0.06);
          rightForearm.rotation.x = -0.1;
          leftArm.rotation.set(-1.25, -0.42, 0.16);
          leftForearm.rotation.x = -0.55;
          headGroup.rotation.y = lookAtYawOffset * 0.5;
          break;

        case 'police_megaphone':
          rightArm.rotation.set(-1.12, 0.24, -0.18);
          rightForearm.rotation.x = -1.35;
          leftArm.rotation.set(-0.35, 0, -0.15);
          headGroup.rotation.x = -0.08;
          headGroup.rotation.y = lookAtYawOffset;
          break;

        case 'gendarme_shield':
          leftArm.rotation.set(-0.92, -0.24, 0.18);
          leftForearm.rotation.x = -1.1;
          rightArm.rotation.set(-0.62, 0, -0.18);
          rightForearm.rotation.x = -0.78;
          torsoPivot.rotation.x = 0.08;
          break;

        case 'shopkeeper_tend':
          leftArm.rotation.set(-0.55 + Math.sin(timeSec * 1.8) * 0.12, 0, -0.12);
          leftForearm.rotation.x = -0.92;
          rightArm.rotation.set(-0.58 + Math.cos(timeSec * 2.1) * 0.14, 0, 0.12);
          rightForearm.rotation.x = -0.95;
          headGroup.rotation.y = lookAtYawOffset + Math.sin(timeSec * 0.9) * 0.14;
          break;

        case 'hobo_warm_hands':
          torsoPivot.rotation.x = 0.16;
          leftArm.rotation.set(-0.78, -0.24, 0.14);
          rightArm.rotation.set(-0.78, 0.24, -0.14);
          leftForearm.rotation.x = -0.82 + Math.sin(timeSec * 5.0) * 0.08;
          rightForearm.rotation.x = -0.82 - Math.sin(timeSec * 5.0) * 0.08;
          headGroup.rotation.x = 0.14;
          break;

        case 'flinch':
          torsoPivot.rotation.x = -0.16;
          leftArm.rotation.set(-1.45, 0, -0.32);
          rightArm.rotation.set(-1.35, 0, 0.32);
          leftForearm.rotation.x = -1.4;
          rightForearm.rotation.x = -1.4;
          headGroup.rotation.set(-0.18, lookAtYawOffset * 0.5, 0.14);
          break;

        case 'idle_shift': {
          const shift = Math.sin(timeSec * 0.85);
          torsoPivot.rotation.z = shift * 0.04;
          torsoPivot.position.x = shift * 0.022;
          rightArm.rotation.x = holdsProp ? -0.42 : -0.12 + shift * 0.06;
          rightForearm.rotation.x = holdsProp ? -0.58 : -0.35;
          leftArm.rotation.x = -0.08 - shift * 0.05;
          leftForearm.rotation.x = -0.3;
          headGroup.rotation.y = lookAtYawOffset + Math.sin(timeSec * 0.65) * 0.22;
          break;
        }

        case 'idle_breathe':
        default:
          rightArm.rotation.x = holdsProp ? -0.44 + Math.sin(timeSec * 1.5) * 0.04 : Math.sin(timeSec * 1.3) * 0.06;
          rightForearm.rotation.x = holdsProp ? -0.56 : -0.22;
          leftArm.rotation.x = -Math.sin(timeSec * 1.3) * 0.05;
          leftForearm.rotation.x = -0.2;
          headGroup.rotation.y = lookAtYawOffset + (Math.abs(lookAtYawOffset) < 0.05 ? Math.sin(timeSec * 0.72) * 0.2 : 0);
          headGroup.rotation.x = Math.sin(timeSec * 1.1) * 0.04;
          torsoPivot.rotation.z = Math.sin(timeSec * 0.85) * 0.016;
          break;
      }
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

function addHumanFaceFeatures(
  headDetailGroup: THREE.Group,
  headMat: THREE.Material,
  hairHex: number,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
  aviatorShades: boolean,
  glasses: boolean,
  beard: boolean,
  mustache: boolean
): FaceControls {
  const browMat = trackMat(new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.94 }));
  const shadowSocketMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x86634f, roughness: 0.96 }));

  const earGeo = trackGeo(new THREE.SphereGeometry(0.018, 6, 6));
  earGeo.scale(0.55, 1.15, 0.8);
  const earL = new THREE.Mesh(earGeo, headMat);
  earL.position.set(-0.112, 0.0, -0.006);
  const earR = new THREE.Mesh(earGeo, headMat);
  earR.position.set(0.112, 0.0, -0.006);

  const nose = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.013, 0.038, 4)), headMat);
  nose.rotation.x = Math.PI * 0.14;
  nose.position.set(0, -0.006, 0.12);

  const jaw = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.068, 8, 6)), headMat);
  jaw.scale.set(1.04, 0.72, 0.92);
  jaw.position.set(0, -0.064, 0.034);

  const lidMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.85 }));
  const scleraMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xcbc5bb, roughness: 0.9 }));
  const irisMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x1a1d24 }));
  const socketGeo = trackGeo(new THREE.BoxGeometry(0.032, 0.016, 0.005));
  const eyeStripGeo = trackGeo(new THREE.BoxGeometry(0.025, 0.01, 0.004));
  const irisGeo = trackGeo(new THREE.BoxGeometry(0.011, 0.009, 0.005));
  const lidGeo = trackGeo(new THREE.BoxGeometry(0.029, 0.004, 0.006));
  const browGeo = trackGeo(new THREE.BoxGeometry(0.035, 0.0065, 0.007));

  const lids: THREE.Mesh[] = [];
  const brows: THREE.Mesh[] = [];
  for (const sx of [-0.037, 0.037]) {
    const yawTurn = sx < 0 ? -0.18 : 0.18;
    const sock = new THREE.Mesh(socketGeo, shadowSocketMat);
    sock.position.set(sx, 0.02, 0.111);
    sock.rotation.y = yawTurn;
    const ew = new THREE.Mesh(eyeStripGeo, scleraMat);
    ew.position.set(sx, 0.02, 0.114);
    ew.rotation.y = yawTurn;
    const ir = new THREE.Mesh(irisGeo, irisMat);
    ir.position.set(sx, 0.02, 0.116);
    ir.rotation.y = yawTurn;
    const lid = new THREE.Mesh(lidGeo, lidMat);
    lid.position.set(sx, 0.025, 0.116);
    lid.rotation.y = yawTurn;
    const br = new THREE.Mesh(browGeo, browMat);
    br.position.set(sx, 0.04, 0.117);
    br.rotation.y = yawTurn;
    lids.push(lid);
    brows.push(br);
    headDetailGroup.add(sock, ew, ir, lid, br);
  }

  const mouth = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.038, 0.0055, 0.006)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x7a4840, roughness: 0.92 }))
  );
  mouth.position.set(0, -0.048, 0.115);
  headDetailGroup.add(earL, earR, nose, jaw, mouth);

  if (mustache) {
    const stache = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.054, 0.012, 0.014)), browMat);
    stache.position.set(0, -0.036, 0.117);
    headDetailGroup.add(stache);
  }
  if (beard) {
    const beardMesh = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.074, 8, 6)), browMat);
    beardMesh.scale.set(1.06, 0.85, 0.92);
    beardMesh.position.set(0, -0.068, 0.045);
    headDetailGroup.add(beardMesh);
  }

  if (aviatorShades) {
    const shadeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0b0f18, roughness: 0.12, metalness: 0.9 }));
    const frameMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf5c842, roughness: 0.25, metalness: 0.85 }));
    const lensGeo = trackGeo(new THREE.BoxGeometry(0.048, 0.03, 0.012));
    const lL = new THREE.Mesh(lensGeo, shadeMat);
    lL.position.set(-0.04, 0.022, 0.128);
    const lR = new THREE.Mesh(lensGeo, shadeMat);
    lR.position.set(0.04, 0.022, 0.128);
    const bridge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.026, 0.007, 0.011)), frameMat);
    bridge.position.set(0, 0.03, 0.13);
    headDetailGroup.add(lL, lR, bridge);
  } else if (glasses) {
    const rimMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1d222c, roughness: 0.4, metalness: 0.6 }));
    const rL = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.021, 0.0036, 6, 12)), rimMat);
    rL.position.set(-0.04, 0.023, 0.125);
    const rR = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.021, 0.0036, 6, 12)), rimMat);
    rR.position.set(0.04, 0.023, 0.125);
    const br = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.024, 0.0045, 0.006)), rimMat);
    br.position.set(0, 0.025, 0.125);
    headDetailGroup.add(rL, rR, br);
  }

  return { lids, brows, mouth, jaw };
}

/**
 * Redesigned predatory Carpathian shadow-wolf rig for Pricolicii packs:
 * sculpted muscular chest, tapered haunches, dorsal spine ridges, pointed ears,
 * elongated snarling snout with pale fangs, glowing amber eyes, and sweeping tail.
 */
export function createHoundRig(): { root: THREE.Group; animate: (t: number, speed: number) => void; dispose: () => void } {
  const root = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const furMat = track(new THREE.MeshStandardMaterial({ color: PALETTE.pricoliciFur, roughness: 0.92 }));
  const maneMat = track(new THREE.MeshStandardMaterial({ color: 0x151419, roughness: 0.96 }));
  const spineMat = track(new THREE.MeshStandardMaterial({ color: 0x9e9a8c, roughness: 0.72 }));
  const eyeMat = track(new THREE.MeshBasicMaterial({ color: 0xffa826 }));
  const fangMat = track(new THREE.MeshBasicMaterial({ color: 0xe6e4da }));

  // Arched muscular ribcage + lean hindquarters
  const chest = new THREE.Mesh(track(new THREE.SphereGeometry(0.28, 10, 8)), furMat);
  chest.scale.set(0.86, 0.94, 1.48);
  chest.position.set(0, 0.68, 0.24);
  chest.castShadow = true;

  const waist = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.22, 0.66, 8)), furMat);
  waist.rotation.x = Math.PI * 0.46;
  waist.position.set(0, 0.62, -0.24);
  waist.castShadow = true;

  const ruff = new THREE.Mesh(track(new THREE.ConeGeometry(0.28, 0.36, 7)), maneMat);
  ruff.rotation.x = -Math.PI * 0.42;
  ruff.position.set(0, 0.76, 0.44);

  // Jagged pale bone-ridge spine spikes along back
  const spikeGeo = track(new THREE.ConeGeometry(0.028, 0.14, 4));
  for (let s = 0; s < 5; s++) {
    const sp = new THREE.Mesh(spikeGeo, spineMat);
    sp.position.set(0, 0.9 - s * 0.03, 0.34 - s * 0.18);
    sp.rotation.x = -0.32;
    root.add(sp);
  }

  // Sculpted wolf head, pointed ears, snout & fangs
  const head = new THREE.Group();
  head.position.set(0, 0.84, 0.66);
  const skull = new THREE.Mesh(track(new THREE.SphereGeometry(0.16, 9, 8)), furMat);
  skull.scale.set(0.92, 0.88, 1.15);
  const snout = new THREE.Mesh(track(new THREE.ConeGeometry(0.1, 0.32, 6)), furMat);
  snout.rotation.x = Math.PI * 0.52;
  snout.position.set(0, -0.025, 0.22);
  const jaw = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.04, 0.22)), maneMat);
  jaw.position.set(0, -0.095, 0.16);
  jaw.rotation.x = 0.22;

  const earGeo = track(new THREE.ConeGeometry(0.046, 0.16, 4));
  const earL = new THREE.Mesh(earGeo, maneMat);
  earL.position.set(-0.095, 0.15, -0.02);
  earL.rotation.z = 0.22;
  const earR = new THREE.Mesh(earGeo, maneMat);
  earR.position.set(0.095, 0.15, -0.02);
  earR.rotation.z = -0.22;

  const eyeGeo = track(new THREE.SphereGeometry(0.022, 6, 6));
  const eL = new THREE.Mesh(eyeGeo, eyeMat);
  eL.position.set(-0.072, 0.04, 0.13);
  const eR = new THREE.Mesh(eyeGeo, eyeMat);
  eR.position.set(0.072, 0.04, 0.13);

  const fangGeo = track(new THREE.ConeGeometry(0.012, 0.045, 4));
  fangGeo.rotateX(Math.PI);
  const fL = new THREE.Mesh(fangGeo, fangMat);
  fL.position.set(-0.036, -0.055, 0.26);
  const fR = new THREE.Mesh(fangGeo, fangMat);
  fR.position.set(0.036, -0.055, 0.26);
  head.add(skull, snout, jaw, earL, earR, eL, eR, fL, fR);

  // Articulated tapered wolf limbs
  const legGeo = track(new THREE.CylinderGeometry(0.068, 0.038, 0.56, 7));
  legGeo.translate(0, -0.28, 0);
  const fl = new THREE.Mesh(legGeo, furMat);
  fl.position.set(-0.16, 0.56, 0.4);
  const fr = new THREE.Mesh(legGeo, furMat);
  fr.position.set(0.16, 0.56, 0.4);
  const bl = new THREE.Mesh(legGeo, furMat);
  bl.position.set(-0.15, 0.54, -0.44);
  const br = new THREE.Mesh(legGeo, furMat);
  br.position.set(0.15, 0.54, -0.44);

  // Sweeping bush-wolf tail
  const tail = new THREE.Mesh(track(new THREE.ConeGeometry(0.075, 0.58, 6)), maneMat);
  tail.rotation.x = -Math.PI * 0.62;
  tail.position.set(0, 0.56, -0.74);

  root.add(chest, waist, ruff, head, fl, fr, bl, br, tail);

  return {
    root,
    animate: (t: number, speed: number) => {
      const s = Math.min(1.2, speed / 4.8);
      const g = Math.sin(t * 11.5) * 0.72 * s;
      fl.rotation.x = g;
      fr.rotation.x = g * 0.88;
      bl.rotation.x = -g;
      br.rotation.x = -g * 0.88;
      head.rotation.x = -0.08 + Math.sin(t * 5.2) * 0.06 * s;
      tail.rotation.z = Math.sin(t * 7.5) * 0.28;
    },
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}
