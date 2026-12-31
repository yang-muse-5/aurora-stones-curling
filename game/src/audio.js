// All sound is synthesised with WebAudio: granite clicks, the hush of a
// sliding stone, brush swishes and a small chime for a scored end.
// Nothing is loaded from disk or network.

export class RinkAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.slideGain = null;
    this.sweepGain = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.85;
    this.master.connect(this.ctx.destination);

    // Looping filtered noise for the sliding stone and for sweeping.
    const noise = this.makeNoiseSource();
    const slideFilter = this.ctx.createBiquadFilter();
    slideFilter.type = "bandpass";
    slideFilter.frequency.value = 420;
    slideFilter.Q.value = 0.7;
    this.slideGain = this.ctx.createGain();
    this.slideGain.gain.value = 0;
    noise.connect(slideFilter).connect(this.slideGain).connect(this.master);

    const sweepNoise = this.makeNoiseSource();
    const sweepFilter = this.ctx.createBiquadFilter();
    sweepFilter.type = "highpass";
    sweepFilter.frequency.value = 1800;
    this.sweepGain = this.ctx.createGain();
    this.sweepGain.gain.value = 0;
    sweepNoise.connect(sweepFilter).connect(this.sweepGain).connect(this.master);
  }

  makeNoiseSource() {
    const len = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.start();
    return source;
  }

  setSlide(speed01, sweeping) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const slide = this.muted ? 0 : Math.min(0.16, speed01 * 0.16);
    const sweep = this.muted || !sweeping ? 0 : 0.07;
    this.slideGain.gain.setTargetAtTime(slide, t, 0.08);
    this.sweepGain.gain.setTargetAtTime(sweep, t, 0.05);
  }

  click(strength) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(1900 + strength * 900, t);
    osc.frequency.exponentialRampToValueAtTime(700, t + 0.07);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.25 * strength + 0.03, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  release() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(240, t);
    osc.frequency.exponentialRampToValueAtTime(150, t + 0.18);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.22);
  }

  chime(points) {
    if (!this.ctx || this.muted) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    for (let i = 0; i < Math.min(4, Math.max(1, points)); i++) {
      const t = this.ctx.currentTime + i * 0.13;
      const osc = this.ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = notes[i];
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.14, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
      osc.connect(gain).connect(this.master);
      osc.start(t);
      osc.stop(t + 0.75);
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) this.setSlide(0, false);
    return this.muted;
  }
}
