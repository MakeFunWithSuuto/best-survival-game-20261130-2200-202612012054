// Five distinct wilderness creatures with readable silhouettes, telegraph attacks,
// pack coordination, light wariness, and structure-raiding behavior.

import { BIOMES, WORLD } from './config.js';
import { isNight } from './daynight.js';
import { STRUCTURES } from './items.js';
import { hurtPlayer } from './player.js';
import { getBiomeAt, getLightLevelAt, resolveCircleCollisions } from './world.js';

export const CREATURE_DEFS = {
  stag: {
    id: 'stag', name: 'Bramble Stag', hostile: false, radius: 18, maxHp: 58,
    speed: 135, fleeSpeed: 215, damage: 0, sight: 230, bloodColor: '#b84242',
    drops: [{ item: 'venison', min: 2, max: 3 }, { item: 'pelt', min: 1, max: 2 }],
  },
  beetle: {
    id: 'beetle', name: 'Cinder Beetle', hostile: false, radius: 17, maxHp: 85,
    speed: 98, chaseSpeed: 138, damage: 15, sight: 190, attackRange: 38, bloodColor: '#ff923b',
    drops: [{ item: 'ember_core', min: 1, max: 1 }, { item: 'iron', min: 1, max: 2 }],
  },
  stalker: {
    id: 'stalker', name: 'Hollow Stalker', hostile: true, radius: 16, maxHp: 68,
    speed: 122, chaseSpeed: 178, damage: 16, sight: 460, attackRange: 44, bloodColor: '#5c7cfa',
    lightWary: true,
    drops: [{ item: 'fiber', min: 1, max: 2 }, { item: 'resin', min: 1, max: 1, chance: 0.6 }],
  },
  hound: {
    id: 'hound', name: 'Frostfang Hound', hostile: true, radius: 17, maxHp: 82,
    speed: 130, chaseSpeed: 192, damage: 18, sight: 480, attackRange: 42, bloodColor: '#74c7ec',
    lightWary: false,
    drops: [{ item: 'pelt', min: 1, max: 2 }, { item: 'venison', min: 1, max: 1 }],
  },
  warden: {
    id: 'warden', name: 'Mire Warden', hostile: true, radius: 28, maxHp: 220,
    speed: 82, chaseSpeed: 118, damage: 30, structureDamage: 46, sight: 560, attackRange: 64,
    bloodColor: '#52b788',
    drops: [{ item: 'ember_core', min: 1, max: 2 }, { item: 'iron', min: 2, max: 3 }, { item: 'timber', min: 3, max: 5 }],
  },
};

export function spawnCreature(world, creatures, typeId, x, y, rng) {
  const def = CREATURE_DEFS[typeId];
  const c = {
    id: world.nextEntityId++,
    type: typeId,
    name: def.name,
    hostile: def.hostile,
    x,
    y,
    vx: 0,
    vy: 0,
    facing: rng ? rng.range(0, Math.PI * 2) : 0,
    radius: def.radius,
    hp: def.maxHp,
    maxHp: def.maxHp,
    damage: def.damage,
    bloodColor: def.bloodColor,
    drops: def.drops,
    state: 'wander',
    wanderAngle: rng ? rng.range(0, Math.PI * 2) : 0,
    wanderTimer: rng ? rng.range(1.2, 3.5) : 2,
    windup: 0,
    windupMax: typeId === 'warden' ? 0.65 : 0.42,
    attackCooldown: 0,
    hitStun: 0,
    slowTimer: 0,
    flash: 0,
    walkPhase: 0,
    alerted: false,
    provoked: false,
    targetStructure: null,
  };
  creatures.push(c);
  return c;
}

