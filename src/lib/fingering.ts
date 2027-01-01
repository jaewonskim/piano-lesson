import type { FingerNumber, Hand, LessonStep, StepNote } from '../types/music';
import { isBlackKey } from './noteUtils';

/**
 * Converts a MIDI pitch to a continuous white-key coordinate (C4=28.0, D4=29.0, ...).
 * Black keys sit halfway between adjacent white keys (C#4=28.5).
 * Mirrors for left hand so finger 1 (thumb) is always on the lower-coord side.
 */
const PC_TO_WHITE_POS: readonly number[] = [
  0,   // C
  0.5, // C#
  1,   // D
  1.5, // D#
  2,   // E
  3,   // F
  3.5, // F#
  4,   // G
  4.5, // G#
  5,   // A
  5.5, // A#
  6,   // B
];

function handCoord(midi: number, hand: Hand): number {
  const octave = Math.floor(midi / 12) - 1;
  const pc = ((midi % 12) + 12) % 12;
  const whitePos = octave * 7 + PC_TO_WHITE_POS[pc];
  return hand === 'right' ? whitePos : -whitePos;
}

// Comfortable white-key span [minIdeal, ideal, maxComfort, maxHard] for ordered pair f1 < f2
const PAIR_SPAN: Record<string, [number, number, number, number]> = {
  '1-2': [0.5, 1.5, 3.0, 4.5],
  '1-3': [1.0, 2.5, 4.5, 6.0],
  '1-4': [1.5, 3.5, 5.5, 7.0],
  '1-5': [2.5, 4.5, 7.0, 8.5],
  '2-3': [0.5, 1.0, 2.0, 3.5],
  '2-4': [1.0, 2.0, 3.5, 5.0],
  '2-5': [1.5, 3.5, 5.0, 6.5],
  '3-4': [0.5, 1.0, 2.0, 3.0],
  '3-5': [1.0, 2.0, 3.5, 4.5],
  '4-5': [0.5, 1.0, 1.5, 2.5],
};

function getPairSpan(a: FingerNumber, b: FingerNumber): [number, number, number, number] {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  return PAIR_SPAN[`${lo}-${hi}`] ?? [1, 2, 4, 6];
}

function blackKeyPenalty(midi: number, finger: FingerNumber): number {
  if (!isBlackKey(midi)) return 0;
  if (finger === 1) return 3.8; // Avoid thumb on black key when possible
  if (finger === 5) return 1.9; // Mild preference against pinky on black key
  return -0.25; // Fingers 2/3/4 naturally fit raised black keys
}

function fingerPreferenceCost(finger: FingerNumber): number {
  switch (finger) {
    case 1: return 0.1;
    case 2: return 0.0;
    case 3: return 0.0;
    case 4: return 0.35;
    case 5: return 0.55;
  }
}

/**
 * Generates all strictly increasing finger combinations of length k from [1,2,3,4,5].
 */
function generateChordFingerings(k: number): FingerNumber[][] {
  if (k <= 0) return [];
  if (k === 1) return [[1], [2], [3], [4], [5]];
  if (k > 5) {
    // Fallback for giant >5-note chords in a single hand
    const out: FingerNumber[] = [];
    for (let i = 0; i < k; i++) {
      out.push((Math.min(5, Math.floor((i / (k - 1)) * 4) + 1)) as FingerNumber);
    }
    return [out];
  }

  const results: FingerNumber[][] = [];
  const all: FingerNumber[] = [1, 2, 3, 4, 5];
  const backtrack = (start: number, picked: FingerNumber[]) => {
    if (picked.length === k) {
      results.push(picked.slice());
      return;
    }
    const need = k - picked.length;
    for (let i = start; i <= all.length - need; i++) {
      picked.push(all[i]);
      backtrack(i + 1, picked);
      picked.pop();
    }
  };
  backtrack(0, []);
  return results;
}

function chordInternalCost(
  notes: StepNote[],
  fingers: FingerNumber[],
  hand: Hand,
): number {
  let cost = 0;
  for (let i = 0; i < notes.length; i++) {
    cost += blackKeyPenalty(notes[i].midi, fingers[i]);
    cost += fingerPreferenceCost(fingers[i]) * 0.4;
  }

  // Pairwise span ergonomic cost inside the chord
  for (let i = 0; i < notes.length - 1; i++) {
    const f1 = fingers[i];
    const f2 = fingers[i + 1];
    const d = Math.abs(handCoord(notes[i + 1].midi, hand) - handCoord(notes[i].midi, hand));
    const [minIdeal, ideal, maxComfort, maxHard] = getPairSpan(f1, f2);

    if (d < minIdeal) {
      cost += (minIdeal - d) * 3.5;
    } else if (d > maxHard) {
      cost += 12 + (d - maxHard) * 8;
    } else if (d > maxComfort) {
      cost += 2.5 + (d - maxComfort) * 3.2;
    } else {
      cost += Math.abs(d - ideal) * 0.7;
    }
  }

  // Outer span check for 3+ note chords
  if (notes.length >= 3) {
    const first = 0;
    const last = notes.length - 1;
    const dOuter = Math.abs(handCoord(notes[last].midi, hand) - handCoord(notes[first].midi, hand));
    const [, idealOuter, maxComfortOuter, maxHardOuter] = getPairSpan(fingers[first], fingers[last]);
    if (dOuter > maxHardOuter) {
      cost += 14 + (dOuter - maxHardOuter) * 8;
    } else if (dOuter > maxComfortOuter) {
      cost += 3 + (dOuter - maxComfortOuter) * 3.5;
    } else {
      cost += Math.abs(dOuter - idealOuter) * 0.45;
    }

    // Prefer classic triad fingering 1-3-5 slightly when span is <= 5 white keys
    if (notes.length === 3 && fingers[0] === 1 && fingers[1] === 3 && fingers[2] === 5 && dOuter <= 5.5) {
      cost -= 1.0;
    }
    // Slight preference for 1-2-4 on close/first-inversion triads spanning a 6th
    if (notes.length === 3 && fingers[0] === 1 && fingers[1] === 2 && fingers[2] === 5 && dOuter >= 5 && dOuter <= 6.5) {
      cost -= 0.7;
    }
  }

  return cost;
}

