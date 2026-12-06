import { PRESET_ARTWORK } from '../data/defaultSiteConfig';
import { Playlist, Track } from '../types/site';
import { createId, sha256Hex } from './crypto';
import { resolvePlaylistCategory } from './playlistCategory';
import { slugifyPlaylistText } from './playlistSlug';

const PKCE_STORAGE_KEY = 'smd_spotify_pkce_state_v1';
const SPOTIFY_TOKEN_KEY = 'smd_spotify_token_v1';

const MAX_PLAYLIST_PAGES = 10;
const MAX_TRACK_PAGES = 50;

export class SpotifyAuthError extends Error {
  constructor(message = 'Spotify session expired. Please reconnect.') {
    super(message);
    this.name = 'SpotifyAuthError';
  }
}

export interface SpotifyUserProfile {
  id: string;
  display_name: string;
  followersCount: string;
  avatarUrl: string;
  profileUrl: string;
}

export interface SpotifyPlaylistSummary {
  id: string;
  name: string;
  description: string;
  coverUrl: string;
  spotifyUrl: string;
  tracksTotal: number;
  ownerName: string;
  isPublic: boolean;
}

export interface SpotifyFetchedPlaylist {
  summary: SpotifyPlaylistSummary;
  tracks: Track[];
}

export interface SpotifySyncDiff {
  updatedPlaylists: number;
  addedPlaylists: number;
  tracksAdded: number;
  tracksRemoved: number;
  unchangedPlaylists: number;
}

interface StoredPkceState {
  verifier: string;
  state: string;
  clientId: string;
  redirectUri: string;
}

interface StoredToken {
  accessToken: string;
  expiresAt: number;
}

function randomUrlSafeString(length = 64): string {
  const charset = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
  const values = new Uint8Array(length);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(values);
  } else {
    for (let i = 0; i < length; i++) {
      values[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(values)
    .map((v) => charset[v % charset.length])
    .join('');
}

function hexToBase64Url(hex: string): string {
  const bytes: number[] = [];
  for (let i = 0; i < hex.length; i += 2) {
    bytes.push(parseInt(hex.slice(i, i + 2), 16));
  }
  let binary = '';
  for (const b of bytes) {
    binary += String.fromCharCode(b);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function generateCodeChallenge(verifier: string): Promise<string> {
  const digestHex = await sha256Hex(verifier);
  return hexToBase64Url(digestHex);
}

export function getSpotifyRedirectUri(): string {
  if (typeof window === 'undefined') return '/spotify-callback.html';
  return `${window.location.origin}/spotify-callback.html`;
}

export function getSavedSpotifyToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(SPOTIFY_TOKEN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredToken;
    if (!parsed.accessToken || Date.now() >= parsed.expiresAt) {
      window.sessionStorage.removeItem(SPOTIFY_TOKEN_KEY);
      return null;
    }
    return parsed.accessToken;
  } catch {
    return null;
  }
}

export function clearSpotifyToken(): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage.removeItem(SPOTIFY_TOKEN_KEY);
}

export function extractSpotifyPlaylistId(
  input: Pick<Playlist, 'id' | 'spotifyUrl'> | string | null | undefined
): string | null {
  if (!input) return null;

  if (typeof input !== 'string') {
    const fromId = extractSpotifyPlaylistId(input.id);
    if (fromId) return fromId;
    return extractSpotifyPlaylistId(input.spotifyUrl);
  }

  const trimmed = input.trim();
  if (!trimmed) return null;

  // Internal imported ID format: pl_sp_<spotifyPlaylistId>
  const prefixedMatch = trimmed.match(/^pl_sp_([A-Za-z0-9]{10,40})$/);
  if (prefixedMatch) return prefixedMatch[1];

  // Spotify URI format: spotify:playlist:<id>
  const uriMatch = trimmed.match(/spotify:playlist:([A-Za-z0-9]{10,40})/i);
  if (uriMatch) return uriMatch[1];

  // Spotify URL format: https://open.spotify.com/(intl-xx/)?playlist/<id>(?si=...)
  const urlMatch = trimmed.match(/open\.spotify\.com\/(?:intl-[a-z-]+\/)?playlist\/([A-Za-z0-9]{10,40})/i);
  if (urlMatch) return urlMatch[1];

  return null;
}

export function isSpotifyManagedImageUrl(url: string | undefined): boolean {
  const trimmed = (url || '').trim();
  if (!trimmed) return true;
  if (PRESET_ARTWORK.some((preset) => preset.url === trimmed)) return true;
  if (trimmed.startsWith('data:')) return false;

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'i.scdn.co' ||
      host.endsWith('.scdn.co') ||
      host.endsWith('.spotifycdn.com') ||
      host === 'mosaic.scdn.co' ||
      host === 'lineup-images.scdn.co'
    );
  } catch {
    return false;
  }
}

