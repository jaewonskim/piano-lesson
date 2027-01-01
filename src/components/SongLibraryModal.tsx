import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Clock, FileMusic, Loader2, Music2, Search, Upload, X } from 'lucide-react';
import { formatDurationTime } from '../lib/noteUtils';
import {
  difficultyClassName,
  parseSongDisplayMeta,
  type SongDifficulty,
} from '../lib/songMeta';

export interface SongLibraryItem {
  id: string;
  title: string;
  subtitle?: string;
  source: 'sample' | 'upload';
  bpm: number;
  noteCount: number;
  trackCount: number;
  duration: number;
}

export interface SongGroupBucket {
  label: string;
  songs: SongLibraryItem[];
}

interface SongLibraryModalProps {
  groups: SongGroupBucket[];
  activeSongId: string;
  loadingSongId: string | null;
  onSelectSongId: (songId: string) => void;
  onOpenUpload: () => void;
  onClose: () => void;
}

const DIFFICULTY_FILTERS: readonly ('전체' | SongDifficulty)[] = [
  '전체',
  '입문',
  '초급',
  '중급',
  '고급',
];

export function SongLibraryModal({
  groups,
  activeSongId,
  loadingSongId,
  onSelectSongId,
  onOpenUpload,
  onClose,
}: SongLibraryModalProps) {
  const [selectedGroup, setSelectedGroup] = useState<string>('전체');
  const [selectedDifficulty, setSelectedDifficulty] = useState<'전체' | SongDifficulty>('전체');
  const [query, setQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const totalCount = useMemo(
    () => groups.reduce((sum, g) => sum + g.songs.length, 0),
    [groups],
  );

  const normalizedQuery = query.trim().toLowerCase();

  const filteredGroups = useMemo(() => {
    return groups
      .filter((g) => selectedGroup === '전체' || g.label === selectedGroup)
      .map((g) => {
        const songs = g.songs.filter((song) => {
          const { difficulty, cleanTitle } = parseSongDisplayMeta(song);
          if (selectedDifficulty !== '전체' && difficulty !== selectedDifficulty) {
            return false;
          }
          if (normalizedQuery) {
            const haystack = `${song.title} ${cleanTitle} ${song.subtitle ?? ''} ${g.label}`.toLowerCase();
            if (!haystack.includes(normalizedQuery)) return false;
          }
          return true;
        });
        return { label: g.label, songs };
      })
      .filter((g) => g.songs.length > 0);
  }, [groups, selectedGroup, selectedDifficulty, normalizedQuery]);

  const visibleCount = useMemo(
    () => filteredGroups.reduce((sum, g) => sum + g.songs.length, 0),
    [filteredGroups],
  );

  const hasFilters =
    selectedGroup !== '전체' || selectedDifficulty !== '전체' || normalizedQuery.length > 0;

  return (
    <div
      className="modal-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="연습 곡 선택"
    >
      <div
        className="modal-card modal-card-library"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="modal-title-group">
            <div className="modal-icon-box">
              <FileMusic size={18} />
            </div>
            <div>
              <h2>연습 곡 라이브러리</h2>
              <p>
                총 {totalCount}곡 · 그룹·난이도별 필터 또는 검색으로 한눈에 골라 연습하세요
              </p>
            </div>
          </div>

          <div className="library-header-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                onClose();
                onOpenUpload();
              }}
            >
              <Upload size={14} />
              내 MIDI 열기
            </button>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="닫기">
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="library-toolbar">
          <div className="library-group-tabs" role="tablist" aria-label="곡 그룹">
            <button
              type="button"
              role="tab"
              aria-selected={selectedGroup === '전체'}
              className={`library-tab ${selectedGroup === '전체' ? 'active' : ''}`}
              onClick={() => setSelectedGroup('전체')}
            >
              전체 <span className="tab-count">{totalCount}</span>
            </button>
            {groups.map((g) => (
              <button
                key={g.label}
                type="button"
                role="tab"
                aria-selected={selectedGroup === g.label}
                className={`library-tab ${selectedGroup === g.label ? 'active' : ''}`}
                onClick={() => setSelectedGroup(g.label)}
              >
                {g.label} <span className="tab-count">{g.songs.length}</span>
              </button>
            ))}
          </div>

          <div className="library-subbar">
            <div className="library-diff-pills" role="group" aria-label="난이도 필터">
              {DIFFICULTY_FILTERS.map((diff) => (
                <button
                  key={diff}
                  type="button"
                  className={`diff-filter-btn ${
                    diff !== '전체' ? difficultyClassName(diff) : ''
                  } ${selectedDifficulty === diff ? 'active' : ''}`}
                  onClick={() => setSelectedDifficulty(diff)}
                >
                  {diff === '전체' ? '전체 난이도' : diff}
                </button>
              ))}
            </div>

            <div className="library-search">
              <Search size={14} className="library-search-icon" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="곡명 검색 (예: 마리오, 젤다, Summer)"
                aria-label="곡명 검색"
              />
              {query && (
                <button
                  type="button"
                  className="library-search-clear"
                  onClick={() => {
                    setQuery('');
                    searchInputRef.current?.focus();
                  }}
                  aria-label="검색어 지우기"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Song Card Grid */}
        <div className="modal-body library-body">
          {filteredGroups.length === 0 ? (
            <div className="library-empty">
              <Music2 size={28} color="#94a3b8" />
              <p>조건에 맞는 곡이 없습니다.</p>
              {hasFilters && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setSelectedGroup('전체');
                    setSelectedDifficulty('전체');
                    setQuery('');
                  }}
                >
                  필터 초기화
                </button>
              )}
            </div>
          ) : (
            filteredGroups.map((group) => (
              <section key={group.label} className="library-section">
                <div className="library-section-head">
                  <h3>{group.label}</h3>
                  <span>{group.songs.length}곡</span>
                </div>

                <div className="library-grid">
                  {group.songs.map((song) => {
                    const isActive = song.id === activeSongId;
                    const isLoading = song.id === loadingSongId;
                    const { difficulty, cleanTitle } = parseSongDisplayMeta(song);

                    return (
                      <button
                        key={song.id}
                        type="button"
                        className={`song-card ${isActive ? 'is-active' : ''}`}
                        disabled={isLoading}
                        onClick={() => onSelectSongId(song.id)}
                      >
                        <div className="song-card-top">
                          <span
                            className={`diff-badge ${
                              song.source === 'upload'
                                ? 'diff-custom'
                                : difficultyClassName(difficulty)
                            }`}
                          >
                            {song.source === 'upload' ? '업로드' : difficulty ?? '기본'}
                          </span>
                          {isLoading ? (
                            <span className="song-card-active-tag">
                              <Loader2 size={12} className="spin" />
                              불러오는 중...
                            </span>
                          ) : (
                            isActive && (
                              <span className="song-card-active-tag">
                                <Check size={12} />
                                연습 중
                              </span>
                            )
                          )}
                        </div>

                        <div className="song-card-title">{cleanTitle}</div>

                        {song.subtitle && (
                          <div className="song-card-sub">{song.subtitle}</div>
                        )}

                        <div className="song-card-meta">
                          <span>♩ {Math.round(song.bpm)}</span>
                          <span>·</span>
                          <span>{song.noteCount.toLocaleString()}음</span>
                          <span>·</span>
                          <span>{song.trackCount}트랙</span>
                          <span>·</span>
                          <span className="song-card-dur">
                            <Clock size={11} />
                            {formatDurationTime(song.duration)}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))
          )}
        </div>

        <div className="modal-footer library-footer">
          <span className="library-footer-info">
            {hasFilters ? `필터 결과 ${visibleCount} / ${totalCount}곡` : `전체 ${totalCount}곡`}
          </span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
            닫기 (ESC)
          </button>
        </div>
      </div>
    </div>
  );
}
