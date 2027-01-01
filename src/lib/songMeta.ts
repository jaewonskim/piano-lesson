import type { ParsedMidiSong } from '../types/music';

export type SongDifficulty = '입문' | '초급' | '중급' | '고급';

export function parseSongDisplayMeta(song: ParsedMidiSong): {
  difficulty: SongDifficulty | null;
  cleanTitle: string;
} {
  const titleMatch = song.title.match(/^\[(입문|초급|중급|고급)\]\s*(.+)$/);
  if (titleMatch) {
    return {
      difficulty: titleMatch[1] as SongDifficulty,
      cleanTitle: titleMatch[2],
    };
  }
  const sub = song.subtitle ?? '';
  if (sub.startsWith('입문')) return { difficulty: '입문', cleanTitle: song.title };
  if (sub.startsWith('초급') || sub.startsWith('초중급')) {
    return { difficulty: '초급', cleanTitle: song.title };
  }
  if (sub.startsWith('중급')) return { difficulty: '중급', cleanTitle: song.title };
  if (sub.startsWith('고급')) return { difficulty: '고급', cleanTitle: song.title };
  return { difficulty: null, cleanTitle: song.title };
}

export function difficultyClassName(diff: SongDifficulty | null): string {
  switch (diff) {
    case '입문':
      return 'diff-beginner';
    case '초급':
      return 'diff-easy';
    case '중급':
      return 'diff-medium';
    case '고급':
      return 'diff-hard';
    default:
      return 'diff-custom';
  }
}
