// Combat hits, gathering strikes, arrows, spike snares, hitstop, screen shake, and VFX.

import { CAMERA_CFG } from './config.js';
import { ITEMS, STRUCTURES } from './items.js';
import { NODE_TYPES, spawnDrop } from './world.js';

export function createCombatState(rng) {
  return {
    rng,
    hitstop: 0,
    shake: 0,
    shakeX: 0,
    shakeY: 0,
    slashes: [],
    arrows: [],
    hitMarks: [],
    particles: [],
    floatTexts: [],
    pickupAgg: new Map(),
  };
}

export function addShake(combat, amount) {
  combat.shake = Math.min(18, Math.max(combat.shake, amount));
}

export function addHitstop(combat, seconds) {
  combat.hitstop = Math.max(combat.hitstop, seconds);
}

export function spawnBurst(combat, x, y, color, count = 10, speed = 130, darkEdge = true) {
  for (let i = 0; i < count; i += 1) {
    const a = combat.rng.range(0, Math.PI * 2);
    const sp = combat.rng.range(speed * 0.35, speed);
    combat.particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 25,
      size: combat.rng.range(2.5, 5.5),
      color,
      darkEdge,
      life: combat.rng.range(0.24, 0.52),
      maxLife: 0.52,
      gravity: 220,
    });
  }
}

export function spawnHitMark(combat, x, y, color = '#fff2c2', radius = 26) {
  combat.hitMarks.push({
    x,
    y,
    color,
    radius,
    age: 0,
    duration: 0.22,
    angle: combat.rng.range(0, Math.PI),
  });
}

export function spawnSlash(combat, x, y, angle, reach, color = '#f6e8c8', arc = 1.45) {
  combat.slashes.push({
    x,
    y,
    angle,
    reach,
    color,
    arc,
    age: 0,
    duration: 0.18,
  });
}

export function addFloatText(combat, x, y, text, color = '#f1e7d2', size = 14) {
  combat.floatTexts.push({
    x,
    y,
    vy: -42,
    text,
    color,
    size,
    age: 0,
    duration: 1.15,
  });
}

export function addPickupToast(combat, x, y, itemId, qty) {
  const item = ITEMS[itemId];
  const name = item ? item.name : itemId;
  addFloatText(combat, x, y, `+${qty} ${name}`, item?.color || '#f1e7d2', 13);
}

export function fireArrow(combat, x, y, angle, damage, knockback) {
  const speed = 560;
  combat.arrows.push({
    x: x + Math.cos(angle) * 16,
    y: y + Math.sin(angle) * 16,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    angle,
    damage,
    knockback,
    life: 0.95,
    trail: [],
  });
}

