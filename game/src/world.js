// Seeded multi-biome wilderness generator, resource nodes, structures, and ground drops.

import { BIOMES, WORLD } from './config.js';
import { fbm2D, hash2D } from './random.js';
import { STRUCTURES } from './items.js';

export const NODE_TYPES = {
  pine: {
    id: 'pine', name: 'Ancient Pine', radius: 20, maxHp: 46, solid: true, tool: 'chop',
    drops: [{ item: 'timber', min: 3, max: 5 }, { item: 'resin', min: 0, max: 2, chance: 0.65 }],
  },
  boulder: {
    id: 'boulder', name: 'Basalt Boulder', radius: 22, maxHp: 56, solid: true, tool: 'mine',
    drops: [{ item: 'stone', min: 3, max: 5 }, { item: 'flint', min: 1, max: 3 }],
  },
  iron_vein: {
    id: 'iron_vein', name: 'Iron Vein', radius: 22, maxHp: 72, solid: true, tool: 'mine',
    drops: [{ item: 'iron', min: 2, max: 4 }, { item: 'stone', min: 1, max: 2 }],
  },
  berry_bush: {
    id: 'berry_bush', name: 'Frostberry Bush', radius: 16, maxHp: 22, solid: false, tool: 'any',
    drops: [{ item: 'berry', min: 2, max: 4 }, { item: 'fiber', min: 1, max: 2, chance: 0.6 }],
  },
  bog_reed: {
    id: 'bog_reed', name: 'Bog Reeds', radius: 15, maxHp: 18, solid: false, tool: 'any',
    drops: [{ item: 'fiber', min: 2, max: 4 }],
  },
  ruin_pillar: {
    id: 'ruin_pillar', name: 'Rune Cairn', radius: 24, maxHp: 90, solid: true, tool: 'mine',
    drops: [{ item: 'stone', min: 2, max: 3 }, { item: 'ember_core', min: 1, max: 1 }],
  },
};