export async function buildSpotifyAuthorizeUrl(clientId: string): Promise<string> {
  const cleanClientId = clientId.trim();
  const verifier = randomUrlSafeString(64);
  const state = randomUrlSafeString(24);
  const challenge = await generateCodeChallenge(verifier);
  const redirectUri = getSpotifyRedirectUri();

  const pkcePayload: StoredPkceState = {
    verifier,
    state,
    clientId: cleanClientId,
    redirectUri,
  };
  window.localStorage.setItem(PKCE_STORAGE_KEY, JSON.stringify(pkcePayload));

  const params = new URLSearchParams({
    client_id: cleanClientId,
    response_type: 'code',
    redirect_uri: redirectUri,
    code_challenge_method: 'S256',
    code_challenge: challenge,
    state,
    scope: 'playlist-read-private playlist-read-collaborative user-read-private',
  });

  return `https://accounts.spotify.com/authorize?${params.toString()}`;
}

export async function exchangeSpotifyPkceCode(
  code: string,
  returnedState: string | null
): Promise<string> {
  const raw = window.localStorage.getItem(PKCE_STORAGE_KEY);
  if (!raw) {
    throw new Error('Missing PKCE session state. Please try connecting again.');
  }
  const stored = JSON.parse(raw) as StoredPkceState;
  window.localStorage.removeItem(PKCE_STORAGE_KEY);

  if (!returnedState || returnedState !== stored.state) {
    throw new Error('OAuth state mismatch. Please try connecting again.');
  }

  const response = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      client_id: stored.clientId,
      grant_type: 'authorization_code',
      code,
      redirect_uri: stored.redirectUri,
      code_verifier: stored.verifier,
    }),
  });

  const data = await response.json();
  if (!response.ok || !data.access_token) {
    throw new Error(
      data.error_description || data.error || 'Spotify token exchange failed.'
    );
  }

  const expiresInMs = (Number(data.expires_in) || 3600) * 1000 - 30_000;
  const tokenRecord: StoredToken = {
    accessToken: data.access_token,
    expiresAt: Date.now() + expiresInMs,
  };
  window.sessionStorage.setItem(SPOTIFY_TOKEN_KEY, JSON.stringify(tokenRecord));
  return data.access_token as string;
}

