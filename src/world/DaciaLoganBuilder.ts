import * as THREE from 'three';
import { createSignTexture } from '../materials/StylizedPalette';

export interface DaciaLoganBuildResult {
  root: THREE.Group;
  strobeRed?: THREE.MeshBasicMaterial;
  strobeBlue?: THREE.MeshBasicMaterial;
  strobeLight?: THREE.PointLight;
  disposables: { dispose: () => void }[];
}

export interface DaciaLoganOptions {
  bodyColor?: number;
  police?: boolean;
  plateText?: string;
  withHazards?: boolean;
  hazardMat?: THREE.MeshBasicMaterial;
  withPoliceLight?: boolean;
}

let cachedPoliceDoorTex: THREE.CanvasTexture | null = null;
let cachedPoliceHoodTex: THREE.CanvasTexture | null = null;
let cachedLoganGrilleTex: THREE.CanvasTexture | null = null;

function getLoganGrilleTexture(): THREE.CanvasTexture {
  if (cachedLoganGrilleTex) return cachedLoganGrilleTex;
  cachedLoganGrilleTex = createSignTexture(256, 72, (ctx, w, h) => {
    ctx.fillStyle = '#151920';
    ctx.fillRect(0, 0, w, h);
    // Horizontal matte grille slats
    ctx.fillStyle = '#252b35';
    for (let y = 10; y < h - 8; y += 14) {
      ctx.fillRect(10, y, w - 20, 6);
    }
    // Chrome upper trim bar
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#8d98a5');
    grad.addColorStop(0.5, '#e8eef5');
    grad.addColorStop(1, '#8d98a5');
    ctx.fillStyle = grad;
    ctx.fillRect(6, 4, w - 12, 8);
    // Classic Dacia shield emblem in center
    ctx.fillStyle = '#d6dde6';
    ctx.beginPath();
    ctx.moveTo(w / 2 - 22, 12);
    ctx.lineTo(w / 2 + 22, 12);
    ctx.lineTo(w / 2 + 16, 44);
    ctx.lineTo(w / 2, 58);
    ctx.lineTo(w / 2 - 16, 44);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1c4d8c';
    ctx.beginPath();
    ctx.moveTo(w / 2 - 16, 17);
    ctx.lineTo(w / 2 + 16, 17);
    ctx.lineTo(w / 2 + 12, 41);
    ctx.lineTo(w / 2, 51);
    ctx.lineTo(w / 2 - 12, 41);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f2f6fa';
    ctx.font = '800 11px Bahnschrift, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('DACIA', w / 2, 31);
  });
  return cachedLoganGrilleTex;
}

function getPoliceSideTexture(): THREE.CanvasTexture {
  if (cachedPoliceDoorTex) return cachedPoliceDoorTex;
  cachedPoliceDoorTex = createSignTexture(512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#e7edf4';
    ctx.fillRect(0, 0, w, h);
    // Romanian Police reflective Battenberg blue & neon-yellow side band
    const bandY = 48;
    const bandH = 34;
    const cellW = 32;
    for (let x = 0; x < w; x += cellW) {
      const idx = Math.floor(x / cellW);
      ctx.fillStyle = idx % 2 === 0 ? '#113c86' : '#e6e82e';
      ctx.fillRect(x, bandY, cellW, bandH / 2);
      ctx.fillStyle = idx % 2 === 0 ? '#e6e82e' : '#113c86';
      ctx.fillRect(x, bandY + bandH / 2, cellW, bandH / 2);
    }
    // Navy header bar with Police & 112
    ctx.fillStyle = '#0e2c63';
    ctx.fillRect(0, 8, w, 36);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 28px Bahnschrift, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('POLITIA ROMANA', w * 0.46, 27);
    ctx.fillStyle = '#ffef3d';
    ctx.font = '900 24px Bahnschrift, "Segoe UI", sans-serif';
    ctx.fillText('112', w * 0.87, 27);
    // Lower dark trim line
    ctx.fillStyle = '#1d2430';
    ctx.fillRect(0, h - 18, w, 12);
  });
  return cachedPoliceDoorTex;
}

