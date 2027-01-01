import { Midi } from '@tonejs/midi';
import type { FingerNumber, Hand, ParsedMidiSong } from '../types/music';
import { parseMidiObject } from './midiParser';

interface SimpleNote {
  midi: number;
  beat: number; // in quarter notes
  dur: number; // in quarter notes
  vel?: number;
  finger?: FingerNumber;
}

function buildMidiSong(params: {
  id: string;
  title: string;
  subtitle: string;
  bpm: number;
  timeSignature: [number, number];
  keySignature?: { key: string; scale: 'major' | 'minor' };
  right: SimpleNote[];
  left: SimpleNote[];
}): ParsedMidiSong {
  const midi = new Midi();
  midi.name = params.title;
  midi.header.setTempo(params.bpm);
  midi.header.timeSignatures = [{ ticks: 0, timeSignature: params.timeSignature }];
  if (params.keySignature) {
    midi.header.keySignatures = [{ ticks: 0, key: params.keySignature.key, scale: params.keySignature.scale }];
  }
  midi.header.update();

  const secPerBeat = 60 / params.bpm;
  const ppq = midi.header.ppq;

  // Map (hand, quantizedTick, midi) -> curated finger number
  const curatedFingers = new Map<string, FingerNumber>();

  const rhTrack = midi.addTrack();
  rhTrack.name = 'Right Hand';
  rhTrack.channel = 0;
  for (const n of params.right) {
    const ticks = Math.round(n.beat * ppq);
    rhTrack.addNote({
      midi: n.midi,
      ticks,
      durationTicks: Math.max(1, Math.round(n.dur * ppq)),
      time: n.beat * secPerBeat,
      duration: Math.max(0.05, n.dur * secPerBeat),
      velocity: n.vel ?? 0.8,
    });
    if (n.finger !== undefined) {
      curatedFingers.set(`right:${ticks}:${n.midi}`, n.finger);
    }
  }

  const lhTrack = midi.addTrack();
  lhTrack.name = 'Left Hand';
  lhTrack.channel = 1;
  for (const n of params.left) {
    const ticks = Math.round(n.beat * ppq);
    lhTrack.addNote({
      midi: n.midi,
      ticks,
      durationTicks: Math.max(1, Math.round(n.dur * ppq)),
      time: n.beat * secPerBeat,
      duration: Math.max(0.05, n.dur * secPerBeat),
      velocity: n.vel ?? 0.72,
    });
    if (n.finger !== undefined) {
      curatedFingers.set(`left:${ticks}:${n.midi}`, n.finger);
    }
  }

  const parsed = parseMidiObject(midi, `${params.id}.mid`, {
    id: params.id,
    title: params.title,
    subtitle: params.subtitle,
    source: 'sample',
  });

  // Attach curated textbook fingerings to parsed note events
  for (const note of parsed.notes) {
    const hand: Hand = note.channel === 1 ? 'left' : 'right';
    const finger = curatedFingers.get(`${hand}:${note.ticks}:${note.midi}`);
    if (finger !== undefined) {
      note.finger = finger;
    }
  }

  return parsed;
}

type SeqItem = [number | number[], number, (FingerNumber | FingerNumber[])?];

function seq(startBeat: number, items: SeqItem[]): SimpleNote[] {
  const out: SimpleNote[] = [];
  let beat = startBeat;
  for (const [pitch, dur, finger] of items) {
    if (Array.isArray(pitch)) {
      pitch.forEach((m, idx) => {
        if (m >= 0) {
          const f = Array.isArray(finger) ? finger[idx] : finger;
          out.push({ midi: m, beat, dur, finger: f });
        }
      });
    } else if (pitch >= 0) {
      const f = Array.isArray(finger) ? finger[0] : finger;
      out.push({ midi: pitch, beat, dur, finger: f });
    }
    beat += dur;
  }
  return out;
}

