import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

async function loadTsModule(relPath) {
  const result = await build({
    entryPoints: [path.join(rootDir, relPath)],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'neutral',
    target: 'es2022',
  });
  const code = result.outputFiles[0].text;
  const url = `data:text/javascript;base64,${Buffer.from(code, 'utf8').toString('base64')}`;
  return import(url);
}

const simMod = await loadTsModule('src/lib/aquarium/simulation.ts');
const genMod = await loadTsModule('src/lib/aquarium/fishGenerator.ts');

const { AquariumSimulation, MAX_FISH_CAP, getTargetPopulation } = simMod;
const {
  ABYSSAL_PALETTES,
  APPENDAGE_STYLES,
  BASE_SPECIES_CATALOG,
  BODY_CHASSIS_STYLES,
  HEAD_STYLES,
  PART_COMBINATION_COUNT,
  PATTERN_STYLES,
  PREDATOR_AGGRESSION_THRESHOLD,
  SPECIES_CATALOG,
  TAIL_STYLES,
  TAXONOMIC_GROUPS,
  TOTAL_TRAIT_COMBINATIONS,
  createFishState,
  generateFishGenome,
} = genMod;

// 1. Determinism of seeded genome generation
{
  const g1 = generateFishGenome(0xcafebabe, 'random');
  const g2 = generateFishGenome(0xcafebabe, 'random');
  assert.deepEqual(g1, g2, 'Same seed must produce identical FishGenome');
  assert.ok(g1.speciesName.length > 0, 'speciesName must be non-empty');
}

// 2. Viewport population scaling & MAX_FISH_CAP
{
  assert.equal(getTargetPopulation(1280), 16);
  assert.equal(getTargetPopulation(768), 16);
  assert.equal(getTargetPopulation(390), 9);

  const mobileSim = new AquariumSimulation(390, 844);
  assert.equal(mobileSim.state.fish.length, 9, 'Mobile viewport should start with 9 fish');

  const desktopSim = new AquariumSimulation(1280, 720);
  assert.equal(desktopSim.state.fish.length, 16, 'Desktop viewport should start with 16 fish');

  while (desktopSim.state.fish.length < MAX_FISH_CAP) {
    assert.equal(desktopSim.spawnExtraFish(), true);
  }
  assert.equal(desktopSim.state.fish.length, MAX_FISH_CAP);
  assert.equal(desktopSim.spawnExtraFish(), false, 'Should respect MAX_FISH_CAP');
}

// 3. 2,000-frame stability + dt clamping + no NaNs
{
  const sim = new AquariumSimulation(1280, 720);
  // Test extreme dt clamping (e.g. tab switch 10s jump)
  const firstFish = sim.state.fish[0];
  const beforeX = firstFish.x;
  sim.update(10);
  assert.ok(Math.abs(firstFish.x - beforeX) < 30, 'dt must clamp to <= 0.05s');

  for (let i = 0; i < 2000; i++) {
    if (i === 200) sim.dropFood(640, 120, 6);
    sim.update(1 / 60);
  }

  assert.equal(sim.state.fish.length, 16, 'Population must stay constant at 16');
  const predators = sim.state.fish.filter(
    (f) => f.genome.aggression > PREDATOR_AGGRESSION_THRESHOLD,
  );
  assert.ok(predators.length >= 1, 'Ecosystem guardrail must preserve at least 1 predator');

  for (const f of sim.state.fish) {
    assert.ok(Number.isFinite(f.x) && Number.isFinite(f.y), 'Fish coordinates must be finite');
    assert.ok(Number.isFinite(f.vx) && Number.isFinite(f.vy), 'Fish velocities must be finite');
    assert.ok(f.depth >= 0 && f.depth <= 1, 'Fish depth must remain within [0, 1]');
    assert.ok(f.trail.length <= 10, 'Wake trail length must be bounded');
  }
}

