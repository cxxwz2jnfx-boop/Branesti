import type { QualityPresetId } from '../config/Constants';

export interface BenchmarkResult {
  avgFps: number;
  minFps: number;
  recommendedPreset: Exclude<QualityPresetId, 'custom'>;
  timestamp: number;
}

const BENCH_KEY = 'branesti_benchmark_v1';

/**
 * 5-Second Automatic First-Run GPU Benchmark (Phase 7.1):
 * Samples live frame timings over 5 s and proposes an appropriate quality preset
 * (Scazut / Mediu / Ridicat / Ultra) without blocking menus or QA automation.
 */
export class AutoBenchmark {
  private running = false;
  private elapsed = 0;
  private frameTimes: number[] = [];
  private onDone: ((res: BenchmarkResult) => void) | null = null;

  public static hasCompleted(): boolean {
    try {
      return Boolean(window.localStorage.getItem(BENCH_KEY));
    } catch {
      return true;
    }
  }

  public static classify(avgFps: number): Exclude<QualityPresetId, 'custom'> {
    if (avgFps >= 68) return 'ultra';
    if (avgFps >= 52) return 'high';
    if (avgFps >= 36) return 'medium';
    return 'low';
  }

  public get isRunning(): boolean {
    return this.running;
  }

  public start(onComplete: (res: BenchmarkResult) => void): void {
    this.running = true;
    this.elapsed = 0;
    this.frameTimes = [];
    this.onDone = onComplete;
  }

  public cancel(): void {
    this.running = false;
    this.onDone = null;
  }

  public tick(dtSec: number): void {
    if (!this.running) return;
    const clamped = Math.max(0.004, Math.min(0.25, dtSec));
    this.elapsed += clamped;
    this.frameTimes.push(clamped);

    if (this.elapsed >= 5.0) {
      this.running = false;
      const sum = this.frameTimes.reduce((a, b) => a + b, 0);
      const avgDt = sum / Math.max(1, this.frameTimes.length);
      const maxDt = Math.max(...this.frameTimes);
      const avgFps = Math.round(1 / Math.max(0.004, avgDt));
      const minFps = Math.round(1 / Math.max(0.004, maxDt));
      const res: BenchmarkResult = {
        avgFps,
        minFps,
        recommendedPreset: AutoBenchmark.classify(avgFps),
        timestamp: Date.now(),
      };
      try {
        window.localStorage.setItem(BENCH_KEY, JSON.stringify(res));
      } catch {
        // Ignore storage restrictions
      }
      const cb = this.onDone;
      this.onDone = null;
      cb?.(res);
    }
  }
}
