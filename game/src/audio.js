// 星尘拾遗 — all sound is synthesised with WebAudio: no audio files, no network.
// Short oscillator blips for scans and pickups, a filtered noise loop for thrust.
export function createAudio() {
  const audio = {
    ctx: null,
    muted: false,
    thrustGain: null,
    thrustSource: null,
  };

  function ensure() {
    if (audio.ctx) {
      if (audio.ctx.state === 'suspended') audio.ctx.resume();
      return true;
    }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return false;
      audio.ctx = new Ctx();
      // Thrust: looped white noise through a low-pass filter, gain follows thrust.
      const len = audio.ctx.sampleRate * 1;
      const buffer = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      const source = audio.ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const filter = audio.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      const gain = audio.ctx.createGain();
      gain.gain.value = 0;
      source.connect(filter);
      filter.connect(gain);
      gain.connect(audio.ctx.destination);
      source.start();
      audio.thrustGain = gain;
      audio.thrustSource = source;
      return true;
    } catch {
      return false;
    }
  }

  /** Call from any user gesture so the context is allowed to start. */
  audio.unlock = () => { ensure(); };

  /** Set the thrust loop volume (0 when not thrusting). */
  audio.setThrust = (on) => {
    if (!ensure() || !audio.thrustGain) return;
    const target = audio.muted || !on ? 0 : 0.05;
    audio.thrustGain.gain.setTargetAtTime(target, audio.ctx.currentTime, 0.08);
  };

  function tone(freqStart, freqEnd, duration, type, volume, when = 0) {
    if (!ensure() || audio.muted) return;
    const t0 = audio.ctx.currentTime + when;
    const osc = audio.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t0 + duration);
    const gain = audio.ctx.createGain();
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(audio.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.05);
  }

  audio.scanStart = () => tone(520, 1180, 0.5, 'sine', 0.10);
  audio.relic = () => {
    tone(523, 523, 0.16, 'triangle', 0.12);
    tone(659, 659, 0.16, 'triangle', 0.12, 0.12);
    tone(784, 784, 0.3, 'triangle', 0.12, 0.24);
  };
  audio.pod = () => {
    tone(660, 660, 0.1, 'square', 0.05);
    tone(880, 880, 0.14, 'square', 0.05, 0.09);
  };
  audio.hit = () => tone(160, 60, 0.25, 'sawtooth', 0.12);
  audio.win = () => {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.4, 'triangle', 0.11, i * 0.15));
  };
  audio.lose = () => tone(320, 90, 0.9, 'sine', 0.10);
  audio.click = () => tone(900, 700, 0.06, 'sine', 0.06);
  audio.toggleMute = () => {
    audio.muted = !audio.muted;
    if (audio.thrustGain) audio.thrustGain.gain.value = 0;
    return audio.muted;
  };
  return audio;
}