function getPoliceHoodTexture(): THREE.CanvasTexture {
  if (cachedPoliceHoodTex) return cachedPoliceHoodTex;
  cachedPoliceHoodTex = createSignTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#e7edf4';
    ctx.fillRect(0, 0, w, h);
    // Angled fluorescent yellow & navy hood stripes
    ctx.fillStyle = '#113c86';
    ctx.fillRect(0, 148, w, 46);
    ctx.fillStyle = '#e6e82e';
    ctx.fillRect(0, 194, w, 18);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 40px Bahnschrift, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('POLITIA', w / 2, 171);
  });
  return cachedPoliceHoodTex;
}

export function createRomanianPlateTexture(plateText: string): THREE.CanvasTexture {
  return createSignTexture(256, 64, (ctx, w, h) => {
    ctx.fillStyle = '#f4f6f9';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#0f4c9c';
    ctx.fillRect(0, 0, 32, h);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 16px Bahnschrift, Arial, sans-serif';
    ctx.fillText('RO', 5, 48);
    ctx.fillStyle = '#11161f';
    ctx.font = '800 38px Bahnschrift, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(plateText, w / 2 + 12, h / 2 + 2);
    ctx.strokeStyle = '#11161f';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, w - 4, h - 4);
  });
}

/**
 * Builds a static or patrol Romanian Dacia Logan three-box sedan
 * (used for parked street sedans, Police checkpoints, and Police Raid cinematics).
 */
