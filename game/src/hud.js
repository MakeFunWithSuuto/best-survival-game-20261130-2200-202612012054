// World-styled wrought-iron, brass, and parchment HUD:
// 4 survival vitals, sun/moon dial clock, weather, minimap, off-screen threat indicators,
// 8-slot hotbar, resource strip, interactive craft/build drawer, and title/end overlays.

import { BIOMES, DAY_CYCLE, GAME_SUBTITLE, GAME_TITLE, PALETTE, VIEW_HEIGHT, VIEW_WIDTH, WEATHER, WORLD } from './config.js';
import { canCraftRecipe, hasIngredients } from './craft.js';
import { getAmbientTemperature, getPhase, isNight } from './daynight.js';
import { BUILD_ORDER, CRAFT_RECIPES, ITEMS, STRUCTURES } from './items.js';
import { drawItemIcon } from './sprites.js';

function drawBrassPanel(ctx, x, y, w, h, radius = 8) {
  ctx.save();
  ctx.fillStyle = PALETTE.panelBg;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelBorder;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Subtle inner brass bevel
  ctx.strokeStyle = PALETTE.panelBorderDim;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 3, w - 6, h - 6, Math.max(2, radius - 2));
  ctx.stroke();
  ctx.restore();
}

export function renderHud(ctx, state) {
  const { screen, world, player, creatures, dayNight, cam, ui } = state;
  ui.hitRegions = [];

  if (screen === 'title') {
    renderTitleOverlay(ctx, ui);
    return;
  }

  // 1. Off-screen threat warning indicators (camera reads danger before it arrives)
  renderThreatIndicators(ctx, creatures, player, cam);

  // 2. Top-left Vitals & Status card
  renderVitalsPanel(ctx, player, world);

  // 3. Top-right Day/Night Dial, Weather, Minimap & Current Survival Objective
  renderClockAndMinimap(ctx, world, player, creatures, dayNight);

  // 4. Bottom Resource Strip + 8-slot Hotbar + Controls ribbon
  renderHotbarAndResources(ctx, player, ui, state.buildMode);

  // 5. Craft / Build Drawer (when open)
  if (ui.panel === 'craft') renderCraftDrawer(ctx, player, world, ui);
  else if (ui.panel === 'build') renderBuildDrawer(ctx, player, world, ui, state.buildMode);

  // 6. Status banner toast (e.g. Dusk Warning / Night Survived)
  if (ui.bannerTimer > 0 && ui.bannerText) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, ui.bannerTimer);
    drawBrassPanel(ctx, VIEW_WIDTH * 0.5 - 210, 18, 420, 42, 8);
    ctx.font = 'bold 16px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.amber;
    ctx.fillText(ui.bannerText, VIEW_WIDTH * 0.5, 45);
    ctx.restore();
  }

  // 7. Pause / Game Over / Victory overlays
  if (screen === 'paused') renderEndOrPauseOverlay(ctx, 'PAUSED', 'The fire crackles softly in the dark.', 'Resume [P]', player, dayNight, ui);
  else if (screen === 'gameover') renderEndOrPauseOverlay(ctx, 'THE FROST CLAIMED YOU', `Survived ${dayNight.day} day(s) • Built ${player.stats.built} • Slain ${player.stats.slain}`, 'Survive Again [Enter]', player, dayNight, ui);
  else if (screen === 'victory') renderEndOrPauseOverlay(ctx, 'DAWN BEACON LIT', `You endured the Long Frost across ${dayNight.day} days!`, 'Play Endless / Restart [Enter]', player, dayNight, ui);
}

function renderThreatIndicators(ctx, creatures, player, cam) {
  const pad = 42;
  for (let i = 0; i < creatures.length; i += 1) {
    const c = creatures[i];
    if (!c.hostile || c.hp <= 0) continue;
    const dist = Math.hypot(c.x - player.x, c.y - player.y);
    if (dist > 780) continue;
    const sx = c.x - cam.x;
    const sy = c.y - cam.y;
    const onScreen = sx > 24 && sx < VIEW_WIDTH - 24 && sy > 24 && sy < VIEW_HEIGHT - 24;
    if (onScreen) continue;

    const ang = Math.atan2(sy - VIEW_HEIGHT * 0.5, sx - VIEW_WIDTH * 0.5);
    const ix = Math.max(pad, Math.min(VIEW_WIDTH - pad, VIEW_WIDTH * 0.5 + Math.cos(ang) * (VIEW_WIDTH * 0.45)));
    const iy = Math.max(pad + 45, Math.min(VIEW_HEIGHT - pad - 80, VIEW_HEIGHT * 0.5 + Math.sin(ang) * (VIEW_HEIGHT * 0.42)));

    ctx.save();
    ctx.translate(ix, iy);
    ctx.rotate(ang);
    ctx.fillStyle = c.type === 'warden' ? 'rgba(94, 242, 160, 0.92)' : 'rgba(232, 68, 68, 0.92)';
    ctx.strokeStyle = '#12141a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.lineTo(-9, -9);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-9, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.font = 'bold 11px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff9988';
    ctx.fillText(`${Math.round(dist / 24)}m`, ix, iy + 22);
  }
}