function transitionCost(
  prevNotes: StepNote[],
  prevFingers: FingerNumber[],
  currNotes: StepNote[],
  currFingers: FingerNumber[],
  hand: Hand,
  gapBeats: number,
): number {
  // Large gap/rest allows natural hand repositioning
  const resetFactor = gapBeats >= 2.0 ? 0.25 : gapBeats >= 1.0 ? 0.6 : 1.0;

  // Single-note to single-note: exact ergonomic transition rules
  if (prevNotes.length === 1 && currNotes.length === 1) {
    const m1 = prevNotes[0].midi;
    const m2 = currNotes[0].midi;
    const f1 = prevFingers[0];
    const f2 = currFingers[0];
    const c1 = handCoord(m1, hand);
    const c2 = handCoord(m2, hand);
    const delta = c2 - c1; // >0 means moving toward pinky side, <0 toward thumb side
    const absD = Math.abs(delta);

    // Same exact pitch repeated
    if (m1 === m2) {
      return f1 === f2 ? -0.9 : 1.4;
    }

    const dirSame = (delta > 0 && f2 > f1) || (delta < 0 && f2 < f1);
    const isThumbUnder = delta > 0 && f2 === 1 && f1 >= 2 && f1 <= 4;
    const isCrossOver = delta < 0 && f1 === 1 && f2 >= 2 && f2 <= 4;
    const b1 = isBlackKey(m1);
    const b2 = isBlackKey(m2);

    let cost = 0;

    if (dirSame) {
      const [minIdeal, ideal, maxComfort, maxHard] = getPairSpan(f1, f2);
      if (absD < minIdeal) {
        cost += (minIdeal - absD) * 2.2;
      } else if (absD > maxHard) {
        cost += 9 + (absD - maxHard) * 3.0;
      } else if (absD > maxComfort) {
        cost += 2.2 + (absD - maxComfort) * 1.9;
      } else {
        cost += Math.abs(absD - ideal) * 0.85;
      }
      // Small bonus for using consecutive fingers on adjacent steps
      if (absD <= 1.0 && Math.abs(f2 - f1) === 1) {
        cost -= 0.65;
      }
    } else if (isThumbUnder) {
      // Classic scale thumb-under (e.g. RH 3->1 moving up)
      if (absD <= 1.5) {
        cost += 1.6;
        if (b1 && !b2) cost -= 0.9; // Very natural: black key -> thumb on white!
        if (!b1 && b2) cost += 4.2; // Awkward: white -> thumb on black
      } else {
        cost += 3.5 + absD * 1.5;
      }
      if (f1 === 5) cost += 4.0; // Avoid 5->1 step under
    } else if (isCrossOver) {
      // Classic scale cross-over (e.g. RH 1->3 moving down)
      if (absD <= 1.5) {
        cost += 1.6;
        if (!b1 && b2) cost -= 0.8; // Very natural: thumb white -> finger on black
        if (b1 && !b2) cost += 3.8;
      } else {
        cost += 3.5 + absD * 1.5;
      }
      if (f2 === 5) cost += 4.0;
    } else if (f1 === f2) {
      // Same finger hopping to a different pitch (avoid on close notes, ok on huge leaps)
      cost += absD <= 1.5 ? 5.2 : 2.8 + absD * 0.4;
    } else {
      // Non-standard reverse finger crossing (e.g., 4->2 going up)
      cost += 6.5 + absD * 1.4;
    }

    return cost * resetFactor;
  }

  // Chord / mixed transition: compare closest/outer anchor notes
  const prevCenter = (handCoord(prevNotes[0].midi, hand) + handCoord(prevNotes[prevNotes.length - 1].midi, hand)) / 2;
  const currCenter = (handCoord(currNotes[0].midi, hand) + handCoord(currNotes[currNotes.length - 1].midi, hand)) / 2;
  const jump = Math.abs(currCenter - prevCenter);

  // If the exact same chord repeats, strongly reward reusing the same fingering
  if (
    prevNotes.length === currNotes.length &&
    prevNotes.every((n, i) => n.midi === currNotes[i].midi)
  ) {
    const identical = prevFingers.every((f, i) => f === currFingers[i]);
    return identical ? -1.4 : 2.2;
  }

  // Small penalty for abrupt finger change on shared pitches
  let sharedCost = 0;
  for (let i = 0; i < prevNotes.length; i++) {
    for (let j = 0; j < currNotes.length; j++) {
      if (prevNotes[i].midi === currNotes[j].midi) {
        sharedCost += prevFingers[i] === currFingers[j] ? -0.45 : 0.7;
      }
    }
  }

  // Mild smoothness bonus for parallel motion
  const outerDiff =
    Math.abs(prevFingers[0] - currFingers[0]) +
    Math.abs(prevFingers[prevFingers.length - 1] - currFingers[currFingers.length - 1]);

  return (sharedCost + outerDiff * 0.22 + (jump > 4 ? 0.5 : 0)) * resetFactor;
}

