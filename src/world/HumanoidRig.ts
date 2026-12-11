import * as THREE from 'three';
import { CONSTANTS } from '../config/Constants';
import { PALETTE } from '../config/Palette';

export interface AnimatedHumanoid {
  root: THREE.Group;
  head: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  lanternLight?: THREE.PointLight;
  flashlightBeam?: THREE.Mesh;
  animate: (timeSec: number, speed: number, stunned?: boolean) => void;
  setKnockedDown?: (down: boolean) => void;
  dispose: () => void;
}

export interface CivilianLookOptions {
  jacketColor: number;
  shirtColor?: number;
  pantsColor: number;
  hatColor?: number;
  scarfColor?: number;
  hasCap?: boolean;
  hairStyle?: 'cap' | 'beanie' | 'short' | 'ushanka' | 'ponytail' | 'commissioner' | 'detective' | 'balaclava';
  bodyBuild?: 'normal' | 'heavy' | 'slim' | 'muscular';
  aviatorShades?: boolean;
  glasses?: boolean;
  nvgVisor?: boolean;
  goldEpaulets?: boolean;
  policeUniform?: boolean;
  sasVest?: boolean;
  cfrVest?: boolean;
  hasBackpack?: boolean;
  longCoat?: boolean;
  prop?: 'lantern' | 'radio' | 'clipboard' | 'snack' | 'badge' | 'none';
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

// Cached procedural uniform textures (built once and shared across all rigs -> 0 extra memory/draw overhead)
let cachedPoliceTex: THREE.CanvasTexture | null = null;
let cachedMascatiTex: THREE.CanvasTexture | null = null;
let cachedCommissionerTex: THREE.CanvasTexture | null = null;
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
      const v = 112 + (((x * 13 + y * 29) & 31) - 16);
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

function getRomanianPoliceTexture(mode: 'patrol' | 'mascati' | 'commissioner'): THREE.CanvasTexture {
  if (mode === 'patrol' && cachedPoliceTex) return cachedPoliceTex;
  if (mode === 'mascati' && cachedMascatiTex) return cachedMascatiTex;
  if (mode === 'commissioner' && cachedCommissionerTex) return cachedCommissionerTex;

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  if (mode === 'mascati') {
    // Matte charcoal SAS / SIAS tactical armor vest
    ctx.fillStyle = '#141820';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#1d232e';
    ctx.fillRect(16, 20, 224, 210);
    // Tactical MOLLE webbing rows
    ctx.fillStyle = '#0e1117';
    for (let y = 115; y < 220; y += 22) {
      ctx.fillRect(24, y, 208, 10);
    }
    // Crisp white Police - SAS patch across chest & back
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
  } else if (mode === 'commissioner') {
    // Ceremonial / Commander Police Romana dark navy dress tunic for Comisar-Sef Mihai Postolache
    ctx.fillStyle = '#111e36';
    ctx.fillRect(0, 0, 256, 256);
    // Crisp white dress shirt V-neck + dark navy tie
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
    // Jacket lapels & gold brass buttons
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
    // Romanian tricolor ribbon + golden Police emblem on chest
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
    // Chest pockets
    ctx.strokeStyle = '#243a63';
    ctx.lineWidth = 3;
    ctx.strokeRect(36, 118, 62, 54);
    ctx.strokeRect(154, 158, 62, 46);
  } else {
    // Authentic Police Romana patrol jacket (navy blue + hi-vis reflective neon-yellow band + Police)
    ctx.fillStyle = '#162542';
    ctx.fillRect(0, 0, 256, 256);
    // Blue-grey tactical shoulder yoke
    ctx.fillStyle = '#1d3258';
    ctx.fillRect(0, 0, 256, 46);
    // High-visibility fluorescent yellow reflective band across chest
    ctx.fillStyle = '#d4e83a';
    ctx.fillRect(0, 74, 256, 52);
    // Silver retro-reflective piping strips above & below
    ctx.fillStyle = '#d6e2ee';
    ctx.fillRect(0, 68, 256, 6);
    ctx.fillRect(0, 126, 256, 6);
    // Crisp dark-navy Police lettering on the yellow band
    ctx.fillStyle = '#0d182e';
    ctx.font = '900 34px Bahnschrift, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('POLITIA', 128, 112);
    // Romanian tricolor shoulder/chest tab
    ctx.fillStyle = '#1c3f94';
    ctx.fillRect(28, 148, 14, 10);
    ctx.fillStyle = '#fcd116';
    ctx.fillRect(42, 148, 14, 10);
    ctx.fillStyle = '#ce1126';
    ctx.fillRect(56, 148, 14, 10);
    // Zipper + tactical chest pockets
    ctx.fillStyle = '#0d1526';
    ctx.fillRect(126, 134, 4, 122);
    ctx.strokeStyle = '#253c66';
    ctx.lineWidth = 3;
    ctx.strokeRect(26, 168, 72, 58);
    ctx.strokeRect(158, 168, 72, 58);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  if (mode === 'patrol') cachedPoliceTex = tex;
  else if (mode === 'mascati') cachedMascatiTex = tex;
  else cachedCommissionerTex = tex;
  return tex;
}

/**
 * Overhauled Anatomical Low-Poly Survival-Horror Character Rig Builder:
 * - Sculpted tapered jackets, lapels, collars, scarves, pelvis, articulated limbs & boots (NO stick-cylinders)
 * - Authentic Police Romana patrol & commander uniforms with hi-vis reflective Police bands
 * - Distinct silhouettes for all 9 Branesti NPCs + Anca + terrifying ghosts (Oliver Varga Leonard & Chioara)
 */
export function createHumanoidRig(
  variant: HumanoidVariant,
  civilianLook?: CivilianLookOptions
): AnimatedHumanoid {
  const root = new THREE.Group();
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
  const isCommissioner = variant === 'civilian' && Boolean(civilianLook?.goldEpaulets);
  const clothBump = getClothBumpTexture();

  let scale = 1.0;
  let bodyColor: number = PALETTE.policeNavy;
  let headColor: number = 0xcfa98e; // Natural matte warm skin (never clips white under flashlight)
  let accentColor: number = 0x1e2530;
  let isTranslucent = false;

  switch (variant) {
    case 'pandar':
      scale = CONSTANTS.PANDAR.HEIGHT / 1.8; // 2.45+ m towering nightmare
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
      headColor = 0xcfa88e;
      accentColor = 0x111a2e;
      break;
    case 'mascati':
      scale = 1.06;
      bodyColor = 0x141820;
      headColor = 0x10131a;
      accentColor = 0x1f2633;
      break;
    case 'civilian':
      scale = isSlim ? 0.95 : isHeavy ? 1.02 : isMuscular ? 1.06 : 1.0;
      bodyColor = civilianLook?.jacketColor ?? 0x3c4d3e;
      headColor = 0xd2ac90;
      accentColor = civilianLook?.pantsColor ?? 0x232934;
      break;
  }

  const uniformTex =
    variant === 'police' || civilianLook?.policeUniform
      ? getRomanianPoliceTexture('patrol')
      : variant === 'mascati' || civilianLook?.sasVest
      ? getRomanianPoliceTexture('mascati')
      : isCommissioner
      ? getRomanianPoliceTexture('commissioner')
      : null;

  const bodyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: uniformTex ? 0xffffff : bodyColor,
      map: uniformTex ?? undefined,
      bumpMap: !isTranslucent ? clothBump : undefined,
      bumpScale: 0.025,
      roughness: isTranslucent ? 0.42 : 0.91,
      metalness: 0.02,
      transparent: isTranslucent,
      opacity: variant === 'chioara' ? 0.88 : isTranslucent ? 0.45 : 1.0,
      emissive: variant === 'iele' ? PALETTE.ieleIce : variant === 'chioara' ? 0x151e34 : 0x000000,
      emissiveIntensity: variant === 'iele' ? 0.55 : variant === 'chioara' ? 0.35 : 0,
    })
  );

  const sleeveMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: variant === 'police' ? 0x162542 : variant === 'mascati' ? 0x141820 : isCommissioner ? 0x111e36 : bodyColor,
      bumpMap: !isTranslucent ? clothBump : undefined,
      bumpScale: 0.02,
      roughness: 0.92,
      transparent: isTranslucent,
      opacity: variant === 'chioara' ? 0.82 : isTranslucent ? 0.48 : 1.0,
    })
  );

  const headMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: headColor,
      roughness: 0.95, // Strict matte skin -> zero metallic glare under flashlight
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
      roughness: 0.93,
      metalness: 0.0,
      transparent: isTranslucent,
      opacity: variant === 'chioara' ? 0.78 : isTranslucent ? 0.42 : 1.0,
    })
  );

  // 1. SCULPTED ANATOMICAL TORSO, CHEST, PELVIS & COAT DETAILS
  const torsoW = isHeavy ? 0.56 : isMuscular ? 0.5 : isSlim ? 0.35 : variant === 'pandar' ? 0.5 : 0.42;
  const torsoH = variant === 'pandar' ? 0.92 : isMuscular ? 0.64 : 0.6;
  const torsoD = isHeavy ? 0.36 : isMuscular ? 0.27 : isSlim ? 0.2 : 0.23;

  // Tapered athletic/jacket torso (sculpted cylinder oval for humans instead of a harsh brick)
  let torso: THREE.Mesh;
  if (isHuman) {
    const torsoGeo = trackGeo(new THREE.CylinderGeometry(torsoW * 0.56, torsoW * 0.45, torsoH, 10));
    torsoGeo.scale(1.0, 1.0, torsoD / torsoW);
    torso = new THREE.Mesh(torsoGeo, bodyMat);
  } else {
    torso = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(torsoW, torsoH, torsoD)), bodyMat);
  }
  torso.position.y = variant === 'pandar' ? 1.18 : 1.16;
  torso.castShadow = !isTranslucent;
  root.add(torso);

  if (isHuman) {
    // Natural sloped shoulder yoke (blended into torso - zero goofy protruding ball pads!)
    const yokeGeo = trackGeo(new THREE.CylinderGeometry(torsoW * 0.34, torsoW * 0.54, 0.14, 10));
    yokeGeo.scale(1.04, 1.0, (torsoD / torsoW) * 0.96);
    const yoke = new THREE.Mesh(yokeGeo, sleeveMat);
    yoke.position.set(0, 1.46, 0);
    root.add(yoke);

    if (isMuscular) {
      const chestPlate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(torsoW * 0.84, 0.24, torsoD + 0.04)), bodyMat);
      chestPlate.position.set(0, 1.32, 0.015);
      root.add(chestPlate);
    }

    // Sculpted jacket hem + pelvis so trousers connect organically
    const pelvisGeo = trackGeo(new THREE.CylinderGeometry(torsoW * 0.46, torsoW * 0.43, 0.24, 10));
    pelvisGeo.scale(1.0, 1.0, torsoD / torsoW);
    const pelvis = new THREE.Mesh(pelvisGeo, pantsMat);
    pelvis.position.y = 0.78;
    root.add(pelvis);

    // Belt + buckle
    const beltMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x161412, roughness: 0.75 }));
    const buckleMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: isCommissioner ? 0xf5c842 : 0xadb5bf,
        roughness: 0.32,
        metalness: 0.75,
      })
    );
    const beltGeo = trackGeo(new THREE.CylinderGeometry(torsoW * 0.47, torsoW * 0.47, 0.06, 10));
    beltGeo.scale(1.02, 1.0, (torsoD / torsoW) * 1.04);
    const belt = new THREE.Mesh(beltGeo, beltMat);
    belt.position.y = 0.87;
    const buckle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.062, 0.05, 0.025)), buckleMat);
    buckle.position.set(0, 0.87, torsoD * 0.49);
    root.add(belt, buckle);

    // Sculpted neck + upturned jacket collar or scarf
    const neck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(isHeavy ? 0.072 : 0.056, isHeavy ? 0.085 : 0.066, 0.14, 10)), headMat);
    neck.position.y = 1.53;
    const collarColor = civilianLook?.scarfColor ?? (variant === 'police' || isCommissioner ? 0x101c33 : 0x222730);
    const collarMat = trackMat(new THREE.MeshStandardMaterial({ color: collarColor, roughness: 0.92 }));
    const collar = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(isHeavy ? 0.11 : 0.092, isHeavy ? 0.14 : 0.12, 0.085, 10)),
      collarMat
    );
    collar.position.y = 1.49;
    root.add(neck, collar);

    // Extra scarf drape or hoodie fold
    if (civilianLook?.scarfColor) {
      const scarfTail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.075, 0.26, 0.03)), collarMat);
      scarfTail.position.set(0.07, 1.35, torsoD * 0.5 + 0.01);
      root.add(scarfTail);
    }

    // Hefty friendly belly for Mircea Cimpoeas
    if (isHeavy) {
      const sweaterMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: civilianLook?.shirtColor ?? 0xb86f32,
          bumpMap: clothBump,
          bumpScale: 0.03,
          roughness: 0.94,
        })
      );
      const belly = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.28, 12, 10)), sweaterMat);
      belly.scale.set(1.04, 0.9, 0.82);
      belly.position.set(0, 1.07, 0.11);
      root.add(belly);
    } else if (variant === 'civilian' && !isCommissioner) {
      // Subtle recessed inner shirt + tailored open-jacket zipper trim
      const shirtMat = trackMat(
        new THREE.MeshStandardMaterial({ color: civilianLook?.shirtColor ?? 0x262c36, roughness: 0.92 })
      );
      const shirtPanel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.52, 0.024)), shirtMat);
      shirtPanel.position.set(0, 1.18, torsoD * 0.49);
      const lapelGeo = trackGeo(new THREE.BoxGeometry(0.045, 0.52, 0.026));
      const lapL = new THREE.Mesh(lapelGeo, sleeveMat);
      lapL.position.set(-0.078, 1.18, torsoD * 0.495);
      const lapR = new THREE.Mesh(lapelGeo, sleeveMat);
      lapR.position.set(0.078, 1.18, torsoD * 0.495);
      root.add(shirtPanel, lapL, lapR);

      // CFR High-Vis Vest for Manceriu Alex
      if (civilianLook?.cfrVest) {
        const vestMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc95a1e, roughness: 0.85 }));
        const stripMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xdce4ee, roughness: 0.4 }));
        const vestGeo = trackGeo(new THREE.CylinderGeometry(torsoW * 0.58, torsoW * 0.48, 0.48, 10));
        vestGeo.scale(1.0, 1.0, (torsoD / torsoW) * 1.04);
        const vest = new THREE.Mesh(vestGeo, vestMat);
        vest.position.y = 1.16;
        const stGeo = trackGeo(new THREE.CylinderGeometry(torsoW * 0.56, torsoW * 0.54, 0.045, 10));
        stGeo.scale(1.0, 1.0, (torsoD / torsoW) * 1.06);
        const st1 = new THREE.Mesh(stGeo, stripMat);
        st1.position.y = 1.02;
        const st2 = new THREE.Mesh(stGeo, stripMat);
        st2.position.y = 1.18;
        root.add(vest, st1, st2);
      }

      if (civilianLook?.longCoat) {
        const skirtGeo = trackGeo(new THREE.CylinderGeometry(torsoW * 0.48, torsoW * 0.62, 0.42, 10));
        skirtGeo.scale(1.0, 1.0, (torsoD / torsoW) * 1.05);
        const skirt = new THREE.Mesh(skirtGeo, sleeveMat);
        skirt.position.y = 0.7;
        root.add(skirt);
      }
    }

    // Gold epaulets & holster for Comisar-Sef Mihai Postolache
    if (isCommissioner) {
      const goldMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf5c842, roughness: 0.3, metalness: 0.8 }));
      const epGeo = trackGeo(new THREE.BoxGeometry(0.13, 0.03, 0.08));
      const epL = new THREE.Mesh(epGeo, goldMat);
      epL.position.set(-0.19, 1.475, 0);
      const epR = new THREE.Mesh(epGeo, goldMat);
      epR.position.set(0.19, 1.475, 0);
      const holster = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.16, 0.1)), beltMat);
      holster.position.set(torsoW * 0.52, 0.78, 0.02);
      root.add(epL, epR, holster);
    }

    // Shoulder radio with green LED for Police Romana patrol officers
    if (variant === 'police') {
      const rad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, 0.12, 0.04)), beltMat);
      rad.position.set(-torsoW * 0.38, 1.38, torsoD * 0.5 + 0.025);
      const led = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.012, 6, 6)), trackMat(new THREE.MeshBasicMaterial({ color: 0x48ff8d })));
      led.position.set(-torsoW * 0.38, 1.43, torsoD * 0.5 + 0.045);
      const holster = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.075, 0.16, 0.095)), beltMat);
      holster.position.set(torsoW * 0.52, 0.78, 0.02);
      root.add(rad, led, holster);
    }

    // Survivor backpack with rolled sleeping mat
    if (variant === 'civilian' && civilianLook?.hasBackpack) {
      const packMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2a323b, roughness: 0.9 }));
      const matMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4e5942, roughness: 0.9 }));
      const pack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.44, 0.17)), packMat);
      pack.position.set(0, 1.15, -(torsoD * 0.5 + 0.09));
      const roll = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.34, 8)), matMat);
      roll.rotation.z = Math.PI / 2;
      roll.position.set(0, 1.41, -(torsoD * 0.5 + 0.09));
      root.add(pack, roll);
    }
  } else if (variant === 'pandar') {
    // Towering ragged shadow overcoat & tattered hanging strips for Oliver Varga Leonard
    const coatSkirt = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.46, 1.05, 8)), bodyMat);
    coatSkirt.position.y = 0.62;
    const cape = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.44, 0.52, 8)), bodyMat);
    cape.position.set(0, 1.42, -0.04);
    root.add(coatSkirt, cape);
  } else if (variant === 'chioara' || variant === 'iele') {
    // Flowing tattered ghostly gown / shroud
    const gown = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.42, 1.18, 9)), bodyMat);
    gown.position.y = 0.64;
    const shawl = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.36, 0.42, 8)), pantsMat);
    shawl.position.y = 1.32;
    root.add(gown, shawl);
  } else if (variant === 'revenant') {
    // Hunched graveyard decay ribs & torn coat
    const ribMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x7b7e6d, roughness: 0.9 }));
    for (let r = 0; r < 3; r++) {
      const rib = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.035, 0.04)), ribMat);
      rib.position.set(0, 1.06 + r * 0.11, 0.14);
      root.add(rib);
    }
  }

  //
  // 2. EXPRESSIVE SCULPTED HEAD, HAIR, HATS & HORROR FACES
  //
  const headGroup = new THREE.Group();
  headGroup.position.set(0, variant === 'pandar' ? 1.72 : 1.65, 0);

  const headMesh = isHuman || variant === 'chioara'
    ? new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.142, 12, 10)), headMat)
    : new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.3, 0.26)), headMat);
  if (isHuman) headMesh.scale.set(isHeavy ? 1.08 : 0.92, 1.08, 0.98);
  else if (variant === 'chioara') headMesh.scale.set(0.86, 1.15, 0.95);
  headMesh.castShadow = !isTranslucent;
  headGroup.add(headMesh);

  if (variant === 'chioara') {
    // CHIOARA (The Glass-Eyed Ghost): tangled dark hair veil + LEFT empty black void + RIGHT huge gleaming GLASS EYE
    const veilHairMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0b0c12, roughness: 0.95 }));
    const hairTop = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.155, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58)), veilHairMat);
    hairTop.position.set(0, 0.02, -0.015);
    const strandL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.44, 0.14)), veilHairMat);
    strandL.position.set(-0.13, -0.14, -0.02);
    const strandR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.44, 0.14)), veilHairMat);
    strandR.position.set(0.13, -0.14, -0.02);
    const strandB = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.48, 0.08)), veilHairMat);
    strandB.position.set(0, -0.16, -0.12);

    // Left eye: deep hollow pitch-black socket
    const voidMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x030305 }));
    const hollowEye = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.032, 8, 6)), voidMat);
    hollowEye.position.set(-0.048, 0.026, 0.125);

    // Right eye: HUGE glistening pale-blue porcelain GLASS EYE (`ochi de sticla`)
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
    const glassPupil = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.011, 6, 6)),
      voidMat
    );
    glassPupil.position.set(0.048, 0.028, 0.178);
    const openMouth = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.034, 8, 6)), voidMat);
    openMouth.scale.set(0.7, 1.35, 0.4);
    openMouth.position.set(0, -0.068, 0.13);

    headGroup.add(hairTop, strandL, strandR, strandB, hollowEye, glassEyeOrb, glassIris, glassPupil, openMouth);
  } else if (variant === 'smiler') {
    const voidMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x040508 }));
    const eyeGeo = trackGeo(new THREE.SphereGeometry(0.032, 6, 6));
    const eyeL = new THREE.Mesh(eyeGeo, voidMat);
    eyeL.position.set(-0.062, 0.042, 0.128);
    const eyeR = new THREE.Mesh(eyeGeo, voidMat);
    eyeR.position.set(0.062, 0.042, 0.128);
    const smile = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.19, 0.036, 0.02)), voidMat);
    smile.position.set(0, -0.065, 0.132);
    headGroup.add(eyeL, eyeR, smile);
  } else if (variant === 'pandar') {
    // Haunting Ghost "Oliver Varga Leonard": tattered wide slouch hat + sunken shadowy skull + glowing spectral eyes
    const hatMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x12151a, roughness: 0.94 }));
    const brim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.4, 0.42, 0.035, 10)), hatMat);
    brim.position.y = 0.145;
    brim.rotation.z = 0.06;
    const crown = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.17, 0.21, 0.19, 10)), hatMat);
    crown.position.y = 0.23;
    const socketMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x050608 }));
    const ghostEyeMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xc2f8ff }));
    for (const sx of [-0.056, 0.056]) {
      const sock = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.034, 6, 6)), socketMat);
      sock.position.set(sx, 0.03, 0.12);
      const eye = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.018, 6, 6)), ghostEyeMat);
      eye.position.set(sx, 0.03, 0.145);
      headGroup.add(sock, eye);
    }
    headGroup.add(brim, crown);
  } else if (variant === 'revenant') {
    const eyeMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xe6b85c }));
    for (const sx of [-0.055, 0.055]) {
      const e = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.018, 6, 6)), eyeMat);
      e.position.set(sx, 0.03, 0.135);
      headGroup.add(e);
    }
  } else if (variant === 'police') {
    // Authentic Police Romana peaked cap + realistic face + optional ponytail (Agent Pitea Ariana)
    const capNavy = trackMat(new THREE.MeshStandardMaterial({ color: 0x13203b, roughness: 0.72 }));
    const capBand = trackMat(new THREE.MeshStandardMaterial({ color: 0xd4e83a, roughness: 0.45 }));
    const capTop = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.175, 0.15, 0.095, 12)), capNavy);
    capTop.position.set(0, 0.145, -0.008);
    const band = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.153, 0.153, 0.02, 12)), capBand);
    band.position.set(0, 0.105, -0.004);
    const capBrim = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.14, 0.155, 0.018, 10)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x0b0e14, roughness: 0.28 }))
    );
    capBrim.position.set(0, 0.092, 0.08);
    headGroup.add(capTop, band, capBrim);

    if (civilianLook?.hairStyle === 'ponytail') {
      const hairMat = trackMat(new THREE.MeshStandardMaterial({ color: civilianLook.hatColor ?? 0x2e1e16, roughness: 0.88 }));
      const tail = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.068, 0.3, 8)), hairMat);
      tail.position.set(0, -0.04, -0.17);
      tail.rotation.x = 0.34;
      headGroup.add(tail);
    }
    addHumanFaceFeatures(headGroup, headMat, trackGeo, trackMat, false, false);
  } else if (variant === 'mascati') {
    // SAS Ballistic helmet + balaclava + glowing blue tactical visor
    const helmet = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.168, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58)),
      sleeveMat
    );
    helmet.position.y = 0.03;
    const visor = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.21, 0.055, 0.04)),
      trackMat(new THREE.MeshBasicMaterial({ color: 0x3f7cff }))
    );
    visor.position.set(0, 0.03, 0.138);
    headGroup.add(helmet, visor);
  } else if (variant === 'civilian') {
    const hairStyle = civilianLook?.hairStyle ?? (civilianLook?.hasCap ? 'cap' : 'short');
    const hairMat = trackMat(new THREE.MeshStandardMaterial({ color: civilianLook?.hatColor ?? 0x2b221b, roughness: 0.88 }));

    if (hairStyle === 'beanie') {
      const beanie = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.152, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52)), hairMat);
      beanie.position.y = 0.045;
      const cuff = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.15, 0.15, 0.045, 12)), hairMat);
      cuff.position.y = 0.068;
      headGroup.add(beanie, cuff);
    } else if (hairStyle === 'ushanka') {
      // Romanian forestry ranger fur ear-flap winter hat (Chirea Radu)
      const crown = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.156, 0.156, 0.12, 10)), hairMat);
      crown.position.y = 0.1;
      const flapGeo = trackGeo(new THREE.BoxGeometry(0.05, 0.14, 0.12));
      const fL = new THREE.Mesh(flapGeo, hairMat);
      fL.position.set(-0.15, 0.03, 0);
      const fR = new THREE.Mesh(flapGeo, hairMat);
      fR.position.set(0.15, 0.03, 0);
      headGroup.add(crown, fL, fR);
    } else if (hairStyle === 'commissioner') {
      // Sharp peaked Romanian Police Commissioner cap with gold braid & crest
      const capTop = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.185, 0.152, 0.1, 12)), sleeveMat);
      capTop.position.set(0, 0.148, -0.01);
      const goldBand = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.155, 0.155, 0.024, 12)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xf5c842, roughness: 0.28, metalness: 0.82 }))
      );
      goldBand.position.set(0, 0.106, -0.005);
      const peak = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.148, 0.162, 0.02, 10)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x0b0e14, roughness: 0.22, metalness: 0.4 }))
      );
      peak.position.set(0, 0.094, 0.084);
      headGroup.add(capTop, goldBand, peak);
    } else if (hairStyle === 'detective') {
      // Stylish wide-brim Noir Detective / Hunter Fedora Hat
      const fedoraMat = trackMat(new THREE.MeshStandardMaterial({ color: civilianLook?.hatColor ?? 0x241f1c, roughness: 0.85 }));
      const bandMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc99848, roughness: 0.45 }));
      const brim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.25, 0.022, 14)), fedoraMat);
      brim.position.set(0, 0.095, 0.005);
      brim.rotation.x = 0.08;
      const crown = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.13, 0.155, 0.14, 12)), fedoraMat);
      crown.position.set(0, 0.165, 0);
      const band = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.156, 0.156, 0.026, 12)), bandMat);
      band.position.set(0, 0.114, 0);
      headGroup.add(brim, crown, band);
    } else if (hairStyle === 'balaclava') {
      // Tactical SAS Hood & Helmet unlocked by Police Armory Heist achievement
      const maskMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x12161f, roughness: 0.88 }));
      const hood = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.154, 12, 10)), maskMat);
      hood.scale.set(0.96, 1.1, 1.01);
      const helm = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.168, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56)), sleeveMat);
      helm.position.y = 0.035;
      const goggles = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.2, 0.052, 0.045)),
        trackMat(new THREE.MeshBasicMaterial({ color: 0x4589ff }))
      );
      goggles.position.set(0, 0.03, 0.14);
      headGroup.add(hood, helm, goggles);
    } else if (hairStyle === 'ponytail') {
      const crown = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.152, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6)), hairMat);
      crown.position.set(0, 0.028, -0.01);
      const bun = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.052, 8, 8)), hairMat);
      bun.position.set(0, 0.04, -0.15);
      const tail = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.07, 0.34, 8)), hairMat);
      tail.position.set(0, -0.1, -0.185);
      tail.rotation.x = 0.24;
      headGroup.add(crown, bun, tail);
    } else {
      const hair = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.15, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.54)), hairMat);
      hair.position.set(0, 0.032, -0.01);
      headGroup.add(hair);
      if (hairStyle === 'cap') {
        const brim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.154, 0.018, 10)), hairMat);
        brim.position.set(0, 0.084, 0.07);
        brim.scale.set(0.95, 1, 1.24);
        headGroup.add(brim);
      }
    }

    if (hairStyle !== 'balaclava') {
      addHumanFaceFeatures(
        headGroup,
        headMat,
        trackGeo,
        trackMat,
        Boolean(civilianLook?.aviatorShades),
        Boolean(civilianLook?.glasses)
      );
    }

    if (civilianLook?.nvgVisor) {
      // Dual glowing emerald Night-Vision Goggles unlocked by Chioara Achievement
      const nvgFrame = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.22, 0.062, 0.055)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x141922, roughness: 0.38, metalness: 0.72 }))
      );
      nvgFrame.position.set(0, 0.032, 0.14);
      const lensMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x52ff9a }));
      const lensGeo = trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.04, 8));
      lensGeo.rotateX(Math.PI / 2);
      const l1 = new THREE.Mesh(lensGeo, lensMat);
      l1.position.set(-0.052, 0.032, 0.172);
      const l2 = new THREE.Mesh(lensGeo, lensMat);
      l2.position.set(0.052, 0.032, 0.172);
      headGroup.add(nvgFrame, l1, l2);
    }
  }
  root.add(headGroup);

  // 3. ARTICULATED TAPERED ARMS, HANDS, TROUSERS & BOOTS
  const armR = isHeavy ? 0.072 : isMuscular ? 0.076 : isSlim ? 0.048 : 0.058;
  const legR = isHeavy ? 0.088 : isMuscular ? 0.084 : isSlim ? 0.062 : 0.072;
  const armGeo = isHuman
    ? trackGeo(new THREE.CylinderGeometry(armR, armR * 0.76, 0.58, 9))
    : trackGeo(new THREE.BoxGeometry(armR * 2, 0.6, armR * 2));
  armGeo.translate(0, -0.29, 0);
  const legGeo = isHuman
    ? trackGeo(new THREE.CylinderGeometry(legR, legR * 0.74, 0.68, 9))
    : trackGeo(new THREE.BoxGeometry(legR * 2, 0.68, legR * 2));
  legGeo.translate(0, -0.34, 0);

  const armX = torsoW * 0.52 + armR * 0.68;
  const legX = isHeavy ? 0.145 : isSlim ? 0.095 : 0.11;

  const leftArm = new THREE.Mesh(armGeo, sleeveMat);
  leftArm.position.set(-armX, 1.42, 0);
  const rightArm = new THREE.Mesh(armGeo, sleeveMat);
  rightArm.position.set(armX, 1.42, 0);
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.set(-legX, 0.74, 0);
  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.set(legX, 0.74, 0);

  if (variant === 'chioara' || variant === 'iele') {
    leftLeg.visible = false;
    rightLeg.visible = false;
  }

  if (isHuman) {
    // Sleek rounded hands + wrist cuffs
    const cuffGeo = trackGeo(new THREE.CylinderGeometry(armR * 0.82, armR * 0.8, 0.05, 8));
    const handGeo = trackGeo(new THREE.SphereGeometry(armR * 0.78, 8, 7));
    handGeo.scale(0.82, 1.15, 0.75);
    const cuffL = new THREE.Mesh(cuffGeo, sleeveMat);
    cuffL.position.y = -0.56;
    const cuffR = new THREE.Mesh(cuffGeo, sleeveMat);
    cuffR.position.y = -0.56;
    const handL = new THREE.Mesh(handGeo, headMat);
    handL.position.y = -0.62;
    const handR = new THREE.Mesh(handGeo, headMat);
    handR.position.y = -0.62;
    leftArm.add(cuffL, handL);
    rightArm.add(cuffR, handR);

    const bootMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x16191f, roughness: 0.78 }));
    const bootGeo = trackGeo(new THREE.BoxGeometry(legR * 1.55, 0.11, 0.24));
    const bootL = new THREE.Mesh(bootGeo, bootMat);
    bootL.position.set(0, -0.68, 0.045);
    const bootR = new THREE.Mesh(bootGeo, bootMat);
    bootR.position.set(0, -0.68, 0.045);
    leftLeg.add(bootL);
    rightLeg.add(bootR);
  } else if (variant === 'smiler' || variant === 'revenant' || variant === 'pandar') {
    // Wicked elongated spectral claws on monster hands + hunched skeletal rib details for unmistakable horror silhouettes
    const clawMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: variant === 'pandar' ? 0x15181e : 0xb8beb6,
        roughness: 0.45,
        metalness: 0.25,
      })
    );
    const clawGeo = trackGeo(new THREE.ConeGeometry(0.014, 0.16, 5));
    clawGeo.rotateX(Math.PI);
    for (const arm of [leftArm, rightArm]) {
      for (let c = -1; c <= 1; c++) {
        const claw = new THREE.Mesh(clawGeo, clawMat);
        claw.position.set(c * 0.028, -0.66, 0.03);
        claw.rotation.x = 0.28;
        arm.add(claw);
      }
    }
    if (variant === 'revenant' || variant === 'smiler') {
      const ribMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xcbd0c6, roughness: 0.72 }));
      for (let r = 0; r < 3; r++) {
        const rib = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(torsoW * 0.82, 0.028, torsoD + 0.03)), ribMat);
        rib.position.set(0, 1.04 + r * 0.12, 0.01);
        root.add(rib);
      }
    }
    if (variant === 'pandar') {
      // Jagged dark tattered shoulder mantle + faint ember-orange eyes peering beneath the wide hat brim
      const mantle = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(0.46, 0.56, 7)),
        bodyMat
      );
      mantle.position.y = 1.48;
      root.add(mantle);
    }
  }
  root.add(leftArm, rightArm, leftLeg, rightLeg);

  //
  // 4. SIGNATURE PROPS (Lanterns, Police Torches, Radio, Clipboard, Snack, Badge)
  //
  let lanternLight: THREE.PointLight | undefined;
  let flashlightBeam: THREE.Mesh | undefined;

  if (variant === 'pandar') {
    const lanternFrame = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 8)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x181b20, roughness: 0.6 }))
    );
    lanternFrame.position.set(0, -0.62, 0.14);
    const lanternGlass = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.085, 0.072, 0.24, 8)),
      trackMat(new THREE.MeshBasicMaterial({ color: PALETTE.pandarLantern }))
    );
    lanternGlass.position.set(0, -0.74, 0.14);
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
    lanternHalo.position.set(0, -0.74, 0.14);
    rightArm.add(lanternFrame, lanternGlass, lanternHalo);
  } else if (variant === 'police' || variant === 'mascati') {
    const torchBody = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.026, 0.022, 0.2, 8)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x20252e, roughness: 0.4, metalness: 0.7 }))
    );
    torchBody.rotation.x = Math.PI / 2;
    torchBody.position.set(0, -0.62, 0.08);
    rightArm.add(torchBody);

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
    flashlightBeam.position.set(0.3, 1.06, 0.42);
    flashlightBeam.rotation.x = 0.14;
    flashlightBeam.visible = false;
    root.add(flashlightBeam);
  } else if (variant === 'civilian') {
    const prop = civilianLook?.prop ?? 'none';
    if (prop === 'lantern') {
      const lanternCap = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.065, 0.075, 0.045, 8)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x252b34, roughness: 0.5, metalness: 0.6 }))
      );
      lanternCap.position.set(0, -0.58, 0.08);
      const lanternGlass = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.052, 0.048, 0.15, 8)),
        trackMat(new THREE.MeshBasicMaterial({ color: 0xffd280 }))
      );
      lanternGlass.position.set(0, -0.68, 0.08);
      rightArm.add(lanternCap, lanternGlass);
    } else if (prop === 'radio') {
      const radioBody = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.065, 0.14, 0.04)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x1d222b, roughness: 0.5, metalness: 0.5 }))
      );
      radioBody.position.set(0, -0.62, 0.05);
      const ant = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.005, 0.005, 0.16, 4)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x11151b, roughness: 0.4 }))
      );
      ant.position.set(0.02, -0.5, 0.05);
      const led = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.012, 6, 6)),
        trackMat(new THREE.MeshBasicMaterial({ color: 0x52ff9a }))
      );
      led.position.set(-0.015, -0.58, 0.075);
      rightArm.add(radioBody, ant, led);
    } else if (prop === 'clipboard') {
      const board = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.2, 0.26, 0.02)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x6e4e35, roughness: 0.85 }))
      );
      board.position.set(0, -0.62, 0.1);
      board.rotation.x = -0.8;
      const paper = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.16, 0.21, 0.024)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xe2dccb, roughness: 0.9 }))
      );
      paper.position.set(0, -0.62, 0.1);
      paper.rotation.x = -0.8;
      rightArm.add(board, paper);
    } else if (prop === 'snack') {
      const bag = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.18, 0.24, 0.11)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xb98a52, roughness: 0.92 }))
      );
      bag.position.set(0, -0.7, 0.06);
      const tin = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.11, 8)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xc93b34, roughness: 0.35, metalness: 0.6 }))
      );
      tin.position.set(0, -0.58, 0.11);
      rightArm.add(bag, tin);
    } else if (prop === 'badge') {
      const wallet = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.12, 0.16, 0.03)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x161b24, roughness: 0.45 }))
      );
      wallet.position.set(0, -0.62, 0.08);
      const star = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.015, 6)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xf5c842, emissive: 0xb8860b, emissiveIntensity: 0.4, metalness: 0.85, roughness: 0.2 }))
      );
      star.rotation.x = Math.PI / 2;
      star.position.set(0, -0.62, 0.1);
      rightArm.add(wallet, star);
    }
  }

  root.scale.setScalar(scale);
  let isKnockedDown = false;

  return {
    root,
    head: headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    lanternLight,
    flashlightBeam,
    setKnockedDown: (down: boolean) => {
      isKnockedDown = down;
      if (down) {
        root.rotation.x = -Math.PI / 2;
        leftArm.rotation.z = -0.85;
        rightArm.rotation.z = 0.85;
        leftArm.rotation.x = -0.35;
        rightArm.rotation.x = -0.5;
        leftLeg.rotation.z = -0.25;
        rightLeg.rotation.z = 0.25;
      } else {
        root.rotation.x = 0;
        leftArm.rotation.z = 0;
        rightArm.rotation.z = 0;
        leftLeg.rotation.z = 0;
        rightLeg.rotation.z = 0;
      }
    },
    animate: (timeSec: number, speed: number, stunned = false) => {
      if (isKnockedDown) return;
      if (stunned) {
        headGroup.rotation.x = -0.35;
        leftArm.rotation.x = -2.1;
        rightArm.rotation.x = -2.1;
        return;
      }
      const stride = Math.min(1, speed / 3.5);
      const swing = Math.sin(timeSec * (4.5 + stride * 4.0)) * 0.52 * stride;
      const breath = Math.sin(timeSec * 2.15) * 0.012;
      torso.position.y = (variant === 'pandar' ? 1.18 : 1.15) + breath;
      headGroup.position.y = (variant === 'pandar' ? 1.72 : 1.65) + breath * 1.15;

      leftLeg.rotation.x = swing;
      rightLeg.rotation.x = -swing;
      leftArm.rotation.x = -swing * 0.78;
      if (variant === 'pandar') {
        rightArm.rotation.x = -0.85 + Math.sin(timeSec * 2.2) * 0.06;
        headGroup.rotation.z = Math.sin(timeSec * 1.4) * 0.08;
      } else if (variant === 'chioara') {
        leftArm.rotation.x = -0.65 + Math.sin(timeSec * 2.1) * 0.14;
        rightArm.rotation.x = -0.78 + Math.cos(timeSec * 2.4) * 0.16;
        headGroup.rotation.z = 0.28 + Math.sin(timeSec * 1.9) * 0.07; // Uncanny 16-deg ghost head tilt
        headGroup.rotation.x = -0.08 + Math.sin(timeSec * 2.7) * 0.04;
      } else if (variant === 'police' || variant === 'mascati') {
        rightArm.rotation.x = -0.68 + Math.sin(timeSec * 1.8) * 0.04;
        headGroup.rotation.y = stride < 0.1 ? Math.sin(timeSec * 0.85) * 0.22 : 0;
      } else if (variant === 'civilian') {
        const holdsProp = civilianLook?.prop && civilianLook.prop !== 'none';
        rightArm.rotation.x = holdsProp ? -0.48 + Math.sin(timeSec * 1.6) * 0.05 : Math.sin(timeSec * 1.4) * 0.08;
        leftArm.rotation.x = -Math.sin(timeSec * 1.4) * 0.07;
        // Expressive natural idle look-around & subtle weight shift so every NPC feels alive
        headGroup.rotation.y = Math.sin(timeSec * 0.75) * 0.24;
        headGroup.rotation.x = Math.sin(timeSec * 1.2) * 0.05;
        torso.rotation.z = Math.sin(timeSec * 0.9) * 0.018;
      } else if (variant === 'revenant') {
        leftArm.rotation.x = -0.9 + swing * 0.25;
        rightArm.rotation.x = -0.9 - swing * 0.25;
      } else {
        rightArm.rotation.x = swing * 0.8;
      }
      if (variant === 'iele') {
        root.position.y += Math.sin(timeSec * 2.3) * 0.004;
      }
      if (variant !== 'chioara' && variant !== 'pandar' && variant !== 'civilian' && variant !== 'police' && variant !== 'mascati') {
        headGroup.rotation.x = variant === 'smiler' ? Math.sin(timeSec * 1.1) * 0.05 : 0;
        headGroup.rotation.z = variant === 'smiler' ? 0.16 : 0;
      }
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

function addHumanFaceFeatures(
  headGroup: THREE.Group,
  headMat: THREE.Material,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
  aviatorShades: boolean,
  glasses: boolean
): void {
  // Subtle sculpted low-poly noir face (NO protruding googly white ball eyes!)
  const browMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x241c16, roughness: 0.95 }));
  const shadowSocketMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x8f6b56, roughness: 0.96 }));
  const earGeo = trackGeo(new THREE.SphereGeometry(0.02, 6, 6));
  earGeo.scale(0.55, 1.1, 0.8);
  const earL = new THREE.Mesh(earGeo, headMat);
  earL.position.set(-0.128, 0.0, -0.008);
  const earR = new THREE.Mesh(earGeo, headMat);
  earR.position.set(0.128, 0.0, -0.008);

  // Subtle sculpted nose bridge + chin jaw definition
  const nose = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.014, 0.042, 4)), headMat);
  nose.rotation.x = Math.PI * 0.14;
  nose.position.set(0, -0.006, 0.136);
  const jaw = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.078, 8, 6)), headMat);
  jaw.scale.set(1.05, 0.72, 0.92);
  jaw.position.set(0, -0.072, 0.04);

  // Flush shaded almond eyes recessed smoothly against the face curve
  const lidMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.85 }));
  const scleraMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc8c2b8, roughness: 0.9 }));
  const irisMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x1a1d24 }));
  const socketGeo = trackGeo(new THREE.BoxGeometry(0.036, 0.018, 0.006));
  const eyeStripGeo = trackGeo(new THREE.BoxGeometry(0.028, 0.011, 0.005));
  const irisGeo = trackGeo(new THREE.BoxGeometry(0.012, 0.01, 0.006));
  const lidGeo = trackGeo(new THREE.BoxGeometry(0.032, 0.004, 0.007));
  const browGeo = trackGeo(new THREE.BoxGeometry(0.038, 0.007, 0.008));

  for (const sx of [-0.042, 0.042]) {
    const yawTurn = sx < 0 ? -0.18 : 0.18;
    const sock = new THREE.Mesh(socketGeo, shadowSocketMat);
    sock.position.set(sx, 0.022, 0.126);
    sock.rotation.y = yawTurn;
    const ew = new THREE.Mesh(eyeStripGeo, scleraMat);
    ew.position.set(sx, 0.022, 0.129);
    ew.rotation.y = yawTurn;
    const ir = new THREE.Mesh(irisGeo, irisMat);
    ir.position.set(sx, 0.022, 0.131);
    ir.rotation.y = yawTurn;
    const lid = new THREE.Mesh(lidGeo, lidMat);
    lid.position.set(sx, 0.028, 0.131);
    lid.rotation.y = yawTurn;
    const br = new THREE.Mesh(browGeo, browMat);
    br.position.set(sx, 0.045, 0.132);
    br.rotation.y = yawTurn;
    headGroup.add(sock, ew, ir, lid, br);
  }
  const mouth = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.042, 0.006, 0.006)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x7d4c44, roughness: 0.92 }))
  );
  mouth.position.set(0, -0.056, 0.13);
  headGroup.add(earL, earR, nose, jaw, mouth);

  if (aviatorShades) {
    const shadeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0b0f18, roughness: 0.12, metalness: 0.9 }));
    const frameMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf5c842, roughness: 0.25, metalness: 0.85 }));
    const lensGeo = trackGeo(new THREE.BoxGeometry(0.054, 0.034, 0.014));
    const lL = new THREE.Mesh(lensGeo, shadeMat);
    lL.position.set(-0.046, 0.025, 0.145);
    const lR = new THREE.Mesh(lensGeo, shadeMat);
    lR.position.set(0.046, 0.025, 0.145);
    const bridge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.03, 0.008, 0.012)), frameMat);
    bridge.position.set(0, 0.033, 0.148);
    headGroup.add(lL, lR, bridge);
  } else if (glasses) {
    const rimMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1d222c, roughness: 0.4, metalness: 0.6 }));
    const rL = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.024, 0.004, 6, 12)), rimMat);
    rL.position.set(-0.045, 0.026, 0.142);
    const rR = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.024, 0.004, 6, 12)), rimMat);
    rR.position.set(0.045, 0.026, 0.142);
    const br = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.026, 0.005, 0.006)), rimMat);
    br.position.set(0, 0.028, 0.142);
    headGroup.add(rL, rR, br);
  }
}

