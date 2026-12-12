import type { NavGrid } from '../../world/NavGrid';

/**
 * Throttled A* path steering helper built on NavGrid.findPath().
 * Keeps per-frame CPU overhead near zero while guiding creatures and Police around
 * Branesti houses, fences, and Lake Pustnicu water cells.
 */
export class PathFollower {
  public waypoints: [number, number][] = [];
  private cursor = 0;
  private repathTimer = 0;
  private lastGoalX = Infinity;
  private lastGoalZ = Infinity;

  public reset(): void {
    this.waypoints = [];
    this.cursor = 0;
    this.repathTimer = 0;
    this.lastGoalX = Infinity;
    this.lastGoalZ = Infinity;
  }

  /**
   * Returns the immediate next world XZ steering point toward (goalX, goalZ).
   */
  public getSteeringTarget(
    dt: number,
    curX: number,
    curZ: number,
    goalX: number,
    goalZ: number,
    navGrid?: NavGrid,
    repathIntervalSec = 1.05
  ): [number, number] {
    if (!navGrid) return [goalX, goalZ];

    const distGoal = Math.hypot(goalX - curX, goalZ - curZ);
    // Direct short-range chase (< 6m) skips A* overhead if destination is walkable
    if (distGoal < 6.0 && navGrid.isWalkable(goalX, goalZ)) {
      this.waypoints = [[goalX, goalZ]];
      this.cursor = 0;
      return [goalX, goalZ];
    }

    this.repathTimer -= dt;
    const goalMoved = Math.hypot(goalX - this.lastGoalX, goalZ - this.lastGoalZ);
    if (this.repathTimer <= 0 || goalMoved > 5.0 || this.cursor >= this.waypoints.length) {
      this.repathTimer = repathIntervalSec + Math.random() * 0.25;
      this.lastGoalX = goalX;
      this.lastGoalZ = goalZ;
      const path = navGrid.findPath(curX, curZ, goalX, goalZ, 240);
      this.waypoints = path.length > 0 ? path : [[goalX, goalZ]];
      this.cursor = 0;
    }

    while (this.cursor < this.waypoints.length - 1) {
      const [wx, wz] = this.waypoints[this.cursor];
      if (Math.hypot(wx - curX, wz - curZ) < 2.2) {
        this.cursor++;
      } else {
        break;
      }
    }

    return this.waypoints[Math.min(this.cursor, this.waypoints.length - 1)] ?? [goalX, goalZ];
  }
}
