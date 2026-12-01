// Procedural painterly 2.5D sprites, cached biome tiles, structures, creatures,
// player equipment poses, and crisp vector item icons.

import { BIOMES, PALETTE, WORLD } from './config.js';
import { hash2D } from './random.js';
import { STRUCTURES } from './items.js';

export function createTileCache() {
  const ts = WORLD.tileSize;
  const cache = {};
  const specs = {
    [BIOMES.PINE_GLADE]: { base: '#3d5539', accent1: '#496342', accent2: '#30452e', speck: '#64794a' },
    [BIOMES.BASALT_RIDGE]: { base: '#4a4f57', accent1: '#595f69', accent2: '#3b4048', speck: '#707782' },
    [BIOMES.WHISPERING_BOG]: { base: '#354942', accent1: '#3f574e', accent2: '#273832', speck: '#587867' },
    [BIOMES.FROST_SHORE]: { base: '#5f7380', accent1: '#758b99', accent2: '#4d606d', speck: '#9eb6c4' },
    [BIOMES.WATER]: { base: '#1e3a4c', accent1: '#264b61', accent2: '#162d3c', speck: '#4f86a3' },
  };

  for (const [biome, colors] of Object.entries(specs)) {
    const variants = [];
    for (let v = 0; v < 4; v += 1) {
      const c = document.createElement('canvas');
      c.width = ts;
      c.height = ts;
      const g = c.getContext('2d');
      g.fillStyle = colors.base;
      g.fillRect(0, 0, ts, ts);

      // Subtle painterly ground mottling
      for (let i = 0; i < 14; i += 1) {
        const px = hash2D(i + v * 17, 1, 91) * ts;
        const py = hash2D(i + v * 17, 2, 91) * ts;
        const r = 4 + hash2D(i + v * 17, 3, 91) * 9;
        g.fillStyle = i % 2 === 0 ? colors.accent1 : colors.accent2;
        g.globalAlpha = 0.32;
        g.beginPath();
        g.ellipse(px, py, r, r * 0.65, hash2D(i, v, 13) * Math.PI, 0, Math.PI * 2);
        g.fill();
      }
      // Fine pebbles, needles, or frost flecks
      g.globalAlpha = 0.45;
      g.fillStyle = colors.speck;
      for (let i = 0; i < 9; i += 1) {
        const px = hash2D(i + v * 29, 4, 211) * (ts - 4) + 2;
        const py = hash2D(i + v * 29, 5, 211) * (ts - 4) + 2;
        if (biome === BIOMES.WATER) {
          g.fillRect(px, py, 7, 1.5);
        } else {
          g.fillRect(px, py, 2.2, 2.2);
        }
      }
      g.globalAlpha = 1;
      variants.push(c);
    }
    cache[biome] = variants;
  }
  return cache;
}

