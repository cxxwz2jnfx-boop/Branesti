import fs from 'node:fs';
import path from 'node:path';

const OUT_PATH = path.join(process.cwd(), 'src', 'gis', 'data', 'branesti.baked.json');
const USER_AGENT = 'BranestiZileSupravietuite/1.0 (https://localhost; local-osm-bake)';

// Starting estimate (verified via Nominatim & Overpass before finalizing origin)
let originLat = 44.4573;
let originLon = 26.3394;
const HALF_EXTENT_M = 1300; // 2 km core + 300 m forest margin on each side

const OVERPASS_MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

function normalizeDiacritics(str) {
  if (!str || typeof str !== 'string') return '';
  return str
    .replace(/\u015E/g, '\u0218')
    .replace(/\u015F/g, '\u0219')
    .replace(/\u0162/g, '\u021A')
    .replace(/\u0163/g, '\u021B')
    .trim();
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function round1(n) {
  return Math.round(n * 10) / 10;
}

function project(lat, lon, lat0, lon0) {
  const cosLat = Math.cos((lat0 * Math.PI) / 180);
  const x = (lon - lon0) * cosLat * 111320;
  const z = -(lat - lat0) * 110574;
  return [round1(x), round1(z)];
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 60000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} ${res.statusText}`);
    }
    return res;
  } finally {
    clearTimeout(timer);
  }
}

async function resolveNominatim() {
  const url =
    'https://nominatim.openstreetmap.org/search?q=Br%C4%83ne%C8%99ti+Ilfov&format=jsonv2&limit=5';
  console.log('[bake-osm] Querying Nominatim for Brănești, Ilfov...');
  try {
    const res = await fetchWithTimeout(
      url,
      { headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' } },
      25000
    );
    const data = await res.json();
    const match =
      data.find(
        (item) =>
          String(item.display_name || '').toLowerCase().includes('ilfov') &&
          Number(item.lat) > 44.3 &&
          Number(item.lat) < 44.6
      ) || data[0];
    if (match) {
      originLat = Number(match.lat);
      originLon = Number(match.lon);
      console.log(
        `[bake-osm] Nominatim resolved: "${normalizeDiacritics(match.display_name)}" -> (${originLat.toFixed(6)}, ${originLon.toFixed(6)})`
      );
      return {
        resolved: true,
        displayName: normalizeDiacritics(match.display_name),
        lat: originLat,
        lon: originLon,
        osmId: match.osm_id,
        osmType: match.osm_type,
      };
    }
  } catch (err) {
    console.warn(`[bake-osm] Nominatim lookup failed (${err.message}); using initial Ilfov estimate.`);
  }
  return {
    resolved: false,
    displayName: 'Brănești, Ilfov (fallback estimate)',
    lat: originLat,
    lon: originLon,
  };
}

async function queryOverpass(query) {
  let lastErr = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    const mirror = OVERPASS_MIRRORS[attempt % OVERPASS_MIRRORS.length];
    console.log(`[bake-osm] Overpass attempt ${attempt + 1} via ${mirror}...`);
    try {
      const res = await fetchWithTimeout(
        mirror,
        {
          method: 'POST',
          headers: {
            'User-Agent': USER_AGENT,
            'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
          },
          body: 'data=' + encodeURIComponent(query),
        },
        60000
      );
      return await res.json();
    } catch (err) {
      lastErr = err;
      console.warn(`[bake-osm] Attempt ${attempt + 1} failed: ${err.message}`);
      await sleep(2000 * (attempt + 1));
    }
  }
  throw lastErr || new Error('All Overpass mirrors failed');
}

function stitchRings(segments) {
  // Stitch way coordinate chains into closed rings
  const pool = segments.filter((s) => s.length >= 2).map((s) => s.slice());
  const rings = [];
  while (pool.length > 0) {
    let current = pool.shift();
    let changed = true;
    while (changed) {
      changed = false;
      const first = current[0];
      const last = current[current.length - 1];
      if (first[0] === last[0] && first[1] === last[1] && current.length >= 4) {
        break;
      }
      for (let i = 0; i < pool.length; i++) {
        const seg = pool[i];
        const sFirst = seg[0];
        const sLast = seg[seg.length - 1];
        if (last[0] === sFirst[0] && last[1] === sFirst[1]) {
          current = current.concat(seg.slice(1));
          pool.splice(i, 1);
          changed = true;
          break;
        } else if (last[0] === sLast[0] && last[1] === sLast[1]) {
          current = current.concat(seg.slice(0, -1).reverse());
          pool.splice(i, 1);
          changed = true;
          break;
        } else if (first[0] === sLast[0] && first[1] === sLast[1]) {
          current = seg.slice(0, -1).concat(current);
          pool.splice(i, 1);
          changed = true;
          break;
        } else if (first[0] === sFirst[0] && first[1] === sFirst[1]) {
          current = seg.slice(1).reverse().concat(current);
          pool.splice(i, 1);
          changed = true;
          break;
        }
      }
    }
    if (current.length >= 3) {
      rings.push(current);
    }
  }
  return rings;
}

function isInsideWindow(pts, margin = 150) {
  const limit = HALF_EXTENT_M + margin;
  return pts.some(([x, z]) => Math.abs(x) <= limit && Math.abs(z) <= limit);
}

function centroidOf(pts) {
  let sx = 0;
  let sz = 0;
  for (const [x, z] of pts) {
    sx += x;
    sz += z;
  }
  return [round1(sx / pts.length), round1(sz / pts.length)];
}

async function main() {
  const nominatimInfo = await resolveNominatim();
  await sleep(1100);

  // Build generous bounding box (~3.4 km x 3.4 km) so after re-centering on Primaria Branesti
  // all four quadrants out to +/-1300 m are completely covered (including northern Padurea Branesti & southern lake).
  const queryCenterLat = Math.max(originLat, 44.461);
  const dLat = 1750 / 110574;
  const dLon = 1750 / (Math.cos((queryCenterLat * Math.PI) / 180) * 111320);
  const south = Number((queryCenterLat - dLat).toFixed(5));
  const west = Number((originLon - dLon).toFixed(5));
  const north = Number((queryCenterLat + dLat).toFixed(5));
  const east = Number((originLon + dLon).toFixed(5));
  const bboxStr = `${south},${west},${north},${east}`;

  console.log(`[bake-osm] Querying Overpass bbox [${bboxStr}]...`);

  const query = `
[out:json][timeout:55];
(
  way["highway"](${bboxStr});
  way["railway"](${bboxStr});
  node["railway"~"level_crossing|halt|station"](${bboxStr});
  way["building"](${bboxStr});
  relation["building"]["type"="multipolygon"](${bboxStr});
  way["natural"~"water|wood"](${bboxStr});
  relation["natural"~"water|wood"](${bboxStr});
  way["waterway"](${bboxStr});
  way["landuse"~"forest|residential|farmland|meadow|cemetery|industrial|reservoir"](${bboxStr});
  relation["landuse"~"forest|cemetery|reservoir"](${bboxStr});
  way["leisure"~"park|pitch|playground"](${bboxStr});
  node["amenity"~"school|townhall|police|place_of_worship|fuel|pharmacy|restaurant|cafe|bar"](${bboxStr});
  way["amenity"~"school|townhall|police|place_of_worship|fuel|pharmacy|restaurant|cafe|bar"](${bboxStr});
  node["shop"](${bboxStr});
  way["shop"](${bboxStr});
  node["man_made"~"manhole|street_lamp|utility_pole"](${bboxStr});
  node["highway"~"bus_stop|crossing|street_lamp|traffic_signals"](${bboxStr});
  way["barrier"~"fence|wall|gate"](${bboxStr});
  way["power"~"line|minor_line"](${bboxStr});
  node["power"~"pole|tower"](${bboxStr});
);
out body;
>;
out skel qt;
`;

  const raw = await queryOverpass(query);
  const elements = raw.elements || [];
  console.log(`[bake-osm] Received ${elements.length} OSM elements.`);

  const nodeMap = new Map();
  const wayMap = new Map();

  for (const el of elements) {
    if (el.type === 'node') {
      nodeMap.set(el.id, el);
    } else if (el.type === 'way') {
      wayMap.set(el.id, el);
    }
  }

  // Try to re-center origin on the real Primaria Branesti if present in OSM data
  let townhallCenter = null;
  for (const el of elements) {
    const tags = el.tags || {};
    const nm = normalizeDiacritics(tags.name || '').toLowerCase();
    if (
      tags.amenity === 'townhall' ||
      (nm.includes('primăria') && nm.includes('brănești'))
    ) {
      if (el.type === 'node') {
        townhallCenter = { lat: el.lat, lon: el.lon, name: normalizeDiacritics(tags.name || 'Primăria Brănești') };
        break;
      } else if (el.type === 'way' && el.nodes && el.nodes.length > 0) {
        let slat = 0;
        let slon = 0;
        let cnt = 0;
        for (const nid of el.nodes) {
          const n = nodeMap.get(nid);
          if (n) {
            slat += n.lat;
            slon += n.lon;
            cnt++;
          }
        }
        if (cnt > 0) {
          townhallCenter = {
            lat: slat / cnt,
            lon: slon / cnt,
            name: normalizeDiacritics(tags.name || 'Primăria Brănești'),
          };
          break;
        }
      }
    }
  }

  if (townhallCenter) {
    originLat = Number(townhallCenter.lat.toFixed(6));
    originLon = Number(townhallCenter.lon.toFixed(6));
    console.log(
      `[bake-osm] Re-centered origin on real "${townhallCenter.name}": (${originLat}, ${originLon})`
    );
  } else {
    console.log(
      `[bake-osm] Primăria node/way not explicitly tagged; keeping Nominatim center (${originLat}, ${originLon})`
    );
  }

  function wayToCoords(way) {
    if (!way || !way.nodes) return [];
    const pts = [];
    for (const nid of way.nodes) {
      const n = nodeMap.get(nid);
      if (n) {
        pts.push(project(n.lat, n.lon, originLat, originLon));
      }
    }
    return pts;
  }

  const roads = [];
  const railways = [];
  const buildings = [];
  const water = [];
  const waterways = [];
  const forests = [];
  const landuses = [];
  const pois = [];
  const streetNodes = [];
  const barriers = [];
  const powerLines = [];

  const relBuildingWayIds = new Set();

  // First process relations (multipolygons for buildings, water, forests, landuse)
  for (const el of elements) {
    if (el.type !== 'relation' || !el.tags) continue;
    const tags = el.tags;
    const outerSegs = [];
    const innerSegs = [];
    for (const m of el.members || []) {
      if (m.type !== 'way') continue;
      const w = wayMap.get(m.ref);
      if (!w) continue;
      const coords = wayToCoords(w);
      if (coords.length < 2) continue;
      if (m.role === 'inner') innerSegs.push(coords);
      else outerSegs.push(coords);
      if (tags.building) relBuildingWayIds.add(w.id);
    }
    const outers = stitchRings(outerSegs);
    const inners = stitchRings(innerSegs);
    if (outers.length === 0) continue;

    if (tags.building) {
      for (const outer of outers) {
        if (!isInsideWindow(outer)) continue;
        buildings.push({
          id: el.id,
          outer,
          holes: inners.length > 0 ? inners : undefined,
          levels: tags['building:levels'] ? Number(tags['building:levels']) || undefined : undefined,
          height: tags.height ? parseFloat(tags.height) || undefined : undefined,
          roofShape: tags['roof:shape'] || undefined,
          name: normalizeDiacritics(tags.name) || undefined,
          kind: tags.amenity || tags.shop || tags.building || 'yes',
        });
      }
    } else if (tags.natural === 'water' || tags.landuse === 'reservoir') {
      for (const outer of outers) {
        if (!isInsideWindow(outer, 300)) continue;
        water.push({
          id: el.id,
          outer,
          holes: inners.length > 0 ? inners : undefined,
          name: normalizeDiacritics(tags.name) || undefined,
        });
      }
    } else if (tags.natural === 'wood' || tags.landuse === 'forest') {
      for (const outer of outers) {
        if (!isInsideWindow(outer, 300)) continue;
        forests.push({
          id: el.id,
          outer,
          holes: inners.length > 0 ? inners : undefined,
          name: normalizeDiacritics(tags.name) || undefined,
        });
      }
    } else if (tags.landuse === 'cemetery') {
      for (const outer of outers) {
        if (!isInsideWindow(outer)) continue;
        landuses.push({
          id: el.id,
          kind: 'cemetery',
          outer,
          name: normalizeDiacritics(tags.name) || undefined,
        });
      }
    }
  }

  // Process ways
  for (const el of elements) {
    if (el.type !== 'way' || !el.tags) continue;
    const tags = el.tags;
    const pts = wayToCoords(el);
    if (pts.length < 2) continue;

    if (tags.highway) {
      if (!isInsideWindow(pts, 100)) continue;
      roads.push({
        id: el.id,
        cls: tags.highway,
        pts,
        name: normalizeDiacritics(tags.name) || undefined,
        ref: normalizeDiacritics(tags.ref) || undefined,
        oneway: tags.oneway === 'yes' ? true : undefined,
        lanes: tags.lanes ? Number(tags.lanes) || undefined : undefined,
        maxspeed: tags.maxspeed ? parseInt(tags.maxspeed, 10) || undefined : undefined,
        surface: tags.surface || undefined,
        bridge: tags.bridge && tags.bridge !== 'no' ? true : undefined,
        tunnel: tags.tunnel && tags.tunnel !== 'no' ? true : undefined,
      });
    }

    if (tags.railway === 'rail' || tags.railway === 'preserved' || tags.railway === 'narrow_gauge') {
      if (isInsideWindow(pts, 200)) {
        railways.push({
          id: el.id,
          cls: tags.railway,
          pts,
          name: normalizeDiacritics(tags.name) || undefined,
          bridge: tags.bridge && tags.bridge !== 'no' ? true : undefined,
        });
      }
    }

    if (tags.building && !relBuildingWayIds.has(el.id) && pts.length >= 4) {
      if (isInsideWindow(pts, 50)) {
        buildings.push({
          id: el.id,
          outer: pts,
          levels: tags['building:levels'] ? Number(tags['building:levels']) || undefined : undefined,
          height: tags.height ? parseFloat(tags.height) || undefined : undefined,
          roofShape: tags['roof:shape'] || undefined,
          name: normalizeDiacritics(tags.name) || undefined,
          kind: tags.amenity || tags.shop || tags.building || 'yes',
        });
      }
    }

    if ((tags.natural === 'water' || tags.landuse === 'reservoir') && pts.length >= 4) {
      if (isInsideWindow(pts, 300)) {
        water.push({
          id: el.id,
          outer: pts,
          name: normalizeDiacritics(tags.name) || undefined,
        });
      }
    } else if (tags.waterway) {
      if (isInsideWindow(pts, 200)) {
        waterways.push({
          id: el.id,
          cls: tags.waterway,
          pts,
          name: normalizeDiacritics(tags.name) || undefined,
        });
      }
    }

    if ((tags.natural === 'wood' || tags.landuse === 'forest') && pts.length >= 4) {
      if (isInsideWindow(pts, 300)) {
        forests.push({
          id: el.id,
          outer: pts,
          name: normalizeDiacritics(tags.name) || undefined,
        });
      }
    }

    if (
      (tags.landuse &&
        ['residential', 'farmland', 'meadow', 'cemetery', 'industrial'].includes(tags.landuse)) ||
      (tags.leisure && ['park', 'pitch', 'playground'].includes(tags.leisure))
    ) {
      if (pts.length >= 4 && isInsideWindow(pts, 100)) {
        landuses.push({
          id: el.id,
          kind: tags.leisure || tags.landuse,
          outer: pts,
          name: normalizeDiacritics(tags.name) || undefined,
        });
      }
    }

    if (tags.amenity || tags.shop || (tags.leisure && ['park', 'pitch', 'playground'].includes(tags.leisure))) {
      if (isInsideWindow(pts, 50)) {
        const [cx, cz] = centroidOf(pts);
        pois.push({
          id: el.id,
          x: cx,
          z: cz,
          category: tags.amenity ? 'amenity' : tags.shop ? 'shop' : 'leisure',
          kind: tags.amenity || tags.shop || tags.leisure,
          name: normalizeDiacritics(tags.name) || undefined,
        });
      }
    }

    if (tags.barrier && ['fence', 'wall', 'gate'].includes(tags.barrier)) {
      if (isInsideWindow(pts, 50)) {
        barriers.push({
          id: el.id,
          kind: tags.barrier,
          pts,
        });
      }
    }

    if (tags.power && ['line', 'minor_line'].includes(tags.power)) {
      if (isInsideWindow(pts, 100)) {
        powerLines.push({
          id: el.id,
          kind: tags.power,
          pts,
        });
      }
    }
  }

  // Process tagged nodes
  for (const el of elements) {
    if (el.type !== 'node' || !el.tags) continue;
    const tags = el.tags;
    const [x, z] = project(el.lat, el.lon, originLat, originLon);
    if (Math.abs(x) > HALF_EXTENT_M + 100 || Math.abs(z) > HALF_EXTENT_M + 100) continue;

    if (tags.amenity || tags.shop || (tags.railway && ['level_crossing', 'halt', 'station'].includes(tags.railway))) {
      pois.push({
        id: el.id,
        x,
        z,
        category: tags.railway ? 'railway' : tags.amenity ? 'amenity' : 'shop',
        kind: tags.railway || tags.amenity || tags.shop,
        name: normalizeDiacritics(tags.name) || undefined,
      });
    }

    if (
      (tags.man_made && ['manhole', 'street_lamp', 'utility_pole'].includes(tags.man_made)) ||
      (tags.highway && ['bus_stop', 'crossing', 'street_lamp', 'traffic_signals'].includes(tags.highway)) ||
      (tags.power && ['pole', 'tower'].includes(tags.power))
    ) {
      streetNodes.push({
        id: el.id,
        x,
        z,
        kind: tags.man_made || tags.highway || `power_${tags.power}`,
        name: normalizeDiacritics(tags.name) || undefined,
      });
    }
  }

  // Collect unique real street names for verification
  const streetNames = Array.from(
    new Set(roads.map((r) => r.name).filter((n) => n && n.length > 0))
  ).sort((a, b) => a.localeCompare(b, 'ro'));

  const output = {
    meta: {
      source: 'OpenStreetMap (Overpass + Nominatim)',
      bakedAt: new Date().toISOString(),
      nominatim: nominatimInfo,
      origin: {
        lat: originLat,
        lon: originLon,
        anchoredOn: townhallCenter ? townhallCenter.name : 'Nominatim settlement center',
      },
      bbox: { south, west, north, east },
      halfExtentMeters: HALF_EXTENT_M,
      counts: {
        roads: roads.length,
        namedStreets: streetNames.length,
        railways: railways.length,
        buildings: buildings.length,
        water: water.length,
        waterways: waterways.length,
        forests: forests.length,
        landuses: landuses.length,
        pois: pois.length,
        streetNodes: streetNodes.length,
        barriers: barriers.length,
        powerLines: powerLines.length,
      },
      sampleStreets: streetNames.slice(0, 40),
    },
    roads,
    railways,
    buildings,
    water,
    waterways,
    forests,
    landuses,
    pois,
    streetNodes,
    barriers,
    powerLines,
  };

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  const json = JSON.stringify(output);
  fs.writeFileSync(OUT_PATH, json, 'utf8');
  const sizeMB = (Buffer.byteLength(json, 'utf8') / (1024 * 1024)).toFixed(2);
  console.log(`[bake-osm] Wrote ${OUT_PATH} (${sizeMB} MB)`);
  console.log('[bake-osm] Counts:', output.meta.counts);
  console.log('[bake-osm] Sample real street names:', output.meta.sampleStreets.slice(0, 15));
}

main().catch((err) => {
  console.error('[bake-osm] FATAL:', err);
  process.exit(1);
});
