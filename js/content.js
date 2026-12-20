export const SEASONS = ['spring', 'summer', 'autumn', 'winter']
export const seasonOf = (d = new Date()) => SEASONS[[3, 3, 0, 0, 0, 1, 1, 1, 2, 2, 2, 3][d.getMonth()]]

export const STAGES = ['Seed', 'Sprout', 'Sapling', 'Young tree', 'Mature tree', 'Ancient tree']
// high momentum lets a decent session reach one stage further
export const stageFor = (min, mom = 0) =>
  Math.min(5, (min >= 120 ? 5 : min >= 60 ? 4 : min >= 30 ? 3 : min >= 15 ? 2 : 1) + (mom >= 80 && min >= 25 ? 1 : 0))
// a long session plants a row of trees: each full hour is one grown tree, the leftover grows the next one
export const TREE_MIN = 60
export const treeStages = (min, mom = 0) => {
  const n = Math.min(8, Math.max(1, Math.ceil(min / TREE_MIN - .01)))
  return Array.from({ length: n }, (_, i) => stageFor(Math.min(TREE_MIN, min - i * TREE_MIN), mom))
}

// leaf colours per season: spring, summer, autumn, winter (null = bare)
const S = (name, group, shape, trunk, leaf, extra = {}) => ({ name, group, shape, trunk, leaf, ...extra })
const EVER = c => [c, c, c, c]
export const SPECIES = {
  oak: S('Oak', 'broadleaf', 'round', 0x6b4a2f, [0x6c9a45, 0x4f7d3a, 0xc9772f, null]),
  maple: S('Maple', 'broadleaf', 'round', 0x5e4030, [0x7fae4a, 0x5d8f3c, 0xc0392b, null]),
  birch: S('Birch', 'broadleaf', 'tall', 0xe6e0d4, [0x9cbf55, 0x7aa63f, 0xe2b93b, null]),
  ginkgo: S('Ginkgo', 'broadleaf', 'tall', 0x5a4636, [0x9cc25a, 0x7fae4a, 0xf0c330, null]),
  beech: S('Copper beech', 'broadleaf', 'round', 0x6a5a4a, [0x9a5a4a, 0x7a3f3a, 0xb8683a, null]),
  pine: S('Pine', 'conifer', 'cone', 0x5a3d27, [0x3a6b40, 0x2f5d3a, 0x2f5d3a, 0x2c5236], { evergreen: true }),
  redwood: S('Redwood', 'conifer', 'cone', 0x8a3b24, EVER(0x2a5432), { evergreen: true, tall: 1.5 }),
  cypress: S('Cypress', 'conifer', 'column', 0x4a3526, EVER(0x365f35), { evergreen: true }),
  spruce: S('Blue spruce', 'conifer', 'cone', 0x4d3a2e, EVER(0x4f7a78), { evergreen: true, tall: 1.2 }),
  larch: S('Larch', 'conifer', 'cone', 0x5a4032, [0x8fbf5a, 0x6f9f48, 0xd9a43a, null]),
  cherry: S('Cherry', 'flowering', 'round', 0x4d3226, [0xf2b5c7, 0x5f8f45, 0xb86a3a, null], { bloom: 0xfbd3de }),
  jacaranda: S('Jacaranda', 'flowering', 'round', 0x5a4032, [0x9c7ad6, 0x6f9a4a, 0xa98a3a, null], { bloom: 0xc3aef0 }),
  wisteria: S('Wisteria', 'flowering', 'willow', 0x5b4636, [0xb79be0, 0x7aa35a, 0xb0a04a, null]),
  magnolia: S('Magnolia', 'flowering', 'round', 0x5a4a3e, [0xf3e6ea, 0x6f9a4a, 0xb09a4a, null], { bloom: 0xf7d9e4 }),
  apple: S('Apple', 'fruit', 'fruit', 0x5e4030, [0xe8f0d8, 0x5f8f45, 0x9aa040, null], { fruit: 0xc8352e }),
  orange: S('Orange', 'fruit', 'fruit', 0x5a4636, EVER(0x3f7a3a), { fruit: 0xf08a24, evergreen: true }),
  lemon: S('Lemon', 'fruit', 'fruit', 0x5a4636, EVER(0x4a8a3e), { fruit: 0xf2d33a, evergreen: true }),
  olive: S('Olive', 'fruit', 'fruit', 0x7a6a5a, EVER(0x8a9a7a), { fruit: 0x3a4a2a, evergreen: true }),
  palm: S('Palm', 'tropical', 'palm', 0x8a6e4a, EVER(0x4f9a3a), { evergreen: true }),
  coconut: S('Coconut palm', 'tropical', 'palm', 0x7a5e3a, EVER(0x3f8a36), { evergreen: true, fruit: 0x6a4a2a, tall: 1.3 }),
  banana: S('Banana', 'tropical', 'banana', 0x7a9a4a, EVER(0x5fae3a), { evergreen: true, fruit: 0xf2d33a }),
  saguaro: S('Saguaro', 'desert', 'cactus', 0x4f7a4a, EVER(0x5a8a4a), { evergreen: true, bloom: 0xf6f0e0 }),
  joshua: S('Joshua tree', 'desert', 'joshua', 0x7a6a4a, EVER(0x6f8a4a), { evergreen: true }),
  acacia: S('Acacia', 'desert', 'flat', 0x6e5236, [0x8fb04a, 0x6f9a3a, 0xb59a3a, 0x7d8a4a], { tall: 1.2 }),
  baobab: S('Baobab', 'desert', 'baobab', 0x9a8070, [0x7fa84a, 0x6f9a3a, 0xa89a3a, null]),
  willow: S('Willow', 'wetland', 'willow', 0x6a5a3a, [0xa7c96a, 0x86ad55, 0xc9b04a, null]),
  mangrove: S('Mangrove', 'wetland', 'mangrove', 0x5a4a3a, EVER(0x3f7a3a), { evergreen: true }),
  cattail: S('Cattails', 'wetland', 'reeds', 0x6f8a3a, [0x7fa84a, 0x6f9a3a, 0xa89a4a, 0x9a8a5a], { evergreen: true, fruit: 0x6a4a2a }),
  bamboo: S('Bamboo', 'bamboo', 'bamboo', 0x8aaa4a, EVER(0x6aa04a), { evergreen: true }),
  blackbamboo: S('Black bamboo', 'bamboo', 'bamboo', 0x2f2a26, EVER(0x5a9040), { evergreen: true }),
  pampas: S('Pampas grass', 'bamboo', 'reeds', 0xb8a878, EVER(0xc9b890), { evergreen: true, fruit: 0xefe6d0 }),
  boxwood: S('Boxwood', 'shrub', 'shrub', 0x4a3a2a, EVER(0x3f6f3a), { evergreen: true }),
  lavender: S('Lavender', 'shrub', 'shrub', 0x5a6a4a, EVER(0x8a9a7a), { evergreen: true, bloom: 0x9a7ad0 }),
  rose: S('Rose bush', 'shrub', 'shrub', 0x4a3a2a, [0x4f7a3a, 0x3f6a32, 0x6a6a32, null], { bloom: 0xd0405a }),
  hydrangea: S('Hydrangea', 'shrub', 'shrub', 0x4a3a2a, [0x5f8a45, 0x4f7a3a, 0x8a7a3a, null], { bloom: 0x7aa0e0 }),
  frostfir: S('Frost fir', 'frost', 'cone', 0x4d3a2e, EVER(0x9fc4c6), { evergreen: true }),
  silverbirch: S('Silver birch', 'frost', 'tall', 0xf2efe8, EVER(0xc6d8c0), { evergreen: true }),
  snowpine: S('Snow pine', 'frost', 'cone', 0x4a3a30, EVER(0x3a5a50), { evergreen: true, snowy: true }),
  goldenoak: S('Golden oak', 'mystic', 'round', 0x6b4a2f, EVER(0xe0bf52), { evergreen: true, glow: .25 }),
  glowcap: S('Glowcap', 'mystic', 'mushroom', 0xefe6d8, EVER(0x6fb7d9), { evergreen: true, glow: .9 }),
  crystal: S('Crystal tree', 'mystic', 'crystal', 0x9ab0d0, EVER(0xa8c8f0), { evergreen: true, glow: .6 }),
  moonwillow: S('Moon willow', 'mystic', 'willow', 0x4a4a5a, EVER(0x9ab0e0), { evergreen: true, glow: .35 }),
}