export function generateWorld(seed, rng) {
  const cols = WORLD.cols;
  const rows = WORLD.rows;
  const ts = WORLD.tileSize;
  const tiles = new Array(cols * rows);
  const details = new Array(cols * rows);

  const cx = cols * 0.5;
  const cy = rows * 0.5;

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const idx = r * cols + c;
      const dx = (c - cx) / (cols * 0.5);
      const dy = (r - cy) / (rows * 0.5);
      const distCenter = Math.hypot(dx, dy);

      const elev = fbm2D(c * 0.085, r * 0.085, seed + 11, 3);
      const moist = fbm2D(c * 0.075, r * 0.075, seed + 53, 3);

      let biome = BIOMES.PINE_GLADE;
      if (distCenter > 0.88 || (elev < 0.25 && distCenter > 0.28)) {
        biome = BIOMES.WATER;
      } else if (distCenter < 0.24) {
        biome = BIOMES.PINE_GLADE;
      } else if (c > cx + 4 && elev > 0.52) {
        biome = BIOMES.BASALT_RIDGE;
      } else if (r > cy + 4 && moist > 0.52) {
        biome = BIOMES.WHISPERING_BOG;
      } else if (r < cy - 5 && elev < 0.50) {
        biome = BIOMES.FROST_SHORE;
      } else if (elev > 0.62) {
        biome = BIOMES.BASALT_RIDGE;
      } else if (moist > 0.64) {
        biome = BIOMES.WHISPERING_BOG;
      }

      tiles[idx] = biome;
      details[idx] = hash2D(c, r, seed + 211);
    }
  }

  const spawnX = Math.floor(cx) * ts + ts * 0.5;
  const spawnY = Math.floor(cy) * ts + ts * 0.5;

  const nodes = [];
  let nextId = 1;

  const tryPlaceNode = (typeId, x, y, minDist = 48) => {
    const c = Math.floor(x / ts);
    const r = Math.floor(y / ts);
    if (c < 3 || r < 3 || c >= cols - 3 || r >= rows - 3) return false;
    if (tiles[r * cols + c] === BIOMES.WATER) return false;
    if (Math.hypot(x - spawnX, y - spawnY) < 135) return false;
    for (let i = 0; i < nodes.length; i += 1) {
      if (Math.hypot(nodes[i].x - x, nodes[i].y - y) < minDist) return false;
    }
    const def = NODE_TYPES[typeId];
    nodes.push({
      id: nextId++,
      type: typeId,
      x,
      y,
      radius: def.radius,
      hp: def.maxHp,
      maxHp: def.maxHp,
      scale: rng.range(0.88, 1.16),
      variant: rng.int(0, 2),
      shake: 0,
      flash: 0,
      respawnTimer: 0,
      depleted: false,
    });
    return true;
  };

  // Guarantee accessible starter resources near the glade perimeter
  const starterRing = [
    ['pine', -180, -110], ['pine', -210, 60], ['pine', 175, -135], ['pine', 205, 85],
    ['boulder', -160, 155], ['boulder', 190, -40],
    ['berry_bush', -135, -165], ['berry_bush', 120, 165],
    ['bog_reed', -75, 195], ['iron_vein', 275, -155],
  ];
  for (const [typeId, ox, oy] of starterRing) {
    tryPlaceNode(typeId, spawnX + ox, spawnY + oy, 38);
  }

  // Populate wilderness across biomes
  for (let i = 0; i < 620; i += 1) {
    const x = rng.range(ts * 4, WORLD.width - ts * 4);
    const y = rng.range(ts * 4, WORLD.height - ts * 4);
    const biome = getBiomeAt({ tiles }, x, y);
    if (biome === BIOMES.WATER) continue;

    let typeId = 'pine';
    const roll = rng.next();
    if (biome === BIOMES.PINE_GLADE) {
      if (roll < 0.58) typeId = 'pine';
      else if (roll < 0.76) typeId = 'berry_bush';
      else if (roll < 0.90) typeId = 'boulder';
      else typeId = 'bog_reed';
    } else if (biome === BIOMES.BASALT_RIDGE) {
      if (roll < 0.42) typeId = 'boulder';
      else if (roll < 0.78) typeId = 'iron_vein';
      else if (roll < 0.92) typeId = 'pine';
      else typeId = 'ruin_pillar';
    } else if (biome === BIOMES.WHISPERING_BOG) {
      if (roll < 0.45) typeId = 'bog_reed';
      else if (roll < 0.70) typeId = 'pine';
      else if (roll < 0.86) typeId = 'berry_bush';
      else typeId = 'ruin_pillar';
    } else if (biome === BIOMES.FROST_SHORE) {
      if (roll < 0.45) typeId = 'pine';
      else if (roll < 0.72) typeId = 'boulder';
      else if (roll < 0.90) typeId = 'berry_bush';
      else typeId = 'iron_vein';
    }
    tryPlaceNode(typeId, x, y, typeId === 'pine' ? 54 : 50);
  }

  const structures = [];
  const drops = [];
  const grassTufts = [];
  for (let i = 0; i < 420; i += 1) {
    const x = rng.range(ts * 3, WORLD.width - ts * 3);
    const y = rng.range(ts * 3, WORLD.height - ts * 3);
    const biome = getBiomeAt({ tiles }, x, y);
    if (biome !== BIOMES.WATER) {
      grassTufts.push({
        x,
        y,
        biome,
        size: rng.range(6, 13),
        phase: rng.range(0, Math.PI * 2),
      });
    }
  }

  const world = {
    seed,
    cols,
    rows,
    tileSize: ts,
    tiles,
    details,
    spawnX,
    spawnY,
    nodes,
    structures,
    drops,
    grassTufts,
    nextEntityId: nextId + 100,
    ruinedCount: 0,
  };

  // Start with a small unlit ancient stone ring at spawn as a landmark hearth
  addStructure(world, 'campfire', spawnX + 34, spawnY - 26, 68);
  return world;
}

