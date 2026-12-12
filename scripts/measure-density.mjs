import fs from 'node:fs';
import path from 'node:path';

const data = JSON.parse(fs.readFileSync(path.resolve('src/gis/data/branesti.baked.json'), 'utf8'));

function warpBranestiPoint(rawX, rawZ) {
  const r = Math.hypot(rawX, rawZ);
  if (r < 1e-4) return [0, 0];
  const innerLimit = 720;
  const innerScale = 0.39;
  const rOut = r <= innerLimit ? r * innerScale : innerLimit * innerScale + 240 * Math.tanh((r - innerLimit) / 860);
  const f = rOut / r;
  return [rawX * f, rawZ * f];
}

function bearingDeg(ax, az, bx, bz) {
  return ((Math.atan2(bx - ax, -(bz - az)) * 180) / Math.PI + 360) % 360;
}

function angleDiff(a, b) {
  let d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

// Measure raw vs warped landmark positions, distances, and compass bearings
const rawPois = data.pois || [];
const findPoi = (pred) => rawPois.find(pred);
const rawLandmarks = {
  primarie: (() => {
    const p = findPoi((x) => x.kind === 'townhall' || (x.name || '').toLowerCase().includes('primaria'));
    return p ? [p.x, p.z] : [0, 0];
  })(),
  politie: (() => {
    const p = findPoi((x) => x.kind === 'police');
    return p ? [p.x, p.z] : [162, -24];
  })(),
  parc: (() => {
    const p = findPoi((x) => (x.kind === 'playground' || x.kind === 'park') && x.x < -300 && x.x > -850 && Math.abs(x.z) < 250);
    return p ? [p.x, p.z] : [-548, 72];
  })(),
  magazin: (() => {
    const p = findPoi((x) => (x.name || '').toLowerCase().includes('magazin mixt') && x.x < -250);
    return p ? [p.x, p.z] : [-514, 141];
  })(),
  licee: (() => {
    const p = findPoi((x) => (x.name || '').toLowerCase().includes('silvic') || (x.name || '').toLowerCase().includes('liceu'));
    return p ? [p.x + 25, p.z + 50] : [-595, 185];
  })(),
  halta: (() => {
    const p = findPoi((x) => x.kind === 'halt' || x.kind === 'station' || (x.name || '').toLowerCase().includes('branesti sat'));
    return p ? [p.x, p.z] : [2.6, 435.2];
  })(),
  pod: [-818, 560],
  canton: [-980, 535],
  biserica: (() => {
    const p = findPoi((x) => x.kind === 'place_of_worship' && x.x > -200);
    return p ? [p.x, p.z] : [207.5, 804.4];
  })(),
};

const warpedLandmarks = {};
for (const [k, [rx, rz]] of Object.entries(rawLandmarks)) {
  warpedLandmarks[k] = warpBranestiPoint(rx, rz);
}

const pairs = [
  ['parc', 'primarie'],
  ['parc', 'licee'],
  ['parc', 'pod'],
  ['primarie', 'halta'],
  ['primarie', 'biserica'],
  ['halta', 'biserica'],
  ['licee', 'pod'],
  ['pod', 'canton'],
];

const pairReport = pairs.map(([a, b]) => {
  const [rax, raz] = rawLandmarks[a];
  const [rbx, rbz] = rawLandmarks[b];
  const [wax, waz] = warpedLandmarks[a];
  const [wbx, wbz] = warpedLandmarks[b];
  const distM = Math.hypot(wbx - wax, wbz - waz);
  const rawBrg = bearingDeg(rax, raz, rbx, rbz);
  const warpBrg = bearingDeg(wax, waz, wbx, wbz);
  const brgErr = angleDiff(rawBrg, warpBrg);
  return { pair: `${a} <-> ${b}`, distM: +distM.toFixed(1), brgErrDeg: +brgErr.toFixed(1) };
});

// Check core bounding area & walk time across playable settlement
const xs = Object.values(warpedLandmarks).map((p) => p[0]);
const zs = Object.values(warpedLandmarks).map((p) => p[1]);
const spanX = Math.max(...xs) - Math.min(...xs) + 120;
const spanZ = Math.max(...zs) - Math.min(...zs) + 120;
const coreAreaKm2 = (spanX * spanZ) / 1e6;
const crossWalkMin = Math.hypot(spanX * 0.72, spanZ * 0.72) / 3.4 / 60;

// Estimate warped building density from OSM + DN3 frontage
const dn3Roads = (data.roads || []).filter((r) => r.cls === 'primary' || r.ref === 'DN3');
const dn3Pts = [];
for (const r of dn3Roads) {
  for (const [rx, rz] of r.pts) {
    const [wx, wz] = warpBranestiPoint(rx, rz);
    if (Math.abs(wx) <= 320 && Math.abs(wz) <= 320) dn3Pts.push([wx, wz]);
  }
}

const bldgs = (data.buildings || [])
  .map((b) => {
    const pts = b.outer || [];
    if (pts.length < 3) return null;
    let rcx = 0, rcz = 0;
    for (const [px, pz] of pts) { rcx += px; rcz += pz; }
    rcx /= pts.length; rcz /= pts.length;
    const [cx, cz] = warpBranestiPoint(rcx, rcz);
    if (Math.abs(cx) > 362 || Math.abs(cz) > 362) return null;
    return { cx, cz };
  })
  .filter(Boolean);

let dn3Covered = 0;
for (const [px, pz] of dn3Pts) {
  if (bldgs.some((b) => Math.hypot(b.cx - px, b.cz - pz) < 28)) dn3Covered++;
}
const dn3FrontagePct = dn3Pts.length ? (dn3Covered / dn3Pts.length) * 100 : 0;

// Buildings per 120m along DN3
const bldgsPer120m = [];
for (let x = -280; x <= 160; x += 120) {
  const cnt = bldgs.filter((b) => b.cx >= x && b.cx < x + 120 && Math.abs(b.cz + b.cx * 0.14) < 42).length;
  bldgsPer120m.push(cnt);
}

const report = {
  coreAreaKm2: +coreAreaKm2.toFixed(3),
  coreAreaPass: coreAreaKm2 <= 0.6,
  crossTownWalkMin: +crossWalkMin.toFixed(2),
  walkTimePass: crossWalkMin <= 3.0,
  maxBearingErrorDeg: Math.max(...pairReport.map((p) => p.brgErrDeg)),
  bearingPass: pairReport.every((p) => p.brgErrDeg <= 15),
  dn3FrontagePct: +dn3FrontagePct.toFixed(1),
  frontagePass: dn3FrontagePct >= 55,
  minBldgsPer120m: Math.min(...bldgsPer120m),
  bldgsPer120mPass: Math.min(...bldgsPer120m) >= 10,
  pairReport,
};

console.log(JSON.stringify(report, null, 2));
if (!report.coreAreaPass || !report.walkTimePass || !report.bearingPass || !report.frontagePass || !report.bldgsPer120mPass) {
  process.exitCode = 1;
}
