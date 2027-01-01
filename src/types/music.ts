export type Hand = 'right' | 'left';

export type TrackRole = 'auto' | 'right' | 'left' | 'exclude';

export type PracticeMode = 'both' | 'right' | 'left';

export type FingerNumber = 1 | 2 | 3 | 4 | 5;

export interface MidiNoteEvent {
  id: string;
  midi: number; // 0..127
  name: string; // e.g. "C4"
  ticks: number;
  durationTicks: number;
  time: number; // seconds
  duration: number; // seconds
  velocity: number; // 0..1
  trackIndex: number;
  channel: number;
  hand: Hand;
  /** Optional curated/explicit finger number (1=thumb .. 5=pinky). */
  finger?: FingerNumber;
}

export interface ParsedTrackInfo {
  index: number;
  name: string;
  instrumentName: string;
  channel: number;
  noteCount: number;
  avgMidi: number;
  minMidi: number;
  maxMidi: number;
  isPercussion: boolean;
  defaultRole: TrackRole;
}

export interface ParsedMidiSong {
  id: string;
  title: string;
  subtitle?: string;
  bpm: number;
  ppq: number;
  timeSignature: [number, number]; // e.g. [4, 4]
  keySignature: string; // VexFlow key sig e.g. "C", "G", "F", "Dm"
  useFlats: boolean;
  duration: number; // seconds
  durationTicks: number;
  tracks: ParsedTrackInfo[];
  notes: MidiNoteEvent[];
  source: 'sample' | 'upload';
}

export interface StepNote {
  midi: number;
  hand: Hand;
  durationTicks: number;
  velocity: number;
  finger?: FingerNumber;
}

export interface LessonStep {
  index: number;
  measureIndex: number;
  /** Beat offset inside the measure (in quarter-note units). */
  beatInMeasure: number;
  /** Quantized tick position relative to the start of the song. */
  startTick: number;
  /** Raw start time in seconds (for preview playback). */
  startTime: number;
  /** Quantized duration in ticks until the next event (or end of note). */
  stepDurationTicks: number;
  /** Notes belonging to the right hand (treble staff) at this step. */
  rightNotes: StepNote[];
  /** Notes belonging to the left hand (bass staff) at this step. */
  leftNotes: StepNote[];
  /** All required unique MIDI note numbers for the current practice mode. */
  targetMidis: number[];
  /** Map from midi pitch to assigned hand for coloring. */
  midiHands: Record<number, Hand>;
  /** Map from midi pitch to suggested finger number (1..5). */
  midiFingers: Record<number, FingerNumber>;
}

export interface NotationDuration {
  vexDuration: 'w' | 'h' | 'q' | '8' | '16';
  dots: number;
  ticksRatio: number; // in quarter notes (e.g. 1 = quarter, 0.5 = eighth)
}

export interface MeasureColumnItem {
  /** null means this column is a leading/gap rest (non-playable). */
  stepIndex: number | null;
  beatInMeasure: number;
  duration: NotationDuration;
  rightNotes: StepNote[];
  leftNotes: StepNote[];
}

export interface LessonMeasure {
  index: number;
  number: number; // 1-based display number
  startTick: number;
  lengthTicks: number;
  columns: MeasureColumnItem[];
  stepIndices: number[];
}

export interface MidiDeviceInfo {
  id: string;
  name: string;
  manufacturer: string;
  state: 'connected' | 'disconnected';
}
