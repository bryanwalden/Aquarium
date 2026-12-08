import { SeededRNG } from './rng';
import { SPECIES_CATALOG } from './speciesCatalog';
import type {
  AppendageStyle,
  BaseSpeciesDef,
  BioPlacement,
  BioPulseMode,
  BodyChassisStyle,
  FishArchetype,
  FishGenome,
  FishPalette,
  FishState,
  HeadStyle,
  PatternSpot,
  PatternType,
  SizeTier,
  SpawnBias,
  TailStyle,
  TaxonomicGroup,
} from './types';

export { SPECIES_CATALOG };
export const BASE_SPECIES_CATALOG: readonly BaseSpeciesDef[] = SPECIES_CATALOG;

export const PREDATOR_AGGRESSION_THRESHOLD = 0.65;
export const PREDATOR_MORPH_MASS_THRESHOLD = 72;

export const BODY_CHASSIS_STYLES: readonly BodyChassisStyle[] = [
  'torpedo',
  'disc',
  'ribbon',
  'leviathan',
  'bulbous',
  'ray-wing',
  'medusa-bell',
  'siphonophore',
  'mantle',
  'lancet',
  'crested',
  'segmented',
];

export const HEAD_STYLES: readonly HeadStyle[] = [
  'sleek',
  'armored-plate',
  'dorsal-crown',
  'angler-lure',
  'twin-horns',
  'bell-dome',
  'sensory-frill',
  'lantern-crest',
  'hooked-jaw',
  'sensor-hood',
];

export const TAIL_STYLES: readonly TailStyle[] = [
  'forked',
  'crescent',
  'fan',
  'ribbon-tail',
  'jagged',
  'tentacle-cluster',
  'siphonophore-plumes',
  'whip',
  'paddle',
  'twin-lobe',
];

export const APPENDAGE_STYLES: readonly AppendageStyle[] = [
  'sweeping-wings',
  'pectoral-fans',
  'spiny-rays',
  'barbel-whiskers',
  'keel-fins',
  'trailing-feelers',
  'finlets',
  'auricles',
  'ventral-claspers',
  'none',
];

export const PATTERN_STYLES: readonly PatternType[] = [
  'tiger-bars',
  'lateral-stripes',
  'bio-spots',
  'speckles',
  'gradient-belly',
  'mottled',
  'armor-segments',
  'netted',
];

export const BIO_PULSE_MODES: readonly BioPulseMode[] = [
  'steady',
  'sine',
  'heartbeat',
  'wave',
  'startle',
];

export const TAXONOMIC_GROUPS: readonly TaxonomicGroup[] = [
  'Cartilaginous Fish',
  'Bony Fish',
  'Marine Mammals',
  'Marine Reptiles',
  'Cephalopods & Mollusks',
  'Crustaceans & Arthropods',
  'Cnidarians & Invertebrates',
  'Abyssal & Alien Variants',
];

interface PalettePreset {
  name: string;
  primaryHue: [number, number];
  secondaryOffset: number;
  accentHue: [number, number];
  bioHue: [number, number];
  satRange: [number, number];
  lightRange: [number, number];
}

