class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  private ensureCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(next: boolean) {
    this.muted = next;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    delay = 0
  ) {
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playBlockSnap() {
    this.playTone(540 + Math.random() * 40, 0.07, 'triangle', 0.07);
  }

  public playMove() {
    this.playTone(420 + Math.random() * 25, 0.08, 'sine', 0.06);
  }

  public playTurn() {
    this.playTone(340, 0.07, 'triangle', 0.055);
  }

  public playCollect() {
    this.playTone(660, 0.1, 'sine', 0.08, 0);
    this.playTone(880, 0.14, 'sine', 0.08, 0.07);
  }

  public playBump() {
    this.playTone(155, 0.16, 'sawtooth', 0.07);
  }

  public playQuizOpen() {
    this.playTone(523.25, 0.1, 'triangle', 0.07, 0);
    this.playTone(659.25, 0.12, 'triangle', 0.07, 0.08);
  }

  public playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.18, 'triangle', 0.08, idx * 0.09);
    });
  }

  public playClick() {
    this.playTone(610, 0.045, 'sine', 0.045);
  }
}

export const soundEngine = new SoundEngine();