// 4. Predation catch, +4% growth, and off-screen edge respawn
{
  const sim = new AquariumSimulation(1280, 720);
  const hunterGenome = generateFishGenome(101, 'predator');
  const preyGenome = generateFishGenome(202, 'prey-or-electric');
  preyGenome.hasElectric = false;

  const hunter = createFishState(9001, hunterGenome, 500, 360, 80, 0, 0.9);
  hunter.mass = Math.max(hunter.mass, preyGenome.baseMass * 2.0);
  hunter.scale = Math.sqrt(hunter.mass / hunterGenome.baseMass);

  const mouthOffset = hunterGenome.bodyLength * hunterGenome.baseScale * hunter.scale * 0.4;
  const prey = createFishState(9002, preyGenome, 500 + mouthOffset, 360, 0, 0, 0.2);

  sim.state.fish = [hunter, prey];
  const initialMass = hunter.mass;

  // Step a few frames so hunter locks onto prey and catches it
  for (let i = 0; i < 20 && sim.state.stats.catches === 0; i++) {
    sim.update(1 / 60);
  }

  assert.ok(sim.state.stats.catches >= 1, 'Predator should catch qualifying smaller prey');
  assert.equal(sim.state.fish.length, 2, 'Caught prey must immediately respawn');
  assert.ok(
    Math.abs(hunter.mass - initialMass * 1.04) < 0.01,
    'Hunter mass should grow by +4% on catch',
  );
  assert.equal(hunter.hunger, 0, 'Hunter hunger should reset on catch');

  const respawned = sim.state.fish.find((f) => f.id !== hunter.id);
  assert.ok(
    respawned && (respawned.x < 0 || respawned.x > sim.state.width),
    'Respawned fish should enter from outside left/right edge',
  );
}

// 5. Electric defense discharge, stun, and ~10s recharge
{
  const sim = new AquariumSimulation(1280, 720);
  const electricGenome = generateFishGenome(303, 'prey-or-electric');
  electricGenome.hasElectric = true;
  electricGenome.shockRadius = 110;
  electricGenome.rechargeDuration = 10;

  const hunterGenome = generateFishGenome(404, 'predator');
  const electricFish = createFishState(9101, electricGenome, 600, 360, 20, 0, 0.2);
  electricFish.charge = 1.0;

  const hunter = createFishState(9102, hunterGenome, 645, 360, -60, 0, 0.85);
  hunter.targetFishId = electricFish.id;

  sim.state.fish = [electricFish, hunter];
  sim.update(1 / 60);

  assert.equal(sim.state.stats.shocks, 1, 'Electric fish should discharge when predator enters shockRadius');
  assert.equal(electricFish.charge, 0, 'Electric charge must drain to 0 on discharge');
  assert.ok(hunter.stunTimer > 1.8, 'Threatening predator must be stunned for ~2s');

  // Verify stunned predator transitions to flee-stun after ~2s, and electricFish recharges in ~10s
  for (let t = 0; t < 44; t++) {
    sim.update(0.05);
  }
  assert.equal(hunter.stunTimer, 0, 'Stun should expire after ~2s');
  assert.ok(hunter.fleeStunTimer > 1.5, 'Recovered predator should briefly flee');

  sim.state.fish = [electricFish];
  for (let t = 0; t < 166; t++) {
    sim.update(0.05);
  }
  assert.equal(electricFish.charge, 1, 'Electric charge should recharge to 1 over ~10s');
}

// 6. Pointer startle and pickFishAt selection
{
  const sim = new AquariumSimulation(1280, 720);
  const preyGenome = generateFishGenome(505, 'prey-or-electric');
  const prey = createFishState(9201, preyGenome, 400, 300, 30, 0, 0.2);
  sim.state.fish = [prey];

  const picked = sim.pickFishAt(400, 300);
  assert.equal(picked?.id, prey.id, 'pickFishAt should select fish under cursor');

  sim.setPointer(360, 300, true, 0.016);
  sim.setPointer(410, 300, true, 0.016); // >3000 px/s swipe
  sim.update(0.05);
  assert.ok(prey.startleLevel > 0.2, 'Brisk pointer swipe should startle nearby fish');
  assert.equal(prey.behavior, 'evade', 'Startled fish should enter evade behavior');
}

