import {
  PREDATOR_AGGRESSION_THRESHOLD,
  createFishState,
  generateFishGenome,
} from './fishGenerator';
import { SeededRNG, createRandomSeed } from './rng';
import type {
  AmbientMote,
  BodyChassisStyle,
  Bubble,
  ElectricBoltTarget,
  FishArchetype,
  FishState,
  FloraCluster,
  LightShaft,
  Particle,
  RockSilhouette,
  SpawnBias,
  TankOptions,
  TankSimulationState,
  TaxonomicGroup,
} from './types';

export const MAX_FISH_CAP = 28;
const MAX_FOOD_PELLETS = 60;
const PREDATOR_MASS_RATIO = 1.35;
const PREDATOR_HUNGER_THRESHOLD = 0.55;
const MAX_GROWTH_MULTIPLIER = 1.85;

export function getEffectiveLength(fish: FishState): number {
  return fish.genome.bodyLength * fish.genome.baseScale * fish.scale;
}

export function getTargetPopulation(width: number): number {
  if (width >= 768) return 16;
  if (width <= 400) return 9;
  const t = (width - 400) / (768 - 400);
  return Math.round(9 + t * 7);
}

/**
 * Smooth, divergence-free-like sinusoidal underwater current vector (px/s).
 */
export function sampleCurrent(x: number, y: number, time: number): { x: number; y: number } {
  const nx = x * 0.0032;
  const ny = y * 0.0041;
  return {
    x: Math.sin(ny + time * 0.34) * 7.5 + Math.cos(nx * 0.7 - time * 0.21) * 4.0,
    y: Math.cos(nx + time * 0.28) * 3.2 + Math.sin(ny * 0.8 + time * 0.19) * 1.8,
  };
}

function clamp(val: number, min: number, max: number): number {
  return val < min ? min : val > max ? max : val;
}

function normalizeAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export class AquariumSimulation {
  readonly state: TankSimulationState;
  private readonly simRng: SeededRNG;

  constructor(width: number, height: number, options: TankOptions = {}) {
    this.simRng = new SeededRNG(createRandomSeed());
    this.state = {
      width: Math.max(1, width),
      height: Math.max(1, height),
      time: 0,
      reducedMotion: Boolean(options.reducedMotion),
      nextEntityId: 1,
      pointer: { x: 0, y: 0, vx: 0, vy: 0, active: false },
      selectedFishId: null,
      stats: { catches: 0, shocks: 0 },
      fish: [],
      food: [],
      bubbles: [],
      particles: [],
      ripples: [],
      discharges: [],
      motes: [],
      lightShafts: [],
      flora: [],
      rocks: [],
    };
    this.reset(width, height);
  }

  setReducedMotion(reduced: boolean): void {
    this.state.reducedMotion = reduced;
  }

  reset(width = this.state.width, height = this.state.height): void {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    this.state.width = w;
    this.state.height = h;
    this.state.time = 0;
    this.state.selectedFishId = null;
    this.state.stats = { catches: 0, shocks: 0 };
    this.state.fish = [];
    this.state.food = [];
    this.state.bubbles = [];
    this.state.particles = [];
    this.state.ripples = [];
    this.state.discharges = [];

    this.initBackdrop(w, h);

    const targetPop = getTargetPopulation(w);
    const desiredPredators = Math.max(1, Math.min(3, Math.floor(targetPop * 0.22)));

    // Seed diverse initial showcase across taxonomic groups & alien variants
    const seedShowcase: Array<{
      bias: SpawnBias;
      forced?: BodyChassisStyle | FishArchetype | TaxonomicGroup;
    }> = [
      { bias: 'predator', forced: 'Cartilaginous Fish' },
      { bias: 'prey-or-electric', forced: 'Cephalopods & Mollusks' },
      { bias: 'prey-or-electric', forced: 'Cnidarians & Invertebrates' },
      { bias: 'random', forced: 'Marine Mammals' },
      { bias: 'prey-or-electric', forced: 'Marine Reptiles' },
      { bias: 'random', forced: 'Crustaceans & Arthropods' },
      { bias: 'random', forced: 'Bony Fish' },
      { bias: 'random', forced: 'Abyssal & Alien Variants' },
    ];
    if (desiredPredators >= 2) {
      seedShowcase.splice(1, 0, { bias: 'predator', forced: 'Abyssal & Alien Variants' });
    }

    for (let i = 0; i < targetPop; i++) {
      let bias: SpawnBias = 'random';
      let forced: BodyChassisStyle | FishArchetype | TaxonomicGroup | undefined;
      if (i < seedShowcase.length) {
        bias = seedShowcase[i]!.bias;
        forced = seedShowcase[i]!.forced;
      } else {
        const predCount = this.countPredators();
        if (predCount / targetPop >= 0.25) {
          bias = 'prey-or-electric';
        }
      }

      const genome = generateFishGenome(createRandomSeed(), bias, forced);
      const padX = Math.min(140, w * 0.2);
      const padY = Math.min(110, h * 0.2);
      const x = this.simRng.range(padX, Math.max(padX + 1, w - padX));
      const y = this.simRng.range(padY, Math.max(padY + 1, h - padY));
      const dir = this.simRng.chance(0.5) ? 1 : -1;
      const speed = genome.baseSpeed * this.simRng.range(0.55, 0.9);
      const vy = this.simRng.range(-12, 12);
      const hunger =
        genome.aggression > PREDATOR_AGGRESSION_THRESHOLD
          ? this.simRng.range(0.32, 0.72)
          : this.simRng.range(0.1, 0.45);

      const fish = createFishState(
        this.state.nextEntityId++,
        genome,
        x,
        y,
        dir * speed,
        vy,
        hunger,
      );
      fish.wanderTargetX = this.simRng.range(w * 0.15, w * 0.85);
      fish.wanderTargetY = this.simRng.range(h * 0.15, h * 0.85);
      this.state.fish.push(fish);
    }

    // Seed initial ambient bubbles
    const bubbleCount = w >= 768 ? 14 : 8;
    for (let i = 0; i < bubbleCount; i++) {
      this.spawnBubble(
        this.simRng.range(24, Math.max(25, w - 24)),
        this.simRng.range(h * 0.15, h - 20),
      );
    }
  }

  resize(width: number, height: number): void {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    const prevW = this.state.width;
    const prevH = this.state.height;
    this.state.width = w;
    this.state.height = h;

    if (Math.abs(prevW - w) > 2 || Math.abs(prevH - h) > 2) {
      this.initBackdrop(w, h);
    }

    for (const fish of this.state.fish) {
      fish.x = clamp(fish.x, -70, w + 70);
      fish.y = clamp(fish.y, 36, Math.max(40, h - 36));
    }

    const targetPop = getTargetPopulation(w);
    if (this.state.fish.length < targetPop) {
      const needed = targetPop - this.state.fish.length;
      for (let i = 0; i < needed; i++) {
        this.spawnEdgeFish(this.getRespawnBias());
      }
    }
  }

  dropFood(x: number, y: number, count = 6): void {
    const { width, height } = this.state;
    const clampedX = clamp(x, 20, Math.max(21, width - 20));
    const clampedY = clamp(y, 16, Math.max(20, height - 30));

    this.state.ripples.push({
      x: clampedX,
      y: clampedY,
      radius: 4,
      maxRadius: 48,
      alpha: 0.55,
      elapsed: 0,
      duration: 0.65,
    });

    for (let i = 0; i < count; i++) {
      if (this.state.food.length >= MAX_FOOD_PELLETS) {
        this.state.food.shift();
      }
      this.state.food.push({
        id: this.state.nextEntityId++,
        x: clamp(clampedX + this.simRng.range(-22, 22), 14, Math.max(15, width - 14)),
        y: clamp(clampedY + this.simRng.range(-12, 12), 12, Math.max(14, height - 24)),
        vx: this.simRng.range(-12, 12),
        vy: this.simRng.range(20, 34),
        radius: this.simRng.range(2.6, 3.8),
        phase: this.simRng.range(0, Math.PI * 2),
        life: 0,
        maxLife: this.simRng.range(18, 25),
        eaten: false,
      });
    }
  }

  spawnExtraFish(): boolean {
    if (this.state.fish.length >= MAX_FISH_CAP) {
      return false;
    }
    this.spawnEdgeFish(this.getRespawnBias());
    return true;
  }

  setPointer(x: number, y: number, active: boolean, dtHint = 0.016): void {
    const p = this.state.pointer;
    if (!active) {
      p.active = false;
      p.vx = 0;
      p.vy = 0;
      return;
    }
    const dt = clamp(dtHint, 0.004, 0.1);
    if (!p.active) {
      p.x = x;
      p.y = y;
      p.vx = 0;
      p.vy = 0;
      p.active = true;
      return;
    }
    const instVx = (x - p.x) / dt;
    const instVy = (y - p.y) / dt;
    p.vx = p.vx * 0.45 + instVx * 0.55;
    p.vy = p.vy * 0.45 + instVy * 0.55;
    p.x = x;
    p.y = y;
    p.active = true;
  }

  selectFish(id: number | null): void {
    this.state.selectedFishId = id;
  }

  pickFishAt(x: number, y: number): FishState | null {
    const sorted = [...this.state.fish].sort((a, b) => b.depth - a.depth);
    for (const fish of sorted) {
      const depthScale = 0.78 + fish.depth * 0.28;
      const totalScale = fish.genome.baseScale * fish.scale * depthScale;
      const dx = x - fish.x;
      const dy = y - fish.y;
      const cosH = Math.cos(-fish.heading);
      const sinH = Math.sin(-fish.heading);
      const localX = dx * cosH - dy * sinH;
      const localY = dx * sinH + dy * cosH;

      const rx = Math.max(26, fish.genome.bodyLength * totalScale * 0.6);
      const ry = Math.max(24, fish.genome.bodyLength * fish.genome.bodyDepthRatio * totalScale * 0.65);
      if ((localX * localX) / (rx * rx) + (localY * localY) / (ry * ry) <= 1) {
        return fish;
      }
    }
    return null;
  }

  update(rawDt: number): void {
    const dt = Math.min(Math.max(rawDt, 0), 0.05);
    if (dt <= 0) return;

    const simDt = dt * (this.state.reducedMotion ? 0.55 : 1);
    this.state.time += simDt;

    // Decay pointer velocity so stationary pointer doesn't keep startling
    if (this.state.pointer.active) {
      const decay = Math.pow(0.02, simDt);
      this.state.pointer.vx *= decay;
      this.state.pointer.vy *= decay;
    }

    this.updateAmbientDetails(simDt);
    this.updateFood(simDt);
    this.updateFish(simDt);
    this.resolvePredation();
    this.updateEffects(simDt);
  }

  private countPredators(): number {
    let count = 0;
    for (const f of this.state.fish) {
      if (f.genome.aggression > PREDATOR_AGGRESSION_THRESHOLD) {
        count++;
      }
    }
    return count;
  }

  private getRespawnBias(): SpawnBias {
    const total = this.state.fish.length;
    const predators = this.countPredators();
    if (predators === 0) {
      return 'predator';
    }
    if (total > 0 && predators / total > 0.25) {
      return 'prey-or-electric';
    }
    return 'random';
  }

  private spawnEdgeFish(bias: SpawnBias): void {
    const { width, height } = this.state;
    const genome = generateFishGenome(createRandomSeed(), bias);
    const fromLeft = this.simRng.chance(0.5);
    const x = fromLeft ? -60 : width + 60;
    const minY = Math.min(70, height * 0.16);
    const maxY = Math.max(minY + 10, height - 70);
    const y = this.simRng.range(minY, maxY);
    const dir = fromLeft ? 1 : -1;
    const speed = genome.baseSpeed * this.simRng.range(0.75, 1.0);
    const vy = this.simRng.range(-10, 10);
    const initialHunger =
      genome.aggression > PREDATOR_AGGRESSION_THRESHOLD
        ? this.simRng.range(0.18, 0.45)
        : this.simRng.range(0.1, 0.38);

    const fish = createFishState(
      this.state.nextEntityId++,
      genome,
      x,
      y,
      dir * speed,
      vy,
      initialHunger,
    );
    fish.wanderTargetX = this.simRng.range(width * 0.15, width * 0.85);
    fish.wanderTargetY = this.simRng.range(height * 0.15, height * 0.85);
    this.state.fish.push(fish);
  }

  private initBackdrop(width: number, height: number): void {
    const moteCount = width >= 768 ? 78 : 44;
    const fgMoteCount = Math.round(moteCount * 0.45);
    const motes: AmbientMote[] = [];
    for (let i = 0; i < moteCount; i++) {
      const isForeground = i < fgMoteCount;
      const isBokeh = isForeground && i % 2 === 0;
      motes.push({
        x: this.simRng.range(0, width),
        y: this.simRng.range(0, height),
        vx: this.simRng.range(-7, 7) * (isForeground ? 1.35 : 1),
        vy: this.simRng.range(-6, 4) * (isForeground ? 1.35 : 1),
        radius: isBokeh
          ? this.simRng.range(3.2, 7.0)
          : isForeground
            ? this.simRng.range(1.1, 2.4)
            : this.simRng.range(0.8, 2.0),
        alpha: isBokeh
          ? this.simRng.range(0.07, 0.15)
          : isForeground
            ? this.simRng.range(0.14, 0.28)
            : this.simRng.range(0.07, 0.2),
        phase: this.simRng.range(0, Math.PI * 2),
        isForeground,
      });
    }
    this.state.motes = motes;

    const shaftCount = width >= 768 ? 5 : 3;
    const lightShafts: LightShaft[] = [];
    for (let i = 0; i < shaftCount; i++) {
      const slot = (i + 0.5) / shaftCount;
      lightShafts.push({
        topX: width * slot + this.simRng.range(-width * 0.08, width * 0.08),
        width: this.simRng.range(width * 0.08, width * 0.18),
        skew: this.simRng.range(-width * 0.08, width * 0.12),
        alpha: this.simRng.range(0.025, 0.055),
        phase: this.simRng.range(0, Math.PI * 2),
      });
    }
    this.state.lightShafts = lightShafts;

    const rockCount = width >= 768 ? 7 : 4;
    const rocks: RockSilhouette[] = [];
    for (let i = 0; i < rockCount; i++) {
      const rx = ((i + this.simRng.range(0.15, 0.85)) / rockCount) * width;
      const rw = this.simRng.range(90, 210);
      const rh = this.simRng.range(24, Math.min(72, height * 0.12));
      rocks.push({
        x: rx,
        width: rw,
        height: rh,
        ridgeOffsets: [
          this.simRng.range(0.55, 0.95),
          this.simRng.range(0.75, 1.05),
          this.simRng.range(0.5, 0.9),
        ],
      });
    }
    this.state.rocks = rocks;

    const floraCount = width >= 768 ? 9 : 5;
    const flora: FloraCluster[] = [];
    for (let i = 0; i < floraCount; i++) {
      const fx = ((i + this.simRng.range(0.1, 0.9)) / floraCount) * width;
      const stemCount = this.simRng.int(2, 4);
      const stems = [];
      for (let s = 0; s < stemCount; s++) {
        stems.push({
          offsetX: this.simRng.range(-12, 12),
          height: this.simRng.range(36, Math.min(115, height * 0.18)),
          curve: this.simRng.range(-16, 16),
          width: this.simRng.range(2.2, 4.8),
          phase: this.simRng.range(0, Math.PI * 2),
          hasTipGlow: this.simRng.chance(0.32),
        });
      }
      flora.push({ x: fx, stems });
    }
    this.state.flora = flora;
  }

  private spawnBubble(x: number, y: number, radius?: number): void {
    if (this.state.bubbles.length > 90) return;
    const isForeground = this.simRng.chance(0.38);
    this.state.bubbles.push({
      x,
      y,
      vy: this.simRng.range(22, 48) * (isForeground ? 1.22 : 1),
      radius: radius ?? (isForeground ? this.simRng.range(2.0, 4.8) : this.simRng.range(1.2, 3.2)),
      wobblePhase: this.simRng.range(0, Math.PI * 2),
      wobbleAmp: this.simRng.range(4, 12),
      alpha: isForeground ? this.simRng.range(0.24, 0.48) : this.simRng.range(0.16, 0.34),
      life: 0,
      maxLife: this.simRng.range(6, 15),
      isForeground,
    });
  }

  private updateAmbientDetails(dt: number): void {
    const { width, height, motes, bubbles, flora, time } = this.state;

    for (const m of motes) {
      m.phase += dt * 0.9;
      const flow = sampleCurrent(m.x, m.y, time);
      m.x += (m.vx + flow.x * 0.55 + Math.sin(m.phase) * 3) * dt;
      m.y += (m.vy + flow.y * 0.45 + Math.cos(m.phase * 0.7) * 2) * dt;
      if (m.x < -10) m.x = width + 10;
      if (m.x > width + 10) m.x = -10;
      if (m.y < -10) m.y = height + 10;
      if (m.y > height + 10) m.y = -10;
    }

    if (bubbles.length < (width >= 768 ? 30 : 16) && this.simRng.chance(dt * 2.8)) {
      const source = flora.length > 0 ? this.simRng.pick(flora) : null;
      const bx = source
        ? clamp(source.x + this.simRng.range(-14, 14), 16, width - 16)
        : this.simRng.range(20, Math.max(21, width - 20));
      this.spawnBubble(bx, height - this.simRng.range(10, 26));
    }

    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i] as Bubble;
      b.life += dt;
      b.wobblePhase += dt * 3.1;
      const flow = sampleCurrent(b.x, b.y, time);
      b.y -= (b.vy - flow.y * 0.35) * dt;
      b.x += (Math.sin(b.wobblePhase) * b.wobbleAmp + flow.x * 0.45) * dt;
      if (b.y < -12 || b.life >= b.maxLife) {
        bubbles.splice(i, 1);
      }
    }
  }

  private updateFood(dt: number): void {
    const { food, height, width, time } = this.state;
    for (let i = food.length - 1; i >= 0; i--) {
      const p = food[i] as (typeof food)[number];
      p.life += dt;
      p.phase += dt * 2.4;
      p.vx *= Math.pow(0.25, dt);
      const flow = sampleCurrent(p.x, p.y, time);
      p.x = clamp(
        p.x + (p.vx + flow.x * 0.4 + Math.sin(p.phase) * 7) * dt,
        10,
        Math.max(11, width - 10),
      );
      p.y += (p.vy + flow.y * 0.25) * dt;
      if (p.eaten || p.life >= p.maxLife || p.y >= height - 18) {
        food.splice(i, 1);
      }
    }
  }

  private updateFish(dt: number): void {
    const { fish, food, width, height } = this.state;
    const stunnedByMap = new Map<number, Set<number>>();

    // 1. Update timers, electric passive arcs, and defensive discharges
    for (const f of fish) {
      f.age += dt;
      f.bioPhase += dt * f.genome.bioPulseRate * Math.PI * 2;

      const currentSpeed = Math.hypot(f.vx, f.vy);
      const speedRatio = clamp(currentSpeed / Math.max(1, f.genome.baseSpeed), 0, 2);
      f.swimPhase += dt * f.genome.swimFreq * (0.65 + speedRatio * 0.95);

      const isPredator = f.genome.aggression > PREDATOR_AGGRESSION_THRESHOLD;
      f.hunger = clamp(f.hunger + (isPredator ? 0.028 : 0.014) * dt, 0, 1);

      if (f.lungeTimer > 0) f.lungeTimer = Math.max(0, f.lungeTimer - dt);
      if (f.lungeCooldown > 0) f.lungeCooldown = Math.max(0, f.lungeCooldown - dt);

      if (f.genome.hasElectric) {
        f.charge = Math.min(1, f.charge + dt / f.genome.rechargeDuration);
        if (f.passiveArcDuration > 0) {
          f.passiveArcDuration = Math.max(0, f.passiveArcDuration - dt);
        } else {
          f.passiveArcTimer -= dt;
          if (f.passiveArcTimer <= 0 && f.charge > 0.3) {
            f.passiveArcDuration = this.simRng.range(0.14, 0.22);
            f.passiveArcTimer = this.simRng.range(2.0, 4.8);
            f.passiveArcSeed = this.simRng.int(1, 0x7fffffff);
          }
        }
      }

      if (f.stunTimer > 0) {
        f.stunTimer = Math.max(0, f.stunTimer - dt);
        if (f.stunTimer === 0) {
          f.fleeStunTimer = 2.2;
        }
      } else if (f.fleeStunTimer > 0) {
        f.fleeStunTimer = Math.max(0, f.fleeStunTimer - dt);
      }

      // Check defensive electric discharge
      if (f.genome.hasElectric && f.charge >= 0.99 && f.stunTimer <= 0) {
        const bolts: ElectricBoltTarget[] = [];
        for (const other of fish) {
          if (other.id === f.id || other.stunTimer > 0) continue;
          if (other.genome.aggression <= PREDATOR_AGGRESSION_THRESHOLD) continue;
          const dist = Math.hypot(other.x - f.x, other.y - f.y);
          const threatening =
            other.targetFishId === f.id ||
            (other.mass >= f.mass * 1.15 && other.hunger > 0.35);
          if (dist <= f.genome.shockRadius && threatening) {
            other.stunTimer = 2.0;
            other.lungeTimer = 0;
            other.targetFishId = null;
            other.vx *= 0.22;
            other.vy *= 0.22;
            other.stunSourceX = f.x;
            other.stunSourceY = f.y;

            let blocked = stunnedByMap.get(other.id);
            if (!blocked) {
              blocked = new Set<number>();
              stunnedByMap.set(other.id, blocked);
            }
            blocked.add(f.id);

            bolts.push({
              targetX: other.x,
              targetY: other.y,
              seed: this.simRng.int(1, 0x7fffffff),
            });
          }
        }

        if (bolts.length > 0) {
          f.charge = 0;
          this.state.stats.shocks++;
          this.state.discharges.push({
            x: f.x,
            y: f.y,
            maxRadius: f.genome.shockRadius,
            elapsed: 0,
            duration: 0.45,
            color: f.genome.palette.electricColor,
            bolts,
          });
        }
      }
    }

    // 2. Steering & Integration
    const marginX = Math.min(150, width * 0.28);
    const marginTop = Math.min(110, height * 0.26);
    const marginBottom = Math.min(110, height * 0.26);
    const cornerDist = Math.min(180, width * 0.32, height * 0.32);

    for (const f of fish) {
      const { genome } = f;
      const isPredator = genome.aggression > PREDATOR_AGGRESSION_THRESHOLD;
      const effLen = getEffectiveLength(f);

      if (f.cornerEscapeTimer > 0) {
        f.cornerEscapeTimer = Math.max(0, f.cornerEscapeTimer - dt);
      }

      if (f.stunTimer > 0) {
        f.behavior = 'stunned';
        f.targetFishId = null;
        f.targetFoodId = null;
        f.vx *= Math.pow(0.18, dt);
        f.vy *= Math.pow(0.18, dt);
        // Subtle wobble drift while stunned
        f.heading += Math.sin(this.state.time * 16 + f.id) * 2.2 * dt;
        f.jawOpen = Math.max(0, f.jawOpen - dt * 4);
        f.x += f.vx * dt;
        f.y += (f.vy + Math.sin(this.state.time * 7 + f.id) * 14) * dt;
        f.y = clamp(f.y, 28, Math.max(32, height - 32));
        continue;
      }

      // Trigger corner-escape waypoint when trapped near both a horizontal and vertical border
      const inBoundsX = f.x > 0 && f.x < width;
      const nearHoriz = f.x < cornerDist || f.x > width - cornerDist;
      const nearVert = f.y < cornerDist || f.y > height - cornerDist;
      if (inBoundsX && nearHoriz && nearVert && f.cornerEscapeTimer <= 0) {
        f.cornerEscapeTimer = 1.9;
        f.escapeX = this.simRng.range(width * 0.2, width * 0.8);
        f.escapeY = this.simRng.range(height * 0.2, height * 0.8);
        f.wanderTargetX = f.escapeX;
        f.wanderTargetY = f.escapeY;
        f.wanderRetargetTimer = this.simRng.range(3.5, 6.5);
      }

      let desiredVx = 0;
      let desiredVy = 0;
      let speedMult = 1.0;
      let wantJawOpen = 0;
      let lookTargetX: number | null = null;
      let lookTargetY: number | null = null;

      // Nearest threatening predator (used for evade + bioluminescence startle)
      let nearestThreat: FishState | null = null;
      let nearestThreatDist = 215;
      for (const other of fish) {
        if (other.id === f.id) continue;
        if (other.genome.aggression <= PREDATOR_AGGRESSION_THRESHOLD) continue;
        if (other.stunTimer > 0 || other.fleeStunTimer > 0) continue;
        if (other.mass < f.mass * PREDATOR_MASS_RATIO) continue;
        if (other.hunger < 0.4 && other.targetFishId !== f.id) continue;

        const d = Math.hypot(other.x - f.x, other.y - f.y);
        if (d < nearestThreatDist) {
          nearestThreatDist = d;
          nearestThreat = other;
        }
      }

      const pointer = this.state.pointer;
      const pointerSpeed = pointer.active ? Math.hypot(pointer.vx, pointer.vy) : 0;
      const pointerDist = pointer.active ? Math.hypot(pointer.x - f.x, pointer.y - f.y) : Infinity;
      const pointerStartled = pointer.active && pointerSpeed > 380 && pointerDist < 155;

      const startleTarget = Math.max(
        nearestThreat ? clamp(1 - nearestThreatDist / 215, 0.25, 1) : 0,
        pointerStartled ? clamp(1 - pointerDist / 155, 0.55, 1) : 0,
      );
      f.startleLevel += (startleTarget - f.startleLevel) * Math.min(1, dt * 6);

      if (f.fleeStunTimer > 0) {
        f.behavior = 'flee-stun';
        f.targetFishId = null;
        const dx = f.x - f.stunSourceX;
        const dy = f.y - f.stunSourceY;
        const dist = Math.hypot(dx, dy) || 1;
        speedMult = 1.32;
        desiredVx = (dx / dist) * genome.baseSpeed * speedMult;
        desiredVy = (dy / dist) * genome.baseSpeed * speedMult;
      } else if (nearestThreat || pointerStartled) {
        f.behavior = 'evade';
        f.targetFishId = null;
        f.targetFoodId = null;
        const threatX = nearestThreat
          ? nearestThreat.x + nearestThreat.vx * clamp(nearestThreatDist / Math.max(40, genome.baseSpeed), 0.1, 0.6)
          : pointer.x;
        const threatY = nearestThreat
          ? nearestThreat.y + nearestThreat.vy * clamp(nearestThreatDist / Math.max(40, genome.baseSpeed), 0.1, 0.6)
          : pointer.y;
        const dx = f.x - threatX;
        const dy = f.y - threatY;
        const dist = Math.hypot(dx, dy) || 1;
        speedMult = nearestThreat ? 1.42 : 1.34;
        desiredVx = (dx / dist) * genome.baseSpeed * speedMult;
        desiredVy = (dy / dist) * genome.baseSpeed * speedMult;
        lookTargetX = threatX;
        lookTargetY = threatY;
      } else {
        // Predator hunting check (size-based, includes smaller predators)
        let huntTarget: FishState | null = null;
        if (isPredator && f.hunger >= PREDATOR_HUNGER_THRESHOLD) {
          const huntRange = Math.max(260, width * 0.42);
          let bestScore = Infinity;
          const shockedSet = stunnedByMap.get(f.id);

          for (const other of fish) {
            if (other.id === f.id) continue;
            if (f.mass < other.mass * PREDATOR_MASS_RATIO) continue;
            if (shockedSet?.has(other.id)) continue;
            if (other.x < -20 || other.x > width + 20) continue;

            const dist = Math.hypot(other.x - f.x, other.y - f.y);
            if (dist > huntRange) continue;
            const stickyBonus = f.targetFishId === other.id ? 0.72 : 1.0;
            const score = dist * stickyBonus;
            if (score < bestScore) {
              bestScore = score;
              huntTarget = other;
            }
          }
        }

        if (huntTarget) {
          f.targetFishId = huntTarget.id;
          f.targetFoodId = null;
          const dist = Math.hypot(huntTarget.x - f.x, huntTarget.y - f.y);
          const strikeRange = effLen * 1.35 + getEffectiveLength(huntTarget) * 0.6;

          if (dist < strikeRange && f.lungeCooldown <= 0 && f.lungeTimer <= 0) {
            f.lungeTimer = 0.4;
            f.lungeCooldown = 2.6;
          }

          if (f.lungeTimer > 0) {
            f.behavior = 'lunge';
            speedMult = 1.65;
            wantJawOpen = 1.0;
          } else {
            f.behavior = 'pursue';
            speedMult = 1.24;
            wantJawOpen = dist < strikeRange * 1.15 ? 0.45 : 0.12;
          }

          const interceptT = clamp(dist / Math.max(60, genome.baseSpeed * speedMult), 0.06, 0.55);
          const aimX = huntTarget.x + huntTarget.vx * interceptT;
          const aimY = huntTarget.y + huntTarget.vy * interceptT;
          const dx = aimX - f.x;
          const dy = aimY - f.y;
          const len = Math.hypot(dx, dy) || 1;
          desiredVx = (dx / len) * genome.baseSpeed * speedMult;
          desiredVy = (dy / len) * genome.baseSpeed * speedMult;
          lookTargetX = huntTarget.x;
          lookTargetY = huntTarget.y;
          // Converge depth toward prey during pursuit
          f.targetDepth = huntTarget.depth;
        } else {
          f.targetFishId = null;

          // Non-hunting fish (and calm predators) check nearby food pellets
          let nearestFood: (typeof food)[number] | null = null;
          let nearestFoodDist = 260;
          for (const pellet of food) {
            if (pellet.eaten) continue;
            const d = Math.hypot(pellet.x - f.x, pellet.y - f.y);
            if (d < nearestFoodDist) {
              nearestFoodDist = d;
              nearestFood = pellet;
            }
          }

          if (nearestFood) {
            f.behavior = 'feed';
            f.targetFoodId = nearestFood.id;
            const dx = nearestFood.x - f.x;
            const dy = nearestFood.y - f.y;
            const len = Math.hypot(dx, dy) || 1;
            speedMult = 1.15;
            desiredVx = (dx / len) * genome.baseSpeed * speedMult;
            desiredVy = (dy / len) * genome.baseSpeed * speedMult;
            lookTargetX = nearestFood.x;
            lookTargetY = nearestFood.y;

            if (nearestFoodDist < effLen * 0.7) {
              wantJawOpen = 0.42;
            }
            if (nearestFoodDist < Math.max(14, effLen * 0.36)) {
              nearestFood.eaten = true;
              f.hunger = Math.max(0, f.hunger - 0.22);
              for (let b = 0; b < 2; b++) {
                this.spawnBubble(
                  nearestFood.x + this.simRng.range(-4, 4),
                  nearestFood.y,
                  this.simRng.range(1.2, 2.4),
                );
              }
            }
          } else if (f.cornerEscapeTimer > 0) {
            // Explicit corner-escape override toward interior waypoint (middle 60%)
            f.behavior = 'wander';
            f.targetFoodId = null;
            const dx = f.escapeX - f.x;
            const dy = f.escapeY - f.y;
            const dist = Math.hypot(dx, dy) || 1;
            if (dist < 75) {
              f.cornerEscapeTimer = 0;
            }
            speedMult = 1.08;
            desiredVx = (dx / dist) * genome.baseSpeed * speedMult;
            desiredVy = (dy / dist) * genome.baseSpeed * speedMult;
          } else {
            f.behavior = 'wander';
            f.targetFoodId = null;

            // Retarget interior waypoint periodically (benthic-drift prefers lower-to-mid water column)
            f.wanderRetargetTimer -= dt;
            const outOfInterior =
              f.wanderTargetX < marginX ||
              f.wanderTargetX > width - marginX ||
              f.wanderTargetY < marginTop ||
              f.wanderTargetY > height - marginBottom;
            const distToTarget = Math.hypot(f.wanderTargetX - f.x, f.wanderTargetY - f.y);
            if (f.wanderRetargetTimer <= 0 || distToTarget < 80 || outOfInterior) {
              f.wanderRetargetTimer = this.simRng.range(3.5, 7.0);
              f.wanderTargetX = this.simRng.range(width * 0.15, width * 0.85);
              f.wanderTargetY =
                genome.locomotion === 'benthic-drift'
                  ? this.simRng.range(height * 0.48, Math.max(height * 0.5, height - marginBottom))
                  : this.simRng.range(height * 0.15, height * 0.85);
            }

            f.wanderAngle += this.simRng.range(-1.8, 1.8) * dt;
            const toCenterX = (f.wanderTargetX - f.x) / Math.max(1, distToTarget);
            const toCenterY = (f.wanderTargetY - f.y) / Math.max(1, distToTarget);
            const speedMag = Math.hypot(f.vx, f.vy) || genome.baseSpeed;
            const dirX = f.vx / speedMag;
            const dirY = f.vy / speedMag;

            let circleX = dirX * 38 + toCenterX * 26 + Math.cos(f.wanderAngle) * 20;
            let circleY = dirY * 38 + toCenterY * 22 + Math.sin(f.wanderAngle) * 14;

            // Emergent Boids alignment + capped cohesion (110px) ONLY when inside safe interior margins
            const inWallMargin =
              f.x < marginX ||
              f.x > width - marginX ||
              f.y < marginTop ||
              f.y > height - marginBottom;

            if (
              !isPredator &&
              !inWallMargin &&
              genome.locomotion !== 'pulse' &&
              genome.locomotion !== 'benthic-drift'
            ) {
              let alignX = 0;
              let alignY = 0;
              let cohX = 0;
              let cohY = 0;
              let schoolCount = 0;
              for (const other of fish) {
                if (other.id === f.id) continue;
                if (other.genome.aggression > PREDATOR_AGGRESSION_THRESHOLD) continue;
                if (other.behavior !== 'wander') continue;
                const massRatio = other.mass / Math.max(1, f.mass);
                if (massRatio < 0.62 || massRatio > 1.6) continue;
                const dist = Math.hypot(other.x - f.x, other.y - f.y);
                if (dist > 0.01 && dist < 110) {
                  const weight = other.genome.archetype === genome.archetype ? 1.35 : 0.8;
                  alignX += other.vx * weight;
                  alignY += other.vy * weight;
                  cohX += (other.x - f.x) * weight;
                  cohY += (other.y - f.y) * weight;
                  schoolCount += weight;
                }
              }
              if (schoolCount > 0) {
                const avgVx = alignX / schoolCount;
                const avgVy = alignY / schoolCount;
                const avgMag = Math.hypot(avgVx, avgVy) || 1;
                circleX += (avgVx / avgMag) * 14 + (cohX / schoolCount) * 0.09;
                circleY += (avgVy / avgMag) * 14 + (cohY / schoolCount) * 0.09;
              }
            }

            // Gentle pointer curiosity for calm non-predator fish
            if (pointer.active && pointerSpeed < 180 && pointerDist < 140 && !isPredator) {
              const pdx = pointer.x - f.x;
              const pdy = pointer.y - f.y;
              const plen = Math.hypot(pdx, pdy) || 1;
              circleX += (pdx / plen) * 12;
              circleY += (pdy / plen) * 12;
              lookTargetX = pointer.x;
              lookTargetY = pointer.y;
            }

            const len = Math.hypot(circleX, circleY) || 1;
            speedMult = 0.84;
            desiredVx = (circleX / len) * genome.baseSpeed * speedMult;
            desiredVy = (circleY / len) * genome.baseSpeed * speedMult;
          }
        }
      }

      // Locomotion-specific kinematics ('pulse', 'glide', 'undulate', 'drift', 'benthic-drift', 'swim')
      if (genome.locomotion === 'pulse' && f.behavior !== 'evade') {
        const cycle = (((f.swimPhase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2);
        if (cycle < 0.28) {
          const pulse = Math.sin((cycle / 0.28) * Math.PI);
          const thrust = 0.52 + pulse * 1.15;
          desiredVx *= thrust;
          desiredVy = desiredVy * thrust - genome.baseSpeed * 0.18 * pulse;
          speedMult *= 1.32;
        } else {
          desiredVx *= 0.48;
          desiredVy *= 0.48;
          speedMult *= 0.58;
        }
      } else if (genome.locomotion === 'undulate') {
        desiredVy += Math.sin(f.swimPhase * 0.7) * genome.baseSpeed * 0.16;
      } else if (genome.locomotion === 'benthic-drift' && f.behavior === 'wander') {
        desiredVy += Math.sin(this.state.time * 1.4 + f.id) * 6;
        speedMult *= 0.72;
      } else if (genome.locomotion === 'drift') {
        speedMult *= 0.82;
      }

      // Personal-space neighbor separation (min 42px) so creatures never stack into a ball
      let sepX = 0;
      let sepY = 0;
      for (const other of fish) {
        if (other.id === f.id) continue;
        if (f.targetFishId === other.id) continue;
        const dx = f.x - other.x;
        const dy = f.y - other.y;
        const dist = Math.hypot(dx, dy);
        const minSpace = Math.max(42, (effLen + getEffectiveLength(other)) * 0.42);
        if (dist > 0.01 && dist < minSpace) {
          const push = ((minSpace - dist) / minSpace) * 115;
          sepX += (dx / dist) * push;
          sepY += (dy / dist) * push;
        }
      }

      // Smooth quadratic wall-turn force (150px horizontal, 110px vertical)
      let wallX = 0;
      let wallY = 0;
      if (f.x < marginX) {
        const ratio = clamp((marginX - f.x) / marginX, 0, 1.3);
        wallX += ratio * ratio * genome.baseSpeed * 2.85;
      } else if (f.x > width - marginX) {
        const ratio = clamp((f.x - (width - marginX)) / marginX, 0, 1.3);
        wallX -= ratio * ratio * genome.baseSpeed * 2.85;
      }
      if (f.y < marginTop) {
        const ratio = clamp((marginTop - f.y) / marginTop, 0, 1.3);
        wallY += ratio * ratio * genome.baseSpeed * 2.95;
      } else if (f.y > height - marginBottom) {
        const ratio = clamp((f.y - (height - marginBottom)) / marginBottom, 0, 1.3);
        wallY -= ratio * ratio * genome.baseSpeed * 2.95;
      }

      const flow = sampleCurrent(f.x, f.y, this.state.time);
      const steerVx = desiredVx + sepX + wallX + flow.x * 0.35;
      const steerVy = desiredVy + sepY + wallY + flow.y * 0.35;
      const steerFactor = Math.min(1, dt * genome.turnRate);

      f.vx += (steerVx - f.vx) * steerFactor;
      f.vy += (steerVy - f.vy) * steerFactor;

      const depthSpeedMult = 0.75 + f.depth * 0.4;
      const maxSpeed = genome.baseSpeed * speedMult * depthSpeedMult;
      const minSpeed = genome.baseSpeed * 0.42 * depthSpeedMult;
      const speed = Math.hypot(f.vx, f.vy);
      if (speed > maxSpeed) {
        f.vx = (f.vx / speed) * maxSpeed;
        f.vy = (f.vy / speed) * maxSpeed;
      } else if (speed < minSpeed && speed > 0.001) {
        f.vx = (f.vx / speed) * minSpeed;
        f.vy = (f.vy / speed) * minSpeed;
      }

      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.y = clamp(f.y, 20, Math.max(24, height - 24));

      // Smooth heading and vertical flip hysteresis so dorsal fin stays upright
      const targetHeading = Math.atan2(f.vy, f.vx);
      const diff = normalizeAngle(targetHeading - f.heading);
      f.heading = normalizeAngle(f.heading + diff * Math.min(1, dt * 8.5));

      const cosH = Math.cos(f.heading);
      if (cosH > 0.14) f.targetFlipY = 1;
      else if (cosH < -0.14) f.targetFlipY = -1;
      f.flipY += (f.targetFlipY - f.flipY) * Math.min(1, dt * 10);

      f.jawOpen += (wantJawOpen - f.jawOpen) * Math.min(1, dt * 14);

      // Gentle 3D depth drift across full far-to-near water column
      if (f.behavior === 'wander' && this.simRng.chance(dt * 0.35)) {
        f.targetDepth = clamp(f.targetDepth + this.simRng.range(-0.26, 0.26), 0.04, 0.98);
      }
      f.depth += (f.targetDepth - f.depth) * Math.min(1, dt * 1.1);

      // Reactive eye look vector in fish local space
      let targetEyeX = 0;
      let targetEyeY = 0;
      if (lookTargetX !== null && lookTargetY !== null) {
        const ldx = lookTargetX - f.x;
        const ldy = lookTargetY - f.y;
        const ldist = Math.hypot(ldx, ldy) || 1;
        const c = Math.cos(-f.heading);
        const s = Math.sin(-f.heading);
        const localLookX = (ldx * c - ldy * s) / ldist;
        const localLookY = ((ldx * s + ldy * c) / ldist) * (f.flipY >= 0 ? 1 : -1);
        targetEyeX = clamp(localLookX, -1, 1);
        targetEyeY = clamp(localLookY, -1, 1);
      }
      f.eyeLookX += (targetEyeX - f.eyeLookX) * Math.min(1, dt * 8);
      f.eyeLookY += (targetEyeY - f.eyeLookY) * Math.min(1, dt * 8);

      // Slipstream / bio wake trail sampling during active maneuvers or fast bioluminescence
      const fastTrail =
        speed > genome.baseSpeed * 0.96 ||
        f.behavior === 'lunge' ||
        f.behavior === 'evade' ||
        (genome.hasBio && speed > genome.baseSpeed * 0.8);
      f.trailSampleTimer += dt;
      if (fastTrail) {
        if (f.trailSampleTimer >= 0.045) {
          f.trailSampleTimer = 0;
          const tailOffset = effLen * 0.52;
          f.trail.push({
            x: f.x - Math.cos(f.heading) * tailOffset,
            y: f.y - Math.sin(f.heading) * tailOffset,
          });
          if (f.trail.length > 10) {
            f.trail.shift();
          }
        }
      } else if (f.trail.length > 0 && f.trailSampleTimer >= 0.06) {
        f.trailSampleTimer = 0;
        f.trail.shift();
      }
    }
  }

  private resolvePredation(): void {
    const { fish } = this.state;
    const eatenIds = new Set<number>();

    for (const hunter of fish) {
      if (eatenIds.has(hunter.id)) continue;
      if (hunter.targetFishId === null) continue;
      if (hunter.behavior !== 'pursue' && hunter.behavior !== 'lunge') continue;

      const target = fish.find((other) => other.id === hunter.targetFishId);
      if (!target || eatenIds.has(target.id)) continue;
      if (hunter.mass < target.mass * PREDATOR_MASS_RATIO) continue;

      const hunterLen = getEffectiveLength(hunter);
      const targetLen = getEffectiveLength(target);
      const mouthOffset = hunterLen * 0.4;
      const mouthX = hunter.x + Math.cos(hunter.heading) * mouthOffset;
      const mouthY = hunter.y + Math.sin(hunter.heading) * mouthOffset;

      const catchRadius = hunterLen * 0.25 + targetLen * 0.3;

      if (Math.hypot(target.x - mouthX, target.y - mouthY) <= catchRadius) {
        eatenIds.add(target.id);

        // Emit burst of bubbles and fading scale/glow particles
        const bubbleCount = this.simRng.int(6, 9);
        for (let b = 0; b < bubbleCount; b++) {
          this.spawnBubble(
            target.x + this.simRng.range(-12, 12),
            target.y + this.simRng.range(-10, 10),
            this.simRng.range(1.6, 3.8),
          );
        }

        const particleCount = 16;
        const colors = [
          target.genome.palette.primary,
          target.genome.palette.accent,
          target.genome.palette.bioGlow,
        ];
        for (let p = 0; p < particleCount; p++) {
          const angle = this.simRng.range(0, Math.PI * 2);
          const spd = this.simRng.range(24, 92);
          this.state.particles.push({
            x: target.x + this.simRng.range(-8, 8),
            y: target.y + this.simRng.range(-8, 8),
            vx: Math.cos(angle) * spd,
            vy: Math.sin(angle) * spd,
            radius: this.simRng.range(1.5, 3.4),
            color: this.simRng.pick(colors),
            alpha: 0.9,
            life: 0,
            maxLife: this.simRng.range(0.55, 1.05),
            glow: p % 2 === 0 || target.genome.hasBio,
          });
        }

        hunter.hunger = 0;
        hunter.lungeTimer = 0;
        hunter.lungeCooldown = 2.6;
        hunter.targetFishId = null;
        this.state.stats.catches++;

        const maxMass = hunter.genome.baseMass * MAX_GROWTH_MULTIPLIER;
        hunter.mass = Math.min(hunter.mass * 1.04, maxMass);
        hunter.scale = Math.sqrt(hunter.mass / hunter.genome.baseMass);
      }
    }

    if (eatenIds.size > 0) {
      if (this.state.selectedFishId !== null && eatenIds.has(this.state.selectedFishId)) {
        this.state.selectedFishId = null;
      }
      this.state.fish = fish.filter((f) => !eatenIds.has(f.id));
      for (const f of this.state.fish) {
        if (f.targetFishId !== null && eatenIds.has(f.targetFishId)) {
          f.targetFishId = null;
        }
      }

      // Constant-population respawn outside left/right edge
      for (let i = 0; i < eatenIds.size; i++) {
        this.spawnEdgeFish(this.getRespawnBias());
      }
    }
  }

  private updateEffects(dt: number): void {
    const { particles, ripples, discharges } = this.state;

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i] as Particle;
      p.life += dt;
      p.vx *= Math.pow(0.12, dt);
      p.vy *= Math.pow(0.12, dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life >= p.maxLife) {
        particles.splice(i, 1);
      }
    }

    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i] as (typeof ripples)[number];
      r.elapsed += dt;
      const t = clamp(r.elapsed / r.duration, 0, 1);
      r.radius = 4 + (r.maxRadius - 4) * (1 - (1 - t) * (1 - t));
      if (r.elapsed >= r.duration) {
        ripples.splice(i, 1);
      }
    }

    for (let i = discharges.length - 1; i >= 0; i--) {
      const d = discharges[i] as (typeof discharges)[number];
      d.elapsed += dt;
      if (d.elapsed >= d.duration) {
        discharges.splice(i, 1);
      }
    }
  }
}