function renderVitalsPanel(ctx, player, world) {
  drawBrassPanel(ctx, 16, 16, 258, 128, 10);

  const bars = [
    { label: 'HEALTH', val: player.health, max: player.maxHealth, col: '#d94848', colHi: '#f07167' },
    { label: 'HUNGER', val: player.hunger, max: player.maxHunger, col: '#d9822b', colHi: '#f5b041' },
    { label: 'WARMTH', val: player.warmth, max: player.maxWarmth, col: player.warmth < 25 ? '#5cb8e6' : '#e67e35', colHi: player.warmth < 25 ? '#9ce0ff' : '#ffb85c' },
    { label: 'STAMINA', val: player.stamina, max: player.maxStamina, col: '#48a868', colHi: '#7ee09b' },
  ];

  for (let i = 0; i < bars.length; i += 1) {
    const b = bars[i];
    const y = 30 + i * 24;
    ctx.font = 'bold 11px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.parchment;
    ctx.fillText(b.label, 28, y + 10);

    const bx = 98;
    const bw = 130;
    ctx.fillStyle = '#0f1217';
    ctx.fillRect(bx, y, bw, 13);
    const ratio = Math.max(0, Math.min(1, b.val / b.max));
    const grad = ctx.createLinearGradient(bx, y, bx, y + 13);
    grad.addColorStop(0, b.colHi);
    grad.addColorStop(1, b.col);
    ctx.fillStyle = grad;
    ctx.fillRect(bx + 1, y + 1, (bw - 2) * ratio, 11);
    ctx.strokeStyle = 'rgba(184, 148, 86, 0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx, y, bw, 13);

    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.parchment;
    ctx.fillText(`${Math.ceil(b.val)}`, 262, y + 10);
  }

  // Condition & Gear badges below vitals
  const badges = [];
  if (player.nearFire) badges.push({ text: 'HEARTH WARM', col: '#ffae42' });
  if (player.freezing) badges.push({ text: 'FREEZING!', col: '#74c7ec' });
  if (player.starving) badges.push({ text: 'STARVING!', col: '#ff6b6b' });
  if (player.equippedArmor) badges.push({ text: 'PELT CLOAK', col: '#c4a484' });

  let bx = 16;
  for (const bg of badges) {
    ctx.font = 'bold 11px Georgia, serif';
    const w = ctx.measureText(bg.text).width + 18;
    drawBrassPanel(ctx, bx, 150, w, 24, 6);
    ctx.fillStyle = bg.col;
    ctx.textAlign = 'left';
    ctx.fillText(bg.text, bx + 9, 166);
    bx += w + 6;
  }

  // Compact objective tag reflecting true camp progression
  const litFires = world.structures.filter((s) => (s.type === 'campfire' || s.type === 'brazier') && s.fuel > 0).length;
  const hasBench = world.structures.some((s) => s.type === 'workbench');
  const hasBeacon = world.structures.some((s) => s.type === 'beacon');
  const objective =
    hasBeacon ? 'Defend the Dawn Beacon Until Sunrise!' :
    litFires === 0 ? 'Relight Hearth [F] or Build Campfire [B]' :
    !hasBench ? 'Gather Timber & Stone -> Build Craft Bench [B]' :
    (player.inventory.ember_core || 0) < 2 ? 'Hunt Cinder Beetles or Rune Cairns for Ember Cores' :
    'Build the Dawn Beacon [B] to conquer the Frost!';

  const goalY = badges.length > 0 ? 180 : 152;
  ctx.font = 'bold 11px Georgia, serif';
  const goalW = Math.max(258, Math.ceil(ctx.measureText(objective).width) + 72);
  drawBrassPanel(ctx, 16, goalY, goalW, 28, 6);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.amber;
  ctx.fillText('GOAL:', 26, goalY + 18);
  ctx.fillStyle = PALETTE.parchment;
  ctx.fillText(objective, 66, goalY + 18);
}