// 12 subdued abyssal & alien palettes so bodies sit naturally inside dark water
export const ABYSSAL_PALETTES: readonly PalettePreset[] = [
  {
    name: 'deep-teal',
    primaryHue: [178, 198],
    secondaryOffset: 22,
    accentHue: [24, 42],
    bioHue: [170, 192],
    satRange: [36, 56],
    lightRange: [20, 34],
  },
  {
    name: 'indigo',
    primaryHue: [222, 246],
    secondaryOffset: 24,
    accentHue: [186, 206],
    bioHue: [188, 212],
    satRange: [38, 58],
    lightRange: [18, 32],
  },
  {
    name: 'coral-umber',
    primaryHue: [10, 26],
    secondaryOffset: -16,
    accentHue: [178, 196],
    bioHue: [30, 48],
    satRange: [42, 62],
    lightRange: [24, 38],
  },
  {
    name: 'bronze-amber',
    primaryHue: [32, 46],
    secondaryOffset: -18,
    accentHue: [188, 210],
    bioHue: [42, 56],
    satRange: [44, 62],
    lightRange: [24, 38],
  },
  {
    name: 'abyss-violet',
    primaryHue: [262, 288],
    secondaryOffset: -24,
    accentHue: [174, 196],
    bioHue: [282, 314],
    satRange: [36, 56],
    lightRange: [18, 32],
  },
  {
    name: 'slate-cyan',
    primaryHue: [190, 210],
    secondaryOffset: 20,
    accentHue: [342, 358],
    bioHue: [178, 198],
    satRange: [38, 60],
    lightRange: [22, 36],
  },
  {
    name: 'oxblood-crimson',
    primaryHue: [344, 360],
    secondaryOffset: -22,
    accentHue: [36, 52],
    bioHue: [348, 366],
    satRange: [40, 62],
    lightRange: [20, 34],
  },
  {
    name: 'jade-kelp',
    primaryHue: [148, 170],
    secondaryOffset: 20,
    accentHue: [42, 58],
    bioHue: [152, 176],
    satRange: [34, 54],
    lightRange: [18, 32],
  },
  {
    name: 'obsidian-gold',
    primaryHue: [206, 224],
    secondaryOffset: -18,
    accentHue: [38, 52],
    bioHue: [44, 60],
    satRange: [22, 42],
    lightRange: [14, 26],
  },
  {
    name: 'plum-magenta',
    primaryHue: [294, 322],
    secondaryOffset: -26,
    accentHue: [178, 198],
    bioHue: [302, 334],
    satRange: [36, 56],
    lightRange: [20, 34],
  },
  {
    name: 'copper-rust',
    primaryHue: [18, 32],
    secondaryOffset: -14,
    accentHue: [164, 186],
    bioHue: [28, 44],
    satRange: [40, 58],
    lightRange: [20, 34],
  },
  {
    name: 'glacial-cobalt',
    primaryHue: [204, 226],
    secondaryOffset: 18,
    accentHue: [162, 182],
    bioHue: [192, 214],
    satRange: [40, 60],
    lightRange: [22, 36],
  },
];

export const PART_COMBINATION_COUNT =
  BODY_CHASSIS_STYLES.length *
  HEAD_STYLES.length *
  TAIL_STYLES.length *
  APPENDAGE_STYLES.length *
  PATTERN_STYLES.length;

export const TOTAL_TRAIT_COMBINATIONS =
  PART_COMBINATION_COUNT * ABYSSAL_PALETTES.length * BIO_PULSE_MODES.length * 2;

function wrapHue(h: number): number {
  const mod = h % 360;
  return mod < 0 ? mod + 360 : mod;
}

function hsl(h: number, s: number, l: number): string {
  return `hsl(${Math.round(wrapHue(h))} ${Math.round(s)}% ${Math.round(l)}%)`;
}

function hsla(h: number, s: number, l: number, a: number): string {
  return `hsla(${Math.round(wrapHue(h))} ${Math.round(s)}% ${Math.round(l)}% / ${a.toFixed(2)})`;
}