export const TREE_GROUPS = {
  broadleaf: { name: 'Broadleaf', biome: 'forest' },
  conifer: { name: 'Conifers', biome: 'alpine' },
  flowering: { name: 'Flowering', biome: 'meadow' },
  fruit: { name: 'Fruit trees', biome: 'meadow' },
  tropical: { name: 'Tropical', biome: 'beach' },
  desert: { name: 'Desert', biome: 'desert' },
  wetland: { name: 'Wetland', biome: 'wetland' },
  bamboo: { name: 'Bamboo and grasses', biome: 'forest' },
  shrub: { name: 'Shrubs', biome: 'meadow' },
  frost: { name: 'Frost', biome: 'tundra' },
  mystic: { name: 'Mystic', biome: 'glade' },
}

export const RARITY = {
  common: { name: 'Common', i: 0 },
  uncommon: { name: 'Uncommon', i: 1 },
  rare: { name: 'Rare', i: 2 },
  epic: { name: 'Epic', i: 3 },
  legendary: { name: 'Legendary', i: 4 },
}
const PRICE = { tree: [150, 450, 1200, 3000, 7500], item: [220, 550, 1400, 3400, 8500], animal: [260, 650, 1600, 3800, 9500], island: [0, 1800, 4500, 9000, 18000] }
export const priceOf = (kind, rarity) => PRICE[kind === 'structure' || kind === 'landscape' ? 'item' : kind][RARITY[rarity].i]
export const ACH_COINS = [40, 100, 250, 600, 1500]

// [rarity, unlock]; unlock null means shop or achievement only, 'start' means owned from day one
const TREE_META = {
  oak: ['common', 'start'], pine: ['common', 'start'], birch: ['common', 'start'], cherry: ['common', 'start'], boxwood: ['common', 'start'], apple: ['common', 'start'],
  maple: ['common', { hours: 3 }], cypress: ['common', { hours: 6 }], lavender: ['common', { hours: 10 }], willow: ['common', { days: 7 }],
  beech: ['uncommon', { hours: 20 }], ginkgo: ['uncommon', { hours: 28 }], larch: ['uncommon', { hours: 35 }], spruce: ['uncommon', { hours: 42 }],
  magnolia: ['uncommon', { hours: 50 }], rose: ['uncommon', { days: 14 }], hydrangea: ['uncommon', { days: 20 }], lemon: ['uncommon', { hours: 60 }],
  orange: ['uncommon', { hours: 70 }], bamboo: ['uncommon', { streak: 5 }], palm: ['uncommon', { hours: 80 }],
  jacaranda: ['rare', { hours: 95 }], wisteria: ['rare', { streak: 10 }], olive: ['rare', { hours: 110 }], coconut: ['rare', { hours: 130 }],
  banana: ['rare', { hours: 120 }], saguaro: ['rare', { hours: 100 }], acacia: ['rare', { hours: 115 }], pampas: ['rare', { days: 30 }],
  cattail: ['rare', { days: 40 }], mangrove: ['rare', { hours: 150 }], redwood: ['rare', { hours: 170 }], blackbamboo: ['rare', { streak: 14 }],
  joshua: ['epic', { hours: 200 }], baobab: ['epic', { hours: 240 }], frostfir: ['epic', { hours: 270 }], silverbirch: ['epic', { days: 75 }],
  snowpine: ['epic', { hours: 300 }], glowcap: ['epic', { ach: 'mom95' }],
  goldenoak: ['legendary', { hours: 600 }], crystal: ['legendary', { ach: 's60' }], moonwillow: ['legendary', { secrets: 6 }],
}
for (const [k, [rarity, unlock]] of Object.entries(TREE_META)) Object.assign(SPECIES[k], { rarity, unlock })

// each land is its own island; the player picks which one a tree goes on
export const BIOMES = [
  { key: 'meadow', name: 'Home meadow', rarity: 'common', unlock: 'start' },
  { key: 'forest', name: 'Old forest', rarity: 'uncommon', unlock: { hours: 15 }, angle: .3 },
  { key: 'wetland', name: 'Wetland', rarity: 'uncommon', unlock: { hours: 40 }, angle: 1.2 },
  { key: 'desert', name: 'Desert mesa', rarity: 'rare', unlock: { hours: 70 }, angle: 2.1 },
  { key: 'beach', name: 'Tropical shore', rarity: 'rare', unlock: { hours: 110 }, angle: 3 },
  { key: 'alpine', name: 'Alpine plateau', rarity: 'epic', unlock: { hours: 160 }, angle: 3.9 },
  { key: 'glade', name: 'Twilight glade', rarity: 'epic', unlock: { hours: 200 }, angle: 4.8 },
  { key: 'tundra', name: 'Tundra', rarity: 'legendary', unlock: { hours: 240 }, angle: 5.7 },
]
export const BIOME_KEEP = { wetland: [[3.6, -2.6, 2.2], [-3.2, 3.2, 2]], desert: [[4.2, 3, 2.2]] }

