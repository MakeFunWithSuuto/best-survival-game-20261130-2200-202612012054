// Crafting execution, hearth cooking, structure placement validation, repair, and fueling.

import { BIOMES, PLAYER_CFG } from './config.js';
import { CRAFT_RECIPES, ITEMS, STRUCTURES } from './items.js';
import { addStructure, getBiomeAt, hasNearbyStation } from './world.js';

export function hasIngredients(inventory, cost) {
  for (const [id, needed] of Object.entries(cost)) {
    if ((inventory[id] || 0) < needed) return false;
  }
  return true;
}

export function spendIngredients(inventory, cost) {
  for (const [id, needed] of Object.entries(cost)) {
    inventory[id] = Math.max(0, (inventory[id] || 0) - needed);
  }
}

export function canCraftRecipe(player, world, recipe) {
  if (!hasIngredients(player.inventory, recipe.cost)) return { ok: false, reason: 'Need materials' };
  if (recipe.station && !hasNearbyStation(world, player.x, player.y, recipe.station)) {
    return {
      ok: false,
      reason: recipe.station === 'campfire' ? 'Need lit Hearth' : 'Need Craft Bench',
    };
  }
  return { ok: true, reason: '' };
}

export function executeCraft(player, world, recipeId, combat, audio) {
  const recipe = CRAFT_RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return false;
  const check = canCraftRecipe(player, world, recipe);
  if (!check.ok) {
    if (combat) combat.addFloatText(player.x, player.y - 34, check.reason, '#f5a63b');
    return false;
  }
  spendIngredients(player.inventory, recipe.cost);
  player.inventory[recipe.out] = (player.inventory[recipe.out] || 0) + recipe.qty;
  player.stats.crafted += 1;

  if (recipe.out === 'cloak') {
    player.equippedArmor = 'cloak';
  } else if (ITEMS[recipe.out]?.kind === 'tool' || ITEMS[recipe.out]?.kind === 'weapon' || ITEMS[recipe.out]?.kind === 'bow' || ITEMS[recipe.out]?.kind === 'torch') {
    // Auto-place newly crafted tool into hotbar if missing
    if (!player.hotbar.includes(recipe.out)) {
      const emptyIdx = player.hotbar.findIndex((id) => !id || (player.inventory[id] || 0) === 0);
      if (emptyIdx !== -1) player.hotbar[emptyIdx] = recipe.out;
    }
  }

  const label = recipe.qty > 1 ? `+${recipe.qty} ${ITEMS[recipe.out].name}` : `Crafted ${ITEMS[recipe.out].name}`;
  if (combat) {
    combat.addFloatText(player.x, player.y - 36, label, '#f5d27b');
    combat.spawnBurst(player.x, player.y - 8, '#f5a63b', 10, 95);
  }
  if (audio) audio.playCraft();
  return true;
}

export function validatePlacement(world, player, typeId, x, y) {
  const def = STRUCTURES[typeId];
  if (!def) return { ok: false, reason: 'Unknown blueprint' };
  if (!hasIngredients(player.inventory, def.cost)) return { ok: false, reason: 'Not enough materials' };
  if (def.station && !hasNearbyStation(world, player.x, player.y, def.station)) {
    return { ok: false, reason: 'Need Craft Bench nearby' };
  }
  if (Math.hypot(x - player.x, y - player.y) > PLAYER_CFG.buildReach) {
    return { ok: false, reason: 'Too far' };
  }
  if (getBiomeAt(world, x, y) === BIOMES.WATER) {
    return { ok: false, reason: 'Cannot build on water' };
  }
  if (def.solid && Math.hypot(x - player.x, y - player.y) < def.radius + PLAYER_CFG.radius + 6) {
    return { ok: false, reason: 'Too close to player' };
  }
  for (let i = 0; i < world.nodes.length; i += 1) {
    const n = world.nodes[i];
    if (n.depleted) continue;
    if (Math.hypot(x - n.x, y - n.y) < def.radius + n.radius * 0.78) {
      return { ok: false, reason: 'Blocked by terrain' };
    }
  }
  for (let i = 0; i < world.structures.length; i += 1) {
    const s = world.structures[i];
    if (Math.hypot(x - s.x, y - s.y) < def.radius + s.radius * 0.92) {
      return { ok: false, reason: 'Overlaps structure' };
    }
  }
  return { ok: true, reason: '' };
}