export function performPlayerStrike(combat, world, player, creatures, aimAngle, audio) {
  const item = ITEMS[player.activeItem] || {
    damage: 11, chopPower: 1, minePower: 0.8, reach: 58, knockback: 150, kind: 'hand',
  };

  if (item.kind === 'bow') {
    if ((player.inventory.arrow || 0) <= 0) {
      addFloatText(combat, player.x, player.y - 32, 'Out of Arrows!', '#e06666');
      return false;
    }
    player.inventory.arrow -= 1;
    fireArrow(combat, player.x, player.y - 6, aimAngle, item.damage, item.knockback);
    addShake(combat, 2.5);
    if (audio) audio.playBow();
    return true;
  }

  const reach = item.reach || 64;
  const slashColor =
    item.id === 'torch' ? '#ff9f43' :
    item.id === 'spear' ? '#e7f0fa' :
    item.id === 'pickaxe' ? '#b8d4ea' : '#f3e5c3';
  spawnSlash(combat, player.x, player.y - 4, aimAngle, reach, slashColor, item.id === 'spear' ? 0.85 : 1.5);

  let hitAny = false;

  // 1. Check creatures in forward arc
  for (let i = 0; i < creatures.length; i += 1) {
    const c = creatures[i];
    if (c.hp <= 0) continue;
    const dx = c.x - player.x;
    const dy = c.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist > reach + c.radius) continue;
    const angleDiff = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - aimAngle), Math.cos(Math.atan2(dy, dx) - aimAngle)));
    if (angleDiff > (item.id === 'spear' ? 0.65 : 1.05) && dist > 26) continue;

    const dmg = Math.round((item.damage || 12) * (player.stamina > 12 ? 1 : 0.78));
    damageCreature(combat, world, player, c, dmg, Math.atan2(dy, dx), item.knockback || 180, audio);
    hitAny = true;
  }

  // 2. Check resource nodes
  let hitNode = null;
  let bestNodeDist = reach + 24;
  for (let i = 0; i < world.nodes.length; i += 1) {
    const n = world.nodes[i];
    if (n.depleted) continue;
    const dx = n.x - player.x;
    const dy = n.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist > reach + n.radius) continue;
    const angleDiff = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - aimAngle), Math.cos(Math.atan2(dy, dx) - aimAngle)));
    if (angleDiff > 0.95 && dist > 30) continue;
    if (dist < bestNodeDist) {
      bestNodeDist = dist;
      hitNode = n;
    }
  }

  if (hitNode) {
    const def = NODE_TYPES[hitNode.type];
    let mult = 1;
    if (def.tool === 'chop') mult = item.chopPower || 0.8;
    else if (def.tool === 'mine') mult = item.minePower || 0.7;
    const dmg = Math.round(14 * mult);
    hitNode.hp -= dmg;
    hitNode.shake = 1;
    hitNode.flash = 1;
    hitAny = true;

    const chipColor =
      hitNode.type === 'pine' ? '#b07b48' :
      hitNode.type === 'iron_vein' ? '#e39c6b' :
      hitNode.type === 'berry_bush' ? '#d95782' :
      hitNode.type === 'ruin_pillar' ? '#ff9d47' : '#9aa6b5';
    spawnBurst(combat, hitNode.x, hitNode.y - 10, chipColor, 9, 135);
    spawnHitMark(combat, hitNode.x, hitNode.y - 8, chipColor, 20);
    addHitstop(combat, 0.04);
    addShake(combat, 3.8);
    if (audio) audio.playGather(def.tool);

    if (hitNode.hp <= 0) {
      hitNode.depleted = true;
      hitNode.respawnTimer = 95;
      for (const drop of def.drops) {
        if (drop.chance && !combat.rng.chance(drop.chance)) continue;
        const qty = combat.rng.int(drop.min, drop.max);
        if (qty > 0) spawnDrop(world, drop.item, qty, hitNode.x, hitNode.y, combat.rng);
      }
      spawnBurst(combat, hitNode.x, hitNode.y - 12, chipColor, 16, 175);
      addShake(combat, 6);
    }
  }

  if (!hitAny && audio) audio.playSwing();
  return true;
}

export function damageCreature(combat, world, player, c, dmg, hitAngle, knockback, audio) {
  c.hp -= dmg;
  c.flash = 1;
  c.hitStun = 0.20;
  c.vx += Math.cos(hitAngle) * knockback;
  c.vy += Math.sin(hitAngle) * knockback;
  c.alerted = true;
  c.provoked = true;

  const isCrit = dmg >= 30;
  const hitX = c.x - Math.cos(hitAngle) * (c.radius * 0.55);
  const hitY = c.y - 8 - Math.sin(hitAngle) * (c.radius * 0.35);
  spawnHitMark(combat, hitX, hitY, isCrit ? '#ffe57f' : '#fff4d6', isCrit ? 22 : 17);
  spawnBurst(combat, hitX, hitY, c.bloodColor || '#d94848', isCrit ? 10 : 7, 155);
  addFloatText(combat, c.x, c.y - c.radius - 26, `-${dmg}`, isCrit ? '#ffd95e' : '#ff8a7a', isCrit ? 17 : 15);
  addHitstop(combat, isCrit ? 0.062 : 0.045);
  addShake(combat, isCrit ? 7.5 : 5);
  if (audio) audio.playHit(isCrit);

  if (c.hp <= 0) {
    player.stats.slain += 1;
    spawnBurst(combat, c.x, c.y - 8, c.bloodColor || '#ff6e30', 18, 190);
    addShake(combat, 9);
    for (const drop of c.drops) {
      if (drop.chance && !combat.rng.chance(drop.chance)) continue;
      const qty = combat.rng.int(drop.min, drop.max);
      if (qty > 0) spawnDrop(world, drop.item, qty, c.x, c.y, combat.rng);
    }
  }
}