// non-tree things that appear in the world by themselves; landscape is one-off, structures and animals stack
const I = (key, kind, name, rarity, unlock, extra = {}) => ({ key, kind, name, rarity, unlock, ...extra })
export const ITEMS = [
  I('path', 'landscape', 'Stone path', 'common', { hours: 5 }),
  I('pond', 'landscape', 'Pond', 'uncommon', { hours: 15 }),
  I('hills', 'landscape', 'Rolling hills', 'uncommon', { hours: 35 }),
  I('library', 'landscape', 'Study hall', 'rare', { hours: 60 }),
  I('mountains', 'landscape', 'Mountains', 'rare', { hours: 100 }),
  I('garden', 'landscape', 'Lantern garden', 'epic', { hours: 160 }),
  I('river', 'landscape', 'River', 'epic', { hours: 250 }),
  I('observatory', 'landscape', 'Observatory', 'legendary', { hours: 400 }),
  I('stonecircle', 'landscape', 'Standing stones', 'rare', { hours: 45 }),
  I('windmill', 'landscape', 'Windmill', 'epic', { hours: 130 }),
  // seasonal: earned by focusing during that season, any year, so nothing is ever gone for good
  I('blossomarch', 'structure', 'Blossom arch', 'rare', { season: 'spring', hours: 5 }),
  I('sunflowers', 'structure', 'Sunflower patch', 'rare', { season: 'summer', hours: 5 }),
  I('pumpkins', 'structure', 'Pumpkin patch', 'rare', { season: 'autumn', hours: 5 }),
  I('icelantern', 'structure', 'Ice lantern', 'rare', { season: 'winter', hours: 5 }),
  I('flowerbed', 'structure', 'Flower bed', 'common', null),
  I('logs', 'structure', 'Log pile', 'common', null),
  I('bench', 'structure', 'Reading bench', 'common', null),
  I('cairn', 'structure', 'Stone cairn', 'uncommon', null),
  I('lantern', 'structure', 'Stone lantern', 'uncommon', null),
  I('campfire', 'structure', 'Campfire', 'uncommon', null),
  I('mushroomring', 'structure', 'Mushroom ring', 'uncommon', null),
  I('tent', 'structure', 'Camping tent', 'rare', null),
  I('arch', 'structure', 'Stone arch', 'rare', null),
  I('shrine', 'structure', 'Moss shrine', 'rare', null),
  I('statue', 'structure', 'Old statue', 'epic', null),
  I('obelisk', 'structure', 'Obelisk', 'legendary', null),
  I('signpost', 'structure', 'Signpost', 'common', null),
  I('birdbath', 'structure', 'Bird bath', 'common', null),
  I('beehive', 'structure', 'Beehive', 'uncommon', null),
  I('scarecrow', 'structure', 'Scarecrow', 'uncommon', null),
  I('hammock', 'structure', 'Hammock', 'rare', null),
  I('well', 'structure', 'Stone well', 'rare', null),
  I('swing', 'structure', 'Tree swing', 'rare', null),
  I('treehouse', 'structure', 'Lookout tower', 'epic', null),
  I('butterfly', 'animal', 'Butterflies', 'common', { hours: 2 }),
  I('bird', 'animal', 'Songbirds', 'common', { hours: 6 }),
  I('rabbit', 'animal', 'Rabbits', 'common', { hours: 18 }),
  I('chick', 'animal', 'Chicks', 'common', null),
  I('cat', 'animal', 'A cat', 'common', null),
  I('dog', 'animal', 'A dog', 'uncommon', null),
  I('fish', 'animal', 'Pond fish', 'uncommon', { hours: 25 }, { needs: 'pond' }),
  I('firefly', 'animal', 'Fireflies', 'uncommon', { hours: 30 }),
  I('duck', 'animal', 'Ducks', 'uncommon', { hours: 40 }, { needs: 'pond' }),
  I('bee', 'animal', 'Bees', 'uncommon', { hours: 50 }),
  I('squirrel', 'animal', 'A squirrel', 'uncommon', { hours: 65 }),
  I('hedgehog', 'animal', 'Hedgehogs', 'uncommon', { hours: 30 }, { biome: 'forest' }),
  I('frog', 'animal', 'Frogs', 'uncommon', { hours: 55 }, { biome: 'wetland' }),
  I('lizard', 'animal', 'Lizards', 'uncommon', { hours: 85 }, { biome: 'desert' }),
  I('crab', 'animal', 'Crabs', 'uncommon', { hours: 120 }, { biome: 'beach' }),
  I('dragonfly', 'animal', 'Dragonflies', 'rare', { hours: 75 }, { needs: 'pond' }),
  I('deer', 'animal', 'Deer', 'rare', { hours: 90 }),
  I('fox', 'animal', 'A fox', 'rare', { hours: 140 }),
  I('beaver', 'animal', 'A beaver', 'rare', null, { biome: 'wetland' }),
  I('heron', 'animal', 'A heron', 'rare', { hours: 75 }, { biome: 'wetland' }),
  I('hawk', 'animal', 'A hawk', 'rare', { hours: 105 }, { biome: 'desert' }),
  I('turtle', 'animal', 'Sea turtles', 'rare', { hours: 135 }, { biome: 'beach' }),
  I('parrot', 'animal', 'Parrots', 'rare', { hours: 150 }, { biome: 'beach' }),
  I('monkey', 'animal', 'A monkey', 'rare', null, { biome: 'beach' }),
  I('goat', 'animal', 'Mountain goats', 'rare', { hours: 175 }, { biome: 'alpine' }),
  I('penguin', 'animal', 'Penguins', 'rare', null, { biome: 'tundra' }),
  I('snowhare', 'animal', 'Snow hares', 'rare', { hours: 260 }, { biome: 'tundra' }),
  I('owl', 'animal', 'An owl', 'epic', { hours: 180 }),
  I('panda', 'animal', 'A panda', 'epic', null, { biome: 'forest' }),
  I('flamingo', 'animal', 'Flamingos', 'epic', { hours: 95 }, { biome: 'wetland' }),
  I('elephant', 'animal', 'An elephant', 'epic', null, { biome: 'desert' }),
  I('giraffe', 'animal', 'A giraffe', 'epic', null, { biome: 'desert' }),
  I('eagle', 'animal', 'An eagle', 'epic', { hours: 210 }, { biome: 'alpine' }),
  I('arcticfox', 'animal', 'An arctic fox', 'epic', { hours: 250 }, { biome: 'tundra' }),
  I('lion', 'animal', 'A lion', 'legendary', null, { biome: 'desert' }),
  I('polar', 'animal', 'A polar bear', 'legendary', null, { biome: 'tundra' }),
  I('stag', 'animal', 'The white stag', 'legendary', null),
  I('sheep', 'animal', 'Sheep', 'common', null),
  I('tortoise', 'animal', 'A tortoise', 'uncommon', null),
  I('bat', 'animal', 'Bats', 'uncommon', null),
  I('pig', 'animal', 'A pig', 'uncommon', null),
  I('glowmoth', 'animal', 'Glow moths', 'rare', null, { biome: 'glade' }),
  I('spiritfox', 'animal', 'A spirit fox', 'legendary', null, { biome: 'glade' }),
]

