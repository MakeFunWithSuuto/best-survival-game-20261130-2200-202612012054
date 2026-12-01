// Real-time offscreen lightmap compositor for dramatic day-night contrast,
// flickering hearth light pools, torch cones, and crimson blood-gale mood.

import { VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { getAmbientColor } from './daynight.js';
import { ITEMS, STRUCTURES } from './items.js';

export function createLightingEngine() {
  const scale = 0.5;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(VIEW_WIDTH * scale);
  canvas.height = Math.round(VIEW_HEIGHT * scale);
  const lctx = canvas.getContext('2d');
  return { canvas, lctx, scale };
}

export function renderLighting(lighting, mainCtx, world, player, creatures, dayNight, camX, camY, time) {
  const amb = getAmbientColor(dayNight);
  const { canvas, lctx, scale } = lighting;
  const w = canvas.width;
  const h = canvas.height;

  // Collect all active dynamic light emitters
  const lights = [];
  for (let i = 0; i < world.structures.length; i += 1) {
    const s = world.structures[i];
    const def = STRUCTURES[s.type];
    if (!def.lightRadius || s.fuel <= 0 || s.hp <= 0) continue;
    const fuelRatio = 0.62 + 0.38 * Math.min(1, s.fuel / (def.maxFuel * 0.7));
    const flicker = 1 + Math.sin(time * 11.5 + s.id * 2.1) * 0.045 + Math.cos(time * 17.3 + s.id) * 0.025;
    lights.push({
      x: s.x,
      y: s.y - 10,
      radius: def.lightRadius * fuelRatio * flicker,
      warmth: s.type === 'beacon' ? 0.28 : s.type === 'campfire' ? 0.26 : 0.20,
      color: s.type === 'beacon' ? '255, 186, 82' : '255, 152, 58',
    });
  }

  // Player portable Resin Torch or subtle sight aura
  const hasTorch = player.activeItem === 'torch' && (player.inventory.torch || 0) > 0;
  if (hasTorch) {
    const flick = 1 + Math.sin(time * 15) * 0.05;
    lights.push({
      x: player.x + Math.cos(player.facing) * 14,
      y: player.y - 10 + Math.sin(player.facing) * 10,
      radius: ITEMS.torch.lightRadius * flick,
      warmth: 0.24,
      color: '255, 168, 72',
    });
  } else {
    lights.push({
      x: player.x,
      y: player.y - 8,
      radius: 108,
      warmth: 0.05,
      color: '185, 205, 235',
    });
  }

  // Glowing Cinder Beetles & Rune Cairns
  for (let i = 0; i < creatures.length; i += 1) {
    const c = creatures[i];
    if (c.type === 'beetle') {
      lights.push({ x: c.x, y: c.y - 4, radius: 78, warmth: 0.20, color: '255, 130, 50' });
    } else if (c.type === 'warden') {
      lights.push({ x: c.x, y: c.y - 20, radius: 105, warmth: 0.20, color: '94, 242, 160' });
    }
  }
  for (let i = 0; i < world.nodes.length; i += 1) {
    const n = world.nodes[i];
    if (!n.depleted && n.type === 'ruin_pillar') {
      lights.push({ x: n.x, y: n.y - 18, radius: 64, warmth: 0.14, color: '255, 166, 66' });
    }
  }

  // 1. Compose ambient darkness shadow mask & punch out light pools
  const effectiveAlpha = Math.max(0, amb.alpha - dayNight.lightningFlash * 0.45);
  if (effectiveAlpha > 0.03) {
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, w, h);
    lctx.fillStyle = `rgba(${amb.r}, ${amb.g}, ${amb.b}, ${effectiveAlpha.toFixed(3)})`;
    lctx.fillRect(0, 0, w, h);

    lctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < lights.length; i += 1) {
      const L = lights[i];
      const sx = (L.x - camX) * scale;
      const sy = (L.y - camY) * scale;
      const sr = L.radius * scale;
      if (sx + sr < 0 || sy + sr < 0 || sx - sr > w || sy - sr > h) continue;
      const grad = lctx.createRadialGradient(sx, sy, sr * 0.08, sx, sy, sr);
      grad.addColorStop(0, 'rgba(0,0,0,1)');
      grad.addColorStop(0.55, 'rgba(0,0,0,0.72)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = grad;
      lctx.beginPath();
      lctx.arc(sx, sy, sr, 0, Math.PI * 2);
      lctx.fill();
    }

    mainCtx.save();
    mainCtx.drawImage(canvas, 0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    mainCtx.restore();
  }

  // 2. Soft screen/additive warm firelight glow (capped to avoid blown-out white hotspots)
  mainCtx.save();
  mainCtx.globalCompositeOperation = 'screen';
  const glowScale = 0.28 + effectiveAlpha * 0.75;
  for (let i = 0; i < lights.length; i += 1) {
    const L = lights[i];
    if (L.warmth <= 0.08) continue;
    const sx = L.x - camX;
    const sy = L.y - camY;
    if (sx + L.radius < 0 || sy + L.radius < 0 || sx - L.radius > VIEW_WIDTH || sy - L.radius > VIEW_HEIGHT) continue;
    const g = mainCtx.createRadialGradient(sx, sy, 8, sx, sy, L.radius * 0.90);
    g.addColorStop(0, `rgba(${L.color}, ${(L.warmth * glowScale).toFixed(3)})`);
    g.addColorStop(0.48, `rgba(${L.color}, ${(L.warmth * 0.36 * glowScale).toFixed(3)})`);
    g.addColorStop(1, `rgba(${L.color}, 0)`);
    mainCtx.fillStyle = g;
    mainCtx.beginPath();
    mainCtx.arc(sx, sy, L.radius * 0.90, 0, Math.PI * 2);
    mainCtx.fill();
  }
  mainCtx.restore();

  // 3. Lightning flash during Blood Gale
  if (dayNight.lightningFlash > 0.05) {
    mainCtx.fillStyle = `rgba(215, 228, 255, ${(dayNight.lightningFlash * 0.22).toFixed(3)})`;
    mainCtx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  }
}
