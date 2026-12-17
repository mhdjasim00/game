/**
 * Lightweight Web Audio API synthesizer for satisfying build & UI feedback
 */
class SoundManager {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }

  _ensureCtx() {
    if (!this.enabled) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playTone(freq, duration = 0.08, type = 'sine', volume = 0.12, slideTo = null) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
      }
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    } catch {
      // Ignore audio errors
    }
  }

  place() {
    this.playTone(190, 0.09, 'triangle', 0.16, 110);
    setTimeout(() => this.playTone(320, 0.06, 'sine', 0.08), 25);
  }

  rotate() {
    this.playTone(480, 0.05, 'sine', 0.08, 600);
  }

  select() {
    this.playTone(540, 0.05, 'sine', 0.07);
  }

  delete() {
    this.playTone(260, 0.11, 'sawtooth', 0.08, 95);
  }

  door() {
    this.playTone(220, 0.12, 'triangle', 0.09, 300);
  }

  cash() {
    this.playTone(587.33, 0.08, 'sine', 0.11);
    setTimeout(() => this.playTone(880, 0.14, 'sine', 0.12), 70);
  }

  missionComplete() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      setTimeout(() => this.playTone(n, 0.18, 'triangle', 0.12), i * 85);
    });
  }

  error() {
    this.playTone(150, 0.14, 'square', 0.07, 110);
  }
}

export const sound = new SoundManager();
