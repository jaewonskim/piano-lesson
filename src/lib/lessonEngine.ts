import type {
  FingerNumber,
  Hand,
  LessonMeasure,
  LessonStep,
  MeasureColumnItem,
  ParsedMidiSong,
  PracticeMode,
  StepNote,
  TrackRole,
} from '../types/music';
import { decomposeBeats, quantizeBeatDuration } from './noteUtils';
import { computeLessonFingerings } from './fingering';

export interface BuildLessonResult {
  steps: LessonStep[];
  measures: LessonMeasure[];
  minMidi: number;
  maxMidi: number;
  totalNotes: number;
}

export function getDefaultTrackRoles(song: ParsedMidiSong): Record<number, TrackRole> {
  const roles: Record<number, TrackRole> = {};
  for (const t of song.tracks) {
    roles[t.index] = t.defaultRole;
  }
  return roles;
}

/**
 * Converts a parsed MIDI song into ordered interactive LessonSteps and measure-grouped
 * notation columns for VexFlow grand staff rendering.
 */
export function buildLesson(
  song: ParsedMidiSong,
  trackRoles: Record<number, TrackRole>,
  practiceMode: PracticeMode,
): BuildLessonResult {
  const ppq = song.ppq || 480;
  const [tsNum, tsDen] = song.timeSignature;
  const beatsPerMeasure = tsNum * (4 / tsDen); // in quarter notes
  const measureLengthTicks = Math.max(ppq, Math.round(beatsPerMeasure * ppq));
  const sixteenthTicks = ppq / 4;

  // Determine hand assignment and exclude disabled tracks
  const activeNotes = song.notes
    .map((n) => {
      const role = trackRoles[n.trackIndex] ?? 'auto';
      if (role === 'exclude') return null;
      const hand: Hand =
        role === 'right'
          ? 'right'
          : role === 'left'
            ? 'left'
            : n.midi >= 60
              ? 'right'
              : 'left';
      return { ...n, hand };
    })
    .filter((n): n is NonNullable<typeof n> => n !== null);

  if (activeNotes.length === 0) {
    return {
      steps: [],
      measures: [],
      minMidi: 48,
      maxMidi: 72,
      totalNotes: 0,
    };
  }

  // Group simultaneous notes into chords using a tolerance (handles human-played MIDI micro-offsets)
  const chordToleranceTicks = Math.max(18, Math.round(ppq * 0.08));
  activeNotes.sort((a, b) => a.ticks - b.ticks || a.midi - b.midi);

  interface RawGroup {
    startTick: number;
    startTime: number;
    notes: { midi: number; hand: Hand; durationTicks: number; velocity: number; finger?: FingerNumber }[];
  }

  const rawGroups: RawGroup[] = [];
  for (const n of activeNotes) {
    const last = rawGroups[rawGroups.length - 1];
    if (last && n.ticks - last.startTick <= chordToleranceTicks) {
      last.notes.push({
        midi: n.midi,
        hand: n.hand,
        durationTicks: n.durationTicks,
        velocity: n.velocity,
        finger: n.finger,
      });
    } else {
      rawGroups.push({
        startTick: n.ticks,
        startTime: n.time,
        notes: [
          {
            midi: n.midi,
            hand: n.hand,
            durationTicks: n.durationTicks,
            velocity: n.velocity,
            finger: n.finger,
          },
        ],
      });
    }
  }

  // Quantize groups to 16th-note grid & deduplicate identical pitches in same step
  const steps: LessonStep[] = [];
  let minMidi = 127;
  let maxMidi = 0;

  // Build steps only if they have notes matching the current practiceMode;
  // still keep other-hand notes visible on the score? Actually filtering by practiceMode
  // only for targetMidis while showing all notes muted lets students see musical context!
  // Let's keep every group that has at least one target note as a playable LessonStep.
  // Notes belonging to the non-practiced hand stay visible as reference in the score.
  for (let gIdx = 0; gIdx < rawGroups.length; gIdx++) {
    const group = rawGroups[gIdx];
    const nextGroup = rawGroups[gIdx + 1];

    // Deduplicate notes by pitch inside each hand
    const rightMap = new Map<number, StepNote>();
    const leftMap = new Map<number, StepNote>();
    const midiHands: Record<number, Hand> = {};

    for (const n of group.notes) {
      minMidi = Math.min(minMidi, n.midi);
      maxMidi = Math.max(maxMidi, n.midi);

      const map = n.hand === 'right' ? rightMap : leftMap;
      const existing = map.get(n.midi);
      if (!existing || n.durationTicks > existing.durationTicks) {
        map.set(n.midi, {
          midi: n.midi,
          hand: n.hand,
          durationTicks: n.durationTicks,
          velocity: n.velocity,
          finger: n.finger,
        });
      }
      midiHands[n.midi] = n.hand;
    }

    const rightNotes = [...rightMap.values()].sort((a, b) => a.midi - b.midi);
    const leftNotes = [...leftMap.values()].sort((a, b) => a.midi - b.midi);

    const targetNotes =
      practiceMode === 'both'
        ? [...rightNotes, ...leftNotes]
        : practiceMode === 'right'
          ? rightNotes
          : leftNotes;

    if (targetNotes.length === 0) {
      continue;
    }

    const targetMidis = [...new Set(targetNotes.map((n) => n.midi))].sort((a, b) => a - b);

    const quantizedTick = Math.round(group.startTick / sixteenthTicks) * sixteenthTicks;
    const measureIndex = Math.floor(quantizedTick / measureLengthTicks);
    const beatInMeasure = (quantizedTick - measureIndex * measureLengthTicks) / ppq;

    const avgDur = Math.max(...group.notes.map((n) => n.durationTicks));
    const deltaToNext = nextGroup ? nextGroup.startTick - group.startTick : avgDur;
    const stepDurationTicks = Math.max(sixteenthTicks, Math.min(avgDur, deltaToNext > 0 ? deltaToNext : avgDur));

    steps.push({
      index: steps.length,
      measureIndex,
      beatInMeasure,
      startTick: quantizedTick,
      startTime: group.startTime,
      stepDurationTicks,
      rightNotes,
      leftNotes,
      targetMidis,
      midiHands,
      midiFingers: {},
    });
  }

  // Solve ergonomic finger numbers (respecting any curated/explicit fingers already attached)
  computeLessonFingerings(steps, ppq);

  // Group steps into measures and build aligned columns for grand staff rendering
  const maxMeasureIndex = steps.reduce((acc, s) => Math.max(acc, s.measureIndex), 0);
  const stepsByMeasure = new Map<number, LessonStep[]>();
  for (const s of steps) {
    const arr = stepsByMeasure.get(s.measureIndex);
    if (arr) arr.push(s);
    else stepsByMeasure.set(s.measureIndex, [s]);
  }

  const measures: LessonMeasure[] = [];
  for (let mIdx = 0; mIdx <= maxMeasureIndex; mIdx++) {
    const mSteps = stepsByMeasure.get(mIdx) ?? [];
    if (mSteps.length === 0) continue;

    // Sort steps inside measure and merge any that landed on the exact same quantized beat
    // (rarely happens when chord tolerance is smaller than 16th quantization)
    const columns: MeasureColumnItem[] = [];
    let cursorBeat = 0;

    for (let i = 0; i < mSteps.length; i++) {
      const step = mSteps[i];
      const nextStep = mSteps[i + 1];

      const startBeat = Math.max(cursorBeat, Math.round(step.beatInMeasure * 4) / 4);
      if (startBeat - cursorBeat >= 0.25 && columns.length === 0 && startBeat < beatsPerMeasure) {
        // Add leading rest at start of measure if first note isn't on beat 1
        const restChunks = decomposeBeats(startBeat - cursorBeat);
        for (const chunk of restChunks) {
          columns.push({
            stepIndex: null,
            beatInMeasure: cursorBeat,
            duration: chunk,
            rightNotes: [],
            leftNotes: [],
          });
          cursorBeat += chunk.ticksRatio;
        }
      }

      const maxAvailBeats = nextStep
        ? Math.max(0.25, Math.round(nextStep.beatInMeasure * 4) / 4 - startBeat)
        : Math.max(0.25, beatsPerMeasure - startBeat);

      const rawDurBeats = Math.max(0.25, step.stepDurationTicks / ppq);
      // Use distance to next note if reasonable so notation looks smooth and natural
      const visualBeats = nextStep ? Math.min(maxAvailBeats, Math.max(rawDurBeats, maxAvailBeats)) : Math.min(rawDurBeats, maxAvailBeats);
      const duration = quantizeBeatDuration(visualBeats);

      columns.push({
        stepIndex: step.index,
        beatInMeasure: startBeat,
        duration,
        rightNotes: step.rightNotes,
        leftNotes: step.leftNotes,
      });
      cursorBeat = startBeat + duration.ticksRatio;
    }

    measures.push({
      index: mIdx,
      number: mIdx + 1,
      startTick: mIdx * measureLengthTicks,
      lengthTicks: measureLengthTicks,
      columns,
      stepIndices: mSteps.map((s) => s.index),
    });
  }

  return {
    steps,
    measures,
    minMidi: Number.isFinite(minMidi) && minMidi < 127 ? minMidi : 48,
    maxMidi: Number.isFinite(maxMidi) && maxMidi > 0 ? maxMidi : 72,
    totalNotes: activeNotes.length,
  };
}