function cleanSpotifyDescription(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw
    .replace(/<[^>]*>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}

function formatDurationMs(ms: number | undefined): string {
  if (!ms || Number.isNaN(ms) || ms <= 0) return '3:30';
  const totalSeconds = Math.floor(ms / 1000);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function parsePlaylistSummary(pl: Record<string, unknown>): SpotifyPlaylistSummary {
  const images = Array.isArray(pl.images) ? (pl.images as { url?: string }[]) : [];
  const tracksObj = (pl.tracks || pl.items) as { total?: number } | undefined;
  const extUrls = pl.external_urls as { spotify?: string } | undefined;
  const owner = pl.owner as { display_name?: string; id?: string } | undefined;

  return {
    id: String(pl.id),
    name: String(pl.name || 'Untitled Playlist'),
    description: cleanSpotifyDescription(pl.description as string | undefined),
    coverUrl: images[0]?.url || PRESET_ARTWORK[0].url,
    spotifyUrl: extUrls?.spotify || `https://open.spotify.com/playlist/${pl.id}`,
    tracksTotal: typeof tracksObj?.total === 'number' ? tracksObj.total : 0,
    ownerName: owner?.display_name || owner?.id || 'Spotify',
    isPublic: pl.public !== false,
  };
}

function parseTrackRows(
  rows: Record<string, unknown>[],
  fallbackPlaylistUrl: string
): Track[] {
  const parsed: Track[] = [];
  for (const row of rows) {
    const media = (row.track || row.item) as Record<string, unknown> | null | undefined;
    if (!media || !media.name) continue;
    const artists = Array.isArray(media.artists)
      ? (media.artists as { name?: string }[])
          .map((a) => a.name)
          .filter(Boolean)
          .join(', ')
      : '';
    const ext = media.external_urls as { spotify?: string } | undefined;
    parsed.push({
      id: createId('tr'),
      title: String(media.name),
      artist: artists || 'Unknown Artist',
      duration: formatDurationMs(media.duration_ms as number | undefined),
      spotifyTrackUrl: ext?.spotify || fallbackPlaylistUrl,
    });
  }
  return parsed;
}

async function fetchSpotifyJson(
  accessToken: string,
  url: string,
  errorFallback: string
): Promise<Record<string, unknown>> {
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (res.status === 401) {
    clearSpotifyToken();
    throw new SpotifyAuthError('Spotify session expired. Please reconnect to continue.');
  }
  if (!res.ok) {
    throw new Error(errorFallback);
  }
  return (await res.json()) as Record<string, unknown>;
}

export async function fetchSpotifyProfile(accessToken: string): Promise<SpotifyUserProfile> {
  const data = await fetchSpotifyJson(
    accessToken,
    'https://api.spotify.com/v1/me',
    'Could not load Spotify profile. Please reconnect.'
  );
  const followers = (data.followers as { total?: number } | undefined)?.total;
  const images = Array.isArray(data.images) ? (data.images as { url?: string }[]) : [];
  const extUrls = data.external_urls as { spotify?: string } | undefined;

  return {
    id: String(data.id || 'spotify-user'),
    display_name: String(data.display_name || data.id || 'Spotify Curator'),
    followersCount: typeof followers === 'number' ? followers.toLocaleString() : '0',
    avatarUrl: images[0]?.url || '',
    profileUrl: extUrls?.spotify || 'https://open.spotify.com/',
  };
}

export async function fetchSpotifyPlaylists(
  accessToken: string
): Promise<SpotifyPlaylistSummary[]> {
  const all: SpotifyPlaylistSummary[] = [];
  const seen = new Set<string>();
  let nextUrl: string | null = 'https://api.spotify.com/v1/me/playlists?limit=50';
  let pageCount = 0;

  while (nextUrl && pageCount < MAX_PLAYLIST_PAGES) {
    const data = await fetchSpotifyJson(
      accessToken,
      nextUrl,
      'Could not fetch playlists from Spotify.'
    );
    const items = Array.isArray(data.items) ? (data.items as Record<string, unknown>[]) : [];

    for (const pl of items) {
      if (!pl || !pl.id || !pl.name) continue;
      const id = String(pl.id);
      if (seen.has(id)) continue;
      seen.add(id);
      all.push(parsePlaylistSummary(pl));
    }

    nextUrl = typeof data.next === 'string' && data.next.startsWith('https://api.spotify.com/')
      ? data.next
      : null;
    pageCount += 1;
  }

  return all;
}

export async function fetchSpotifyPlaylistTracks(
  accessToken: string,
  playlistId: string,
  fallbackPlaylistUrl: string
): Promise<Track[]> {
  const initialEndpoints = [
    `https://api.spotify.com/v1/playlists/${encodeURIComponent(playlistId)}/items?limit=100`,
    `https://api.spotify.com/v1/playlists/${encodeURIComponent(playlistId)}/tracks?limit=100`,
  ];

  let firstPayload: Record<string, unknown> | null = null;
  for (const url of initialEndpoints) {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (res.status === 401) {
      clearSpotifyToken();
      throw new SpotifyAuthError('Spotify session expired. Please reconnect to continue.');
    }
    if (res.ok) {
      firstPayload = (await res.json()) as Record<string, unknown>;
      break;
    }
  }

  if (!firstPayload || !Array.isArray(firstPayload.items)) {
    return [];
  }

  const tracks: Track[] = parseTrackRows(
    firstPayload.items as Record<string, unknown>[],
    fallbackPlaylistUrl
  );

  let nextUrl =
    typeof firstPayload.next === 'string' &&
    firstPayload.next.startsWith('https://api.spotify.com/')
      ? firstPayload.next
      : null;
  let pageCount = 1;

  while (nextUrl && pageCount < MAX_TRACK_PAGES) {
    const payload = await fetchSpotifyJson(
      accessToken,
      nextUrl,
      'Could not load remaining playlist tracks from Spotify.'
    );
    if (Array.isArray(payload.items)) {
      tracks.push(
        ...parseTrackRows(payload.items as Record<string, unknown>[], fallbackPlaylistUrl)
      );
    }
    nextUrl =
      typeof payload.next === 'string' && payload.next.startsWith('https://api.spotify.com/')
        ? payload.next
        : null;
    pageCount += 1;
  }

  return tracks;
}

export async function fetchSpotifyPlaylistById(
  accessToken: string,
  playlistId: string
): Promise<SpotifyFetchedPlaylist> {
  const fields = encodeURIComponent(
    'id,name,description,images,external_urls,owner(display_name,id),public,tracks(total)'
  );
  const data = await fetchSpotifyJson(
    accessToken,
    `https://api.spotify.com/v1/playlists/${encodeURIComponent(playlistId)}?fields=${fields}`,
    'Could not refresh playlist details from Spotify.'
  );
  const summary = parsePlaylistSummary(data);
  const tracks = await fetchSpotifyPlaylistTracks(accessToken, summary.id, summary.spotifyUrl);
  return { summary, tracks };
}

export function mapSpotifySummaryToPlaylist(
  summary: SpotifyPlaylistSummary,
  tracks: Track[],
  moodLabel = 'Spotify Import'
): Playlist {
  return {
    id: `pl_sp_${summary.id}`,
    title: summary.name,
    slug: slugifyPlaylistText(summary.name),
    category: resolvePlaylistCategory({ title: summary.name, mood: moodLabel }),
    mood: moodLabel,
    year: String(new Date().getFullYear()),
    description:
      summary.description ||
      `Imported from ${summary.ownerName}'s Spotify library (${tracks.length} tracks).`,
    curatorNote: `Synced directly from Spotify (${summary.isPublic ? 'Public' : 'Private'} playlist).`,
    coverUrl: summary.coverUrl,
    spotifyUrl: summary.spotifyUrl,
    featured: false,
    visible: true,
    customButtons: [],
    tracks,
  };
}

function getTrackMatchKey(track: Pick<Track, 'title' | 'artist' | 'spotifyTrackUrl'>): string {
  const trackUrl = (track.spotifyTrackUrl || '').trim();
  const trackIdMatch = trackUrl.match(/open\.spotify\.com\/track\/([A-Za-z0-9]+)/i);
  if (trackIdMatch) {
    return `sp:${trackIdMatch[1]}`;
  }
  return `meta:${track.title.trim().toLowerCase()}|${track.artist.trim().toLowerCase()}`;
}

function mergeTrackListsPreservingIds(
  existingTracks: Track[],
  incomingTracks: Track[]
): { tracks: Track[]; added: number; removed: number; changed: boolean } {
  const existingBuckets = new Map<string, Track[]>();
  for (const track of existingTracks) {
    const key = getTrackMatchKey(track);
    const list = existingBuckets.get(key) || [];
    list.push(track);
    existingBuckets.set(key, list);
  }

  let matchedCount = 0;
  const mergedTracks: Track[] = incomingTracks.map((incoming) => {
    const key = getTrackMatchKey(incoming);
    const bucket = existingBuckets.get(key);
    const reused = bucket && bucket.length > 0 ? bucket.shift() : undefined;

    if (reused) {
      matchedCount += 1;
      return {
        ...incoming,
        id: reused.id,
        audioFeatures: reused.audioFeatures,
      };
    }
    return incoming;
  });

  const added = Math.max(0, incomingTracks.length - matchedCount);
  const removed = Math.max(0, existingTracks.length - matchedCount);

  const sameOrderAndDetails =
    existingTracks.length === mergedTracks.length &&
    existingTracks.every((prev, idx) => {
      const next = mergedTracks[idx];
      return (
        prev.title === next.title &&
        prev.artist === next.artist &&
        prev.duration === next.duration &&
        prev.spotifyTrackUrl === next.spotifyTrackUrl
      );
    });

  return {
    tracks: mergedTracks,
    added,
    removed,
    changed: !sameOrderAndDetails,
  };
}

export function mergeSingleSpotifyPlaylist(
  existing: Playlist,
  fetched: SpotifyFetchedPlaylist
): { playlist: Playlist; added: number; removed: number; changed: boolean } {
  const { summary, tracks: incomingTracks } = fetched;
  const trackMerge = mergeTrackListsPreservingIds(existing.tracks, incomingTracks);

  const nextTitle = summary.name.trim() || existing.title;
  const nextDescription = summary.description.trim()
    ? summary.description.trim()
    : existing.description;
  const nextCoverUrl =
    summary.coverUrl && isSpotifyManagedImageUrl(existing.coverUrl)
      ? summary.coverUrl
      : existing.coverUrl;
  const nextSpotifyUrl = summary.spotifyUrl || existing.spotifyUrl;

  const metadataChanged =
    nextTitle !== existing.title ||
    nextDescription !== existing.description ||
    nextCoverUrl !== existing.coverUrl ||
    nextSpotifyUrl !== existing.spotifyUrl;

  const mergedPlaylist: Playlist = {
    ...existing,
    // Preserve all curated website settings intact:
    id: existing.id,
    slug: existing.slug,
    category: existing.category,
    mood: existing.mood,
    year: existing.year,
    curatorNote: existing.curatorNote,
    featured: existing.featured,
    visible: existing.visible,
    customButtons: existing.customButtons,
    // Apply only fresh Spotify updates:
    title: nextTitle,
    description: nextDescription,
    coverUrl: nextCoverUrl,
    spotifyUrl: nextSpotifyUrl,
    tracks: trackMerge.tracks,
  };

  return {
    playlist: mergedPlaylist,
    added: trackMerge.added,
    removed: trackMerge.removed,
    changed: metadataChanged || trackMerge.changed,
  };
}

export function mergeSpotifyPlaylistsIntoExisting(
  existingPlaylists: Playlist[],
  fetchedPlaylists: SpotifyFetchedPlaylist[],
  defaultMoodForNew = 'Curated'
): {
  playlists: Playlist[];
  diff: SpotifySyncDiff;
  firstTouchedId: string | null;
} {
  const nextPlaylists = [...existingPlaylists];
  const indexBySpotifyId = new Map<string, number>();

  existingPlaylists.forEach((pl, idx) => {
    const spId = extractSpotifyPlaylistId(pl);
    if (spId && !indexBySpotifyId.has(spId)) {
      indexBySpotifyId.set(spId, idx);
    }
  });

  const diff: SpotifySyncDiff = {
    updatedPlaylists: 0,
    addedPlaylists: 0,
    tracksAdded: 0,
    tracksRemoved: 0,
    unchangedPlaylists: 0,
  };
  let firstTouchedId: string | null = null;

  for (const fetched of fetchedPlaylists) {
    const spId = fetched.summary.id;
    const existingIndex = indexBySpotifyId.get(spId);

    if (existingIndex !== undefined) {
      const current = nextPlaylists[existingIndex];
      const merged = mergeSingleSpotifyPlaylist(current, fetched);
      nextPlaylists[existingIndex] = merged.playlist;

      if (!firstTouchedId) firstTouchedId = merged.playlist.id;
      diff.tracksAdded += merged.added;
      diff.tracksRemoved += merged.removed;
      if (merged.changed) {
        diff.updatedPlaylists += 1;
      } else {
        diff.unchangedPlaylists += 1;
      }
    } else {
      const created = mapSpotifySummaryToPlaylist(
        fetched.summary,
        fetched.tracks,
        defaultMoodForNew
      );
      nextPlaylists.push(created);
      indexBySpotifyId.set(spId, nextPlaylists.length - 1);
      if (!firstTouchedId) firstTouchedId = created.id;
      diff.addedPlaylists += 1;
      diff.tracksAdded += created.tracks.length;
    }
  }

  return {
    playlists: nextPlaylists,
    diff,
    firstTouchedId,
  };
}

export function formatSpotifySyncSummary(
  diff: SpotifySyncDiff,
  singlePlaylistTitle?: string
): string {
  const trackParts: string[] = [];
  if (diff.tracksAdded > 0) {
    trackParts.push(`+${diff.tracksAdded} added`);
  }
  if (diff.tracksRemoved > 0) {
    trackParts.push(`-${diff.tracksRemoved} removed`);
  }
  const trackSuffix = trackParts.length > 0 ? ` · ${trackParts.join(', ')}` : '';

  if (singlePlaylistTitle) {
    if (diff.updatedPlaylists === 0 && trackParts.length === 0) {
      return `${singlePlaylistTitle} is already up to date (tags & settings kept)`;
    }
    return `Synced ${singlePlaylistTitle}${trackSuffix} — tags & settings kept`;
  }

  const syncedTotal = diff.updatedPlaylists + diff.unchangedPlaylists;

  if (diff.addedPlaylists > 0 && syncedTotal > 0) {
    return `Imported ${diff.addedPlaylists} new & synced ${syncedTotal} existing${trackSuffix} — settings kept`;
  }
  if (diff.addedPlaylists > 0) {
    return `Imported ${diff.addedPlaylists} new playlist${diff.addedPlaylists === 1 ? '' : 's'}${trackSuffix}`;
  }
  if (diff.updatedPlaylists === 0 && trackParts.length === 0) {
    return `All ${syncedTotal} Spotify playlist${syncedTotal === 1 ? '' : 's'} already up to date`;
  }
  return `Synced ${syncedTotal} playlist${syncedTotal === 1 ? '' : 's'}${trackSuffix} — tags & settings kept`;
}
