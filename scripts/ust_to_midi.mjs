import fs from 'node:fs';
import path from 'node:path';
import toneMidi from '@tonejs/midi';

const { Midi } = toneMidi;

const PPQ = 480; // Standard UTAU UST ticks per quarter note
const BAR_TICKS = 4 * PPQ; // 4/4 measure = 1920 ticks

function parseArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i++) {
    const token = argv[i];
    if (token.startsWith('--')) {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) {
        args[key] = next;
        i++;
      } else {
        args[key] = 'true';
      }
    }
  }
  return args;
}

function parseUst(text) {
  const lines = text.split(/\r?\n/);
  let section = null;
  let cur = null;
  let tempo = 120;
  const events = [];

  for (const line of lines) {
    const secMatch = line.match(/^\[#(.+)\]$/);
    if (secMatch) {
      if (cur && /^\d+$/.test(section ?? '')) {
        events.push(cur);
      }
      section = secMatch[1];
      cur = { id: section };
      continue;
    }
    const kv = line.match(/^([^=]+)=(.*)$/);
    if (!kv) continue;
    const [, key, value] = kv;
    if (section === 'SETTING' && key === 'Tempo') {
      const parsed = parseFloat(value);
      if (Number.isFinite(parsed) && parsed > 0) tempo = parsed;
    }
    if (cur) cur[key] = value;
  }
  if (cur && /^\d+$/.test(section ?? '')) {
    events.push(cur);
  }
  return { tempo, events };
}

function main() {
  const args = parseArgs(process.argv);
  if (!args.input || !args.output) {
    console.error(
      'Usage: node scripts/ust_to_midi.mjs --input <file.ust> --output <file.mid> [--transpose 12] [--key G] [--scale major] [--name Title] [--max-rest-bars 1]',
    );
    process.exit(1);
  }

  const inputPath = path.resolve(args.input);
  const outputPath = path.resolve(args.output);
  const transpose = Number(args.transpose ?? 0);
  const maxRestBars = Number(args['max-rest-bars'] ?? 1);
  const keySig = args.key ?? 'C';
  const scale = args.scale === 'minor' ? 'minor' : 'major';
  const songName = args.name ?? path.basename(outputPath, '.mid');

  const raw = fs.readFileSync(inputPath, 'latin1');
  const { tempo, events } = parseUst(raw);

  // Build normalized note/rest sequence, trimming whole leading rest bars
  // and capping multi-bar internal rests by whole-bar multiples to preserve beat alignment.
  let tick = 0;
  let started = false;
  const secPerTick = 60 / (tempo * PPQ);
  const noteList = [];

  for (const ev of events) {
    const length = Math.max(0, Math.round(parseFloat(ev.Length ?? '0')));
    if (length <= 0) continue;

    const lyric = (ev.Lyric ?? '').trim();
    const isRest = lyric === '' || lyric === 'R' || lyric === 'r' || !ev.NoteNum;

    if (isRest) {
      if (!started) {
        // Keep sub-bar pickup offset only
        tick += length % BAR_TICKS;
      } else {
        const maxTicks = maxRestBars * BAR_TICKS;
        if (maxRestBars > 0 && length > maxTicks) {
          // Reduce by whole bars so beat alignment within 4/4 stays intact
          const barsToDrop = Math.floor((length - maxTicks) / BAR_TICKS);
          tick += length - barsToDrop * BAR_TICKS;
        } else {
          tick += length;
        }
      }
      continue;
    }

    started = true;
    const rawMidi = parseInt(ev.NoteNum, 10);
    if (!Number.isFinite(rawMidi)) {
      tick += length;
      continue;
    }
    const midiNum = Math.max(21, Math.min(108, rawMidi + transpose));
    noteList.push({
      midi: midiNum,
      ticks: tick,
      durationTicks: Math.max(60, length),
      time: tick * secPerTick,
      duration: Math.max(60, length) * secPerTick,
      velocity: 0.78,
    });
    tick += length;
  }

  const midi = new Midi();
  midi.name = songName;
  midi.header.setTempo(tempo);
  midi.header.timeSignatures = [{ ticks: 0, timeSignature: [4, 4] }];
  midi.header.keySignatures = [{ ticks: 0, key: keySig, scale }];
  midi.header.update();

  const track = midi.addTrack();
  track.name = 'Right Hand (Vocal Melody)';
  track.channel = 0;
  track.instrument.number = 0; // Acoustic Grand Piano

  for (const note of noteList) {
    track.addNote(note);
  }

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, Buffer.from(midi.toArray()));

  const pitches = noteList.map((n) => n.midi);
  console.log('Generated:', outputPath);
  console.log({
    tempo,
    notes: noteList.length,
    minMidi: Math.min(...pitches),
    maxMidi: Math.max(...pitches),
    durationSec: (tick * secPerTick).toFixed(1),
    bars: (tick / BAR_TICKS).toFixed(1),
    bytes: fs.statSync(outputPath).size,
  });
}

main();
