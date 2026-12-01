// Zero-dependency procedural Web Audio synthesizer for crisp impacts, gathering,
// crafting, hearth crackles, and boreal wind ambience.

export function createAudioEngine() {
  let ctx = null;
  let muted = false;
  let noiseBuffer = null;

  function ensureContext() {
    if (muted) return null;
    if (!ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      const len = ctx.sampleRate * 0.5;
      noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freqStart, freqEnd, duration, type = 'triangle', gainPeak = 0.16) {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function noiseBurst(duration, cutoff = 1200, gainPeak = 0.14) {
    const ac = ensureContext();
    if (!ac || !noiseBuffer) return;
    const now = ac.currentTime;
    const src = ac.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(cutoff, now);
    const gain = ac.createGain();
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  return {
    unlock() {
      ensureContext();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    playSwing() {
      noiseBurst(0.09, 1400, 0.09);
      tone(290, 120, 0.08, 'sine', 0.06);
    },
    playHit(crit = false) {
      tone(crit ? 190 : 145, 48, crit ? 0.16 : 0.12, 'sawtooth', crit ? 0.22 : 0.16);
      noiseBurst(0.09, crit ? 2200 : 1500, crit ? 0.18 : 0.12);
    },
    playGather(tool) {
      if (tool === 'mine') {
        tone(760, 420, 0.09, 'triangle', 0.14);
        noiseBurst(0.06, 3000, 0.11);
      } else {
        tone(220, 95, 0.08, 'square', 0.11);
        noiseBurst(0.07, 900, 0.12);
      }
    },
    playBow() {
      tone(520, 190, 0.12, 'triangle', 0.12);
      noiseBurst(0.06, 2600, 0.08);
    },
    playCraft() {
      tone(440, 660, 0.12, 'triangle', 0.13);
      setTimeout(() => tone(660, 880, 0.14, 'triangle', 0.12), 70);
    },
    playBuild() {
      tone(160, 85, 0.11, 'square', 0.14);
      noiseBurst(0.10, 750, 0.14);
    },
    playStoke() {
      noiseBurst(0.22, 650, 0.14);
      tone(140, 260, 0.16, 'sine', 0.09);
    },
    playEat() {
      noiseBurst(0.07, 1100, 0.09);
      tone(320, 460, 0.09, 'sine', 0.08);
    },
    playDodge() {
      noiseBurst(0.11, 1700, 0.09);
    },
    playPlayerHurt() {
      tone(150, 58, 0.22, 'sawtooth', 0.22);
      noiseBurst(0.14, 900, 0.16);
    },
    playWallHit() {
      tone(120, 62, 0.12, 'square', 0.12);
    },
  };
}