function generatePalette(
  rng: SeededRNG,
  paletteIndex: number,
  isPredator: boolean,
  archetype: FishArchetype,
): FishPalette {
  const preset = ABYSSAL_PALETTES[paletteIndex % ABYSSAL_PALETTES.length]!;
  const h1 = rng.range(preset.primaryHue[0], preset.primaryHue[1]);
  const s1 = rng.range(preset.satRange[0], preset.satRange[1]);
  const l1 = rng.range(preset.lightRange[0], preset.lightRange[1]) - (isPredator ? 4 : 0);

  const h2 = wrapHue(h1 + preset.secondaryOffset + rng.range(-10, 10));
  const s2 = Math.min(68, s1 + rng.range(-6, 10));
  const l2 = Math.max(12, l1 - rng.range(5, 12));

  const accentH = rng.range(preset.accentHue[0], preset.accentHue[1]);
  const bioH = rng.range(preset.bioHue[0], preset.bioHue[1]);

  const armorHue = archetype === 'leviathan' ? rng.range(34, 48) : rng.range(28, 46);
  const armorSat = archetype === 'leviathan' ? rng.range(54, 74) : rng.range(26, 48);

  return {
    primary: hsl(h1, s1, Math.max(15, l1)),
    secondary: hsl(h2, s2, l2),
    belly: hsl(wrapHue(h1 + 8), Math.max(18, s1 - 18), Math.min(64, l1 + 22)),
    fin: hsla(h2, Math.min(72, s2 + 8), Math.min(54, l1 + 12), 0.64),
    finEdge: hsl(accentH, 74, 62),
    accent: hsl(accentH, 76, 58),
    bioGlow: hsl(bioH, 92, 66),
    eyeIris:
      archetype === 'leviathan'
        ? hsl(rng.range(36, 50), 86, 62)
        : isPredator
          ? hsl(rng.range(20, 44), 86, 58)
          : hsl(accentH, 68, 62),
    electricColor: rng.chance(0.5) ? 'hsl(192 96% 72%)' : 'hsl(206 96% 76%)',
    armorLight: hsl(armorHue, armorSat, archetype === 'leviathan' ? 56 : 44),
    armorDark: hsl(armorHue - 8, Math.max(20, armorSat - 14), archetype === 'leviathan' ? 24 : 18),
  };
}

function chassisToArchetype(chassis: BodyChassisStyle, isPredatory: boolean): FishArchetype {
  switch (chassis) {
    case 'medusa-bell':
      return 'jellyfish';
    case 'siphonophore':
      return 'siphonophore';
    case 'leviathan':
    case 'crested':
      return isPredatory ? 'leviathan' : 'disc';
    case 'disc':
    case 'ray-wing':
      return 'disc';
    case 'lancet':
    case 'bulbous':
    case 'segmented':
      return isPredatory ? 'hunter' : 'torpedo';
    case 'mantle':
    case 'ribbon':
    case 'torpedo':
    default:
      return isPredatory ? 'hunter' : 'torpedo';
  }
}

function resolveForcedChassis(
  rng: SeededRNG,
  forced?: BodyChassisStyle | FishArchetype | TaxonomicGroup,
): { chassis?: BodyChassisStyle; group?: TaxonomicGroup } {
  if (!forced) return {};
  if ((TAXONOMIC_GROUPS as readonly string[]).includes(forced)) {
    return { group: forced as TaxonomicGroup };
  }
  if ((BODY_CHASSIS_STYLES as readonly string[]).includes(forced)) {
    return { chassis: forced as BodyChassisStyle };
  }
  switch (forced) {
    case 'jellyfish':
      return { chassis: 'medusa-bell' };
    case 'siphonophore':
      return { chassis: 'siphonophore' };
    case 'leviathan':
      return { chassis: 'leviathan' };
    case 'hunter':
      return { chassis: rng.pick(['lancet', 'bulbous', 'segmented', 'crested'] as const) };
    case 'disc':
      return { chassis: rng.pick(['disc', 'ray-wing'] as const) };
    case 'torpedo':
    default:
      return { chassis: rng.pick(['torpedo', 'mantle', 'ribbon'] as const) };
  }
}