export function populateInitialWildlife(world, creatures, rng) {
  const trySpawn = (typeId, targetBiome, minDist, maxDist) => {
    for (let attempt = 0; attempt < 24; attempt += 1) {
      const angle = rng.range(0, Math.PI * 2);
      const dist = rng.range(minDist, maxDist);
      const x = world.spawnX + Math.cos(angle) * dist;
      const y = world.spawnY + Math.sin(angle) * dist;
      const biome = getBiomeAt(world, x, y);
      if (biome === BIOMES.WATER) continue;
      if (targetBiome && biome !== targetBiome) continue;
      spawnCreature(world, creatures, typeId, x, y, rng);
      return true;
    }
    return false;
  };

  for (let i = 0; i < 10; i += 1) trySpawn('stag', null, 240, 1050);
  for (let i = 0; i < 6; i += 1) trySpawn('beetle', BIOMES.BASALT_RIDGE, 320, 1250);
  for (let i = 0; i < 3; i += 1) trySpawn('hound', BIOMES.FROST_SHORE, 450, 1250);
}

export function maintainCreaturePopulation(world, creatures, player, dayNight, rng, dt) {
  const night = isNight(dayNight);
  let hostiles = 0;
  let stags = 0;
  for (let i = 0; i < creatures.length; i += 1) {
    if (creatures[i].hostile) hostiles += 1;
    if (creatures[i].type === 'stag') stags += 1;
  }

  const desiredHostiles = night ? Math.min(10, 3 + dayNight.day * 2) : 2;
  if (hostiles < desiredHostiles && rng.chance(dt * (night ? 0.55 : 0.12))) {
    const angle = rng.range(0, Math.PI * 2);
    const dist = rng.range(430, 620);
    const x = player.x + Math.cos(angle) * dist;
    const y = player.y + Math.sin(angle) * dist;
    if (getBiomeAt(world, x, y) !== BIOMES.WATER && getLightLevelAt(world, x, y, player) < 0.25) {
      let type = 'stalker';
      const roll = rng.next();
      if (night && dayNight.day >= 2 && roll < 0.22) type = 'warden';
      else if (roll < 0.58) type = 'stalker';
      else type = 'hound';
      spawnCreature(world, creatures, type, x, y, rng);
    }
  }

  if (stags < 7 && !night && rng.chance(dt * 0.15)) {
    const angle = rng.range(0, Math.PI * 2);
    const x = player.x + Math.cos(angle) * rng.range(460, 740);
    const y = player.y + Math.sin(angle) * rng.range(460, 740);
    if (getBiomeAt(world, x, y) !== BIOMES.WATER) {
      spawnCreature(world, creatures, 'stag', x, y, rng);
    }
  }
}

function findBlockingStructure(world, x, y, radius) {
  let closest = null;
  let best = radius + 42;
  for (let i = 0; i < world.structures.length; i += 1) {
    const s = world.structures[i];
    const def = STRUCTURES[s.type];
    if (!def.solid || s.hp <= 0) continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < best) {
      best = d;
      closest = s;
    }
  }
  return closest;
}