/**
 * Solves optimal ergonomic fingerings for one hand across an ordered list of LessonSteps.
 * If every note in a step already has an explicit/curated `finger`, locks that state.
 */
function assignHandFingerings(steps: LessonStep[], hand: Hand, ppq: number): void {
  interface HandEvent {
    notes: StepNote[]; // Sorted thumb-side -> pinky-side in hand coordinates
    startTick: number;
    candidates: FingerNumber[][];
  }

  const events: HandEvent[] = [];
  for (const step of steps) {
    const raw = hand === 'right' ? step.rightNotes : step.leftNotes;
    if (raw.length === 0) continue;

    // Sort from thumb-side to pinky-side (ascending for RH, descending for LH)
    const sorted = hand === 'right'
      ? [...raw].sort((a, b) => a.midi - b.midi)
      : [...raw].sort((a, b) => b.midi - a.midi);

    // If all notes already have curated/explicit fingers, respect them directly
    const allCurated = sorted.every((n) => n.finger !== undefined);
    const candidates = allCurated
      ? [sorted.map((n) => n.finger!)]
      : generateChordFingerings(sorted.length);

    events.push({
      notes: sorted,
      startTick: step.startTick,
      candidates,
    });
  }

  if (events.length === 0) return;

  // Viterbi DP
  const dpCost: number[][] = [];
  const dpBack: number[][] = [];

  // Initialize first event
  const first = events[0];
  dpCost.push(first.candidates.map((cand) => chordInternalCost(first.notes, cand, hand)));
  dpBack.push(first.candidates.map(() => -1));

  for (let t = 1; t < events.length; t++) {
    const prev = events[t - 1];
    const curr = events[t];
    const gapBeats = Math.max(0, (curr.startTick - prev.startTick) / Math.max(1, ppq));

    const costs: number[] = new Array(curr.candidates.length);
    const backs: number[] = new Array(curr.candidates.length);

    for (let j = 0; j < curr.candidates.length; j++) {
      const candCurr = curr.candidates[j];
      const selfCost = chordInternalCost(curr.notes, candCurr, hand);
      let bestCost = Infinity;
      let bestPrev = 0;

      for (let i = 0; i < prev.candidates.length; i++) {
        const score =
          dpCost[t - 1][i] +
          transitionCost(prev.notes, prev.candidates[i], curr.notes, candCurr, hand, gapBeats) +
          selfCost;
        if (score < bestCost) {
          bestCost = score;
          bestPrev = i;
        }
      }
      costs[j] = bestCost;
      backs[j] = bestPrev;
    }

    dpCost.push(costs);
    dpBack.push(backs);
  }

  // Backtrack best path
  const lastRow = dpCost[dpCost.length - 1];
  let bestIdx = 0;
  for (let i = 1; i < lastRow.length; i++) {
    if (lastRow[i] < lastRow[bestIdx]) {
      bestIdx = i;
    }
  }

  const chosen: FingerNumber[][] = new Array(events.length);
  for (let t = events.length - 1; t >= 0; t--) {
    chosen[t] = events[t].candidates[bestIdx];
    bestIdx = dpBack[t][bestIdx];
  }

  // Mutate assigned StepNote objects with their solved finger number
  for (let t = 0; t < events.length; t++) {
    const { notes } = events[t];
    const fingers = chosen[t];
    for (let k = 0; k < notes.length; k++) {
      if (notes[k].finger === undefined) {
        notes[k].finger = fingers[k];
      }
    }
  }
}

/**
 * Assigns suggested piano finger numbers (1=thumb .. 5=pinky) to both hands
 * and populates each step's `midiFingers` map.
 */
export function computeLessonFingerings(steps: LessonStep[], ppq: number): void {
  assignHandFingerings(steps, 'right', ppq);
  assignHandFingerings(steps, 'left', ppq);

  for (const step of steps) {
    const map: Record<number, FingerNumber> = {};
    for (const n of step.rightNotes) {
      if (n.finger !== undefined) map[n.midi] = n.finger;
    }
    for (const n of step.leftNotes) {
      if (n.finger !== undefined) map[n.midi] = n.finger;
    }
    step.midiFingers = map;
  }
}
