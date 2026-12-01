// Item catalog, crafting recipes, and buildable structure blueprints.
// Designed so every gathered resource feeds into meaningful trade-offs.

export const ITEMS = {
  // Raw gathered resources
  timber: { id: 'timber', name: 'Timber', kind: 'resource', color: '#9c6638', fuel: 26, desc: 'Cut pine logs for fire, walls & tools.' },
  stone: { id: 'stone', name: 'Basalt Stone', kind: 'resource', color: '#7b8794', desc: 'Dense rock for hearths and fortifications.' },
  flint: { id: 'flint', name: 'Flint Shard', kind: 'resource', color: '#536270', desc: 'Sharp volcanic edge for blades & sparks.' },
  iron: { id: 'iron', name: 'Iron Ore', kind: 'resource', color: '#c4835a', desc: 'Smeltable ore mined on Basalt Ridge.' },
  fiber: { id: 'fiber', name: 'Bog Fiber', kind: 'resource', color: '#789e62', desc: 'Tough reed sinew for bindings and bowstrings.' },
  resin: { id: 'resin', name: 'Pine Resin', kind: 'resource', color: '#e8a235', fuel: 34, desc: 'Amber sap that burns bright in torches.' },
  berry: { id: 'berry', name: 'Frostberry', kind: 'food', color: '#c94c76', hunger: 16, health: 4, warmth: 2, desc: 'Tart woodland berries. Quick snack.' },
  venison: { id: 'venison', name: 'Raw Venison', kind: 'food', color: '#b84242', hunger: 18, health: -4, warmth: -2, desc: 'Roast near a fire for rich nourishment.' },
  pelt: { id: 'pelt', name: 'Thick Pelt', kind: 'resource', color: '#8f6b52', desc: 'Warm hide from stags and frost hounds.' },
  ember_core: { id: 'ember_core', name: 'Ember Core', kind: 'resource', color: '#ff7d3b', fuel: 65, desc: 'Living coal from Cinder Beetles.' },

  // Tools, weapons, gear
  hatchet: {
    id: 'hatchet', name: 'Flint Hatchet', kind: 'tool', color: '#c2905c',
    damage: 18, chopPower: 2.2, minePower: 1.1, reach: 66, swingTime: 0.30, knockback: 180,
    desc: 'Fells pines rapidly and splits brush.',
  },
  pickaxe: {
    id: 'pickaxe', name: 'Iron Pickaxe', kind: 'tool', color: '#99b3c9',
    damage: 22, chopPower: 1.2, minePower: 2.5, reach: 68, swingTime: 0.34, knockback: 210,
    desc: 'Breaks iron veins and basalt stone fast.',
  },
  spear: {
    id: 'spear', name: 'Bone-Iron Spear', kind: 'weapon', color: '#d9c9a8',
    damage: 34, chopPower: 0.7, minePower: 0.6, reach: 96, swingTime: 0.32, knockback: 280,
    desc: 'Long reach keeps stalkers at bay.',
  },
  shortbow: {
    id: 'shortbow', name: 'Pine Shortbow', kind: 'bow', color: '#c48f4f',
    damage: 30, reach: 380, swingTime: 0.42, knockback: 160, ammo: 'arrow',
    desc: 'Fires arrows at distant prey and wardens.',
  },
  arrow: { id: 'arrow', name: 'Flint Arrows', kind: 'ammo', color: '#d8c5a0', desc: 'Ammunition for the Pine Shortbow.' },
  torch: {
    id: 'torch', name: 'Resin Torch', kind: 'torch', color: '#ffb347',
    damage: 14, chopPower: 0.6, minePower: 0.5, reach: 60, swingTime: 0.28, knockback: 160,
    lightRadius: 215, warmthBonus: 14,
    desc: 'Portable firelight that warms and wards night stalkers.',
  },
  cloak: {
    id: 'cloak', name: 'Pelt Cloak', kind: 'armor', color: '#a87d5b',
    coldResist: 0.52, armor: 0.28,
    desc: 'Halves cold drain and absorbs 28% damage.',
  },

  // Cooked food & medicine
  roasted_meat: {
    id: 'roasted_meat', name: 'Roast Venison', kind: 'food', color: '#d97638',
    hunger: 42, health: 22, warmth: 16,
    desc: 'Savory hearth-roasted meat. Restores HP & warmth.',
  },
  hearth_stew: {
    id: 'hearth_stew', name: 'Hearth Stew', kind: 'food', color: '#f2a944',
    hunger: 65, health: 40, warmth: 36,
    desc: 'Rich berry-venison stew. Sustains through blizzards.',
  },
  salve: {
    id: 'salve', name: 'Herbal Salve', kind: 'food', color: '#5ec985',
    hunger: 4, health: 44, warmth: 6,
    desc: 'Soothes wounds swiftly in combat.',
  },
};

