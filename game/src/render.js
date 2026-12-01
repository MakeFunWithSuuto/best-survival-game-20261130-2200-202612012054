// 2.5D depth-sorted world renderer: textured biomes, swaying flora, structures,
// lead camera, build ghost previews, combat slashes/hitmarks, and atmospheric weather.

import { BIOMES, CAMERA_CFG, VIEW_HEIGHT, VIEW_WIDTH, WEATHER, WORLD } from './config.js';
import { validatePlacement } from './craft.js';
import { getPhase, getSunVector } from './daynight.js';
import { STRUCTURES } from './items.js';
import { renderLighting } from './lighting.js';
import { drawCreature, drawItemIcon, drawPlayer, drawResourceNode, drawStructure } from './sprites.js';

export function createCamera(x, y) {
  return {
    x: x - VIEW_WIDTH * 0.5,
    y: y - VIEW_HEIGHT * 0.5,
  };
}

export function updateCamera(cam, player, mouseScreenX, mouseScreenY, dt, instant = false) {
  const normX = (mouseScreenX / VIEW_WIDTH - 0.5) * 2;
  const normY = (mouseScreenY / VIEW_HEIGHT - 0.5) * 2;
  const targetX = player.x - VIEW_WIDTH * 0.5 + normX * CAMERA_CFG.leadDistance;
  const targetY = player.y - VIEW_HEIGHT * 0.5 + normY * CAMERA_CFG.leadDistance;

  if (instant) {
    cam.x = targetX;
    cam.y = targetY;
  } else {
    const t = Math.min(1, dt * CAMERA_CFG.smooth);
    cam.x += (targetX - cam.x) * t;
    cam.y += (targetY - cam.y) * t;
  }
  cam.x = Math.max(0, Math.min(WORLD.width - VIEW_WIDTH, cam.x));
  cam.y = Math.max(0, Math.min(WORLD.height - VIEW_HEIGHT, cam.y));
}

export function createWeatherParticles() {
  const list = [];
  for (let i = 0; i < 110; i += 1) {
    list.push({
      x: (i * 197.3) % VIEW_WIDTH,
      y: (i * 113.7) % VIEW_HEIGHT,
      size: 1.5 + (i % 4) * 0.9,
      speed: 0.65 + (i % 5) * 0.22,
      phase: i * 0.7,
    });
  }
  return list;
}

