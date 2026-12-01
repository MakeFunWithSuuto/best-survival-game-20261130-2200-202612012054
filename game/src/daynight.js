// Day-night clock, solar angle, dynamic weather state machine, and ambient temperature.

import { DAY_CYCLE, WEATHER } from './config.js';

export function createDayNight(rng) {
  return {
    day: 1,
    timeOfDay: 0.24, // 0..1 (start in crisp morning light)
    totalTime: 0,
    weather: WEATHER.CLEAR,
    weatherTimer: 52,
    weatherIntensity: 0,
    windX: -0.45,
    windY: 0.18,
    lightningFlash: 0,
    rng,
  };
}

export function getPhase(dn) {
  const t = dn.timeOfDay;
  if (t < DAY_CYCLE.dayStart) return 'DAWN';
  if (t < DAY_CYCLE.duskStart) return 'DAY';
  if (t < DAY_CYCLE.nightStart) return 'DUSK';
  return 'NIGHT';
}

export function isNight(dn) {
  return dn.timeOfDay >= DAY_CYCLE.nightStart || dn.timeOfDay < DAY_CYCLE.dawnStart + 0.05;
}

export function getDarkness(dn) {
  const t = dn.timeOfDay;
  let base = 0;
  if (t < 0.06) {
    base = 0.72 - (t / 0.06) * 0.42;
  } else if (t < DAY_CYCLE.dayStart) {
    base = 0.30 * (1 - (t - 0.06) / (DAY_CYCLE.dayStart - 0.06));
  } else if (t < DAY_CYCLE.duskStart) {
    base = 0.02;
  } else if (t < DAY_CYCLE.nightStart) {
    const p = (t - DAY_CYCLE.duskStart) / (DAY_CYCLE.nightStart - DAY_CYCLE.duskStart);
    base = 0.02 + p * 0.76;
  } else {
    base = 0.78 + Math.sin(((t - DAY_CYCLE.nightStart) / (1 - DAY_CYCLE.nightStart)) * Math.PI) * 0.08;
  }
  if (dn.weather === WEATHER.BLOOD_GALE) base = Math.min(0.88, base + 0.10);
  if (dn.weather === WEATHER.SNOWFALL) base = Math.min(0.84, base + 0.05);
  return base;
}

export function getAmbientColor(dn) {
  const t = dn.timeOfDay;
  if (dn.weather === WEATHER.BLOOD_GALE && isNight(dn)) {
    return { r: 22, g: 14, b: 36, alpha: getDarkness(dn) };
  }
  if (t >= DAY_CYCLE.duskStart && t < DAY_CYCLE.nightStart) {
    const p = (t - DAY_CYCLE.duskStart) / (DAY_CYCLE.nightStart - DAY_CYCLE.duskStart);
    return {
      r: Math.round(92 * (1 - p) + 12 * p),
      g: Math.round(42 * (1 - p) + 20 * p),
      b: Math.round(38 * (1 - p) + 46 * p),
      alpha: getDarkness(dn),
    };
  }
  if (t < DAY_CYCLE.dayStart) {
    const p = t / DAY_CYCLE.dayStart;
    return {
      r: Math.round(28 + 46 * p),
      g: Math.round(34 + 28 * p),
      b: Math.round(64 - 22 * p),
      alpha: getDarkness(dn),
    };
  }
  if (t >= DAY_CYCLE.nightStart) {
    return { r: 10, g: 18, b: 42, alpha: getDarkness(dn) };
  }
  return { r: 18, g: 24, b: 34, alpha: getDarkness(dn) };
}

export function getAmbientTemperature(dn) {
  const phase = getPhase(dn);
  let temp = 14;
  if (phase === 'DAWN') temp = 4;
  if (phase === 'DUSK') temp = 2;
  if (phase === 'NIGHT') temp = -11 - dn.day * 1.5;
  if (dn.weather === WEATHER.MIST) temp -= 3;
  if (dn.weather === WEATHER.SNOWFALL) temp -= 9;
  if (dn.weather === WEATHER.BLOOD_GALE) temp -= 16;
  return Math.round(temp);
}

export function getSunVector(dn) {
  const angle = (dn.timeOfDay - 0.12) * Math.PI * 1.65;
  return {
    dx: Math.cos(angle) * 0.9,
    dy: 0.35 + Math.abs(Math.sin(angle)) * 0.45,
  };
}

export function stepDayNight(dn, dt) {
  const prevPhase = getPhase(dn);
  dn.totalTime += dt;
  dn.timeOfDay += dt / DAY_CYCLE.dayLength;
  let newDay = false;
  if (dn.timeOfDay >= 1) {
    dn.timeOfDay -= 1;
    dn.day += 1;
    newDay = true;
  }

  dn.weatherTimer -= dt;
  if (dn.weatherTimer <= 0) {
    dn.weatherTimer = dn.rng.range(45, 85);
    const phase = getPhase(dn);
    if (dn.day >= 3 && (phase === 'NIGHT' || phase === 'DUSK') && dn.rng.chance(0.45)) {
      dn.weather = WEATHER.BLOOD_GALE;
    } else if (phase === 'NIGHT' && dn.rng.chance(0.55)) {
      dn.weather = WEATHER.SNOWFALL;
    } else if (phase === 'DAWN' && dn.rng.chance(0.5)) {
      dn.weather = WEATHER.MIST;
    } else {
      dn.weather = dn.rng.pick([WEATHER.CLEAR, WEATHER.CLEAR, WEATHER.MIST, WEATHER.SNOWFALL]);
    }
  }

  const targetIntensity =
    dn.weather === WEATHER.BLOOD_GALE ? 1.0 :
    dn.weather === WEATHER.SNOWFALL ? 0.72 :
    dn.weather === WEATHER.MIST ? 0.45 : 0.08;
  dn.weatherIntensity += (targetIntensity - dn.weatherIntensity) * Math.min(1, dt * 1.4);

  if (dn.weather === WEATHER.BLOOD_GALE) {
    dn.windX = -1.65;
    dn.windY = 0.42;
    if (dn.lightningFlash > 0) {
      dn.lightningFlash = Math.max(0, dn.lightningFlash - dt * 3.2);
    } else if (dn.rng.chance(dt * 0.14)) {
      dn.lightningFlash = 0.85;
    }
  } else if (dn.weather === WEATHER.SNOWFALL) {
    dn.windX = -0.82;
    dn.windY = 0.30;
    dn.lightningFlash = Math.max(0, dn.lightningFlash - dt * 3);
  } else {
    dn.windX = -0.32;
    dn.windY = 0.14;
    dn.lightningFlash = Math.max(0, dn.lightningFlash - dt * 3);
  }

  const nextPhase = getPhase(dn);
  return {
    newDay,
    phaseChanged: prevPhase !== nextPhase ? nextPhase : null,
  };
}
