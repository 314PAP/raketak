// Procedural Web Audio API synthesizer — zero external files required.
export function createAudio() {
  let ctx = null;
  let noiseBuf = null;
  let muted = false;
  let lastShotAt = 0;
  let lastHitAt = 0;
  let lastGemAt = 0;

  function ensure() {
    if (muted) return null;
    if (!ctx) {
      const AC = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
      if (!AC) return null;
      try {
        ctx = new AC();
        const len = ctx.sampleRate * 0.6;
        noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      } catch { return null; }
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq0, freq1, dur, type = 'sine', gain = 0.08, delay = 0) {
    const c = ensure();
    if (!c) return;
    try {
      const t0 = c.currentTime + delay;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, freq0), t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq1), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(gain, t0 + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch { /* ignore Web Audio errors on mobile */ }
  }

  function noise(dur, freq, q, gain = 0.12, delay = 0) {
    const c = ensure();
    if (!c || !noiseBuf) return;
    try {
      const t0 = c.currentTime + delay;
      const src = c.createBufferSource();
      src.buffer = noiseBuf;
      const flt = c.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(freq, t0);
      flt.frequency.exponentialRampToValueAtTime(Math.max(60, freq * 0.2), t0 + dur);
      flt.Q.value = q;
      const g = c.createGain();
      g.gain.setValueAtTime(gain, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(flt);
      flt.connect(g);
      g.connect(c.destination);
      src.start(t0);
      src.stop(t0 + dur + 0.02);
    } catch { /* ignore Web Audio errors on mobile */ }
  }

  return {
    unlock() { ensure(); },
    isMuted() { return muted; },
    setMuted(v) { muted = Boolean(v); },
    toggleMute() { muted = !muted; return muted; },
    laser(level = 1, overcharge = false, weaponType = 'plasma') {
      const c = ensure();
      if (!c) return;
      const now = c.currentTime;
      if (now - lastShotAt < 0.052) return;
      lastShotAt = now;
      if (weaponType === 'laser') {
        const b = (overcharge ? 1120 : 880) + level * 55;
        tone(b, b * 0.55, 0.085, 'sine', 0.036);
      } else if (weaponType === 'flak') {
        noise(0.095, 1300, 0.8, 0.055);
        tone(220, 82, 0.09, 'sawtooth', 0.035);
      } else if (weaponType === 'ion') {
        tone(960 + level * 35, 320, 0.11, 'square', 0.022);
        tone(640, 1180, 0.07, 'sine', 0.025);
      } else {
        const base = (overcharge ? 690 : 520) + level * 42;
        tone(base, base * 0.34, 0.068, overcharge ? 'sawtooth' : 'triangle', 0.032);
      }
    },
    missile() {
      tone(220, 620, 0.18, 'sawtooth', 0.05);
      noise(0.24, 1800, 1.4, 0.075);
    },
    hit() {
      const c = ensure();
      if (!c || c.currentTime - lastHitAt < 0.04) return;
      lastHitAt = c.currentTime;
      tone(190, 95, 0.05, 'square', 0.022);
    },
    explode(size = 1) {
      const s = Math.min(2.4, Math.max(0.5, size));
      tone(120 / Math.sqrt(s), 28, 0.22 * s, 'sine', Math.min(0.16, 0.09 * s));
      noise(0.28 * s, 900 + s * 200, 0.9, Math.min(0.18, 0.09 * s));
    },
    bossBoom() {
      for (let i = 0; i < 4; i++) {
        tone(110 - i * 14, 24, 0.45, 'sawtooth', 0.09, i * 0.12);
        noise(0.45, 1100, 0.8, 0.16, i * 0.11);
      }
      tone(523, 784, 0.3, 'triangle', 0.065, 0.52);
      tone(659, 1046, 0.42, 'triangle', 0.07, 0.65);
    },
    playerHit(shielded = false) {
      if (shielded) {
        tone(760, 180, 0.22, 'sine', 0.09);
        noise(0.14, 2400, 2, 0.055);
      } else {
        tone(160, 36, 0.32, 'sawtooth', 0.13);
        noise(0.32, 1200, 0.8, 0.14);
      }
    },
    emp() {
      tone(420, 38, 0.65, 'sine', 0.16);
      tone(880, 120, 0.45, 'triangle', 0.07);
      noise(0.5, 2200, 0.6, 0.11);
    },
    pickup() {
      tone(520, 780, 0.1, 'triangle', 0.07, 0);
      tone(780, 1040, 0.14, 'triangle', 0.07, 0.07);
    },
    levelUp() {
      tone(440, 554, 0.13, 'triangle', 0.08, 0);
      tone(554, 659, 0.15, 'triangle', 0.08, 0.09);
      tone(659, 880, 0.28, 'triangle', 0.09, 0.18);
    },
    gem(combo = 1) {
      const c = ensure();
      if (!c || c.currentTime - lastGemAt < 0.045) return;
      lastGemAt = c.currentTime;
      const f = 660 * Math.pow(2, Math.min(12, combo) / 12);
      tone(f, f * 1.18, 0.08, 'sine', 0.045);
    },
    warning() {
      for (let i = 0; i < 3; i++) {
        tone(340, 520, 0.19, 'sawtooth', 0.06, i * 0.34);
        tone(520, 300, 0.14, 'sawtooth', 0.05, i * 0.34 + 0.19);
      }
    },
    gameOver() {
      tone(320, 180, 0.28, 'triangle', 0.08, 0);
      tone(240, 110, 0.35, 'triangle', 0.08, 0.22);
      tone(150, 55, 0.55, 'sawtooth', 0.07, 0.44);
    },
    dash() {
      tone(520, 140, 0.16, 'sine', 0.08);
      noise(0.14, 2400, 1.2, 0.075);
    },
    nearMiss() {
      tone(880, 1320, 0.09, 'sine', 0.055);
      tone(1320, 1760, 0.11, 'triangle', 0.04, 0.04);
    },
    crit() {
      tone(1040, 620, 0.065, 'sawtooth', 0.036);
    },
    overdrive() {
      tone(220, 660, 0.25, 'sawtooth', 0.08, 0);
      tone(440, 880, 0.32, 'triangle', 0.08, 0.08);
      tone(660, 1320, 0.42, 'sine', 0.09, 0.18);
    },
    challengeDone() {
      tone(587, 784, 0.12, 'triangle', 0.08, 0);
      tone(784, 988, 0.14, 'triangle', 0.08, 0.08);
      tone(988, 1175, 0.26, 'triangle', 0.09, 0.16);
    },
    playEvent(ev) {
      if (!ev) return;
      if (ev.type === 'laser') this.laser(ev.level, ev.overcharge, ev.weaponType);
      else if (ev.type === 'missile') this.missile();
      else if (ev.type === 'hit') this.hit();
      else if (ev.type === 'explode') this.explode(ev.size);
      else if (ev.type === 'bossBoom') this.bossBoom();
      else if (ev.type === 'playerHit') this.playerHit(ev.shielded);
      else if (ev.type === 'emp') this.emp();
      else if (ev.type === 'pickup') this.pickup();
      else if (ev.type === 'levelUp') this.levelUp();
      else if (ev.type === 'gem') this.gem(ev.combo);
      else if (ev.type === 'warning') this.warning();
      else if (ev.type === 'gameOver') this.gameOver();
      else if (ev.type === 'dash') this.dash();
      else if (ev.type === 'nearMiss') this.nearMiss();
      else if (ev.type === 'crit') this.crit();
      else if (ev.type === 'overdrive') this.overdrive();
      else if (ev.type === 'challengeDone') this.challengeDone();
    },
  };
}