function selectBaseSpecies(
  rng: SeededRNG,
  bias: SpawnBias,
  forced?: BodyChassisStyle | FishArchetype | TaxonomicGroup,
): BaseSpeciesDef {
  const filter = resolveForcedChassis(rng, forced);
  let pool = SPECIES_CATALOG;

  if (filter.group) {
    const byGroup = pool.filter((s) => s.group === filter.group);
    if (byGroup.length > 0) pool = byGroup;
  } else if (filter.chassis) {
    const byChassis = pool.filter((s) => s.chassis === filter.chassis);
    if (byChassis.length > 0) pool = byChassis;
  }

  if (bias === 'predator') {
    const predPool = pool.filter(
      (s) => s.aggressionRange[1] > PREDATOR_AGGRESSION_THRESHOLD && s.sizeTier !== 'tiny',
    );
    if (predPool.length > 0) {
      pool = predPool;
    }
  } else if (bias === 'prey-or-electric') {
    const preyPool = pool.filter(
      (s) => s.aggressionRange[1] <= PREDATOR_AGGRESSION_THRESHOLD || s.electricChance >= 0.25,
    );
    if (preyPool.length > 0) {
      pool = preyPool;
    }
  }

  return rng.pick(pool);
}

function generatePatternSpots(
  rng: SeededRNG,
  pattern: PatternType,
  density: number,
): PatternSpot[] {
  if (pattern !== 'bio-spots' && pattern !== 'mottled' && pattern !== 'speckles') {
    return [];
  }
  const count =
    pattern === 'speckles'
      ? Math.round(18 + density * 18)
      : pattern === 'bio-spots'
        ? Math.round(10 + density * 14)
        : Math.round(12 + density * 14);
  const spots: PatternSpot[] = [];
  for (let i = 0; i < count; i++) {
    const shade = rng.weightedPick([
      { item: 'accent' as const, weight: pattern === 'bio-spots' ? 58 : pattern === 'speckles' ? 42 : 24 },
      { item: 'light' as const, weight: pattern === 'speckles' ? 44 : 28 },
      { item: 'dark' as const, weight: pattern === 'mottled' ? 48 : 14 },
    ]);
    spots.push({
      nx: rng.range(-0.36, 0.34),
      ny: rng.range(-0.34, 0.34),
      r:
        pattern === 'speckles'
          ? rng.range(0.014, 0.032)
          : pattern === 'bio-spots'
            ? rng.range(0.032, 0.072)
            : rng.range(0.06, 0.14),
      shade,
    });
  }
  return spots;
}