export function getBiomeAt(world, x, y) {
  const c = Math.floor(x / WORLD.tileSize);
  const r = Math.floor(y / WORLD.tileSize);
  if (c < 0 || r < 0 || c >= WORLD.cols || r >= WORLD.rows) return BIOMES.WATER;
  return world.tiles[r * WORLD.cols + c];
}

export function addStructure(world, typeId, x, y, initialFuel = null) {
  const def = STRUCTURES[typeId];
  const st = {
    id: world.nextEntityId++,
    type: typeId,
    x,
    y,
    radius: def.radius,
    hp: def.maxHp,
    maxHp: def.maxHp,
    fuel: def.maxFuel ? (initialFuel ?? def.maxFuel) : 0,
    maxFuel: def.maxFuel ?? 0,
    triggersLeft: def.triggers ?? 0,
    cooldown: 0,
    shake: 0,
    flash: 0,
    damaged: false,
    builtAt: 0,
  };
  world.structures.push(st);
  return st;
}

export function spawnDrop(world, itemId, qty, x, y, rng) {
  for (let i = 0; i < qty; i += 1) {
    const angle = rng ? rng.range(0, Math.PI * 2) : (i * 2.1);
    const speed = rng ? rng.range(55, 115) : 75;
    world.drops.push({
      id: world.nextEntityId++,
      item: itemId,
      qty: 1,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      z: 10,
      vz: 110,
      age: 0,
    });
  }
}

export function hasNearbyStation(world, x, y, stationType, reach = 128) {
  if (!stationType) return true;
  for (let i = 0; i < world.structures.length; i += 1) {
    const s = world.structures[i];
    if (s.type !== stationType || s.hp <= 0) continue;
    if (stationType === 'campfire' && s.fuel <= 0) continue;
    if (Math.hypot(s.x - x, s.y - y) <= reach) return true;
  }
  return false;
}

export function getWarmthAt(world, x, y) {
  let warmth = 0;
  for (let i = 0; i < world.structures.length; i += 1) {
    const s = world.structures[i];
    const def = STRUCTURES[s.type];
    if (!def.warmthRadius || s.fuel <= 0 || s.hp <= 0) continue;
    const dist = Math.hypot(s.x - x, s.y - y);
    if (dist < def.warmthRadius) {
      const ratio = 1 - dist / def.warmthRadius;
      const fuelMult = 0.55 + 0.45 * Math.min(1, s.fuel / (def.maxFuel * 0.6));
      warmth = Math.max(warmth, ratio * 32 * fuelMult);
    }
  }
  return warmth;
}

export function getLightLevelAt(world, x, y, player) {
  let light = 0;
  for (let i = 0; i < world.structures.length; i += 1) {
    const s = world.structures[i];
    const def = STRUCTURES[s.type];
    if (!def.lightRadius || s.fuel <= 0 || s.hp <= 0) continue;
    const dist = Math.hypot(s.x - x, s.y - y);
    if (dist < def.lightRadius) {
      light = Math.max(light, 1 - dist / def.lightRadius);
    }
  }
  if (player && player.activeItem === 'torch' && (player.inventory.torch || 0) > 0) {
    const dist = Math.hypot(player.x - x, player.y - y);
    if (dist < 215) light = Math.max(light, (1 - dist / 215) * 0.9);
  }
  return light;
}

