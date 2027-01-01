import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Accidental,
  BarlineType,
  Beam,
  Dot,
  Formatter,
  Renderer,
  Stave,
  StaveConnector,
  StaveNote,
  Voice,
  VoiceMode,
} from 'vexflow';
import type { LessonMeasure, LessonStep, PracticeMode, StepNote } from '../types/music';
import { getKeySignatureAccidentals, midiToSolfege, midiToVexKey } from '../lib/noteUtils';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface GrandStaffScoreProps {
  measures: LessonMeasure[];
  steps: LessonStep[];
  currentStepIndex: number;
  satisfiedMidis: Set<number>;
  wrongFlashMidi: number | null;
  practiceMode: PracticeMode;
  keySignature: string;
  timeSignature: [number, number];
  useFlats: boolean;
  showNoteNames: boolean;
  showFingering: boolean;
  onSelectStep: (stepIndex: number) => void;
  isCompleted: boolean;
}

interface HitTarget {
  stepIndex: number;
  xStart: number;
  xEnd: number;
  yStart: number;
  yEnd: number;
}

const COLORS = {
  ink: '#1e293b',
  done: '#94a3b8',
  doneTarget: '#10b981',
  mutedOtherHand: '#cbd5e1',
  rightTarget: '#2563eb',
  leftTarget: '#7c3aed',
  satisfied: '#059669',
  rest: '#94a3b8',
  highlightBg: 'rgba(59, 130, 246, 0.11)',
  highlightBorder: 'rgba(37, 99, 235, 0.5)',
  highlightDoneBg: 'rgba(16, 185, 129, 0.11)',
  staffLine: '#475569',
};

function createAccidentalTracker(keySignature: string) {
  const keyDefaults = getKeySignatureAccidentals(keySignature);
  const measureState = new Map<string, string>(); // key: `${letter}${octave}` -> '', '#', 'b', 'n'

  return {
    getAccidentalToPrint(letter: string, octave: number, writtenAcc: string): string | null {
      const slot = `${letter}${octave}`;
      const defaultAcc = keyDefaults[letter] ?? '';
      const currentAcc = measureState.get(slot) ?? defaultAcc;
      if (writtenAcc === currentAcc) {
        return null;
      }
      measureState.set(slot, writtenAcc);
      return writtenAcc === '' ? 'n' : writtenAcc;
    },
  };
}

function noteColorForStep(
  note: StepNote,
  stepIndex: number,
  currentStepIndex: number,
  satisfiedMidis: Set<number>,
  practiceMode: PracticeMode,
  isCompleted: boolean,
): string {
  const isTargetHand =
    practiceMode === 'both' ||
    (practiceMode === 'right' && note.hand === 'right') ||
    (practiceMode === 'left' && note.hand === 'left');

  if (isCompleted || stepIndex < currentStepIndex) {
    return isTargetHand ? COLORS.doneTarget : COLORS.done;
  }

  if (stepIndex === currentStepIndex) {
    if (!isTargetHand) return COLORS.mutedOtherHand;
    if (satisfiedMidis.has(note.midi)) return COLORS.satisfied;
    return note.hand === 'right' ? COLORS.rightTarget : COLORS.leftTarget;
  }

  return isTargetHand ? COLORS.ink : COLORS.mutedOtherHand;
}

