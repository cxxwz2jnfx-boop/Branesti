/**
 * Grim Eastern-European Survival-Horror Art Direction Palette (Branesti Quarantine).
 * Muted damp late-autumn colors, wet charcoal asphalt, weathered desaturated stucco,
 * oppressive Carpathian overcast mist by day and pitch-black sodium dread by night.
 */
export const PALETTE = {
  // Ground & damp autumn vegetation
  grassCL1: 0x3b4430,
  grassCL6: 0x262f2a,
  asphalt: 0x1a1f27,
  roadMarkings: 0xbcb8ac,
  curb: 0x6c7076,
  gravel: 0x766f60,
  forestDirt: 0x453b2f,
  mudBank: 0x2f2922,

  // Weathered Romanian commune architecture (gritty, desaturated, damp)
  stuccoWalls: [0xbeb6aa, 0xb29e84, 0x8f5b4a, 0xa2aab2, 0x7f8a7c] as const,
  plinth: 0x434850,
  roofSlate: 0x22262e,
  roofTile: 0x623026,
  windowDark: 0x111820,
  windowLit: 0xffa64d,
  windowTvBlue: 0x5c90c2,
  concreteFence: 0x7a8086,
  metalGate: 0x2f3a44,
  woodTimber: 0x473426,
  rustSteel: 0x593428,

  // Lighting & accents
  sodiumLamp: 0xff9230,
  shopFluorescent: 0xcbe0c4,
  flashlightWarm: 0xfff0d4,
  policeNavy: 0x16233d,
  policeWhite: 0xd0d6de,
  strobeRed: 0xff2030,
  strobeBlue: 0x2f6bff,
  irGreen: 0x7dffb0,
  lakeWater: 0x122a2e,

  // Brooding autumn/dead forest foliage
  foliageDark: 0x17211a,
  foliageMid: 0x252d1f,
  foliageLight: 0x3c3525,
  barkOak: 0x332922,

  // Entities
  smilerPale: 0xd4ccbc,
  smilerVoid: 0x040507,
  pandarBody: 0x151816,
  pandarLantern: 0xff9230,
  revenantBody: 0x565a4a,
  ieleIce: 0x8ecad9,
  pricoliciFur: 0x1b1920,

  // Vehicle (weathered Romanian hatchback IF 07 BRN)
  carBody: 0x788490,
  carGlass: 0x151e28,
  carTire: 0x14161a,

  // Oppressive overcast sky & quarantine horror atmosphere
  bgDeepNight: 0x06080c,
  skyDayTop: 0x323d48,       // Heavy overcast Carpathian slate storm sky (eerie even at noon)
  skyDayHorizon: 0x6b7680,   // Cold Silent-Hill gray-blue quarantine mist
  skyDuskTop: 0x181524,      // Bruised twilight storm violet
  skyDuskHorizon: 0x7a3e2c,  // Ominous rust-amber horizon
  skyNightTop: 0x05080f,
  skyNightHorizon: 0x121a26,
  skyDawnTop: 0x1d2633,
  skyDawnHorizon: 0x78695d,
  redFogTint: 0x451218,
} as const;