export function createSampleSongs(): ParsedMidiSong[] {
  // 1. C Major Foundation Exercise (textbook 5-finger position)
  const cMajor = buildMidiSong({
    id: 'sample-c-major',
    title: '다장조 기초 손가락 연습',
    subtitle: '입문 · 도레미파솔 & C-F-G 화음',
    bpm: 96,
    timeSignature: [4, 4],
    keySignature: { key: 'C', scale: 'major' },
    right: seq(0, [
      // M1: C D E F -> 1 2 3 4
      [60, 1, 1], [62, 1, 2], [64, 1, 3], [65, 1, 4],
      // M2: G E -> 5 3
      [67, 2, 5], [64, 2, 3],
      // M3: F E D C -> 4 3 2 1
      [65, 1, 4], [64, 1, 3], [62, 1, 2], [60, 1, 1],
      // M4: C-E-G -> 1-3-5
      [[60, 64, 67], 4, [1, 3, 5]],
    ]),
    left: seq(0, [
      // M1: C3 G3 -> 5 1
      [48, 2, 5], [55, 2, 1],
      // M2: C3 E3 -> 5 3
      [48, 2, 5], [52, 2, 3],
      // M3: F3 G3 -> 2 1
      [53, 2, 2], [55, 2, 1],
      // M4: C3-G3 -> 5-1
      [[48, 55], 4, [5, 1]],
    ]),
  });

  // 2. Twinkle Twinkle Little Star (classic C-position + comfortable extension to A4)
  const twinkle = buildMidiSong({
    id: 'sample-twinkle',
    title: '작은 별 (Twinkle Twinkle)',
    subtitle: '초급 · 양손 멜로디와 반주',
    bpm: 100,
    timeSignature: [4, 4],
    keySignature: { key: 'C', scale: 'major' },
    right: seq(0, [
      // M1-2: C C G G | A A G- -> 1 1 4 4 | 5 5 4
      [60, 1, 1], [60, 1, 1], [67, 1, 4], [67, 1, 4],
      [69, 1, 5], [69, 1, 5], [67, 2, 4],
      // M3-4: F F E E | D D C- -> 3 3 2 2 | 2 2 1 (or 4 4 3 3 2 2 1)
      [65, 1, 3], [65, 1, 3], [64, 1, 2], [64, 1, 2],
      [62, 1, 2], [62, 1, 2], [60, 2, 1],
      // M5-6: G G F F | E E D- -> 5 5 4 4 | 3 3 2
      [67, 1, 5], [67, 1, 5], [65, 1, 4], [65, 1, 4],
      [64, 1, 3], [64, 1, 3], [62, 2, 2],
      // M7-10: repeat
      [60, 1, 1], [60, 1, 1], [67, 1, 4], [67, 1, 4],
      [69, 1, 5], [69, 1, 5], [67, 2, 4],
      [65, 1, 3], [65, 1, 3], [64, 1, 2], [64, 1, 2],
      [62, 1, 2], [62, 1, 2], [60, 2, 1],
    ]),
    left: seq(0, [
      // M1
      [48, 2, 5], [52, 2, 3],
      // M2
      [53, 2, 2], [52, 2, 3],
      // M3
      [50, 2, 4], [48, 2, 5],
      // M4
      [55, 2, 1], [48, 2, 5],
      // M5
      [52, 2, 3], [50, 2, 4],
      // M6
      [48, 2, 5], [55, 2, 1],
      // M7
      [48, 2, 5], [52, 2, 3],
      // M8
      [53, 2, 2], [52, 2, 3],
      // M9
      [50, 2, 4], [48, 2, 5],
      // M10
      [55, 2, 1], [[48, 52, 55], 2, [5, 3, 1]],
    ]),
  });

  // 3. Ode to Joy (Beethoven - classic 5-finger C position)
  const odeToJoy = buildMidiSong({
    id: 'sample-ode-to-joy',
    title: '환희의 송가 (베토벤)',
    subtitle: '초중급 · 양손 8마디',
    bpm: 112,
    timeSignature: [4, 4],
    keySignature: { key: 'C', scale: 'major' },
    right: seq(0, [
      // M1: E E F G -> 3 3 4 5
      [64, 1, 3], [64, 1, 3], [65, 1, 4], [67, 1, 5],
      // M2: G F E D -> 5 4 3 2
      [67, 1, 5], [65, 1, 4], [64, 1, 3], [62, 1, 2],
      // M3: C C D E -> 1 1 2 3
      [60, 1, 1], [60, 1, 1], [62, 1, 2], [64, 1, 3],
      // M4: E. D8 D- -> 3 2 2
      [64, 1.5, 3], [62, 0.5, 2], [62, 2, 2],
      // M5: E E F G -> 3 3 4 5
      [64, 1, 3], [64, 1, 3], [65, 1, 4], [67, 1, 5],
      // M6: G F E D -> 5 4 3 2
      [67, 1, 5], [65, 1, 4], [64, 1, 3], [62, 1, 2],
      // M7: C C D E -> 1 1 2 3
      [60, 1, 1], [60, 1, 1], [62, 1, 2], [64, 1, 3],
      // M8: D. C8 C- -> 2 1 1
      [62, 1.5, 2], [60, 0.5, 1], [60, 2, 1],
    ]),
    left: seq(0, [
      // M1: C-G
      [[48, 55], 4, [5, 1]],
      // M2: G-B / F-G
      [[55, 59], 2, [3, 1]], [[53, 55], 2, [4, 2]],
      // M3: C-E / D-G
      [[48, 52], 2, [5, 3]], [[50, 55], 2, [4, 1]],
      // M4: G3 / G2
      [55, 2, 1], [43, 2, 5],
      // M5: C-G
      [[48, 55], 4, [5, 1]],
      // M6: G-B / C-E
      [[55, 59], 2, [2, 1]], [[48, 52], 2, [5, 3]],
      // M7: A-E / F-A
      [[45, 52], 2, [5, 1]], [[53, 57], 2, [2, 1]],
      // M8: G-B / C-E-G
      [[55, 59], 2, [2, 1]], [[48, 52, 55], 2, [5, 3, 1]],
    ]),
  });

  // 4. Für Elise (Beethoven - standard conservatory fingering!)
  const furElise = buildMidiSong({
    id: 'sample-fur-elise',
    title: '엘리제를 위하여 (도입부)',
    subtitle: '중급 · 임시표와 아르페지오 연습',
    bpm: 118,
    timeSignature: [3, 4],
    keySignature: { key: 'Am', scale: 'minor' },
    right: seq(0, [
      // Pickup + M1: E5 D#5 E5 D#5 E5 B4 -> 5 4 5 4 5 2
      [76, 0.5, 5], [75, 0.5, 4],
      [76, 0.5, 5], [75, 0.5, 4], [76, 0.5, 5], [71, 0.5, 2],
      // M2: D5 C5 A4 C4 E4 -> 4 3 1 1 2
      [74, 0.5, 4], [72, 0.5, 3], [69, 1, 1], [60, 0.5, 1], [64, 0.5, 2],
      // M3: A4 B4 E4 G#4 B4 -> 4 5 1 2 4
      [69, 0.5, 4], [71, 1, 5], [64, 0.5, 1], [68, 0.5, 2], [71, 0.5, 4],
      // M4: C5 E4 E5 D#5 E5 -> 5 1 5 4 5
      [72, 1, 5], [64, 0.5, 1], [76, 0.5, 5], [75, 0.5, 4], [76, 0.5, 5],
      // M5: D#5 E5 B4 D5 C5 A4 -> 4 5 2 4 3 1
      [75, 0.5, 4], [76, 0.5, 5], [71, 0.5, 2], [74, 0.5, 4], [72, 0.5, 3], [69, 0.5, 1],
      // M6: C4 E4 A4 B4 E4 -> 1 2 4 5 1
      [60, 0.5, 1], [64, 0.5, 2], [69, 0.5, 4], [71, 1, 5], [64, 0.5, 1],
      // M7: C5 B4 A4 -> 3 2 1
      [72, 0.5, 3], [71, 0.5, 2], [69, 2, 1],
    ]),
    left: seq(0, [
      [-1, 1],
      [-1, 2],
      // M2: A2 E3 A3 -> 5 2 1
      [45, 0.5, 5], [52, 0.5, 2], [57, 1, 1], [-1, 1],
      // M3: E2 E3 G#3 -> 5 2 1
      [40, 0.5, 5], [52, 0.5, 2], [56, 1, 1], [-1, 1],
      // M4: A2 E3 A3 -> 5 2 1
      [45, 0.5, 5], [52, 0.5, 2], [57, 1, 1], [-1, 1],
      // M5: rest
      [-1, 3],
      // M6: A2 E3 A3 E2 E3 -> 5 2 1 5 2
      [45, 0.5, 5], [52, 0.5, 2], [57, 1, 1], [40, 0.5, 5], [52, 0.5, 2],
      // M7: A2 E3 A3 -> 5 2 1
      [45, 0.5, 5], [52, 0.5, 2], [57, 2, 1],
    ]),
  });

  return [cMajor, twinkle, odeToJoy, furElise];
}
