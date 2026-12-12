import * as THREE from 'three';

export interface TexturePair {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function finishTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

function seededNoise(i: number, seed: number): number {
  const x = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Weathered Romanian commune stucco / tencuiala plaster with subtle weathering, eaves shadow & trowel bump.
 */
export function createStuccoTextures(baseHex: number, seed: number): TexturePair {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const [bc, bctx] = makeCanvas(size, size);

  const col = new THREE.Color(baseHex);
  const r = Math.round(col.r * 255);
  const g = Math.round(col.g * 255);
  const b = Math.round(col.b * 255);

  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  // Fine plaster trowel texture
  for (let i = 0; i < 4200; i++) {
    const x = seededNoise(i, seed) * size;
    const y = seededNoise(i + 71, seed + 3) * size;
    const w = 2 + seededNoise(i + 13, seed + 5) * 9;
    const h = 1 + seededNoise(i + 29, seed + 7) * 4;
    const delta = Math.round((seededNoise(i + 41, seed + 11) - 0.5) * 26);
    ctx.fillStyle = `rgba(${Math.max(0, Math.min(255, r + delta))},${Math.max(0, Math.min(255, g + delta))},${Math.max(0, Math.min(255, b + delta))},0.35)`;
    ctx.fillRect(x, y, w, h);

    const bv = Math.max(0, Math.min(255, 128 + delta * 2));
    bctx.fillStyle = `rgba(${bv},${bv},${bv},0.45)`;
    bctx.fillRect(x, y, w, h);
  }

  // Subtle architectural band & vertical rainwater drip streaks under eaves
  const topGrad = ctx.createLinearGradient(0, 0, 0, size);
  topGrad.addColorStop(0, 'rgba(20, 24, 30, 0.24)');
  topGrad.addColorStop(0.14, 'rgba(20, 24, 30, 0.0)');
  topGrad.addColorStop(0.84, 'rgba(30, 26, 20, 0.0)');
  topGrad.addColorStop(1, 'rgba(32, 28, 22, 0.28)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, size, size);

  // Subtle decorative horizontal belt molding line
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(0, Math.round(size * 0.48), size, 3);
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  ctx.fillRect(0, Math.round(size * 0.48) + 3, size, 3);

  // Subtle hairline plaster cracks
  ctx.strokeStyle = 'rgba(30, 28, 25, 0.22)';
  ctx.lineWidth = 1;
  for (let k = 0; k < 5; k++) {
    let cx = seededNoise(k * 19, seed + 99) * size;
    let cy = seededNoise(k * 31, seed + 47) * size;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (seededNoise(k * 10 + s, seed + 17) - 0.5) * 18;
      cy += 6 + seededNoise(k * 10 + s + 5, seed + 23) * 14;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  return {
    map: finishTexture(c, 1, 1, true),
    bumpMap: finishTexture(bc, 1, 1, false),
  };
}

/**
 * Romanian terracotta roof tiles (tigla ceramica) with overlapping tile courses & deep shadow ridges.
 */
export function createRoofTileTextures(baseHex: number, isSlate = false): TexturePair {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const [bc, bctx] = makeCanvas(size, size);

  const col = new THREE.Color(baseHex);
  const r = Math.round(col.r * 255);
  const g = Math.round(col.g * 255);
  const b = Math.round(col.b * 255);

  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, size, size);

  if (isSlate) {
    // Standing-seam metal / corrugated Romanian tabla roof
    const ribs = 12;
    const step = size / ribs;
    for (let i = 0; i < ribs; i++) {
      const x = i * step;
      const g2 = ctx.createLinearGradient(x, 0, x + step, 0);
      g2.addColorStop(0, 'rgba(255,255,255,0.14)');
      g2.addColorStop(0.18, 'rgba(0,0,0,0.04)');
      g2.addColorStop(0.85, 'rgba(0,0,0,0.22)');
      g2.addColorStop(1, 'rgba(255,255,255,0.18)');
      ctx.fillStyle = g2;
      ctx.fillRect(x, 0, step, size);

      bctx.fillStyle = '#d8d8d8';
      bctx.fillRect(x, 0, 3, size);
      bctx.fillStyle = '#383838';
      bctx.fillRect(x + 3, 0, 3, size);
    }
    // Horizontal panel overlaps
    for (let y = 0; y < size; y += 64) {
      ctx.fillStyle = 'rgba(0,0,0,0.26)';
      ctx.fillRect(0, y, size, 3);
      bctx.fillStyle = '#202020';
      bctx.fillRect(0, y, size, 3);
    }
  } else {
    // Terracotta ceramic tiles
    const rows = 8;
    const cols = 8;
    const rh = size / rows;
    const cw = size / cols;
    for (let row = 0; row < rows; row++) {
      const y = row * rh;
      const shift = (row % 2) * (cw * 0.5);
      for (let ci = -1; ci <= cols; ci++) {
        const x = ci * cw + shift;
        const v = Math.round((seededNoise(row * 17 + ci, 81) - 0.5) * 28);
        ctx.fillStyle = `rgb(${Math.max(0, Math.min(255, r + v))},${Math.max(0, Math.min(255, g + v))},${Math.max(0, Math.min(255, b + v))})`;
        ctx.fillRect(x + 1, y + 1, cw - 2, rh - 2);

        // Tile highlight & bottom overlap shadow
        const tg = ctx.createLinearGradient(x, y, x, y + rh);
        tg.addColorStop(0, 'rgba(255,230,200,0.12)');
        tg.addColorStop(0.75, 'rgba(0,0,0,0.0)');
        tg.addColorStop(1, 'rgba(0,0,0,0.42)');
        ctx.fillStyle = tg;
        ctx.fillRect(x, y, cw, rh);

        ctx.strokeStyle = 'rgba(0,0,0,0.34)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, cw, rh);

        bctx.fillStyle = '#c8c8c8';
        bctx.fillRect(x + 2, y + 2, cw - 4, rh - 5);
        bctx.fillStyle = '#222222';
        bctx.fillRect(x, y + rh - 3, cw, 3);
      }
    }
  }

  return {
    map: finishTexture(c, 1, 1, true),
    bumpMap: finishTexture(bc, 1, 1, false),
  };
}

/**
 * Concrete & stone masonry plinth texture (soclu casa).
 */
export function createPlinthTextures(): TexturePair {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const [bc, bctx] = makeCanvas(size, size);

  ctx.fillStyle = '#5c6169';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  const rows = 6;
  const rh = size / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rh;
    const offset = (r % 2) * 32;
    for (let x = -32; x < size + 32; x += 64) {
      const shade = 80 + Math.round(seededNoise(r * 13 + x, 5) * 26);
      ctx.fillStyle = `rgb(${shade},${shade + 3},${shade + 7})`;
      ctx.fillRect(x + offset + 2, y + 2, 60, rh - 4);
      ctx.strokeStyle = 'rgba(25,28,32,0.55)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + offset + 1, y + 1, 62, rh - 2);

      bctx.fillStyle = '#b4b4b4';
      bctx.fillRect(x + offset + 2, y + 2, 60, rh - 4);
      bctx.strokeStyle = '#252525';
      bctx.lineWidth = 3;
      bctx.strokeRect(x + offset, y, 64, rh);
    }
  }

  return {
    map: finishTexture(c, 1, 1, true),
    bumpMap: finishTexture(bc, 1, 1, false),
  };
}

/**
 * Detailed architectural window texture (PVC/wood frame, mullions, curtains, sill & glass reflection).
 */
export function createWindowTexture(mode: 'dark' | 'lit' | 'tv'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 160);

  // Outer stone/plaster recess & white Romanian termopan frame
  ctx.fillStyle = '#2b2f38';
  ctx.fillRect(0, 0, 128, 160);
  ctx.fillStyle = '#dfe3e8';
  ctx.fillRect(6, 6, 116, 140);

  // Glass pane background
  const grad = ctx.createLinearGradient(14, 14, 114, 138);
  if (mode === 'lit') {
    grad.addColorStop(0, '#ffd894');
    grad.addColorStop(0.55, '#f2a54a');
    grad.addColorStop(1, '#b86826');
  } else if (mode === 'tv') {
    grad.addColorStop(0, '#9bd2ff');
    grad.addColorStop(0.6, '#4d82bd');
    grad.addColorStop(1, '#1e3252');
  } else {
    grad.addColorStop(0, '#2a3c52');
    grad.addColorStop(0.5, '#141e2b');
    grad.addColorStop(1, '#0b1018');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(14, 14, 100, 124);

  // Soft interior drapes / curtains along sides
  ctx.fillStyle = mode === 'lit' ? 'rgba(90, 48, 22, 0.35)' : 'rgba(180, 196, 214, 0.14)';
  ctx.fillRect(14, 14, 18, 124);
  ctx.fillRect(96, 14, 18, 124);

  // Subtle diagonal glass specular sheen
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.beginPath();
  ctx.moveTo(22, 14);
  ctx.lineTo(54, 14);
  ctx.lineTo(22, 74);
  ctx.closePath();
  ctx.fill();

  // Inner mullions (central vertical + upper transom bar)
  ctx.fillStyle = '#dfe3e8';
  ctx.fillRect(61, 14, 6, 124);
  ctx.fillRect(14, 52, 100, 6);

  // Exterior concrete windowsill (glaf)
  ctx.fillStyle = '#aeb4bd';
  ctx.fillRect(2, 144, 124, 12);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(2, 155, 124, 5);

  return finishTexture(c, 1, 1, true);
}

/**
 * Detailed weathered Romanian asphalt with mineral aggregate, wear tracks, and tar cracks.
 */
export function createAsphaltTextures(): TexturePair {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const [bc, bctx] = makeCanvas(size, size);

  ctx.fillStyle = '#2a303b';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  // Fine mineral grain speckle
  for (let i = 0; i < 6500; i++) {
    const x = seededNoise(i, 12) * size;
    const y = seededNoise(i + 5, 24) * size;
    const v = 30 + Math.round(seededNoise(i + 9, 36) * 34);
    ctx.fillStyle = `rgb(${v},${v + 3},${v + 8})`;
    ctx.fillRect(x, y, 2, 2);

    const bv = 90 + Math.round(seededNoise(i + 9, 36) * 80);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(x, y, 2, 2);
  }

  // Realistic damp midnight puddles & tire-wear tracks for rich sodium streetlamp reflections
  for (let p = 0; p < 12; p++) {
    const px = seededNoise(p * 19, 44) * size;
    const py = seededNoise(p * 37, 88) * size;
    const rx = 18 + seededNoise(p * 11, 52) * 34;
    const ry = 10 + seededNoise(p * 23, 66) * 20;
    const pg = ctx.createRadialGradient(px, py, 2, px, py, rx);
    pg.addColorStop(0, 'rgba(14, 19, 28, 0.58)');
    pg.addColorStop(0.65, 'rgba(20, 26, 36, 0.28)');
    pg.addColorStop(1, 'rgba(20, 26, 36, 0)');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, seededNoise(p, 91) * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  // Longitudinal lane tire-polish bands
  ctx.fillStyle = 'rgba(18, 22, 30, 0.24)';
  ctx.fillRect(size * 0.18, 0, size * 0.16, size);
  ctx.fillRect(size * 0.66, 0, size * 0.16, size);

  // Subtle tar crack lines
  ctx.strokeStyle = 'rgba(14, 16, 20, 0.65)';
  ctx.lineWidth = 1.5;
  for (let k = 0; k < 4; k++) {
    let x = seededNoise(k, 88) * size;
    let y = 0;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 8; s++) {
      x += (seededNoise(k * 11 + s, 77) - 0.5) * 28;
      y += size / 8;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  return {
    map: finishTexture(c, 1, 1, true),
    bumpMap: finishTexture(bc, 1, 1, false),
  };
}

/**
 * Neutral-luminance organic meadow/soil grain texture that multiplies cleanly with terrain vertex colors.
 */
export function createTerrainDetailTextures(): TexturePair {
  const size = 512;
  const [c, ctx] = makeCanvas(size, size);
  const [bc, bctx] = makeCanvas(size, size);

  ctx.fillStyle = '#cfcfc6';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  // Soft low-frequency organic soil patches (breaks up tiling repetition)
  for (let p = 0; p < 48; p++) {
    const px = seededNoise(p * 13, 41) * size;
    const py = seededNoise(p * 29, 73) * size;
    const r = 24 + seededNoise(p * 7, 19) * 52;
    const dark = p % 2 === 0;
    const grad = ctx.createRadialGradient(px, py, 2, px, py, r);
    grad.addColorStop(0, dark ? 'rgba(135, 138, 122, 0.24)' : 'rgba(230, 228, 214, 0.2)');
    grad.addColorStop(1, 'rgba(180, 180, 170, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(px - r, py - r, r * 2, r * 2);
  }

  // Fine organic grass blades & earth speckles (no blocky Minecraft squares)
  for (let i = 0; i < 14000; i++) {
    const x = seededNoise(i, 301) * size;
    const y = seededNoise(i + 17, 307) * size;
    const shade = 182 + Math.round((seededNoise(i + 29, 311) - 0.5) * 62);
    const len = 3 + (i % 5);
    ctx.fillStyle = `rgb(${shade},${Math.min(255, shade + 7)},${Math.max(0, shade - 9)})`;
    ctx.fillRect(x, y, 1.3, len);

    const bv = 86 + Math.round(seededNoise(i + 29, 311) * 92);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(x, y, 1.5, len);
  }

  return {
    map: finishTexture(c, 1, 1, true),
    bumpMap: finishTexture(bc, 1, 1, false),
  };
}

/**
 * Romanian prefabricated concrete panel fence texture (gard de beton cu placi si stalpi).
 */
export function createConcreteFenceTextures(): TexturePair {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const [bc, bctx] = makeCanvas(size, size);

  ctx.fillStyle = '#9aa0a6';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#909090';
  bctx.fillRect(0, 0, size, size);

  // Horizontal precast panels (4 tiers)
  for (let row = 0; row < 4; row++) {
    const y = row * 64;
    ctx.strokeStyle = 'rgba(35,38,44,0.65)';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, y + 4, size - 20, 56);
    ctx.strokeStyle = 'rgba(240,244,248,0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(14, y + 8, size - 28, 48);

    bctx.strokeStyle = '#252525';
    bctx.lineWidth = 5;
    bctx.strokeRect(10, y + 4, size - 20, 56);
  }

  // Left/right concrete fence posts
  ctx.fillStyle = '#7e848c';
  ctx.fillRect(0, 0, 12, size);
  ctx.fillRect(size - 12, 0, 12, size);

  // Subtle concrete speckle
  for (let i = 0; i < 1600; i++) {
    const x = seededNoise(i, 411) * size;
    const y = seededNoise(i + 7, 419) * size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(20,24,28,0.12)';
    ctx.fillRect(x, y, 2, 2);
  }

  return {
    map: finishTexture(c, 1, 1, true),
    bumpMap: finishTexture(bc, 1, 1, false),
  };
}

/**
 * Weathered horizontal wood planks / timber texture (Forest Ranger Cabin, Bridge Pustnicu, doors, benches).
 */
export function createWoodPlankTextures(baseHex = 0x624834): TexturePair {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const [bc, bctx] = makeCanvas(size, size);

  const col = new THREE.Color(baseHex);
  const r = Math.round(col.r * 255);
  const g = Math.round(col.g * 255);
  const b = Math.round(col.b * 255);

  const planks = 6;
  const ph = size / planks;
  for (let p = 0; p < planks; p++) {
    const y = p * ph;
    const d = Math.round((seededNoise(p, 503) - 0.5) * 26);
    ctx.fillStyle = `rgb(${Math.max(0, Math.min(255, r + d))},${Math.max(0, Math.min(255, g + d))},${Math.max(0, Math.min(255, b + d))})`;
    ctx.fillRect(0, y, size, ph);

    // Wood grain streaks
    for (let s = 0; s < 14; s++) {
      const sy = y + seededNoise(p * 30 + s, 509) * ph;
      ctx.fillStyle = s % 2 === 0 ? 'rgba(20,12,6,0.16)' : 'rgba(255,220,180,0.08)';
      ctx.fillRect(0, sy, size, 1.5);
    }

    // Plank seam
    ctx.fillStyle = 'rgba(15, 10, 6, 0.65)';
    ctx.fillRect(0, y + ph - 2, size, 2);
    bctx.fillStyle = '#9c9c9c';
    bctx.fillRect(0, y, size, ph - 3);
    bctx.fillStyle = '#181818';
    bctx.fillRect(0, y + ph - 3, size, 3);
  }

  return {
    map: finishTexture(c, 1, 1, true),
    bumpMap: finishTexture(bc, 1, 1, false),
  };
}

/**
 * Damp underground sewer brickwork with mortar & dark moisture gradient.
 */
export function createSewerBrickTextures(): TexturePair {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const [bc, bctx] = makeCanvas(size, size);

  ctx.fillStyle = '#2d2824';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#282828';
  bctx.fillRect(0, 0, size, size);

  const rows = 8;
  const rh = size / rows;
  const bw = 64;
  for (let row = 0; row < rows; row++) {
    const y = row * rh;
    const off = (row % 2) * 32;
    for (let x = -32; x < size + 32; x += bw) {
      const n = Math.round((seededNoise(row * 19 + x, 613) - 0.5) * 28);
      ctx.fillStyle = `rgb(${84 + n},${64 + n},${54 + n})`;
      ctx.fillRect(x + off + 2, y + 2, bw - 4, rh - 4);
      bctx.fillStyle = '#c0c0c0';
      bctx.fillRect(x + off + 2, y + 2, bw - 4, rh - 4);
    }
  }
  const wetGrad = ctx.createLinearGradient(0, 0, 0, size);
  wetGrad.addColorStop(0, 'rgba(10,16,14,0.2)');
  wetGrad.addColorStop(0.6, 'rgba(10,16,14,0.0)');
  wetGrad.addColorStop(1, 'rgba(8,22,18,0.58)');
  ctx.fillStyle = wetGrad;
  ctx.fillRect(0, 0, size, size);

  return {
    map: finishTexture(c, 2, 1, true),
    bumpMap: finishTexture(bc, 2, 1, false),
  };
}

/**
 * Oak tree furrowed bark texture.
 */
export function createBarkTextures(): TexturePair {
  const size = 128;
  const [c, ctx] = makeCanvas(size, size);
  const [bc, bctx] = makeCanvas(size, size);

  ctx.fillStyle = '#47392e';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 65; i++) {
    const x = seededNoise(i, 701) * size;
    const w = 2 + seededNoise(i + 3, 709) * 5;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(26,18,12,0.5)' : 'rgba(110,92,76,0.25)';
    ctx.fillRect(x, 0, w, size);
    bctx.fillStyle = i % 2 === 0 ? '#2a2a2a' : '#c8c8c8';
    bctx.fillRect(x, 0, w, size);
  }

  return {
    map: finishTexture(c, 1, 2, true),
    bumpMap: finishTexture(bc, 1, 2, false),
  };
}

/**
 * Soft warm radial sodium streetlamp ground light-pool decal.
 */
export function createLightPoolTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(255, 178, 92, 0.72)');
  g.addColorStop(0.45, 'rgba(255, 146, 56, 0.28)');
  g.addColorStop(1, 'rgba(255, 130, 40, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return finishTexture(c, 1, 1, true);
}

/**
 * Rich varnished Romanian hardwood oak parquet floorboards for interior rooms.
 */
export function createHardwoodFloorTextures(): TexturePair {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const [bc, bctx] = makeCanvas(size, size);

  ctx.fillStyle = '#4e3726';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#787878';
  bctx.fillRect(0, 0, size, size);

  const plankH = 32;
  for (let row = 0; row < size / plankH; row++) {
    const y = row * plankH;
    const shift = (row % 2) * 64;
    for (let x = -64; x < size + 64; x += 128) {
      const n = Math.round((seededNoise(row * 17 + x, 211) - 0.5) * 26);
      ctx.fillStyle = `rgb(${86 + n},${58 + Math.round(n * 0.7)},${38 + Math.round(n * 0.5)})`;
      ctx.fillRect(x + shift + 1, y + 1, 126, plankH - 2);

      // Fine wood grain streaks
      ctx.fillStyle = 'rgba(28, 16, 8, 0.2)';
      for (let g = 0; g < 6; g++) {
        const gy = y + 3 + seededNoise(row * 31 + x + g, 313) * (plankH - 6);
        ctx.fillRect(x + shift + 2, gy, 124, 1.5);
      }
      ctx.strokeStyle = 'rgba(20, 12, 6, 0.65)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + shift, y, 128, plankH);

      bctx.fillStyle = '#b8b8b8';
      bctx.fillRect(x + shift + 2, y + 2, 124, plankH - 4);
      bctx.strokeStyle = '#1e1e1e';
      bctx.lineWidth = 2;
      bctx.strokeRect(x + shift, y, 128, plankH);
    }
  }

  return {
    map: finishTexture(c, 3, 3, true),
    bumpMap: finishTexture(bc, 3, 3, false),
  };
}

/**
 * Vintage Romanian house striped wallpaper with subtle damask diamonds & warm baseboard patina.
 */
export function createWallpaperTexture(baseHex: number, stripeHex: number): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const base = new THREE.Color(baseHex);
  const stripe = new THREE.Color(stripeHex);
  ctx.fillStyle = `#${base.getHexString()}`;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = `#${stripe.getHexString()}`;
  for (let x = 0; x < size; x += 32) {
    ctx.fillRect(x, 0, 12, size);
  }
  // Subtle diamond motif between stripes
  ctx.fillStyle = 'rgba(255, 246, 224, 0.14)';
  for (let y = 16; y < size; y += 32) {
    for (let x = 22; x < size; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, y - 5);
      ctx.lineTo(x + 4, y);
      ctx.lineTo(x, y + 5);
      ctx.lineTo(x - 4, y);
      ctx.closePath();
      ctx.fill();
    }
  }
  // Aged top/bottom ambient shading
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, 'rgba(18, 15, 12, 0.25)');
  grad.addColorStop(0.18, 'rgba(0,0,0,0)');
  grad.addColorStop(0.84, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(22, 16, 10, 0.34)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  return finishTexture(c, 3, 1, true);
}

/**
 * Ornate traditional Romanian woven Persian-style living room carpet (covor romanesc).
 */
export function createRomanianRugTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 192);
  ctx.fillStyle = '#6f1d24';
  ctx.fillRect(0, 0, 256, 192);

  // Outer gold & navy ornamental borders
  ctx.strokeStyle = '#d4a352';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 236, 172);
  ctx.strokeStyle = '#1b2842';
  ctx.lineWidth = 10;
  ctx.strokeRect(22, 22, 212, 148);
  ctx.strokeStyle = '#e8c47a';
  ctx.lineWidth = 3;
  ctx.strokeRect(32, 32, 192, 128);

  // Center diamond medallion
  ctx.fillStyle = '#1b2842';
  ctx.beginPath();
  ctx.moveTo(128, 48);
  ctx.lineTo(184, 96);
  ctx.lineTo(128, 144);
  ctx.lineTo(72, 96);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#d4a352';
  ctx.beginPath();
  ctx.moveTo(128, 66);
  ctx.lineTo(160, 96);
  ctx.lineTo(128, 126);
  ctx.lineTo(96, 96);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#8b242c';
  ctx.beginPath();
  ctx.arc(128, 96, 14, 0, Math.PI * 2);
  ctx.fill();

  // Fringe along left & right edges
  ctx.fillStyle = '#ddd3bf';
  for (let y = 4; y < 188; y += 6) {
    ctx.fillRect(0, y, 5, 3);
    ctx.fillRect(251, y, 5, 3);
  }
  return finishTexture(c, 1, 1, true);
}

