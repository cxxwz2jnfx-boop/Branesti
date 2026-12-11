import fs from 'node:fs';
import path from 'node:path';

const OSM_PATH = path.join(process.cwd(), 'src', 'gis', 'data', 'branesti.baked.json');
const OUT_PATH = path.join(process.cwd(), 'src', 'gis', 'data', 'elevation.baked.json');
const USER_AGENT = 'BranestiZileSupravietuite/1.0 (local-elevation-bake)';

// 30 x 30 grid (900 points, 9 polite batches of 100 coordinates) - smooth bilinear interpolation over Ilfov relief
const GRID_SIZE = 30;

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchBatch(lats, lons) {
  const url = `https://api.open-meteo.com/v1/elevation?latitude=${lats.join(',')}&longitude=${lons.join(',')}`;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 20000);
      const res = await fetch(url, {
        headers: { 'User-Agent': USER_AGENT },
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (res.status === 429) {
        await sleep(2500 * (attempt + 1));
        continue;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (Array.isArray(json.elevation) && json.elevation.length === lats.length) {
        return json.elevation.map((v) => (Number.isFinite(v) ? Number(v.toFixed(2)) : 65));
      }
      throw new Error('Unexpected response shape');
    } catch (err) {
      console.warn(`[bake-elevation] Batch attempt ${attempt + 1} failed: ${err.message}`);
      await sleep(1500 * (attempt + 1));
    }
  }
  throw new Error('Failed to fetch elevation batch after retries');
}

async function main() {
  let lat0 = 44.4573;
  let lon0 = 26.3394;
  let halfExtent = 1300;

  if (fs.existsSync(OSM_PATH)) {
    const osm = JSON.parse(fs.readFileSync(OSM_PATH, 'utf8'));
    if (osm.meta?.origin) {
      lat0 = osm.meta.origin.lat;
      lon0 = osm.meta.origin.lon;
    }
    if (osm.meta?.halfExtentMeters) {
      halfExtent = osm.meta.halfExtentMeters;
    }
  }

  const cosLat = Math.cos((lat0 * Math.PI) / 180);
  const coords = [];
  for (let iz = 0; iz < GRID_SIZE; iz++) {
    const tz = iz / (GRID_SIZE - 1);
    const z = -halfExtent + tz * (2 * halfExtent);
    const lat = lat0 - z / 110574;
    for (let ix = 0; ix < GRID_SIZE; ix++) {
      const tx = ix / (GRID_SIZE - 1);
      const x = -halfExtent + tx * (2 * halfExtent);
      const lon = lon0 + x / (cosLat * 111320);
      coords.push({ lat: Number(lat.toFixed(6)), lon: Number(lon.toFixed(6)) });
    }
  }

  console.log(
    `[bake-elevation] Sampling ${GRID_SIZE}x${GRID_SIZE} (${coords.length} pts) around (${lat0}, ${lon0}) ±${halfExtent}m...`
  );

  const heights = [];
  let succeeded = true;
  const BATCH = 100;
  for (let i = 0; i < coords.length; i += BATCH) {
    const slice = coords.slice(i, i + BATCH);
    try {
      const batchRes = await fetchBatch(
        slice.map((c) => c.lat),
        slice.map((c) => c.lon)
      );
      heights.push(...batchRes);
      if ((i / BATCH) % 6 === 0) {
        console.log(`[bake-elevation] Progress: ${Math.min(i + BATCH, coords.length)}/${coords.length}`);
      }
      await sleep(1100);
    } catch (err) {
      console.warn(`[bake-elevation] Open-Meteo failed (${err.message}); falling back to authored elevation only.`);
      succeeded = false;
      break;
    }
  }

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });

  if (!succeeded || heights.length !== coords.length) {
    const fallbackOut = {
      meta: {
        source: 'authored-fallback',
        bakedAt: new Date().toISOString(),
        origin: { lat: lat0, lon: lon0 },
        halfExtentMeters: halfExtent,
        gridSize: 0,
        minMeters: 0,
        maxMeters: 0,
      },
      heights: [],
    };
    fs.writeFileSync(OUT_PATH, JSON.stringify(fallbackOut), 'utf8');
    console.log(`[bake-elevation] Wrote authored-fallback marker to ${OUT_PATH}`);
    return;
  }

  let minM = Infinity;
  let maxM = -Infinity;
  for (const h of heights) {
    if (h < minM) minM = h;
    if (h > maxM) maxM = h;
  }

  const out = {
    meta: {
      source: 'Open-Meteo Elevation API (Copernicus DEM)',
      bakedAt: new Date().toISOString(),
      origin: { lat: lat0, lon: lon0 },
      halfExtentMeters: halfExtent,
      gridSize: GRID_SIZE,
      minMeters: Number(minM.toFixed(2)),
      maxMeters: Number(maxM.toFixed(2)),
    },
    heights,
  };

  fs.writeFileSync(OUT_PATH, JSON.stringify(out), 'utf8');
  console.log(
    `[bake-elevation] Wrote ${OUT_PATH} (min=${out.meta.minMeters}m, max=${out.meta.maxMeters}m, span=${(maxM - minM).toFixed(2)}m)`
  );
}

main().catch((err) => {
  console.error('[bake-elevation] FATAL:', err);
  process.exit(1);
});
