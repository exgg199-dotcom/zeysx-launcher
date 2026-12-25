// Procedural Web Audio sound engine (zero external audio files needed)
class ZeysxSound {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }

  ensure() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playTone(freq, endFreq, duration, type = 'square', volume = 0.08) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playNoise(duration = 0.09, filterFreq = 900, volume = 0.14) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.45));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  click() {
    this.playTone(540, 720, 0.055, 'triangle', 0.07);
  }

  breakBlock() {
    this.playNoise(0.11, 750, 0.16);
    this.playTone(210, 90, 0.09, 'sawtooth', 0.06);
  }

  placeBlock() {
    this.playNoise(0.06, 1200, 0.09);
    this.playTone(170, 280, 0.06, 'triangle', 0.08);
  }

  step() {
    this.playNoise(0.035, 500, 0.045);
  }

  jump() {
    this.playTone(180, 310, 0.08, 'sine', 0.05);
  }

  coin() {
    this.playTone(880, 880, 0.07, 'square', 0.06);
    setTimeout(() => this.playTone(1318, 1318, 0.13, 'square', 0.06), 65);
  }

  hit() {
    this.playNoise(0.08, 1500, 0.14);
    this.playTone(320, 120, 0.1, 'sawtooth', 0.09);
  }

  fuse() {
    this.playNoise(0.45, 2400, 0.08);
  }

  explode() {
    this.playNoise(0.55, 260, 0.35);
    this.playTone(110, 28, 0.45, 'sawtooth', 0.18);
  }
}

window.zeysxSound = new ZeysxSound();