export function stepCombat(combat, world, player, creatures, dt, audio) {
  // Decay screen shake
  if (combat.shake > 0) {
    combat.shake = Math.max(0, combat.shake - CAMERA_CFG.shakeDecay * dt * 2.2);
    const mag = combat.shake;
    combat.shakeX = (combat.rng.next() * 2 - 1) * mag;
    combat.shakeY = (combat.rng.next() * 2 - 1) * mag;
  } else {
    combat.shakeX = 0;
    combat.shakeY = 0;
  }

  // Update arrows
  for (let i = combat.arrows.length - 1; i >= 0; i -= 1) {
    const a = combat.arrows[i];
    a.life -= dt;
    a.trail.push({ x: a.x, y: a.y });
    if (a.trail.length > 6) a.trail.shift();
    a.x += a.vx * dt;
    a.y += a.vy * dt;

    let hit = false;
    for (let j = 0; j < creatures.length; j += 1) {
      const c = creatures[j];
      if (c.hp <= 0) continue;
      if (Math.hypot(c.x - a.x, c.y - a.y) < c.radius + 8) {
        damageCreature(combat, world, player, c, a.damage, a.angle, a.knockback, audio);
        hit = true;
        break;
      }
    }
    if (hit || a.life <= 0) {
      combat.arrows.splice(i, 1);
    }
  }

  // Check spike snares against hostile creatures
  for (let i = 0; i < world.structures.length; i += 1) {
    const s = world.structures[i];
    if (s.type !== 'snare' || s.cooldown > 0 || s.hp <= 0) continue;
    const def = STRUCTURES.snare;
    for (let j = 0; j < creatures.length; j += 1) {
      const c = creatures[j];
      if (c.hp <= 0 || !c.hostile) continue;
      if (Math.hypot(c.x - s.x, c.y - s.y) < c.radius + s.radius) {
        s.cooldown = 1.6;
        s.triggersLeft -= 1;
        s.hp = Math.max(0, s.hp - 24);
        c.slowTimer = Math.max(c.slowTimer || 0, def.slowDuration);
        damageCreature(combat, world, player, c, def.damage, Math.atan2(c.y - s.y, c.x - s.x), 110, audio);
        addFloatText(combat, s.x, s.y - 26, 'SNARED!', '#ffd166', 14);
        break;
      }
    }
  }

  // Update slashes, hitmarks, particles, float texts
  for (let i = combat.slashes.length - 1; i >= 0; i -= 1) {
    combat.slashes[i].age += dt;
    if (combat.slashes[i].age >= combat.slashes[i].duration) combat.slashes.splice(i, 1);
  }
  for (let i = combat.hitMarks.length - 1; i >= 0; i -= 1) {
    combat.hitMarks[i].age += dt;
    if (combat.hitMarks[i].age >= combat.hitMarks[i].duration) combat.hitMarks.splice(i, 1);
  }
  for (let i = combat.particles.length - 1; i >= 0; i -= 1) {
    const p = combat.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += p.gravity * dt;
    p.vx *= Math.pow(0.18, dt);
    if (p.life <= 0) combat.particles.splice(i, 1);
  }
  for (let i = combat.floatTexts.length - 1; i >= 0; i -= 1) {
    const f = combat.floatTexts[i];
    f.age += dt;
    f.y += f.vy * dt;
    f.vy *= Math.pow(0.25, dt);
    if (f.age >= f.duration) combat.floatTexts.splice(i, 1);
  }
}

// Convenience methods bound onto combat object for cleaner calls across modules
export function attachCombatHelpers(combat) {
  combat.addShake = (amt) => addShake(combat, amt);
  combat.addHitstop = (s) => addHitstop(combat, s);
  combat.spawnBurst = (x, y, col, n, sp) => spawnBurst(combat, x, y, col, n, sp);
  combat.spawnHitMark = (x, y, col, r) => spawnHitMark(combat, x, y, col, r);
  combat.addFloatText = (x, y, txt, col, sz) => addFloatText(combat, x, y, txt, col, sz);
  combat.addPickupToast = (x, y, id, q) => addPickupToast(combat, x, y, id, q);
  return combat;
}
