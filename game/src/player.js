// Player controller: movement, dodge roll, vitals (HP, Hunger, Warmth, Stamina),
// inventory, hotbar selection, food consumption, and damage handling.

import { PLAYER_CFG } from './config.js';
import { getAmbientTemperature } from './daynight.js';
import { HOTBAR_DEFAULT, ITEMS } from './items.js';
import { getWarmthAt, resolveCircleCollisions } from './world.js';

export function createPlayer(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    facing: 0.4,
    walkPhase: 0,
    health: PLAYER_CFG.maxHealth,
    maxHealth: PLAYER_CFG.maxHealth,
    hunger: PLAYER_CFG.maxHunger,
    maxHunger: PLAYER_CFG.maxHunger,
    warmth: PLAYER_CFG.maxWarmth,
    maxWarmth: PLAYER_CFG.maxWarmth,
    stamina: PLAYER_CFG.maxStamina,
    maxStamina: PLAYER_CFG.maxStamina,
    invuln: 0,
    flash: 0,
    swingTimer: 0,
    swingDuration: 0.3,
    swingAngle: 0,
    swingCooldown: 0,
    dodgeTimer: 0,
    dodgeCooldown: 0,
    dodgeDx: 0,
    dodgeDy: 0,
    nearFire: false,
    nearBench: false,
    freezing: false,
    starving: false,
    equippedArmor: null,
    selectedSlot: 0,
    hotbar: [...HOTBAR_DEFAULT],
    inventory: {
      hatchet: 1,
      torch: 1,
      timber: 5,
      stone: 3,
      flint: 2,
      berry: 3,
      fiber: 2,
      resin: 1,
    },
    stats: {
      gathered: 0,
      crafted: 0,
      built: 0,
      slain: 0,
    },
    get activeItem() {
      return this.hotbar[this.selectedSlot];
    },
  };
}

export function selectHotbarSlot(player, index) {
  player.selectedSlot = ((index % player.hotbar.length) + player.hotbar.length) % player.hotbar.length;
}

export function consumeItem(player, itemId, combat, audio) {
  const item = ITEMS[itemId];
  if (!item || item.kind !== 'food') return false;
  if ((player.inventory[itemId] || 0) <= 0) return false;
  player.inventory[itemId] -= 1;

  if (item.hunger) player.hunger = Math.min(player.maxHunger, player.hunger + item.hunger);
  if (item.health) player.health = Math.max(1, Math.min(player.maxHealth, player.health + item.health));
  if (item.warmth) player.warmth = Math.min(player.maxWarmth, player.warmth + item.warmth);

  if (combat) {
    const color = item.health >= 20 ? '#6ee7a8' : '#f5b95b';
    combat.addFloatText(player.x, player.y - 34, `Ate ${item.name}`, color);
    combat.spawnBurst(player.x, player.y - 10, color, 8, 85);
  }
  if (audio) audio.playEat();
  return true;
}

export function eatBestFood(player, combat, audio) {
  const active = player.activeItem;
  if (ITEMS[active]?.kind === 'food' && (player.inventory[active] || 0) > 0) {
    return consumeItem(player, active, combat, audio);
  }
  const priority = ['hearth_stew', 'roasted_meat', 'salve', 'berry', 'venison'];
  for (const id of priority) {
    if ((player.inventory[id] || 0) > 0) {
      return consumeItem(player, id, combat, audio);
    }
  }
  if (combat) combat.addFloatText(player.x, player.y - 34, 'No Food Left!', '#e06666');
  return false;
}

export function startDodge(player, moveX, moveY, combat, audio) {
  if (player.dodgeTimer > 0 || player.dodgeCooldown > 0) return false;
  if (player.stamina < PLAYER_CFG.dodgeStamina) return false;
  player.stamina -= PLAYER_CFG.dodgeStamina;
  player.dodgeTimer = PLAYER_CFG.dodgeDuration;
  player.dodgeCooldown = PLAYER_CFG.dodgeCooldown;
  player.invuln = Math.max(player.invuln, PLAYER_CFG.dodgeDuration + 0.06);
  const len = Math.hypot(moveX, moveY);
  if (len > 0.1) {
    player.dodgeDx = moveX / len;
    player.dodgeDy = moveY / len;
  } else {
    player.dodgeDx = Math.cos(player.facing);
    player.dodgeDy = Math.sin(player.facing);
  }
  if (combat) combat.spawnBurst(player.x, player.y + 8, '#c9bfa8', 8, 90);
  if (audio) audio.playDodge();
  return true;
}

