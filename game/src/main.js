// Main entry point: fixed-timestep 60 Hz survival loop, state transitions,
// UI click routing, title-screen live vista, and ?shot= deterministic capture hook.

import { DAY_CYCLE, STEP, VIEW_HEIGHT, VIEW_WIDTH, WEATHER } from './config.js';
import { createAudioEngine } from './audio.js';
import { attachCombatHelpers, createCombatState, performPlayerStrike, stepCombat } from './combat.js';
import { executeCraft, placeStructure, repairNearestStructure, stokeNearestFire } from './craft.js';
import { populateInitialWildlife, stepCreatures } from './creatures.js';
import { createDayNight, stepDayNight } from './daynight.js';
import { renderHud } from './hud.js';
import { createInputHandler } from './input.js';
import { createLightingEngine } from './lighting.js';
import { ITEMS } from './items.js';
import { createPlayer, eatBestFood, selectHotbarSlot, startDodge, stepPlayer } from './player.js';
import { createRng } from './random.js';
import { createCamera, createWeatherParticles, renderWorldScene, updateCamera } from './render.js';
import { stageShotScene } from './shots.js';
import { createTileCache } from './sprites.js';
import { generateWorld, stepWorld } from './world.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');

canvas.width = VIEW_WIDTH;
canvas.height = VIEW_HEIGHT;

const params = new URLSearchParams(window.location.search);
const shotParam = params.get('shot');
const seedParam = Number(params.get('seed')) || 42;

const tileCache = createTileCache();
const lighting = createLightingEngine();
const weatherParticles = createWeatherParticles();
const audio = createAudioEngine();

let state = null;

function initGame(seed, startInPlay = false) {
  const rng = createRng(seed);
  const world = generateWorld(seed, rng);
  const player = createPlayer(world.spawnX - 24, world.spawnY + 28);
  const dayNight = createDayNight(rng);
  const combat = attachCombatHelpers(createCombatState(rng));
  const creatures = [];
  populateInitialWildlife(world, creatures, rng);
  const cam = createCamera(player.x, player.y);

  // Give title screen a cozy twilight firelight view
  if (!startInPlay) {
    dayNight.timeOfDay = 0.78;
    dayNight.weather = WEATHER.SNOWFALL;
  }

  state = {
    screen: startInPlay ? 'play' : 'title',
    world,
    player,
    creatures,
    dayNight,
    combat,
    cam,
    rng,
    tileCache,
    lighting,
    weatherParticles,
    buildMode: null,
    mouseWorld: { x: player.x + 80, y: player.y },
    ui: {
      panel: null,
      bannerText: '',
      bannerTimer: 0,
      hitRegions: [],
    },
  };
  updateCamera(cam, player, VIEW_WIDTH * 0.5, VIEW_HEIGHT * 0.5, 1, true);
  announce('Cinderward ready. Press Enter to enter the valley.');
}

function announce(msg) {
  if (statusEl) statusEl.textContent = msg;
}

function showBanner(text, seconds = 3.2) {
  state.ui.bannerText = text;
  state.ui.bannerTimer = seconds;
  announce(text);
}

function handleUiClick(sx, sy) {
  const regions = state.ui.hitRegions;
  for (let i = regions.length - 1; i >= 0; i -= 1) {
    const r = regions[i];
    if (sx >= r.x && sx <= r.x + r.w && sy >= r.y && sy <= r.y + r.h) {
      if (r.action === 'start') {
        audio.unlock();
        initGame(seedParam, true);
        showBanner('Day 1 Begins — Gather Timber & Stone Before Dusk!', 3.6);
      } else if (r.action === 'restart') {
        audio.unlock();
        initGame(seedParam + Math.floor(Math.random() * 999), true);
        showBanner('A New Dawn Rises in Cinderward', 3.0);
      } else if (r.action === 'resume') {
        state.screen = 'play';
      } else if (r.action === 'slot') {
        state.buildMode = null;
        selectHotbarSlot(state.player, r.value);
      } else if (r.action === 'panel') {
        state.ui.panel = state.ui.panel === r.value ? null : r.value;
        if (state.ui.panel !== 'build') state.buildMode = null;
      } else if (r.action === 'craft') {
        executeCraft(state.player, state.world, r.value, state.combat, audio);
      } else if (r.action === 'build_select') {
        state.buildMode = state.buildMode === r.value ? null : r.value;
      }
      return true;
    }
  }
  return false;
}

