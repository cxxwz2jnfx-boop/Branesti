import { CONSTANTS } from '../config/Constants';

/**
 * Deterministic seeded PRNG (Mulberry32) so worlds, loot, weather and QA runs are reproducible.
 */
export class SeededRandom {
  private state: number;

  constructor(seed: number = CONSTANTS.WORLD.DEFAULT_SEED) {
    this.state = seed >>> 0;
  }

  public next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  public range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  public int(min: number, maxInclusive: number): number {
    return Math.floor(this.range(min, maxInclusive + 1));
  }

  public pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }

  public chance(probability: number): boolean {
    return this.next() < probability;
  }

  public fork(salt: number): SeededRandom {
    return new SeededRandom((this.state ^ Math.imul(salt, 2654435761)) >>> 0);
  }
}

export function hash2D(x: number, z: number, seed = 1337): number {
  let h = Math.imul(Math.floor(x * 374761393), 668265263) ^ Math.imul(Math.floor(z * 668265263), 374761393) ^ seed;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