/**
 * Stylized quadruped hound rig for Pricolicii packs.
 */
export function createHoundRig(): { root: THREE.Group; animate: (t: number, speed: number) => void; dispose: () => void } {
  const root = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const mat = new THREE.MeshStandardMaterial({ color: PALETTE.pricoliciFur, roughness: 0.92 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffb347 });
  disposables.push(mat, eyeMat);

  const bodyGeo = new THREE.BoxGeometry(0.42, 0.42, 1.15);
  const headGeo = new THREE.BoxGeometry(0.28, 0.26, 0.4);
  const legGeo = new THREE.BoxGeometry(0.1, 0.48, 0.1);
  legGeo.translate(0, -0.24, 0);
  const eyeGeo = new THREE.BoxGeometry(0.05, 0.04, 0.02);
  disposables.push(bodyGeo, headGeo, legGeo, eyeGeo);

  const body = new THREE.Mesh(bodyGeo, mat);
  body.position.y = 0.62;
  body.castShadow = true;
  const head = new THREE.Mesh(headGeo, mat);
  head.position.set(0, 0.78, 0.66);
  const eL = new THREE.Mesh(eyeGeo, eyeMat);
  eL.position.set(-0.07, 0.04, 0.21);
  const eR = new THREE.Mesh(eyeGeo, eyeMat);
  eR.position.set(0.07, 0.04, 0.21);
  head.add(eL, eR);

  const fl = new THREE.Mesh(legGeo, mat);
  fl.position.set(-0.14, 0.48, 0.42);
  const fr = new THREE.Mesh(legGeo, mat);
  fr.position.set(0.14, 0.48, 0.42);
  const bl = new THREE.Mesh(legGeo, mat);
  bl.position.set(-0.14, 0.48, -0.42);
  const br = new THREE.Mesh(legGeo, mat);
  br.position.set(0.14, 0.48, -0.42);
  root.add(body, head, fl, fr, bl, br);

  return {
    root,
    animate: (t: number, speed: number) => {
      const s = Math.min(1, speed / 5.0);
      const g = Math.sin(t * 11) * 0.7 * s;
      fl.rotation.x = g;
      fr.rotation.x = g * 0.9;
      bl.rotation.x = -g;
      br.rotation.x = -g * 0.9;
    },
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}
