import { Midi } from '@tonejs/midi';
import type { Hand, MidiNoteEvent, ParsedMidiSong, ParsedTrackInfo, TrackRole } from '../types/music';
import { midiToNoteName, normalizeVexKeySignature } from './noteUtils';

function inferDefaultTrackRole(
  name: string,
  instrumentName: string,
  isPercussion: boolean,
  avgMidi: number,
  playableTrackCount: number,
  trackOrderIndex: number,
): TrackRole {
  if (isPercussion) return 'exclude';
  const label = `${name} ${instrumentName}`.toLowerCase();

  if (/\b(rh|right|treble|melody|soprano|lead)\b|오른손|멜로디|높은음/.test(label)) {
    return 'right';
  }
  if (/\b(lh|left|bass|accomp|chords?)\b|왼손|반주|베이스|낮은음/.test(label)) {
    return 'left';
  }

  // If there's only 1 playable track, split notes automatically around Middle C (60)
  if (playableTrackCount <= 1) {
    return 'auto';
  }

  // If there are exactly 2 playable tracks (typical piano MIDI), use pitch average
  if (playableTrackCount === 2) {
    return avgMidi >= 58 ? 'right' : 'left';
  }

  // For multi-track files, auto-assign based on average pitch, fallback to order
  if (avgMidi >= 60) return 'right';
  if (avgMidi <= 54) return 'left';
  return trackOrderIndex === 0 ? 'right' : 'auto';
}

export function cleanSongTitle(fileName: string, midiName?: string): string {
  const fromFile = fileName.replace(/\.(mid|midi)$/i, '').replace(/[_-]+/g, ' ').trim();
  const fromMidi = (midiName || '').trim();
  if (fromMidi && fromMidi.length >= 2 && fromMidi.length <= 60 && !/^untitled$/i.test(fromMidi)) {
    return fromMidi;
  }
  return fromFile || '업로드된 MIDI 곡';
}

export function parseMidiArrayBuffer(
  buffer: ArrayBuffer,
  fileName: string,
  options?: { id?: string; title?: string; subtitle?: string; source?: 'sample' | 'upload' },
): ParsedMidiSong {
  const midi = new Midi(buffer);
  return parseMidiObject(midi, fileName, options);
}

export function parseMidiObject(
  midi: Midi,
  fileName: string,
  options?: { id?: string; title?: string; subtitle?: string; source?: 'sample' | 'upload' },
): ParsedMidiSong {
  const ppq = midi.header.ppq || 480;
  const rawTempo = midi.header.tempos[0]?.bpm;
  const bpm = rawTempo && Number.isFinite(rawTempo) && rawTempo > 20 && rawTempo < 300
    ? Math.round(rawTempo)
    : 120;

  const rawTs = midi.header.timeSignatures[0]?.timeSignature;
  const timeSignature: [number, number] =
    rawTs && rawTs.length >= 2 && rawTs[0] > 0 && rawTs[1] > 0
      ? [rawTs[0], rawTs[1]]
      : [4, 4];

  const rawKs = midi.header.keySignatures[0];
  const { keySignature, useFlats } = normalizeVexKeySignature(rawKs?.key ?? 'C', rawKs?.scale);

  // First pass: collect track stats for non-empty tracks
  const nonEmptyTracks = midi.tracks
    .map((track, originalIndex) => ({ track, originalIndex }))
    .filter(({ track }) => track.notes.length > 0);

  const playableCount = nonEmptyTracks.filter(({ track }) => !track.instrument?.percussion && track.channel !== 9).length;

  const tracks: ParsedTrackInfo[] = nonEmptyTracks.map(({ track, originalIndex }, orderIdx) => {
    const midis = track.notes.map((n) => n.midi);
    const minMidi = Math.min(...midis);
    const maxMidi = Math.max(...midis);
    const avgMidi = midis.reduce((acc, m) => acc + m, 0) / midis.length;
    const isPercussion = Boolean(track.instrument?.percussion) || track.channel === 9;
    const defaultRole = inferDefaultTrackRole(
      track.name || '',
      track.instrument?.name || '',
      isPercussion,
      avgMidi,
      playableCount,
      orderIdx,
    );

    return {
      index: originalIndex,
      name: (track.name || '').trim() || `트랙 ${originalIndex + 1}`,
      instrumentName: track.instrument?.name || (isPercussion ? 'Percussion' : 'Piano'),
      channel: track.channel,
      noteCount: track.notes.length,
      avgMidi: Math.round(avgMidi * 10) / 10,
      minMidi,
      maxMidi,
      isPercussion,
      defaultRole,
    };
  });

  // Ensure if there are exactly 2 playable tracks and both got same pitch bucket, split cleanly
  const playableTracks = tracks.filter((t) => !t.isPercussion);
  if (playableTracks.length === 2 && playableTracks[0].defaultRole === playableTracks[1].defaultRole) {
    const [a, b] = [...playableTracks].sort((x, y) => y.avgMidi - x.avgMidi);
    a.defaultRole = 'right';
    b.defaultRole = 'left';
  }

  const roleByTrackIndex = new Map<number, TrackRole>();
  for (const t of tracks) {
    roleByTrackIndex.set(t.index, t.defaultRole);
  }

  const notes: MidiNoteEvent[] = [];
  for (const { track, originalIndex } of nonEmptyTracks) {
    const role = roleByTrackIndex.get(originalIndex) ?? 'auto';
    track.notes.forEach((n, noteIdx) => {
      const clampedMidi = Math.max(21, Math.min(108, n.midi));
      const hand: Hand =
        role === 'right'
          ? 'right'
          : role === 'left'
            ? 'left'
            : clampedMidi >= 60
              ? 'right'
              : 'left';

      notes.push({
        id: `${originalIndex}-${noteIdx}-${n.ticks}-${clampedMidi}`,
        midi: clampedMidi,
        name: midiToNoteName(clampedMidi, useFlats),
        ticks: Math.max(0, Math.round(n.ticks)),
        durationTicks: Math.max(1, Math.round(n.durationTicks)),
        time: Math.max(0, n.time),
        duration: Math.max(0.05, n.duration),
        velocity: Math.max(0.05, Math.min(1, n.velocity ?? 0.8)),
        trackIndex: originalIndex,
        channel: track.channel,
        hand,
      });
    });
  }

  notes.sort((a, b) => a.ticks - b.ticks || a.midi - b.midi);

  return {
    id: options?.id ?? `midi-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: options?.title ?? cleanSongTitle(fileName, midi.name),
    subtitle: options?.subtitle,
    bpm,
    ppq,
    timeSignature,
    keySignature,
    useFlats,
    duration: midi.duration || (notes.length ? notes[notes.length - 1].time + notes[notes.length - 1].duration : 0),
    durationTicks: midi.durationTicks || (notes.length ? notes[notes.length - 1].ticks + notes[notes.length - 1].durationTicks : 0),
    tracks,
    notes,
    source: options?.source ?? 'upload',
  };
}
