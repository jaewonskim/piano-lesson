import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileMusic,
  Hand,
  Headphones,
  Keyboard,
  Layers,
  Music,
  Play,
  RefreshCw,
  RotateCcw,
  Square,
  Tag,
  Trophy,
  Upload,
  Usb,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ParsedMidiSong, PracticeMode, TrackRole } from './types/music';
import { createSampleSongs } from './lib/sampleSongs';
import { parseMidiArrayBuffer } from './lib/midiParser';
import { buildLesson, getDefaultTrackRoles } from './lib/lessonEngine';
import { formatDurationTime, midiToFullLabel } from './lib/noteUtils';
import { pianoSynth } from './lib/audioSynth';
import { useWebMidi } from './hooks/useWebMidi';
import { GrandStaffScore } from './components/GrandStaffScore';
import { VirtualPiano } from './components/VirtualPiano';
import { MidiConnectionModal } from './components/MidiConnectionModal';
import { TrackSettingsModal } from './components/TrackSettingsModal';
import { SongLibraryModal } from './components/SongLibraryModal';
import { difficultyClassName, parseSongDisplayMeta } from './lib/songMeta';

const PC_KEYBOARD_TO_MIDI: Record<string, number> = {
  a: 60, // C4
  w: 61, // C#4
  s: 62, // D4
  e: 63, // D#4
  d: 64, // E4
  f: 65, // F4
  t: 66, // F#4
  g: 67, // G4
  y: 68, // G#4
  h: 69, // A4
  u: 70, // A#4
  j: 71, // B4
  k: 72, // C5
};

const PRACTICE_MODES: { value: PracticeMode; label: string }[] = [
  { value: 'both', label: '양손' },
  { value: 'right', label: '오른손' },
  { value: 'left', label: '왼손' },
];

const SONG_GROUP_ORDER = [
  '키쿠지로의 여름',
  '지브리 OST',
  '젤다의 전설',
  '슈퍼 마리오',
  '뉴에이지 · 피아노',
  '기본 샘플',
  '업로드한 곡',
] as const;