export function buildDaciaLoganSedan(opts: DaciaLoganOptions = {}): DaciaLoganBuildResult {
  const root = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const isPolice = Boolean(opts.police);
  const bodyHex = isPolice ? 0xe7edf4 : (opts.bodyColor ?? 0x768392);
  const plateStr = opts.plateText ?? (isPolice ? 'MAI 42198' : 'IF 14 LGN');

  const bodyMat = track(
    new THREE.MeshStandardMaterial({
      color: bodyHex,
      roughness: isPolice ? 0.34 : 0.42,
      metalness: isPolice ? 0.25 : 0.38,
    })
  );
  const trimMat = track(new THREE.MeshStandardMaterial({ color: 0x1b2028, roughness: 0.82, metalness: 0.14 }));
  const chromeMat = track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.22, metalness: 0.85 }));
  const glassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x172432,
      roughness: 0.14,
      metalness: 0.65,
    })
  );
  const tireMat = track(new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.92 }));
  const rimMat = track(new THREE.MeshStandardMaterial({ color: 0xaab4c0, roughness: 0.28, metalness: 0.78 }));
  const headMat = track(new THREE.MeshBasicMaterial({ color: isPolice ? 0xfff3d4 : 0x9aa4b2 }));
  const amberMat = track(new THREE.MeshBasicMaterial({ color: 0xd9821e }));
  const tailMat = track(new THREE.MeshBasicMaterial({ color: isPolice ? 0xd92626 : 0x751a1a }));

  // Lower body shell (+Z is front hood, -Z is stepped sedan trunk)
  const lowerBody = new THREE.Mesh(track(new THREE.BoxGeometry(1.76, 0.54, 4.26)), bodyMat);
  lowerBody.position.set(0, 0.64, 0.02);
  lowerBody.castShadow = true;
  lowerBody.receiveShadow = true;
  root.add(lowerBody);

  // Subtle sculpted hood slope & stepped rear sedan trunk deck
  const hood = new THREE.Mesh(track(new THREE.BoxGeometry(1.66, 0.14, 1.24)), bodyMat);
  hood.position.set(0, 0.94, 1.44);
  hood.rotation.x = 0.07;
  hood.castShadow = true;
  root.add(hood);

  if (isPolice) {
    const hoodDecal = new THREE.Mesh(
      track(new THREE.PlaneGeometry(1.48, 1.06)),
      track(new THREE.MeshStandardMaterial({ map: getPoliceHoodTexture(), roughness: 0.38 }))
    );
    hoodDecal.rotation.x = -Math.PI / 2 + 0.07;
    hoodDecal.position.set(0, 1.015, 1.44);
    root.add(hoodDecal);
  }

  const trunkDeck = new THREE.Mesh(track(new THREE.BoxGeometry(1.68, 0.16, 0.92)), bodyMat);
  trunkDeck.position.set(0, 0.96, -1.62);
  trunkDeck.rotation.x = -0.04;
  trunkDeck.castShadow = true;
  root.add(trunkDeck);

  // Classic Logan silver rear trunk chrome trim
  const trunkTrim = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 0.045, 0.03)), chromeMat);
  trunkTrim.position.set(0, 0.88, -2.12);
  root.add(trunkTrim);

  // Cabin greenhouse with sloped front windshield & rear window
  const cabinCore = new THREE.Mesh(track(new THREE.BoxGeometry(1.52, 0.58, 1.88)), glassMat);
  cabinCore.position.set(0, 1.24, -0.06);
  root.add(cabinCore);

  const roof = new THREE.Mesh(track(new THREE.BoxGeometry(1.48, 0.08, 1.66)), bodyMat);
  roof.position.set(0, 1.56, -0.08);
  roof.castShadow = true;
  root.add(roof);

  // Sloped windshield and rear sedan window planes
  const ws = new THREE.Mesh(track(new THREE.PlaneGeometry(1.44, 0.66)), glassMat);
  ws.position.set(0, 1.26, 0.96);
  ws.rotation.x = -0.44;
  const rw = new THREE.Mesh(track(new THREE.PlaneGeometry(1.44, 0.64)), glassMat);
  rw.position.set(0, 1.26, -1.08);
  rw.rotation.x = 0.42;
  rw.rotation.y = Math.PI;
  root.add(ws, rw);

  // Body-colored A/B/C pillars framing the windows
  const pillarGeo = track(new THREE.BoxGeometry(0.08, 0.56, 0.1));
  for (const sx of [-0.75, 0.75]) {
    const aPillar = new THREE.Mesh(pillarGeo, bodyMat);
    aPillar.position.set(sx, 1.25, 0.84);
    aPillar.rotation.x = -0.42;
    const bPillar = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.56, 0.09)), trimMat);
    bPillar.position.set(sx, 1.25, -0.05);
    const cPillar = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.56, 0.18)), bodyMat);
    cPillar.position.set(sx, 1.25, -0.94);
    cPillar.rotation.x = 0.36;
    root.add(aPillar, bPillar, cPillar);

    // Side wing mirrors & protective black door rubbing strip
    const mirror = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.1, 0.12)), trimMat);
    mirror.position.set(sx + Math.sign(sx) * 0.12, 1.04, 0.66);
    const rubStrip = new THREE.Mesh(track(new THREE.BoxGeometry(0.03, 0.055, 2.25)), trimMat);
    rubStrip.position.set(sx + Math.sign(sx) * 0.135, 0.6, -0.02);
    // Front & rear door handles
    for (const hz of [0.22, -0.58]) {
      const handle = new THREE.Mesh(track(new THREE.BoxGeometry(0.04, 0.035, 0.16)), trimMat);
      handle.position.set(sx + Math.sign(sx) * 0.135, 0.86, hz);
      root.add(handle);
    }
    root.add(mirror, rubStrip);

    // Police livery side stripes
    if (isPolice) {
      const sidePanel = new THREE.Mesh(
        track(new THREE.PlaneGeometry(2.55, 0.5)),
        track(new THREE.MeshStandardMaterial({ map: getPoliceSideTexture(), roughness: 0.35 }))
      );
      sidePanel.position.set(sx + Math.sign(sx) * 0.145, 0.66, -0.02);
      sidePanel.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
      root.add(sidePanel);
    }
  }

  // Front & rear molded bumpers + lower grille intake + exhaust tailpipe + roof antenna
  const bumperF = new THREE.Mesh(track(new THREE.BoxGeometry(1.82, 0.24, 0.22)), bodyMat);
  bumperF.position.set(0, 0.38, 2.12);
  const lowerValanceF = new THREE.Mesh(track(new THREE.BoxGeometry(1.52, 0.12, 0.14)), trimMat);
  lowerValanceF.position.set(0, 0.31, 2.2);
  const bumperR = new THREE.Mesh(track(new THREE.BoxGeometry(1.82, 0.25, 0.22)), bodyMat);
  bumperR.position.set(0, 0.38, -2.1);
  const exhaust = new THREE.Mesh(track(new THREE.CylinderGeometry(0.036, 0.036, 0.24, 8)), chromeMat);
  exhaust.rotation.x = Math.PI / 2;
  exhaust.position.set(-0.52, 0.28, -2.22);
  const roofAnt = new THREE.Mesh(track(new THREE.CylinderGeometry(0.008, 0.012, 0.42, 6)), trimMat);
  roofAnt.position.set(0, 1.76, 0.45);
  roofAnt.rotation.x = -0.35;
  // Sculpted fender wheel arches over all 4 wheels
  const archGeo = track(new THREE.BoxGeometry(0.1, 0.24, 0.78));
  for (const [ax, az] of [[-0.86, 1.3], [0.86, 1.3], [-0.86, -1.24], [0.86, -1.24]]) {
    const arch = new THREE.Mesh(archGeo, trimMat);
    arch.position.set(ax, 0.56, az);
    root.add(arch);
  }
  root.add(bumperF, lowerValanceF, bumperR, exhaust, roofAnt);

  // Iconic Dacia Logan front grille with chrome bar & badge
  const grille = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.92, 0.24)),
    track(new THREE.MeshStandardMaterial({ map: getLoganGrilleTexture(), roughness: 0.35, metalness: 0.45 }))
  );
  grille.position.set(0, 0.72, 2.165);
  root.add(grille);

  // Rectangular Logan headlights + outer amber turn indicators + lower round fog lights
  const headGeo = track(new THREE.BoxGeometry(0.32, 0.17, 0.06));
  const indGeo = track(new THREE.BoxGeometry(0.08, 0.15, 0.06));
  const fogGeo = track(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 10));
  fogGeo.rotateX(Math.PI / 2);
  const tailTallGeo = track(new THREE.BoxGeometry(0.24, 0.34, 0.06));
  for (const sx of [-0.66, 0.66]) {
    const hl = new THREE.Mesh(headGeo, headMat);
    hl.position.set(sx, 0.74, 2.15);
    const ind = new THREE.Mesh(indGeo, opts.withHazards && opts.hazardMat ? opts.hazardMat : amberMat);
    ind.position.set(sx + Math.sign(sx) * 0.18, 0.74, 2.14);
    const fog = new THREE.Mesh(fogGeo, headMat);
    fog.position.set(sx * 0.92, 0.42, 2.22);
    // Tall vertical Dacia Logan rear taillight clusters
    const tl = new THREE.Mesh(tailTallGeo, tailMat);
    tl.position.set(sx * 1.04, 0.8, -2.12);
    root.add(hl, ind, fog, tl);
  }

  // Romanian front & rear license plates
  const plateTex = track(createRomanianPlateTexture(plateStr));
  const plateMat = track(new THREE.MeshBasicMaterial({ map: plateTex }));
  const plateGeo = track(new THREE.PlaneGeometry(0.54, 0.13));
  const frontPlate = new THREE.Mesh(plateGeo, plateMat);
  frontPlate.position.set(0, 0.44, 2.24);
  const rearPlate = new THREE.Mesh(plateGeo, plateMat);
  rearPlate.position.set(0, 0.68, -2.14);
  rearPlate.rotation.y = Math.PI;
  root.add(frontPlate, rearPlate);

  // 4 alloy wheels with dark wheel wells
  const wheelGeo = track(new THREE.CylinderGeometry(0.32, 0.32, 0.21, 14));
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = track(new THREE.CylinderGeometry(0.19, 0.19, 0.23, 10));
  rimGeo.rotateZ(Math.PI / 2);
  const hubGeo = track(new THREE.CylinderGeometry(0.06, 0.06, 0.25, 8));
  hubGeo.rotateZ(Math.PI / 2);
  for (const [wx, wz] of [
    [-0.86, 1.32],
    [0.86, 1.32],
    [-0.86, -1.26],
    [0.86, -1.26],
  ]) {
    const wheel = new THREE.Mesh(wheelGeo, tireMat);
    wheel.position.set(wx, 0.32, wz);
    wheel.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, rimMat);
    const hub = new THREE.Mesh(hubGeo, trimMat);
    wheel.add(rim, hub);
    root.add(wheel);
  }

  // Optional Romanian Police aerodynamic roof lightbar + radio whip antenna
  let strobeRed: THREE.MeshBasicMaterial | undefined;
  let strobeBlue: THREE.MeshBasicMaterial | undefined;
  let strobeLight: THREE.PointLight | undefined;
  if (isPolice) {
    const barBase = new THREE.Mesh(track(new THREE.BoxGeometry(1.16, 0.06, 0.26)), trimMat);
    barBase.position.set(0, 1.63, -0.05);
    strobeRed = track(new THREE.MeshBasicMaterial({ color: 0xff2636 }));
    strobeBlue = track(new THREE.MeshBasicMaterial({ color: 0x2674ff }));
    const barMid = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.11, 0.22)), chromeMat);
    barMid.position.set(0, 1.7, -0.05);
    const barL = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.12, 0.22)), strobeRed);
    barL.position.set(-0.36, 1.7, -0.05);
    const barR = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.12, 0.22)), strobeBlue);
    barR.position.set(0.36, 1.7, -0.05);
    const antenna = new THREE.Mesh(track(new THREE.CylinderGeometry(0.008, 0.014, 0.72, 5)), trimMat);
    antenna.position.set(-0.56, 1.44, -1.65);
    antenna.rotation.x = -0.18;
    root.add(barBase, barMid, barL, barR, antenna);

    if (opts.withPoliceLight !== false) {
      strobeLight = new THREE.PointLight(0x2f6bff, 18, 22, 1.7);
      strobeLight.position.set(0, 2.05, -0.05);
      root.add(strobeLight);
    }
  }

  return { root, strobeRed, strobeBlue, strobeLight, disposables };
}

