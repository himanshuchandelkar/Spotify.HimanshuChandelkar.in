import { Playlist } from '../types/site';

export const DEFAULT_PLAYLIST_CATEGORIES = ['Mood', 'Genre', 'Activities'] as const;

export function resolvePlaylistCategory(
  playlist: Pick<Playlist, 'category' | 'mood' | 'title'>
): string {
  const explicit = playlist.category?.trim();
  if (explicit) return explicit;

  const haystack = `${playlist.mood || ''} ${playlist.title || ''}`.toLowerCase();

  if (
    /\b(acoustic|indie|jazz|soul|synth|electronic|techno|ambient|folk|pop|rock|hip[\s-]?hop|rap|lofi|lo-fi|classical|blues|house)\b/.test(
      haystack
    )
  ) {
    return 'Genre';
  }

  if (
    /\b(focus|study|work|workout|gym|run|drive|driving|commute|sleep|party|coding|reading|morning|routine|favorite'?s?)\b/.test(
      haystack
    )
  ) {
    return 'Activities';
  }

  return 'Mood';
}