const BUNDLED_MIDI_SONGS = [
  // 키쿠지로의 여름 (3곡)
  {
    id: 'local-kikujiro-summer-easy',
    group: '키쿠지로의 여름',
    url: './midi/kikujiro-summer-easy.mid',
    fileName: 'kikujiro-summer-easy.mid',
    title: '[초급] Summer (Easy 단선율)',
    subtitle: '단선율 · 흰건반 99% · 16분음표 아르페지오(빠른 음 70%) · 96 BPM',
  },
  {
    id: 'local-kikujiro-summer',
    group: '키쿠지로의 여름',
    url: './midi/kikujiro-summer.mid',
    fileName: 'kikujiro-summer.mid',
    title: '[고급] Summer',
    subtitle: '양손 화음(최대 6음) · 1,135음 · 100 BPM (BitMidi)',
  },
  {
    id: 'local-kikujiro-summer-full',
    group: '키쿠지로의 여름',
    url: './midi/kikujiro-summer-full.mid',
    fileName: 'kikujiro-summer-full.mid',
    title: '[고급] Summer (풀 버전)',
    subtitle: '양손 2트랙(최대 5음) · 검은건반 28% · 1,912음 (Ichigo’s)',
  },
  // 지브리 OST (15곡)
  {
    id: 'local-laputa-carrying-you-easy',
    group: '지브리 OST',
    url: './midi/laputa-carrying-you-easy.mid',
    fileName: 'laputa-carrying-you-easy.mid',
    title: '[입문] 천공의 성 라퓨타 — 너를 태우고 (A단조 Easy 단선율)',
    subtitle: '단선율 · 화음 0% · 흰건반 96%(검은건반 4%) · 159음 · 96 BPM',
  },
  {
    id: 'local-spirited-away-inochi-easy',
    group: '지브리 OST',
    url: './midi/spirited-away-inochi-easy.mid',
    fileName: 'spirited-away-inochi-easy.mid',
    title: '[입문] 센과 치히로 — 생명의 이름 (Easy 단선율)',
    subtitle: '단선율 · 화음 0% · 검은건반 8% · 느림 90 BPM',
  },
  {
    id: 'local-spirited-away-itsumo-easy',
    group: '지브리 OST',
    url: './midi/spirited-away-itsumo-easy.mid',
    fileName: 'spirited-away-itsumo-easy.mid',
    title: '[초급] 센과 치히로 — 언제나 몇 번이라도 (Easy 단선율)',
    subtitle: '단선율 · 좁은 음역(14반음) · 빠른 16분음표 59% · 120 BPM',
  },
  {
    id: 'local-howls-merry-go-round-easy',
    group: '지브리 OST',
    url: './midi/howls-merry-go-round-easy.mid',
    fileName: 'howls-merry-go-round-easy.mid',
    title: '[초급] 하울의 움직이는 성 — 인생의 회전목마 (Easy 단선율)',
    subtitle: '단선율 · Bb장조(검은건반 22%) · 278음 · 98 BPM',
  },
  {
    id: 'local-totoro-sanpo-easy',
    group: '지브리 OST',
    url: './midi/totoro-sanpo-easy.mid',
    fileName: 'totoro-sanpo-easy.mid',
    title: '[초급] 이웃집 토토로 — 산책 (Easy 단선율)',
    subtitle: '단선율 · 화음 0% · Bb장조(검은건반 36%) · 310음 · 120 BPM',
  },
  {
    id: 'local-kiki-ocean-view-easy',
    group: '지브리 OST',
    url: './midi/kiki-ocean-view-easy.mid',
    fileName: 'kiki-ocean-view-easy.mid',
    title: '[초급] 마녀 배달부 키키 — 바다가 보이는 마을 (Easy 단선율)',
    subtitle: '단선율 · G장조(검은건반 17%) · 689음 · 98 BPM',
  },
  {
    id: 'local-laputa-carrying-you-piano',
    group: '지브리 OST',
    url: './midi/laputa-carrying-you-piano.mid',
    fileName: 'laputa-carrying-you-piano.mid',
    title: '[중급] 천공의 성 라퓨타 — 너를 태우고 (Piano)',
    subtitle: '양손 2트랙(동시 33%, 최대 4음) · C단조 · 356음 · 96 BPM',
  },
  {
    id: 'local-nausicaa-requiem',
    group: '지브리 OST',
    url: './midi/nausicaa-requiem.mid',
    fileName: 'nausicaa-requiem.mid',
    title: '[중급] 바람계곡의 나우시카 — 나우시카 레퀴엠 (Piano)',
    subtitle: '양손 화음(검은건반 8%, 32반음) · 543음 · 102 BPM',
  },
  {
    id: 'local-spirited-away-sixth-station',
    group: '지브리 OST',
    url: './midi/spirited-away-sixth-station.mid',
    fileName: 'spirited-away-sixth-station.mid',
    title: '[중급] 센과 치히로 — 6번째 역 (The Sixth Station)',
    subtitle: '서정적 양손 피아노(최대 5음) · 느림 75 BPM · 599음',
  },
  {
    id: 'local-mononoke-hime',
    group: '지브리 OST',
    url: './midi/mononoke-hime.mid',
    fileName: 'mononoke-hime.mid',
    title: '[중급] 모노노케 히메 — 모노노케 히메 (Piano)',
    subtitle: '양손 2트랙(검은건반 3%, 동시 31%) · 745음 · 96 BPM',
  },
  {
    id: 'local-totoro-kaze-no-toori-michi',
    group: '지브리 OST',
    url: './midi/totoro-kaze-no-toori-michi.mid',
    fileName: 'totoro-kaze-no-toori-michi.mid',
    title: '[중급] 이웃집 토토로 — 바람이 지나가는 길 (Piano)',
    subtitle: '양손 아르페지오(검은건반 3%, 최대 4음) · 763음 · 96 BPM',
  },
  {
    id: 'local-mononoke-ashitaka-and-san',
    group: '지브리 OST',
    url: './midi/mononoke-ashitaka-and-san.mid',
    fileName: 'mononoke-ashitaka-and-san.mid',
    title: '[고급] 모노노케 히메 — 아시타카와 산 (C장조 Piano)',
    subtitle: '흰건반 위주(검은건반 3%) · 최대 6음 화음 · 826음 · 76 BPM',
  },
  {
    id: 'local-totoro-main-easy',
    group: '지브리 OST',
    url: './midi/totoro-main-easy.mid',
    fileName: 'totoro-main-easy.mid',
    title: '[고급] 이웃집 토토로 — 메인 테마 (C장조 피아노)',
    subtitle: '양손 화음(최대 6음) · 넓은 음역(70반음) · 1,409음',
  },
  {
    id: 'local-porco-rosso-bygone-days',
    group: '지브리 OST',
    url: './midi/porco-rosso-bygone-days.mid',
    fileName: 'porco-rosso-bygone-days.mid',
    title: '[고급] 붉은 돼지 — 돌아갈 수 없는 날들 (The Bygone Days)',
    subtitle: '콘서트 양손 대곡(최대 7음) · 1,769음 · 72 BPM',
  },
  {
    id: 'local-howls-merry-go-round-piano',
    group: '지브리 OST',
    url: './midi/howls-merry-go-round-piano.mid',
    fileName: 'howls-merry-go-round-piano.mid',
    title: '[고급] 하울의 움직이는 성 — 인생의 회전목마 (Piano)',
    subtitle: '양손 대곡(최대 8음) · 2,488음 · 136 BPM (Piano Stories)',
  },
  // 젤다의 전설 (8곡)
  {
    id: 'local-zelda-song-of-time',
    group: '젤다의 전설',
    url: './midi/zelda-song-of-time.mid',
    fileName: 'zelda-song-of-time.mid',
    title: '[입문] 시간의 노래 (단선율)',
    subtitle: '단선율 · 화음 0% · 검은건반 0% · 17음 · 62 BPM',
  },
  {
    id: 'local-zelda-nocturne-of-shadow',
    group: '젤다의 전설',
    url: './midi/zelda-nocturne-of-shadow.mid',
    fileName: 'zelda-nocturne-of-shadow.mid',
    title: '[초급] 어둠의 녹턴 (Nocturne of Shadow)',
    subtitle: '짧은 옥타브 2음 연주(27스텝) · 검은건반 24% · 88 BPM',
  },
  {
    id: 'local-zelda-lullaby',
    group: '젤다의 전설',
    url: './midi/zelda-lullaby.mid',
    fileName: 'zelda-lullaby.mid',
    title: '[초급] 젤다의 자장가 (Zelda’s Lullaby)',
    subtitle: '양손 2트랙(동시 25%) · 검은건반 4% · 96 BPM',
  },
  {
    id: 'local-zelda-minuet-of-forest',
    group: '젤다의 전설',
    url: './midi/zelda-minuet-of-forest.mid',
    fileName: 'zelda-minuet-of-forest.mid',
    title: '[중급] 숲의 미뉴에트 (Minuet of Forest)',
    subtitle: '짧지만 3~5음 화음 · 4옥타브 음역 · 34스텝 · 100 BPM',
  },
  {
    id: 'local-zelda-song-of-storms-easy',
    group: '젤다의 전설',
    url: './midi/zelda-song-of-storms.mid',
    fileName: 'zelda-song-of-storms.mid',
    title: '[중급] 폭풍의 노래 (Short)',
    subtitle: '3박자 양손 화음(동시 70%, 최대 3음) · 69스텝 · 180 BPM',
  },
  {
    id: 'local-zelda-song-of-storms-full',
    group: '젤다의 전설',
    url: './midi/zelda-song-of-storms-full.mid',
    fileName: 'zelda-song-of-storms-full.mid',
    title: '[고급] 폭풍의 노래 (풀 버전)',
    subtitle: '빠른 3~4음 밀집 화음(57%) · 60반음 음역 · 180 BPM',
  },
  {
    id: 'local-zelda-sarias-song',
    group: '젤다의 전설',
    url: './midi/zelda-sarias-song.mid',
    fileName: 'zelda-sarias-song.mid',
    title: '[고급] 사리아의 노래 (Saria’s Song)',
    subtitle: '빠른 양손 화음(동시 93%, 최대 5음) · 1,404음 · 280 BPM',
  },
  {
    id: 'local-zelda-gerudo-valley',
    group: '젤다의 전설',
    url: './midi/zelda-gerudo-valley.mid',
    fileName: 'zelda-gerudo-valley.mid',
    title: '[고급] 게루도 계곡 (Gerudo Valley)',
    subtitle: '다트랙 밀집 화음(최대 8음) · 검은건반 49% · 5,616음',
  },
  // 슈퍼 마리오 (8곡)
  {
    id: 'local-mario-overworld',
    group: '슈퍼 마리오',
    url: './midi/mario-overworld.mid',
    fileName: 'mario-overworld.mid',
    title: '[초급] 지상 테마 (Overworld 단선율)',
    subtitle: '단선율 · 검은건반 7% · 보표 교차(C4) 26% · 208음',
  },
  {
    id: 'local-mario-main-easy',
    group: '슈퍼 마리오',
    url: './midi/mario-main-easy.mid',
    fileName: 'mario-main-easy.mid',
    title: '[초급] 메인 테마 (단음 반주)',
    subtitle: '흰건반 100% · 양손 2트랙(동시 24%) · 112 BPM',
  },
  {
    id: 'local-mario-underground',
    group: '슈퍼 마리오',
    url: './midi/mario-underground.mid',
    fileName: 'mario-underground.mid',
    title: '[중급] 지하 테마 (Underground)',
    subtitle: '낮은음자리표 96% · 옥타브 도약 52% · 검은건반 42% · 고속 반음계',
  },
  {
    id: 'local-mario-main-lh-easy',
    group: '슈퍼 마리오',
    url: './midi/mario-main-lh-easy.mid',
    fileName: 'mario-main-lh-easy.mid',
    title: '[중급] 메인 테마 (왼손 코드)',
    subtitle: '흰건반 100% · 왼손 3음 화음(25%) · 112 BPM',
  },
  {
    id: 'local-mario-starman',
    group: '슈퍼 마리오',
    url: './midi/mario-starman.mid',
    fileName: 'mario-starman.mid',
    title: '[중급] 스타맨 (Starman)',
    subtitle: '짧지만 빠른 2~3음 연타(동시 91%) · 22스텝 · 140 BPM',
  },
  {
    id: 'local-mario64-title-easy',
    group: '슈퍼 마리오',
    url: './midi/mario64-title-easy.mid',
    fileName: 'mario64-title-easy.mid',
    title: '[중급] 마리오 64 — 타이틀 (Piano)',
    subtitle: '양손 동시 연주(66%) · 4옥타브 음역 · 175 BPM',
  },
  {
    id: 'local-mario-underwater',
    group: '슈퍼 마리오',
    url: './midi/mario-underwater.mid',
    fileName: 'mario-underwater.mid',
    title: '[중급] 수중 테마 (Underwater)',
    subtitle: '양손 3음 왈츠 화음(29%) · 빠른 220 BPM · 390음',
  },
  {
    id: 'local-mario64-dire-dire-docks',
    group: '슈퍼 마리오',
    url: './midi/mario64-dire-dire-docks.mid',
    fileName: 'mario64-dire-dire-docks.mid',
    title: '[중급] 마리오 64 — Dire, Dire Docks',
    subtitle: '긴 아르페지오·양손 연주(598스텝) · 788음 · 136 BPM',
  },
  // 뉴에이지 · 피아노 (2곡)
  {
    id: 'local-flower-dance-easy',
    group: '뉴에이지 · 피아노',
    url: './midi/flower-dance-easy.mid',
    fileName: 'flower-dance-easy.mid',
    title: '[중급] DJ Okawari — Flower Dance (C장조 Easy 단선율)',
    subtitle: '단선율 · 흰건반 98% · 빠른 16분음표 79% · 3옥타브+(1,241음)',
  },
  {
    id: 'local-flower-dance-piano',
    group: '뉴에이지 · 피아노',
    url: './midi/flower-dance-piano.mid',
    fileName: 'flower-dance-piano.mid',
    title: '[고급] DJ Okawari — Flower Dance (원곡 Piano, B장조)',
    subtitle: '양손 2트랙(최대 5음) · 검은건반 75% · 2,392음 · 80→101 BPM',
  },
] as const;

