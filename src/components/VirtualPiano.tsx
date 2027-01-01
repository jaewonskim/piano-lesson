import { useMemo } from 'react';
import type { FingerNumber, Hand } from '../types/music';
import { isBlackKey, midiToNoteName, midiToSolfege } from '../lib/noteUtils';

interface VirtualPianoProps {
  minMidi: number;
  maxMidi: number;
  targetMidis: number[];
  midiHands: Record<number, Hand>;
  midiFingers: Record<number, FingerNumber>;
  satisfiedMidis: Set<number>;
  pressedMidis: Set<number>;
  wrongFlashMidi: number | null;
  showNoteNames: boolean;
  showFingering: boolean;
  showPcKeyHints: boolean;
  useFlats: boolean;
  onKeyDown: (midi: number) => void;
  onKeyUp: (midi: number) => void;
}

const PC_KEY_LABELS: Record<number, string> = {
  60: 'A',
  61: 'W',
  62: 'S',
  63: 'E',
  64: 'D',
  65: 'F',
  66: 'T',
  67: 'G',
  68: 'Y',
  69: 'H',
  70: 'U',
  71: 'J',
  72: 'K',
};

function computeKeyboardRange(minMidi: number, maxMidi: number): [number, number] {
  // Snap down to C and up to C, covering at least C3 (48) .. C6 (84) so left & right hand look balanced
  let start = Math.floor(Math.min(48, minMidi - 2) / 12) * 12;
  let end = Math.ceil(Math.max(76, maxMidi + 2) / 12) * 12;
  // Clamp within standard 88-key piano bounds (C2=36 .. C7=96 unless song exceeds)
  start = Math.max(24, start);
  end = Math.min(108, end);
  // Make sure we end cleanly on a C (or B)
  if (end - start < 36) {
    end = Math.min(108, start + 36);
  }
  return [start, end];
}

export function VirtualPiano({
  minMidi,
  maxMidi,
  targetMidis,
  midiHands,
  midiFingers,
  satisfiedMidis,
  pressedMidis,
  wrongFlashMidi,
  showNoteNames,
  showFingering,
  showPcKeyHints,
  useFlats,
  onKeyDown,
  onKeyUp,
}: VirtualPianoProps) {
  const targetSet = useMemo(() => new Set(targetMidis), [targetMidis]);

  const { whiteKeys, blackKeys } = useMemo(() => {
    const [start, end] = computeKeyboardRange(minMidi, maxMidi);
    const whites: number[] = [];
    const blacks: { midi: number; leftWhiteIndex: number }[] = [];

    for (let midi = start; midi <= end; midi++) {
      if (isBlackKey(midi)) {
        blacks.push({ midi, leftWhiteIndex: whites.length - 1 });
      } else {
        whites.push(midi);
      }
    }
    return { whiteKeys: whites, blackKeys: blacks };
  }, [minMidi, maxMidi]);

  const whiteCount = whiteKeys.length;
  const whiteWidthPercent = 100 / Math.max(1, whiteCount);

  const getKeyClasses = (midi: number, black: boolean) => {
    const classes = ['piano-key', black ? 'piano-key-black' : 'piano-key-white'];
    const isPressed = pressedMidis.has(midi);
    const isWrong = wrongFlashMidi === midi;
    const isTarget = targetSet.has(midi);
    const isSatisfied = isTarget && satisfiedMidis.has(midi);
    const hand = midiHands[midi] ?? (midi >= 60 ? 'right' : 'left');

    if (isPressed) classes.push('is-pressed');
    if (isWrong) {
      classes.push('is-wrong');
    } else if (isSatisfied) {
      classes.push('is-satisfied');
    } else if (isTarget) {
      classes.push(hand === 'right' ? 'is-target-right' : 'is-target-left');
    }
    return classes.join(' ');
  };

  return (
    <div className="piano-shell" aria-label="가상 피아노 건반">
      <div className="piano-bed">
        <div className="piano-white-layer">
          {whiteKeys.map((midi) => {
            const isTarget = targetSet.has(midi);
            const isC = midi % 12 === 0;
            const pcLabel = showPcKeyHints ? PC_KEY_LABELS[midi] : undefined;
            return (
              <button
                key={midi}
                type="button"
                className={getKeyClasses(midi, false)}
                style={{ width: `${whiteWidthPercent}%` }}
                aria-label={midiToNoteName(midi, useFlats)}
                onPointerDown={(e) => {
                  e.preventDefault();
                  onKeyDown(midi);
                }}
                onPointerUp={() => onKeyUp(midi)}
                onPointerLeave={() => {
                  if (pressedMidis.has(midi)) onKeyUp(midi);
                }}
                onPointerCancel={() => onKeyUp(midi)}
              >
                <div className="piano-key-labels">
                  {pcLabel && <span className="pc-key-hint">{pcLabel}</span>}
                  {isTarget && showFingering && midiFingers[midi] !== undefined ? (
                    <span className="piano-finger-badge">{midiFingers[midi]}</span>
                  ) : (
                    isTarget && <span className="target-dot" />
                  )}
                  {(showNoteNames || isTarget || isC) && (
                    <span className="piano-note-solfege">{midiToSolfege(midi, useFlats)}</span>
                  )}
                  {(isC || isTarget) && (
                    <span className="piano-note-name">{midiToNoteName(midi, useFlats)}</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <div className="piano-black-layer">
          {blackKeys.map(({ midi, leftWhiteIndex }) => {
            const isTarget = targetSet.has(midi);
            const blackWidth = whiteWidthPercent * 0.64;
            const leftPercent = (leftWhiteIndex + 1) * whiteWidthPercent - blackWidth / 2;
            const pcLabel = showPcKeyHints ? PC_KEY_LABELS[midi] : undefined;
            return (
              <button
                key={midi}
                type="button"
                className={getKeyClasses(midi, true)}
                style={{ left: `${leftPercent}%`, width: `${blackWidth}%` }}
                aria-label={midiToNoteName(midi, useFlats)}
                onPointerDown={(e) => {
                  e.preventDefault();
                  onKeyDown(midi);
                }}
                onPointerUp={() => onKeyUp(midi)}
                onPointerLeave={() => {
                  if (pressedMidis.has(midi)) onKeyUp(midi);
                }}
                onPointerCancel={() => onKeyUp(midi)}
              >
                <div className="piano-key-labels">
                  {pcLabel && <span className="pc-key-hint dark">{pcLabel}</span>}
                  {isTarget && showFingering && midiFingers[midi] !== undefined ? (
                    <span className="piano-finger-badge black">{midiFingers[midi]}</span>
                  ) : (
                    isTarget && <span className="target-dot" />
                  )}
                  {(showNoteNames || isTarget) && (
                    <span className="piano-note-name black">
                      {midiToNoteName(midi, useFlats).replace(/\d+$/, '')}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
