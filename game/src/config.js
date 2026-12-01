// Central tuning parameters and visual palette for Cinderward.
// Keeping simulation constants externalized allows fast, consistent iteration.

export const GAME_TITLE = 'CINDERWARD';
export const GAME_SUBTITLE = 'Hearth & Frost Wilderness Survival';

export const STEP = 1 / 60;
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;

export const WORLD = {
  cols: 72,
  rows: 72,
  tileSize: 48,
  get width() {
    return this.cols * this.tileSize;
  },
  get height() {
    return this.rows * this.tileSize;
  },
};

export const DAY_CYCLE = {
  dayLength: 160, // seconds per full day-night cycle
  dawnStart: 0.0,
  dayStart: 0.12,
  duskStart: 0.56,
  nightStart: 0.70,
  victoryDay: 5,
};

export const PLAYER_CFG = {
  radius: 15,
  speed: 205,
  sprintMult: 1.34,
  dodgeSpeed: 440,
  dodgeDuration: 0.24,
  dodgeCooldown: 0.75,
  dodgeStamina: 24,
  maxHealth: 100,
  maxHunger: 100,
  maxWarmth: 100,
  maxStamina: 100,
  hungerDrainPerSec: 0.55,
  staminaRegenPerSec: 26,
  meleeReach: 64,
  gatherReach: 72,
  interactReach: 88,
  buildReach: 165,
  pickupRadius: 72,
  invulnDuration: 0.55,
};

export const CAMERA_CFG = {
  smooth: 7.5,
  leadDistance: 68,
  shakeDecay: 14,
};

export const BIOMES = {
  PINE_GLADE: 'pine_glade',
  BASALT_RIDGE: 'basalt_ridge',
  WHISPERING_BOG: 'whispering_bog',
  FROST_SHORE: 'frost_shore',
  WATER: 'water',
};

export const WEATHER = {
  CLEAR: 'clear',
  MIST: 'mist',
  SNOWFALL: 'snowfall',
  BLOOD_GALE: 'blood_gale',
};

export const PALETTE = {
  ink: '#13161b',
  panelBg: 'rgba(18, 21, 27, 0.88)',
  panelBgSolid: '#161a22',
  panelBorder: '#b89456',
  panelBorderDim: 'rgba(184, 148, 86, 0.36)',
  parchment: '#f1e7d2',
  parchmentMuted: '#c5b89e',
  amber: '#f5a63b',
  ember: '#ff6e30',
  crimson: '#d94848',
  frost: '#74c7ec',
  jade: '#5ec985',
  violet: '#a389f4',
  shadow: 'rgba(7, 10, 16, 0.42)',
};
