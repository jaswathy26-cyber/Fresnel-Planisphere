/**
 * Lightweight Web Audio API sound effects (no external audio files).
 */
window.FP = window.FP || {};

FP.Audio = {
  ctx: null,
  muted: false,

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume();
    }
    return this.ctx;
  },

  tone(freq, duration = 0.08, type = "sine", gainVal = 0.08, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  },

  playRotate() {
    this.tone(240, 0.05, "triangle", 0.05);
  },

  playAlign() {
    this.tone(523.25, 0.14, "sine", 0.07);
    this.tone(659.25, 0.18, "sine", 0.06, 0.06);
  },

  playBridge() {
    this.tone(440, 0.2, "sine", 0.07);
    this.tone(554.37, 0.22, "sine", 0.06, 0.04);
  },

  playFogWarning() {
    this.tone(130, 0.35, "sawtooth", 0.04);
  },

  playPortal() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.tone(f, 0.25, "sine", 0.07, i * 0.07);
    });
  },

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }
};
