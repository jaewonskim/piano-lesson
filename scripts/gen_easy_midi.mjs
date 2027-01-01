import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import toneMidi from '@tonejs/midi';

const { Midi } = toneMidi;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');

const BPM = 96; // Easy practice tempo
const PPQ = 480; // Quarter note = 480 ticks
const SEC_PER_TICK = 60 / (BPM * PPQ);
const BAR = 4 * PPQ; // 1920 ticks

// Note name to MIDI number
const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function n(name) {
  const m = /^([A-G])(#|b)?(\d)$/.exec(name);
  if (!m) throw new Error(`Invalid note: ${name}`);
  const base = SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  return (Number(m[3]) + 1) * 12 + base;
}

// Each item: [pitchOrRest, durTicks]
const R = 'R';
const PICKUP = [['D4', 120], ['G4', 120], ['A4', 120], ['B4', 120]]; // 480

const ARP_D = [
  ['D5', 120], ['D4', 120], ['G4', 120], ['A4', 120],
  ['D5', 120], ['A4', 120], ['G4', 120], ['D4', 120],
  ['D5', 120], ['D4', 120], ['G4', 120], ['A4', 120],
  ['D5', 120], ['A4', 120], ['G4', 120], ['D4', 120],
];

const ARP_G = [
  ['G5', 120], ['G4', 120], ['C5', 120], ['D5', 120],
  ['G5', 120], ['D5', 120], ['C5', 120], ['G4', 120],
  ['G5', 120], ['G4', 120], ['C5', 120], ['D5', 120],
  ['G5', 120], ['D5', 120], ['C5', 120], ['G4', 120],
];

const M_LASOLSOL = [['A4', 240], ['G4', 120], ['G4', 600], [R, 480], ...PICKUP]; // 1920
const M_LASOLA_SISI = [['A4', 240], ['G4', 120], ['A4', 240], ['B4', 240], ['B4', 600], ...PICKUP]; // 1920
const M_LASOLA_RESI = [['A4', 240], ['G4', 120], ['A4', 240], ['D5', 240], ['B4', 600], ['B4', 240], ['C5', 240]]; // 1920

const M_RERE_SIDO = [['D5', 240], ['D5', 120], ['D5', 360], ['D5', 240], ['D5', 240], ['B4', 120], ['G4', 360], ['B4', 120], ['C5', 120]]; // 1920
const M_RERE_SOLLA = [['D5', 240], ['D5', 120], ['D5', 360], ['D5', 240], ['D5', 240], ['B4', 120], ['G4', 360], ['G4', 120], ['A4', 120]]; // 1920

const M_SISI_MI = [['B4', 240], ['B4', 120], ['B4', 360], ['B4', 240], ['B4', 240], ['E5', 240], ['A4', 120], ['B4', 120], ['A4', 120], ['G4', 120]]; // 1920
const M_SISI_SI = [['B4', 240], ['B4', 120], ['B4', 360], ['B4', 240], ['B4', 240], ['B4', 240], ['A4', 96], ['B4', 96], ['A4', 96], ['G4', 96], ['E4', 96]]; // 1920

const M_LA_PICKUP = [['A4', 960], [R, 480], ...PICKUP]; // 1920
const M_SOL_FA_RE = [['G4', 480], ['G5', 480], ['F#5', 720], ['D5', 240]]; // 1920
const M_SI_SOLSI_LA = [['B4', 480], ['G4', 240], ['B4', 240], ['A4', 480], ...PICKUP]; // 1920

// Sheet measures 4..54 (leading 3 rest bars omitted for immediate practice)
const measures = [
  // m.4 (pickup)
  [[R, 960], [R, 480], ...PICKUP],
  // m.5..12
  M_LASOLSOL,
  M_LASOLA_SISI,
  M_LASOLSOL,
  M_LASOLA_RESI,
  M_RERE_SIDO,
  M_RERE_SOLLA,
  M_SISI_MI,
  M_LA_PICKUP,
  // m.13..19
  M_LASOLSOL,
  M_LASOLA_SISI,
  M_LASOLSOL,
  M_LASOLA_RESI,
  M_RERE_SIDO,
  M_RERE_SOLLA,
  M_SISI_SI,
  // m.20..23
  [['G4', 720], ['D5', 240], ['B4', 960]],
  [['B4', 480], ['G4', 240], ['B4', 240], ['A4', 960]],
  [['D5', 480], ['D5', 240], ['A4', 120], ['G4', 120], ['D5', 480], ['D5', 240], ['A4', 120], ['G4', 120]],
  [['D5', 480], ['D5', 240], ['A4', 120], ['G4', 120], ['A4', 960]],
  // m.24..27
  ARP_D, ARP_D, ARP_D, ARP_D,
  // m.28..31
  ARP_G, ARP_G, ARP_G, ARP_G,
  // m.32..35
  ARP_D, ARP_D, ARP_D, ARP_D,
  // m.36..39
  M_RERE_SIDO,
  M_RERE_SOLLA,
  M_SISI_MI,
  M_LA_PICKUP,
  // m.40..46
  M_LASOLSOL,
  M_LASOLA_SISI,
  M_LASOLSOL,
  M_LASOLA_RESI,
  M_RERE_SIDO,
  M_RERE_SOLLA,
  M_SISI_SI,
  // m.47..54
  M_SOL_FA_RE,
  M_SI_SOLSI_LA,
  [['A4', 240], ['G4', 120], ['G4', 120], ['G5', 480], ['F#5', 720], ['D5', 240]],
  [['E5', 480], ['E4', 120], ['F#4', 120], ['G4', 120], ['A4', 120], ['B4', 120], ['C5', 240], ['A4', 120], ['D4', 120], ['G4', 120], ['A4', 120], ['B4', 120]],
  M_SOL_FA_RE,
  M_SI_SOLSI_LA,
  [['A4', 240], ['G4', 120], ['G4', 600], ['E5', 360], ['D5', 360], ['C5', 240]],
  [['B4', 1920]],
];

// Validate every measure sums to BAR (1920 ticks)
measures.forEach((m, idx) => {
  const sum = m.reduce((acc, item) => acc + item[1], 0);
  if (sum !== BAR) {
    throw new Error(`Measure index ${idx} (sheet m.${idx + 4}) sums to ${sum} instead of ${BAR}`);
  }
});

const midi = new Midi();
midi.name = 'Kikujiro - Summer (Easy)';
midi.header.setTempo(BPM);
midi.header.timeSignatures = [{ ticks: 0, timeSignature: [4, 4] }];
midi.header.keySignatures = [{ ticks: 0, key: 'G', scale: 'major' }];
midi.header.update();

const track = midi.addTrack();
track.name = 'Melody (Right Hand)';
track.channel = 0;

let tick = 0;
for (const m of measures) {
  for (const [pitch, durTicks] of m) {
    if (pitch !== R) {
      track.addNote({
        midi: n(pitch),
        ticks: tick,
        durationTicks: Math.max(1, durTicks - 10),
        time: tick * SEC_PER_TICK,
        duration: Math.max(0.05, (durTicks - 10) * SEC_PER_TICK),
        velocity: 0.82,
      });
    }
    tick += durTicks;
  }
}

const bytes = Buffer.from(midi.toArray());
const outPublic = path.join(PROJECT_ROOT, 'public', 'midi', 'kikujiro-summer-easy.mid');
fs.mkdirSync(path.dirname(outPublic), { recursive: true });
fs.writeFileSync(outPublic, bytes);

console.log(`Measures: ${measures.length} (sheet m.4..m.54)`);
console.log(`Total notes: ${track.notes.length}`);
console.log(`Total duration: ${(tick * SEC_PER_TICK).toFixed(1)}s at ${BPM} BPM`);
console.log(`Output: ${outPublic} (${bytes.length} bytes)`);
