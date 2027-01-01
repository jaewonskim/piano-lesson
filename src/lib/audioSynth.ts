import { midiToFrequency } from './noteUtils';

interface ActiveVoice {
  stop: () => void;
}

class PianoAudioSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeVoices = new Map<number, ActiveVoice>();
  private previewTimers: number[] = [];

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.55;

      // Subtle compressor prevents clipping on large chords
      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 18;
      compressor.ratio.value = 4;
      this.masterGain.connect(compressor);
      compressor.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  playNote(midi: number, velocity = 0.78, durationSec = 1.4): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    // Retrigger cleanly if already sounding
    this.stopNote(midi);

    const now = ctx.currentTime;
    const freq = midiToFrequency(midi);
    const vel = Math.max(0.15, Math.min(1, velocity));

    const voiceGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    // Brighter on higher velocity, warmer on bass notes
    const baseCutoff = Math.min(5200, Math.max(700, freq * (2.6 + vel * 3.8)));
    filter.frequency.setValueAtTime(baseCutoff * 1.35, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(400, baseCutoff * 0.45), now + Math.min(1.6, durationSec));
    filter.Q.value = 0.8;

    const osc1 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, now);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, now);
    const osc2Gain = ctx.createGain();
    osc2Gain.gain.value = 0.22 * vel;

    const osc3 = ctx.createOscillator();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(freq * 3, now);
    const osc3Gain = ctx.createGain();
    osc3Gain.gain.value = 0.06 * vel;

    osc1.connect(filter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);
    osc3.connect(osc3Gain);
    osc3Gain.connect(filter);

    filter.connect(voiceGain);
    voiceGain.connect(this.masterGain);

    // Warm piano-like attack and exponential decay
    const peak = 0.34 * vel;
    voiceGain.gain.setValueAtTime(0.0001, now);
    voiceGain.gain.linearRampToValueAtTime(peak, now + 0.012);
    voiceGain.gain.exponentialRampToValueAtTime(peak * 0.42, now + 0.16);
    voiceGain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc1.start(now);
    osc2.start(now);
    osc3.start(now);

    const stopAt = now + durationSec + 0.05;
    osc1.stop(stopAt);
    osc2.stop(stopAt);
    osc3.stop(stopAt);

    let stopped = false;
    const stop = () => {
      if (stopped) return;
      stopped = true;
      const t = ctx.currentTime;
      try {
        voiceGain.gain.cancelScheduledValues(t);
        voiceGain.gain.setValueAtTime(Math.max(0.0001, voiceGain.gain.value), t);
        voiceGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
        osc1.stop(t + 0.14);
        osc2.stop(t + 0.14);
        osc3.stop(t + 0.14);
      } catch {
        // Already stopped
      }
      if (this.activeVoices.get(midi)?.stop === stop) {
        this.activeVoices.delete(midi);
      }
    };

    this.activeVoices.set(midi, { stop });
    osc1.onended = () => {
      if (this.activeVoices.get(midi)?.stop === stop) {
        this.activeVoices.delete(midi);
      }
    };
  }

  stopNote(midi: number): void {
    const existing = this.activeVoices.get(midi);
    if (existing) {
      existing.stop();
      this.activeVoices.delete(midi);
    }
  }

  playWrongTone(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(118, now + 0.14);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 520;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.08, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  playChordPreview(midis: number[], durationSec = 0.9): void {
    for (const m of midis) {
      this.playNote(m, 0.7, durationSec);
    }
  }

  playSequence(
    events: { midis: number[]; timeSec: number; durationSec: number; stepIndex: number }[],
    onStep?: (stepIndex: number) => void,
    onDone?: () => void,
  ): void {
    this.stopPreview();
    if (events.length === 0) {
      onDone?.();
      return;
    }
    const baseTime = events[0].timeSec;
    for (const ev of events) {
      const delayMs = Math.max(0, (ev.timeSec - baseTime) * 1000);
      const id = window.setTimeout(() => {
        onStep?.(ev.stepIndex);
        this.playChordPreview(ev.midis, Math.max(0.35, Math.min(1.6, ev.durationSec * 1.15)));
      }, delayMs);
      this.previewTimers.push(id);
    }
    const last = events[events.length - 1];
    const endDelayMs = Math.max(0, (last.timeSec - baseTime + Math.max(0.6, last.durationSec)) * 1000);
    const doneId = window.setTimeout(() => {
      this.previewTimers = [];
      onDone?.();
    }, endDelayMs);
    this.previewTimers.push(doneId);
  }

  stopPreview(): void {
    for (const id of this.previewTimers) {
      window.clearTimeout(id);
    }
    this.previewTimers = [];
    for (const voice of this.activeVoices.values()) {
      voice.stop();
    }
    this.activeVoices.clear();
  }
}

export const pianoSynth = new PianoAudioSynth();