export function placeStructure(world, player, typeId, x, y, combat, audio) {
  const check = validatePlacement(world, player, typeId, x, y);
  if (!check.ok) {
    if (combat) combat.addFloatText(x, y - 22, check.reason, '#e06666');
    return null;
  }
  const def = STRUCTURES[typeId];
  spendIngredients(player.inventory, def.cost);
  const st = addStructure(world, typeId, x, y);
  player.stats.built += 1;
  if (combat) {
    combat.spawnBurst(x, y, '#d8b47c', 12, 110);
    combat.addFloatText(x, y - 28, `Built ${def.name}`, '#8ef0b2');
    combat.addShake(4);
  }
  if (audio) audio.playBuild();
  return st;
}

export function stokeNearestFire(world, player, combat, audio) {
  let nearest = null;
  let bestDist = PLAYER_CFG.interactReach + 24;
  for (let i = 0; i < world.structures.length; i += 1) {
    const s = world.structures[i];
    const def = STRUCTURES[s.type];
    if (!def.maxFuel) continue;
    const d = Math.hypot(s.x - player.x, s.y - player.y);
    if (d < bestDist) {
      bestDist = d;
      nearest = s;
    }
  }
  if (!nearest) return false;
  if (nearest.fuel >= nearest.maxFuel - 2) {
    if (combat) combat.addFloatText(nearest.x, nearest.y - 28, 'Fire Full', '#f5c77a');
    return false;
  }
  let fuelItem = null;
  if ((player.inventory.timber || 0) > 0) fuelItem = 'timber';
  else if ((player.inventory.resin || 0) > 0) fuelItem = 'resin';
  else if ((player.inventory.ember_core || 0) > 0) fuelItem = 'ember_core';
  if (!fuelItem) {
    if (combat) combat.addFloatText(nearest.x, nearest.y - 28, 'Need Timber/Resin', '#e06666');
    return false;
  }
  player.inventory[fuelItem] -= 1;
  const gain = ITEMS[fuelItem].fuel || 25;
  nearest.fuel = Math.min(nearest.maxFuel, nearest.fuel + gain);
  if (combat) {
    combat.spawnBurst(nearest.x, nearest.y - 10, '#ff9d3b', 12, 95);
    combat.addFloatText(nearest.x, nearest.y - 30, `+${gain} Fuel (${ITEMS[fuelItem].name})`, '#ffb74d');
  }
  if (audio) audio.playStoke();
  return true;
}

export function repairNearestStructure(world, player, combat, audio) {
  let target = null;
  let bestDist = PLAYER_CFG.interactReach + 24;
  for (let i = 0; i < world.structures.length; i += 1) {
    const s = world.structures[i];
    if (s.hp >= s.maxHp) continue;
    const d = Math.hypot(s.x - player.x, s.y - player.y);
    if (d < bestDist) {
      bestDist = d;
      target = s;
    }
  }
  if (!target) return false;
  const def = STRUCTURES[target.type];
  if (!hasIngredients(player.inventory, def.repairCost)) {
    if (combat) combat.addFloatText(target.x, target.y - 26, 'Need Repair Mats', '#e06666');
    return false;
  }
  spendIngredients(player.inventory, def.repairCost);
  target.hp = Math.min(target.maxHp, target.hp + Math.round(target.maxHp * 0.45));
  if (combat) {
    combat.spawnBurst(target.x, target.y, '#8ef0b2', 10, 85);
    combat.addFloatText(target.x, target.y - 28, `Repaired ${def.name}`, '#8ef0b2');
  }
  if (audio) audio.playBuild();
  return true;
}