export function drawShadow(ctx, x, y, rx, ry, sun) {
  ctx.save();
  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath();
  ctx.ellipse(x + sun.dx * 10, y + sun.dy * 6 + 4, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawResourceNode(ctx, node, time, sun) {
  if (node.depleted) {
    // Draw small stump / rubble mark so world remembers harvested sites
    ctx.save();
    ctx.translate(node.x, node.y);
    ctx.fillStyle = node.type === 'pine' ? '#5c3f28' : '#4a4f57';
    ctx.beginPath();
    ctx.ellipse(0, 2, 10, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  const shakeX = node.shake > 0 ? Math.sin(time * 65) * node.shake * 4.5 : 0;
  const x = node.x + shakeX;
  const y = node.y;
  const sc = node.scale;

  ctx.save();
  if (node.type === 'pine') {
    drawShadow(ctx, x, y + 4, 26 * sc, 13 * sc, sun);
    ctx.translate(x, y);
    ctx.scale(sc, sc);
    const sway = Math.sin(time * 1.8 + node.id) * 2.2;
    // Trunk
    ctx.fillStyle = '#4e3320';
    ctx.fillRect(-5, -14, 10, 22);
    ctx.fillStyle = '#6c482c';
    ctx.fillRect(-3, -14, 4, 20);
    // Three layered boughs with light and shadow sides
    const tiers = [
      { y: -12, w: 30, h: 24, dark: '#1c3525', mid: '#294c34', light: '#3b6a46' },
      { y: -28, w: 24, h: 22, dark: '#1f3b28', mid: '#2f573b', light: '#477a52' },
      { y: -42, w: 17, h: 20, dark: '#24452f', mid: '#376644', light: '#558c5e' },
    ];
    for (let i = 0; i < tiers.length; i += 1) {
      const t = tiers[i];
      const off = sway * (i + 1) * 0.45;
      ctx.fillStyle = t.dark;
      ctx.beginPath();
      ctx.moveTo(off, t.y - t.h);
      ctx.lineTo(-t.w, t.y + 4);
      ctx.lineTo(-t.w * 0.55, t.y + 1);
      ctx.lineTo(-t.w * 0.35, t.y + 5);
      ctx.lineTo(0, t.y + 2);
      ctx.lineTo(t.w * 0.35, t.y + 5);
      ctx.lineTo(t.w * 0.55, t.y + 1);
      ctx.lineTo(t.w, t.y + 4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#141e18';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = t.mid;
      ctx.beginPath();
      ctx.moveTo(off, t.y - t.h);
      ctx.lineTo(-t.w * 0.82, t.y + 2);
      ctx.lineTo(t.w * 0.52, t.y + 2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = t.light;
      ctx.beginPath();
      ctx.moveTo(off, t.y - t.h);
      ctx.lineTo(-t.w * 0.65, t.y - 2);
      ctx.lineTo(off + 2, t.y - 2);
      ctx.closePath();
      ctx.fill();
    }
    // Snow cap accents on pine tips
    ctx.fillStyle = 'rgba(222, 236, 245, 0.38)';
    ctx.beginPath();
    ctx.moveTo(sway * 1.35, -62);
    ctx.lineTo(sway * 1.35 - 7, -52);
    ctx.lineTo(sway * 1.35 + 5, -53);
    ctx.closePath();
    ctx.fill();
  } else if (node.type === 'boulder' || node.type === 'iron_vein') {
    drawShadow(ctx, x, y + 3, 24 * sc, 12 * sc, sun);
    ctx.translate(x, y);
    ctx.scale(sc, sc);
    // Faceted rock silhouette with crisp ink outline and fissure lines
    ctx.fillStyle = '#383e47';
    ctx.beginPath();
    ctx.moveTo(-21, 5);
    ctx.lineTo(-16, -13);
    ctx.lineTo(-2, -20);
    ctx.lineTo(15, -14);
    ctx.lineTo(22, 4);
    ctx.lineTo(10, 12);
    ctx.lineTo(-12, 11);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#181c22';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Lit top facet
    ctx.fillStyle = '#5c6470';
    ctx.beginPath();
    ctx.moveTo(-16, -13);
    ctx.lineTo(-2, -20);
    ctx.lineTo(14, -12);
    ctx.lineTo(2, -4);
    ctx.lineTo(-12, -4);
    ctx.closePath();
    ctx.fill();

    // Right shadow bevel & fissure crack
    ctx.fillStyle = '#474e59';
    ctx.beginPath();
    ctx.moveTo(2, -4);
    ctx.lineTo(14, -12);
    ctx.lineTo(22, 4);
    ctx.lineTo(8, 10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(20, 24, 30, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-4, -14);
    ctx.lineTo(1, -4);
    ctx.lineTo(-3, 7);
    ctx.stroke();

    if (node.type === 'iron_vein') {
      // Metallic copper-iron seams gleaming out of basalt
      ctx.fillStyle = '#cf7f4c';
      ctx.beginPath();
      ctx.moveTo(-10, -8);
      ctx.lineTo(-3, -13);
      ctx.lineTo(1, -6);
      ctx.lineTo(-7, -2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#e69f6c';
      ctx.beginPath();
      ctx.moveTo(6, -5);
      ctx.lineTo(13, -8);
      ctx.lineTo(15, 0);
      ctx.lineTo(7, 2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ffd9b3';
      ctx.fillRect(-6, -10, 3, 2);
      ctx.fillRect(10, -6, 3, 2);
    }
  } else if (node.type === 'berry_bush') {
    drawShadow(ctx, x, y + 3, 18 * sc, 9 * sc, sun);
    ctx.translate(x, y);
    ctx.scale(sc, sc);
    const blobs = [[-9, 1, 11], [8, 2, 10], [0, -7, 12], [-5, -5, 9], [6, -4, 9]];
    ctx.fillStyle = '#24472e';
    for (const [bx, by, r] of blobs) {
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#386b42';
    for (const [bx, by, r] of blobs) {
      ctx.beginPath();
      ctx.arc(bx - 1.5, by - 2, r * 0.72, 0, Math.PI * 2);
      ctx.fill();
    }
    // Bright crimson frostberries
    const berries = [[-8, -2], [-2, -9], [5, -5], [9, 1], [-1, 2], [4, 4]];
    for (const [bx, by] of berries) {
      ctx.fillStyle = '#d9386b';
      ctx.beginPath();
      ctx.arc(bx, by, 3.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffb3c9';
      ctx.beginPath();
      ctx.arc(bx - 1, by - 1, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (node.type === 'bog_reed') {
    ctx.translate(x, y);
    const sway = Math.sin(time * 2.4 + node.id) * 3;
    ctx.strokeStyle = '#4e754a';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    const stalks = [-10, -5, 0, 5, 9];
    for (let i = 0; i < stalks.length; i += 1) {
      const sx = stalks[i];
      ctx.beginPath();
      ctx.moveTo(sx, 6);
      ctx.quadraticCurveTo(sx + sway * 0.5, -6, sx + sway + (i - 2) * 1.5, -18 - (i % 2) * 5);
      ctx.stroke();
      if (i % 2 === 1) {
        ctx.fillStyle = '#6b4d30';
        ctx.beginPath();
        ctx.ellipse(sx + sway + (i - 2) * 1.5, -16, 2.8, 5.5, 0.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (node.type === 'ruin_pillar') {
    drawShadow(ctx, x, y + 4, 24 * sc, 12 * sc, sun);
    ctx.translate(x, y);
    ctx.scale(sc, sc);
    ctx.fillStyle = '#3f4752';
    ctx.fillRect(-13, -38, 26, 46);
    ctx.fillStyle = '#5c6675';
    ctx.fillRect(-13, -38, 12, 46);
    // Glowing amber rune carved in stone
    const pulse = 0.65 + 0.35 * Math.sin(time * 3.5 + node.id);
    ctx.strokeStyle = `rgba(255, 166, 66, ${pulse})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.lineTo(-5, -16);
    ctx.lineTo(5, -16);
    ctx.lineTo(0, -4);
    ctx.stroke();
  }

  if (node.flash > 0) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(255, 240, 200, ${node.flash * 0.35})`;
    ctx.beginPath();
    ctx.arc(0, -10, 22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Subtle health bar when partially harvested
  if (node.hp < node.maxHp && !node.depleted) {
    drawMiniBar(ctx, x, y + 18, 34, node.hp / node.maxHp, '#e8b95b');
  }
}

export function drawStructure(ctx, s, time, sun) {
  const shakeX = s.shake > 0 ? Math.sin(time * 70) * s.shake * 4 : 0;
  const x = s.x + shakeX;
  const y = s.y;

  ctx.save();
  if (s.type === 'campfire') {
    ctx.translate(x, y);
    // Warm hearth stone circle
    ctx.fillStyle = '#241e1b';
    ctx.beginPath();
    ctx.ellipse(0, 2, 22, 15, 0, 0, Math.PI * 2);
    ctx.fill();

    // Crossed logs
    ctx.strokeStyle = '#6b4226';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-11, -3);
    ctx.lineTo(11, 6);
    ctx.moveTo(11, -3);
    ctx.lineTo(-11, 6);
    ctx.stroke();

    // Ring of stones
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      const rx = Math.cos(a) * 18;
      const ry = Math.sin(a) * 12 + 2;
      ctx.fillStyle = i % 2 === 0 ? '#68717d' : '#505863';
      ctx.beginPath();
      ctx.ellipse(rx, ry, 6.2, 4.6, a, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8b95a3';
      ctx.beginPath();
      ctx.arc(rx - 1.5, ry - 1.5, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    if (s.fuel > 0) {
      const power = 0.55 + 0.45 * Math.min(1, s.fuel / 70);
      const flick = Math.sin(time * 15 + s.id) * 2.6;
      const flick2 = Math.cos(time * 19 + s.id) * 2.2;
      // Outer crimson flame
      ctx.fillStyle = '#e84c22';
      ctx.beginPath();
      ctx.moveTo(-11 * power, 2);
      ctx.quadraticCurveTo(-8, -20 * power, flick, -29 * power);
      ctx.quadraticCurveTo(9, -18 * power, 11 * power, 2);
      ctx.closePath();
      ctx.fill();
      // Mid amber flame
      ctx.fillStyle = '#ff9f2e';
      ctx.beginPath();
      ctx.moveTo(-7 * power, 2);
      ctx.quadraticCurveTo(-5, -14 * power, flick2, -22 * power);
      ctx.quadraticCurveTo(6, -13 * power, 7 * power, 2);
      ctx.closePath();
      ctx.fill();
      // Bright core
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath();
      ctx.ellipse(flick * 0.3, -4 * power, 4.2 * power, 7.5 * power, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (s.type === 'palisade') {
    drawShadow(ctx, x, y + 3, 22, 10, sun);
    ctx.translate(x, y);
    // Horizontal crossbeam
    ctx.fillStyle = '#634127';
    ctx.fillRect(-19, -8, 38, 6);
    // Four sharpened vertical logs
    const posts = [-14, -5, 4, 13];
    for (let i = 0; i < posts.length; i += 1) {
      const px = posts[i];
      ctx.fillStyle = i % 2 === 0 ? '#7d5232' : '#6e472a';
      ctx.beginPath();
      ctx.moveTo(px - 4.5, 9);
      ctx.lineTo(px - 4.5, -19);
      ctx.lineTo(px, -27);
      ctx.lineTo(px + 4.5, -19);
      ctx.lineTo(px + 4.5, 9);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#a37149';
      ctx.fillRect(px - 3, -19, 2.5, 26);
    }
    // Rope lashings
    ctx.fillStyle = '#c4a876';
    ctx.fillRect(-18, -7, 36, 2);
  } else if (s.type === 'basalt_wall') {
    drawShadow(ctx, x, y + 4, 24, 11, sun);
    ctx.translate(x, y);
    ctx.fillStyle = '#404752';
    ctx.fillRect(-20, -24, 40, 32);
    ctx.fillStyle = '#5c6675';
    ctx.fillRect(-20, -24, 40, 9);
    // Stone courses
    ctx.strokeStyle = '#272c33';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-20, -24, 40, 32);
    ctx.beginPath();
    ctx.moveTo(-20, -14); ctx.lineTo(20, -14);
    ctx.moveTo(-20, -4); ctx.lineTo(20, -4);
    ctx.moveTo(0, -24); ctx.lineTo(0, -14);
    ctx.moveTo(-8, -14); ctx.lineTo(-8, -4);
    ctx.moveTo(10, -14); ctx.lineTo(10, -4);
    ctx.stroke();
    // Iron reinforcement rivets
    ctx.fillStyle = '#9aa6b5';
    ctx.fillRect(-17, -21, 4, 4);
    ctx.fillRect(13, -21, 4, 4);
  } else if (s.type === 'snare') {
    ctx.translate(x, y);
    ctx.strokeStyle = '#735032';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-14, -8); ctx.lineTo(14, 8);
    ctx.moveTo(14, -8); ctx.lineTo(-14, 8);
    ctx.stroke();
    // Flint spikes sticking upward
    const spikes = [[-9, -3], [0, -7], [9, -2], [-5, 5], [6, 5]];
    for (const [sx, sy] of spikes) {
      ctx.fillStyle = '#b8c4cf';
      ctx.beginPath();
      ctx.moveTo(sx - 3, sy + 3);
      ctx.lineTo(sx, sy - 9);
      ctx.lineTo(sx + 3, sy + 3);
      ctx.closePath();
      ctx.fill();
    }
  } else if (s.type === 'brazier') {
    drawShadow(ctx, x, y + 4, 17, 9, sun);
    ctx.translate(x, y);
    // Wrought-iron tripod stand
    ctx.strokeStyle = '#2d333b';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-11, 9); ctx.lineTo(0, -18);
    ctx.moveTo(11, 9); ctx.lineTo(0, -18);
    ctx.moveTo(0, 10); ctx.lineTo(0, -24);
    ctx.stroke();
    // Iron fire bowl
    ctx.fillStyle = '#3a424d';
    ctx.beginPath();
    ctx.moveTo(-12, -22);
    ctx.lineTo(12, -22);
    ctx.lineTo(7, -13);
    ctx.lineTo(-7, -13);
    ctx.closePath();
    ctx.fill();
    if (s.fuel > 0) {
      const f = Math.sin(time * 13 + s.id) * 2;
      ctx.fillStyle = '#ff8c2b';
      ctx.beginPath();
      ctx.moveTo(-8, -22);
      ctx.quadraticCurveTo(-5, -35, f, -40);
      ctx.quadraticCurveTo(6, -34, 8, -22);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff0a6';
      ctx.beginPath();
      ctx.arc(f * 0.3, -26, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (s.type === 'workbench') {
    drawShadow(ctx, x, y + 4, 24, 11, sun);
    ctx.translate(x, y);
    // Legs
    ctx.fillStyle = '#52341e';
    ctx.fillRect(-18, -4, 5, 14);
    ctx.fillRect(13, -4, 5, 14);
    // Tabletop
    ctx.fillStyle = '#8c5e35';
    ctx.fillRect(-21, -16, 42, 15);
    ctx.fillStyle = '#b07b4a';
    ctx.fillRect(-21, -16, 42, 5);
    // Blueprint & tools on bench
    ctx.fillStyle = '#e6dcc5';
    ctx.fillRect(-14, -13, 13, 9);
    ctx.fillStyle = '#7b8794';
    ctx.fillRect(5, -13, 10, 4);
    ctx.fillStyle = '#5c3d24';
    ctx.fillRect(8, -9, 3, 7);
  } else if (s.type === 'cache') {
    drawShadow(ctx, x, y + 3, 20, 10, sun);
    ctx.translate(x, y);
    ctx.fillStyle = '#6e4729';
    ctx.fillRect(-17, -14, 34, 22);
    ctx.fillStyle = '#8c5e35';
    ctx.fillRect(-17, -14, 34, 8);
    ctx.strokeStyle = '#c8a15a';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(-16, -13, 32, 20);
    ctx.fillStyle = '#f2c96b';
    ctx.fillRect(-3, -7, 6, 6);
  } else if (s.type === 'beacon') {
    drawShadow(ctx, x, y + 6, 30, 15, sun);
    ctx.translate(x, y);
    // Stepped stone cairn
    ctx.fillStyle = '#48505c';
    ctx.fillRect(-24, -8, 48, 18);
    ctx.fillStyle = '#636d7d';
    ctx.fillRect(-18, -24, 36, 18);
    // Great pyre flame
    const f = Math.sin(time * 14) * 3;
    ctx.fillStyle = '#ff6d24';
    ctx.beginPath();
    ctx.moveTo(-14, -22);
    ctx.quadraticCurveTo(-12, -52, f, -66);
    ctx.quadraticCurveTo(12, -52, 14, -22);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe57f';
    ctx.beginPath();
    ctx.moveTo(-8, -22);
    ctx.quadraticCurveTo(-4, -42, f * 0.5, -50);
    ctx.quadraticCurveTo(6, -42, 8, -22);
    ctx.closePath();
    ctx.fill();
  }

  if (s.flash > 0) {
    ctx.fillStyle = `rgba(255, 110, 90, ${s.flash * 0.45})`;
    ctx.beginPath();
    ctx.arc(0, -8, 22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Structure HP or Fuel mini-bar
  const def = STRUCTURES[s.type];
  if (s.hp < s.maxHp) {
    drawMiniBar(ctx, x, y + 18, 36, s.hp / s.maxHp, '#e06666');
  } else if (def.maxFuel && s.fuel < def.maxFuel) {
    drawMiniBar(ctx, x, y + 18, 34, s.fuel / def.maxFuel, '#f5a63b');
  }
}

export function drawPlayer(ctx, player, time, sun) {
  const x = player.x;
  const y = player.y;
  const bob = Math.abs(Math.sin(player.walkPhase)) * 3.5;
  const dodging = player.dodgeTimer > 0;

  ctx.save();
  drawShadow(ctx, x, y + 7, 18, 9, sun);
  ctx.translate(x, y - bob);
  ctx.scale(dodging ? 1.32 : 1.18, dodging ? 1.02 : 1.18);

  // Boots / stride
  const stride = Math.sin(player.walkPhase) * 4.5;
  ctx.fillStyle = '#2b241d';
  ctx.beginPath();
  ctx.ellipse(-5, 9 + stride * 0.5, 4.5, 3, 0, 0, Math.PI * 2);
  ctx.ellipse(5, 9 - stride * 0.5, 4.5, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Backpack
  const backOffX = -Math.cos(player.facing) * 7;
  ctx.fillStyle = '#6e4a2b';
  ctx.fillRect(backOffX - 6, -12, 12, 15);
  ctx.strokeStyle = '#c49b56';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(backOffX - 6, -12, 12, 15);

  // Coat / Pelt Cloak torso with ink outline, cloak hem & brass belt
  const hasCloak = Boolean(player.equippedArmor);
  ctx.fillStyle = hasCloak ? '#6d4c3b' : '#35505e';
  ctx.beginPath();
  ctx.moveTo(-12, 8);
  ctx.lineTo(-9.5, -13);
  ctx.lineTo(9.5, -13);
  ctx.lineTo(12, 8);
  ctx.quadraticCurveTo(0, 11, -12, 8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#15181f';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Shading highlight & leather belt with brass clasp
  ctx.fillStyle = hasCloak ? 'rgba(222, 184, 146, 0.22)' : 'rgba(135, 192, 214, 0.22)';
  ctx.fillRect(-7, -12, 5, 18);
  ctx.fillStyle = '#332317';
  ctx.fillRect(-10, -2, 20, 3.2);
  ctx.fillStyle = '#e6b85c';
  ctx.fillRect(-2.5, -2.4, 5, 4);

  // Fur trim collar
  ctx.fillStyle = hasCloak ? '#d4bc9c' : '#bfa17c';
  ctx.beginPath();
  ctx.ellipse(0, -11, 11.5, 4.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1d1916';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Hooded head with crisp rim outline and scarf fold
  ctx.fillStyle = '#e8c4a0';
  ctx.beginPath();
  ctx.arc(0, -19, 8.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#181a20';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = hasCloak ? '#593b2d' : '#293e4a';
  ctx.beginPath();
  ctx.arc(0, -20.5, 9.2, Math.PI * 0.88, Math.PI * 2.12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Eyes facing aim
  const ex = Math.cos(player.facing) * 3;
  const ey = Math.sin(player.facing) * 1.5;
  ctx.fillStyle = '#1b1d22';
  ctx.fillRect(ex - 3, -19 + ey, 2, 2.5);
  ctx.fillRect(ex + 1.5, -19 + ey, 2, 2.5);

  // Equipped weapon/tool with active swing animation
  const swingP = player.swingTimer > 0 ? 1 - player.swingTimer / player.swingDuration : 0;
  const swingOffset = player.swingTimer > 0 ? Math.sin(swingP * Math.PI) * 1.35 - 0.55 : 0;
  const holdAngle = player.facing + swingOffset;

  ctx.save();
  ctx.translate(0, -6);
  ctx.rotate(holdAngle);
  drawHeldGear(ctx, player.activeItem, time);
  ctx.restore();

  if (player.flash > 0) {
    ctx.fillStyle = `rgba(255, 95, 95, ${player.flash * 0.55})`;
    ctx.beginPath();
    ctx.arc(0, -10, 18, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawHeldGear(ctx, itemId, time) {
  if (itemId === 'spear') {
    ctx.strokeStyle = '#7d5431';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-6, 5);
    ctx.lineTo(30, 5);
    ctx.stroke();
    ctx.fillStyle = '#dce6f0';
    ctx.beginPath();
    ctx.moveTo(28, 1);
    ctx.lineTo(41, 5);
    ctx.lineTo(28, 9);
    ctx.closePath();
    ctx.fill();
  } else if (itemId === 'hatchet') {
    ctx.strokeStyle = '#7d5431';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(2, 6);
    ctx.lineTo(22, 6);
    ctx.stroke();
    ctx.fillStyle = '#9aa8b8';
    ctx.beginPath();
    ctx.moveTo(16, 4);
    ctx.lineTo(24, -4);
    ctx.lineTo(26, 6);
    ctx.closePath();
    ctx.fill();
  } else if (itemId === 'pickaxe') {
    ctx.strokeStyle = '#7d5431';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(2, 6);
    ctx.lineTo(23, 6);
    ctx.stroke();
    ctx.strokeStyle = '#a8c2d8';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(17, 6, 9, -1.1, 1.1);
    ctx.stroke();
  } else if (itemId === 'shortbow') {
    ctx.strokeStyle = '#a87039';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(8, 3, 13, -1.25, 1.25);
    ctx.stroke();
    ctx.strokeStyle = '#e5dcc5';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(12, -9);
    ctx.lineTo(12, 15);
    ctx.stroke();
  } else if (itemId === 'torch') {
    ctx.strokeStyle = '#6b4226';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(4, 6);
    ctx.lineTo(21, 4);
    ctx.stroke();
    const f = Math.sin(time * 18) * 1.8;
    ctx.fillStyle = '#ff7b24';
    ctx.beginPath();
    ctx.arc(23, 3 + f * 0.4, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff2a6';
    ctx.beginPath();
    ctx.arc(23, 3, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawCreature(ctx, c, time, sun) {
  const x = c.x;
  const y = c.y;
  const bob = Math.abs(Math.sin(c.walkPhase)) * 3;
  const flip = Math.cos(c.facing) < 0 ? -1 : 1;

  ctx.save();
  drawShadow(ctx, x, y + 6, c.radius * 0.95, c.radius * 0.48, sun);

  // Telegraph attack indicator BEFORE impact (crucial for readable feel)
  if (c.windup > 0) {
    const p = 1 - c.windup / c.windupMax;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = `rgba(235, 68, 68, ${0.14 + p * 0.28})`;
    ctx.strokeStyle = `rgba(255, 115, 95, ${0.55 + p * 0.4})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, c.radius + (c.type === 'warden' ? 38 : 24) * p, c.facing - 0.85, c.facing + 0.85);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.translate(x, y - bob);
  const cScale = c.type === 'warden' ? 1.24 : 1.18;
  ctx.scale(flip * cScale, cScale);

  if (c.type === 'stag') {
    // Graceful woodland stag with inked silhouette, white tail & branched antlers
    ctx.strokeStyle = '#3c2516';
    ctx.lineWidth = 3.2;
    const st = Math.sin(c.walkPhase) * 4.5;
    ctx.beginPath();
    ctx.moveTo(-9, 1); ctx.lineTo(-11 + st, 12);
    ctx.moveTo(-5, 2); ctx.lineTo(-6 - st, 12);
    ctx.moveTo(6, 2); ctx.lineTo(8 - st, 12);
    ctx.moveTo(10, 1); ctx.lineTo(12 + st, 12);
    ctx.stroke();
    ctx.fillStyle = '#996a46';
    ctx.beginPath();
    ctx.ellipse(0, -4, 15.5, 9.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#241810';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // Pale belly & tail tuft
    ctx.fillStyle = '#e6dcc8';
    ctx.beginPath();
    ctx.ellipse(-15, -6, 3.8, 2.5, -0.4, 0, Math.PI * 2);
    ctx.fill();
    // Neck & head
    ctx.fillStyle = '#a87852';
    ctx.beginPath();
    ctx.moveTo(7, -6); ctx.lineTo(11, -17); ctx.lineTo(19, -15); ctx.lineTo(15, -7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#181a1f';
    ctx.beginPath();
    ctx.arc(14.5, -14.5, 1.4, 0, Math.PI * 2);
    ctx.fill();
    // Antlers
    ctx.strokeStyle = '#e8dbc2';
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(12, -17); ctx.lineTo(9, -29); ctx.lineTo(4, -34);
    ctx.moveTo(10, -24); ctx.lineTo(17, -30);
    ctx.moveTo(12, -20); ctx.lineTo(18, -23);
    ctx.stroke();
  } else if (c.type === 'beetle') {
    // Obsidian carapace with 6 legs and glowing living-ember cracks
    ctx.strokeStyle = '#1a1719';
    ctx.lineWidth = 2.4;
    for (let leg = -1; leg <= 1; leg += 1) {
      ctx.beginPath();
      ctx.moveTo(leg * 7, 2); ctx.lineTo(leg * 10 - 2, 11);
      ctx.moveTo(leg * 7, -6); ctx.lineTo(leg * 10, -13);
      ctx.stroke();
    }
    ctx.fillStyle = '#262228';
    ctx.beginPath();
    ctx.ellipse(0, -3, 15.5, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#111014';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    const glow = 0.72 + 0.28 * Math.sin(time * 7 + c.id);
    ctx.strokeStyle = `rgba(255, 138, 43, ${glow})`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-11, -3); ctx.lineTo(9, -3);
    ctx.moveTo(-2, -11); ctx.lineTo(2, 5);
    ctx.stroke();
    ctx.fillStyle = '#ffe07a';
    ctx.beginPath();
    ctx.arc(11, -5, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (c.type === 'stalker') {
    // Gaunt ink-black shadow predator with bone ribs, claws & luminous cyan eyes
    ctx.fillStyle = '#151928';
    ctx.beginPath();
    ctx.moveTo(-15, 8);
    ctx.quadraticCurveTo(-13, -19, 4, -23);
    ctx.quadraticCurveTo(16, -16, 14, 7);
    ctx.lineTo(6, 3);
    ctx.lineTo(-2, 9);
    ctx.lineTo(-8, 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#475c94';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // Pale rib markings & dorsal quills
    ctx.strokeStyle = '#738fd1';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(-8 + i * 4, -14 - i * 2);
      ctx.lineTo(-16 + i * 3, -24 - i * 2);
      ctx.stroke();
    }
    // Foreclaws reaching forward
    ctx.strokeStyle = '#b4dcff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(11, -4); ctx.lineTo(19, -7);
    ctx.moveTo(11, -1); ctx.lineTo(18, 0);
    ctx.stroke();
    // Glowing pale-cyan eyes
    ctx.fillStyle = '#9ef4ff';
    ctx.beginPath();
    ctx.arc(6, -14, 2.7, 0, Math.PI * 2);
    ctx.arc(10.5, -12, 2.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (c.type === 'hound') {
    // Silver-white Frostfang Hound with inked legs, ice-shard ruff & crimson eyes
    ctx.strokeStyle = '#334857';
    ctx.lineWidth = 3;
    const st = Math.sin(c.walkPhase) * 5;
    ctx.beginPath();
    ctx.moveTo(-9, 2); ctx.lineTo(-12 + st, 11);
    ctx.moveTo(8, 2); ctx.lineTo(11 - st, 11);
    ctx.stroke();
    ctx.fillStyle = '#bfd9e8';
    ctx.beginPath();
    ctx.ellipse(0, -4, 15.5, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1b2733';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // Crystalline frost ruff & tail
    ctx.fillStyle = '#6ec6eb';
    ctx.beginPath();
    ctx.moveTo(1, -13); ctx.lineTo(8, -23); ctx.lineTo(13, -11);
    ctx.lineTo(-4, -13); ctx.lineTo(-13, -21); ctx.lineTo(-11, -7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Snout, fangs & glowing crimson eye
    ctx.fillStyle = '#e3f1f9';
    ctx.beginPath();
    ctx.ellipse(13, -8, 7.5, 4.8, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff595e';
    ctx.beginPath();
    ctx.arc(13.5, -9.5, 2.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (c.type === 'warden') {
    // Towering Mire Warden: gnarled bark hulk, hanging moss, timber club, stag-skull mask & jade rune
    ctx.fillStyle = '#23362c';
    ctx.beginPath();
    ctx.moveTo(-25, 13);
    ctx.lineTo(-28, -26);
    ctx.lineTo(0, -44);
    ctx.lineTo(26, -24);
    ctx.lineTo(23, 13);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#0e1712';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    // Bark fissures & glowing chest rune
    ctx.strokeStyle = '#477a58';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-12, -16); ctx.lineTo(-14, 8);
    ctx.moveTo(12, -16); ctx.lineTo(14, 8);
    ctx.stroke();
    ctx.strokeStyle = '#5ef2a0';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, -10); ctx.lineTo(-6, -2); ctx.lineTo(6, -2); ctx.lineTo(0, 6);
    ctx.stroke();
    // Moss shoulder pads & heavy root club
    ctx.fillStyle = '#4b825d';
    ctx.beginPath();
    ctx.ellipse(-15, -24, 13, 8.5, -0.3, 0, Math.PI * 2);
    ctx.ellipse(15, -22, 13, 8.5, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#142419';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#5c3c24';
    ctx.beginPath();
    ctx.roundRect(18, -16, 10, 28, 3);
    ctx.fill();
    ctx.stroke();
    // Bone stag-skull mask & antlers
    ctx.fillStyle = '#ece3cc';
    ctx.beginPath();
    ctx.moveTo(-10, -31);
    ctx.lineTo(11, -31);
    ctx.lineTo(7, -15);
    ctx.lineTo(-6, -15);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#1b1a16';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.strokeStyle = '#dfd0b4';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(-7, -31); ctx.lineTo(-21, -50);
    ctx.moveTo(-14, -40); ctx.lineTo(-8, -48);
    ctx.moveTo(8, -31); ctx.lineTo(22, -50);
    ctx.moveTo(15, -40); ctx.lineTo(9, -48);
    ctx.stroke();
    // Glowing jade eyes
    ctx.fillStyle = '#5ef2a0';
    ctx.beginPath();
    ctx.arc(-2, -23, 3, 0, Math.PI * 2);
    ctx.arc(5, -23, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  if (c.flash > 0) {
    ctx.fillStyle = `rgba(255, 248, 220, ${c.flash * 0.65})`;
    ctx.beginPath();
    ctx.arc(0, -10, c.radius + 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Enemy HP bar when wounded or boss
  if (c.hp < c.maxHp || c.type === 'warden') {
    const w = c.type === 'warden' ? 54 : 34;
    drawMiniBar(ctx, x, y - c.radius - 22, w, c.hp / c.maxHp, c.hostile ? '#e64949' : '#6ee7a8');
  }
}

export function drawMiniBar(ctx, cx, y, width, ratio, color) {
  const r = Math.max(0, Math.min(1, ratio));
  ctx.fillStyle = 'rgba(10, 12, 16, 0.78)';
  ctx.fillRect(cx - width * 0.5 - 1, y - 1, width + 2, 6);
  ctx.fillStyle = color;
  ctx.fillRect(cx - width * 0.5, y, width * r, 4);
}

export function drawItemIcon(ctx, itemId, cx, cy, size = 24) {
  const s = size * 0.5;
  ctx.save();
  ctx.translate(cx, cy);
  switch (itemId) {
    case 'timber':
      ctx.fillStyle = '#8c572d';
      ctx.fillRect(-s * 0.75, -s * 0.32, s * 1.5, s * 0.64);
      ctx.fillStyle = '#c49160';
      ctx.beginPath();
      ctx.arc(s * 0.68, 0, s * 0.32, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'stone':
      ctx.fillStyle = '#7e8a97';
      ctx.beginPath();
      ctx.moveTo(-s * 0.7, s * 0.35);
      ctx.lineTo(-s * 0.4, -s * 0.6);
      ctx.lineTo(s * 0.5, -s * 0.45);
      ctx.lineTo(s * 0.7, s * 0.4);
      ctx.closePath();
      ctx.fill();
      break;
    case 'flint':
      ctx.fillStyle = '#4f5d6b';
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.8);
      ctx.lineTo(s * 0.55, s * 0.45);
      ctx.lineTo(-s * 0.5, s * 0.6);
      ctx.closePath();
      ctx.fill();
      break;
    case 'iron':
      ctx.fillStyle = '#5c6470';
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.68, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e08e58';
      ctx.fillRect(-s * 0.35, -s * 0.35, s * 0.35, s * 0.35);
      ctx.fillRect(s * 0.05, 0, s * 0.35, s * 0.3);
      break;
    case 'fiber':
      ctx.strokeStyle = '#79b064';
      ctx.lineWidth = Math.max(2, size * 0.1);
      ctx.beginPath();
      ctx.moveTo(-s * 0.5, s * 0.6); ctx.quadraticCurveTo(0, -s * 0.2, s * 0.5, -s * 0.6);
      ctx.moveTo(-s * 0.2, s * 0.6); ctx.quadraticCurveTo(s * 0.2, 0, s * 0.6, -s * 0.2);
      ctx.stroke();
      break;
    case 'resin':
      ctx.fillStyle = '#f2a42e';
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.75);
      ctx.quadraticCurveTo(s * 0.65, 0, 0, s * 0.72);
      ctx.quadraticCurveTo(-s * 0.65, 0, 0, -s * 0.75);
      ctx.fill();
      ctx.fillStyle = '#ffe599';
      ctx.beginPath();
      ctx.arc(-s * 0.15, -s * 0.1, s * 0.18, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'berry':
      ctx.fillStyle = '#d9386b';
      ctx.beginPath();
      ctx.arc(-s * 0.25, s * 0.1, s * 0.35, 0, Math.PI * 2);
      ctx.arc(s * 0.25, s * 0.15, s * 0.34, 0, Math.PI * 2);
      ctx.arc(0, -s * 0.25, s * 0.34, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'venison':
    case 'roasted_meat':
      ctx.fillStyle = itemId === 'roasted_meat' ? '#b85c28' : '#c44242';
      ctx.beginPath();
      ctx.ellipse(-s * 0.1, 0, s * 0.65, s * 0.45, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#efe5d0';
      ctx.fillRect(s * 0.35, -s * 0.15, s * 0.45, s * 0.26);
      break;
    case 'hearth_stew':
      ctx.fillStyle = '#5c4028';
      ctx.beginPath();
      ctx.arc(0, s * 0.1, s * 0.68, 0, Math.PI);
      ctx.fill();
      ctx.fillStyle = '#f2a944';
      ctx.beginPath();
      ctx.ellipse(0, s * 0.1, s * 0.64, s * 0.26, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'salve':
      ctx.fillStyle = '#4ab875';
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.58, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e8fff0';
      ctx.fillRect(-s * 0.14, -s * 0.38, s * 0.28, s * 0.76);
      ctx.fillRect(-s * 0.38, -s * 0.14, s * 0.76, s * 0.28);
      break;
    case 'pelt':
      ctx.fillStyle = '#9c7354';
      ctx.beginPath();
      ctx.roundRect(-s * 0.6, -s * 0.55, s * 1.2, s * 1.1, 4);
      ctx.fill();
      ctx.fillStyle = '#c9a685';
      ctx.fillRect(-s * 0.35, -s * 0.3, s * 0.7, s * 0.6);
      break;
    case 'ember_core':
      ctx.fillStyle = '#ff6d24';
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.32, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'hatchet':
      ctx.strokeStyle = '#9c683b';
      ctx.lineWidth = Math.max(2.4, size * 0.11);
      ctx.beginPath(); ctx.moveTo(-s * 0.6, s * 0.65); ctx.lineTo(s * 0.45, -s * 0.45); ctx.stroke();
      ctx.fillStyle = '#b8c4d1';
      ctx.beginPath(); ctx.moveTo(s * 0.1, -s * 0.65); ctx.lineTo(s * 0.72, -s * 0.1); ctx.lineTo(s * 0.2, s * 0.05); ctx.closePath(); ctx.fill();
      break;
    case 'pickaxe':
      ctx.strokeStyle = '#9c683b';
      ctx.lineWidth = Math.max(2.4, size * 0.11);
      ctx.beginPath(); ctx.moveTo(-s * 0.6, s * 0.65); ctx.lineTo(s * 0.45, -s * 0.45); ctx.stroke();
      ctx.strokeStyle = '#a3c4dc';
      ctx.lineWidth = Math.max(2.6, size * 0.13);
      ctx.beginPath(); ctx.arc(s * 0.15, -s * 0.15, s * 0.62, -1.6, 0.2); ctx.stroke();
      break;
    case 'spear':
      ctx.strokeStyle = '#9c683b';
      ctx.lineWidth = Math.max(2.2, size * 0.1);
      ctx.beginPath(); ctx.moveTo(-s * 0.72, s * 0.72); ctx.lineTo(s * 0.38, -s * 0.38); ctx.stroke();
      ctx.fillStyle = '#e5eff7';
      ctx.beginPath(); ctx.moveTo(s * 0.78, -s * 0.78); ctx.lineTo(s * 0.18, -s * 0.42); ctx.lineTo(s * 0.42, -s * 0.18); ctx.closePath(); ctx.fill();
      break;
    case 'shortbow':
      ctx.strokeStyle = '#c48745';
      ctx.lineWidth = Math.max(2.4, size * 0.11);
      ctx.beginPath(); ctx.arc(-s * 0.15, 0, s * 0.68, -1.25, 1.25); ctx.stroke();
      ctx.strokeStyle = '#e5dcc5';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(s * 0.12, -s * 0.62); ctx.lineTo(s * 0.12, s * 0.62); ctx.stroke();
      break;
    case 'arrow':
      ctx.strokeStyle = '#d4b483';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-s * 0.6, s * 0.6); ctx.lineTo(s * 0.55, -s * 0.55); ctx.stroke();
      ctx.fillStyle = '#dce6f0';
      ctx.beginPath(); ctx.moveTo(s * 0.7, -s * 0.7); ctx.lineTo(s * 0.25, -s * 0.5); ctx.lineTo(s * 0.5, -s * 0.25); ctx.closePath(); ctx.fill();
      break;
    case 'torch':
      ctx.strokeStyle = '#7d4f2a';
      ctx.lineWidth = Math.max(2.8, size * 0.14);
      ctx.beginPath(); ctx.moveTo(-s * 0.4, s * 0.7); ctx.lineTo(s * 0.15, -s * 0.1); ctx.stroke();
      ctx.fillStyle = '#ff8c2b';
      ctx.beginPath(); ctx.arc(s * 0.22, -s * 0.35, s * 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff2a6';
      ctx.beginPath(); ctx.arc(s * 0.22, -s * 0.35, s * 0.2, 0, Math.PI * 2); ctx.fill();
      break;
    case 'cloak':
      ctx.fillStyle = '#825c46';
      ctx.beginPath();
      ctx.moveTo(-s * 0.65, s * 0.65);
      ctx.lineTo(-s * 0.45, -s * 0.55);
      ctx.lineTo(s * 0.45, -s * 0.55);
      ctx.lineTo(s * 0.65, s * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#d8c3a5';
      ctx.fillRect(-s * 0.45, -s * 0.58, s * 0.9, s * 0.25);
      break;
    default:
      ctx.fillStyle = '#c5b89e';
      ctx.beginPath(); ctx.arc(0, 0, s * 0.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