// what each creature is like. sleep: when it sleeps. walk/eat/rest/play: how it splits its waking time.
// speed in metres a second, range as a share of its island, spot: where on the island it keeps to.
const PA = (trait, about, likes, sleep, move, names) => ({ trait, about, likes, sleep, speed: .5, walk: 3, eat: 2, rest: 2, play: 1, range: .6, spot: 'any', ...move, names })
export const PERSONA = {
  rabbit: PA('Jumpy', 'Freezes, then bolts. Never walks when it can hop.', 'clover', 'night', { gait: 'hop', speed: .9, play: 3, quirk: 'zoom', range: .45 }, ['Clover', 'Pip', 'Thistle', 'Bramble']),
  chick: PA('Clingy', 'Follows whoever moved last and cheeps about it.', 'seeds', 'night', { speed: .35, eat: 4, range: .25, spot: 'core', quirk: 'hop' }, ['Peep', 'Nugget', 'Dot', 'Biscuit']),
  cat: PA('Aloof', 'Naps in the warmest spot and pretends not to see you.', 'sunny patches', 'nap', { speed: .5, rest: 6, play: 1, quirk: 'stretch', range: .35, spot: 'core' }, ['Miso', 'Soot', 'Olive', 'Mochi']),
  dog: PA('Loyal', 'Trails after your keeper and comes back with nothing.', 'sticks', 'night', { speed: .9, walk: 5, play: 4, quirk: 'follow', range: .55 }, ['Biscuit', 'Scout', 'Maple', 'Rusty']),
  deer: PA('Shy', 'Keeps to the edge of the meadow and grazes with one ear up.', 'tall grass', 'night', { speed: .45, eat: 5, range: .85, spot: 'edge' }, ['Fern', 'Hazel', 'Rowan', 'Willow']),
  stag: PA('Proud', 'Stands still on high ground for a long time, as if posing.', 'quiet', 'night', { speed: .35, rest: 6, eat: 2, range: .7, spot: 'edge' }, ['Alder']),
  fox: PA('Sly', 'Sleeps through the day and trots the whole meadow after dusk.', 'berries', 'day', { speed: 1, walk: 5, play: 2, quirk: 'zoom', range: .7 }, ['Ember', 'Sorrel', 'Russet']),
  sheep: PA('Placid', 'Eats, moves two steps, eats again. Stays close to the others.', 'grass', 'night', { speed: .25, eat: 7, rest: 2, play: 0, range: .3, spot: 'core' }, ['Dolly', 'Cotton', 'Barley', 'Pudding']),
  pig: PA('Greedy', 'Roots about for anything edible and rolls in the dirt after.', 'acorns', 'nap', { speed: .4, eat: 6, play: 2, quirk: 'roll', range: .4 }, ['Truffle', 'Hamlet', 'Peaches']),
  tortoise: PA('Unhurried', 'Crosses the meadow about once a day and stops to think.', 'dandelions', 'night', { speed: .08, walk: 6, rest: 4, play: 0, range: .5 }, ['Atlas', 'Pebble', 'Shelby']),
  hedgehog: PA('Shy', 'Snuffles under the leaves at night and curls up when watched.', 'beetles', 'day', { speed: .2, eat: 4, range: .5 }, ['Bristle', 'Conker', 'Thimble']),
  panda: PA('Lazy', 'Sits down to eat and stays sat down. Rolls rather than walks.', 'bamboo', 'nap', { speed: .25, eat: 6, rest: 5, quirk: 'roll', range: .4 }, ['Bao', 'Dumpling', 'Mei']),
  frog: PA('Twitchy', 'Sits dead still by the water, then is suddenly somewhere else.', 'flies', 'day', { gait: 'hop', speed: .7, rest: 6, range: 1, quirk: 'hop' }, ['Lily', 'Bog', 'Ribbit', 'Moss']),
  beaver: PA('Busy', 'Always carrying something to the pool and never finished.', 'bark', 'day', { speed: .5, walk: 6, eat: 3, range: 1 }, ['Chip', 'Timber', 'Dam']),
  lizard: PA('Sun-loving', 'Lies flat on warm sand and darts off in short bursts.', 'warm rocks', 'night', { speed: 1.4, rest: 7, walk: 2, quirk: 'zoom', range: .7 }, ['Sandy', 'Flick', 'Basil']),
  elephant: PA('Gentle', 'Walks slowly, remembers every tree, flaps its ears in the heat.', 'water', 'night', { speed: .3, walk: 4, eat: 4, range: .6 }, ['Tembo', 'Juno', 'Nelly']),
  giraffe: PA('Curious', 'Peers over everything and eats from the top of the tallest tree.', 'acacia leaves', 'nap', { speed: .35, eat: 5, range: .65 }, ['Twiga', 'Stretch', 'Zuri']),
  lion: PA('Regal', 'Sleeps most of the day in the open and patrols at dusk.', 'shade', 'nap', { speed: .5, rest: 8, walk: 2, quirk: 'stretch', range: .45, spot: 'core' }, ['Leo', 'Nala', 'Sol']),
  crab: PA('Grumpy', 'Scuttles sideways along the tideline waving a claw at nothing.', 'driftwood', 'night', { gait: 'side', speed: .5, walk: 5, range: .9, spot: 'edge' }, ['Pinch', 'Snap', 'Coral', 'Clack']),
  turtle: PA('Patient', 'Hauls itself up the sand, rests, and hauls itself back.', 'sea grass', 'night', { speed: .07, rest: 5, play: 0, range: .8, spot: 'edge' }, ['Tide', 'Kelp', 'Drift']),
  monkey: PA('Cheeky', 'Never still. Hops, spins, and steals a look at everything.', 'bananas', 'night', { speed: .9, play: 6, quirk: 'spin', range: .5 }, ['Koko', 'Banjo', 'Nim']),
  goat: PA('Stubborn', 'Climbs to the rockiest edge it can find and stays there.', 'thistles', 'night', { speed: .5, range: .9, spot: 'edge', quirk: 'hop', play: 2 }, ['Billy', 'Nanny', 'Crag', 'Scree']),
  penguin: PA('Sociable', 'Waddles in a line with the others and falls over politely.', 'fish', 'night', { speed: .25, walk: 5, rest: 3, range: .5, quirk: 'roll' }, ['Waddle', 'Pebble', 'Tux', 'Skipper']),
  polar: PA('Solitary', 'Roams the ice alone and sleeps wherever it stops.', 'cold wind', 'nap', { speed: .4, walk: 5, rest: 5, range: .8 }, ['Nanuk', 'Frost', 'Bjorn']),
  arcticfox: PA('Playful', 'Pounces head-first into snowdrifts for no clear reason.', 'snow', 'day', { speed: 1, play: 5, quirk: 'hop', range: .7 }, ['Snowdrop', 'Yuki']),
  snowhare: PA('Skittish', 'Sits like a snowball until something moves, then is gone.', 'willow twigs', 'night', { gait: 'hop', speed: 1, rest: 5, quirk: 'zoom', range: .55 }, ['Flurry', 'Powder', 'Blizzard']),
  spiritfox: PA('Dreamy', 'Drifts between the glowing trees and only wakes after dark.', 'moonlight', 'day', { speed: .6, walk: 4, play: 3, quirk: 'spin', range: .7 }, ['Wisp', 'Lumen']),
  // creatures that fly, swim or perch keep their own movement and only carry a character
  butterfly: PA('Flighty', 'Never lands for longer than a breath.', 'open flowers', 'night', {}, ['Flutter', 'Petal', 'Saffron', 'Zephyr', 'Mint']),
  bird: PA('Chatty', 'Sings from the tallest tree and circles the meadow in between.', 'high branches', 'night', {}, ['Wren', 'Robin', 'Finch', 'Lark', 'Sparrow']),
  fish: PA('Calm', 'Does slow laps of the pond.', 'still water', 'night', {}, ['Koi', 'Bubbles', 'Fin']),
  firefly: PA('Bright', 'Only comes out when the light goes.', 'warm dusk', 'day', {}, ['Spark', 'Glim', 'Flicker']),
  duck: PA('Bossy', 'Patrols the pond and tells everyone about it.', 'pond weed', 'night', {}, ['Quackers', 'Puddle', 'Drake']),
  bee: PA('Hard-working', 'Goes flower to flower all day without a break.', 'clover', 'night', {}, ['Buzz', 'Honey', 'Bumble', 'Nectar']),
  squirrel: PA('Hoarder', 'Runs between its two favourite trees burying things.', 'acorns', 'night', {}, ['Nutmeg', 'Hazel']),
  dragonfly: PA('Darting', 'Hovers over the water and changes its mind mid-air.', 'reeds', 'night', {}, ['Zip', 'Glint', 'Skim']),
  heron: PA('Patient', 'Stands in the shallows for an hour, then strikes once.', 'minnows', 'night', {}, ['Grey']),
  flamingo: PA('Elegant', 'Stands on one leg and dips its head in turn with the others.', 'shallow pools', 'night', {}, ['Rosa', 'Blush', 'Coral']),
  hawk: PA('Watchful', 'Rides the warm air over the mesa in wide circles.', 'thermals', 'night', {}, ['Talon']),
  parrot: PA('Loud', 'Laps the shore shouting.', 'mango', 'night', {}, ['Rio', 'Kiwi', 'Mango']),
  owl: PA('Wise', 'Watches the meadow at night from the tallest tree and blinks slowly.', 'moonlit branches', 'day', {}, ['Hoot']),
  eagle: PA('Fierce', 'Circles high over the peaks and misses nothing.', 'mountain wind', 'night', {}, ['Aquila']),
  bat: PA('Nocturnal', 'Loops over the meadow after dark and hangs up at dawn.', 'moths', 'day', {}, ['Vesper', 'Echo', 'Dusk']),
  glowmoth: PA('Gentle', 'Glows as it drifts round the twilight glade.', 'glowing caps', 'day', {}, ['Lux', 'Halo', 'Ember', 'Nova']),
}
// how your keeper carries itself; picked in the keeper sheet
export const NATURES = {
  calm: PA('Calm', '', 'a snack', 'night', { speed: .4, walk: 3, eat: 1, rest: 5, play: 0, range: .5 }, []),
  curious: PA('Curious', '', 'a snack', 'night', { speed: .6, walk: 7, eat: 1, rest: 2, play: 2, quirk: 'spin', range: .85 }, []),
  playful: PA('Playful', '', 'a snack', 'night', { speed: .7, walk: 3, eat: 1, rest: 1, play: 6, quirk: 'hop', range: .6 }, []),
  sleepy: PA('Sleepy', '', 'a snack', 'nap', { speed: .3, walk: 2, eat: 2, rest: 5, play: 1, quirk: 'stretch', range: .35, spot: 'core' }, []),
  brave: PA('Brave', '', 'a snack', 'night', { speed: .8, walk: 6, eat: 1, rest: 2, play: 3, quirk: 'zoom', range: .9, spot: 'edge' }, []),
}
export const petName = (names, key, i) => names?.[`${key}:${i}`] || PERSONA[key]?.names[i % PERSONA[key].names.length] || ITEM[key]?.name || key
export const ITEM = Object.fromEntries(ITEMS.map(x => [x.key, x]))
export const KIND_NAMES = { tree: 'Trees', island: 'Islands', landscape: 'Landscape', structure: 'Structures', animal: 'Animals' }

