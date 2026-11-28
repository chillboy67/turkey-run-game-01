// Tiny synthesised sound effects with WebAudio: no audio files, no network. Everything is
// guarded, so a browser without audio (or a screenshot run) simply stays silent.

export function createSound() {
  let context = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (context !== null) return context !== false;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) {
        context = false;
        return false;
      }
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.16;
      master.connect(context.destination);
    } catch {
      context = false;
      return false;
    }
    return true;
  }

  /** Resume the context from a user gesture; browsers start it suspended. */
  function unlock() {
    if (!ensure() || context.state !== 'suspended') return;
    context.resume().catch(() => {});
  }

  function tone(frequency, duration, type, when, slideTo) {
    if (!ensure() || muted || context.state !== 'running') return;
    try {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const start = context.currentTime + (when || 0);
      oscillator.type = type || 'sine';
      oscillator.frequency.setValueAtTime(frequency, start);
      if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
      gain.gain.setValueAtTime(0.9, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      oscillator.connect(gain);
      gain.connect(master);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.02);
    } catch {
      // Silence is always an acceptable fallback.
    }
  }

  function noise(duration, when) {
    if (!ensure() || muted || context.state !== 'running') return;
    try {
      const length = Math.max(1, Math.floor(context.sampleRate * duration));
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let index = 0; index < length; index += 1) data[index] = (Math.random() * 2 - 1) * (1 - index / length);
      const source = context.createBufferSource();
      const gain = context.createGain();
      const start = context.currentTime + (when || 0);
      gain.gain.setValueAtTime(0.7, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      source.buffer = buffer;
      source.connect(gain);
      gain.connect(master);
      source.start(start);
    } catch {
      // Silence is always an acceptable fallback.
    }
  }

  return {
    unlock,
    toggleMute() {
      muted = !muted;
      return muted;
    },
    jump() {
      tone(320, 0.16, 'square', 0, 640);
    },
    land() {
      noise(0.06, 0);
    },
    corn() {
      tone(660, 0.09, 'sine', 0);
      tone(880, 0.12, 'sine', 0.07);
    },
    feather() {
      tone(523, 0.1, 'triangle', 0);
      tone(659, 0.1, 'triangle', 0.08);
      tone(784, 0.16, 'triangle', 0.16);
    },
    pie() {
      tone(392, 0.12, 'triangle', 0);
      tone(523, 0.12, 'triangle', 0.1);
      tone(659, 0.2, 'triangle', 0.2);
    },
    hit() {
      tone(160, 0.25, 'sawtooth', 0, 60);
      noise(0.18, 0);
    },
    click() {
      tone(520, 0.06, 'sine', 0);
    },
    escaped() {
      [523, 659, 784, 1047].forEach((frequency, index) => tone(frequency, 0.22, 'triangle', index * 0.13));
    },
    caught() {
      [392, 330, 262, 196].forEach((frequency, index) => tone(frequency, 0.28, 'sawtooth', index * 0.16));
    },
  };
}