export function generateFishGenome(
  seed: number,
  bias: SpawnBias = 'random',
  forcedFilter?: BodyChassisStyle | FishArchetype | TaxonomicGroup,
): FishGenome {
  const rng = new SeededRNG(seed);
  const species = selectBaseSpecies(rng, bias, forcedFilter);

  const chassis = species.chassis;
  const preserveSignature = species.signatureFeature !== 'none';

  // Per-specimen part variations while keeping iconic signature silhouettes intact
  const headStyle = !preserveSignature && rng.chance(0.18) ? rng.pick(HEAD_STYLES) : species.headStyle;
  const tailStyle = !preserveSignature && rng.chance(0.14) ? rng.pick(TAIL_STYLES) : species.tailStyle;
  const appendageStyle = rng.chance(0.18) ? rng.pick(APPENDAGE_STYLES) : species.appendageStyle;
  const pattern = rng.chance(0.22) ? rng.pick(PATTERN_STYLES) : species.pattern;
  const paletteIndex = rng.chance(0.16)
    ? rng.int(0, ABYSSAL_PALETTES.length - 1)
    : species.paletteIndex;

  let sizeTier: SizeTier = species.sizeTier;
  if (bias === 'predator' && sizeTier === 'tiny') {
    sizeTier = rng.chance(0.7) ? 'giant' : 'medium';
  } else if (bias === 'prey-or-electric' && sizeTier === 'giant') {
    sizeTier = rng.chance(0.45) ? 'tiny' : 'medium';
  }

  const baseScale =
    sizeTier === 'tiny'
      ? rng.range(0.45, 0.65)
      : sizeTier === 'giant'
        ? rng.range(1.75, 2.65)
        : rng.range(0.9, 1.25);

  const bodyLength = rng.range(species.bodyLengthRange[0], species.bodyLengthRange[1]);
  const bodyDepthRatio = rng.range(species.depthRatioRange[0], species.depthRatioRange[1]);
  const noseTaper =
    chassis === 'lancet' || chassis === 'torpedo'
      ? rng.range(0.6, 0.92)
      : chassis === 'bulbous' || chassis === 'leviathan'
        ? rng.range(0.25, 0.56)
        : rng.range(0.4, 0.8);
  const bellyCurve =
    chassis === 'disc' || chassis === 'bulbous' ? rng.range(0.62, 0.98) : rng.range(0.32, 0.72);
  const peduncleWidth =
    chassis === 'ribbon' || chassis === 'segmented' ? rng.range(0.22, 0.36) : rng.range(0.14, 0.28);

  let aggression = rng.range(species.aggressionRange[0], species.aggressionRange[1]);
  if (bias === 'predator') {
    aggression = Math.max(aggression, rng.range(0.72, 0.96));
  } else if (bias === 'prey-or-electric') {
    aggression = Math.min(aggression, rng.range(0.08, 0.56));
  }
  if (
    chassis === 'medusa-bell' ||
    chassis === 'siphonophore' ||
    species.locomotion === 'benthic-drift'
  ) {
    aggression = Math.min(aggression, rng.range(0.08, 0.48));
  }

  const areaFactor =
    chassis === 'disc' || chassis === 'ray-wing'
      ? 0.72
      : chassis === 'leviathan' || chassis === 'bulbous'
        ? 0.92
        : chassis === 'medusa-bell'
          ? 0.62
          : chassis === 'siphonophore'
            ? 0.56
            : 0.76;

  const baseMass =
    Math.round(areaFactor * (bodyLength / 52) * Math.pow(baseScale, 2.2) * 54 * 10) / 10;

  const isPredatorMorph =
    chassis !== 'medusa-bell' &&
    chassis !== 'siphonophore' &&
    species.group !== 'Marine Mammals' &&
    aggression > PREDATOR_AGGRESSION_THRESHOLD &&
    baseMass >= PREDATOR_MORPH_MASS_THRESHOLD;

  const archetype = chassisToArchetype(chassis, aggression > PREDATOR_AGGRESSION_THRESHOLD);

  const tailLength =
    tailStyle === 'whip' || tailStyle === 'siphonophore-plumes' || tailStyle === 'ribbon-tail'
      ? bodyLength * rng.range(0.42, 0.68)
      : tailStyle === 'tentacle-cluster'
        ? bodyLength * rng.range(0.55, 0.88)
        : bodyLength * rng.range(0.24, 0.38);

  const tailSpread =
    chassis === 'leviathan' || chassis === 'crested'
      ? bodyLength * bodyDepthRatio * rng.range(0.76, 1.08)
      : bodyLength * bodyDepthRatio * rng.range(0.55, 0.92);

  const finSharpness = isPredatorMorph ? rng.range(0.76, 1.0) : rng.range(0.18, 0.68);
  const dorsalCount: 1 | 2 =
    chassis === 'leviathan' || chassis === 'crested'
      ? 1
      : rng.chance(isPredatorMorph ? 0.48 : 0.25)
        ? 2
        : 1;

  const dorsalHeight =
    bodyLength *
    bodyDepthRatio *
    (chassis === 'disc' || chassis === 'crested' || chassis === 'leviathan'
      ? rng.range(0.48, 0.8)
      : rng.range(0.34, 0.62));

  const dorsalStart = rng.range(-0.1, 0.1);
  const dorsalEnd = rng.range(-0.34, -0.14);
  const dorsalSwept = rng.range(0.14, 0.36) * (0.75 + finSharpness * 0.5);

  const pectoralLength =
    appendageStyle === 'sweeping-wings' || chassis === 'ray-wing'
      ? bodyLength * rng.range(0.34, 0.48)
      : bodyLength * rng.range(0.18, 0.3);
  const pectoralWidth =
    appendageStyle === 'sweeping-wings' || chassis === 'ray-wing'
      ? pectoralLength * rng.range(0.48, 0.7)
      : pectoralLength * rng.range(0.38, 0.65);

  const hasPelvic = appendageStyle !== 'none' && rng.chance(0.72);
  const hasAnal = chassis !== 'medusa-bell' && rng.chance(0.82);
  const analLength = bodyLength * bodyDepthRatio * rng.range(0.26, 0.48);
  const finRayCount = rng.int(4, 9);

  const palette = generatePalette(rng, paletteIndex, isPredatorMorph, archetype);
  const patternDensity = rng.range(0.38, 1.0);
  const patternSpots = generatePatternSpots(rng, pattern, patternDensity);

  const sizeSpeedFactor = sizeTier === 'tiny' ? 1.32 : sizeTier === 'giant' ? 0.62 : 0.96;
  const locomotionFactor =
    species.locomotion === 'benthic-drift'
      ? 0.52
      : species.locomotion === 'drift'
        ? 0.66
        : species.locomotion === 'pulse'
          ? 0.78
          : 1.0;

  const chassisSpeedBase =
    chassis === 'torpedo' || chassis === 'lancet'
      ? rng.range(84, 112)
      : chassis === 'leviathan' || chassis === 'bulbous'
        ? rng.range(54, 74)
        : chassis === 'medusa-bell'
          ? rng.range(36, 52)
          : chassis === 'siphonophore'
            ? rng.range(48, 68)
            : rng.range(60, 86);

  const baseSpeed = Math.max(24, chassisSpeedBase * sizeSpeedFactor * locomotionFactor);
  const turnRate =
    (chassis === 'medusa-bell'
      ? rng.range(1.5, 2.2)
      : chassis === 'leviathan'
        ? rng.range(1.6, 2.3)
        : rng.range(2.3, 3.3)) * (sizeTier === 'tiny' ? 1.24 : sizeTier === 'giant' ? 0.78 : 1.0);

  const swimFreq =
    chassis === 'medusa-bell' || species.locomotion === 'pulse'
      ? rng.range(1.9, 2.8)
      : chassis === 'siphonophore' || species.locomotion === 'undulate'
        ? rng.range(3.6, 5.4)
        : chassis === 'leviathan'
          ? rng.range(2.8, 3.8)
          : rng.range(4.4, 6.4) * (sizeTier === 'tiny' ? 1.25 : 1.0);

  const swimAmp =
    chassis === 'medusa-bell' || species.locomotion === 'pulse'
      ? rng.range(0.22, 0.34)
      : chassis === 'siphonophore' || species.locomotion === 'undulate'
        ? rng.range(0.18, 0.28)
        : chassis === 'leviathan'
          ? rng.range(0.08, 0.13)
          : rng.range(0.1, 0.18);

  const hasBio = rng.chance(species.bioChance);
  const bioPlacement: BioPlacement =
    headStyle === 'angler-lure' || headStyle === 'lantern-crest'
      ? 'angler-lure'
      : isPredatorMorph
        ? rng.weightedPick([
            { item: 'angler-lure' as const, weight: 32 },
            { item: 'lateral-dots' as const, weight: 24 },
            { item: 'dorsal-spines' as const, weight: 24 },
            { item: 'fin-tips' as const, weight: 14 },
            { item: 'belly-photophores' as const, weight: 6 },
          ])
        : rng.weightedPick([
            { item: 'lateral-dots' as const, weight: 28 },
            { item: 'fin-tips' as const, weight: 26 },
            { item: 'belly-photophores' as const, weight: 22 },
            { item: 'dorsal-spines' as const, weight: 18 },
            { item: 'angler-lure' as const, weight: 6 },
          ]);

  const bioPulseMode = rng.pick(BIO_PULSE_MODES);
  const bioPulseRate = rng.range(0.55, 1.35);
  const bioNodeCount = rng.int(4, 9);
  const bioIntensity = rng.range(0.7, 1.0);

  const electricProb =
    bias === 'prey-or-electric' ? Math.max(0.3, species.electricChance) : species.electricChance;
  const hasElectric = rng.chance(electricProb);
  const shockRadius = Math.max(78, bodyLength * baseScale * 1.45);
  const rechargeDuration = rng.range(9.2, 10.8);
  const hasBarbels =
    appendageStyle === 'barbel-whiskers' ||
    ((chassis === 'leviathan' || chassis === 'bulbous') && rng.chance(0.4));

  const bellRibs = rng.int(6, 10);
  const tentacleCount = rng.int(5, 9);
  const plumeCount = rng.int(4, 8);
  const crownSpikes = rng.int(5, 8);

  const hexTag = (seed >>> 0).toString(16).toUpperCase().padStart(4, '0').slice(-4);
  const speciesName = `${species.name} #${hexTag}`;

  return {
    seed,
    speciesId: species.id,
    baseSpeciesName: species.name,
    scientificName: species.scientificName,
    speciesName,
    group: species.group,
    locomotion: species.locomotion,
    signatureFeature: species.signatureFeature,
    archetype,
    chassis,
    headStyle,
    appendageStyle,
    sizeTier,
    baseScale,
    hasBarbels,
    bellRibs,
    tentacleCount,
    plumeCount,
    crownSpikes,
    bodyLength,
    bodyDepthRatio,
    noseTaper,
    bellyCurve,
    peduncleWidth,
    baseMass,
    tailStyle,
    tailLength,
    tailSpread,
    dorsalCount,
    dorsalHeight,
    dorsalStart,
    dorsalEnd,
    dorsalSwept,
    pectoralLength,
    pectoralWidth,
    hasPelvic,
    hasAnal,
    analLength,
    finRayCount,
    finSharpness,
    palette,
    pattern,
    patternDensity,
    patternSpots,
    aggression,
    isPredatorMorph,
    baseSpeed,
    turnRate,
    swimFreq,
    swimAmp,
    hasBio,
    bioPlacement,
    bioPulseMode,
    bioPulseRate,
    bioNodeCount,
    bioIntensity,
    hasElectric,
    shockRadius,
    rechargeDuration,
  };
}

