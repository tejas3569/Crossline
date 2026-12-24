export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuffer = null;
    this.volume = 0.7;
    this.unlocked = false;
  }

  unlock() {
    if (this.unlocked && this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer(1.0);
      this.unlocked = true;
    } catch {
      // Audio unavailable
    }
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master) this.master.gain.value = this.volume;
  }

  createNoiseBuffer(seconds) {
    const rate = this.ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = this.ctx.createBuffer(1, len, rate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  /**
   * Positional shot SFX: stereo panning relative to camera yaw + distance attenuation + air muffling.
   */
  playShot(weaponId, distance = 0, pan = 0) {
    if (!this.ctx || !this.master || this.volume <= 0.001) return;
    const now = this.ctx.currentTime;
    const atten = distance > 0 ? Math.max(0.08, 1 / (1 + distance * 0.065)) : 1.0;

    // Optional StereoPannerNode for crisp directional awareness
    let outNode = this.master;
    if (Math.abs(pan) > 0.01 && typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.95, Math.min(0.95, pan));
      panner.connect(this.master);
      outNode = panner;
    }

    const airCutoff = distance > 0 ? Math.max(550, 2600 - distance * 36) : 2600;

    if (weaponId === 'sniper' || weaponId === 'dmr') {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(Math.min(airCutoff, 1150), now);
      filter.frequency.exponentialRampToValueAtTime(280, now + 0.34);
      filter.Q.value = 0.7;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime((weaponId === 'sniper' ? 0.7 : 0.52) * atten, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      noise.connect(filter).connect(gain).connect(outNode);
      noise.start(now);
      noise.stop(now + 0.45);

      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(weaponId === 'sniper' ? 165 : 195, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.25);
      const og = this.ctx.createGain();
      og.gain.setValueAtTime((weaponId === 'sniper' ? 0.75 : 0.5) * atten, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(og).connect(outNode);
      osc.start(now);
      osc.stop(now + 0.3);

      if (distance === 0 && weaponId === 'sniper') {
        this.playClick(now + 0.36, 980, 0.14);
        this.playClick(now + 0.56, 720, 0.12);
      }
    } else if (weaponId === 'shotgun') {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.min(airCutoff, 1600), now);
      filter.frequency.exponentialRampToValueAtTime(240, now + 0.28);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.75 * atten, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      noise.connect(filter).connect(gain).connect(outNode);
      noise.start(now);
      noise.stop(now + 0.32);

      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.2);
      const og = this.ctx.createGain();
      og.gain.setValueAtTime(0.7 * atten, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(og).connect(outNode);
      osc.start(now);
      osc.stop(now + 0.24);
    } else {
      // SMG (crisp tight bark) vs Assault Rifle (punchy crack)
      const isSmg = weaponId === 'smg';
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(Math.min(airCutoff, isSmg ? 2100 : 1750) + Math.random() * 200, now);
      filter.frequency.exponentialRampToValueAtTime(460, now + (isSmg ? 0.08 : 0.11));
      filter.Q.value = 0.85;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime((isSmg ? 0.34 : 0.42) * atten, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (isSmg ? 0.09 : 0.12));
      noise.connect(filter).connect(gain).connect(outNode);
      noise.start(now);
      noise.stop(now + 0.14);

      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(isSmg ? 260 : 210, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.075);
      const og = this.ctx.createGain();
      og.gain.setValueAtTime((isSmg ? 0.2 : 0.26) * atten, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(og).connect(outNode);
      osc.start(now);
      osc.stop(now + 0.1);
    }

    // Subtle brass casing clink on local rifle/SMG/sniper shots
    if (distance === 0) {
      this.playClick(now + 0.34 + Math.random() * 0.1, 3200 + Math.random() * 600, 0.045);
    }
  }

  playClick(startTime, freq, vol) {
    if (!this.ctx || !this.master) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, startTime);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.45, startTime + 0.035);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, startTime);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + 0.04);
    osc.connect(g).connect(this.master);
    osc.start(startTime);
    osc.stop(startTime + 0.045);
  }

  playReload() {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    this.playClick(now, 520, 0.16);
    this.playClick(now + 0.25, 380, 0.12);
    this.playClick(now + 0.9, 680, 0.18);
    this.playClick(now + 1.05, 920, 0.16);
  }

  playSwitch() {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    this.playClick(now, 440, 0.11);
    this.playClick(now + 0.07, 660, 0.11);
  }

  playHit(headshot = false, killed = false) {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    if (headshot) {
      // Crisp bright metallic ping
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1480, now);
      osc.frequency.exponentialRampToValueAtTime(1880, now + 0.06);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(g).connect(this.master);
      osc.start(now);
      osc.stop(now + 0.17);
    } else {
      this.playClick(now, 1180, 0.18);
    }

    if (killed) {
      const osc2 = this.ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(520, now + 0.05);
      osc2.frequency.setValueAtTime(780, now + 0.11);
      const g2 = this.ctx.createGain();
      g2.gain.setValueAtTime(0.22, now + 0.05);
      g2.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc2.connect(g2).connect(this.master);
      osc2.start(now + 0.05);
      osc2.stop(now + 0.26);
    }
  }

  playDamage() {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.38, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  playFootstep(sprinting = false) {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = sprinting ? 480 : 340;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(sprinting ? 0.1 : 0.055, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    noise.connect(filter).connect(g).connect(this.master);
    noise.start(now);
    noise.stop(now + 0.07);
  }

  playLand() {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(45, now + 0.09);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(g).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  playEmpty() {
    if (!this.ctx || !this.master) return;
    this.playClick(this.ctx.currentTime, 320, 0.14);
  }
}
