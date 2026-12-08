export type FishArchetype =
  | 'torpedo'
  | 'disc'
  | 'hunter'
  | 'jellyfish'
  | 'leviathan'
  | 'siphonophore';

export type BodyChassisStyle =
  | 'torpedo'
  | 'disc'
  | 'ribbon'
  | 'leviathan'
  | 'bulbous'
  | 'ray-wing'
  | 'medusa-bell'
  | 'siphonophore'
  | 'mantle'
  | 'lancet'
  | 'crested'
  | 'segmented';

export type HeadStyle =
  | 'sleek'
  | 'armored-plate'
  | 'dorsal-crown'
  | 'angler-lure'
  | 'twin-horns'
  | 'bell-dome'
  | 'sensory-frill'
  | 'lantern-crest'
  | 'hooked-jaw'
  | 'sensor-hood';

export type TailStyle =
  | 'forked'
  | 'crescent'
  | 'fan'
  | 'ribbon-tail'
  | 'jagged'
  | 'tentacle-cluster'
  | 'siphonophore-plumes'
  | 'whip'
  | 'paddle'
  | 'twin-lobe';

export type AppendageStyle =
  | 'sweeping-wings'
  | 'pectoral-fans'
  | 'spiny-rays'
  | 'barbel-whiskers'
  | 'keel-fins'
  | 'trailing-feelers'
  | 'finlets'
  | 'auricles'
  | 'ventral-claspers'
  | 'none';

export type PatternType =
  | 'tiger-bars'
  | 'lateral-stripes'
  | 'bio-spots'
  | 'speckles'
  | 'gradient-belly'
  | 'mottled'
  | 'armor-segments'
  | 'netted';

export type SizeTier = 'tiny' | 'medium' | 'giant';

export type TaxonomicGroup =
  | 'Cartilaginous Fish'
  | 'Bony Fish'
  | 'Marine Mammals'
  | 'Marine Reptiles'
  | 'Cephalopods & Mollusks'
  | 'Crustaceans & Arthropods'
  | 'Cnidarians & Invertebrates'
  | 'Abyssal & Alien Variants';

export type LocomotionMode =
  | 'swim'
  | 'glide'
  | 'undulate'
  | 'pulse'
  | 'drift'
  | 'benthic-drift';

export type SignatureFeature =
  | 'none'
  | 'hammer-head'
  | 'saw-rostrum'
  | 'thresher-tail'
  | 'goblin-snout'
  | 'mola-disc'
  | 'billfish-rostrum'
  | 'sail-dorsal'
  | 'seahorse-curl'
  | 'narwhal-tusk'
  | 'whale-fluke'
  | 'pinniped-flippers'
  | 'turtle-shell'
  | 'croc-snout'
  | 'octopus-arms'
  | 'squid-mantle'
  | 'nautilus-spiral'
  | 'bivalve-shell'
  | 'nudibranch-frill'
  | 'crab-carapace'
  | 'lobster-tail'
  | 'radial-star'
  | 'urchin-spines'
  | 'anemone-crown'
  | 'barreleye-dome'
  | 'pelican-gape';

export interface BaseSpeciesDef {
  id: string;
  name: string;
  scientificName: string;
  group: TaxonomicGroup;
  locomotion: LocomotionMode;
  signatureFeature: SignatureFeature;
  archetype: FishArchetype;
  chassis: BodyChassisStyle;
  headStyle: HeadStyle;
  tailStyle: TailStyle;
  appendageStyle: AppendageStyle;
  pattern: PatternType;
  paletteIndex: number;
  sizeTier: SizeTier;
  aggressionRange: [number, number];
  bioChance: number;
  electricChance: number;
  bodyLengthRange: [number, number];
  depthRatioRange: [number, number];
}

export type BioPlacement =
  | 'lateral-dots'
  | 'fin-tips'
  | 'belly-photophores'
  | 'dorsal-spines'
  | 'angler-lure';

export type BioPulseMode = 'steady' | 'sine' | 'heartbeat' | 'wave' | 'startle';

export type SpawnBias = 'random' | 'predator' | 'prey-or-electric';

export type FishBehavior =
  | 'wander'
  | 'pursue'
  | 'lunge'
  | 'evade'
  | 'feed'
  | 'stunned'
  | 'flee-stun';

export interface FishPalette {
  primary: string;
  secondary: string;
  belly: string;
  fin: string;
  finEdge: string;
  accent: string;
  bioGlow: string;
  eyeIris: string;
  electricColor: string;
  armorLight: string;
  armorDark: string;
}

export interface PatternSpot {
  /** Normalized x in [-0.45, 0.42] relative to bodyLength. */
  nx: number;
  /** Normalized y in [-0.38, 0.38] relative to bodyHeight. */
  ny: number;
  /** Radius relative to min(bodyLength, bodyHeight). */
  r: number;
  shade: 'light' | 'dark' | 'accent';
}