export function renderWorldScene(ctx, state) {
  const { world, player, creatures, dayNight, combat, cam, tileCache, lighting, weatherParticles, buildMode, mouseWorld } = state;
  const time = dayNight.totalTime;
  const sun = getSunVector(dayNight);
  const camX = Math.round(cam.x + combat.shakeX);
  const camY = Math.round(cam.y + combat.shakeY);

  ctx.save();
  ctx.fillStyle = '#152530';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  // 1. Visible textured biome tiles
  const ts = WORLD.tileSize;
  const startC = Math.max(0, Math.floor(camX / ts));
  const endC = Math.min(WORLD.cols - 1, Math.ceil((camX + VIEW_WIDTH) / ts));
  const startR = Math.max(0, Math.floor(camY / ts));
  const endR = Math.min(WORLD.rows - 1, Math.ceil((camY + VIEW_HEIGHT) / ts));

  const biomeTint = {
    [BIOMES.PINE_GLADE]: '#3d5539',
    [BIOMES.BASALT_RIDGE]: '#4a4f57',
    [BIOMES.WHISPERING_BOG]: '#354942',
    [BIOMES.FROST_SHORE]: '#5f7380',
    [BIOMES.WATER]: '#1e3a4c',
  };

  for (let r = startR; r <= endR; r += 1) {
    for (let c = startC; c <= endC; c += 1) {
      const idx = r * WORLD.cols + c;
      const biome = world.tiles[idx];
      const variant = Math.floor(world.details[idx] * 4) % 4;
      const tileImg = tileCache[biome][variant];
      const sx = c * ts - camX;
      const sy = r * ts - camY;
      ctx.drawImage(tileImg, sx, sy);

      // Organic multi-edge & blob blending where neighboring tiles belong to a different biome
      const drawEdgeLobes = (nb, edge) => {
        const col = biomeTint[nb];
        ctx.fillStyle = col;
        ctx.globalAlpha = 0.82;
        const h1 = ((c * 37 + r * 17) % 7) - 3;
        const h2 = ((c * 13 + r * 43) % 7) - 3;
        if (edge === 'L') {
          ctx.beginPath();
          ctx.ellipse(sx + 2, sy + 12 + h1, 14, 15, 0.2, 0, Math.PI * 2);
          ctx.ellipse(sx + 4, sy + 36 + h2, 13, 14, -0.2, 0, Math.PI * 2);
          ctx.fill();
        } else if (edge === 'R') {
          ctx.beginPath();
          ctx.ellipse(sx + ts - 2, sy + 14 + h2, 14, 15, -0.15, 0, Math.PI * 2);
          ctx.ellipse(sx + ts - 4, sy + 35 + h1, 13, 14, 0.2, 0, Math.PI * 2);
          ctx.fill();
        } else if (edge === 'T') {
          ctx.beginPath();
          ctx.ellipse(sx + 13 + h1, sy + 2, 16, 13, 0.15, 0, Math.PI * 2);
          ctx.ellipse(sx + 35 + h2, sy + 4, 15, 13, -0.15, 0, Math.PI * 2);
          ctx.fill();
        } else if (edge === 'B') {
          ctx.beginPath();
          ctx.ellipse(sx + 14 + h2, sy + ts - 2, 16, 13, -0.15, 0, Math.PI * 2);
          ctx.ellipse(sx + 34 + h1, sy + ts - 4, 15, 13, 0.15, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      };

      if (c > 0 && world.tiles[idx - 1] !== biome && world.tiles[idx - 1] !== BIOMES.WATER) drawEdgeLobes(world.tiles[idx - 1], 'L');
      if (c < WORLD.cols - 1 && world.tiles[idx + 1] !== biome && world.tiles[idx + 1] !== BIOMES.WATER) drawEdgeLobes(world.tiles[idx + 1], 'R');
      if (r > 0 && world.tiles[idx - WORLD.cols] !== biome && world.tiles[idx - WORLD.cols] !== BIOMES.WATER) drawEdgeLobes(world.tiles[idx - WORLD.cols], 'T');
      if (r < WORLD.rows - 1 && world.tiles[idx + WORLD.cols] !== biome && world.tiles[idx + WORLD.cols] !== BIOMES.WATER) drawEdgeLobes(world.tiles[idx + WORLD.cols], 'B');

      // Animated shoreline shimmer for water tiles
      if (biome === BIOMES.WATER) {
        const wave = Math.sin(time * 2.5 + c * 0.9 + r * 0.6) * 4;
        ctx.fillStyle = 'rgba(135, 198, 224, 0.14)';
        ctx.fillRect(sx + 8 + wave, sy + 14, 18, 2);
        ctx.fillRect(sx + 20 - wave, sy + 32, 14, 2);
      }
    }
  }

  // 2. Ground grass tufts & subtle dirt path ring around central hearth
  ctx.save();
  ctx.translate(-camX, -camY);
  ctx.fillStyle = 'rgba(116, 94, 65, 0.25)';
  ctx.beginPath();
  ctx.ellipse(world.spawnX + 18, world.spawnY - 8, 92, 62, 0.1, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < world.grassTufts.length; i += 1) {
    const g = world.grassTufts[i];
    if (g.x < camX - 20 || g.x > camX + VIEW_WIDTH + 20 || g.y < camY - 20 || g.y > camY + VIEW_HEIGHT + 20) continue;
    const sway = Math.sin(time * 2.3 + g.phase) * 2.2;
    ctx.strokeStyle = g.biome === BIOMES.FROST_SHORE ? 'rgba(176, 204, 219, 0.45)' : 'rgba(110, 148, 86, 0.48)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(g.x, g.y);
    ctx.lineTo(g.x - 3 + sway, g.y - g.size);
    ctx.moveTo(g.x + 2, g.y);
    ctx.lineTo(g.x + 4 + sway, g.y - g.size * 0.85);
    ctx.stroke();
  }

  // 3. Build placement ghost preview (when build mode active)
  if (buildMode && mouseWorld) {
    const def = STRUCTURES[buildMode];
    const check = validatePlacement(world, player, buildMode, mouseWorld.x, mouseWorld.y);
    ctx.save();
    ctx.strokeStyle = check.ok ? 'rgba(94, 230, 152, 0.85)' : 'rgba(235, 86, 86, 0.85)';
    ctx.fillStyle = check.ok ? 'rgba(94, 230, 152, 0.22)' : 'rgba(235, 86, 86, 0.22)';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(mouseWorld.x, mouseWorld.y, def.radius + 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (def.lightRadius) {
      ctx.strokeStyle = 'rgba(245, 178, 72, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(mouseWorld.x, mouseWorld.y, def.lightRadius * 0.85, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.78;
    drawStructure(ctx, { id: 0, type: buildMode, x: mouseWorld.x, y: mouseWorld.y, hp: def.maxHp, maxHp: def.maxHp, fuel: def.maxFuel || 0, maxFuel: def.maxFuel || 0, shake: 0, flash: 0 }, time, sun);
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  // 4. Depth-sorted entities (nodes, structures, drops, creatures, player)
  const renderables = [];
  const margin = 80;
  for (let i = 0; i < world.nodes.length; i += 1) {
    const n = world.nodes[i];
    if (n.x < camX - margin || n.x > camX + VIEW_WIDTH + margin || n.y < camY - margin || n.y > camY + VIEW_HEIGHT + margin) continue;
    renderables.push({ y: n.y, draw: () => drawResourceNode(ctx, n, time, sun) });
  }
  for (let i = 0; i < world.structures.length; i += 1) {
    const s = world.structures[i];
    if (s.x < camX - margin || s.x > camX + VIEW_WIDTH + margin || s.y < camY - margin || s.y > camY + VIEW_HEIGHT + margin) continue;
    renderables.push({ y: s.type === 'snare' ? s.y - 35 : s.y, draw: () => drawStructure(ctx, s, time, sun) });
  }
  for (let i = 0; i < world.drops.length; i += 1) {
    const d = world.drops[i];
    renderables.push({
      y: d.y,
      draw: () => {
        const hover = Math.sin(time * 5 + d.id) * 2.5;
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath();
        ctx.ellipse(d.x, d.y + 4, 8, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(245, 205, 115, 0.25)';
        ctx.beginPath();
        ctx.arc(d.x, d.y - d.z - 4 + hover, 12, 0, Math.PI * 2);
        ctx.fill();
        drawItemIcon(ctx, d.item, d.x, d.y - d.z - 4 + hover, 18);
      },
    });
  }
  for (let i = 0; i < creatures.length; i += 1) {
    const c = creatures[i];
    if (c.x < camX - margin || c.x > camX + VIEW_WIDTH + margin || c.y < camY - margin || c.y > camY + VIEW_HEIGHT + margin) continue;
    renderables.push({ y: c.y, draw: () => drawCreature(ctx, c, time, sun) });
  }
  renderables.push({ y: player.y, draw: () => drawPlayer(ctx, player, time, sun) });

  renderables.sort((a, b) => a.y - b.y);
  for (let i = 0; i < renderables.length; i += 1) renderables[i].draw();

  // 5. Combat slashes, arrows, hitmarks, particles
  for (let i = 0; i < combat.slashes.length; i += 1) {
    const sl = combat.slashes[i];
    const p = sl.age / sl.duration;
    ctx.save();
    ctx.translate(sl.x, sl.y);
    ctx.globalAlpha = 1 - p;
    ctx.strokeStyle = '#181a20';
    ctx.lineWidth = 10 * (1 - p * 0.5);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, sl.reach * 0.72, sl.angle - sl.arc * 0.5, sl.angle + sl.arc * 0.5);
    ctx.stroke();

    ctx.strokeStyle = sl.color;
    ctx.lineWidth = 5.5 * (1 - p * 0.4);
    ctx.beginPath();
    ctx.arc(0, 0, sl.reach * 0.72, sl.angle - sl.arc * 0.5, sl.angle + sl.arc * 0.5);
    ctx.stroke();
    ctx.restore();
  }

  for (let i = 0; i < combat.arrows.length; i += 1) {
    const a = combat.arrows[i];
    if (a.trail.length > 1) {
      ctx.strokeStyle = 'rgba(245, 226, 175, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(a.trail[0].x, a.trail[0].y);
      for (let t = 1; t < a.trail.length; t += 1) ctx.lineTo(a.trail[t].x, a.trail[t].y);
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.angle);
    ctx.strokeStyle = '#e5cfa0';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.lineTo(10, 0);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(6, -3.5);
    ctx.lineTo(6, 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  for (let i = 0; i < combat.hitMarks.length; i += 1) {
    const hm = combat.hitMarks[i];
    const p = hm.age / hm.duration;
    const r = hm.radius * (0.4 + p * 0.9);
    ctx.save();
    ctx.translate(hm.x, hm.y);
    ctx.globalAlpha = 1 - p;
    // Outer shock ring with dark rim for clarity on bright or dark terrain
    ctx.strokeStyle = 'rgba(15, 17, 22, 0.75)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = hm.color;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    // Sharp star burst rays
    for (let k = 0; k < 4; k += 1) {
      const ang = hm.angle + (k * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * r * 0.3, Math.sin(ang) * r * 0.3);
      ctx.lineTo(Math.cos(ang) * r * 1.25, Math.sin(ang) * r * 1.25);
      ctx.stroke();
    }
    ctx.restore();
  }

  for (let i = 0; i < combat.particles.length; i += 1) {
    const p = combat.particles[i];
    const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
    ctx.globalAlpha = alpha;
    if (p.darkEdge) {
      ctx.fillStyle = '#14171c';
      ctx.fillRect(p.x - p.size * 0.5 - 1, p.y - p.size * 0.5 - 1, p.size + 2, p.size + 2);
    }
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
  }
  ctx.globalAlpha = 1;
  ctx.restore(); // end world transform

  // 6. Dynamic day-night lightmap & glowing hearth pools
  renderLighting(lighting, ctx, world, player, creatures, dayNight, camX, camY, time);

  // 7. Sunbeams in daytime, dusk amber wash, and weather particles (snow / mist / gale embers)
  renderAtmosphere(ctx, dayNight, weatherParticles, time);

  // 8. Floating damage & gather texts + crisp Build Placement badge ABOVE lighting
  ctx.save();
  ctx.translate(-camX, -camY);
  if (buildMode && mouseWorld) {
    const def = STRUCTURES[buildMode];
    const check = validatePlacement(world, player, buildMode, mouseWorld.x, mouseWorld.y);
    ctx.font = 'bold 12px Georgia, serif';
    ctx.textAlign = 'center';
    const label = check.ok ? `Place ${def.name} [LMB]` : check.reason;
    const tw = ctx.measureText(label).width + 18;
    const bx = mouseWorld.x - tw * 0.5;
    const by = mouseWorld.y + def.radius + 14;
    ctx.fillStyle = 'rgba(14, 17, 22, 0.92)';
    ctx.beginPath();
    ctx.roundRect(bx, by, tw, 22, 5);
    ctx.fill();
    ctx.strokeStyle = check.ok ? '#5ee698' : '#eb5656';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = check.ok ? '#8ef0b2' : '#ff8a80';
    ctx.fillText(label, mouseWorld.x, by + 15);
  }
  ctx.textAlign = 'center';
  for (let i = 0; i < combat.floatTexts.length; i += 1) {
    const f = combat.floatTexts[i];
    const alpha = Math.min(1, (1 - f.age / f.duration) * 1.6);
    ctx.globalAlpha = alpha;
    ctx.font = `bold ${f.size}px Georgia, serif`;
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(12, 14, 18, 0.92)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.restore();

  ctx.restore();
}

function renderAtmosphere(ctx, dayNight, particles, time) {
  const phase = getPhase(dayNight);

  // Diagonal morning/daylight god-rays
  if (phase === 'DAY' && dayNight.weather === WEATHER.CLEAR) {
    ctx.save();
    const grad = ctx.createLinearGradient(0, 0, VIEW_WIDTH * 0.65, VIEW_HEIGHT);
    grad.addColorStop(0, 'rgba(255, 232, 168, 0.14)');
    grad.addColorStop(0.5, 'rgba(255, 232, 168, 0.04)');
    grad.addColorStop(1, 'rgba(255, 232, 168, 0)');
    ctx.fillStyle = grad;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      const bx = 140 + i * 360;
      ctx.moveTo(bx, 0);
      ctx.lineTo(bx + 150, 0);
      ctx.lineTo(bx + 420, VIEW_HEIGHT);
      ctx.lineTo(bx + 230, VIEW_HEIGHT);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Dusk golden-crimson rim wash
  if (phase === 'DUSK') {
    const grad = ctx.createLinearGradient(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    grad.addColorStop(0, 'rgba(224, 112, 54, 0.16)');
    grad.addColorStop(1, 'rgba(42, 24, 68, 0.14)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  }

  // Rolling mist bands
  if (dayNight.weather === WEATHER.MIST) {
    ctx.save();
    for (let i = 0; i < 4; i += 1) {
      const mx = ((time * (18 + i * 7) + i * 340) % (VIEW_WIDTH + 480)) - 240;
      const my = 120 + i * 165;
      const g = ctx.createRadialGradient(mx, my, 20, mx, my, 260);
      g.addColorStop(0, 'rgba(205, 224, 232, 0.16)');
      g.addColorStop(1, 'rgba(205, 224, 232, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(mx - 260, my - 130, 520, 260);
    }
    ctx.restore();
  }

  // Falling snow, blood-gale ash & embers, or gentle daytime pollen
  const w = dayNight.weather;
  const count = w === WEATHER.BLOOD_GALE ? 110 : w === WEATHER.SNOWFALL ? 85 : 28;
  ctx.save();
  for (let i = 0; i < count; i += 1) {
    const p = particles[i];
    const px = ((p.x + time * dayNight.windX * 145 * p.speed) % VIEW_WIDTH + VIEW_WIDTH) % VIEW_WIDTH;
    const py = ((p.y + time * (w === WEATHER.CLEAR ? 22 : 115) * p.speed) % VIEW_HEIGHT + VIEW_HEIGHT) % VIEW_HEIGHT;

    if (w === WEATHER.BLOOD_GALE) {
      if (i % 4 === 0) {
        ctx.fillStyle = 'rgba(255, 122, 54, 0.78)';
        ctx.fillRect(px, py, p.size * 1.4, p.size * 0.8);
      } else {
        ctx.strokeStyle = 'rgba(220, 236, 250, 0.62)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + 12, py - 5);
        ctx.stroke();
      }
    } else if (w === WEATHER.SNOWFALL) {
      ctx.fillStyle = 'rgba(232, 244, 255, 0.74)';
      ctx.beginPath();
      ctx.arc(px + Math.sin(time * 2 + p.phase) * 6, py, p.size * 0.85, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(255, 242, 194, 0.34)';
      ctx.beginPath();
      ctx.arc(px + Math.sin(time + p.phase) * 10, py, p.size * 0.65, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Subtle dark cinematic vignette framing the wilderness
  const vig = ctx.createRadialGradient(VIEW_WIDTH * 0.5, VIEW_HEIGHT * 0.5, VIEW_HEIGHT * 0.36, VIEW_WIDTH * 0.5, VIEW_HEIGHT * 0.5, VIEW_WIDTH * 0.66);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(6, 9, 14, 0.48)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
}