export function unlockText(u) {
  if (!u) return 'achievement or shop only'
  if (u === 'start') return 'yours from the start'
  if (u.season) return `${u.hours} focused hours during ${u.season}`
  if (u.hours) return `${u.hours} focused hours`
  if (u.days) return `focus on ${u.days} different days`
  if (u.streak) return `a ${u.streak}-day streak`
  if (u.mom) return `${u.mom}% momentum`
  if (u.secrets) return `${u.secrets} secrets found`
  if (u.ach) return `the ${ACHIEVEMENTS.find(a => a.key === u.ach)?.name} achievement`
}

// [text, author]
export const QUOTES = [
  ['It is not that we have a short time to live, but that we waste a lot of it.', 'Seneca'],
  ['A journey of a thousand miles begins with a single step.', 'Lao Tzu'],
  ['Nature does not hurry, yet everything is accomplished.', 'Attributed to Lao Tzu'],
  ['Well begun is half done.', 'Aristotle'],
  ['Lost time is never found again.', 'Benjamin Franklin'],
  ['Energy and persistence conquer all things.', 'Benjamin Franklin'],
  ['It does not matter how slowly you go as long as you do not stop.', 'Attributed to Confucius'],
  ['Do what you can, with what you have, where you are.', 'Theodore Roosevelt'],
  ['Waste no more time arguing what a good person should be. Be one.', 'Marcus Aurelius'],
  ['The impediment to action advances action.', 'Marcus Aurelius'],
  ['Concentrate all your thoughts upon the work at hand.', 'Alexander Graham Bell'],
  ['He who has a why to live can bear almost any how.', 'Friedrich Nietzsche'],
  ['Beware the barrenness of a busy life.', 'Attributed to Socrates'],
  ['The best time to plant a tree was twenty years ago. The second best time is now.', 'Proverb'],
  ['Little by little, one travels far.', 'Proverb'],
  ['Drop by drop, the pot is filled.', 'Proverb'],
  ['Slow is smooth, and smooth is fast.', 'Proverb'],
  ['How we spend our days is, of course, how we spend our lives.', 'Annie Dillard, The Writing Life'],
  ['Attention is the rarest and purest form of generosity.', 'Simone Weil'],
  ['Inspiration is for amateurs. The rest of us just show up and get to work.', 'Chuck Close'],
  ['Great things are not done by impulse, but by a series of small things brought together.', 'Vincent van Gogh, letter to Theo'],
  ['What we learn with pleasure we never forget.', 'Alfred Mercier'],
  ['The first principle is that you must not fool yourself, and you are the easiest person to fool.', 'Richard Feynman'],
  ['I have no special talents. I am only passionately curious.', 'Albert Einstein, letter to Carl Seelig'],
  ['First say to yourself what you would be; and then do what you have to do.', 'Epictetus, Discourses'],
  ['No great thing is created suddenly.', 'Epictetus, Discourses'],
  ['If you would be a reader, read; if a writer, write.', 'Epictetus, Discourses'],
  ['Begin at once to live, and count each separate day as a separate life.', 'Seneca, Letters'],
  ['While we are postponing, life speeds by.', 'Seneca, Letters'],
  ['Confine yourself to the present.', 'Marcus Aurelius, Meditations'],
  ['Perseverance is not a long race; it is many short races one after the other.', 'Walter Elliott'],
  ['Work expands so as to fill the time available for its completion.', 'C. Northcote Parkinson'],
  ['Almost everything will work again if you unplug it for a few minutes, including you.', 'Anne Lamott'],
  ['Bird by bird, buddy. Just take it bird by bird.', 'Anne Lamott, Bird by Bird'],
  ['A writer is someone for whom writing is more difficult than it is for other people.', 'Thomas Mann'],
  ['The best way out is always through.', 'Robert Frost, A Servant to Servants'],
  ['He that can have patience can have what he will.', 'Benjamin Franklin, Poor Richard'],
  ['Diligence is the mother of good luck.', 'Benjamin Franklin, Poor Richard'],
  ['One today is worth two tomorrows.', 'Benjamin Franklin, Poor Richard'],
  ['Little strokes fell great oaks.', 'Benjamin Franklin, Poor Richard'],
  ['Practice is the best of all instructors.', 'Publilius Syrus'],
  ['To do two things at once is to do neither.', 'Publilius Syrus'],
  ['Adopt the pace of nature: her secret is patience.', 'Ralph Waldo Emerson'],
  ['The creation of a thousand forests is in one acorn.', 'Ralph Waldo Emerson, History'],
  ['He who plants a tree plants a hope.', 'Lucy Larcom, Plant a Tree'],
  ['Trees that are slow to grow bear the best fruit.', 'Molière'],
  ['In every walk with nature one receives far more than he seeks.', 'John Muir'],
  ['Habit is a cable; we weave a thread of it each day, and at last we cannot break it.', 'Horace Mann'],
  ['We are what we repeatedly do. Excellence, then, is not an act but a habit.', 'Will Durant, The Story of Philosophy'],
  ['The two most powerful warriors are patience and time.', 'Leo Tolstoy, War and Peace'],
  ['Long is the road to learning by precepts, but short and successful by examples.', 'Seneca, Letters'],
  ['Fall seven times, stand up eight.', 'Japanese proverb'],
  ['Even monkeys fall from trees.', 'Japanese proverb'],
  ['Not to know is bad; not to wish to know is worse.', 'West African proverb'],
  ['Knowledge is like a garden: if it is not cultivated, it cannot be harvested.', 'West African proverb'],
  ['Learning is a treasure that will follow its owner everywhere.', 'Chinese proverb'],
  ['Teachers open the door, but you must enter by yourself.', 'Chinese proverb'],
  ['The palest ink is better than the best memory.', 'Chinese proverb'],
  ['Keep a green tree in your heart and perhaps a singing bird will come.', 'Chinese proverb'],
  ['Patience is a tree whose root is bitter, but its fruit is very sweet.', 'Persian proverb'],
  ['Make haste slowly.', 'Augustus, via Suetonius'],
  ['Dripping water hollows out stone.', 'Ovid'],
  ['Nothing is so hard that it cannot be found out by searching.', 'Terence'],
  ['He who has begun has half done. Dare to be wise; begin!', 'Horace, Epistles'],
  ['Whatever is worth doing at all is worth doing well.', 'Lord Chesterfield, Letters'],
  ['The mind, once stretched by a new idea, never returns to its original dimensions.', 'Oliver Wendell Holmes Sr.'],
  ['Knowing is not enough; we must apply.', 'Johann Wolfgang von Goethe'],
  ['Without haste, but without rest.', 'Johann Wolfgang von Goethe'],
  ["The struggle itself toward the heights is enough to fill a man's heart.", 'Albert Camus, The Myth of Sisyphus'],
  ['Do the difficult things while they are easy and do the great things while they are small.', 'Tao Te Ching, 63'],
  ['A tree that fills the arms grows from a tiny shoot.', 'Tao Te Ching, 64'],
  ['Study without thought is labour lost; thought without study is perilous.', 'Confucius, Analects'],
  ['The beautiful thing about learning is that nobody can take it away from you.', 'B.B. King'],
  ['Rest is not idleness.', 'John Lubbock, The Use of Life'],
  ['My experience is what I agree to attend to.', 'William James, The Principles of Psychology'],
  ['Nothing is so fatiguing as the eternal hanging on of an uncompleted task.', 'William James'],
  ['The way to get good ideas is to get lots of ideas.', 'Linus Pauling'],
  ["Research is what I'm doing when I don't know what I'm doing.", 'Wernher von Braun'],
  ['Science is a way of thinking much more than it is a body of knowledge.', 'Carl Sagan'],
  ['Mathematics is not about numbers, equations, computations, or algorithms: it is about understanding.', 'William Thurston'],
  ["In mathematics you don't understand things. You just get used to them.", 'John von Neumann'],
  ['Absorb what is useful, discard what is useless, add what is specifically your own.', 'Bruce Lee'],
  ['He that would have the fruit must climb the tree.', 'Thomas Fuller, Gnomologia'],
  ['To be interested in the changing seasons is a happier state of mind than to be hopelessly in love with spring.', 'George Santayana'],
  ["Focus is a matter of deciding what things you're not going to do.", 'John Carmack'],
]