/**
 * Framed atmospheric Carpathian moonlit pine landscape painting for Romanian house walls.
 */
export function createFramedPaintingTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(192, 128);
  // Ornate wooden frame
  ctx.fillStyle = '#3d2718';
  ctx.fillRect(0, 0, 192, 128);
  ctx.strokeStyle = '#b88e44';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 176, 112);

  // Moonlit twilight sky over Pustnicu forest
  const sky = ctx.createLinearGradient(0, 12, 0, 92);
  sky.addColorStop(0, '#132038');
  sky.addColorStop(0.55, '#2b4263');
  sky.addColorStop(1, '#587082');
  ctx.fillStyle = sky;
  ctx.fillRect(12, 12, 168, 104);

  // Moon
  ctx.fillStyle = '#f5e8c4';
  ctx.beginPath();
  ctx.arc(138, 36, 11, 0, Math.PI * 2);
  ctx.fill();

  // Distant mountain ridge
  ctx.fillStyle = '#1d2d3d';
  ctx.beginPath();
  ctx.moveTo(12, 84);
  ctx.lineTo(52, 54);
  ctx.lineTo(96, 74);
  ctx.lineTo(142, 48);
  ctx.lineTo(180, 76);
  ctx.lineTo(180, 116);
  ctx.lineTo(12, 116);
  ctx.closePath();
  ctx.fill();

  // Lake reflection + dark pine silhouettes
  ctx.fillStyle = '#29475c';
  ctx.fillRect(12, 86, 168, 30);
  ctx.fillStyle = 'rgba(245, 232, 196, 0.35)';
  ctx.fillRect(130, 88, 16, 24);
  ctx.fillStyle = '#0e1718';
  for (let px = 22; px < 170; px += 18) {
    const h = 22 + (px % 15);
    ctx.beginPath();
    ctx.moveTo(px, 88 - h);
    ctx.lineTo(px + 9, 92);
    ctx.lineTo(px - 9, 92);
    ctx.closePath();
    ctx.fill();
  }
  return finishTexture(c, 1, 1, true);
}

/**
 * Clean checkerboard tile texture for Magazin, Police, Primaria & Licee floors.
 */
export function createCheckeredTileTexture(): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const step = 64;
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      const dark = ((x / step + y / step) % 2) === 0;
      ctx.fillStyle = dark ? '#565d68' : '#787e88';
      ctx.fillRect(x, y, step, step);
      ctx.strokeStyle = 'rgba(20,24,30,0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, step, step);
    }
  }
  return finishTexture(c, 4, 3, true);
}
