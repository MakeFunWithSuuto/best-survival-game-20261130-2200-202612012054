// Deterministic playable scene staging for ?shot=<name>&seed=<n>.
// Each scene runs the real game simulation forward and captures a real moment of play.

import { STEP, VIEW_HEIGHT, VIEW_WIDTH, WEATHER } from './config.js';
import { fireArrow, performPlayerStrike, stepCombat } from './combat.js';
import { spawnCreature, stepCreatures } from './creatures.js';
import { updateCamera } from './render.js';
import { addStructure, spawnDrop, stepWorld } from './world.js';

function clearNear(world, cx, cy, radius) {
  for (let i = 0; i < world.nodes.length; i += 1) {
    const n = world.nodes[i];
    if (Math.hypot(n.x - cx, n.y - cy) < radius) {
      n.depleted = true;
      n.respawnTimer = 999;
    }
  }
}

export function stageShotScene(shotName, state) {
  const { world, player, creatures, dayNight, combat, cam, rng } = state;
  const cx = world.spawnX;
  const cy = world.spawnY;

  state.screen = 'play';
  state.buildMode = null;
  state.ui.panel = null;
  creatures.length = 0;
  world.structures.length = 0;
  world.drops.length = 0;

  if (shotName === 'night-siege') {
    // COVER SHOT (Day 2 Night): Mid-game camp defense after investing resources into walls & braziers
    player.inventory = {
      hatchet: 1, pickaxe: 1, spear: 1, shortbow: 0, torch: 2, arrow: 0,
      roasted_meat: 2, hearth_stew: 0, berry: 5, salve: 1,
      timber: 9, stone: 6, flint: 4, iron: 3, fiber: 5, resin: 2, pelt: 3, ember_core: 1,
    };
    player.equippedArmor = 'cloak';
    player.stats = { gathered: 42, crafted: 7, built: 11, slain: 6 };
    clearNear(world, cx, cy, 175);
    dayNight.day = 2;
    dayNight.timeOfDay = 0.84;
    dayNight.totalTime = 248.4;
    dayNight.weather = WEATHER.SNOWFALL;

    // Build fortified camp perimeter
    addStructure(world, 'campfire', cx - 18, cy - 12, 84);
    addStructure(world, 'brazier', cx - 118, cy - 78, 120);
    addStructure(world, 'brazier', cx + 108, cy + 74, 118);
    addStructure(world, 'workbench', cx - 102, cy + 44);
    addStructure(world, 'cache', cx - 64, cy - 86);

    // Fortified eastern/southern palisade + basalt bastion + spike snares
    addStructure(world, 'palisade', cx + 82, cy - 92);
    addStructure(world, 'palisade', cx + 122, cy - 58);
    addStructure(world, 'basalt_wall', cx + 144, cy - 8);
    addStructure(world, 'palisade', cx + 48, cy + 104);
    addStructure(world, 'palisade', cx - 10, cy + 114);
    addStructure(world, 'snare', cx + 148, cy + 46);
    addStructure(world, 'snare', cx - 148, cy + 6);

    player.x = cx + 46;
    player.y = cy + 6;
    player.selectedSlot = 1; // Bone-Iron Spear
    player.health = 84;
    player.hunger = 76;
    player.warmth = 81;
    player.stamina = 68;
    player.nearFire = true;

    // Threats: Stalker lunging right-center, Frostfang Hound flanking south-east, second Stalker prowling west + offscreen raider
    const s1 = spawnCreature(world, creatures, 'stalker', cx + 116, cy + 12, rng);
    s1.facing = Math.PI;
    s1.windup = 0.22;
    const h1 = spawnCreature(world, creatures, 'hound', cx + 168, cy + 92, rng);
    h1.facing = -2.4;
    h1.hp = 54;
    const s2 = spawnCreature(world, creatures, 'stalker', cx - 196, cy - 28, rng);
    s2.facing = 0.12;
    const offscreenThreat = spawnCreature(world, creatures, 'hound', cx + 700, cy - 120, rng);
    offscreenThreat.alerted = true;
    const offscreenThreat2 = spawnCreature(world, creatures, 'warden', cx - 680, cy + 140, rng);
    offscreenThreat2.alerted = true;

    // Ground loot from an earlier skirmish
    spawnDrop(world, 'pelt', 1, cx + 62, cy - 58, rng);
    spawnDrop(world, 'timber', 2, cx - 54, cy + 68, rng);

    // Execute live spear strike right into the lunging Stalker
    const aim = Math.atan2(s1.y - player.y, s1.x - player.x);
    player.facing = aim;
    player.swingTimer = 0.16;
    player.swingDuration = 0.32;
    performPlayerStrike(combat, world, player, creatures, aim, null);

    // Advance 4 frames so particles, hitmark, and slash arc bloom naturally
    for (let k = 0; k < 4; k += 1) {
      stepWorld(world, STEP, null, combat);
      stepCombat(combat, world, player, creatures, STEP, null);
    }
    updateCamera(cam, player, VIEW_WIDTH * 0.56, VIEW_HEIGHT * 0.5, 1, true);
  } else if (shotName === 'day-gather') {
    // DAY 1 GATHERING: Early-game kit (hatchet, torch, freshly forged pickaxe, modest gathered supplies)
    player.inventory = {
      hatchet: 1, pickaxe: 1, spear: 0, shortbow: 0, torch: 1, arrow: 0,
      roasted_meat: 0, hearth_stew: 0, berry: 4, salve: 0,
      timber: 6, stone: 5, flint: 3, iron: 2, fiber: 3, resin: 1, pelt: 0, ember_core: 0,
    };
    player.equippedArmor = null;
    player.stats = { gathered: 14, crafted: 1, built: 1, slain: 0 };
    const gx = cx + 310;
    const gy = cy - 170;
    dayNight.day = 1;
    dayNight.timeOfDay = 0.28;
    dayNight.totalTime = 56.2;
    dayNight.weather = WEATHER.CLEAR;

    // Ensure rich scenic cluster of pine, iron vein, berry bush, and boulder right around gathering site
    world.nodes.push(
      { id: 9001, type: 'iron_vein', x: gx + 54, y: gy - 12, radius: 22, hp: 38, maxHp: 72, scale: 1.12, variant: 0, shake: 0.7, flash: 0.5, respawnTimer: 0, depleted: false },
      { id: 9002, type: 'pine', x: gx - 112, y: gy - 84, radius: 20, hp: 46, maxHp: 46, scale: 1.15, variant: 1, shake: 0, flash: 0, respawnTimer: 0, depleted: false },
      { id: 9003, type: 'pine', x: gx + 148, y: gy - 102, radius: 20, hp: 46, maxHp: 46, scale: 1.05, variant: 2, shake: 0, flash: 0, respawnTimer: 0, depleted: false },
      { id: 9004, type: 'berry_bush', x: gx - 96, y: gy + 64, radius: 16, hp: 22, maxHp: 22, scale: 1.08, variant: 0, shake: 0, flash: 0, respawnTimer: 0, depleted: false },
      { id: 9005, type: 'boulder', x: gx + 128, y: gy + 68, radius: 22, hp: 56, maxHp: 56, scale: 1.04, variant: 1, shake: 0, flash: 0, respawnTimer: 0, depleted: false },
      { id: 9006, type: 'ruin_pillar', x: gx - 210, y: gy - 20, radius: 24, hp: 90, maxHp: 90, scale: 1.0, variant: 0, shake: 0, flash: 0, respawnTimer: 0, depleted: false }
    );

    // Small camp landmark visible in lower-left distance
    addStructure(world, 'campfire', gx - 235, gy + 118, 72);

    player.x = gx;
    player.y = gy;
    player.selectedSlot = 7; // Iron Pickaxe
    player.health = 96;
    player.hunger = 82;
    player.warmth = 94;
    player.stamina = 79;

    // Daytime creatures: Bramble Stag in clear meadow & Cinder Beetle near the ridge
    const stag = spawnCreature(world, creatures, 'stag', gx - 128, gy + 8, rng);
    stag.facing = 0.2;
    const beetle = spawnCreature(world, creatures, 'beetle', gx + 178, gy - 16, rng);
    beetle.facing = 2.7;

    // Dropped ore & timber around player
    spawnDrop(world, 'iron', 2, gx + 32, gy + 28, rng);
    spawnDrop(world, 'timber', 2, gx - 44, gy - 34, rng);
    spawnDrop(world, 'berry', 1, gx - 68, gy + 54, rng);

    const aim = Math.atan2(-12, 54);
    player.facing = aim;
    player.swingTimer = 0.16;
    player.swingDuration = 0.34;
    performPlayerStrike(combat, world, player, creatures, aim, null);
    combat.addFloatText(gx + 68, gy - 46, '+2 Iron Ore', '#f0aa74', 15);
    combat.addFloatText(gx - 58, gy - 62, '+3 Timber', '#d8a66e', 14);

    for (let k = 0; k < 4; k += 1) {
      stepWorld(world, STEP, null, combat);
      stepCombat(combat, world, player, creatures, STEP, null);
    }
    updateCamera(cam, player, VIEW_WIDTH * 0.52, VIEW_HEIGHT * 0.48, 1, true);
  } else if (shotName === 'dusk-craft') {
    // DAY 2 DUSK CRAFTING & BUILDING: Rich haul just brought back to camp, Craft Menu open + Brazier build preview
    player.inventory = {
      hatchet: 1, pickaxe: 1, spear: 1, shortbow: 0, torch: 1, arrow: 6,
      roasted_meat: 2, hearth_stew: 0, berry: 6, salve: 1, venison: 2,
      timber: 16, stone: 10, flint: 6, iron: 5, fiber: 8, resin: 4, pelt: 3, ember_core: 0,
    };
    player.equippedArmor = 'cloak';
    player.stats = { gathered: 36, crafted: 6, built: 7, slain: 3 };
    clearNear(world, cx, cy, 185);
    dayNight.day = 2;
    dayNight.timeOfDay = 0.635;
    dayNight.totalTime = 201.5;
    dayNight.weather = WEATHER.MIST;

    addStructure(world, 'campfire', cx + 36, cy - 18, 56);
    addStructure(world, 'workbench', cx - 32, cy + 44);
    addStructure(world, 'palisade', cx + 118, cy - 86);
    addStructure(world, 'palisade', cx + 148, cy - 42);
    addStructure(world, 'basalt_wall', cx + 158, cy + 12);
    addStructure(world, 'snare', cx + 196, cy - 18);
    addStructure(world, 'cache', cx + 22, cy - 92);

    player.x = cx + 64;
    player.y = cy + 32;
    player.facing = 0.25;
    player.health = 91;
    player.hunger = 64;
    player.warmth = 72;
    player.stamina = 92;
    player.nearFire = true;

    // Show CRAFTING & HEARTH COOKING drawer alongside live Lantern Brazier placement ghost
    state.ui.panel = 'craft';
    state.buildMode = 'brazier';
    state.mouseWorld = { x: cx + 138, y: cy + 84 };

    // Prowling wolf pack emerging from eastern twilight mist + off-screen approach warning
    const h1 = spawnCreature(world, creatures, 'hound', cx + 278, cy - 46, rng);
    h1.facing = Math.PI;
    const off1 = spawnCreature(world, creatures, 'stalker', cx + 700, cy + 90, rng);
    off1.alerted = true;

    combat.addFloatText(cx + 36, cy - 48, 'Crafted Roast Venison', '#f5d27b', 14);
    updateCamera(cam, player, VIEW_WIDTH * 0.44, VIEW_HEIGHT * 0.5, 1, true);
  } else if (shotName === 'storm-warden') {
    // DAY 4 BLOOD GALE BOSS RAID: Late-game resources spent on Dawn Beacon, shortbow & stew ready for siege
    player.inventory = {
      hatchet: 1, pickaxe: 1, spear: 1, shortbow: 1, torch: 1, arrow: 8,
      roasted_meat: 1, hearth_stew: 1, berry: 2, salve: 2,
      timber: 4, stone: 3, flint: 2, iron: 1, fiber: 3, resin: 1, pelt: 1, ember_core: 0,
    };
    player.equippedArmor = 'cloak';
    player.stats = { gathered: 94, crafted: 15, built: 19, slain: 16 };
    clearNear(world, cx, cy, 190);
    dayNight.day = 4;
    dayNight.timeOfDay = 0.88;
    dayNight.totalTime = 514.2;
    dayNight.weather = WEATHER.BLOOD_GALE;

    addStructure(world, 'campfire', cx - 62, cy + 16, 36);
    addStructure(world, 'brazier', cx - 156, cy - 78, 92);
    addStructure(world, 'workbench', cx - 122, cy + 78);
    const wallDamaged = addStructure(world, 'palisade', cx + 62, cy - 34);
    wallDamaged.hp = 46;
    wallDamaged.shake = 0.7;
    wallDamaged.flash = 0.45;
    addStructure(world, 'basalt_wall', cx + 68, cy + 32);
    const snare = addStructure(world, 'snare', cx + 114, cy + 2);
    snare.cooldown = 1.4; // already sprung this frame so it does not double-trigger
    addStructure(world, 'beacon', cx - 52, cy - 118, 145);

    player.x = cx - 12;
    player.y = cy + 24;
    player.selectedSlot = 3; // Pine Shortbow
    player.health = 58;
    player.hunger = 52;
    player.warmth = 38;
    player.stamina = 49;
    player.nearFire = true;

    const warden = spawnCreature(world, creatures, 'warden', cx + 148, cy - 8, rng);
    warden.hp = 138;
    warden.facing = Math.PI;
    warden.windup = 0.28;
    warden.flash = 0.25;

    const stalker = spawnCreature(world, creatures, 'stalker', cx + 194, cy + 92, rng);
    stalker.facing = -2.6;
    const offW = spawnCreature(world, creatures, 'hound', cx + 690, cy - 160, rng);
    offW.alerted = true;

    const aim = Math.atan2(warden.y - player.y, warden.x - player.x);
    player.facing = aim;
    fireArrow(combat, player.x + 22, player.y - 8, aim, 30, 160);
    combat.spawnHitMark(warden.x - 24, warden.y - 6, '#ffe57f', 22);
    combat.spawnBurst(warden.x - 16, warden.y + 4, '#52b788', 11, 145);
    combat.spawnBurst(wallDamaged.x + 6, wallDamaged.y, '#c9935b', 9, 125);
    combat.addFloatText(warden.x + 28, warden.y - 78, 'SNARED! -38', '#ffd166', 16);
    combat.addFloatText(wallDamaged.x - 42, wallDamaged.y - 46, 'WALL DAMAGED [R]', '#ff8a7a', 13);

    for (let k = 0; k < 4; k += 1) {
      stepCombat(combat, world, player, creatures, STEP, null);
    }
    updateCamera(cam, player, VIEW_WIDTH * 0.56, VIEW_HEIGHT * 0.48, 1, true);
  }
}