export const SOUNDS = {
  none: { name: 'Silence', hours: 0 },
  rain: { name: 'Rain', hours: 0 },
  brown: { name: 'Brown noise', hours: 0 },
  forest: { name: 'Forest', hours: 10 },
  wind: { name: 'Wind', hours: 25 },
  ocean: { name: 'Ocean', hours: 50 },
  fire: { name: 'Campfire', hours: 80 },
}

// fixed spots so a feature unlocking later never moves an existing tree
export const RESERVED = { pond: [6, -5, 3.4], library: [-8, -6, 3.2], observatory: [-10, 8, 3], garden: [9, 7, 3.2], stonecircle: [1.5, 8, 2.2], windmill: [-1, -8.3, 2] }

export const NPCS = [
  { key: 'botanist', name: 'Mira, botanist', color: 0x7a9a5a, at: [2.6, 2.2], from: 0 },
  { key: 'ranger', name: 'Tove, ranger', color: 0x8a6a3a, at: [RESERVED.pond[0] - 3.6, RESERVED.pond[1] + .4], from: 15 },
  { key: 'scholar', name: 'Ansel, scholar', color: 0x6a5a8a, at: [RESERVED.library[0] + 2.8, RESERVED.library[1] + 1.8], from: 60 },
  { key: 'architect', name: 'Ines, architect', color: 0xa8643a, at: [RESERVED.garden[0] - 3.2, RESERVED.garden[1] - 1.4], from: 160 },
  { key: 'astronomer', name: 'Oru, astronomer', color: 0x3a5a8a, at: [RESERVED.observatory[0] + 2.8, RESERVED.observatory[1] - 1], from: 400 },
]

