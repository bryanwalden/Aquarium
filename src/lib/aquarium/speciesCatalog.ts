import type {
  AppendageStyle,
  BaseSpeciesDef,
  BodyChassisStyle,
  FishArchetype,
  HeadStyle,
  LocomotionMode,
  PatternType,
  SignatureFeature,
  SizeTier,
  TaxonomicGroup,
  TailStyle,
} from './types';

type SpeciesSeedRow = readonly [
  name: string,
  scientificName: string,
  group: TaxonomicGroup,
  sizeTier: SizeTier,
  locomotion: LocomotionMode,
  signatureFeature: SignatureFeature,
  chassis: BodyChassisStyle,
  headStyle: HeadStyle,
  tailStyle: TailStyle,
  appendageStyle: AppendageStyle,
  pattern: PatternType,
  paletteIndex: number,
  predatory: boolean,
  bioChance: number,
  electricChance: number,
];

function chassisToArchetype(chassis: BodyChassisStyle, predatory: boolean): FishArchetype {
  switch (chassis) {
    case 'medusa-bell':
      return 'jellyfish';
    case 'siphonophore':
      return 'siphonophore';
    case 'leviathan':
    case 'crested':
      return predatory ? 'leviathan' : 'disc';
    case 'disc':
    case 'ray-wing':
      return 'disc';
    case 'lancet':
    case 'bulbous':
    case 'segmented':
      return predatory ? 'hunter' : 'torpedo';
    case 'mantle':
    case 'ribbon':
    case 'torpedo':
    default:
      return predatory ? 'hunter' : 'torpedo';
  }
}

function defaultRangesFor(
  chassis: BodyChassisStyle,
  signature: SignatureFeature,
): { len: [number, number]; depth: [number, number] } {
  if (signature === 'mola-disc') return { len: [42, 54], depth: [0.85, 1.05] };
  if (signature === 'seahorse-curl') return { len: [42, 54], depth: [0.46, 0.62] };
  if (signature === 'radial-star' || signature === 'urchin-spines') {
    return { len: [40, 52], depth: [0.78, 0.96] };
  }
  switch (chassis) {
    case 'disc':
      return { len: [40, 54], depth: [0.68, 0.92] };
    case 'ray-wing':
      return { len: [46, 60], depth: [0.64, 0.86] };
    case 'ribbon':
      return { len: [56, 74], depth: [0.16, 0.25] };
    case 'leviathan':
      return { len: [54, 68], depth: [0.36, 0.54] };
    case 'bulbous':
      return { len: [42, 56], depth: [0.54, 0.74] };
    case 'medusa-bell':
      return { len: [38, 52], depth: [0.76, 1.0] };
    case 'siphonophore':
      return { len: [48, 66], depth: [0.28, 0.42] };
    case 'mantle':
      return { len: [44, 60], depth: [0.36, 0.52] };
    case 'lancet':
      return { len: [52, 68], depth: [0.22, 0.34] };
    case 'crested':
      return { len: [44, 58], depth: [0.48, 0.7] };
    case 'segmented':
      return { len: [48, 62], depth: [0.32, 0.48] };
    case 'torpedo':
    default:
      return { len: [44, 60], depth: [0.26, 0.38] };
  }
}