const BUNDLED_SONG_GROUP_MAP = new Map<string, string>(
  BUNDLED_MIDI_SONGS.map((s) => [s.id, s.group]),
);

export function App() {
  const sampleSongs = useMemo(() => createSampleSongs(), []);
  const [library, setLibrary] = useState<ParsedMidiSong[]>(sampleSongs);
  const [selectedSongId, setSelectedSongId] = useState<string>(sampleSongs[1].id); // Start on Twinkle Twinkle
  const [trackRoles, setTrackRoles] = useState<Record<number, TrackRole>>(() =>
    getDefaultTrackRoles(sampleSongs[1]),
  );

  const [practiceMode, setPracticeMode] = useState<PracticeMode>('both');
  const [showNoteNames, setShowNoteNames] = useState(true);
  const [showFingering, setShowFingering] = useState(true);
  const [showPcKeyHints, setShowPcKeyHints] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [freeOctave, setFreeOctave] = useState(false);

  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [satisfiedMidis, setSatisfiedMidis] = useState<Set<number>>(() => new Set());
  const [pressedMidis, setPressedMidis] = useState<Set<number>>(() => new Set());
  const [wrongFlashMidi, setWrongFlashMidi] = useState<number | null>(null);
  const [lastWrongNote, setLastWrongNote] = useState<number | null>(null);

  const [correctHits, setCorrectHits] = useState(0);
  const [mistakeCount, setMistakeCount] = useState(0);
  const [isCompleted, setIsCompleted] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [completedDurationSec, setCompletedDurationSec] = useState<number>(0);

  const [isPreviewing, setIsPreviewing] = useState(false);
  const [showSongModal, setShowSongModal] = useState(false);
  const [showMidiModal, setShowMidiModal] = useState(false);
  const [showTrackModal, setShowTrackModal] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const wrongTimerRef = useRef<number | null>(null);
  const advanceTimerRef = useRef<number | null>(null);
  const pcPressedRef = useRef<Set<string>>(new Set());

  const activeSong = useMemo(
    () => library.find((s) => s.id === selectedSongId) ?? library[0],
    [library, selectedSongId],
  );

  const activeSongMeta = useMemo(() => parseSongDisplayMeta(activeSong), [activeSong]);

  const groupedLibrary = useMemo(() => {
    const buckets = new Map<string, ParsedMidiSong[]>();
    for (const song of library) {
      const group =
        BUNDLED_SONG_GROUP_MAP.get(song.id) ??
        (song.source === 'upload' ? '업로드한 곡' : '기본 샘플');
      const list = buckets.get(group);
      if (list) list.push(song);
      else buckets.set(group, [song]);
    }
    return SONG_GROUP_ORDER.map((label) => ({
      label,
      songs: buckets.get(label) ?? [],
    })).filter((g) => g.songs.length > 0);
  }, [library]);

  const lesson = useMemo(
    () => buildLesson(activeSong, trackRoles, practiceMode),
    [activeSong, trackRoles, practiceMode],
  );

  const currentStep = lesson.steps[currentStepIndex] ?? null;

  // Refs for instant, race-free MIDI callbacks
  const lessonRef = useRef(lesson);
  const currentStepIndexRef = useRef(currentStepIndex);
  const satisfiedRef = useRef<Set<number>>(satisfiedMidis);
  const isCompletedRef = useRef(isCompleted);
  const isPreviewingRef = useRef(isPreviewing);
  const soundEnabledRef = useRef(soundEnabled);
  const freeOctaveRef = useRef(freeOctave);
  const startedAtRef = useRef(startedAt);
  const advancingFromStepRef = useRef<number | null>(null);

  useEffect(() => {
    lessonRef.current = lesson;
  }, [lesson]);
  useEffect(() => {
    currentStepIndexRef.current = currentStepIndex;
  }, [currentStepIndex]);
  useEffect(() => {
    satisfiedRef.current = satisfiedMidis;
  }, [satisfiedMidis]);
  useEffect(() => {
    isCompletedRef.current = isCompleted;
  }, [isCompleted]);
  useEffect(() => {
    isPreviewingRef.current = isPreviewing;
  }, [isPreviewing]);
  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);
  useEffect(() => {
    freeOctaveRef.current = freeOctave;
  }, [freeOctave]);
  useEffect(() => {
    startedAtRef.current = startedAt;
  }, [startedAt]);

  const stopPreview = useCallback(() => {
    pianoSynth.stopPreview();
    setIsPreviewing(false);
  }, []);

  const resetProgress = useCallback(
    (jumpTo = 0) => {
      stopPreview();
      if (advanceTimerRef.current !== null) {
        window.clearTimeout(advanceTimerRef.current);
        advanceTimerRef.current = null;
      }
      if (wrongTimerRef.current !== null) {
        window.clearTimeout(wrongTimerRef.current);
        wrongTimerRef.current = null;
      }
      advancingFromStepRef.current = null;
      const safeIdx = Math.max(0, Math.min(jumpTo, Math.max(0, lessonRef.current.steps.length - 1)));
      setCurrentStepIndex(safeIdx);
      setSatisfiedMidis(new Set());
      satisfiedRef.current = new Set();
      setWrongFlashMidi(null);
      setLastWrongNote(null);
      if (jumpTo === 0) {
        setCorrectHits(0);
        setMistakeCount(0);
        setStartedAt(null);
        setCompletedDurationSec(0);
      }
      setIsCompleted(false);
    },
    [stopPreview],
  );

  // Core wait-for-note handler triggered by Web MIDI, virtual piano, or PC keyboard
  const handleNoteOn = useCallback((midi: number, velocity = 0.8) => {
    setPressedMidis((prev) => {
      const next = new Set(prev);
      next.add(midi);
      return next;
    });

    if (soundEnabledRef.current) {
      pianoSynth.playNote(midi, velocity);
    }

    // Don't score while previewing or already finished
    if (isPreviewingRef.current || isCompletedRef.current) return;

    const steps = lessonRef.current.steps;
    const stepIdx = currentStepIndexRef.current;
    const step = steps[stepIdx];
    if (!step) return;

    // Ignore extra presses while the current completed chord is transitioning out
    if (advancingFromStepRef.current === stepIdx) return;

    if (startedAtRef.current === null) {
      const now = Date.now();
      startedAtRef.current = now;
      setStartedAt(now);
    }

    const targets = step.targetMidis;
    let matchedTarget: number | null = null;

    if (freeOctaveRef.current) {
      const pc = ((midi % 12) + 12) % 12;
      matchedTarget =
        targets.find((t) => ((t % 12) + 12) % 12 === pc && !satisfiedRef.current.has(t)) ??
        targets.find((t) => ((t % 12) + 12) % 12 === pc) ??
        null;
    } else if (targets.includes(midi)) {
      matchedTarget = midi;
    }

    if (matchedTarget !== null) {
      const nextSatisfied = new Set(satisfiedRef.current);
      const isNewHit = !nextSatisfied.has(matchedTarget);
      nextSatisfied.add(matchedTarget);
      satisfiedRef.current = nextSatisfied;
      setSatisfiedMidis(nextSatisfied);

      if (isNewHit) {
        setCorrectHits((c) => c + 1);
      }
      setWrongFlashMidi(null);
      setLastWrongNote(null);

      // Advance ONLY when ALL required target notes in this step are satisfied
      const allSatisfied = targets.every((t) => nextSatisfied.has(t));
      if (allSatisfied) {
        advancingFromStepRef.current = stepIdx;
        if (advanceTimerRef.current !== null) {
          window.clearTimeout(advanceTimerRef.current);
        }
        advanceTimerRef.current = window.setTimeout(() => {
          advanceTimerRef.current = null;
          advancingFromStepRef.current = null;
          setSatisfiedMidis(new Set());
          satisfiedRef.current = new Set();

          if (stepIdx + 1 >= steps.length) {
            setIsCompleted(true);
            const elapsed = startedAtRef.current ? (Date.now() - startedAtRef.current) / 1000 : 0;
            setCompletedDurationSec(elapsed);
          } else {
            setCurrentStepIndex(stepIdx + 1);
          }
        }, 75);
      }
    } else {
      // Wrong note feedback — stays on the current step!
      setMistakeCount((m) => m + 1);
      setWrongFlashMidi(midi);
      setLastWrongNote(midi);
      if (wrongTimerRef.current !== null) {
        window.clearTimeout(wrongTimerRef.current);
      }
      wrongTimerRef.current = window.setTimeout(() => {
        setWrongFlashMidi(null);
      }, 550);
    }
  }, []);

  const handleNoteOff = useCallback((midi: number) => {
    setPressedMidis((prev) => {
      if (!prev.has(midi)) return prev;
      const next = new Set(prev);
      next.delete(midi);
      return next;
    });
    if (soundEnabledRef.current) {
      pianoSynth.stopNote(midi);
    }
  }, []);

  // Web MIDI hook
  const midi = useWebMidi({
    onNoteOn: (note, vel) => handleNoteOn(note, vel),
    onNoteOff: (note) => handleNoteOff(note),
  });

  // Computer keyboard shortcuts for testing without physical hardware
  useEffect(() => {
    if (showSongModal || showMidiModal || showTrackModal) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

      const key = e.key.toLowerCase();
      const note = PC_KEYBOARD_TO_MIDI[key];
      if (note !== undefined) {
        e.preventDefault();
        pcPressedRef.current.add(key);
        handleNoteOn(note, 0.78);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (currentStepIndexRef.current + 1 < lessonRef.current.steps.length) {
          resetProgress(currentStepIndexRef.current + 1);
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (currentStepIndexRef.current > 0) {
          resetProgress(currentStepIndexRef.current - 1);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (pcPressedRef.current.has(key)) {
        pcPressedRef.current.delete(key);
        const note = PC_KEYBOARD_TO_MIDI[key];
        if (note !== undefined) {
          handleNoteOff(note);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [handleNoteOn, handleNoteOff, resetProgress, showSongModal, showMidiModal, showTrackModal]);

  // Select song helper
  const handleSelectSong = (song: ParsedMidiSong) => {
    stopPreview();
    setSelectedSongId(song.id);
    setTrackRoles(getDefaultTrackRoles(song));
    setCurrentStepIndex(0);
    setSatisfiedMidis(new Set());
    satisfiedRef.current = new Set();
    setWrongFlashMidi(null);
    setLastWrongNote(null);
    setCorrectHits(0);
    setMistakeCount(0);
    setIsCompleted(false);
    setStartedAt(null);
    setCompletedDurationSec(0);
    setUploadError(null);
  };

  // Load bundled local MIDI files (e.g., Kikujiro - Summer) into the library
  useEffect(() => {
    let cancelled = false;
    async function loadBundledSongs() {
      const results: ParsedMidiSong[] = [];
      for (const item of BUNDLED_MIDI_SONGS) {
        try {
          const res = await fetch(item.url);
          if (!res.ok) continue;
          const buffer = await res.arrayBuffer();
          const parsed = parseMidiArrayBuffer(buffer, item.fileName, {
            id: item.id,
            title: item.title,
            subtitle: item.subtitle,
            source: 'sample',
          });
          if (parsed.notes.length > 0) {
            results.push(parsed);
          }
        } catch {
          // Ignore missing optional bundled MIDI files
        }
      }
      if (cancelled || results.length === 0) return;
      setLibrary((prev) => {
        const existingIds = new Set(prev.map((s) => s.id));
        const additions = results.filter((s) => !existingIds.has(s.id));
        return additions.length > 0 ? [...additions, ...prev] : prev;
      });
    }
    void loadBundledSongs();
    return () => {
      cancelled = true;
    };
  }, []);

  // Load uploaded MIDI file
  const handleMidiFile = async (file: File) => {
    if (!/\.(mid|midi)$/i.test(file.name)) {
      setUploadError('지원하지 않는 파일 형식입니다. 확장자가 .mid 또는 .midi인 파일을 선택해 주세요.');
      return;
    }
    try {
      setUploadError(null);
      const buffer = await file.arrayBuffer();
      const parsed = parseMidiArrayBuffer(buffer, file.name, { source: 'upload' });
      if (parsed.notes.length === 0) {
        setUploadError('이 MIDI 파일에는 연주할 음표 데이터가 없습니다.');
        return;
      }
      setLibrary((prev) => [parsed, ...prev]);
      handleSelectSong(parsed);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '파일을 해석할 수 없습니다.';
      setUploadError(`MIDI 파일을 읽는 중 오류가 발생했습니다: ${msg}`);
    }
  };

  // Global drag-and-drop listeners
  useEffect(() => {
    let dragCounter = 0;
    const onDragEnter = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes('Files')) {
        dragCounter++;
        setIsDraggingFile(true);
      }
    };
    const onDragLeave = () => {
      dragCounter = Math.max(0, dragCounter - 1);
      if (dragCounter === 0) setIsDraggingFile(false);
    };
    const onDragOver = (e: DragEvent) => {
      e.preventDefault();
    };
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      dragCounter = 0;
      setIsDraggingFile(false);
      const file = e.dataTransfer?.files?.[0];
      if (file) {
        void handleMidiFile(file);
      }
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('drop', onDrop);
    };
  });

  // Switch practice mode safely
  const handleChangePracticeMode = (mode: PracticeMode) => {
    stopPreview();
    setPracticeMode(mode);
    setCurrentStepIndex(0);
    setSatisfiedMidis(new Set());
    satisfiedRef.current = new Set();
    setWrongFlashMidi(null);
    setLastWrongNote(null);
    setCorrectHits(0);
    setMistakeCount(0);
    setIsCompleted(false);
    setStartedAt(null);
  };

  // Preview playback from current step to end
  const handleTogglePreview = () => {
    if (isPreviewing) {
      stopPreview();
      return;
    }
    const startIdx = isCompleted ? 0 : currentStepIndex;
    const slice = lesson.steps.slice(startIdx);
    if (slice.length === 0) return;
    setIsPreviewing(true);
    setIsCompleted(false);

    const events = slice.map((step, i) => {
      const next = slice[i + 1];
      const dur = next ? Math.max(0.22, next.startTime - step.startTime) : 1.0;
      return {
        midis: step.targetMidis,
        timeSec: step.startTime,
        durationSec: dur,
        stepIndex: step.index,
      };
    });

    pianoSynth.playSequence(
      events,
      (stepIdx) => {
        setCurrentStepIndex(stepIdx);
      },
      () => {
        setIsPreviewing(false);
      },
    );
  };

  // Hear just the current chord
  const handleHearCurrentStep = () => {
    if (!currentStep) return;
    pianoSynth.playChordPreview(currentStep.targetMidis, 1.0);
  };

  // Stats
  const totalSteps = lesson.steps.length;
  const completedSteps = isCompleted ? totalSteps : currentStepIndex;
  const progressPercent = totalSteps > 0 ? Math.round((completedSteps / totalSteps) * 100) : 0;
  const totalAttempts = correctHits + mistakeCount;
  const accuracy = totalAttempts > 0 ? Math.round((correctHits / totalAttempts) * 100) : 100;

  const currentMeasureNumber = useMemo(() => {
    if (!currentStep) return 1;
    const m = lesson.measures.find((item) => item.index === currentStep.measureIndex);
    return m ? m.number : 1;
  }, [currentStep, lesson.measures]);

  const connectedMidiCount = midi.devices.filter((d) => d.state === 'connected').length;
  const activeMidiDeviceName =
    midi.selectedDeviceId === 'all'
      ? connectedMidiCount === 1
        ? midi.devices.find((d) => d.state === 'connected')?.name ?? 'MIDI 연결됨'
        : `${connectedMidiCount}개 MIDI 장치`
      : midi.devices.find((d) => d.id === midi.selectedDeviceId)?.name ?? 'MIDI 연결됨';

  const midiPulse = midi.lastActivityAt !== null && Date.now() - midi.lastActivityAt < 260;

  // Clean up timers on unmount
  useEffect(() => {
    return () => {
      pianoSynth.stopPreview();
      if (wrongTimerRef.current !== null) window.clearTimeout(wrongTimerRef.current);
      if (advanceTimerRef.current !== null) window.clearTimeout(advanceTimerRef.current);
    };
  }, []);

  return (
    <div className="app-shell">
      {/* Top Header */}
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">
            <Music size={19} />
          </div>
          <div className="brand-text">
            <h1>피아노 미디 레슨</h1>
            <span>건반 입력 대기형 Web MIDI 악보 연습</span>
          </div>
        </div>

        <div className="topbar-actions">
          <button
            type="button"
            className="song-picker-btn"
            onClick={() => setShowSongModal(true)}
            title="연습 곡 라이브러리 열기"
            aria-label="연습 곡 선택"
          >
            <FileMusic size={15} className="song-picker-icon" />
            {(activeSong.source === 'upload' || activeSongMeta.difficulty) && (
              <span
                className={`diff-badge diff-badge-sm ${
                  activeSong.source === 'upload'
                    ? 'diff-custom'
                    : difficultyClassName(activeSongMeta.difficulty)
                }`}
              >
                {activeSong.source === 'upload' ? '업로드' : activeSongMeta.difficulty}
              </span>
            )}
            <span className="song-picker-title">{activeSongMeta.cleanTitle}</span>
            <span className="song-picker-count">{library.length}곡</span>
            <ChevronDown size={14} className="song-picker-chevron" />
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".mid,.midi"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleMidiFile(file);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={15} />
            MIDI 파일 열기
          </button>

          <div className="midi-btn-group">
            <button
              type="button"
              className={`midi-btn ${
                midi.status === 'connected'
                  ? connectedMidiCount > 0
                    ? 'is-connected'
                    : 'is-waiting'
                  : midi.status === 'error'
                    ? 'is-error'
                    : ''
              }`}
              onClick={() => setShowMidiModal(true)}
              title="Web MIDI 키보드 연결 설정"
            >
              <span className={`midi-dot ${midiPulse ? 'pulse' : ''}`} />
              <Usb size={14} />
              <span>
                {midi.status === 'unsupported' && 'Web MIDI 미지원'}
                {midi.status === 'idle' && 'MIDI 연결하기'}
                {midi.status === 'connecting' && (midi.isRecovering ? 'MIDI 복구 중...' : '연결 중...')}
                {midi.status === 'error' && 'MIDI 오류'}
                {midi.status === 'connected' &&
                  (connectedMidiCount > 0 ? activeMidiDeviceName : '장치 대기 중')}
              </span>
            </button>

            {midi.status === 'error' && (
              <button
                type="button"
                className="midi-recover-chip"
                onClick={() => void midi.recover()}
                disabled={midi.isRecovering}
                title="MIDI 포트 초기화 후 재연결 시도"
              >
                <RefreshCw size={13} className={midi.isRecovering ? 'spin' : ''} />
                복구
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="workspace">
        {uploadError && (
          <div className="error-toast" role="alert">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <AlertCircle size={16} />
              {uploadError}
            </span>
            <button type="button" className="icon-btn" onClick={() => setUploadError(null)} aria-label="닫기">
              <X size={16} />
            </button>
          </div>
        )}

        {/* Song Info & Mode Controls */}
        <section className="control-bar">
          <div className="song-meta">
            <div className="song-title-row">
              <h2>{activeSong.title}</h2>
              <span className="meta-chip">{activeSong.timeSignature[0]}/{activeSong.timeSignature[1]} 박자</span>
              <span className="meta-chip">{activeSong.keySignature} 조</span>
              <span className="meta-chip">{activeSong.bpm} BPM</span>
              {activeSong.source === 'upload' && (
                <span className="meta-chip source-upload">첨부 파일</span>
              )}
            </div>
            <span className="song-subtitle">
              {activeSong.subtitle ?? `총 ${lesson.measures.length}마디 · ${totalSteps}단계 · 트랙 ${activeSong.tracks.length}개`}
            </span>
          </div>

          <div className="control-groups">
            <div className="segmented-control" role="group" aria-label="연습 손 모드">
              {PRACTICE_MODES.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  className={`seg-btn ${practiceMode === m.value ? `active role-${m.value}` : ''}`}
                  onClick={() => handleChangePracticeMode(m.value)}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="divider-v" />

            <button
              type="button"
              className={`toggle-btn ${showNoteNames ? 'active' : ''}`}
              onClick={() => setShowNoteNames((v) => !v)}
              title="악보와 건반에 음이름(도레미) 표시"
            >
              <Tag size={14} />
              음이름
            </button>

            <button
              type="button"
              className={`toggle-btn ${showFingering ? 'active' : ''}`}
              onClick={() => setShowFingering((v) => !v)}
              title="악보와 건반에 추천 손가락 번호(1=엄지~5=새끼) 표시"
            >
              <Hand size={14} />
              손가락
            </button>

            <button
              type="button"
              className={`toggle-btn ${freeOctave ? 'active' : ''}`}
              onClick={() => setFreeOctave((v) => !v)}
              title="옥타브 위치와 관계없이 같은 음이면 통과"
            >
              옥타브 무시
            </button>

            <button
              type="button"
              className={`toggle-btn ${soundEnabled ? 'active' : ''}`}
              onClick={() => setSoundEnabled((v) => !v)}
              title="내장 피아노 음원 소리 켜기/끄기"
            >
              {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
              소리
            </button>

            <button
              type="button"
              className={`toggle-btn ${showPcKeyHints ? 'active' : ''}`}
              onClick={() => setShowPcKeyHints((v) => !v)}
              title="PC 키보드 단축키(A~K) 힌트 표시"
            >
              <Keyboard size={14} />
              키 힌트
            </button>

            <button
              type="button"
              className="toggle-btn"
              onClick={() => setShowTrackModal(true)}
              title="트랙별 오른손/왼손/제외 설정"
            >
              <Layers size={14} />
              트랙 ({activeSong.tracks.length})
            </button>

            <div className="divider-v" />

            <button
              type="button"
              className={`btn btn-sm ${isPreviewing ? 'btn-primary' : 'btn-secondary'}`}
              onClick={handleTogglePreview}
              disabled={totalSteps === 0}
            >
              {isPreviewing ? <Square size={13} /> : <Play size={13} />}
              {isPreviewing ? '정지' : '미리듣기'}
            </button>
          </div>
        </section>

        {/* Progress Bar & Stats */}
        <section className="progress-strip">
          <div className="progress-bar-wrap">
            <span className="progress-text">
              마디 {currentMeasureNumber} / {Math.max(1, lesson.measures.length)}
            </span>
            <input
              type="range"
              className="progress-slider"
              min={0}
              max={Math.max(0, totalSteps - 1)}
              value={Math.min(currentStepIndex, Math.max(0, totalSteps - 1))}
              onChange={(e) => resetProgress(Number(e.target.value))}
              aria-label="악보 진행 위치 이동"
              disabled={totalSteps === 0}
            />
            <span className="progress-text">
              {completedSteps} / {totalSteps} ({progressPercent}%)
            </span>
          </div>

          <div className="stats-row">
            <span className="stat-ok">
              정확도 <strong>{accuracy}%</strong>
            </span>
            <span className="stat-err">
              오답 <strong>{mistakeCount}</strong>
            </span>
          </div>
        </section>

        {/* Grand Staff Sheet Music */}
        <GrandStaffScore
          measures={lesson.measures}
          steps={lesson.steps}
          currentStepIndex={currentStepIndex}
          satisfiedMidis={satisfiedMidis}
          wrongFlashMidi={wrongFlashMidi}
          practiceMode={practiceMode}
          keySignature={activeSong.keySignature}
          timeSignature={activeSong.timeSignature}
          useFlats={activeSong.useFlats}
          showNoteNames={showNoteNames}
          showFingering={showFingering}
          onSelectStep={(idx) => resetProgress(idx)}
          isCompleted={isCompleted}
        />

        {/* Completion Banner */}
        {isCompleted && (
          <section className="completion-banner">
            <div className="completion-info">
              <div className="completion-icon">
                <Trophy size={22} />
              </div>
              <div>
                <h3>연주 완료! 수고하셨습니다.</h3>
                <p>
                  정확도 {accuracy}% · 오답 {mistakeCount}회 · 소요 시간 {formatDurationTime(completedDurationSec)}
                </p>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn btn-primary" onClick={() => resetProgress(0)}>
                <RotateCcw size={15} />
                처음부터 다시 연습
              </button>
            </div>
          </section>
        )}

        {/* Active Target Note Prompt Strip */}
        <section className="prompt-bar">
          <div className="prompt-notes">
            {isPreviewing ? (
              <span className="prompt-label" style={{ color: '#1d4ed8' }}>
                미리듣기 재생 중… 정지하면 현재 위치에서 건반 입력 대기로 돌아갑니다.
              </span>
            ) : isCompleted ? (
              <span className="prompt-label" style={{ color: '#059669' }}>
                모든 음표를 성공적으로 입력했습니다!
              </span>
            ) : currentStep ? (
              <>
                <span className="prompt-label">눌러야 할 건반:</span>
                {currentStep.targetMidis.map((midiNote) => {
                  const hand = currentStep.midiHands[midiNote] ?? (midiNote >= 60 ? 'right' : 'left');
                  const finger = currentStep.midiFingers[midiNote];
                  const done = satisfiedMidis.has(midiNote);
                  return (
                    <span
                      key={midiNote}
                      className={`note-badge ${done ? 'satisfied' : hand}`}
                    >
                      {done && <CheckCircle2 size={13} />}
                      <span className="badge-hand">{hand === 'right' ? '오른손' : '왼손'}</span>
                      {showFingering && finger !== undefined && (
                        <span className="badge-finger">{finger}</span>
                      )}
                      {midiToFullLabel(midiNote, activeSong.useFlats)}
                    </span>
                  );
                })}
                {lastWrongNote !== null && (
                  <span className="wrong-pill">
                    오답 입력: {midiToFullLabel(lastWrongNote, activeSong.useFlats)}
                  </span>
                )}
              </>
            ) : (
              <span className="prompt-label">표시할 음표가 없습니다.</span>
            )}
          </div>

          <div className="prompt-controls">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleHearCurrentStep}
              disabled={!currentStep}
              title="현재 눌러야 할 화음 소리 듣기"
            >
              <Headphones size={14} />
              음 듣기
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => resetProgress(Math.max(0, currentStepIndex - 1))}
              disabled={currentStepIndex <= 0}
              title="이전 음으로 (←)"
            >
              <ChevronLeft size={14} />
              이전
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => resetProgress(Math.min(Math.max(0, totalSteps - 1), currentStepIndex + 1))}
              disabled={isCompleted || currentStepIndex >= totalSteps - 1}
              title="다음 음으로 건너뛰기 (→)"
            >
              건너뛰기
              <ChevronRight size={14} />
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => resetProgress(0)}
              title="처음부터 다시"
            >
              <RotateCcw size={14} />
              처음
            </button>
          </div>
        </section>

        {/* Interactive Virtual Piano */}
        <VirtualPiano
          minMidi={lesson.minMidi}
          maxMidi={lesson.maxMidi}
          targetMidis={isCompleted ? [] : currentStep?.targetMidis ?? []}
          midiHands={currentStep?.midiHands ?? {}}
          midiFingers={currentStep?.midiFingers ?? {}}
          satisfiedMidis={satisfiedMidis}
          pressedMidis={pressedMidis}
          wrongFlashMidi={wrongFlashMidi}
          showNoteNames={showNoteNames}
          showFingering={showFingering}
          showPcKeyHints={showPcKeyHints}
          useFlats={activeSong.useFlats}
          onKeyDown={(note) => handleNoteOn(note, 0.8)}
          onKeyUp={handleNoteOff}
        />

        <div className="footer-hint">
          <code>.mid</code> / <code>.midi</code> 파일을 화면 아무 곳에 끌어다 놓으면 바로 악보가 생성됩니다 ·
          건반 연결 전에는 마우스 클릭 또는 PC 키보드 <code>A~K</code> (검은 건반 <code>W E T Y U</code>)로 연습할 수 있습니다
        </div>
      </main>

      {/* Drag & Drop Overlay */}
      {isDraggingFile && (
        <div className="drop-overlay">
          <div className="drop-card">
            <Upload size={42} color="#2563eb" />
            <h3>여기에 MIDI 파일을 놓아주세요</h3>
            <p>.mid 또는 .midi 파일을 자동으로 분석하여 큰보표 악보로 변환합니다</p>
          </div>
        </div>
      )}

      {/* Modals */}
      {showSongModal && (
        <SongLibraryModal
          groups={groupedLibrary}
          activeSongId={activeSong.id}
          onSelectSong={handleSelectSong}
          onOpenUpload={() => fileInputRef.current?.click()}
          onClose={() => setShowSongModal(false)}
        />
      )}

      {showMidiModal && (
        <MidiConnectionModal midi={midi} onClose={() => setShowMidiModal(false)} />
      )}

      {showTrackModal && (
        <TrackSettingsModal
          song={activeSong}
          trackRoles={trackRoles}
          onChangeRole={(idx, role) => {
            setTrackRoles((prev) => ({ ...prev, [idx]: role }));
            resetProgress(0);
          }}
          onResetRoles={() => {
            setTrackRoles(getDefaultTrackRoles(activeSong));
            resetProgress(0);
          }}
          onClose={() => setShowTrackModal(false)}
        />
      )}
    </div>
  );
}

export default App;