const endHour = s => new Date(s.end).getHours()
const H = h => c => c.hours >= h
const A = (key, rarity, name, desc, test, reward) => ({ key, rarity, name, desc, test, reward })
// ten of these are open each week; anything unfinished comes back in a later week
export const ACHIEVEMENTS = [
  A('first', 'common', 'First Seed', 'Complete your first session', c => c.done.length >= 1),
  A('h5', 'common', 'Five Hours', 'Reach 5 focused hours', H(5)),
  A('wk3', 'common', 'Three Good Days', 'Focus on 3 days this week', c => c.weekCtx.days >= 3),
  A('pair', 'common', 'Back to Back', 'Finish 2 sessions in one day', c => c.maxDay >= 2),
  A('long45', 'common', 'Settling In', 'One session of 45 minutes or more', c => c.done.some(s => s.min >= 45)),
  A('breadth3', 'common', 'Three Subjects', 'Focus on 3 different subjects', c => Object.keys(c.catMin).length >= 3),
  A('early', 'common', 'Early Start', 'Finish a session before 9 AM', c => c.done.some(s => endHour(s) < 9 && endHour(s) >= 4), { item: 'flowerbed' }),
  A('written', 'common', 'Clear Intent', 'Write a description for 10 sessions', c => c.done.filter(s => s.desc).length >= 10),
  A('weekend', 'common', 'Weekend Roots', 'Focus on both Saturday and Sunday of one week', c => c.weekCtx.sat && c.weekCtx.sun, { item: 'logs' }),
  A('h25', 'uncommon', 'Taking Root', 'Reach 25 focused hours', H(25)),
  A('s7', 'uncommon', 'Week of Roots', 'Focus 7 days in a row', c => c.streak >= 7, { item: 'bench' }),
  A('w7h', 'uncommon', 'Full Week', 'Focus 7 hours within one week', c => c.weekCtx.min >= 420),
  A('n50', 'uncommon', 'Fifty Sessions', 'Complete 50 sessions', c => c.done.length >= 50),
  A('long90', 'uncommon', 'Long Haul', 'One session of 90 minutes or more', c => c.done.some(s => s.min >= 90)),
  A('breadth5', 'uncommon', 'Many Paths', 'Focus on 5 different subjects', c => Object.keys(c.catMin).length >= 5),
  A('target5', 'uncommon', 'On Target', 'Reach your daily target on 5 days', c => c.targetDays >= 5, { item: 'mushroomring' }),
  A('clean10', 'uncommon', 'Ten Clean', '10 sessions in a row without ending one early', c => c.all.length >= 10 && c.all.slice(-10).every(s => s.ok), { item: 'cairn' }),
  A('rested', 'uncommon', 'Rest on Purpose', 'Take 20 full breaks', c => c.breaks >= 20),
  A('wk5x60', 'uncommon', 'Five Deep Dives', 'Five sessions of 60+ minutes in one week', c => c.weekCtx.done.filter(s => s.min >= 60).length >= 5),
  A('h100', 'rare', 'Old Growth', 'Reach 100 focused hours', H(100)),
  A('s14', 'rare', 'Fortnight', 'Focus 14 days in a row', c => c.streak >= 14),
  A('w15h', 'rare', 'Heavy Week', 'Focus 15 hours within one week', c => c.weekCtx.min >= 900, { item: 'campfire' }),
  A('n150', 'rare', 'Hundred and Fifty', 'Complete 150 sessions', c => c.done.length >= 150),
  A('marathon', 'rare', 'The Marathon', 'One 2-hour session', c => c.done.some(s => s.min >= 120), { item: 'arch' }),
  A('deep', 'rare', 'The Deep Work', 'A 90-minute session without leaving the app', c => c.done.some(s => s.min >= 90 && !s.away), { item: 'shrine' }),
  A('exam', 'rare', 'The Examination', '20 focused hours within 7 days', c => c.week >= 1200, { item: 'lantern' }),
  A('days30', 'rare', 'Thirty Days', 'Focus on 30 different days', c => c.days >= 30, { item: 'tent' }),
  A('devotion', 'rare', 'Devotion', 'Study one subject on 20 separate days', c => Object.values(c.catDays).some(d => d.size >= 20)),
  A('mom80', 'rare', 'Steady Rhythm', 'Reach 80% momentum', c => c.mom >= 80),
  A('fortress', 'rare', 'The Fortress', '40 completed sessions in one month', c => c.monthCtx.done.length >= 40, { item: 'bench' }),
  A('h250', 'epic', 'Woodland', 'Reach 250 focused hours', H(250), { item: 'statue' }),
  A('s30', 'epic', 'Month of Roots', 'Focus 30 days in a row', c => c.streak >= 30),
  A('summit', 'epic', 'The Summit', 'One 3-hour session', c => c.done.some(s => s.min >= 180), { item: 'cairn' }),
  A('unbroken', 'epic', 'The Unbroken', '25 sessions in a row without ending one early', c => c.all.length >= 25 && c.all.slice(-25).every(s => s.ok), { item: 'stag' }),
  A('w25h', 'epic', 'Iron Week', 'Focus 25 hours within one week', c => c.weekCtx.min >= 1500),
  A('days100', 'epic', 'Hundred Days', 'Focus on 100 different days', c => c.days >= 100),
  A('mom95', 'epic', 'In Full Flow', 'Reach 95% momentum', c => c.mom >= 95),
  A('target30', 'epic', 'Thirty Targets', 'Reach your daily target on 30 days', c => c.targetDays >= 30, { item: 'lantern' }),
  A('h500', 'legendary', 'Forest Keeper', 'Reach 500 focused hours', H(500), { item: 'obelisk' }),
  A('h1000', 'legendary', 'Ten Thousand Leaves', 'Reach 1000 focused hours', H(1000)),
  A('s60', 'legendary', 'Season of Roots', 'Focus 60 days in a row', c => c.streak >= 60),
  A('n1000', 'legendary', 'A Thousand Sessions', 'Complete 1000 sessions', c => c.done.length >= 1000),
  A('days200', 'legendary', 'Two Hundred Days', 'Focus on 200 different days', c => c.days >= 200),
]
// the tree reward of an achievement comes from the species unlock table, so it is listed there and not here
export const SECRETS = [
  { key: 'eclipse', name: 'Shadow Hour', desc: 'Focused on the day of an eclipse', test: c => c.done.some(s => s.events?.includes('eclipse')) },
  { key: 'sunrise', name: 'First Light', desc: 'Completed a session at sunrise', test: c => c.done.some(s => endHour(s) >= 5 && endHour(s) < 7) },
  { key: 'owl', name: 'Night Owl', desc: 'Completed a session after midnight', test: c => c.done.some(s => endHour(s) < 4) },
  { key: 'storm', name: 'Storm Scholar', desc: 'Focused through a thunderstorm', test: c => c.done.some(s => s.weather === 'storm') },
  { key: 'stars', name: 'Stargazer', desc: 'Focused during a meteor shower or aurora', test: c => c.done.some(s => s.events?.some(e => e === 'meteor' || e === 'aurora')) },
  { key: 'moon', name: 'Moonlit', desc: 'Finished a session under a full moon', test: c => c.done.some(s => s.events?.includes('fullmoon') && (endHour(s) >= 19 || endHour(s) < 5)) },
  { key: 'snow', name: 'Snowbound', desc: 'Focused while snow was falling', test: c => c.done.some(s => s.weather === 'snow') },
  { key: 'return', name: 'The Return', desc: 'Came back after two weeks away', test: c => c.done.some((s, i, a) => i && s.end - a[i - 1].end > 14 * 864e5) },
  { key: 'summit', name: 'Summit Reached', desc: 'Completed an entire campaign', test: c => c.camps.some(x => x.doneAt) },
  { key: 'witness', name: 'Witness', desc: 'Saw a rare sky event in your world', test: c => Object.keys(c.sightings).length > 0 },
]
export const SECRET_COINS = 120