export function stepCreatures(world, creatures, player, dayNight, combat, audio, rng, dt) {
  maintainCreaturePopulation(world, creatures, player, dayNight, rng, dt);
  const night = isNight(dayNight);

  for (let i = creatures.length - 1; i >= 0; i -= 1) {
    const c = creatures[i];
    if (c.hp <= 0) {
      creatures.splice(i, 1);
      continue;
    }
    const def = CREATURE_DEFS[c.type];
    if (c.flash > 0) c.flash = Math.max(0, c.flash - dt * 5);
    if (c.hitStun > 0) c.hitStun = Math.max(0, c.hitStun - dt);
    if (c.slowTimer > 0) c.slowTimer = Math.max(0, c.slowTimer - dt);
    if (c.attackCooldown > 0) c.attackCooldown = Math.max(0, c.attackCooldown - dt);

    const dxP = player.x - c.x;
    const dyP = player.y - c.y;
    const distP = Math.hypot(dxP, dyP);

    // Despawn far night stalkers at dawn
    if (!night && c.type === 'stalker' && distP > 520) {
      creatures.splice(i, 1);
      continue;
    }

    const slowMult = c.slowTimer > 0 ? 0.48 : 1;

    if (c.hitStun <= 0) {
      // Telegraph windup execution
      if (c.windup > 0) {
        c.windup -= dt;
        if (c.windup <= 0) {
          c.attackCooldown = c.type === 'warden' ? 1.55 : 1.05;
          if (c.targetStructure && c.targetStructure.hp > 0) {
            const s = c.targetStructure;
            if (Math.hypot(s.x - c.x, s.y - c.y) <= def.attackRange + s.radius + 14) {
              const sDmg = def.structureDamage || def.damage;
              s.hp -= sDmg;
              s.shake = 1;
              s.flash = 1;
              s.damaged = true;
              if (combat) {
                combat.spawnBurst(s.x, s.y, '#c99763', 10, 120);
                combat.addFloatText(s.x, s.y - 24, `-${sDmg}`, '#ff9470', 14);
                combat.addShake(c.type === 'warden' ? 7 : 3.5);
              }
              if (audio) audio.playWallHit();
            }
            c.targetStructure = null;
          } else if (distP <= def.attackRange + 16) {
            const kAngle = Math.atan2(dyP, dxP);
            hurtPlayer(player, def.damage, Math.cos(kAngle) * 230, Math.sin(kAngle) * 230, combat, audio);
          }
        }
      } else if (c.type === 'stag') {
        // Flees from player or threats
        if (distP < def.sight) {
          const fleeAngle = Math.atan2(-dyP, -dxP);
          c.facing = fleeAngle;
          c.x += Math.cos(fleeAngle) * def.fleeSpeed * slowMult * dt;
          c.y += Math.sin(fleeAngle) * def.fleeSpeed * slowMult * dt;
          c.walkPhase += dt * 13;
          c.state = 'flee';
        } else {
          stepWander(c, def.speed * 0.55 * slowMult, rng, dt);
        }
      } else {
        const aggressive = c.hostile || c.provoked;
        const sightRange = night ? def.sight * 1.15 : def.sight * 0.72;

        if (aggressive && distP < sightRange) {
          c.alerted = true;
          c.state = 'chase';
          const lightHere = getLightLevelAt(world, c.x, c.y, player);
          const angleToPlayer = Math.atan2(dyP, dxP);
          c.facing = angleToPlayer;

          // Stalkers circle warily around bright campfires before lunging
          let moveAngle = angleToPlayer;
          if (def.lightWary && lightHere > 0.55 && distP > 75 && !c.provoked) {
            moveAngle = angleToPlayer + Math.PI * 0.42;
          }

          const blocker = findBlockingStructure(world, c.x + Math.cos(moveAngle) * 22, c.y + Math.sin(moveAngle) * 22, c.radius);
          if (blocker && c.attackCooldown <= 0 && (c.type === 'warden' || distP > def.attackRange + 20)) {
            c.targetStructure = blocker;
            c.windup = c.windupMax;
          } else if (distP <= def.attackRange && c.attackCooldown <= 0) {
            c.targetStructure = null;
            c.windup = c.windupMax;
          } else {
            const spd = (def.chaseSpeed || def.speed) * slowMult;
            c.x += Math.cos(moveAngle) * spd * dt;
            c.y += Math.sin(moveAngle) * spd * dt;
            c.walkPhase += dt * 11;
          }
        } else {
          c.state = 'wander';
          stepWander(c, def.speed * 0.65 * slowMult, rng, dt);
        }
      }
    }

    // Apply knockback
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.vx *= Math.pow(0.005, dt);
    c.vy *= Math.pow(0.005, dt);

    // Creature separation
    for (let j = i - 1; j >= 0; j -= 1) {
      const o = creatures[j];
      const dx = c.x - o.x;
      const dy = c.y - o.y;
      const minD = c.radius + o.radius;
      const d = Math.hypot(dx, dy);
      if (d > 0 && d < minD) {
        const push = (minD - d) * 0.5;
        c.x += (dx / d) * push;
        c.y += (dy / d) * push;
        o.x -= (dx / d) * push;
        o.y -= (dy / d) * push;
      }
    }

    resolveCircleCollisions(world, c, c.radius);
  }
}

function stepWander(c, speed, rng, dt) {
  c.wanderTimer -= dt;
  if (c.wanderTimer <= 0) {
    c.wanderTimer = rng.range(1.6, 4.2);
    c.wanderAngle = rng.range(0, Math.PI * 2);
  }
  c.facing = c.wanderAngle;
  c.x += Math.cos(c.wanderAngle) * speed * dt;
  c.y += Math.sin(c.wanderAngle) * speed * dt;
  c.walkPhase += dt * 6;
}