export function hurtPlayer(player, amount, knockX, knockY, combat, audio) {
  if (player.invuln > 0 || player.health <= 0) return false;
  const armor = player.equippedArmor ? (ITEMS[player.equippedArmor]?.armor || 0) : 0;
  const finalDmg = Math.max(1, Math.round(amount * (1 - armor)));
  player.health = Math.max(0, player.health - finalDmg);
  player.invuln = PLAYER_CFG.invulnDuration;
  player.flash = 1;
  player.vx += knockX;
  player.vy += knockY;
  if (combat) {
    combat.addShake(9);
    combat.addHitstop(0.055);
    combat.spawnHitMark(player.x, player.y - 8, '#ff595e', 30);
    combat.spawnBurst(player.x, player.y - 6, '#e63946', 12, 160);
    combat.addFloatText(player.x, player.y - 32, `-${finalDmg} HP`, '#ff6b6b', 17);
  }
  if (audio) audio.playPlayerHurt();
  return true;
}

export function stepPlayer(player, world, dayNight, inputVec, aimAngle, dt, combat) {
  player.facing = aimAngle;
  if (player.invuln > 0) player.invuln = Math.max(0, player.invuln - dt);
  if (player.flash > 0) player.flash = Math.max(0, player.flash - dt * 4.5);
  if (player.swingTimer > 0) player.swingTimer = Math.max(0, player.swingTimer - dt);
  if (player.swingCooldown > 0) player.swingCooldown = Math.max(0, player.swingCooldown - dt);
  if (player.dodgeCooldown > 0) player.dodgeCooldown = Math.max(0, player.dodgeCooldown - dt);

  // Movement or dodge roll
  if (player.dodgeTimer > 0) {
    player.dodgeTimer = Math.max(0, player.dodgeTimer - dt);
    player.x += player.dodgeDx * PLAYER_CFG.dodgeSpeed * dt;
    player.y += player.dodgeDy * PLAYER_CFG.dodgeSpeed * dt;
    if (combat && Math.random() < 0.45) {
      combat.spawnBurst(player.x, player.y + 8, '#b5ac98', 1, 35);
    }
  } else {
    const mx = inputVec.x;
    const my = inputVec.y;
    const moving = Math.hypot(mx, my) > 0.05;
    const sprinting = moving && inputVec.sprint && player.stamina > 6;
    const speed = PLAYER_CFG.speed * (sprinting ? PLAYER_CFG.sprintMult : 1) * (player.freezing ? 0.86 : 1);

    if (moving) {
      const len = Math.hypot(mx, my);
      player.x += (mx / len) * speed * dt;
      player.y += (my / len) * speed * dt;
      player.walkPhase += dt * (sprinting ? 14 : 10);
      if (sprinting) player.stamina = Math.max(0, player.stamina - 18 * dt);
    } else {
      player.walkPhase *= Math.pow(0.01, dt);
    }

    if (!sprinting) {
      const regen = PLAYER_CFG.staminaRegenPerSec * (player.hunger < 18 ? 0.55 : 1);
      player.stamina = Math.min(player.maxStamina, player.stamina + regen * dt);
    }
  }

  // Apply knockback velocity
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.vx *= Math.pow(0.004, dt);
  player.vy *= Math.pow(0.004, dt);

  resolveCircleCollisions(world, player, PLAYER_CFG.radius);

  // Vitals: Hunger, Warmth, Health
  const hungerMult = player.dodgeTimer > 0 ? 1.8 : 1;
  player.hunger = Math.max(0, player.hunger - PLAYER_CFG.hungerDrainPerSec * hungerMult * dt);
  player.starving = player.hunger <= 0.5;

  const ambientTemp = getAmbientTemperature(dayNight);
  const fireWarmth = getWarmthAt(world, player.x, player.y);
  const holdingTorch = player.activeItem === 'torch' && (player.inventory.torch || 0) > 0;
  const torchWarmth = holdingTorch ? ITEMS.torch.warmthBonus : 0;
  const effectiveTemp = ambientTemp + fireWarmth + torchWarmth;
  player.nearFire = fireWarmth > 4;

  const coldResist = player.equippedArmor ? (ITEMS[player.equippedArmor]?.coldResist || 0) : 0;
  if (effectiveTemp < 8) {
    const chill = (8 - effectiveTemp) * 0.22 * (1 - coldResist);
    player.warmth = Math.max(0, player.warmth - chill * dt);
  } else {
    const recovery = 4 + (effectiveTemp - 8) * 0.55;
    player.warmth = Math.min(player.maxWarmth, player.warmth + recovery * dt);
  }
  player.freezing = player.warmth <= 14;

  // Starvation / Hypothermia damage or steady well-fed camp regen
  if (player.starving) {
    player.health = Math.max(0, player.health - 2.8 * dt);
  }
  if (player.warmth <= 0.5) {
    player.health = Math.max(0, player.health - 3.4 * dt);
  }
  if (player.hunger > 65 && player.warmth > 55 && player.nearFire && player.health < player.maxHealth) {
    player.health = Math.min(player.maxHealth, player.health + 2.4 * dt);
  }
}