let cachedGendarmeSideTex: THREE.CanvasTexture | null = null;

function getGendarmeSideTexture(): THREE.CanvasTexture {
  if (cachedGendarmeSideTex) return cachedGendarmeSideTex;
  cachedGendarmeSideTex = createSignTexture(512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#121d33';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 56, w, 28);
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(0, 84, w, 12);
    ctx.fillStyle = '#121d33';
    ctx.font = '900 22px Bahnschrift, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('JANDARMERIA ROMANA · SAS', w * 0.5, 70);
    ctx.fillStyle = '#e6eef8';
    ctx.font = '700 16px Bahnschrift, sans-serif';
    ctx.fillText('INTERVENTIE · CORDON ILFOV', w * 0.5, 34);
  });
  return cachedGendarmeSideTex;
}

/**
 * Builds a dark-navy Romanian Gendarme / SAS high-roof tactical intervention van.
 */
export function buildGendarmeVan(plateText = 'MAI 77401'): DaciaLoganBuildResult {
  const root = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const navyMat = track(new THREE.MeshStandardMaterial({ color: 0x132038, roughness: 0.44, metalness: 0.28 }));
  const trimMat = track(new THREE.MeshStandardMaterial({ color: 0x171b22, roughness: 0.85 }));
  const glassMat = track(new THREE.MeshStandardMaterial({ color: 0x101c28, roughness: 0.16, metalness: 0.65 }));
  const tireMat = track(new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.92 }));
  const rimMat = track(new THREE.MeshStandardMaterial({ color: 0x9aa4b2, roughness: 0.35, metalness: 0.72 }));

  const hull = new THREE.Mesh(track(new THREE.BoxGeometry(2.05, 1.55, 4.9)), navyMat);
  hull.position.set(0, 1.24, -0.1);
  hull.castShadow = true;
  hull.receiveShadow = true;
  const nose = new THREE.Mesh(track(new THREE.BoxGeometry(1.98, 0.78, 0.85)), navyMat);
  nose.position.set(0, 0.86, 2.52);
  nose.castShadow = true;
  const bumperF = new THREE.Mesh(track(new THREE.BoxGeometry(2.08, 0.3, 0.22)), trimMat);
  bumperF.position.set(0, 0.52, 2.98);
  const bullbar = new THREE.Mesh(track(new THREE.BoxGeometry(1.68, 0.52, 0.1)), trimMat);
  bullbar.position.set(0, 0.84, 3.04);
  const windshield = new THREE.Mesh(track(new THREE.PlaneGeometry(1.8, 0.66)), glassMat);
  windshield.position.set(0, 1.58, 2.38);
  windshield.rotation.x = -0.22;

  // Side livery decals
  const sideMat = track(new THREE.MeshStandardMaterial({ map: getGendarmeSideTexture(), roughness: 0.42 }));
  const sideGeo = track(new THREE.PlaneGeometry(3.8, 0.96));
  const leftSide = new THREE.Mesh(sideGeo, sideMat);
  leftSide.position.set(-1.032, 1.22, -0.3);
  leftSide.rotation.y = -Math.PI / 2;
  const rightSide = new THREE.Mesh(sideGeo, sideMat);
  rightSide.position.set(1.032, 1.22, -0.3);
  rightSide.rotation.y = Math.PI / 2;

  // Plates
  const plateTex = track(createRomanianPlateTexture(plateText));
  const plateMat = track(new THREE.MeshBasicMaterial({ map: plateTex }));
  const pGeo = track(new THREE.PlaneGeometry(0.56, 0.14));
  const pF = new THREE.Mesh(pGeo, plateMat);
  pF.position.set(0, 0.52, 3.1);
  const pR = new THREE.Mesh(pGeo, plateMat);
  pR.position.set(0, 0.64, -2.56);
  pR.rotation.y = Math.PI;

  // Roof tactical strobe bar
  const barBase = new THREE.Mesh(track(new THREE.BoxGeometry(1.42, 0.08, 0.3)), trimMat);
  barBase.position.set(0, 2.06, 1.5);
  const strobeRed = track(new THREE.MeshBasicMaterial({ color: 0xff2636 }));
  const strobeBlue = track(new THREE.MeshBasicMaterial({ color: 0x2674ff }));
  const barL = new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 0.12, 0.24)), strobeRed);
  barL.position.set(-0.38, 2.14, 1.5);
  const barR = new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 0.12, 0.24)), strobeBlue);
  barR.position.set(0.38, 2.14, 1.5);

  // Heavy utility wheels
  const wheelGeo = track(new THREE.CylinderGeometry(0.38, 0.38, 0.26, 12));
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = track(new THREE.CylinderGeometry(0.22, 0.22, 0.28, 8));
  rimGeo.rotateZ(Math.PI / 2);
  for (const [wx, wz] of [
    [-0.98, 1.85],
    [0.98, 1.85],
    [-0.98, -1.55],
    [0.98, -1.55],
  ]) {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.position.set(wx, 0.38, wz);
    w.castShadow = true;
    w.add(new THREE.Mesh(rimGeo, rimMat));
    root.add(w);
  }

  root.add(hull, nose, bumperF, bullbar, windshield, leftSide, rightSide, pF, pR, barBase, barL, barR);
  return { root, strobeRed, strobeBlue, disposables };
}
