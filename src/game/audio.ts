/**
 * Procedural Web Audio synthesizer:
 * - Continuous wind loop with slow gust LFO modulation
 * - Subtle radio static & periodic shortwave interference bursts
 * - Distant thunder rumbles
 * - Layered gunshots, footsteps, melee bash, explosions, zombie growls/screeches
 */
export class SoundSystem {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private staticGain: GainNode | null = null;
  private creekGain: GainNode | null = null;
  private creekFilter: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private initialized = false;
  private staticBurstTimer = 4.5;
  private forestBioTimer = 3.0;
  private gustTime = 0;

  public init(): void {
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.85;
        this.masterGain.connect(this.ctx.destination);

        // 3-second reusable pink/brown-tinted noise buffer
        const length = this.ctx.sampleRate * 3;
        this.noiseBuffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
        const data = this.noiseBuffer.getChannelData(0);
        let b0 = 0;
        let b1 = 0;
        let b2 = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.997 * b0 + white * 0.029;
          b1 = 0.985 * b1 + white * 0.032;
          b2 = 0.950 * b2 + white * 0.048;
          data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.08) * 1.4));
        }

        this.startAmbientWind();
        this.startAmbientStatic();
        this.startAmbientCreek();
        this.initialized = true;
      }

      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
    } catch {
      // Ignore AudioContext restriction errors
    }
  }

  private startAmbientWind(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;

    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = this.noiseBuffer;
    windSrc.loop = true;

    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 260;
    this.windFilter.Q.value = 1.6;

    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.14;

    // Secondary low howl layer
    const howlSrc = this.ctx.createBufferSource();
    howlSrc.buffer = this.noiseBuffer;
    howlSrc.loop = true;
    howlSrc.playbackRate.value = 0.72;

    const howlFilter = this.ctx.createBiquadFilter();
    howlFilter.type = 'lowpass';
    howlFilter.frequency.value = 180;

    const howlGain = this.ctx.createGain();
    howlGain.gain.value = 0.12;

    windSrc.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.masterGain);

    howlSrc.connect(howlFilter);
    howlFilter.connect(howlGain);
    howlGain.connect(this.masterGain);

    windSrc.start();
    howlSrc.start();
  }

  private startAmbientStatic(): void {
    if (!this.ctx || !this.masterGain) return;

    // White noise buffer for radio static
    const staticLen = this.ctx.sampleRate * 2;
    const staticBuf = this.ctx.createBuffer(1, staticLen, this.ctx.sampleRate);
    const ch = staticBuf.getChannelData(0);
    for (let i = 0; i < staticLen; i++) {
      // Sparse crackles + faint hiss
      const crackle = Math.random() > 0.992 ? (Math.random() * 2 - 1) * 0.9 : 0;
      ch[i] = (Math.random() * 2 - 1) * 0.16 + crackle;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = staticBuf;
    src.loop = true;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2400;
    bp.Q.value = 0.9;

    this.staticGain = this.ctx.createGain();
    this.staticGain.gain.value = 0.022;

    src.connect(bp);
    bp.connect(this.staticGain);
    this.staticGain.connect(this.masterGain);
    src.start();
  }

  private startAmbientCreek(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    src.playbackRate.value = 1.25;

    this.creekFilter = this.ctx.createBiquadFilter();
    this.creekFilter.type = 'bandpass';
    this.creekFilter.frequency.value = 880;
    this.creekFilter.Q.value = 0.75;

    this.creekGain = this.ctx.createGain();
    this.creekGain.gain.value = 0;

    src.connect(this.creekFilter);
    this.creekFilter.connect(this.creekGain);
    this.creekGain.connect(this.masterGain);
    src.start();
  }

  public updateAmbient(
    dt: number,
    nightFactor: number,
    altitude: number,
    dangerNearby: boolean,
    forestFactor = 0,
    waterProximity = 0
  ): void {
    if (!this.initialized || !this.ctx || !this.windFilter || !this.windGain || !this.staticGain || this.muted) return;

    this.gustTime += dt;
    const gust = 0.5 + 0.5 * Math.sin(this.gustTime * 0.37) * Math.cos(this.gustTime * 0.19);
    const heightBoost = Math.min(1.5, 1 + Math.max(0, altitude - 2) * 0.06);
    const nightBoost = 1 + nightFactor * 0.45;
    const canopyDamp = 1 - forestFactor * 0.14;

    const now = this.ctx.currentTime;
    this.windFilter.frequency.setTargetAtTime((190 + gust * 310 + nightFactor * 90) * canopyDamp, now, 0.25);
    this.windGain.gain.setTargetAtTime((0.08 + gust * 0.14) * heightBoost * nightBoost, now, 0.25);

    if (this.creekGain && this.creekFilter) {
      const targetWater = Math.max(0, Math.min(1, waterProximity)) * 0.19;
      const babble = 720 + Math.sin(this.gustTime * 2.3) * 190 + waterProximity * 320;
      this.creekFilter.frequency.setTargetAtTime(babble, now, 0.2);
      this.creekGain.gain.setTargetAtTime(targetWater, now, 0.22);
    }

    // Subtle static rises slightly when danger/night is near (quieter deep in woods)
    const baseStatic = (0.015 + nightFactor * 0.02 + (dangerNearby ? 0.025 : 0)) * (1 - forestFactor * 0.35);
    this.staticGain.gain.setTargetAtTime(baseStatic, now, 0.3);

    this.staticBurstTimer -= dt * (dangerNearby ? 1.8 : 1.0);
    if (this.staticBurstTimer <= 0) {
      this.staticBurstTimer = 7 + Math.random() * 11;
      this.playRadioStaticBurst(dangerNearby ? 0.12 : 0.055);
    }

    if (forestFactor > 0.35) {
      this.forestBioTimer -= dt * (0.65 + forestFactor * 0.55);
      if (this.forestBioTimer <= 0) {
        if (nightFactor < 0.48) {
          this.playForestBird();
          this.forestBioTimer = 3.4 + Math.random() * 5.2;
        } else {
          if (Math.random() < 0.72) {
            this.playForestCrickets();
            this.forestBioTimer = 2.6 + Math.random() * 4.0;
          } else {
            this.playOwlHoot();
            this.forestBioTimer = 5.5 + Math.random() * 6.5;
          }
        }
      }
    }
  }

  private playForestBird(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const notes = 2 + Math.floor(Math.random() * 3);
    const baseFreq = 1950 + Math.random() * 1100;
    for (let i = 0; i < notes; i++) {
      const t0 = now + i * (0.09 + Math.random() * 0.05);
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      const fStart = baseFreq * (0.9 + Math.random() * 0.26);
      const fEnd = fStart * (Math.random() > 0.4 ? 1.24 : 0.82);
      osc.frequency.setValueAtTime(fStart, t0);
      osc.frequency.exponentialRampToValueAtTime(fEnd, t0 + 0.075);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.028 + Math.random() * 0.018, t0 + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.085);

      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + 0.09);
    }
  }

  private playForestCrickets(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const pulses = 3 + Math.floor(Math.random() * 2);
    const freq = 3900 + Math.random() * 450;
    for (let i = 0; i < pulses; i++) {
      const t0 = now + i * 0.055;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t0);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.014, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.04);

      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + 0.045);
    }
  }

  private playOwlHoot(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [0, 0.38].forEach((offset, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t0 = now + offset;
      const dur = idx === 0 ? 0.24 : 0.42;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(idx === 0 ? 390 : 355, t0);
      osc.frequency.exponentialRampToValueAtTime(idx === 0 ? 360 : 295, t0 + dur);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.032, t0 + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    });
  }

  public playRadioStaticBurst(volume = 0.09): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const dur = 0.18 + Math.random() * 0.32;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      const pop = Math.random() > 0.97 ? (Math.random() * 2 - 1) : 0;
      data[i] = ((Math.random() * 2 - 1) * 0.45 + pop * 0.7) * env;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(1600 + Math.random() * 1400, now);
    hp.Q.value = 1.8;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.002, now + dur);

    src.connect(hp);
    hp.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
  }

  public playThunder(): void {
    if (this.muted || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.playbackRate.value = 0.55;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(170, now);
    lp.frequency.exponentialRampToValueAtTime(48, now + 2.4);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.45, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.005, now + 2.5);

    src.connect(lp);
    lp.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 2.55);
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime, 0.05);
    }
    return this.muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public playFootstep(sprinting: boolean): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * 0.06);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.018));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = sprinting ? 650 : 450;

    const gain = this.ctx.createGain();
    gain.gain.value = sprinting ? 0.12 : 0.07;

    src.connect(lp);
    lp.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
  }

  public playShoot(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const bufferSize = Math.floor(this.ctx.sampleRate * 0.18);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.04));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2800, now);
    filter.frequency.exponentialRampToValueAtTime(260, now + 0.17);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.18);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(now);

    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(175, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.09);
    oscGain.gain.setValueAtTime(0.36, now);
    oscGain.gain.exponentialRampToValueAtTime(0.01, now + 0.09);

    osc.connect(oscGain);
    oscGain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playExplosion(): void {
    if (this.muted || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(900, now);
    lp.frequency.exponentialRampToValueAtTime(65, now + 0.9);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.65, now);
    gain.gain.exponentialRampToValueAtTime(0.008, now + 0.95);

    src.connect(lp);
    lp.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.95);

    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(110, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + 0.45);
    subGain.gain.setValueAtTime(0.55, now);
    subGain.gain.exponentialRampToValueAtTime(0.005, now + 0.45);
    sub.connect(subGain);
    subGain.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.45);
  }

  public playMeleeBash(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.14);
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.14);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playEmpty(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(820, now);
    osc.frequency.setValueAtTime(520, now + 0.03);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.06);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playClick(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(950, now);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.005, now + 0.04);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  public playReload(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [0, 0.35].forEach((offset, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(idx === 0 ? 420 : 640, now + offset);
      osc.frequency.exponentialRampToValueAtTime(idx === 0 ? 280 : 900, now + offset + 0.12);
      gain.gain.setValueAtTime(0.18, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.01, now + offset + 0.12);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.12);
    });
  }

  public playZombieHit(headshot = false): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = headshot ? 'triangle' : 'sawtooth';
    osc.frequency.setValueAtTime(headshot ? 320 : 140, now);
    osc.frequency.linearRampToValueAtTime(headshot ? 95 : 70, now + 0.15);
    gain.gain.setValueAtTime(headshot ? 0.32 : 0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playZombieGroan(feral = false): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    const baseFreq = feral ? 165 + Math.random() * 60 : 65 + Math.random() * 25;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.linearRampToValueAtTime(feral ? baseFreq * 1.25 : baseFreq * 0.68, now + 0.42);
    gain.gain.setValueAtTime(0.008, now);
    gain.gain.linearRampToValueAtTime(feral ? 0.16 : 0.13, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.004, now + 0.45);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = feral ? 1200 : 520;

    osc.connect(lp);
    lp.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.45);
  }

  public playSpit(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.18);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.005, now + 0.18);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playPlayerHurt(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(185, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.22);
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.22);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  public playPickup(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.setValueAtTime(780, now + 0.08);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playShotgun(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1650, now);
      filter.frequency.exponentialRampToValueAtTime(180, now + 0.26);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.68, now);
      gain.gain.exponentialRampToValueAtTime(0.008, now + 0.28);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      noise.start(now);
      noise.stop(now + 0.28);
    }
    const osc = this.ctx.createOscillator();
    const g2 = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.22);
    g2.gain.setValueAtTime(0.45, now);
    g2.gain.exponentialRampToValueAtTime(0.005, now + 0.22);
    osc.connect(g2);
    g2.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  public playRifle(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1250, now);
      filter.Q.value = 0.8;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.55, now);
      gain.gain.exponentialRampToValueAtTime(0.008, now + 0.22);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      noise.start(now);
      noise.stop(now + 0.22);
    }
    const osc = this.ctx.createOscillator();
    const g2 = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.16);
    g2.gain.setValueAtTime(0.32, now);
    g2.gain.exponentialRampToValueAtTime(0.005, now + 0.16);
    osc.connect(g2);
    g2.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playCrowbarSwing(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(750, now);
      filter.frequency.exponentialRampToValueAtTime(220, now + 0.14);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.005, now + 0.15);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      noise.start(now);
      noise.stop(now + 0.15);
    }
  }

  public playCarAlarm(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 6; i++) {
      const t0 = now + i * 0.28;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(i % 2 === 0 ? 780 : 590, t0);
      gain.gain.setValueAtTime(0.18, t0);
      gain.gain.exponentialRampToValueAtTime(0.006, t0 + 0.22);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + 0.23);
    }
  }

  public playLockedDoor(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(175, now);
    osc.frequency.setValueAtTime(125, now + 0.06);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playUnlock(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.setValueAtTime(660, now + 0.07);
    osc.frequency.setValueAtTime(880, now + 0.14);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.008, now + 0.26);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playCampfireRest(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [330, 440, 554].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t0 = now + idx * 0.09;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.16, t0);
      gain.gain.exponentialRampToValueAtTime(0.008, t0 + 0.35);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + 0.36);
    });
  }
}