function renderClockAndMinimap(ctx, world, player, creatures, dayNight) {
  const px = VIEW_WIDTH - 234;
  drawBrassPanel(ctx, px, 16, 218, 72, 10);

  // Sun & Moon arc dial
  const dialX = px + 38;
  const dialY = 56;
  ctx.save();
  ctx.strokeStyle = PALETTE.panelBorder;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(dialX, dialY, 22, Math.PI, 0);
  ctx.stroke();
  const angle = Math.PI + dayNight.timeOfDay * Math.PI * 2;
  const orbX = dialX + Math.cos(angle) * 18;
  const orbY = dialY + Math.sin(angle) * 18;
  const night = isNight(dayNight);
  ctx.fillStyle = night ? '#b8d8ff' : '#ffd15c';
  ctx.beginPath();
  ctx.arc(orbX, Math.min(dialY, orbY), 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const phase = getPhase(dayNight);
  const weatherNames = {
    [WEATHER.CLEAR]: 'Clear Skies',
    [WEATHER.MIST]: 'Boreal Mist',
    [WEATHER.SNOWFALL]: 'Snowfall',
    [WEATHER.BLOOD_GALE]: 'Blood Gale',
  };
  const temp = getAmbientTemperature(dayNight);

  ctx.textAlign = 'left';
  ctx.font = 'bold 14px Georgia, serif';
  ctx.fillStyle = night ? '#9cc4ff' : PALETTE.amber;
  ctx.fillText(`DAY ${dayNight.day}  •  ${phase}`, px + 72, 41);
  ctx.font = '12px Georgia, serif';
  ctx.fillStyle = PALETTE.parchmentMuted;
  ctx.fillText(`${weatherNames[dayNight.weather]}  •  ${temp}°C`, px + 72, 62);

  // Minimap card right beneath clock
  const mapSize = 114;
  const mx = VIEW_WIDTH - mapSize - 16;
  const my = 96;
  drawBrassPanel(ctx, mx - 4, my - 4, mapSize + 8, mapSize + 8, 8);

  const range = 920; // world radius shown on minimap
  const scale = mapSize / (range * 2);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(mx, my, mapSize, mapSize, 5);
  ctx.clip();
  ctx.fillStyle = '#23342c';
  ctx.fillRect(mx, my, mapSize, mapSize);

  // Sample terrain biomes onto minimap
  const step = 3;
  for (let r = 0; r < world.rows; r += step) {
    for (let c = 0; c < world.cols; c += step) {
      const wx = c * WORLD.tileSize;
      const wy = r * WORLD.tileSize;
      const sx = mx + mapSize * 0.5 + (wx - player.x) * scale;
      const sy = my + mapSize * 0.5 + (wy - player.y) * scale;
      if (sx < mx - 10 || sx > mx + mapSize + 10 || sy < my - 10 || sy > my + mapSize + 10) continue;
      const b = world.tiles[r * world.cols + c];
      ctx.fillStyle =
        b === BIOMES.WATER ? '#1c3e52' :
        b === BIOMES.BASALT_RIDGE ? '#555c66' :
        b === BIOMES.WHISPERING_BOG ? '#344c42' :
        b === BIOMES.FROST_SHORE ? '#69808f' : '#3a5438';
      ctx.fillRect(sx, sy, step * WORLD.tileSize * scale + 1, step * WORLD.tileSize * scale + 1);
    }
  }

  // Structures on minimap (warm orange dots)
  for (let i = 0; i < world.structures.length; i += 1) {
    const s = world.structures[i];
    const sx = mx + mapSize * 0.5 + (s.x - player.x) * scale;
    const sy = my + mapSize * 0.5 + (s.y - player.y) * scale;
    ctx.fillStyle = (s.type === 'campfire' || s.type === 'brazier' || s.type === 'beacon') ? '#ffae38' : '#d6c19c';
    ctx.fillRect(sx - 2, sy - 2, 4, 4);
  }

  // Creatures on minimap (red dots for threats, green for stags)
  for (let i = 0; i < creatures.length; i += 1) {
    const c = creatures[i];
    const sx = mx + mapSize * 0.5 + (c.x - player.x) * scale;
    const sy = my + mapSize * 0.5 + (c.y - player.y) * scale;
    ctx.fillStyle = c.hostile ? '#ff5252' : '#7ee09b';
    ctx.beginPath();
    ctx.arc(sx, sy, c.type === 'warden' ? 3.5 : 2.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Player marker in center
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(mx + mapSize * 0.5, my + mapSize * 0.5, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function renderHotbarAndResources(ctx, player, ui, buildMode) {
  // Compact resource strip just above hotbar so gathered supplies are always visible
  const resIds = ['timber', 'stone', 'flint', 'iron', 'fiber', 'resin', 'pelt', 'arrow', 'ember_core'];
  const stripW = resIds.length * 64 + 16;
  const stripX = (VIEW_WIDTH - stripW) * 0.5;
  const stripY = VIEW_HEIGHT - 127;
  drawBrassPanel(ctx, stripX, stripY, stripW, 30, 7);

  for (let i = 0; i < resIds.length; i += 1) {
    const id = resIds[i];
    const rx = stripX + 18 + i * 64;
    drawItemIcon(ctx, id, rx + 4, stripY + 15, 16);
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'left';
    const qty = player.inventory[id] || 0;
    ctx.fillStyle = qty > 0 ? PALETTE.parchment : 'rgba(197, 184, 158, 0.35)';
    ctx.fillText(`${qty}`, rx + 18, stripY + 19);
  }

  // 8-slot hotbar + Craft & Build action buttons
  const slotSize = 54;
  const gap = 7;
  const totalSlotsW = player.hotbar.length * slotSize + (player.hotbar.length - 1) * gap;
  const barW = totalSlotsW + 216;
  const barX = (VIEW_WIDTH - barW) * 0.5;
  const barY = VIEW_HEIGHT - 89;
  drawBrassPanel(ctx, barX, barY, barW, 68, 10);

  for (let i = 0; i < player.hotbar.length; i += 1) {
    const sx = barX + 12 + i * (slotSize + gap);
    const sy = barY + 7;
    const itemId = player.hotbar[i];
    const qty = player.inventory[itemId] || 0;
    const selected = player.selectedSlot === i && !buildMode;

    ctx.fillStyle = selected ? 'rgba(245, 166, 59, 0.24)' : 'rgba(10, 12, 16, 0.72)';
    ctx.beginPath();
    ctx.roundRect(sx, sy, slotSize, slotSize, 6);
    ctx.fill();
    ctx.strokeStyle = selected ? PALETTE.amber : 'rgba(184, 148, 86, 0.38)';
    ctx.lineWidth = selected ? 2.2 : 1.1;
    ctx.stroke();

    if (itemId && qty > 0) {
      drawItemIcon(ctx, itemId, sx + slotSize * 0.5, sy + slotSize * 0.48, 28);
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'right';
      ctx.fillStyle = PALETTE.parchment;
      ctx.fillText(`${qty}`, sx + slotSize - 5, sy + slotSize - 5);
    } else if (itemId) {
      ctx.globalAlpha = 0.25;
      drawItemIcon(ctx, itemId, sx + slotSize * 0.5, sy + slotSize * 0.48, 24);
      ctx.globalAlpha = 1;
    }

    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.parchmentMuted;
    ctx.fillText(`${i + 1}`, sx + 5, sy + 12);

    ui.hitRegions.push({ x: sx, y: sy, w: slotSize, h: slotSize, action: 'slot', value: i });
  }

  // Craft [C] & Build [B] tactile brass buttons
  const btnX = barX + 18 + totalSlotsW;
  const buttons = [
    { label: 'CRAFT [C]', action: 'panel', value: 'craft', active: ui.panel === 'craft' },
    { label: 'BUILD [B]', action: 'panel', value: 'build', active: ui.panel === 'build' || Boolean(buildMode) },
  ];
  for (let i = 0; i < buttons.length; i += 1) {
    const b = buttons[i];
    const bx = btnX + i * 95;
    const by = barY + 12;
    ctx.fillStyle = b.active ? 'rgba(245, 166, 59, 0.32)' : 'rgba(30, 35, 45, 0.85)';
    ctx.beginPath();
    ctx.roundRect(bx, by, 88, 44, 7);
    ctx.fill();
    ctx.strokeStyle = b.active ? PALETTE.amber : PALETTE.panelBorder;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.font = 'bold 12px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.parchment;
    ctx.fillText(b.label, bx + 44, by + 26);
    ui.hitRegions.push({ x: bx, y: by, w: 88, h: 44, action: b.action, value: b.value });
  }

  // Bottom control strip with readable dark pill backdrop
  const hintText = 'WASD Move  •  LMB Gather / Strike / Place  •  Space / RMB Dodge  •  F Eat / Stoke Fire  •  R Repair Wall  •  1-8 Gear';
  ctx.font = 'bold 11.5px Georgia, serif';
  ctx.textAlign = 'center';
  const hintW = ctx.measureText(hintText).width + 26;
  ctx.fillStyle = 'rgba(12, 15, 20, 0.84)';
  ctx.beginPath();
  ctx.roundRect(VIEW_WIDTH * 0.5 - hintW * 0.5, VIEW_HEIGHT - 19, hintW, 18, 5);
  ctx.fill();
  ctx.fillStyle = 'rgba(241, 231, 210, 0.94)';
  ctx.fillText(hintText, VIEW_WIDTH * 0.5, VIEW_HEIGHT - 6);
}

function renderCraftDrawer(ctx, player, world, ui) {
  const x = 16;
  const y = 218;
  const w = 314;
  const h = 368;
  drawBrassPanel(ctx, x, y, w, h, 10);

  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.amber;
  ctx.fillText('CRAFTING & HEARTH COOKING', x + 14, y + 26);

  const rowH = 31;
  for (let i = 0; i < CRAFT_RECIPES.length; i += 1) {
    const rec = CRAFT_RECIPES[i];
    const ry = y + 38 + i * (rowH + 1);
    const check = canCraftRecipe(player, world, rec);
    const item = ITEMS[rec.out];

    ctx.fillStyle = check.ok ? 'rgba(94, 201, 133, 0.14)' : 'rgba(255, 255, 255, 0.03)';
    ctx.beginPath();
    ctx.roundRect(x + 10, ry, w - 20, rowH - 2, 5);
    ctx.fill();
    ctx.strokeStyle = check.ok ? 'rgba(94, 201, 133, 0.55)' : 'rgba(184, 148, 86, 0.2)';
    ctx.lineWidth = 1;
    ctx.stroke();

    drawItemIcon(ctx, rec.out, x + 26, ry + 14, 18);
    ctx.font = 'bold 12px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = check.ok ? PALETTE.parchment : PALETTE.parchmentMuted;
    ctx.fillText(rec.qty > 1 ? `${item.name} x${rec.qty}` : item.name, x + 42, ry + 18);

    const costText = Object.entries(rec.cost).map(([k, v]) => `${v} ${k.slice(0, 3).toUpperCase()}`).join(' ');
    ctx.font = '10px monospace';
    ctx.textAlign = 'right';
    ctx.fillStyle = check.ok ? '#a8f0c0' : '#d19b7a';
    ctx.fillText(rec.station ? `${costText} [${rec.station === 'campfire' ? 'FIRE' : 'BENCH'}]` : costText, x + w - 16, ry + 18);

    ui.hitRegions.push({ x: x + 10, y: ry, w: w - 20, h: rowH - 2, action: 'craft', value: rec.id });
  }
}

function renderBuildDrawer(ctx, player, world, ui, buildMode) {
  const x = 16;
  const y = 218;
  const w = 314;
  const h = 344;
  drawBrassPanel(ctx, x, y, w, h, 10);

  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.amber;
  ctx.fillText('CAMP STRUCTURES [CLICK TO PLACE]', x + 14, y + 26);

  const rowH = 36;
  for (let i = 0; i < BUILD_ORDER.length; i += 1) {
    const id = BUILD_ORDER[i];
    const def = STRUCTURES[id];
    const ry = y + 38 + i * (rowH + 1);
    const affordable = hasIngredients(player.inventory, def.cost);
    const active = buildMode === id;

    ctx.fillStyle = active ? 'rgba(245, 166, 59, 0.28)' : affordable ? 'rgba(94, 201, 133, 0.12)' : 'rgba(255, 255, 255, 0.03)';
    ctx.beginPath();
    ctx.roundRect(x + 10, ry, w - 20, rowH - 2, 5);
    ctx.fill();
    ctx.strokeStyle = active ? PALETTE.amber : affordable ? 'rgba(94, 201, 133, 0.5)' : 'rgba(184, 148, 86, 0.2)';
    ctx.lineWidth = active ? 1.8 : 1;
    ctx.stroke();

    ctx.font = 'bold 12px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = affordable ? PALETTE.parchment : PALETTE.parchmentMuted;
    ctx.fillText(def.name, x + 20, ry + 15);

    ctx.font = '10px Georgia, serif';
    ctx.fillStyle = PALETTE.parchmentMuted;
    ctx.fillText(def.desc, x + 20, ry + 29);

    const costText = Object.entries(def.cost).map(([k, v]) => `${v} ${k.slice(0, 3).toUpperCase()}`).join(' ');
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'right';
    ctx.fillStyle = affordable ? '#a8f0c0' : '#d19b7a';
    ctx.fillText(costText, x + w - 16, ry + 15);

    ui.hitRegions.push({ x: x + 10, y: ry, w: w - 20, h: rowH - 2, action: 'build_select', value: id });
  }
}

function renderTitleOverlay(ctx, ui) {
  ctx.save();
  ctx.fillStyle = 'rgba(8, 11, 16, 0.48)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  const cx = VIEW_WIDTH * 0.5;
  const cy = VIEW_HEIGHT * 0.5;
  drawBrassPanel(ctx, cx - 280, cy - 170, 560, 340, 14);

  ctx.textAlign = 'center';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillStyle = PALETTE.amber;
  ctx.fillText(GAME_TITLE, cx, cy - 88);

  ctx.font = 'italic 18px Georgia, serif';
  ctx.fillStyle = PALETTE.parchment;
  ctx.fillText(GAME_SUBTITLE, cx, cy - 52);

  ctx.font = '14px Georgia, serif';
  ctx.fillStyle = PALETTE.parchmentMuted;
  ctx.fillText('Gather timber, basalt, iron & venison before sunset.', cx, cy - 10);
  ctx.fillText('Keep your Stone Hearth stoked, fortify with walls & snares,', cx, cy + 14);
  ctx.fillText('and endure the Stalkers, Frostfang Hounds & Mire Wardens.', cx, cy + 38);

  // Start button
  const bx = cx - 120;
  const by = cy + 72;
  ctx.fillStyle = '#c97a2b';
  ctx.beginPath();
  ctx.roundRect(bx, by, 240, 52, 8);
  ctx.fill();
  ctx.strokeStyle = '#ffd98a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.font = 'bold 18px Georgia, serif';
  ctx.fillStyle = '#15120e';
  ctx.fillText('ENTER THE VALLEY [ENTER]', cx, by + 32);
  ui.hitRegions.push({ x: bx, y: by, w: 240, h: 52, action: 'start', value: true });

  ctx.font = '12px Georgia, serif';
  ctx.fillStyle = PALETTE.parchmentMuted;
  ctx.fillText('WASD Move • Click Gather/Attack • Space Dodge • C Craft • B Build • F Eat/Fuel', cx, cy + 150);
  ctx.restore();
}

function renderEndOrPauseOverlay(ctx, heading, sub, btnLabel, player, dayNight, ui) {
  ctx.save();
  ctx.fillStyle = 'rgba(8, 10, 15, 0.62)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  const cx = VIEW_WIDTH * 0.5;
  const cy = VIEW_HEIGHT * 0.5;
  drawBrassPanel(ctx, cx - 240, cy - 135, 480, 270, 12);

  ctx.textAlign = 'center';
  ctx.font = 'bold 32px Georgia, serif';
  ctx.fillStyle = heading === 'DAWN BEACON LIT' ? PALETTE.jade : heading === 'PAUSED' ? PALETTE.amber : PALETTE.crimson;
  ctx.fillText(heading, cx, cy - 68);

  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = PALETTE.parchment;
  ctx.fillText(sub, cx, cy - 30);

  ctx.font = '13px monospace';
  ctx.fillStyle = PALETTE.parchmentMuted;
  ctx.fillText(`DAY ${dayNight.day}  |  GATHERED ${player.stats.gathered}  |  CRAFTED ${player.stats.crafted}  |  BUILT ${player.stats.built}  |  SLAIN ${player.stats.slain}`, cx, cy + 8);

  const bx = cx - 125;
  const by = cy + 44;
  ctx.fillStyle = '#c97a2b';
  ctx.beginPath();
  ctx.roundRect(bx, by, 250, 48, 8);
  ctx.fill();
  ctx.strokeStyle = '#ffd98a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillStyle = '#15120e';
  ctx.fillText(btnLabel, cx, by + 30);
  ui.hitRegions.push({ x: bx, y: by, w: 250, h: 48, action: heading === 'PAUSED' ? 'resume' : 'restart', value: true });
  ctx.restore();
}