export function createFishState(
  id: number,
  genome: FishGenome,
  x: number,
  y: number,
  vx: number,
  vy: number,
  initialHunger: number,
): FishState {
  const rng = new SeededRNG(genome.seed ^ (id * 2654435761));
  const heading = Math.atan2(vy, vx);
  const facingRight = Math.cos(heading) >= 0;

  return {
    id,
    genome,
    x,
    y,
    vx,
    vy,
    heading,
    flipY: facingRight ? 1 : -1,
    targetFlipY: facingRight ? 1 : -1,
    mass: genome.baseMass,
    scale: 1,
    hunger: initialHunger,
    behavior: 'wander',
    targetFishId: null,
    targetFoodId: null,
    wanderAngle: rng.range(0, Math.PI * 2),
    swimPhase: rng.range(0, Math.PI * 2),
    bioPhase: rng.range(0, Math.PI * 2),
    startleLevel: 0,
    jawOpen: 0,
    lungeTimer: 0,
    lungeCooldown: rng.range(0.5, 2.0),
    charge: genome.hasElectric ? rng.range(0.65, 1.0) : 0,
    passiveArcTimer: rng.range(0.8, 3.8),
    passiveArcDuration: 0,
    passiveArcSeed: rng.int(1, 0x7fffffff),
    stunTimer: 0,
    fleeStunTimer: 0,
    stunSourceX: 0,
    stunSourceY: 0,
    depth: rng.range(0.04, 0.98),
    targetDepth: rng.range(0.04, 0.98),
    eyeLookX: 0,
    eyeLookY: 0,
    trail: [],
    trailSampleTimer: 0,
    cornerEscapeTimer: 0,
    escapeX: x,
    escapeY: y,
    wanderTargetX: x,
    wanderTargetY: y,
    wanderRetargetTimer: rng.range(2.5, 5.5),
    age: 0,
  };
}