export const CRAFT_RECIPES = [
  { id: 'torch', out: 'torch', qty: 1, station: null, cost: { timber: 2, resin: 1 }, cat: 'Light' },
  { id: 'hatchet', out: 'hatchet', qty: 1, station: null, cost: { timber: 3, flint: 2 }, cat: 'Tools' },
  { id: 'roasted_meat', out: 'roasted_meat', qty: 1, station: 'campfire', cost: { venison: 1 }, cat: 'Cook' },
  { id: 'hearth_stew', out: 'hearth_stew', qty: 1, station: 'campfire', cost: { venison: 1, berry: 3 }, cat: 'Cook' },
  { id: 'salve', out: 'salve', qty: 1, station: null, cost: { berry: 2, fiber: 2 }, cat: 'Heal' },
  { id: 'spear', out: 'spear', qty: 1, station: null, cost: { timber: 3, flint: 2, fiber: 2 }, cat: 'Arms' },
  { id: 'pickaxe', out: 'pickaxe', qty: 1, station: 'workbench', cost: { timber: 3, iron: 3 }, cat: 'Tools' },
  { id: 'shortbow', out: 'shortbow', qty: 1, station: 'workbench', cost: { timber: 4, fiber: 4, resin: 1 }, cat: 'Arms' },
  { id: 'arrow', out: 'arrow', qty: 6, station: null, cost: { timber: 2, flint: 1 }, cat: 'Arms' },
  { id: 'cloak', out: 'cloak', qty: 1, station: 'workbench', cost: { pelt: 3, fiber: 3 }, cat: 'Gear' },
];

export const STRUCTURES = {
  campfire: {
    id: 'campfire', name: 'Stone Hearth', radius: 22, maxHp: 140, solid: true,
    lightRadius: 270, warmthRadius: 220, maxFuel: 100, burnRate: 0.72,
    cost: { timber: 4, stone: 3 }, repairCost: { timber: 1, stone: 1 },
    desc: 'Warmth, cooking & light. Stoke with timber.',
  },
  palisade: {
    id: 'palisade', name: 'Timber Palisade', radius: 21, maxHp: 130, solid: true,
    cost: { timber: 3 }, repairCost: { timber: 1 },
    desc: 'Sharpened pine barrier. Blocks night raiders.',
  },
  basalt_wall: {
    id: 'basalt_wall', name: 'Basalt Bastion', radius: 22, maxHp: 280, solid: true,
    station: 'workbench', cost: { stone: 4, iron: 1 }, repairCost: { stone: 2 },
    desc: 'Heavy stone wall built to halt Mire Wardens.',
  },
  snare: {
    id: 'snare', name: 'Spike Snare', radius: 18, maxHp: 70, solid: false,
    damage: 38, slowDuration: 2.6, triggers: 3,
    cost: { timber: 2, flint: 2, fiber: 1 }, repairCost: { timber: 1 },
    desc: 'Impales & slows raiders crossing camp edge.',
  },
  brazier: {
    id: 'brazier', name: 'Lantern Brazier', radius: 17, maxHp: 120, solid: true,
    lightRadius: 235, warmthRadius: 155, maxFuel: 140, burnRate: 0.34,
    cost: { iron: 2, resin: 2, stone: 2 }, repairCost: { resin: 1 },
    desc: 'Long-burning lantern widening safe ground.',
  },
  workbench: {
    id: 'workbench', name: 'Craft Bench', radius: 22, maxHp: 150, solid: true,
    cost: { timber: 5, stone: 2, fiber: 2 }, repairCost: { timber: 2 },
    desc: 'Unlocks iron tools, bow, cloak & stone walls.',
  },
  cache: {
    id: 'cache', name: 'Supply Chest', radius: 19, maxHp: 140, solid: true,
    cost: { timber: 4, iron: 1 }, repairCost: { timber: 1 },
    desc: 'Reinforced camp chest for reserve supplies.',
  },
  beacon: {
    id: 'beacon', name: 'Dawn Beacon', radius: 26, maxHp: 340, solid: true,
    lightRadius: 310, warmthRadius: 250, maxFuel: 180, burnRate: 0.18,
    station: 'workbench', cost: { timber: 8, stone: 6, iron: 4, ember_core: 2 }, repairCost: { timber: 2, stone: 2 },
    desc: 'Great signal pyre. Light to win the valley.',
  },
};

export const BUILD_ORDER = [
  'campfire',
  'palisade',
  'snare',
  'workbench',
  'brazier',
  'basalt_wall',
  'cache',
  'beacon',
];

export const HOTBAR_DEFAULT = [
  'hatchet',
  'spear',
  'torch',
  'shortbow',
  'roasted_meat',
  'berry',
  'salve',
  'pickaxe',
];
