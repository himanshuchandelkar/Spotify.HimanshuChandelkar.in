import { Playlist } from '../types/site';

type SlugCandidate = Pick<Playlist, 'id' | 'title' | 'slug'>;

export function slugifyPlaylistText(input: string): string {
  const normalized = (input || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');

  return normalized;
}

export function buildPlaylistSlugMap(playlists: SlugCandidate[]): Map<string, string> {
  const used = new Map<string, number>();
  const map = new Map<string, string>();

  for (const pl of playlists) {
    const rawBase = slugifyPlaylistText(pl.slug?.trim() || pl.title) || slugifyPlaylistText(pl.id) || 'playlist';
    const count = used.get(rawBase) || 0;
    const uniqueSlug = count === 0 ? rawBase : `${rawBase}-${count + 1}`;
    used.set(rawBase, count + 1);
    map.set(pl.id, uniqueSlug);
  }

  return map;
}

export function getPlaylistSlug(playlist: SlugCandidate, allPlaylists?: SlugCandidate[]): string {
  if (allPlaylists && allPlaylists.length > 0) {
    const slugMap = buildPlaylistSlugMap(allPlaylists);
    const resolved = slugMap.get(playlist.id);
    if (resolved) return resolved;
  }
  return slugifyPlaylistText(playlist.slug?.trim() || playlist.title) || slugifyPlaylistText(playlist.id) || 'playlist';
}

export function getPlaylistPath(playlist: SlugCandidate, allPlaylists?: SlugCandidate[]): string {
  return `/playlist/${getPlaylistSlug(playlist, allPlaylists)}`;
}

export function findPlaylistBySlug(playlists: Playlist[], rawSlug: string): Playlist | null {
  const decoded = decodeURIComponent(rawSlug || '').trim();
  if (!decoded) return null;

  const target = decoded.toLowerCase();
  const slugMap = buildPlaylistSlugMap(playlists);

  for (const pl of playlists) {
    const resolved = slugMap.get(pl.id);
    if (resolved && resolved.toLowerCase() === target) {
      return pl;
    }
  }

  // Fallback match by exact ID or normalized slug
  const normalizedTarget = slugifyPlaylistText(decoded);
  return (
    playlists.find(
      (pl) =>
        pl.id.toLowerCase() === target ||
        (normalizedTarget && slugifyPlaylistText(pl.slug || pl.title) === normalizedTarget)
    ) || null
  );
}
