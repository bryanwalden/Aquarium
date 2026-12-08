/**
 * Deterministic 32-bit PRNG (Mulberry32) and seeded helpers for procedural generation.
 */

export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class SeededRNG {
  private readonly rand: () => number;

  constructor(seed: number) {
    this.rand = mulberry32(seed);
  }

  /** Uniform float in [0, 1). */
  next(): number {
    return this.rand();
  }

  /** Uniform float in [min, max). */
  range(min: number, max: number): number {
    return min + (max - min) * this.rand();
  }

  /** Uniform integer in [min, max] inclusive. */
  int(min: number, max: number): number {
    return Math.floor(this.range(min, max + 1));
  }

  /** Returns true with the given probability in [0, 1]. */
  chance(probability: number): boolean {
    return this.rand() < probability;
  }

  /** Uniform random selection from a non-empty array. */
  pick<T>(items: readonly T[]): T {
    const idx = Math.floor(this.rand() * items.length);
    return items[Math.min(idx, items.length - 1)] as T;
  }

  /** Weighted random selection from entries with positive weights. */
  weightedPick<T>(entries: readonly { item: T; weight: number }[]): T {
    let total = 0;
    for (const entry of entries) {
      total += Math.max(0, entry.weight);
    }
    if (total <= 0) {
      return (entries[0] as { item: T }).item;
    }
    let roll = this.rand() * total;
    for (const entry of entries) {
      roll -= Math.max(0, entry.weight);
      if (roll <= 0) {
        return entry.item;
      }
    }
    return (entries[entries.length - 1] as { item: T }).item;
  }
}

export function createRandomSeed(): number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return buf[0] ?? 1;
  }
  return Math.floor(Math.random() * 0xffffffff) >>> 0;
}

export interface Point2D {
  x: number;
  y: number;
}

/**
 * Generates a midpoint-displaced jagged lightning polyline between two endpoints.
 * Keeps segments in [3..7] for crisp 3-5+ segment electric arcs without runtime noise.
 */
export function generateLightningPoints(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  segments: number,
  displacement: number,
  rng: SeededRNG,
): Point2D[] {
  const count = Math.max(3, Math.min(7, Math.round(segments)));
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  let points: Point2D[] = [
    { x: x1, y: y1 },
    { x: x2, y: y2 },
  ];

  let disp = displacement;
  while (points.length - 1 < count) {
    const nextPoints: Point2D[] = [points[0] as Point2D];
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i] as Point2D;
      const b = points[i + 1] as Point2D;
      const mx = (a.x + b.x) * 0.5;
      const my = (a.y + b.y) * 0.5;
      const offset = rng.range(-disp, disp);
      nextPoints.push({ x: mx + nx * offset, y: my + ny * offset });
      nextPoints.push(b);
      if (nextPoints.length - 1 >= count && i < points.length - 2) {
        for (let j = i + 2; j < points.length; j++) {
          nextPoints.push(points[j] as Point2D);
        }
        break;
      }
    }
    points = nextPoints;
    disp *= 0.62;
  }

  return points;
}