const RAW_SPECIES_ROWS: readonly SpeciesSeedRow[] = [
  // ─── Cartilaginous Fish (31) ────────────────────────────────────────────────
  ['Great White Shark', 'Carcharodon carcharias', 'Cartilaginous Fish', 'giant', 'swim', 'none', 'leviathan', 'sleek', 'crescent', 'keel-fins', 'gradient-belly', 5, true, 0.12, 0.06],
  ['Whale Shark', 'Rhincodon typus', 'Cartilaginous Fish', 'giant', 'glide', 'none', 'leviathan', 'sleek', 'crescent', 'sweeping-wings', 'bio-spots', 11, false, 0.3, 0.06],
  ['Basking Shark', 'Cetorhinus maximus', 'Cartilaginous Fish', 'giant', 'glide', 'none', 'leviathan', 'hooked-jaw', 'crescent', 'pectoral-fans', 'mottled', 10, false, 0.16, 0.06],
  ['Tiger Shark', 'Galeocerdo cuvier', 'Cartilaginous Fish', 'giant', 'swim', 'none', 'lancet', 'armored-plate', 'jagged', 'keel-fins', 'tiger-bars', 0, true, 0.14, 0.06],
  ['Hammerhead Shark (Great Hammerhead)', 'Sphyrna mokarran', 'Cartilaginous Fish', 'giant', 'swim', 'hammer-head', 'lancet', 'sleek', 'crescent', 'keel-fins', 'gradient-belly', 5, true, 0.18, 0.12],
  ['Mako Shark (Shortfin Mako)', 'Isurus oxyrinchus', 'Cartilaginous Fish', 'medium', 'swim', 'none', 'torpedo', 'sleek', 'crescent', 'keel-fins', 'gradient-belly', 11, true, 0.15, 0.06],
  ['Thresher Shark', 'Alopias vulpinus', 'Cartilaginous Fish', 'medium', 'swim', 'thresher-tail', 'torpedo', 'sleek', 'whip', 'sweeping-wings', 'gradient-belly', 1, true, 0.18, 0.06],
  ['Bull Shark', 'Carcharhinus leucas', 'Cartilaginous Fish', 'medium', 'swim', 'none', 'bulbous', 'sleek', 'forked', 'keel-fins', 'gradient-belly', 8, true, 0.12, 0.06],
  ['Nurse Shark', 'Ginglymostoma cirratum', 'Cartilaginous Fish', 'medium', 'glide', 'none', 'torpedo', 'sleek', 'paddle', 'barbel-whiskers', 'speckles', 3, false, 0.18, 0.08],
  ['Goblin Shark', 'Mitsukurina owstoni', 'Cartilaginous Fish', 'medium', 'swim', 'goblin-snout', 'lancet', 'hooked-jaw', 'jagged', 'pectoral-fans', 'mottled', 9, true, 0.42, 0.1],
  ['Greenland Shark', 'Somniosus microcephalus', 'Cartilaginous Fish', 'giant', 'glide', 'none', 'leviathan', 'armored-plate', 'paddle', 'keel-fins', 'mottled', 8, true, 0.25, 0.06],
  ['Megamouth Shark', 'Megachasma pelagios', 'Cartilaginous Fish', 'giant', 'glide', 'none', 'bulbous', 'hooked-jaw', 'crescent', 'pectoral-fans', 'gradient-belly', 1, false, 0.65, 0.06],
  ['Frilled Shark', 'Chlamydoselachus anguineus', 'Cartilaginous Fish', 'medium', 'undulate', 'none', 'ribbon', 'sensory-frill', 'ribbon-tail', 'finlets', 'mottled', 6, true, 0.35, 0.08],
  ['Wobbegong (Spotted Wobbegong)', 'Orectolobus maculatus', 'Cartilaginous Fish', 'medium', 'benthic-drift', 'none', 'ray-wing', 'sensory-frill', 'paddle', 'barbel-whiskers', 'mottled', 3, false, 0.2, 0.08],
  ['Zebra Shark', 'Stegostoma tigrinum', 'Cartilaginous Fish', 'medium', 'glide', 'none', 'torpedo', 'sleek', 'ribbon-tail', 'pectoral-fans', 'tiger-bars', 3, false, 0.22, 0.08],
  ['Lemon Shark', 'Negaprion brevirostris', 'Cartilaginous Fish', 'medium', 'swim', 'none', 'torpedo', 'sleek', 'forked', 'keel-fins', 'gradient-belly', 3, true, 0.15, 0.06],
  ['Blacktip Reef Shark', 'Carcharhinus melanopterus', 'Cartilaginous Fish', 'medium', 'swim', 'none', 'torpedo', 'sleek', 'forked', 'keel-fins', 'gradient-belly', 0, false, 0.16, 0.06],
  ['Whitetip Reef Shark', 'Triaenodon obesus', 'Cartilaginous Fish', 'medium', 'swim', 'none', 'torpedo', 'sleek', 'forked', 'keel-fins', 'speckles', 5, false, 0.18, 0.06],
  ['Oceanic Whitetip Shark', 'Carcharhinus longimanus', 'Cartilaginous Fish', 'giant', 'swim', 'none', 'leviathan', 'sleek', 'crescent', 'sweeping-wings', 'mottled', 10, true, 0.18, 0.06],
  ['Epaulette Shark', 'Hemiscyllium ocellatum', 'Cartilaginous Fish', 'tiny', 'benthic-drift', 'none', 'ribbon', 'sleek', 'paddle', 'pectoral-fans', 'bio-spots', 3, false, 0.25, 0.08],
  ['Cookie-Cutter Shark', 'Isistius brasiliensis', 'Cartilaginous Fish', 'tiny', 'swim', 'none', 'torpedo', 'hooked-jaw', 'paddle', 'keel-fins', 'gradient-belly', 6, true, 0.92, 0.1],
  ['Dwarf Lanternshark', 'Etmopterus perryi', 'Cartilaginous Fish', 'tiny', 'swim', 'none', 'torpedo', 'lantern-crest', 'forked', 'spiny-rays', 'lateral-stripes', 4, false, 0.96, 0.14],
  ['Giant Oceanic Manta Ray', 'Mobula birostris', 'Cartilaginous Fish', 'giant', 'glide', 'none', 'ray-wing', 'twin-horns', 'whip', 'sweeping-wings', 'gradient-belly', 11, false, 0.42, 0.14],
  ['Reef Manta Ray', 'Mobula alfredi', 'Cartilaginous Fish', 'medium', 'glide', 'none', 'ray-wing', 'twin-horns', 'whip', 'sweeping-wings', 'bio-spots', 0, false, 0.45, 0.14],
  ['Spotted Eagle Ray', 'Aetobatus narinari', 'Cartilaginous Fish', 'medium', 'glide', 'none', 'ray-wing', 'sleek', 'whip', 'sweeping-wings', 'bio-spots', 1, false, 0.48, 0.16],
  ['Southern Stingray', 'Hypanus americana', 'Cartilaginous Fish', 'medium', 'glide', 'none', 'ray-wing', 'sensor-hood', 'whip', 'sweeping-wings', 'mottled', 5, false, 0.22, 0.16],
  ['Blue-Spotted Ribbontail Ray', 'Taeniura lymma', 'Cartilaginous Fish', 'tiny', 'glide', 'none', 'ray-wing', 'sleek', 'ribbon-tail', 'sweeping-wings', 'bio-spots', 5, false, 0.72, 0.24],
  ['Common Torpedo (Electric Ray)', 'Torpedo torpedo', 'Cartilaginous Fish', 'medium', 'glide', 'none', 'ray-wing', 'bell-dome', 'paddle', 'sweeping-wings', 'bio-spots', 3, false, 0.65, 0.95],
  ['Smalltooth Sawfish', 'Pristis pectinata', 'Cartilaginous Fish', 'giant', 'glide', 'saw-rostrum', 'leviathan', 'armored-plate', 'forked', 'pectoral-fans', 'gradient-belly', 10, true, 0.18, 0.1],
  ['Giant Guitarfish', 'Rhynchobatus djiddensis', 'Cartilaginous Fish', 'medium', 'glide', 'none', 'ray-wing', 'sleek', 'forked', 'pectoral-fans', 'speckles', 7, false, 0.2, 0.1],
  ['Spotted Ratfish (Chimaera)', 'Hydrolagus colliei', 'Cartilaginous Fish', 'medium', 'glide', 'none', 'lancet', 'sensor-hood', 'whip', 'sweeping-wings', 'bio-spots', 4, false, 0.65, 0.16],

  // ─── Bony Fish (69) ─────────────────────────────────────────────────────────
  ['Ocean Sunfish (Mola mola)', 'Mola mola', 'Bony Fish', 'giant', 'drift', 'mola-disc', 'disc', 'sleek', 'paddle', 'pectoral-fans', 'mottled', 5, false, 0.35, 0.08],
  ['Giant Oarfish', 'Regalecus glesne', 'Bony Fish', 'giant', 'undulate', 'sail-dorsal', 'ribbon', 'dorsal-crown', 'ribbon-tail', 'trailing-feelers', 'lateral-stripes', 11, false, 0.75, 0.12],
  ['Atlantic Bluefin Tuna', 'Thunnus thynnus', 'Bony Fish', 'giant', 'swim', 'none', 'torpedo', 'sleek', 'crescent', 'finlets', 'gradient-belly', 11, true, 0.15, 0.06],
  ['Yellowfin Tuna', 'Thunnus albacares', 'Bony Fish', 'medium', 'swim', 'none', 'torpedo', 'sleek', 'crescent', 'finlets', 'lateral-stripes', 3, true, 0.18, 0.06],
  ['Atlantic Blue Marlin', 'Makaira nigricans', 'Bony Fish', 'giant', 'swim', 'billfish-rostrum', 'lancet', 'sleek', 'crescent', 'keel-fins', 'tiger-bars', 1, true, 0.22, 0.06],
  ['Black Marlin', 'Istiompax indica', 'Bony Fish', 'giant', 'swim', 'billfish-rostrum', 'lancet', 'sleek', 'crescent', 'sweeping-wings', 'gradient-belly', 8, true, 0.2, 0.06],
  ['Swordfish', 'Xiphias gladius', 'Bony Fish', 'giant', 'swim', 'billfish-rostrum', 'torpedo', 'sleek', 'crescent', 'keel-fins', 'gradient-belly', 5, true, 0.24, 0.06],
  ['Indo-Pacific Sailfish', 'Istiophorus platypterus', 'Bony Fish', 'giant', 'swim', 'sail-dorsal', 'lancet', 'dorsal-crown', 'crescent', 'finlets', 'bio-spots', 11, true, 0.35, 0.08],
  ['Mahi-Mahi (Dolphinfish)', 'Coryphaena hippurus', 'Bony Fish', 'medium', 'swim', 'none', 'crested', 'dorsal-crown', 'forked', 'finlets', 'speckles', 7, true, 0.42, 0.08],
  ['Wahoo', 'Acanthocybium solandri', 'Bony Fish', 'medium', 'swim', 'none', 'lancet', 'sleek', 'crescent', 'finlets', 'tiger-bars', 5, true, 0.18, 0.06],
  ['Goliath Grouper', 'Epinephelus itajara', 'Bony Fish', 'giant', 'swim', 'none', 'bulbous', 'armored-plate', 'fan', 'pectoral-fans', 'mottled', 10, true, 0.2, 0.06],
  ['Nassau Grouper', 'Epinephelus striatus', 'Bony Fish', 'medium', 'swim', 'none', 'bulbous', 'sleek', 'fan', 'pectoral-fans', 'tiger-bars', 2, false, 0.24, 0.08],
  ['Napoleon Wrasse (Humphead Wrasse)', 'Cheilinus undulatus', 'Bony Fish', 'giant', 'swim', 'none', 'crested', 'sensor-hood', 'fan', 'pectoral-fans', 'netted', 0, false, 0.35, 0.08],
  ['Cleaner Wrasse (Bluestreak Cleaner Wrasse)', 'Labroides dimidiatus', 'Bony Fish', 'tiny', 'swim', 'none', 'torpedo', 'sleek', 'paddle', 'pectoral-fans', 'lateral-stripes', 11, false, 0.48, 0.12],
  ['California Sheephead', 'Semicossyphus pulcher', 'Bony Fish', 'medium', 'swim', 'none', 'crested', 'hooked-jaw', 'fan', 'pectoral-fans', 'tiger-bars', 6, false, 0.22, 0.08],
  ['Parrotfish (Bumphead Parrotfish)', 'Bolbometopon muricatum', 'Bony Fish', 'giant', 'swim', 'none', 'crested', 'armored-plate', 'crescent', 'pectoral-fans', 'speckles', 7, false, 0.28, 0.08],
  ['Clownfish (Ocellaris Clownfish)', 'Amphiprion ocellaris', 'Bony Fish', 'tiny', 'swim', 'none', 'disc', 'sleek', 'fan', 'pectoral-fans', 'tiger-bars', 2, false, 0.4, 0.14],
  ['Regal Blue Tang', 'Paracanthurus hepatus', 'Bony Fish', 'tiny', 'swim', 'none', 'disc', 'sleek', 'fan', 'pectoral-fans', 'lateral-stripes', 1, false, 0.42, 0.12],
  ['Yellow Tang', 'Zebrasoma flavescens', 'Bony Fish', 'tiny', 'swim', 'none', 'disc', 'sleek', 'fan', 'pectoral-fans', 'gradient-belly', 3, false, 0.38, 0.12],
  ['Moorish Idol', 'Zanclus cornutus', 'Bony Fish', 'tiny', 'glide', 'sail-dorsal', 'disc', 'dorsal-crown', 'ribbon-tail', 'trailing-feelers', 'tiger-bars', 8, false, 0.45, 0.12],
  ['Emperor Angelfish', 'Pomacanthus imperator', 'Bony Fish', 'medium', 'glide', 'none', 'disc', 'sleek', 'fan', 'pectoral-fans', 'lateral-stripes', 1, false, 0.45, 0.12],
  ['Queen Angelfish', 'Holacanthus ciliaris', 'Bony Fish', 'medium', 'glide', 'none', 'disc', 'dorsal-crown', 'twin-lobe', 'trailing-feelers', 'netted', 0, false, 0.48, 0.12],
  ['Copperband Butterflyfish', 'Chelmon rostratus', 'Bony Fish', 'tiny', 'swim', 'none', 'disc', 'sleek', 'fan', 'pectoral-fans', 'tiger-bars', 2, false, 0.36, 0.12],
  ['Red Lionfish', 'Pterois volitans', 'Bony Fish', 'medium', 'drift', 'sail-dorsal', 'crested', 'dorsal-crown', 'fan', 'spiny-rays', 'tiger-bars', 6, true, 0.52, 0.22],
  ['Reef Stonefish', 'Synanceia verrucosa', 'Bony Fish', 'medium', 'benthic-drift', 'none', 'bulbous', 'armored-plate', 'paddle', 'spiny-rays', 'mottled', 10, true, 0.2, 0.18],
  ['Scorpionfish (Bearded Scorpionfish)', 'Scorpaenopsis barbata', 'Bony Fish', 'medium', 'benthic-drift', 'none', 'bulbous', 'sensory-frill', 'fan', 'spiny-rays', 'mottled', 6, false, 0.25, 0.14],
  ['Frogfish (Striated Frogfish)', 'Antennarius striatus', 'Bony Fish', 'tiny', 'benthic-drift', 'none', 'bulbous', 'angler-lure', 'paddle', 'ventral-claspers', 'tiger-bars', 3, false, 0.55, 0.14],
  ['Humpback Anglerfish (Black Seadevil)', 'Melanocetus johnsonii', 'Bony Fish', 'medium', 'drift', 'none', 'bulbous', 'angler-lure', 'jagged', 'spiny-rays', 'speckles', 8, true, 0.98, 0.12],
  ['Atlantic Cod', 'Gadus morhua', 'Bony Fish', 'medium', 'swim', 'none', 'torpedo', 'sleek', 'fan', 'barbel-whiskers', 'speckles', 7, false, 0.16, 0.06],
  ['Pacific Halibut', 'Hippoglossus stenolepis', 'Bony Fish', 'giant', 'benthic-drift', 'none', 'ray-wing', 'sleek', 'crescent', 'finlets', 'mottled', 10, true, 0.18, 0.06],
  ['Winter Flounder', 'Pseudopleuronectes americanus', 'Bony Fish', 'tiny', 'benthic-drift', 'none', 'disc', 'sleek', 'paddle', 'finlets', 'speckles', 10, false, 0.18, 0.08],
  ['Turbot', 'Scophthalmus maximus', 'Bony Fish', 'medium', 'benthic-drift', 'none', 'disc', 'sleek', 'fan', 'finlets', 'mottled', 5, false, 0.18, 0.08],
  ['Coelacanth (West Indian Ocean Coelacanth)', 'Latimeria chalumnae', 'Bony Fish', 'giant', 'drift', 'none', 'leviathan', 'armored-plate', 'paddle', 'pectoral-fans', 'bio-spots', 1, false, 0.55, 0.08],
  ['Giant Moray Eel', 'Gymnothorax javanicus', 'Bony Fish', 'giant', 'undulate', 'none', 'ribbon', 'hooked-jaw', 'ribbon-tail', 'none', 'mottled', 7, true, 0.22, 0.08],
  ['Green Moray Eel', 'Gymnothorax funebris', 'Bony Fish', 'medium', 'undulate', 'none', 'ribbon', 'hooked-jaw', 'ribbon-tail', 'none', 'gradient-belly', 7, true, 0.24, 0.08],
  ['Ribbon Eel', 'Rhinomuraena quaesita', 'Bony Fish', 'tiny', 'undulate', 'none', 'ribbon', 'sensory-frill', 'ribbon-tail', 'finlets', 'lateral-stripes', 11, false, 0.72, 0.16],
  ['European Conger Eel', 'Conger conger', 'Bony Fish', 'giant', 'undulate', 'none', 'ribbon', 'sleek', 'whip', 'pectoral-fans', 'gradient-belly', 5, true, 0.18, 0.08],
  ['Wolf Eel', 'Anarrhichthys ocellatus', 'Bony Fish', 'medium', 'undulate', 'none', 'ribbon', 'armored-plate', 'ribbon-tail', 'pectoral-fans', 'bio-spots', 8, false, 0.24, 0.08],
  ['Spotted Garden Eel', 'Heteroconger hassi', 'Bony Fish', 'tiny', 'undulate', 'none', 'ribbon', 'sleek', 'whip', 'none', 'speckles', 5, false, 0.35, 0.1],
  ['Tarpon (Atlantic Tarpon)', 'Megalops atlanticus', 'Bony Fish', 'giant', 'swim', 'none', 'torpedo', 'sleek', 'forked', 'keel-fins', 'gradient-belly', 11, true, 0.2, 0.06],
  ['Great Barracuda', 'Sphyraena barracuda', 'Bony Fish', 'giant', 'swim', 'none', 'lancet', 'hooked-jaw', 'forked', 'keel-fins', 'tiger-bars', 5, true, 0.18, 0.06],
  ['Porcupinefish (Spot-Fin Porcupinefish)', 'Diodon hystrix', 'Bony Fish', 'medium', 'swim', 'none', 'bulbous', 'sleek', 'paddle', 'spiny-rays', 'speckles', 3, false, 0.32, 0.14],
  ['Blackspotted Puffer', 'Arothron nigropunctatus', 'Bony Fish', 'tiny', 'swim', 'none', 'bulbous', 'sleek', 'paddle', 'pectoral-fans', 'speckles', 10, false, 0.28, 0.12],
  ['Longhorn Cowfish', 'Lactoria cornuta', 'Bony Fish', 'tiny', 'drift', 'none', 'bulbous', 'twin-horns', 'fan', 'pectoral-fans', 'netted', 3, false, 0.42, 0.14],
  ['Mandarin Dragonet', 'Synchiropus splendidus', 'Bony Fish', 'tiny', 'benthic-drift', 'none', 'crested', 'dorsal-crown', 'fan', 'pectoral-fans', 'tiger-bars', 0, false, 0.78, 0.18],
  ['Weedy Seadragon', 'Phyllopteryx taeniolatus', 'Bony Fish', 'tiny', 'drift', 'seahorse-curl', 'ribbon', 'sensory-frill', 'whip', 'trailing-feelers', 'bio-spots', 9, false, 0.65, 0.12],
  ['Leafy Seadragon', 'Phycodurus eques', 'Bony Fish', 'tiny', 'drift', 'seahorse-curl', 'ribbon', 'sensory-frill', 'ribbon-tail', 'trailing-feelers', 'mottled', 7, false, 0.68, 0.12],
  ['Lined Seahorse', 'Hippocampus erectus', 'Bony Fish', 'tiny', 'drift', 'seahorse-curl', 'crested', 'dorsal-crown', 'whip', 'finlets', 'tiger-bars', 3, false, 0.4, 0.1],
  ['Pygmy Seahorse (Bargibant\'s Seahorse)', 'Hippocampus bargibanti', 'Bony Fish', 'tiny', 'drift', 'seahorse-curl', 'crested', 'sleek', 'whip', 'none', 'bio-spots', 9, false, 0.58, 0.14],
  ['Flying Fish (Four-Winged Flying Fish)', 'Cheilopogon exsiliens', 'Bony Fish', 'tiny', 'glide', 'none', 'torpedo', 'sleek', 'forked', 'sweeping-wings', 'gradient-belly', 11, false, 0.35, 0.1],
  ['Remora (Live Sharksucker)', 'Echeneis naucrates', 'Bony Fish', 'tiny', 'swim', 'none', 'lancet', 'sensor-hood', 'paddle', 'keel-fins', 'lateral-stripes', 8, false, 0.2, 0.08],
  ['Atlantic Herring', 'Clupea harengus', 'Bony Fish', 'tiny', 'swim', 'none', 'torpedo', 'sleek', 'forked', 'keel-fins', 'gradient-belly', 5, false, 0.3, 0.08],
  ['European Pilchard (Sardine)', 'Sardina pilchardus', 'Bony Fish', 'tiny', 'swim', 'none', 'torpedo', 'sleek', 'forked', 'finlets', 'gradient-belly', 11, false, 0.28, 0.08],
  ['European Anchovy', 'Engraulis encrasicolus', 'Bony Fish', 'tiny', 'swim', 'none', 'torpedo', 'sleek', 'forked', 'none', 'lateral-stripes', 5, false, 0.3, 0.08],
  ['Atlantic Mackerel', 'Scomber scombrus', 'Bony Fish', 'tiny', 'swim', 'none', 'torpedo', 'sleek', 'forked', 'finlets', 'tiger-bars', 0, false, 0.26, 0.08],
  ['Sockeye Salmon', 'Oncorhynchus nerka', 'Bony Fish', 'medium', 'swim', 'none', 'torpedo', 'hooked-jaw', 'forked', 'keel-fins', 'gradient-belly', 6, false, 0.2, 0.06],
  ['Striped Bass', 'Morone saxatilis', 'Bony Fish', 'medium', 'swim', 'none', 'torpedo', 'sleek', 'forked', 'keel-fins', 'lateral-stripes', 5, true, 0.18, 0.06],
  ['Red Snapper', 'Lutjanus campechanus', 'Bony Fish', 'medium', 'swim', 'none', 'crested', 'sleek', 'forked', 'pectoral-fans', 'gradient-belly', 6, false, 0.22, 0.06],
  ['Yellowtail Amberjack', 'Seriola lalandi', 'Bony Fish', 'medium', 'swim', 'none', 'torpedo', 'sleek', 'crescent', 'keel-fins', 'lateral-stripes', 3, true, 0.2, 0.06],
  ['Cownose Ray', 'Rhinoptera bonasus', 'Bony Fish', 'medium', 'glide', 'none', 'ray-wing', 'sensor-hood', 'whip', 'sweeping-wings', 'gradient-belly', 10, false, 0.28, 0.14],
  ['Opah (Moonfish)', 'Lampris guttatus', 'Bony Fish', 'giant', 'glide', 'none', 'disc', 'sleek', 'crescent', 'sweeping-wings', 'bio-spots', 2, false, 0.45, 0.08],
  ['Viperfish (Sloane\'s Viperfish)', 'Chauliodus sloani', 'Bony Fish', 'medium', 'swim', 'none', 'lancet', 'hooked-jaw', 'forked', 'trailing-feelers', 'bio-spots', 4, true, 0.96, 0.14],
  ['Pelican Eel (Gulper Eel)', 'Eurypharynx pelecanoides', 'Bony Fish', 'medium', 'undulate', 'pelican-gape', 'ribbon', 'hooked-jaw', 'whip', 'none', 'lateral-stripes', 8, true, 0.9, 0.16],
  ['Fangtooth', 'Anoplogaster cornuta', 'Bony Fish', 'tiny', 'swim', 'none', 'bulbous', 'hooked-jaw', 'forked', 'spiny-rays', 'armor-segments', 8, true, 0.48, 0.1],
  ['Barreleye (Pacific Barreleye)', 'Macropinna microstoma', 'Bony Fish', 'tiny', 'drift', 'barreleye-dome', 'torpedo', 'bell-dome', 'fan', 'pectoral-fans', 'gradient-belly', 0, false, 0.94, 0.14],
  ['Pinecone Fish', 'Cleidopus gloriamaris', 'Bony Fish', 'tiny', 'swim', 'none', 'bulbous', 'armored-plate', 'forked', 'spiny-rays', 'netted', 3, false, 0.92, 0.16],
  ['Flashlight Fish', 'Anomalops katoptron', 'Bony Fish', 'tiny', 'swim', 'none', 'torpedo', 'lantern-crest', 'forked', 'pectoral-fans', 'lateral-stripes', 1, false, 0.98, 0.2],
  ['Mudskipper (Atlantic Mudskipper)', 'Periophthalmus barbarus', 'Bony Fish', 'tiny', 'benthic-drift', 'none', 'torpedo', 'bell-dome', 'paddle', 'ventral-claspers', 'speckles', 7, false, 0.2, 0.08],
  ['Lumpfish', 'Cyclopterus lumpus', 'Bony Fish', 'tiny', 'drift', 'none', 'bulbous', 'armored-plate', 'paddle', 'ventral-claspers', 'mottled', 7, false, 0.28, 0.08],

  // ─── Marine Mammals (36) ────────────────────────────────────────────────────
  ['Fin Whale', 'Balaenoptera physalus', 'Marine Mammals', 'giant', 'glide', 'whale-fluke', 'leviathan', 'sleek', 'twin-lobe', 'sweeping-wings', 'gradient-belly', 5, false, 0.14, 0.04],
  ['Sei Whale', 'Balaenoptera borealis', 'Marine Mammals', 'giant', 'glide', 'whale-fluke', 'leviathan', 'sleek', 'twin-lobe', 'keel-fins', 'mottled', 11, false, 0.14, 0.04],
  ['Bryde\'s Whale', 'Balaenoptera edeni', 'Marine Mammals', 'giant', 'glide', 'whale-fluke', 'leviathan', 'sleek', 'twin-lobe', 'keel-fins', 'gradient-belly', 5, false, 0.14, 0.04],
  ['Common Minke Whale', 'Balaenoptera acutorostrata', 'Marine Mammals', 'giant', 'swim', 'whale-fluke', 'torpedo', 'sleek', 'twin-lobe', 'keel-fins', 'gradient-belly', 8, false, 0.16, 0.04],
  ['Humpback Whale', 'Megaptera novaeangliae', 'Marine Mammals', 'giant', 'glide', 'whale-fluke', 'leviathan', 'sleek', 'twin-lobe', 'sweeping-wings', 'mottled', 1, false, 0.22, 0.04],
  ['North Atlantic Right Whale', 'Eubalaena glacialis', 'Marine Mammals', 'giant', 'glide', 'whale-fluke', 'bulbous', 'armored-plate', 'twin-lobe', 'pectoral-fans', 'mottled', 8, false, 0.14, 0.04],
  ['Bowhead Whale', 'Balaena mysticetus', 'Marine Mammals', 'giant', 'glide', 'whale-fluke', 'bulbous', 'armored-plate', 'twin-lobe', 'pectoral-fans', 'gradient-belly', 11, false, 0.14, 0.04],
  ['Gray Whale', 'Eschrichtius robustus', 'Marine Mammals', 'giant', 'glide', 'whale-fluke', 'leviathan', 'sleek', 'twin-lobe', 'pectoral-fans', 'mottled', 5, false, 0.14, 0.04],
  ['Sperm Whale', 'Physeter macrocephalus', 'Marine Mammals', 'giant', 'swim', 'whale-fluke', 'leviathan', 'armored-plate', 'twin-lobe', 'pectoral-fans', 'mottled', 8, true, 0.18, 0.04],
  ['Pygmy Sperm Whale', 'Kogia breviceps', 'Marine Mammals', 'medium', 'swim', 'whale-fluke', 'torpedo', 'sleek', 'twin-lobe', 'keel-fins', 'gradient-belly', 5, false, 0.22, 0.06],
  ['Orca (Killer Whale)', 'Orcinus orca', 'Marine Mammals', 'giant', 'swim', 'whale-fluke', 'leviathan', 'sleek', 'twin-lobe', 'pectoral-fans', 'tiger-bars', 8, true, 0.22, 0.04],
  ['Beluga Whale', 'Delphinapterus leucas', 'Marine Mammals', 'medium', 'swim', 'whale-fluke', 'torpedo', 'bell-dome', 'twin-lobe', 'pectoral-fans', 'gradient-belly', 11, false, 0.28, 0.06],
  ['Narwhal', 'Monodon monoceros', 'Marine Mammals', 'medium', 'swim', 'narwhal-tusk', 'torpedo', 'twin-horns', 'twin-lobe', 'pectoral-fans', 'mottled', 5, false, 0.32, 0.08],
  ['Long-Finned Pilot Whale', 'Globicephala melas', 'Marine Mammals', 'giant', 'swim', 'whale-fluke', 'leviathan', 'bell-dome', 'twin-lobe', 'sweeping-wings', 'gradient-belly', 8, true, 0.18, 0.04],
  ['False Killer Whale', 'Pseudorca crassidens', 'Marine Mammals', 'giant', 'swim', 'whale-fluke', 'lancet', 'sleek', 'twin-lobe', 'keel-fins', 'gradient-belly', 8, true, 0.18, 0.04],
  ['Cuvier\'s Beaked Whale', 'Ziphius cavirostris', 'Marine Mammals', 'giant', 'swim', 'whale-fluke', 'torpedo', 'sleek', 'twin-lobe', 'keel-fins', 'mottled', 10, false, 0.18, 0.04],
  ['Common Bottlenose Dolphin', 'Tursiops truncatus', 'Marine Mammals', 'medium', 'swim', 'whale-fluke', 'torpedo', 'sleek', 'twin-lobe', 'keel-fins', 'gradient-belly', 5, false, 0.2, 0.06],
  ['Spinner Dolphin', 'Stenella longirostris', 'Marine Mammals', 'medium', 'swim', 'whale-fluke', 'torpedo', 'sleek', 'twin-lobe', 'keel-fins', 'lateral-stripes', 11, false, 0.22, 0.06],
  ['Risso\'s Dolphin', 'Grampus griseus', 'Marine Mammals', 'medium', 'swim', 'whale-fluke', 'torpedo', 'bell-dome', 'twin-lobe', 'keel-fins', 'mottled', 5, false, 0.2, 0.06],
  ['Pacific White-Sided Dolphin', 'Lagenorhynchus obliquidens', 'Marine Mammals', 'medium', 'swim', 'whale-fluke', 'torpedo', 'sleek', 'twin-lobe', 'keel-fins', 'lateral-stripes', 1, false, 0.22, 0.06],
  ['Hector\'s Dolphin', 'Cephalorhynchus hectori', 'Marine Mammals', 'tiny', 'swim', 'whale-fluke', 'torpedo', 'sleek', 'twin-lobe', 'pectoral-fans', 'gradient-belly', 5, false, 0.22, 0.06],
  ['Harbor Porpoise', 'Phocoena phocoena', 'Marine Mammals', 'tiny', 'swim', 'whale-fluke', 'torpedo', 'sleek', 'twin-lobe', 'keel-fins', 'gradient-belly', 5, false, 0.18, 0.06],
  ['Vaquita', 'Phocoena sinus', 'Marine Mammals', 'tiny', 'swim', 'whale-fluke', 'torpedo', 'sleek', 'twin-lobe', 'pectoral-fans', 'gradient-belly', 0, false, 0.24, 0.06],
  ['West Indian Manatee', 'Trichechus manatus', 'Marine Mammals', 'giant', 'drift', 'pinniped-flippers', 'bulbous', 'sleek', 'paddle', 'pectoral-fans', 'mottled', 10, false, 0.16, 0.04],
  ['Dugong', 'Dugong dugon', 'Marine Mammals', 'giant', 'drift', 'whale-fluke', 'bulbous', 'sleek', 'twin-lobe', 'pectoral-fans', 'gradient-belly', 10, false, 0.16, 0.04],
  ['Sea Otter', 'Enhydra lutris', 'Marine Mammals', 'tiny', 'swim', 'pinniped-flippers', 'torpedo', 'sleek', 'paddle', 'barbel-whiskers', 'gradient-belly', 10, false, 0.14, 0.04],
  ['Walrus', 'Odobenus rosmarus', 'Marine Mammals', 'giant', 'swim', 'pinniped-flippers', 'bulbous', 'twin-horns', 'paddle', 'barbel-whiskers', 'mottled', 10, false, 0.14, 0.04],
  ['Southern Elephant Seal', 'Mirounga leonina', 'Marine Mammals', 'giant', 'swim', 'pinniped-flippers', 'bulbous', 'sensor-hood', 'twin-lobe', 'pectoral-fans', 'mottled', 10, true, 0.14, 0.04],
  ['Leopard Seal', 'Hydrurga leptonyx', 'Marine Mammals', 'giant', 'swim', 'pinniped-flippers', 'lancet', 'hooked-jaw', 'twin-lobe', 'pectoral-fans', 'speckles', 5, true, 0.16, 0.04],
  ['Weddell Seal', 'Leptonychotes weddellii', 'Marine Mammals', 'medium', 'swim', 'pinniped-flippers', 'torpedo', 'sleek', 'twin-lobe', 'barbel-whiskers', 'mottled', 11, false, 0.16, 0.04],
  ['Harbor Seal', 'Phoca vitulina', 'Marine Mammals', 'medium', 'swim', 'pinniped-flippers', 'torpedo', 'sleek', 'twin-lobe', 'barbel-whiskers', 'speckles', 5, false, 0.16, 0.04],
  ['Gray Seal', 'Halichoerus grypus', 'Marine Mammals', 'medium', 'swim', 'pinniped-flippers', 'torpedo', 'sleek', 'twin-lobe', 'barbel-whiskers', 'mottled', 5, false, 0.16, 0.04],
  ['Harp Seal', 'Pagophilus groenlandicus', 'Marine Mammals', 'medium', 'swim', 'pinniped-flippers', 'torpedo', 'sleek', 'twin-lobe', 'pectoral-fans', 'gradient-belly', 11, false, 0.18, 0.04],
  ['California Sea Lion', 'Zalophus californianus', 'Marine Mammals', 'medium', 'swim', 'pinniped-flippers', 'torpedo', 'sleek', 'twin-lobe', 'sweeping-wings', 'gradient-belly', 10, false, 0.16, 0.04],
  ['Steller Sea Lion', 'Eumetopias jubatus', 'Marine Mammals', 'giant', 'swim', 'pinniped-flippers', 'leviathan', 'sleek', 'twin-lobe', 'sweeping-wings', 'gradient-belly', 3, true, 0.14, 0.04],
  ['Northern Fur Seal', 'Callorhinus ursinus', 'Marine Mammals', 'medium', 'swim', 'pinniped-flippers', 'torpedo', 'sleek', 'twin-lobe', 'sweeping-wings', 'gradient-belly', 8, false, 0.16, 0.04],

  // ─── Marine Reptiles (12) ───────────────────────────────────────────────────
  ['Leatherback Sea Turtle', 'Dermochelys coriacea', 'Marine Reptiles', 'giant', 'glide', 'turtle-shell', 'disc', 'armored-plate', 'paddle', 'sweeping-wings', 'armor-segments', 8, false, 0.24, 0.06],
  ['Green Sea Turtle', 'Chelonia mydas', 'Marine Reptiles', 'medium', 'glide', 'turtle-shell', 'disc', 'armored-plate', 'paddle', 'sweeping-wings', 'netted', 7, false, 0.22, 0.06],
  ['Loggerhead Sea Turtle', 'Caretta caretta', 'Marine Reptiles', 'medium', 'glide', 'turtle-shell', 'disc', 'armored-plate', 'paddle', 'sweeping-wings', 'armor-segments', 10, false, 0.2, 0.06],
  ['Hawksbill Sea Turtle', 'Eretmochelys imbricata', 'Marine Reptiles', 'medium', 'glide', 'turtle-shell', 'disc', 'hooked-jaw', 'paddle', 'sweeping-wings', 'netted', 3, false, 0.26, 0.06],
  ['Olive Ridley Sea Turtle', 'Lepidochelys olivacea', 'Marine Reptiles', 'medium', 'glide', 'turtle-shell', 'disc', 'armored-plate', 'paddle', 'sweeping-wings', 'armor-segments', 7, false, 0.22, 0.06],
  ['Kemp\'s Ridley Sea Turtle', 'Lepidochelys kempii', 'Marine Reptiles', 'tiny', 'glide', 'turtle-shell', 'disc', 'armored-plate', 'paddle', 'sweeping-wings', 'armor-segments', 7, false, 0.22, 0.06],
  ['Flatback Sea Turtle', 'Natator depressus', 'Marine Reptiles', 'medium', 'glide', 'turtle-shell', 'disc', 'armored-plate', 'paddle', 'sweeping-wings', 'gradient-belly', 0, false, 0.22, 0.06],
  ['Marine Iguana', 'Amblyrhynchus cristatus', 'Marine Reptiles', 'tiny', 'undulate', 'croc-snout', 'segmented', 'dorsal-crown', 'whip', 'ventral-claspers', 'mottled', 8, false, 0.2, 0.06],
  ['Yellow-Bellied Sea Snake', 'Hydrophis platurus', 'Marine Reptiles', 'tiny', 'undulate', 'none', 'ribbon', 'sleek', 'paddle', 'none', 'gradient-belly', 3, false, 0.3, 0.14],
  ['Olive Sea Snake', 'Aipysurus laevis', 'Marine Reptiles', 'medium', 'undulate', 'none', 'ribbon', 'sleek', 'paddle', 'none', 'mottled', 7, false, 0.25, 0.12],
  ['Banded Sea Krait', 'Laticauda colubrina', 'Marine Reptiles', 'tiny', 'undulate', 'none', 'ribbon', 'sleek', 'paddle', 'none', 'tiger-bars', 11, false, 0.34, 0.14],
  ['Saltwater Crocodile', 'Crocodylus porosus', 'Marine Reptiles', 'giant', 'undulate', 'croc-snout', 'segmented', 'armored-plate', 'jagged', 'ventral-claspers', 'armor-segments', 7, true, 0.16, 0.06],

  // ─── Cephalopods & Mollusks (22) ────────────────────────────────────────────
  ['Giant Squid', 'Architeuthis dux', 'Cephalopods & Mollusks', 'giant', 'pulse', 'squid-mantle', 'mantle', 'sensor-hood', 'tentacle-cluster', 'finlets', 'mottled', 6, true, 0.72, 0.1],
  ['Colossal Squid', 'Mesonychoteuthis hamiltoni', 'Cephalopods & Mollusks', 'giant', 'pulse', 'squid-mantle', 'mantle', 'armored-plate', 'tentacle-cluster', 'sweeping-wings', 'mottled', 6, true, 0.74, 0.1],
  ['Humboldt Squid', 'Dosidicus gigas', 'Cephalopods & Mollusks', 'medium', 'pulse', 'squid-mantle', 'mantle', 'sleek', 'tentacle-cluster', 'finlets', 'bio-spots', 6, true, 0.82, 0.12],
  ['Caribbean Reef Squid', 'Sepioteuthis sepioidea', 'Cephalopods & Mollusks', 'tiny', 'pulse', 'squid-mantle', 'mantle', 'sleek', 'tentacle-cluster', 'finlets', 'bio-spots', 0, false, 0.76, 0.16],
  ['Bigfin Reef Squid', 'Sepioteuthis lessoniana', 'Cephalopods & Mollusks', 'medium', 'pulse', 'squid-mantle', 'mantle', 'sleek', 'tentacle-cluster', 'auricles', 'bio-spots', 5, false, 0.74, 0.14],
  ['Vampire Squid', 'Vampyroteuthis infernalis', 'Cephalopods & Mollusks', 'medium', 'pulse', 'octopus-arms', 'mantle', 'sensory-frill', 'tentacle-cluster', 'auricles', 'bio-spots', 9, false, 0.96, 0.2],
  ['Giant Pacific Octopus', 'Enteroctopus dofleini', 'Cephalopods & Mollusks', 'giant', 'pulse', 'octopus-arms', 'bulbous', 'bell-dome', 'tentacle-cluster', 'none', 'mottled', 2, true, 0.35, 0.12],
  ['Common Octopus', 'Octopus vulgaris', 'Cephalopods & Mollusks', 'medium', 'pulse', 'octopus-arms', 'bulbous', 'bell-dome', 'tentacle-cluster', 'none', 'mottled', 10, false, 0.34, 0.14],
  ['Blue-Ringed Octopus', 'Hapalochlaena lunulata', 'Cephalopods & Mollusks', 'tiny', 'pulse', 'octopus-arms', 'bulbous', 'bell-dome', 'tentacle-cluster', 'none', 'bio-spots', 3, false, 0.94, 0.42],
  ['Mimic Octopus', 'Thaumoctopus mimicus', 'Cephalopods & Mollusks', 'tiny', 'pulse', 'octopus-arms', 'mantle', 'sleek', 'tentacle-cluster', 'trailing-feelers', 'tiger-bars', 10, false, 0.45, 0.18],
  ['Dumbo Octopus', 'Grimpoteuthis bathynectes', 'Cephalopods & Mollusks', 'tiny', 'pulse', 'octopus-arms', 'bulbous', 'bell-dome', 'tentacle-cluster', 'auricles', 'gradient-belly', 9, false, 0.65, 0.14],
  ['Blanket Octopus', 'Tremoctopus violaceus', 'Cephalopods & Mollusks', 'medium', 'pulse', 'octopus-arms', 'mantle', 'sensory-frill', 'siphonophore-plumes', 'trailing-feelers', 'bio-spots', 4, false, 0.78, 0.18],
  ['Common Cuttlefish', 'Sepia officinalis', 'Cephalopods & Mollusks', 'medium', 'pulse', 'squid-mantle', 'mantle', 'sensor-hood', 'tentacle-cluster', 'finlets', 'tiger-bars', 10, false, 0.58, 0.14],
  ['Flamboyant Cuttlefish', 'Metasepia pfefferi', 'Cephalopods & Mollusks', 'tiny', 'benthic-drift', 'squid-mantle', 'mantle', 'dorsal-crown', 'tentacle-cluster', 'finlets', 'mottled', 9, false, 0.88, 0.24],
  ['Chambered Nautilus', 'Nautilus pompilius', 'Cephalopods & Mollusks', 'medium', 'pulse', 'nautilus-spiral', 'disc', 'sensor-hood', 'tentacle-cluster', 'none', 'tiger-bars', 2, false, 0.35, 0.1],
  ['Giant Clam (Tridacna gigas)', 'Tridacna gigas', 'Cephalopods & Mollusks', 'giant', 'benthic-drift', 'bivalve-shell', 'disc', 'sensory-frill', 'paddle', 'none', 'bio-spots', 0, false, 0.72, 0.08],
  ['Queen Conch', 'Aliger gigas', 'Cephalopods & Mollusks', 'medium', 'benthic-drift', 'nautilus-spiral', 'bulbous', 'dorsal-crown', 'paddle', 'none', 'mottled', 2, false, 0.25, 0.08],
  ['Red Abalone', 'Haliotis rufescens', 'Cephalopods & Mollusks', 'tiny', 'benthic-drift', 'bivalve-shell', 'disc', 'armored-plate', 'paddle', 'none', 'netted', 6, false, 0.32, 0.08],
  ['Spanish Dancer (Nudibranch)', 'Hexabranchus sanguineus', 'Cephalopods & Mollusks', 'tiny', 'drift', 'nudibranch-frill', 'ribbon', 'sensory-frill', 'ribbon-tail', 'auricles', 'bio-spots', 6, false, 0.78, 0.16],
  ['Blue Glaucus (Blue Dragon)', 'Glaucus atlanticus', 'Cephalopods & Mollusks', 'tiny', 'drift', 'nudibranch-frill', 'mantle', 'sensory-frill', 'siphonophore-plumes', 'spiny-rays', 'lateral-stripes', 11, false, 0.88, 0.34],
  ['Sea Hare (California Black Sea Hare)', 'Aplysia vaccaria', 'Cephalopods & Mollusks', 'medium', 'benthic-drift', 'nudibranch-frill', 'bulbous', 'twin-horns', 'paddle', 'auricles', 'mottled', 8, false, 0.32, 0.08],
  ['Geoduck', 'Panopea generosa', 'Cephalopods & Mollusks', 'tiny', 'benthic-drift', 'bivalve-shell', 'bulbous', 'sensor-hood', 'whip', 'none', 'gradient-belly', 10, false, 0.22, 0.08],

  // ─── Crustaceans & Arthropods (13) ──────────────────────────────────────────
  ['Japanese Spider Crab', 'Macrocheira kaempferi', 'Crustaceans & Arthropods', 'giant', 'benthic-drift', 'crab-carapace', 'segmented', 'armored-plate', 'tentacle-cluster', 'spiny-rays', 'speckles', 2, false, 0.24, 0.08],
  ['Red King Crab', 'Paralithodes camtschaticus', 'Crustaceans & Arthropods', 'medium', 'benthic-drift', 'crab-carapace', 'segmented', 'dorsal-crown', 'paddle', 'spiny-rays', 'mottled', 6, false, 0.2, 0.08],
  ['Coconut Crab', 'Birgus latro', 'Crustaceans & Arthropods', 'medium', 'benthic-drift', 'crab-carapace', 'segmented', 'armored-plate', 'paddle', 'ventral-claspers', 'armor-segments', 10, false, 0.18, 0.08],
  ['Dungeness Crab', 'Metacarcinus magister', 'Crustaceans & Arthropods', 'tiny', 'benthic-drift', 'crab-carapace', 'disc', 'armored-plate', 'paddle', 'ventral-claspers', 'speckles', 10, false, 0.18, 0.08],
  ['Atlantic Blue Crab', 'Callinectes sapidus', 'Crustaceans & Arthropods', 'tiny', 'benthic-drift', 'crab-carapace', 'disc', 'twin-horns', 'paddle', 'ventral-claspers', 'mottled', 11, false, 0.24, 0.1],
  ['Yeti Crab', 'Kiwa hirsuta', 'Crustaceans & Arthropods', 'tiny', 'benthic-drift', 'crab-carapace', 'segmented', 'sensory-frill', 'paddle', 'trailing-feelers', 'gradient-belly', 5, false, 0.56, 0.12],
  ['American Lobster', 'Homarus americanus', 'Crustaceans & Arthropods', 'medium', 'benthic-drift', 'lobster-tail', 'segmented', 'twin-horns', 'fan', 'ventral-claspers', 'armor-segments', 6, false, 0.2, 0.08],
  ['California Spiny Lobster', 'Panulirus interruptus', 'Crustaceans & Arthropods', 'medium', 'benthic-drift', 'lobster-tail', 'segmented', 'dorsal-crown', 'fan', 'trailing-feelers', 'speckles', 2, false, 0.24, 0.08],
  ['Peacock Mantis Shrimp', 'Odontodactylus scyllarus', 'Crustaceans & Arthropods', 'tiny', 'swim', 'lobster-tail', 'segmented', 'lantern-crest', 'fan', 'spiny-rays', 'tiger-bars', 7, true, 0.68, 0.24],
  ['Tiger Prawn (Giant Tiger Prawn)', 'Penaeus monodon', 'Crustaceans & Arthropods', 'tiny', 'swim', 'lobster-tail', 'segmented', 'sleek', 'fan', 'trailing-feelers', 'tiger-bars', 3, false, 0.3, 0.1],
  ['Giant Isopod', 'Bathynomus giganteus', 'Crustaceans & Arthropods', 'medium', 'benthic-drift', 'lobster-tail', 'segmented', 'armored-plate', 'paddle', 'spiny-rays', 'armor-segments', 8, false, 0.28, 0.08],
  ['Atlantic Horseshoe Crab', 'Limulus polyphemus', 'Crustaceans & Arthropods', 'medium', 'benthic-drift', 'crab-carapace', 'ray-wing', 'armored-plate', 'whip', 'none', 'armor-segments', 10, false, 0.2, 0.08],
  ['Goose Barnacle', 'Pollicipes pollicipes', 'Crustaceans & Arthropods', 'tiny', 'benthic-drift', 'anemone-crown', 'segmented', 'sensory-frill', 'whip', 'trailing-feelers', 'armor-segments', 5, false, 0.34, 0.08],

  // ─── Cnidarians & Invertebrates (16) ────────────────────────────────────────
  ['Lion\'s Mane Jellyfish', 'Cyanea capillata', 'Cnidarians & Invertebrates', 'giant', 'pulse', 'none', 'medusa-bell', 'bell-dome', 'tentacle-cluster', 'trailing-feelers', 'bio-spots', 2, false, 0.94, 0.3],
  ['Australian Box Jellyfish (Sea Wasp)', 'Chironex fleckeri', 'Cnidarians & Invertebrates', 'medium', 'pulse', 'none', 'medusa-bell', 'bell-dome', 'tentacle-cluster', 'none', 'gradient-belly', 11, false, 0.9, 0.85],
  ['Moon Jellyfish', 'Aurelia aurita', 'Cnidarians & Invertebrates', 'medium', 'pulse', 'none', 'medusa-bell', 'bell-dome', 'ribbon-tail', 'auricles', 'bio-spots', 5, false, 0.95, 0.22],
  ['Portuguese Man o\' War', 'Physalia physalis', 'Cnidarians & Invertebrates', 'medium', 'drift', 'none', 'siphonophore', 'dorsal-crown', 'tentacle-cluster', 'trailing-feelers', 'gradient-belly', 4, false, 0.92, 0.55],
  ['Sea Nettle (Pacific Sea Nettle)', 'Chrysaora fuscescens', 'Cnidarians & Invertebrates', 'medium', 'pulse', 'none', 'medusa-bell', 'bell-dome', 'siphonophore-plumes', 'trailing-feelers', 'tiger-bars', 3, false, 0.94, 0.36],
  ['Immortal Jellyfish (Turritopsis dohrnii)', 'Turritopsis dohrnii', 'Cnidarians & Invertebrates', 'tiny', 'pulse', 'none', 'medusa-bell', 'lantern-crest', 'tentacle-cluster', 'none', 'bio-spots', 9, false, 0.98, 0.32],
  ['Giant Green Anemone', 'Anthopleura xanthogrammica', 'Cnidarians & Invertebrates', 'medium', 'benthic-drift', 'anemone-crown', 'bulbous', 'sensory-frill', 'tentacle-cluster', 'none', 'bio-spots', 7, false, 0.65, 0.22],
  ['Magnificent Sea Anemone', 'Radianthus magnifica', 'Cnidarians & Invertebrates', 'medium', 'benthic-drift', 'anemone-crown', 'bulbous', 'sensory-frill', 'siphonophore-plumes', 'none', 'bio-spots', 9, false, 0.78, 0.28],
  ['Brain Coral (Colony)', 'Diploria labyrinthiformis', 'Cnidarians & Invertebrates', 'giant', 'benthic-drift', 'anemone-crown', 'disc', 'sensor-hood', 'paddle', 'none', 'netted', 3, false, 0.52, 0.08],
  ['Staghorn Coral (Colony)', 'Acropora cervicornis', 'Cnidarians & Invertebrates', 'medium', 'benthic-drift', 'anemone-crown', 'crested', 'dorsal-crown', 'fan', 'spiny-rays', 'speckles', 2, false, 0.58, 0.08],
  ['Crown-of-Thorns Starfish', 'Acanthaster planci', 'Cnidarians & Invertebrates', 'medium', 'benthic-drift', 'radial-star', 'disc', 'dorsal-crown', 'paddle', 'spiny-rays', 'bio-spots', 6, false, 0.45, 0.16],
  ['Sunflower Sea Star', 'Pycnopodia helianthoides', 'Cnidarians & Invertebrates', 'giant', 'benthic-drift', 'radial-star', 'disc', 'sensory-frill', 'paddle', 'spiny-rays', 'speckles', 9, false, 0.48, 0.12],
  ['Chocolate Chip Sea Star', 'Protoreaster nodosus', 'Cnidarians & Invertebrates', 'tiny', 'benthic-drift', 'radial-star', 'disc', 'twin-horns', 'paddle', 'none', 'bio-spots', 3, false, 0.32, 0.08],
  ['Red Sea Urchin', 'Mesocentrotus franciscanus', 'Cnidarians & Invertebrates', 'tiny', 'benthic-drift', 'urchin-spines', 'bulbous', 'dorsal-crown', 'paddle', 'spiny-rays', 'speckles', 6, false, 0.35, 0.14],
  ['Giant California Sea Cucumber', 'Apostichopus californicus', 'Cnidarians & Invertebrates', 'medium', 'benthic-drift', 'nudibranch-frill', 'segmented', 'sensory-frill', 'paddle', 'spiny-rays', 'mottled', 6, false, 0.25, 0.08],
  ['Giant Tube Worm (Riftia pachyptila)', 'Riftia pachyptila', 'Cnidarians & Invertebrates', 'medium', 'benthic-drift', 'anemone-crown', 'ribbon', 'sensory-frill', 'whip', 'none', 'armor-segments', 6, false, 0.72, 0.1],
];

