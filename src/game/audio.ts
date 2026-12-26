/**
 * Depressive Cry of Fear–inspired procedural Web Audio soundscape.
 * Features haunting distant minor-key piano chords, deep fog drone,
 * low-HP heartbeat, phone SMS tone, wet footsteps, combat & monsters.
 */
export class HorrorAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneGain: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private pianoTimer: number | null = null;
  private heartbeatTimer: number | null = null;
  private pianoStep = 0;
  public muted = false;
  private initialized = false;
  private isPlaying = false;
  private lowHp = false;

  unlock() {
    if (this.initialized) {
      if (this.ctx?.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.78;
      master.connect(ctx.destination);
      this.masterGain = master;

      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;

      // Deep suffocating depressive sub-drone + hollow wind hiss
      const droneG = ctx.createGain();
      droneG.gain.value = 0.08;
      droneG.connect(master);
      this.droneGain = droneG;

      const d1 = ctx.createOscillator();
      d1.type = 'sawtooth';
      d1.frequency.value = 41.2; // Low E1 despair rumble
      const f1 = ctx.createBiquadFilter();
      f1.type = 'lowpass';
      f1.frequency.value = 92;
      d1.connect(f1);
      f1.connect(droneG);
      d1.start();

      const d2 = ctx.createOscillator();
      d2.type = 'sine';
      d2.frequency.value = 61.7; // Minor dissonance
      const d2g = ctx.createGain();
      d2g.gain.value = 0.35;
      d2.connect(d2g);
      d2g.connect(droneG);
      d2.start();

      const wind = ctx.createBufferSource();
      wind.buffer = buf;
      wind.loop = true;
      const wf = ctx.createBiquadFilter();
      wf.type = 'bandpass';
      wf.frequency.value = 210;
      wf.Q.value = 1.9;
      const wg = ctx.createGain();
      wg.gain.value = 0.34;
      wind.connect(wf);
      wf.connect(wg);
      wg.connect(droneG);
      wind.start();

      this.startMelancholyPianoLoop();
      this.initialized = true;
    } catch {
      // Restricted audio context
    }
  }

  /** Sparse, haunting distant minor-key piano notes echoing through fog */
  private startMelancholyPianoLoop() {
    if (this.pianoTimer !== null) return;
    // E minor / Phrygian descending motif reminiscent of Cry of Fear ambient tracks
    const sequence: number[][] = [
      [164.81, 196.0], // E3 + G3
      [155.56], // D#3 haunting slip
      [130.81, 196.0], // C3 + G3
      [],
      [146.83, 174.61], // D3 + F3
      [123.47], // B2
      [110.0, 164.81], // A2 + E3
      [],
    ];

    const trigger = () => {
      const r = this.ready();
      if (r && this.isPlaying) {
        const notes = sequence[this.pianoStep % sequence.length];
        this.pianoStep += 1;
        for (const freq of notes) {
          this.playPianoNote(freq, 0.065);
        }
      }
      this.pianoTimer = window.setTimeout(trigger, 3600 + Math.random() * 1400);
    };
    this.pianoTimer = window.setTimeout(trigger, 1200);
  }

  private playPianoNote(freq: number, volume: number) {
    const r = this.ready();
    if (!r) return;
    const { ctx, out } = r;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = freq;

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.value = freq * 2.002; // slight ghostly detune

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1100, t);
    filter.frequency.exponentialRampToValueAtTime(220, t + 3.8);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(volume, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 4.2);

    const g2 = ctx.createGain();
    g2.gain.value = 0.25;

    osc.connect(filter);
    osc2.connect(g2);
    g2.connect(filter);
    filter.connect(g);
    g.connect(out);

    osc.start(t);
    osc2.start(t);
    osc.stop(t + 4.3);
    osc2.stop(t + 4.3);
  }

  setLowHp(low: boolean) {
    if (this.lowHp === low) return;
    this.lowHp = low;
    if (low && this.heartbeatTimer === null) {
      const beat = () => {
        if (!this.lowHp) {
          this.heartbeatTimer = null;
          return;
        }
        const r = this.ready();
        if (r && this.isPlaying) {
          const { ctx, out } = r;
          const t = ctx.currentTime;
          for (const off of [0, 0.2]) {
            const osc = ctx.createOscillator();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(68, t + off);
            osc.frequency.exponentialRampToValueAtTime(34, t + off + 0.14);
            const g = ctx.createGain();
            g.gain.setValueAtTime(0.18, t + off);
            g.gain.exponentialRampToValueAtTime(0.001, t + off + 0.16);
            osc.connect(g);
            g.connect(out);
            osc.start(t + off);
            osc.stop(t + off + 0.18);
          }
        }
        this.heartbeatTimer = window.setTimeout(beat, 950);
      };
      this.heartbeatTimer = window.setTimeout(beat, 150);
    }
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.78, this.ctx.currentTime, 0.04);
    }
  }

  setAmbientIntensity(active: boolean) {
    this.isPlaying = active;
    if (!this.droneGain || !this.ctx) return;
    this.droneGain.gain.setTargetAtTime(active ? 0.13 : 0.055, this.ctx.currentTime, 0.3);
  }

  private ready(): { ctx: AudioContext; out: GainNode } | null {
    if (this.muted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return null;
    return { ctx: this.ctx, out: this.masterGain };
  }

  playSmsBeep() {
    const r = this.ready();
    if (!r) return;
    const { ctx, out } = r;
    const t = ctx.currentTime;
    [988, 1318].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + i * 0.12);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.08, t + i * 0.12);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.12 + 0.16);
      osc.connect(g);
      g.connect(out);
      osc.start(t + i * 0.12);
      osc.stop(t + i * 0.12 + 0.18);
    });
  }

  playFootstep(onGravel = false) {
    const r = this.ready();
    if (!r || !this.noiseBuf) return;
    const { ctx, out } = r;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = (onGravel ? 1050 : 280) * (0.88 + Math.random() * 0.24);
    filter.Q.value = onGravel ? 0.9 : 2.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.095, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
    src.connect(filter);
    filter.connect(g);
    g.connect(out);
    src.start(t);
    src.stop(t + 0.095);
  }

  playFlashlightClick() {
    const r = this.ready();
    if (!r) return;
    const { ctx, out } = r;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1550, t);
    osc.frequency.exponentialRampToValueAtTime(320, t + 0.025);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.11, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.032);
    osc.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + 0.038);
  }

  playPipeSwing(hit: boolean) {
    const r = this.ready();
    if (!r) return;
    const { ctx, out } = r;
    const t = ctx.currentTime;
    if (this.noiseBuf) {
      const whoosh = ctx.createBufferSource();
      whoosh.buffer = this.noiseBuf;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(380, t);
      f.frequency.exponentialRampToValueAtTime(140, t + 0.18);
      const wg = ctx.createGain();
      wg.gain.setValueAtTime(0.18, t);
      wg.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      whoosh.connect(f);
      f.connect(wg);
      wg.connect(out);
      whoosh.start(t);
      whoosh.stop(t + 0.22);
    }
    if (hit) {
      const clang = ctx.createOscillator();
      clang.type = 'triangle';
      clang.frequency.setValueAtTime(240 * (0.92 + Math.random() * 0.16), t);
      clang.frequency.exponentialRampToValueAtTime(72, t + 0.22);
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(0.36, t);
      cg.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      clang.connect(cg);
      cg.connect(out);
      clang.start(t);
      clang.stop(t + 0.25);
    }
  }

  playPistolShot() {
    const r = this.ready();
    if (!r || !this.noiseBuf) return;
    const { ctx, out } = r;
    const t = ctx.currentTime;
    const crack = ctx.createBufferSource();
    crack.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(3400, t);
    f.frequency.exponentialRampToValueAtTime(140, t + 0.36);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.46, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
    crack.connect(f);
    f.connect(g);
    g.connect(out);
    crack.start(t);
    crack.stop(t + 0.4);

    const punch = ctx.createOscillator();
    punch.type = 'sawtooth';
    punch.frequency.setValueAtTime(160, t);
    punch.frequency.exponentialRampToValueAtTime(36, t + 0.16);
    const pg = ctx.createGain();
    pg.gain.setValueAtTime(0.36, t);
    pg.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    punch.connect(pg);
    pg.connect(out);
    punch.start(t);
    punch.stop(t + 0.2);
  }

  playReload() {
    const r = this.ready();
    if (!r) return;
    const { ctx, out } = r;
    const t = ctx.currentTime;
    [0, 0.34, 0.78].forEach((offset, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(480 + i * 210, t + offset);
      osc.frequency.exponentialRampToValueAtTime(160, t + offset + 0.05);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.09, t + offset);
      g.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.06);
      osc.connect(g);
      g.connect(out);
      osc.start(t + offset);
      osc.stop(t + offset + 0.065);
    });
  }

  playPickup(isKey = false) {
    const r = this.ready();
    if (!r) return;
    const { ctx, out } = r;
    const t = ctx.currentTime;
    const freqs = isKey ? [392, 523, 659] : [330, 440];
    freqs.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + i * 0.07);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.11, t + i * 0.07);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.07 + 0.26);
      osc.connect(g);
      g.connect(out);
      osc.start(t + i * 0.07);
      osc.stop(t + i * 0.07 + 0.28);
    });
  }

  playEnemyTelegraph(kind: 'stalker' | 'crawler' | 'lantern') {
    const r = this.ready();
    if (!r) return;
    const { ctx, out } = r;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = kind === 'lantern' ? 'sine' : 'sawtooth';
    const sF = kind === 'crawler' ? 320 : kind === 'lantern' ? 380 : 108;
    const eF = kind === 'crawler' ? 760 : kind === 'lantern' ? 1280 : 62;
    osc.frequency.setValueAtTime(sF, t);
    osc.frequency.exponentialRampToValueAtTime(eF, t + 0.34);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = kind === 'lantern' ? 1800 : 540;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.11, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
    osc.connect(f);
    f.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + 0.38);
  }

  playPlayerHurt() {
    const r = this.ready();
    if (!r) return;
    const { ctx, out } = r;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(125, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.3);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
    osc.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + 0.34);
  }

  playDoorUnlock() {
    const r = this.ready();
    if (!r) return;
    const { ctx, out } = r;
    const t = ctx.currentTime;
    [130, 174, 220].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + i * 0.11);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.18, t + i * 0.11);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.11 + 0.36);
      osc.connect(g);
      g.connect(out);
      osc.start(t + i * 0.11);
      osc.stop(t + i * 0.11 + 0.38);
    });
  }

  playTransitionSting() {
    this.playPianoNote(110.0, 0.13);
    setTimeout(() => this.playPianoNote(103.83, 0.1), 450);
  }

  playBeep(error = false) {
    const r = this.ready();
    if (!r) return;
    const { ctx, out } = r;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(error ? 165 : 720, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.08, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (error ? 0.22 : 0.06));
    osc.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + (error ? 0.24 : 0.07));
  }

  playVictory() {
    const notes = [164.81, 196.0, 246.94, 329.63];
    notes.forEach((f, i) => setTimeout(() => this.playPianoNote(f, 0.11), i * 380));
  }

  dispose() {
    if (this.pianoTimer !== null) window.clearTimeout(this.pianoTimer);
    if (this.heartbeatTimer !== null) window.clearTimeout(this.heartbeatTimer);
    this.pianoTimer = null;
    this.heartbeatTimer = null;
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.initialized = false;
  }
}