export interface FishGenome {
  seed: number;
  speciesId: string;
  baseSpeciesName: string;
  scientificName: string;
  speciesName: string;
  group: TaxonomicGroup;
  locomotion: LocomotionMode;
  signatureFeature: SignatureFeature;
  archetype: FishArchetype;
  chassis: BodyChassisStyle;
  headStyle: HeadStyle;
  appendageStyle: AppendageStyle;
  sizeTier: SizeTier;
  baseScale: number;
  hasBarbels: boolean;

  // Alien / specialized morphology parameters
  bellRibs: number;
  tentacleCount: number;
  plumeCount: number;
  crownSpikes: number;

  // Proportions
  bodyLength: number;
  bodyDepthRatio: number;
  noseTaper: number;
  bellyCurve: number;
  peduncleWidth: number;
  baseMass: number;

  // Procedural Fins
  tailStyle: TailStyle;
  tailLength: number;
  tailSpread: number;
  dorsalCount: 1 | 2;
  dorsalHeight: number;
  dorsalStart: number;
  dorsalEnd: number;
  dorsalSwept: number;
  pectoralLength: number;
  pectoralWidth: number;
  hasPelvic: boolean;
  hasAnal: boolean;
  analLength: number;
  finRayCount: number;
  finSharpness: number;

  // Color Palette & Markings
  palette: FishPalette;
  pattern: PatternType;
  patternDensity: number;
  patternSpots: PatternSpot[];

  // Behavior & Predator Morphological Tells
  aggression: number;
  isPredatorMorph: boolean;
  baseSpeed: number;
  turnRate: number;
  swimFreq: number;
  swimAmp: number;

  // Bioluminescence (~55% of fish)
  hasBio: boolean;
  bioPlacement: BioPlacement;
  bioPulseMode: BioPulseMode;
  bioPulseRate: number;
  bioNodeCount: number;
  bioIntensity: number;

  // Electric Trait (~20% of fish)
  hasElectric: boolean;
  shockRadius: number;
  rechargeDuration: number;
}

export interface FishState {
  id: number;
  genome: FishGenome;
  x: number;
  y: number;
  vx: number;
  vy: number;
  heading: number;
  flipY: number;
  targetFlipY: number;

  mass: number;
  scale: number;
  hunger: number;
  behavior: FishBehavior;
  targetFishId: number | null;
  targetFoodId: number | null;

  wanderAngle: number;
  swimPhase: number;
  bioPhase: number;
  startleLevel: number;
  jawOpen: number;

  lungeTimer: number;
  lungeCooldown: number;

  charge: number;
  passiveArcTimer: number;
  passiveArcDuration: number;
  passiveArcSeed: number;

  stunTimer: number;
  fleeStunTimer: number;
  stunSourceX: number;
  stunSourceY: number;

  depth: number;
  targetDepth: number;
  eyeLookX: number;
  eyeLookY: number;
  trail: Array<{ x: number; y: number }>;
  trailSampleTimer: number;

  cornerEscapeTimer: number;
  escapeX: number;
  escapeY: number;
  wanderTargetX: number;
  wanderTargetY: number;
  wanderRetargetTimer: number;

  age: number;
}

export interface FoodPellet {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  phase: number;
  life: number;
  maxLife: number;
  eaten: boolean;
}

export interface Bubble {
  x: number;
  y: number;
  vy: number;
  radius: number;
  wobblePhase: number;
  wobbleAmp: number;
  alpha: number;
  life: number;
  maxLife: number;
  isForeground: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  glow: boolean;
}

export interface WaterRipple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  elapsed: number;
  duration: number;
}

export interface ElectricBoltTarget {
  targetX: number;
  targetY: number;
  seed: number;
}

export interface ElectricDischarge {
  x: number;
  y: number;
  maxRadius: number;
  elapsed: number;
  duration: number;
  color: string;
  bolts: ElectricBoltTarget[];
}

export interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  phase: number;
  isForeground: boolean;
}

export interface LightShaft {
  topX: number;
  width: number;
  skew: number;
  alpha: number;
  phase: number;
}

export interface FloraStem {
  offsetX: number;
  height: number;
  curve: number;
  width: number;
  phase: number;
  hasTipGlow: boolean;
}

export interface FloraCluster {
  x: number;
  stems: FloraStem[];
}

export interface RockSilhouette {
  x: number;
  width: number;
  height: number;
  ridgeOffsets: number[];
}

export interface PointerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  active: boolean;
}

export interface EcosystemStats {
  catches: number;
  shocks: number;
}

export interface TankSimulationState {
  width: number;
  height: number;
  time: number;
  reducedMotion: boolean;
  nextEntityId: number;
  pointer: PointerState;
  selectedFishId: number | null;
  stats: EcosystemStats;
  fish: FishState[];
  food: FoodPellet[];
  bubbles: Bubble[];
  particles: Particle[];
  ripples: WaterRipple[];
  discharges: ElectricDischarge[];
  motes: AmbientMote[];
  lightShafts: LightShaft[];
  flora: FloraCluster[];
  rocks: RockSilhouette[];
}

export interface TankOptions {
  reducedMotion?: boolean;
}