export function GrandStaffScore({
  measures,
  steps,
  currentStepIndex,
  satisfiedMidis,
  wrongFlashMidi,
  practiceMode,
  keySignature,
  timeSignature,
  useFlats,
  showNoteNames,
  showFingering,
  onSelectStep,
  isCompleted,
}: GrandStaffScoreProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const svgContainerRef = useRef<HTMLDivElement>(null);
  const hitTargetsRef = useRef<HitTarget[]>([]);
  const [containerWidth, setContainerWidth] = useState(960);

  // Measure container width responsively
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const update = () => {
      const w = Math.max(560, Math.floor(el.clientWidth));
      setContainerWidth(w);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Determine how many measures fit comfortably per page
  const measuresPerPage = useMemo(() => {
    if (containerWidth >= 1100) return 4;
    if (containerWidth >= 820) return 3;
    return 2;
  }, [containerWidth]);

  // Compute current measure index from currentStepIndex
  const activeMeasurePos = useMemo(() => {
    if (measures.length === 0) return 0;
    const step = steps[Math.min(currentStepIndex, Math.max(0, steps.length - 1))];
    if (!step) return 0;
    const idx = measures.findIndex((m) => m.index === step.measureIndex);
    return idx >= 0 ? idx : 0;
  }, [measures, steps, currentStepIndex]);

  const totalPages = Math.max(1, Math.ceil(measures.length / measuresPerPage));
  const autoPage = Math.floor(activeMeasurePos / measuresPerPage);

  // Allow manual paging (browsing score), but snap back automatically when currentStepIndex advances
  const [manualPage, setManualPage] = useState<number | null>(null);
  const lastStepRef = useRef<number>(currentStepIndex);

  useEffect(() => {
    if (lastStepRef.current !== currentStepIndex) {
      lastStepRef.current = currentStepIndex;
      setManualPage(null);
    }
  }, [currentStepIndex]);

  const currentPage = Math.min(totalPages - 1, Math.max(0, manualPage ?? autoPage));

  const visibleMeasures = useMemo(() => {
    const start = currentPage * measuresPerPage;
    return measures.slice(start, start + measuresPerPage);
  }, [measures, currentPage, measuresPerPage]);

  // Render VexFlow SVG whenever score data or state updates
  useEffect(() => {
    const container = svgContainerRef.current;
    if (!container) return;
    container.innerHTML = '';
    hitTargetsRef.current = [];

    if (visibleMeasures.length === 0) {
      return;
    }

    const svgWidth = Math.max(540, containerWidth - 4);
    const hasTopDoubleRow = showNoteNames && showFingering;
    const svgHeight = hasTopDoubleRow ? 366 : 332;
    const leftMargin = 22;
    const rightMargin = 18;
    const trebleY = hasTopDoubleRow ? 78 : 66;
    const bassY = hasTopDoubleRow ? 192 : 180;
    const measureNumberY = 17;
    const trebleFingerBaseY = 36;
    const trebleLabelBaseY = hasTopDoubleRow ? 56 : 44;
    const bassLabelBaseY = bassY + 114;

    const renderer = new Renderer(container, Renderer.Backends.SVG);
    renderer.resize(svgWidth, svgHeight);
    const context = renderer.getContext();
    context.setFont('Arial', 10);

    // Reserve extra width on first measure of each page for clef + key + time sig
    const firstMeasureExtra = 78;
    const usableWidth = Math.max(300, svgWidth - leftMargin - rightMargin - firstMeasureExtra);

    // Allocate measure widths proportional to number of columns (so dense measures never crowd!)
    const weights = visibleMeasures.map((m) => Math.max(3.2, m.columns.length + 0.8));
    const totalWeight = weights.reduce((a, b) => a + b, 0);

    // Pass 1: Build StaveNote objects, compute layout, and record active step column X bounds
    // so we can draw the highlight column BEHIND the notes!
    const measureLayouts: {
      measure: LessonMeasure;
      x: number;
      width: number;
      trebleStave: Stave;
      bassStave: Stave;
      trebleNotes: StaveNote[];
      bassNotes: StaveNote[];
      trebleVoice: Voice;
      bassVoice: Voice;
      trebleBeams: Beam[];
      bassBeams: Beam[];
      columnMeta: {
        stepIndex: number | null;
        trebleNote: StaveNote;
        bassNote: StaveNote;
        rightNotes: StepNote[];
        leftNotes: StepNote[];
      }[];
    }[] = [];

    let cursorX = leftMargin;
    const [tsNum, tsDen] = timeSignature;

    visibleMeasures.forEach((measure, idx) => {
      const isFirst = idx === 0;
      const isLast = currentPage * measuresPerPage + idx === measures.length - 1;
      const baseWidth = (weights[idx] / totalWeight) * usableWidth;
      const width = Math.floor(baseWidth + (isFirst ? firstMeasureExtra : 0));

      const trebleStave = new Stave(cursorX, trebleY, width);
      const bassStave = new Stave(cursorX, bassY, width);

      trebleStave.setStyle({ strokeStyle: COLORS.staffLine, fillStyle: COLORS.staffLine });
      bassStave.setStyle({ strokeStyle: COLORS.staffLine, fillStyle: COLORS.staffLine });

      if (isFirst) {
        trebleStave.addClef('treble');
        bassStave.addClef('bass');
        try {
          trebleStave.addKeySignature(keySignature);
          bassStave.addKeySignature(keySignature);
        } catch {
          // Fallback safely if key signature isn't supported
        }
        if (currentPage === 0) {
          trebleStave.addTimeSignature(`${tsNum}/${tsDen}`);
          bassStave.addTimeSignature(`${tsNum}/${tsDen}`);
        }
      }

      if (isLast) {
        trebleStave.setEndBarType(BarlineType.END);
        bassStave.setEndBarType(BarlineType.END);
      }

      const trebleAccTracker = createAccidentalTracker(keySignature);
      const bassAccTracker = createAccidentalTracker(keySignature);

      const trebleNotes: StaveNote[] = [];
      const bassNotes: StaveNote[] = [];
      const columnMeta: {
        stepIndex: number | null;
        trebleNote: StaveNote;
        bassNote: StaveNote;
        rightNotes: StepNote[];
        leftNotes: StepNote[];
      }[] = [];

      const trebleBeamBuffer: StaveNote[] = [];
      const bassBeamBuffer: StaveNote[] = [];
      const trebleBeams: Beam[] = [];
      const bassBeams: Beam[] = [];

      const flushBeam = (buf: StaveNote[], target: Beam[]) => {
        if (buf.length >= 2) {
          try {
            target.push(new Beam(buf.slice(), true));
          } catch {
            // Safe fallback: individual flags remain drawn
          }
        }
        buf.length = 0;
      };

      const makeDots = (note: StaveNote, count: number) => {
        for (let d = 0; d < count; d++) {
          Dot.buildAndAttach([note], { all: true });
        }
      };

      for (const col of measure.columns) {
        const isBeamable = col.duration.vexDuration === '8' || col.duration.vexDuration === '16';

        // Treble note / rest
        let tNote: StaveNote;
        if (col.rightNotes.length > 0) {
          const keysInfo = col.rightNotes.map((rn) => midiToVexKey(rn.midi, useFlats));
          tNote = new StaveNote({
            clef: 'treble',
            keys: keysInfo.map((k) => k.key),
            duration: col.duration.vexDuration,
            autoStem: true,
          });
          keysInfo.forEach((k, kIdx) => {
            const acc = trebleAccTracker.getAccidentalToPrint(k.letter, k.octave, k.accidental);
            if (acc) {
              tNote.addModifier(new Accidental(acc), kIdx);
            }
            const color = col.stepIndex !== null
              ? noteColorForStep(col.rightNotes[kIdx], col.stepIndex, currentStepIndex, satisfiedMidis, practiceMode, isCompleted)
              : COLORS.ink;
            tNote.setKeyStyle(kIdx, { fillStyle: color, strokeStyle: color });
          });

          // Color stem consistently with the chord state
          const chordColor = col.stepIndex !== null
            ? noteColorForStep(col.rightNotes[0], col.stepIndex, currentStepIndex, satisfiedMidis, practiceMode, isCompleted)
            : COLORS.ink;
          tNote.setStemStyle({ strokeStyle: chordColor, fillStyle: chordColor });
          tNote.setFlagStyle({ strokeStyle: chordColor, fillStyle: chordColor });
          tNote.setLedgerLineStyle({ strokeStyle: COLORS.staffLine });
          makeDots(tNote, col.duration.dots);

          if (isBeamable && col.duration.dots === 0) {
            trebleBeamBuffer.push(tNote);
            if (trebleBeamBuffer.length === 4) flushBeam(trebleBeamBuffer, trebleBeams);
          } else {
            flushBeam(trebleBeamBuffer, trebleBeams);
          }
        } else {
          tNote = new StaveNote({
            clef: 'treble',
            keys: ['b/4'],
            duration: `${col.duration.vexDuration}r`,
          });
          tNote.setStyle({ fillStyle: COLORS.rest, strokeStyle: COLORS.rest });
          makeDots(tNote, col.duration.dots);
          flushBeam(trebleBeamBuffer, trebleBeams);
        }

        // Bass note / rest
        let bNote: StaveNote;
        if (col.leftNotes.length > 0) {
          const keysInfo = col.leftNotes.map((ln) => midiToVexKey(ln.midi, useFlats));
          bNote = new StaveNote({
            clef: 'bass',
            keys: keysInfo.map((k) => k.key),
            duration: col.duration.vexDuration,
            autoStem: true,
          });
          keysInfo.forEach((k, kIdx) => {
            const acc = bassAccTracker.getAccidentalToPrint(k.letter, k.octave, k.accidental);
            if (acc) {
              bNote.addModifier(new Accidental(acc), kIdx);
            }
            const color = col.stepIndex !== null
              ? noteColorForStep(col.leftNotes[kIdx], col.stepIndex, currentStepIndex, satisfiedMidis, practiceMode, isCompleted)
              : COLORS.ink;
            bNote.setKeyStyle(kIdx, { fillStyle: color, strokeStyle: color });
          });

          const chordColor = col.stepIndex !== null
            ? noteColorForStep(col.leftNotes[0], col.stepIndex, currentStepIndex, satisfiedMidis, practiceMode, isCompleted)
            : COLORS.ink;
          bNote.setStemStyle({ strokeStyle: chordColor, fillStyle: chordColor });
          bNote.setFlagStyle({ strokeStyle: chordColor, fillStyle: chordColor });
          bNote.setLedgerLineStyle({ strokeStyle: COLORS.staffLine });
          makeDots(bNote, col.duration.dots);

          if (isBeamable && col.duration.dots === 0) {
            bassBeamBuffer.push(bNote);
            if (bassBeamBuffer.length === 4) flushBeam(bassBeamBuffer, bassBeams);
          } else {
            flushBeam(bassBeamBuffer, bassBeams);
          }
        } else {
          bNote = new StaveNote({
            clef: 'bass',
            keys: ['d/3'],
            duration: `${col.duration.vexDuration}r`,
          });
          bNote.setStyle({ fillStyle: COLORS.rest, strokeStyle: COLORS.rest });
          makeDots(bNote, col.duration.dots);
          flushBeam(bassBeamBuffer, bassBeams);
        }

        trebleNotes.push(tNote);
        bassNotes.push(bNote);
        columnMeta.push({
          stepIndex: col.stepIndex,
          trebleNote: tNote,
          bassNote: bNote,
          rightNotes: col.rightNotes,
          leftNotes: col.leftNotes,
        });
      }

      flushBeam(trebleBeamBuffer, trebleBeams);
      flushBeam(bassBeamBuffer, bassBeams);

      const trebleVoice = new Voice({ numBeats: tsNum, beatValue: tsDen }).setMode(VoiceMode.SOFT);
      const bassVoice = new Voice({ numBeats: tsNum, beatValue: tsDen }).setMode(VoiceMode.SOFT);
      trebleVoice.addTickables(trebleNotes);
      bassVoice.addTickables(bassNotes);

      const noteAreaWidth = Math.max(
        80,
        width - (trebleStave.getNoteStartX() - cursorX) - (isLast ? 22 : 16),
      );

      // Format voices together so treble & bass chords align vertically!
      try {
        new Formatter().joinVoices([trebleVoice]).joinVoices([bassVoice]).format([trebleVoice, bassVoice], noteAreaWidth);
      } catch {
        // Fallback: format individually if join encounters an edge case
        try {
          new Formatter().format([trebleVoice], noteAreaWidth);
          new Formatter().format([bassVoice], noteAreaWidth);
        } catch {
          // Ignore formatting error on malformed MIDI
        }
      }

      // Attach stave references so getAbsoluteX works before drawing
      trebleNotes.forEach((n) => n.setStave(trebleStave));
      bassNotes.forEach((n) => n.setStave(bassStave));

      measureLayouts.push({
        measure,
        x: cursorX,
        width,
        trebleStave,
        bassStave,
        trebleNotes,
        bassNotes,
        trebleVoice,
        bassVoice,
        trebleBeams,
        bassBeams,
        columnMeta,
      });

      cursorX += width;
    });

    const svgEl = container.querySelector('svg');
    const svgNS = 'http://www.w3.org/2000/svg';

    // Helper to prepend background highlights cleanly behind VexFlow staff lines
    const insertBgRect = (
      x: number,
      y: number,
      w: number,
      h: number,
      fill: string,
      stroke?: string,
      rx = 8,
    ) => {
      if (!svgEl) return;
      const rect = document.createElementNS(svgNS, 'rect');
      rect.setAttribute('x', String(x));
      rect.setAttribute('y', String(y));
      rect.setAttribute('width', String(Math.max(0, w)));
      rect.setAttribute('height', String(Math.max(0, h)));
      rect.setAttribute('rx', String(rx));
      rect.setAttribute('fill', fill);
      if (stroke) {
        rect.setAttribute('stroke', stroke);
        rect.setAttribute('stroke-width', '1.5');
      }
      svgEl.appendChild(rect);
    };

    // Draw background highlights FIRST (behind staves and notes)
    for (const layout of measureLayouts) {
      for (const meta of layout.columnMeta) {
        if (meta.stepIndex === null) continue;
        const absX = meta.trebleNote.getAbsoluteX();
        const highlightWidth = 30;
        const rectX = absX - 8;

        hitTargetsRef.current.push({
          stepIndex: meta.stepIndex,
          xStart: rectX - 6,
          xEnd: rectX + highlightWidth + 6,
          yStart: trebleY - 18,
          yEnd: bassY + 106,
        });

        if (meta.stepIndex === currentStepIndex && !isCompleted) {
          insertBgRect(
            rectX,
            trebleY - 14,
            highlightWidth,
            bassY - trebleY + 106,
            wrongFlashMidi !== null ? 'rgba(239, 68, 68, 0.13)' : COLORS.highlightBg,
            wrongFlashMidi !== null ? 'rgba(239, 68, 68, 0.55)' : COLORS.highlightBorder,
            10,
          );
        } else if (meta.stepIndex === currentStepIndex && isCompleted) {
          insertBgRect(
            rectX,
            trebleY - 14,
            highlightWidth,
            bassY - trebleY + 106,
            COLORS.highlightDoneBg,
            undefined,
            10,
          );
        }
      }
    }

    // Draw staves, connectors, measure numbers, voices, beams, and note labels
    measureLayouts.forEach((layout, idx) => {
      layout.trebleStave.setContext(context).draw();
      layout.bassStave.setContext(context).draw();

      if (idx === 0) {
        new StaveConnector(layout.trebleStave, layout.bassStave)
          .setType('brace')
          .setContext(context)
          .draw();
        new StaveConnector(layout.trebleStave, layout.bassStave)
          .setType('singleLeft')
          .setContext(context)
          .draw();
      } else {
        new StaveConnector(layout.trebleStave, layout.bassStave)
          .setType('singleLeft')
          .setContext(context)
          .draw();
      }

      const isLast = currentPage * measuresPerPage + idx === measures.length - 1;
      new StaveConnector(layout.trebleStave, layout.bassStave)
        .setType(isLast ? 'boldDoubleRight' : 'singleRight')
        .setContext(context)
        .draw();

      // Measure number label (in its own clean top row aligned with the barline)
      if (svgEl) {
        const mText = document.createElementNS(svgNS, 'text');
        mText.setAttribute('x', String(layout.x + (idx === 0 ? 4 : 0)));
        mText.setAttribute('y', String(measureNumberY));
        mText.setAttribute('fill', '#64748b');
        mText.setAttribute('stroke', 'none');
        mText.setAttribute('font-size', '11');
        mText.setAttribute('font-weight', '600');
        mText.setAttribute('font-family', "-apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif");
        mText.style.fill = '#64748b';
        mText.style.stroke = 'none';
        mText.textContent = String(layout.measure.number);
        svgEl.appendChild(mText);
      }

      layout.trebleVoice.draw(context, layout.trebleStave);
      layout.bassVoice.draw(context, layout.bassStave);

      layout.trebleBeams.forEach((b) => {
        try {
          b.setContext(context).draw();
        } catch {
          // Ignore individual beam errors
        }
      });
      layout.bassBeams.forEach((b) => {
        try {
          b.setContext(context).draw();
        } catch {
          // Ignore individual beam errors
        }
      });

      // Compute lowest bass stem/beam/head ink in this measure so bass note labels never overlap stems or beams
      let bassLowestY = bassLabelBaseY - 16;
      let trebleHighestY = trebleY - 6;
      for (const meta of layout.columnMeta) {
        if (meta.leftNotes.length > 0) {
          try {
            const box = meta.bassNote.getBoundingBox(true);
            bassLowestY = Math.max(bassLowestY, box.getY() + box.getH());
          } catch {
            // Safe fallback
          }
        }
        if (meta.rightNotes.length > 0) {
          try {
            const box = meta.trebleNote.getBoundingBox(true);
            trebleHighestY = Math.min(trebleHighestY, box.getY());
          } catch {
            // Safe fallback
          }
        }
      }
      const trebleLabelY = Math.min(trebleLabelBaseY, Math.max(hasTopDoubleRow ? 50 : 33, trebleHighestY - 8));
      const trebleFingerY = showNoteNames
        ? Math.max(30, trebleLabelY - 20)
        : Math.min(trebleFingerBaseY + 8, Math.max(30, trebleHighestY - 8));
      const bassNoteRowY = Math.min(
        showFingering ? svgHeight - 28 : svgHeight - 10,
        Math.max(bassLabelBaseY, bassLowestY + 18),
      );
      const bassFingerRowY = showNoteNames
        ? Math.min(svgHeight - 10, bassNoteRowY + 19)
        : Math.min(svgHeight - 10, Math.max(bassLabelBaseY, bassLowestY + 18));

      const labelFont = "-apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif";

      // Helper to render a crisp circular/rounded finger number badge on SVG
      const drawFingerLabel = (x: number, y: number, text: string, color: string, active: boolean) => {
        if (!svgEl) return;
        const width = Math.max(18, text.length * 7.2 + 9);
        const rect = document.createElementNS(svgNS, 'rect');
        rect.setAttribute('x', String(x - width / 2));
        rect.setAttribute('y', String(y - 10.5));
        rect.setAttribute('width', String(width));
        rect.setAttribute('height', '15.5');
        rect.setAttribute('rx', '7.75');
        rect.setAttribute('fill', active ? color : '#eef2f6');
        rect.setAttribute('stroke', active ? color : '#cbd5e1');
        rect.setAttribute('stroke-width', '0.8');
        rect.style.fill = active ? color : '#eef2f6';
        rect.style.stroke = active ? color : '#cbd5e1';
        rect.style.strokeWidth = '0.8px';
        svgEl.appendChild(rect);

        const fTxt = document.createElementNS(svgNS, 'text');
        fTxt.setAttribute('x', String(x));
        fTxt.setAttribute('y', String(y + 1));
        fTxt.setAttribute('text-anchor', 'middle');
        fTxt.setAttribute('font-size', '10.5');
        fTxt.setAttribute('font-weight', '700');
        fTxt.setAttribute('fill', active ? '#ffffff' : color);
        fTxt.setAttribute('stroke', 'none');
        fTxt.setAttribute('font-family', labelFont);
        fTxt.style.fill = active ? '#ffffff' : color;
        fTxt.style.stroke = 'none';
        fTxt.textContent = text;
        svgEl.appendChild(fTxt);
      };

      // Optional Korean solfège note names & finger numbers above treble / below bass
      if ((showNoteNames || showFingering) && svgEl) {
        for (const meta of layout.columnMeta) {
          if (meta.stepIndex === null) continue;
          const isCurrent = meta.stepIndex === currentStepIndex && !isCompleted;
          const isPast = meta.stepIndex < currentStepIndex || isCompleted;
          const x = meta.trebleNote.getAbsoluteX() + 6;

          if (meta.rightNotes.length > 0 && (practiceMode === 'both' || practiceMode === 'right')) {
            if (showNoteNames) {
              const label = meta.rightNotes.map((n) => midiToSolfege(n.midi, useFlats)).join('·');
              const txtColor = isCurrent ? COLORS.rightTarget : isPast ? '#94a3b8' : '#334155';
              const txt = document.createElementNS(svgNS, 'text');
              txt.setAttribute('x', String(x));
              txt.setAttribute('y', String(trebleLabelY));
              txt.setAttribute('text-anchor', 'middle');
              txt.setAttribute('font-size', isCurrent ? '12' : '11');
              txt.setAttribute('font-weight', isCurrent ? '700' : '600');
              txt.setAttribute('fill', txtColor);
              txt.setAttribute('stroke', 'none');
              txt.setAttribute('font-family', labelFont);
              txt.style.fill = txtColor;
              txt.style.stroke = 'none';
              txt.textContent = label.length > 8 ? `${midiToSolfege(meta.rightNotes[meta.rightNotes.length - 1].midi, useFlats)}+` : label;
              svgEl.appendChild(txt);
            }

            if (showFingering) {
              const fingers = [...meta.rightNotes]
                .sort((a, b) => b.midi - a.midi) // Top-to-bottom visually matches high-to-low chord
                .map((n) => n.finger)
                .filter((f): f is NonNullable<typeof f> => f !== undefined);
              if (fingers.length > 0) {
                const fText = fingers.length > 3 ? `${fingers[0]}–${fingers[fingers.length - 1]}` : fingers.join('·');
                const fColor = isPast ? '#94a3b8' : COLORS.rightTarget;
                drawFingerLabel(x, trebleFingerY, fText, fColor, isCurrent);
              }
            }
          }

          if (meta.leftNotes.length > 0 && (practiceMode === 'both' || practiceMode === 'left')) {
            if (showNoteNames) {
              const label = meta.leftNotes.map((n) => midiToSolfege(n.midi, useFlats)).join('·');
              const txtColor = isCurrent ? COLORS.leftTarget : isPast ? '#94a3b8' : '#334155';
              const txt = document.createElementNS(svgNS, 'text');
              txt.setAttribute('x', String(x));
              txt.setAttribute('y', String(bassNoteRowY));
              txt.setAttribute('text-anchor', 'middle');
              txt.setAttribute('font-size', isCurrent ? '12' : '11');
              txt.setAttribute('font-weight', isCurrent ? '700' : '600');
              txt.setAttribute('fill', txtColor);
              txt.setAttribute('stroke', 'none');
              txt.setAttribute('font-family', labelFont);
              txt.style.fill = txtColor;
              txt.style.stroke = 'none';
              txt.textContent = label.length > 8 ? `${midiToSolfege(meta.leftNotes[0].midi, useFlats)}+` : label;
              svgEl.appendChild(txt);
            }

            if (showFingering) {
              const fingers = [...meta.leftNotes]
                .sort((a, b) => a.midi - b.midi) // Low-to-high (5..1)
                .map((n) => n.finger)
                .filter((f): f is NonNullable<typeof f> => f !== undefined);
              if (fingers.length > 0) {
                const fText = fingers.length > 3 ? `${fingers[0]}–${fingers[fingers.length - 1]}` : fingers.join('·');
                const fColor = isPast ? '#94a3b8' : COLORS.leftTarget;
                drawFingerLabel(x, bassFingerRowY, fText, fColor, isCurrent);
              }
            }
          }
        }
      }
    });
  }, [
    visibleMeasures,
    containerWidth,
    currentStepIndex,
    satisfiedMidis,
    wrongFlashMidi,
    practiceMode,
    keySignature,
    timeSignature,
    useFlats,
    showNoteNames,
    showFingering,
    measures.length,
    currentPage,
    measuresPerPage,
    isCompleted,
  ]);

  const handleSvgClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const svg = svgContainerRef.current?.querySelector('svg');
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // Exact hit first, then nearest horizontal target
    const exact = hitTargetsRef.current.find(
      (t) => x >= t.xStart && x <= t.xEnd && y >= t.yStart && y <= t.yEnd,
    );
    if (exact) {
      onSelectStep(exact.stepIndex);
      return;
    }
    let nearest: HitTarget | null = null;
    let bestDist = 42;
    for (const t of hitTargetsRef.current) {
      const center = (t.xStart + t.xEnd) / 2;
      const dist = Math.abs(x - center);
      if (dist < bestDist) {
        bestDist = dist;
        nearest = t;
      }
    }
    if (nearest) {
      onSelectStep(nearest.stepIndex);
    }
  };

  if (measures.length === 0) {
    return (
      <div className="score-empty">
        선택한 트랙 또는 연습 모드에 표시할 음표가 없습니다. 상단의 트랙 설정이나 연습 모드를 확인해 주세요.
      </div>
    );
  }

  return (
    <div ref={wrapperRef} className="score-card">
      <div className="score-card-header">
        <div className="score-legend">
          <span className="legend-item">
            <span className="legend-dot" style={{ background: COLORS.rightTarget }} />
            오른손 (높은음자리표)
          </span>
          <span className="legend-item">
            <span className="legend-dot" style={{ background: COLORS.leftTarget }} />
            왼손 (낮은음자리표)
          </span>
          <span className="legend-item">
            <span className="legend-dot" style={{ background: COLORS.satisfied }} />
            누름 완료
          </span>
          {showFingering && (
            <span className="legend-item legend-finger-note">
              손가락: 1 엄지 · 5 새끼
            </span>
          )}
        </div>

        <div className="score-pagination">
          <span className="score-page-hint">음표를 클릭하면 해당 위치로 이동합니다</span>
          <div className="page-controls">
            <button
              type="button"
              className="icon-btn-sm"
              disabled={currentPage <= 0}
              onClick={() => setManualPage(Math.max(0, currentPage - 1))}
              title="이전 페이지"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="page-label">
              페이지 {currentPage + 1} / {totalPages}
            </span>
            <button
              type="button"
              className="icon-btn-sm"
              disabled={currentPage >= totalPages - 1}
              onClick={() => setManualPage(Math.min(totalPages - 1, currentPage + 1))}
              title="다음 페이지"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      <div
        ref={svgContainerRef}
        className="score-svg-container"
        onClick={handleSvgClick}
        role="region"
        aria-label="피아노 큰보표 악보"
      />
    </div>
  );
}