const input = createInputHandler(canvas, {
  onKeyPress(code) {
    audio.unlock();
    if (state.screen === 'title' && (code === 'Enter' || code === 'Space')) {
      initGame(seedParam, true);
      showBanner('Day 1 Begins — Gather Timber & Stone Before Dusk!', 3.6);
      return;
    }
    if ((state.screen === 'gameover' || state.screen === 'victory') && code === 'Enter') {
      initGame(seedParam + 1, true);
      return;
    }
    if (code === 'KeyP' || code === 'Escape') {
      if (state.buildMode || state.ui.panel) {
        state.buildMode = null;
        state.ui.panel = null;
      } else if (state.screen === 'play') {
        state.screen = 'paused';
      } else if (state.screen === 'paused') {
        state.screen = 'play';
      }
      return;
    }
    if (state.screen !== 'play') return;

    if (code.startsWith('Digit')) {
      const idx = Number(code.slice(5)) - 1;
      if (idx >= 0 && idx < state.player.hotbar.length) {
        state.buildMode = null;
        selectHotbarSlot(state.player, idx);
      }
    } else if (code === 'KeyC') {
      state.ui.panel = state.ui.panel === 'craft' ? null : 'craft';
      state.buildMode = null;
    } else if (code === 'KeyB') {
      state.ui.panel = state.ui.panel === 'build' ? null : 'build';
      if (state.ui.panel !== 'build') state.buildMode = null;
    } else if (code === 'KeyF' || code === 'KeyE') {
      // Context-smart: stoke nearby hearth if low fuel, else eat best food
      const stoked = stokeNearestFire(state.world, state.player, state.combat, audio);
      if (!stoked) eatBestFood(state.player, state.combat, audio);
    } else if (code === 'KeyR') {
      repairNearestStructure(state.world, state.player, state.combat, audio);
    } else if (code === 'Space') {
      const mv = input.getMoveVector();
      startDodge(state.player, mv.x, mv.y, state.combat, audio);
    } else if (code === 'KeyM') {
      const muted = audio.toggleMute();
      showBanner(muted ? 'Audio Muted' : 'Audio Enabled', 1.8);
    }
  },

  onPrimaryDown(sx, sy) {
    audio.unlock();
    if (handleUiClick(sx, sy)) return;
    if (state.screen !== 'play') return;

    const wx = sx + state.cam.x;
    const wy = sy + state.cam.y;
    if (state.buildMode) {
      const built = placeStructure(state.world, state.player, state.buildMode, wx, wy, state.combat, audio);
      if (built && built.type === 'beacon') {
        state.screen = 'victory';
        announce('Victory! Dawn Beacon lit!');
      }
      return;
    }

    const active = state.player.activeItem;
    if (ITEMS[active]?.kind === 'food' && (state.player.inventory[active] || 0) > 0) {
      eatBestFood(state.player, state.combat, audio);
      return;
    }
    triggerPlayerAttack(wx, wy);
  },

  onSecondaryDown() {
    if (state.screen !== 'play') return;
    if (state.buildMode) {
      state.buildMode = null;
      return;
    }
    const mv = input.getMoveVector();
    startDodge(state.player, mv.x, mv.y, state.combat, audio);
  },

  onWheel(dir) {
    if (state.screen !== 'play') return;
    state.buildMode = null;
    selectHotbarSlot(state.player, state.player.selectedSlot + dir);
  },
});

function triggerPlayerAttack(wx, wy) {
  const p = state.player;
  if (p.swingCooldown > 0) return;
  const item = ITEMS[p.activeItem];
  const cd = item?.swingTime || 0.30;
  p.swingCooldown = cd;
  p.swingDuration = cd;
  p.swingTimer = cd;
  const angle = Math.atan2(wy - p.y, wx - p.x);
  performPlayerStrike(state.combat, state.world, p, state.creatures, angle, audio);
}

function stepSimulation(dt) {
  if (state.screen === 'title') {
    state.dayNight.totalTime += dt;
    return;
  }
  if (state.screen !== 'play') return;

  if (state.ui.bannerTimer > 0) {
    state.ui.bannerTimer = Math.max(0, state.ui.bannerTimer - dt);
  }

  // Hitstop freezes physical motion briefly for weighty impact feel while particles decay
  if (state.combat.hitstop > 0) {
    state.combat.hitstop = Math.max(0, state.combat.hitstop - dt);
    stepCombat(state.combat, state.world, state.player, state.creatures, dt * 0.25, audio);
    return;
  }

  const wx = input.state.mouseX + state.cam.x;
  const wy = input.state.mouseY + state.cam.y;
  state.mouseWorld = { x: wx, y: wy };
  const aimAngle = Math.atan2(wy - state.player.y, wx - state.player.x);

  // Hold LMB to keep chopping / mining / attacking
  if (input.state.mouseDown && !state.buildMode && state.player.swingCooldown <= 0) {
    const active = state.player.activeItem;
    if (ITEMS[active]?.kind !== 'food') {
      triggerPlayerAttack(wx, wy);
    }
  }

  const { newDay, phaseChanged } = stepDayNight(state.dayNight, dt);
  if (phaseChanged === 'DUSK') showBanner('Dusk Falls — Return to Your Hearth & Prepare Defenses!', 3.6);
  else if (phaseChanged === 'NIGHT') showBanner(`Night ${state.dayNight.day} — Stalkers Emerge From the Dark`, 3.6);
  else if (newDay) {
    showBanner(`Dawn of Day ${state.dayNight.day} Survived!`, 3.4);
    if (state.dayNight.day > DAY_CYCLE.victoryDay) {
      state.screen = 'victory';
    }
  }

  stepPlayer(state.player, state.world, state.dayNight, input.getMoveVector(), aimAngle, dt, state.combat);
  stepWorld(state.world, dt, state.player, state.combat);
  stepCreatures(state.world, state.creatures, state.player, state.dayNight, state.combat, audio, state.rng, dt);
  stepCombat(state.combat, state.world, state.player, state.creatures, dt, audio);
  updateCamera(state.cam, state.player, input.state.mouseX, input.state.mouseY, dt);

  if (state.player.health <= 0) {
    state.screen = 'gameover';
    announce('You succumbed to the wilderness. Press Enter to retry.');
  }
}

function renderFrame() {
  renderWorldScene(ctx, state);
  renderHud(ctx, state);
}

// Initialize & run either static shot capture or live interactive loop
initGame(seedParam, false);

if (shotParam) {
  stageShotScene(shotParam, state);
  renderFrame();
  window.__CINDERWARD_SHOT_READY = true;
} else {
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const delta = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += delta;
    while (acc >= STEP) {
      stepSimulation(STEP);
      acc -= STEP;
    }
    renderFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
