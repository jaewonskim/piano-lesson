import type { NotationDuration } from '../types/music';

const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

const SOLFEGE_SHARP = ['도', '도#', '레', '레#', '미', '파', '파#', '솔', '솔#', '라', '라#', '시'] as const;
const SOLFEGE_FLAT = ['도', '레b', '레', '미b', '미', '파', '솔b', '솔', '라b', '라', '시b', '시'] as const;

const FLAT_KEY_SIGS = new Set([
  'F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Cb',
  'Dm', 'Gm', 'Cm', 'Fm', 'Bbm', 'Ebm', 'Abm',
]);

const VALID_VEX_KEYS = new Set([
  'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#',
  'F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Cb',
  'Am', 'Em', 'Bm', 'F#m', 'C#m', 'G#m', 'D#m', 'A#m',
  'Dm', 'Gm', 'Cm', 'Fm', 'Bbm', 'Ebm', 'Abm',
]);

export function normalizeVexKeySignature(key: string, scale?: string): { keySignature: string; useFlats: boolean } {
  const cleaned = (key || 'C').trim();
  const isMinor = scale?.toLowerCase() === 'minor' && !cleaned.endsWith('m');
  const candidate = isMinor ? `${cleaned}m` : cleaned;
  const keySignature = VALID_VEX_KEYS.has(candidate)
    ? candidate
    : VALID_VEX_KEYS.has(cleaned)
      ? cleaned
      : 'C';
  return {
    keySignature,
    useFlats: FLAT_KEY_SIGS.has(keySignature),
  };
}

/**
 * Returns the accidental set implied by a VexFlow key signature,
 * mapping uppercase pitch letter (A..G) to '#', 'b', or ''.
 */
export function getKeySignatureAccidentals(keySignature: string): Record<string, string> {
  const majorMap: Record<string, string[]> = {
    C: [], Am: [],
    G: ['F#'], Em: ['F#'],
    D: ['F#', 'C#'], Bm: ['F#', 'C#'],
    A: ['F#', 'C#', 'G#'], 'F#m': ['F#', 'C#', 'G#'],
    E: ['F#', 'C#', 'G#', 'D#'], 'C#m': ['F#', 'C#', 'G#', 'D#'],
    B: ['F#', 'C#', 'G#', 'D#', 'A#'], 'G#m': ['F#', 'C#', 'G#', 'D#', 'A#'],
    'F#': ['F#', 'C#', 'G#', 'D#', 'A#', 'E#'], 'D#m': ['F#', 'C#', 'G#', 'D#', 'A#', 'E#'],
    'C#': ['F#', 'C#', 'G#', 'D#', 'A#', 'E#', 'B#'], 'A#m': ['F#', 'C#', 'G#', 'D#', 'A#', 'E#', 'B#'],
    F: ['Bb'], Dm: ['Bb'],
    Bb: ['Bb', 'Eb'], Gm: ['Bb', 'Eb'],
    Eb: ['Bb', 'Eb', 'Ab'], Cm: ['Bb', 'Eb', 'Ab'],
    Ab: ['Bb', 'Eb', 'Ab', 'Db'], Fm: ['Bb', 'Eb', 'Ab', 'Db'],
    Db: ['Bb', 'Eb', 'Ab', 'Db', 'Gb'], Bbm: ['Bb', 'Eb', 'Ab', 'Db', 'Gb'],
    Gb: ['Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Cb'], Ebm: ['Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Cb'],
    Cb: ['Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Cb', 'Fb'], Abm: ['Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Cb', 'Fb'],
  };

  const result: Record<string, string> = {};
  const list = majorMap[keySignature] ?? [];
  for (const item of list) {
    result[item[0]] = item.slice(1);
  }
  return result;
}

export function midiToNoteName(midi: number, useFlats = false): string {
  const safe = Math.max(0, Math.min(127, Math.round(midi)));
  const pc = safe % 12;
  const octave = Math.floor(safe / 12) - 1;
  const names = useFlats ? FLAT_NAMES : SHARP_NAMES;
  return `${names[pc]}${octave}`;
}

export function midiToSolfege(midi: number, useFlats = false): string {
  const safe = Math.max(0, Math.min(127, Math.round(midi)));
  const pc = safe % 12;
  const names = useFlats ? SOLFEGE_FLAT : SOLFEGE_SHARP;
  return names[pc];
}

export function midiToFullLabel(midi: number, useFlats = false): string {
  return `${midiToSolfege(midi, useFlats)} (${midiToNoteName(midi, useFlats)})`;
}

export function isBlackKey(midi: number): boolean {
  const pc = ((midi % 12) + 12) % 12;
  return pc === 1 || pc === 3 || pc === 6 || pc === 8 || pc === 10;
}

export function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Converts a MIDI note number to VexFlow key string (e.g. "c#/4") and
 * the written accidental (if any) considering the key signature & measure state.
 */
export function midiToVexKey(
  midi: number,
  useFlats: boolean,
): { key: string; letter: string; accidental: string; octave: number } {
  const safe = Math.max(21, Math.min(108, Math.round(midi)));
  const pc = safe % 12;
  const octave = Math.floor(safe / 12) - 1;
  const name = (useFlats ? FLAT_NAMES : SHARP_NAMES)[pc];
  const letter = name[0];
  const accidental = name.slice(1); // '', '#', or 'b'
  return {
    key: `${letter.toLowerCase()}${accidental}/${octave}`,
    letter,
    accidental,
    octave,
  };
}

const DURATION_TABLE: NotationDuration[] = [
  { vexDuration: 'w', dots: 0, ticksRatio: 4 },
  { vexDuration: 'h', dots: 1, ticksRatio: 3 },
  { vexDuration: 'h', dots: 0, ticksRatio: 2 },
  { vexDuration: 'q', dots: 1, ticksRatio: 1.5 },
  { vexDuration: 'q', dots: 0, ticksRatio: 1 },
  { vexDuration: '8', dots: 1, ticksRatio: 0.75 },
  { vexDuration: '8', dots: 0, ticksRatio: 0.5 },
  { vexDuration: '16', dots: 0, ticksRatio: 0.25 },
];

/**
 * Maps a duration in quarter-note beats to the closest standard VexFlow rhythmic value.
 */
export function quantizeBeatDuration(beats: number): NotationDuration {
  const clamped = Math.max(0.25, Math.min(4, beats));
  let best = DURATION_TABLE[4]; // quarter
  let minDiff = Infinity;
  for (const item of DURATION_TABLE) {
    const diff = Math.abs(item.ticksRatio - clamped);
    if (diff < minDiff) {
      minDiff = diff;
      best = item;
    }
  }
  return best;
}

/**
 * Splits an arbitrary duration in quarter notes into standard rest/note chunks
 * (largest first, down to 16th) so measure gaps stay clean and readable.
 */
export function decomposeBeats(beats: number): NotationDuration[] {
  const chunks: NotationDuration[] = [];
  let remaining = Math.round(beats * 4) / 4; // snap to 16th grid
  let safety = 0;
  while (remaining >= 0.25 && safety < 16) {
    safety++;
    const match = DURATION_TABLE.find((d) => d.ticksRatio <= remaining + 0.001);
    if (!match) break;
    chunks.push(match);
    remaining = Math.round((remaining - match.ticksRatio) * 4) / 4;
  }
  return chunks;
}

export function formatDurationTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