// ─── 32 Procedural Abyssal & Alien Variants (Total >= 231) ──────────────────
const ALIEN_VARIANT_ROWS: readonly SpeciesSeedRow[] = [
  ['Void Crown Leviathan', 'Abyssor coronata', 'Abyssal & Alien Variants', 'giant', 'swim', 'none', 'leviathan', 'dorsal-crown', 'fan', 'sweeping-wings', 'armor-segments', 8, true, 0.88, 0.16],
  ['Astral Siphonophore', 'Solmaris scintilla', 'Abyssal & Alien Variants', 'medium', 'drift', 'none', 'siphonophore', 'lantern-crest', 'siphonophore-plumes', 'trailing-feelers', 'bio-spots', 4, false, 0.98, 0.36],
  ['Voltaic Phantom Medusa', 'Pelagia fulgurans', 'Abyssal & Alien Variants', 'giant', 'pulse', 'none', 'medusa-bell', 'bell-dome', 'tentacle-cluster', 'auricles', 'netted', 5, false, 0.98, 0.9],
  ['Gilded Trench Sovereign', 'Titanodon aureus', 'Abyssal & Alien Variants', 'giant', 'swim', 'none', 'leviathan', 'armored-plate', 'crescent', 'sweeping-wings', 'mottled', 3, true, 0.75, 0.14],
  ['Hadal Lancet Stalker', 'Charybdis mordax', 'Abyssal & Alien Variants', 'medium', 'swim', 'goblin-snout', 'lancet', 'hooked-jaw', 'jagged', 'finlets', 'tiger-bars', 6, true, 0.78, 0.14],
  ['Sable Starcoil Drifter', 'Nectalia umbralis', 'Abyssal & Alien Variants', 'medium', 'drift', 'none', 'siphonophore', 'sensory-frill', 'siphonophore-plumes', 'barbel-whiskers', 'speckles', 9, false, 0.95, 0.28],
  ['Obsidian Chimaera Ray', 'Mobula tenebris', 'Abyssal & Alien Variants', 'giant', 'glide', 'none', 'ray-wing', 'twin-horns', 'whip', 'sweeping-wings', 'bio-spots', 8, false, 0.86, 0.45],
  ['Chrono-Ribbon Serpent', 'Vexilla spiralis', 'Abyssal & Alien Variants', 'medium', 'undulate', 'sail-dorsal', 'ribbon', 'angler-lure', 'ribbon-tail', 'trailing-feelers', 'lateral-stripes', 4, true, 0.92, 0.24],
  ['Luminous Mantle Mimic', 'Vampyroteuthis photis', 'Abyssal & Alien Variants', 'medium', 'pulse', 'squid-mantle', 'mantle', 'lantern-crest', 'tentacle-cluster', 'auricles', 'netted', 7, false, 0.95, 0.32],
  ['Chitinous Rift Dreadfin', 'Chitinox ferox', 'Abyssal & Alien Variants', 'giant', 'swim', 'none', 'segmented', 'armored-plate', 'jagged', 'spiny-rays', 'armor-segments', 10, true, 0.65, 0.16],
  ['Sunken Glass Discus', 'Selenia velata', 'Abyssal & Alien Variants', 'tiny', 'glide', 'none', 'disc', 'bell-dome', 'twin-lobe', 'trailing-feelers', 'bio-spots', 11, false, 0.92, 0.34],
  ['Cinder Gulper Maw', 'Melanocetus ignis', 'Abyssal & Alien Variants', 'medium', 'drift', 'pelican-gape', 'bulbous', 'angler-lure', 'whip', 'barbel-whiskers', 'speckles', 2, true, 0.98, 0.18],
  ['Boreal Sporebell', 'Aurelia borealis', 'Abyssal & Alien Variants', 'tiny', 'pulse', 'none', 'medusa-bell', 'sensory-frill', 'siphonophore-plumes', 'none', 'bio-spots', 7, false, 0.96, 0.44],
  ['Cobalt Blade Dart', 'Velox caerulea', 'Abyssal & Alien Variants', 'tiny', 'swim', 'none', 'torpedo', 'sleek', 'forked', 'finlets', 'lateral-stripes', 11, false, 0.84, 0.28],
  ['Nocturnal Spirefish', 'Lophotus noctiluca', 'Abyssal & Alien Variants', 'medium', 'swim', 'sail-dorsal', 'crested', 'dorsal-crown', 'fan', 'spiny-rays', 'tiger-bars', 4, false, 0.88, 0.24],
  ['Glacial Prism Nautilus', 'Nautilus prismatis', 'Abyssal & Alien Variants', 'medium', 'pulse', 'nautilus-spiral', 'disc', 'sensor-hood', 'tentacle-cluster', 'auricles', 'netted', 11, false, 0.9, 0.26],
  ['Jade Kelp Seadragon', 'Phycodurus smaragdinus', 'Abyssal & Alien Variants', 'tiny', 'drift', 'seahorse-curl', 'ribbon', 'sensory-frill', 'ribbon-tail', 'trailing-feelers', 'mottled', 7, false, 0.88, 0.2],
  ['Electric Trench Ray', 'Torpedo abyssalis', 'Abyssal & Alien Variants', 'medium', 'glide', 'none', 'ray-wing', 'sensor-hood', 'twin-lobe', 'sweeping-wings', 'bio-spots', 5, false, 0.92, 0.92],
  ['Crimson Abyssal Wyrm', 'Serpens rubra', 'Abyssal & Alien Variants', 'giant', 'undulate', 'none', 'ribbon', 'twin-horns', 'whip', 'finlets', 'armor-segments', 6, true, 0.82, 0.18],
  ['Plum Vortex Jelly', 'Chrysaora vortex', 'Abyssal & Alien Variants', 'medium', 'pulse', 'none', 'medusa-bell', 'lantern-crest', 'tentacle-cluster', 'trailing-feelers', 'speckles', 9, false, 0.96, 0.38],
  ['Ironclad Abyssal Pike', 'Bathyodon ferrum', 'Abyssal & Alien Variants', 'giant', 'swim', 'saw-rostrum', 'lancet', 'armored-plate', 'jagged', 'keel-fins', 'armor-segments', 8, true, 0.62, 0.12],
  ['Gossamer Starlight Plume', 'Physophora astra', 'Abyssal & Alien Variants', 'tiny', 'drift', 'none', 'siphonophore', 'bell-dome', 'siphonophore-plumes', 'auricles', 'bio-spots', 0, false, 0.98, 0.3],
  ['Tidal Mirror Angel', 'Corolla speculum', 'Abyssal & Alien Variants', 'medium', 'glide', 'none', 'disc', 'dorsal-crown', 'fan', 'pectoral-fans', 'gradient-belly', 5, false, 0.82, 0.22],
  ['Dusk Fangtooth Marauder', 'Anoplogaster crepuscula', 'Abyssal & Alien Variants', 'medium', 'swim', 'none', 'bulbous', 'hooked-jaw', 'jagged', 'ventral-claspers', 'mottled', 1, true, 0.88, 0.16],
  ['Emerald Rift Anemone', 'Radianthus viridis', 'Abyssal & Alien Variants', 'medium', 'benthic-drift', 'anemone-crown', 'bulbous', 'sensory-frill', 'siphonophore-plumes', 'none', 'bio-spots', 7, false, 0.94, 0.34],
  ['Velvet Crescent Manta', 'Mobula velutina', 'Abyssal & Alien Variants', 'giant', 'glide', 'none', 'ray-wing', 'twin-horns', 'crescent', 'sweeping-wings', 'lateral-stripes', 4, false, 0.84, 0.32],
  ['Phantom Barreleye', 'Macropinna phantasma', 'Abyssal & Alien Variants', 'tiny', 'drift', 'barreleye-dome', 'torpedo', 'bell-dome', 'ribbon-tail', 'pectoral-fans', 'gradient-belly', 1, false, 0.98, 0.24],
  ['Abyssal Crowned Cuttle', 'Metasepia regalis', 'Abyssal & Alien Variants', 'medium', 'pulse', 'squid-mantle', 'mantle', 'dorsal-crown', 'tentacle-cluster', 'finlets', 'netted', 9, false, 0.92, 0.26],
  ['Sunken Sunplate Titan', 'Mola titanica', 'Abyssal & Alien Variants', 'giant', 'drift', 'mola-disc', 'disc', 'armored-plate', 'paddle', 'pectoral-fans', 'armor-segments', 3, false, 0.68, 0.14],
  ['Spectral Rift Worm', 'Riftia spectralis', 'Abyssal & Alien Variants', 'medium', 'benthic-drift', 'anemone-crown', 'ribbon', 'sensory-frill', 'whip', 'trailing-feelers', 'bio-spots', 0, false, 0.94, 0.22],
  ['Hadal Glass Star', 'Pycnopodia vitrea', 'Abyssal & Alien Variants', 'medium', 'benthic-drift', 'radial-star', 'disc', 'lantern-crest', 'paddle', 'spiny-rays', 'bio-spots', 11, false, 0.92, 0.28],
  ['Celestial Void Runner', 'Thalassus caelestis', 'Abyssal & Alien Variants', 'tiny', 'swim', 'none', 'torpedo', 'lantern-crest', 'twin-lobe', 'keel-fins', 'speckles', 4, false, 0.95, 0.35],
];

const ALL_ROWS: readonly SpeciesSeedRow[] = [...RAW_SPECIES_ROWS, ...ALIEN_VARIANT_ROWS];

export const SPECIES_CATALOG: readonly BaseSpeciesDef[] = ALL_ROWS.map((row, index) => {
  const [
    name,
    scientificName,
    group,
    sizeTier,
    locomotion,
    signatureFeature,
    chassis,
    headStyle,
    tailStyle,
    appendageStyle,
    pattern,
    paletteIndex,
    predatory,
    bioChance,
    electricChance,
  ] = row;
  const ranges = defaultRangesFor(chassis, signatureFeature);
  return {
    id: `sp-${String(index + 1).padStart(3, '0')}`,
    name,
    scientificName,
    group,
    locomotion,
    signatureFeature,
    archetype: chassisToArchetype(chassis, predatory),
    chassis,
    headStyle,
    tailStyle,
    appendageStyle,
    pattern,
    paletteIndex,
    sizeTier,
    aggressionRange: predatory ? [0.68, 0.95] : [0.06, 0.56],
    bioChance,
    electricChance,
    bodyLengthRange: ranges.len,
    depthRatioRange: ranges.depth,
  };
});
