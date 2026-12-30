/**
 * MindLab — Lightweight Web Audio API sound synthesizer
 */
(function () {
  const STORAGE_KEY = 'mindlab_sound_enabled';
  let ctx = null;
  let enabled = localStorage.getItem(STORAGE_KEY) !== 'false';

  function ensureContext() {
    if (!enabled) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playTone(freq, duration = 0.09, type = 'sine', volume = 0.08) {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  const PAD_NOTES = [261.63, 293.66, 329.63, 349.23, 392.0, 440.0, 493.88, 523.25, 587.33];

  window.MindSound = {
    isEnabled() {
      return enabled;
    },
    toggle() {
      enabled = !enabled;
      localStorage.setItem(STORAGE_KEY, String(enabled));
      if (enabled) this.click();
      return enabled;
    },
    click() {
      playTone(440, 0.055, 'triangle', 0.05);
    },
    flip() {
      playTone(520, 0.05, 'sine', 0.045);
    },
    correct() {
      playTone(523.25, 0.09, 'sine', 0.07);
      setTimeout(() => playTone(659.25, 0.13, 'sine', 0.07), 65);
    },
    match() {
      playTone(587.33, 0.09, 'triangle', 0.075);
      setTimeout(() => playTone(783.99, 0.14, 'triangle', 0.075), 70);
    },
    error() {
      playTone(190, 0.16, 'sawtooth', 0.05);
    },
    pad(index) {
      playTone(PAD_NOTES[index % PAD_NOTES.length], 0.22, 'sine', 0.085);
    },
    win() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => {
        setTimeout(() => playTone(n, 0.2, 'triangle', 0.07), i * 85);
      });
    },
    go() {
      playTone(698.46, 0.12, 'triangle', 0.07);
    },
  };
})();
