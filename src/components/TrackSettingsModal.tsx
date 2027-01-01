import { Layers, RotateCcw, X } from 'lucide-react';
import type { ParsedMidiSong, TrackRole } from '../types/music';
import { midiToNoteName } from '../lib/noteUtils';

interface TrackSettingsModalProps {
  song: ParsedMidiSong;
  trackRoles: Record<number, TrackRole>;
  onChangeRole: (trackIndex: number, role: TrackRole) => void;
  onResetRoles: () => void;
  onClose: () => void;
}

const ROLE_OPTIONS: { value: TrackRole; label: string }[] = [
  { value: 'auto', label: '자동 (C4)' },
  { value: 'right', label: '오른손' },
  { value: 'left', label: '왼손' },
  { value: 'exclude', label: '제외' },
];

export function TrackSettingsModal({
  song,
  trackRoles,
  onChangeRole,
  onResetRoles,
  onClose,
}: TrackSettingsModalProps) {
  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="트랙별 손 배정 설정">
      <div className="modal-card modal-card-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-group">
            <div className="modal-icon-box">
              <Layers size={18} />
            </div>
            <div>
              <h2>트랙 설정 · 손 배정</h2>
              <p>MIDI 파일에 포함된 트랙을 오른손 / 왼손 / 제외로 지정할 수 있습니다</p>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="닫기">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="track-list">
            {song.tracks.map((track) => {
              const role = trackRoles[track.index] ?? 'auto';
              return (
                <div key={track.index} className={`track-row ${role === 'exclude' ? 'is-excluded' : ''}`}>
                  <div className="track-info">
                    <div className="track-name-line">
                      <strong>{track.name}</strong>
                      {track.isPercussion && <span className="track-chip">드럼</span>}
                    </div>
                    <span className="track-meta">
                      {track.instrumentName} · 음표 {track.noteCount}개 · 음역 {midiToNoteName(track.minMidi, song.useFlats)}–{midiToNoteName(track.maxMidi, song.useFlats)}
                    </span>
                  </div>

                  <div className="segmented-control" role="group" aria-label={`${track.name} 역할`}>
                    {ROLE_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        className={`seg-btn ${role === opt.value ? `active role-${opt.value}` : ''}`}
                        onClick={() => onChangeRole(track.index, opt.value)}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
          <p className="track-tip">
            팁: 피아노 1트랙짜리 MIDI 파일은 <strong>자동 (C4)</strong>으로 두면 가온도(C4) 이상은 오른손(높은음자리표), 미만은 왼손(낮은음자리표)으로 자동 분리됩니다.
          </p>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-ghost" onClick={onResetRoles}>
            <RotateCcw size={15} />
            기본값 복원
          </button>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            적용 완료
          </button>
        </div>
      </div>
    </div>
  );
}