// 7. 220+ named species across 8 taxonomic groups, 199 core marine species, 10,000+ part combos
{
  assert.equal(SPECIES_CATALOG, BASE_SPECIES_CATALOG, 'SPECIES_CATALOG alias matches BASE_SPECIES_CATALOG');
  assert.ok(
    SPECIES_CATALOG.length >= 220,
    `Expected >= 220 base species, got ${SPECIES_CATALOG.length}`,
  );
  assert.ok(
    PART_COMBINATION_COUNT >= 10_000,
    `Expected >= 10,000 part combinations, got ${PART_COMBINATION_COUNT}`,
  );
  assert.ok(TOTAL_TRAIT_COMBINATIONS >= 10_000_000);

  const ids = new Set(SPECIES_CATALOG.map((s) => s.id));
  const names = new Set(SPECIES_CATALOG.map((s) => s.name));
  const latins = new Set(SPECIES_CATALOG.map((s) => s.scientificName));
  assert.equal(ids.size, SPECIES_CATALOG.length, 'Base species IDs must be unique');
  assert.equal(names.size, SPECIES_CATALOG.length, 'Base species names must be unique');
  assert.equal(latins.size, SPECIES_CATALOG.length, 'Scientific names must be unique');

  const expectedGroupCounts = {
    'Cartilaginous Fish': 31,
    'Bony Fish': 69,
    'Marine Mammals': 36,
    'Marine Reptiles': 12,
    'Cephalopods & Mollusks': 22,
    'Crustaceans & Arthropods': 13,
    'Cnidarians & Invertebrates': 16,
  };
  let coreSpeciesTotal = 0;
  for (const [group, expectedCount] of Object.entries(expectedGroupCounts)) {
    const count = SPECIES_CATALOG.filter((s) => s.group === group).length;
    assert.equal(count, expectedCount, `Group "${group}" should have ${expectedCount} species, got ${count}`);
    coreSpeciesTotal += count;
  }
  assert.equal(coreSpeciesTotal, 199, 'Core 7 taxonomic groups must sum to 199 marine species');
  const alienCount = SPECIES_CATALOG.filter((s) => s.group === 'Abyssal & Alien Variants').length;
  assert.ok(alienCount >= 30, `Expected >= 30 abyssal/alien variants, got ${alienCount}`);

  const requiredNames = [
    // Cartilaginous Fish (31)
    'Great White Shark', 'Whale Shark', 'Basking Shark', 'Tiger Shark',
    'Hammerhead Shark (Great Hammerhead)', 'Mako Shark (Shortfin Mako)', 'Thresher Shark',
    'Bull Shark', 'Nurse Shark', 'Goblin Shark', 'Greenland Shark', 'Megamouth Shark',
    'Frilled Shark', 'Wobbegong (Spotted Wobbegong)', 'Zebra Shark', 'Lemon Shark',
    'Blacktip Reef Shark', 'Whitetip Reef Shark', 'Oceanic Whitetip Shark', 'Epaulette Shark',
    'Cookie-Cutter Shark', 'Dwarf Lanternshark', 'Giant Oceanic Manta Ray', 'Reef Manta Ray',
    'Spotted Eagle Ray', 'Southern Stingray', 'Blue-Spotted Ribbontail Ray',
    'Common Torpedo (Electric Ray)', 'Smalltooth Sawfish', 'Giant Guitarfish',
    'Spotted Ratfish (Chimaera)',
    // Bony Fish (69)
    'Ocean Sunfish (Mola mola)', 'Giant Oarfish', 'Atlantic Bluefin Tuna', 'Yellowfin Tuna',
    'Atlantic Blue Marlin', 'Black Marlin', 'Swordfish', 'Indo-Pacific Sailfish',
    'Mahi-Mahi (Dolphinfish)', 'Wahoo', 'Goliath Grouper', 'Nassau Grouper',
    'Napoleon Wrasse (Humphead Wrasse)', 'Cleaner Wrasse (Bluestreak Cleaner Wrasse)',
    'California Sheephead', 'Parrotfish (Bumphead Parrotfish)',
    'Clownfish (Ocellaris Clownfish)', 'Regal Blue Tang', 'Yellow Tang', 'Moorish Idol',
    'Emperor Angelfish', 'Queen Angelfish', 'Copperband Butterflyfish', 'Red Lionfish',
    'Reef Stonefish', 'Scorpionfish (Bearded Scorpionfish)', 'Frogfish (Striated Frogfish)',
    'Humpback Anglerfish (Black Seadevil)', 'Atlantic Cod', 'Pacific Halibut', 'Winter Flounder',
    'Turbot', 'Coelacanth (West Indian Ocean Coelacanth)', 'Giant Moray Eel', 'Green Moray Eel',
    'Ribbon Eel', 'European Conger Eel', 'Wolf Eel', 'Spotted Garden Eel',
    'Tarpon (Atlantic Tarpon)', 'Great Barracuda', 'Porcupinefish (Spot-Fin Porcupinefish)',
    'Blackspotted Puffer', 'Longhorn Cowfish', 'Mandarin Dragonet', 'Weedy Seadragon',
    'Leafy Seadragon', 'Lined Seahorse', "Pygmy Seahorse (Bargibant's Seahorse)",
    'Flying Fish (Four-Winged Flying Fish)', 'Remora (Live Sharksucker)', 'Atlantic Herring',
    'European Pilchard (Sardine)', 'European Anchovy', 'Atlantic Mackerel', 'Sockeye Salmon',
    'Striped Bass', 'Red Snapper', 'Yellowtail Amberjack', 'Cownose Ray', 'Opah (Moonfish)',
    "Viperfish (Sloane's Viperfish)", 'Pelican Eel (Gulper Eel)', 'Fangtooth',
    'Barreleye (Pacific Barreleye)', 'Pinecone Fish', 'Flashlight Fish',
    'Mudskipper (Atlantic Mudskipper)', 'Lumpfish',
    // Marine Mammals (36)
    'Fin Whale', 'Sei Whale', "Bryde's Whale", 'Common Minke Whale', 'Humpback Whale',
    'North Atlantic Right Whale', 'Bowhead Whale', 'Gray Whale', 'Sperm Whale',
    'Pygmy Sperm Whale', 'Orca (Killer Whale)', 'Beluga Whale', 'Narwhal',
    'Long-Finned Pilot Whale', 'False Killer Whale', "Cuvier's Beaked Whale",
    'Common Bottlenose Dolphin', 'Spinner Dolphin', "Risso's Dolphin",
    'Pacific White-Sided Dolphin', "Hector's Dolphin", 'Harbor Porpoise', 'Vaquita',
    'West Indian Manatee', 'Dugong', 'Sea Otter', 'Walrus', 'Southern Elephant Seal',
    'Leopard Seal', 'Weddell Seal', 'Harbor Seal', 'Gray Seal', 'Harp Seal',
    'California Sea Lion', 'Steller Sea Lion', 'Northern Fur Seal',
    // Marine Reptiles (12)
    'Leatherback Sea Turtle', 'Green Sea Turtle', 'Loggerhead Sea Turtle',
    'Hawksbill Sea Turtle', 'Olive Ridley Sea Turtle', "Kemp's Ridley Sea Turtle",
    'Flatback Sea Turtle', 'Marine Iguana', 'Yellow-Bellied Sea Snake', 'Olive Sea Snake',
    'Banded Sea Krait', 'Saltwater Crocodile',
    // Cephalopods & Mollusks (22)
    'Giant Squid', 'Colossal Squid', 'Humboldt Squid', 'Caribbean Reef Squid',
    'Bigfin Reef Squid', 'Vampire Squid', 'Giant Pacific Octopus', 'Common Octopus',
    'Blue-Ringed Octopus', 'Mimic Octopus', 'Dumbo Octopus', 'Blanket Octopus',
    'Common Cuttlefish', 'Flamboyant Cuttlefish', 'Chambered Nautilus',
    'Giant Clam (Tridacna gigas)', 'Queen Conch', 'Red Abalone',
    'Spanish Dancer (Nudibranch)', 'Blue Glaucus (Blue Dragon)',
    'Sea Hare (California Black Sea Hare)', 'Geoduck',
    // Crustaceans & Arthropods (13)
    'Japanese Spider Crab', 'Red King Crab', 'Coconut Crab', 'Dungeness Crab',
    'Atlantic Blue Crab', 'Yeti Crab', 'American Lobster', 'California Spiny Lobster',
    'Peacock Mantis Shrimp', 'Tiger Prawn (Giant Tiger Prawn)', 'Giant Isopod',
    'Atlantic Horseshoe Crab', 'Goose Barnacle',
    // Cnidarians & Invertebrates (16)
    "Lion's Mane Jellyfish", 'Australian Box Jellyfish (Sea Wasp)', 'Moon Jellyfish',
    "Portuguese Man o' War", 'Sea Nettle (Pacific Sea Nettle)',
    'Immortal Jellyfish (Turritopsis dohrnii)', 'Giant Green Anemone',
    'Magnificent Sea Anemone', 'Brain Coral (Colony)', 'Staghorn Coral (Colony)',
    'Crown-of-Thorns Starfish', 'Sunflower Sea Star', 'Chocolate Chip Sea Star',
    'Red Sea Urchin', 'Giant California Sea Cucumber', 'Giant Tube Worm (Riftia pachyptila)',
  ];
  assert.equal(requiredNames.length, 199, 'Expected 199 required marine species names');
  for (const req of requiredNames) {
    assert.ok(names.has(req), `Required species missing from catalog: ${req}`);
  }

  assert.equal(new Set(SPECIES_CATALOG.map((s) => s.group)).size, TAXONOMIC_GROUPS.length);
  const locomotionModes = ['swim', 'glide', 'undulate', 'pulse', 'drift', 'benthic-drift'];
  const presentLocomotions = new Set(SPECIES_CATALOG.map((s) => s.locomotion));
  for (const mode of locomotionModes) {
    assert.ok(presentLocomotions.has(mode), `Missing locomotion mode in catalog: ${mode}`);
  }
  assert.equal(new Set(SPECIES_CATALOG.map((s) => s.chassis)).size, BODY_CHASSIS_STYLES.length);
  assert.equal(new Set(SPECIES_CATALOG.map((s) => s.headStyle)).size, HEAD_STYLES.length);
  assert.equal(new Set(SPECIES_CATALOG.map((s) => s.tailStyle)).size, TAIL_STYLES.length);
  assert.equal(new Set(SPECIES_CATALOG.map((s) => s.appendageStyle)).size, APPENDAGE_STYLES.length);
  assert.equal(new Set(SPECIES_CATALOG.map((s) => s.pattern)).size, PATTERN_STYLES.length);
  assert.equal(new Set(SPECIES_CATALOG.map((s) => s.paletteIndex)).size, ABYSSAL_PALETTES.length);

  const sim = new AquariumSimulation(1280, 720);
  sim.state.fish = [];
  for (let i = 0; i < BODY_CHASSIS_STYLES.length; i++) {
    const chassis = BODY_CHASSIS_STYLES[i];
    const g = generateFishGenome(7000 + i, 'random', chassis);
    assert.equal(g.chassis, chassis);
    assert.ok(g.baseScale >= 0.45 && g.baseScale <= 2.65, 'baseScale within tier bounds');
    assert.ok(g.palette.armorLight.length > 0 && g.palette.armorDark.length > 0, 'armor palette present');
    assert.ok(g.baseSpeciesName.length > 0 && g.scientificName.length > 0);
    assert.ok(TAXONOMIC_GROUPS.includes(g.group), 'Genome carries valid taxonomic group');
    assert.ok(locomotionModes.includes(g.locomotion), 'Genome carries valid locomotion mode');
    sim.state.fish.push(createFishState(8000 + i, g, 300 + i * 60, 360, 40, 0, 0.2));
  }
  // Ensure every taxonomic group and locomotion mode is reachable via public generateFishGenome
  // and stays finite across 120 simulation frames
  for (let gIdx = 0; gIdx < TAXONOMIC_GROUPS.length; gIdx++) {
    const group = TAXONOMIC_GROUPS[gIdx];
    const g = generateFishGenome(9500 + gIdx, 'random', group);
    assert.equal(g.group, group, `Forced taxonomic group filter preserved: ${group}`);
    sim.state.fish.push(createFishState(8500 + gIdx, g, 280 + gIdx * 90, 420, 25, -10, 0.5));
  }
  const seenModes = new Set();
  for (let s = 0; s < 400 && seenModes.size < locomotionModes.length; s++) {
    const g = generateFishGenome(12_000 + s * 37, 'random');
    if (!seenModes.has(g.locomotion)) {
      seenModes.add(g.locomotion);
      sim.state.fish.push(createFishState(8600 + seenModes.size, g, 320 + seenModes.size * 110, 440, 25, -10, 0.5));
    }
  }
  assert.equal(
    seenModes.size,
    locomotionModes.length,
    `Expected all 6 locomotion modes reachable via generateFishGenome, missing: ${locomotionModes.filter((m) => !seenModes.has(m)).join(', ')}`,
  );
  for (let f = 0; f < 120; f++) {
    sim.update(1 / 60);
  }
  for (const fish of sim.state.fish) {
    assert.ok(
      Number.isFinite(fish.x) && Number.isFinite(fish.y) && Number.isFinite(fish.heading),
      'All 12 chassis and 6 locomotion modes must stay finite',
    );
  }

  let tinySample = null;
  let giantSample = null;
  for (let s = 1; s <= 150 && (!tinySample || !giantSample); s++) {
    const g = generateFishGenome(s * 97, 'random');
    if (g.sizeTier === 'tiny' && !tinySample) tinySample = g;
    if (g.sizeTier === 'giant' && !giantSample) giantSample = g;
  }
  assert.ok(tinySample && giantSample, 'Must generate both tiny and giant tiers');
  assert.ok(tinySample.baseScale >= 0.45 && tinySample.baseScale <= 0.65);
  assert.ok(giantSample.baseScale >= 1.75 && giantSample.baseScale <= 2.65);
  assert.ok(
    giantSample.baseMass > tinySample.baseMass * 5,
    'Super-linear mass scaling must separate giant and tiny tiers',
  );
}

// 8. Corner-escape bias & anti-clumping
{
  const sim = new AquariumSimulation(1280, 720);
  const g = generateFishGenome(888, 'prey-or-electric', 'torpedo');
  const cornerFish = createFishState(9301, g, 35, 720 - 35, -30, 30, 0.2);
  sim.state.fish = [cornerFish];

  for (let i = 0; i < 140; i++) {
    sim.update(0.05);
  }
  assert.ok(
    cornerFish.x > 140 && cornerFish.y < 720 - 110,
    `Fish trapped in corner should escape inward (got x=${cornerFish.x.toFixed(1)}, y=${cornerFish.y.toFixed(1)})`,
  );
}

console.log('PASS: All aquarium simulation invariants verified.');