export function resolveCircleCollisions(world, entity, radius) {
  // World boundary
  const pad = WORLD.tileSize * 2.5;
  entity.x = Math.max(pad, Math.min(WORLD.width - pad, entity.x));
  entity.y = Math.max(pad, Math.min(WORLD.height - pad, entity.y));

  // Water pushback
  const biome = getBiomeAt(world, entity.x, entity.y);
  if (biome === BIOMES.WATER) {
    const toCenterX = world.spawnX - entity.x;
    const toCenterY = world.spawnY - entity.y;
    const len = Math.hypot(toCenterX, toCenterY) || 1;
    entity.x += (toCenterX / len) * 6;
    entity.y += (toCenterY / len) * 6;
  }

  for (let i = 0; i < world.nodes.length; i += 1) {
    const n = world.nodes[i];
    if (n.depleted) continue;
    const def = NODE_TYPES[n.type];
    if (!def.solid) continue;
    const dx = entity.x - n.x;
    const dy = entity.y - n.y;
    const minDist = radius + n.radius * 0.72;
    const d = Math.hypot(dx, dy);
    if (d > 0 && d < minDist) {
      const push = minDist - d;
      entity.x += (dx / d) * push;
      entity.y += (dy / d) * push;
    }
  }

  for (let i = 0; i < world.structures.length; i += 1) {
    const s = world.structures[i];
    const def = STRUCTURES[s.type];
    if (!def.solid || s.hp <= 0) continue;
    const dx = entity.x - s.x;
    const dy = entity.y - s.y;
    const minDist = radius + s.radius * 0.82;
    const d = Math.hypot(dx, dy);
    if (d > 0 && d < minDist) {
      const push = minDist - d;
      entity.x += (dx / d) * push;
      entity.y += (dy / d) * push;
    }
  }
}

export function stepWorld(world, dt, player, combat) {
  // Update resource node shake/flash/respawn
  for (let i = 0; i < world.nodes.length; i += 1) {
    const n = world.nodes[i];
    if (n.shake > 0) n.shake = Math.max(0, n.shake - dt * 5);
    if (n.flash > 0) n.flash = Math.max(0, n.flash - dt * 6);
    if (n.depleted) {
      n.respawnTimer -= dt;
      if (n.respawnTimer <= 0) {
        n.depleted = false;
        n.hp = n.maxHp;
      }
    }
  }

  // Update structures (burn fuel, cooldowns, cleanup destroyed)
  for (let i = world.structures.length - 1; i >= 0; i -= 1) {
    const s = world.structures[i];
    const def = STRUCTURES[s.type];
    if (s.shake > 0) s.shake = Math.max(0, s.shake - dt * 5);
    if (s.flash > 0) s.flash = Math.max(0, s.flash - dt * 6);
    if (s.cooldown > 0) s.cooldown = Math.max(0, s.cooldown - dt);
    if (def.burnRate && s.fuel > 0) {
      s.fuel = Math.max(0, s.fuel - def.burnRate * dt);
    }
    if (s.hp <= 0) {
      if (combat) {
        combat.spawnBurst(s.x, s.y, '#c9935b', 16, 150);
        combat.addFloatText(s.x, s.y - 16, `${def.name} Broken!`, '#ff7766');
      }
      world.ruinedCount += 1;
      world.structures.splice(i, 1);
    }
  }

  // Update drops & magnetic pickup
  for (let i = world.drops.length - 1; i >= 0; i -= 1) {
    const d = world.drops[i];
    d.age += dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.vx *= Math.pow(0.06, dt);
    d.vy *= Math.pow(0.06, dt);
    if (d.z > 0 || d.vz > 0) {
      d.z += d.vz * dt;
      d.vz -= 420 * dt;
      if (d.z < 0) {
        d.z = 0;
        d.vz = 0;
      }
    }
    if (player && d.age > 0.16) {
      const dx = player.x - d.x;
      const dy = player.y - d.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 88) {
        const pull = (1 - dist / 88) * 380 + 110;
        d.x += (dx / (dist || 1)) * pull * dt;
        d.y += (dy / (dist || 1)) * pull * dt;
      }
      if (dist < 22) {
        player.inventory[d.item] = (player.inventory[d.item] || 0) + d.qty;
        player.stats.gathered += d.qty;
        if (combat) {
          combat.addPickupToast(player.x, player.y - 26, d.item, d.qty);
        }
        world.drops.splice(i, 1);
      }
    }
  }
}