// three a day, picked by date; small coin rewards, never required for anything
const Q = (key, text, coins, test) => ({ key, text, coins, test })
const todayMin = c => c.today.reduce((a, s) => a + s.min, 0)
export const QUESTS = [
  Q('m60', 'Focus for 60 minutes today', 30, c => todayMin(c) >= 60),
  Q('m90', 'Focus for 90 minutes today', 45, c => todayMin(c) >= 90),
  Q('s3', 'Finish 3 sessions today', 30, c => c.today.length >= 3),
  Q('early', 'Finish a session before 10 AM', 25, c => c.today.some(s => endHour(s) < 10 && endHour(s) >= 4)),
  Q('l45', 'Do one session of 45 minutes or more', 25, c => c.today.some(s => s.min >= 45)),
  Q('two', 'Focus on two different subjects', 25, c => new Set(c.today.map(s => s.cat).filter(Boolean)).size >= 2),
  Q('clean', 'Finish 2 sessions without ending one early', 30, c => c.today.length >= 2 && !c.todayAll.some(s => !s.ok)),
  Q('desc', 'Write a description for a session', 15, c => c.today.some(s => s.desc)),
  Q('target', 'Reach your daily target', 40, c => todayMin(c) >= c.target),
  Q('eve', 'Finish a session after 6 PM', 20, c => c.today.some(s => endHour(s) >= 18)),
]
export const questsFor = day => [...QUESTS].sort((a, b) => hash(day + a.key) - hash(day + b.key)).slice(0, 3)

export const RECOVERY = [
  { name: 'Box breathing', orb: true, steps: ['Breathe in', 'Hold', 'Breathe out', 'Hold'], every: 4000 },
  { name: '20-20-20 eye rest', steps: ['Look at something about 6 metres away', 'Keep looking for 20 seconds', 'Blink slowly a few times', 'Let your eyes relax'], every: 7000 },
  { name: 'Neck and shoulders', steps: ['Roll your shoulders back five times', 'Tilt your head to the left, slowly', 'Now to the right', 'Stretch both arms overhead'], every: 8000 },
  { name: 'Water and a short walk', steps: ['Stand up', 'Get a glass of water', 'Walk around for a minute', 'Come back when the timer ends'], every: 10000 },
]

export const DEFAULT_PROFILES = [
  { id: 'social', name: 'Social and video', mode: 'blocklist', block: ['instagram.com', 'youtube.com', 'reddit.com', 'x.com', 'twitter.com', 'facebook.com', 'tiktok.com', 'netflix.com', 'twitch.tv'], allow: [] },
  { id: 'strict', name: 'Strict: study sites only', mode: 'allowlist', block: [], allow: ['wikipedia.org', 'docs.google.com', 'github.com', 'stackoverflow.com', 'developer.mozilla.org', 'khanacademy.org'] },
]

export const hash = s => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return (h >>> 0) / 4294967296 }

const WEATHER = {
  spring: ['clear', 'clear', 'rain', 'mist', 'wind'],
  summer: ['clear', 'clear', 'clear', 'rain', 'storm'],
  autumn: ['clear', 'wind', 'fog', 'rain', 'clear'],
  winter: ['clear', 'snow', 'snow', 'fog', 'clear'],
}
export const WEATHER_NAMES = { clear: 'Clear', rain: 'Rain', storm: 'Thunderstorm', mist: 'Mist', fog: 'Fog', wind: 'Windy', snow: 'Snow' }
// weather rolls again every three hours, so it shifts through the day on its own
export const weatherAt = (t = Date.now()) => {
  const d = new Date(t), slot = Math.floor(d.getHours() / 3)
  return WEATHER[seasonOf(d)][Math.floor(hash(d.toLocaleDateString('en-CA') + 'w' + slot) * 5)]
}

export function moonPhase(d) {
  const p = ((d - Date.UTC(2000, 0, 6, 18, 14)) / 864e5 / 29.530588853) % 1
  return p < 0 ? p + 1 : p
}

export const EVENT_NAMES = { fullmoon: 'Full moon', meteor: 'Meteor shower', aurora: 'Aurora', blossom: 'Blossom season', fireflies: 'Firefly nights', rainbow: 'Rainbow', eclipse: 'Eclipse' }
export function eventsFor(d = new Date()) {
  const day = d.toLocaleDateString('en-CA'), m = d.getMonth() + 1, dt = d.getDate(), r = hash(day + 'e'), ev = []
  if (Math.abs(moonPhase(d) - .5) < .034) ev.push('fullmoon')
  if ((m === 8 && dt >= 11 && dt <= 13) || (m === 12 && dt >= 13 && dt <= 15) || r < .02) ev.push('meteor')
  if (seasonOf(d) === 'winter' && r > .94) ev.push('aurora')
  if (m === 3 || m === 4) ev.push('blossom')
  if (seasonOf(d) === 'summer') ev.push('fireflies')
  if (r > .4 && r < .44) ev.push('rainbow')
  if (r > .6 && r < .606) ev.push('eclipse')
  return ev
}
