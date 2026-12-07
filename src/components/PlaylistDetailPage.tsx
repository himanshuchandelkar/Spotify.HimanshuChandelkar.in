import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  ExternalLink,
  Search,
  Share2,
  X,
} from 'lucide-react';
import { useSite } from '../context/SiteContext';
import { formatTotalDuration, getContrastTextColor, sanitizeExternalUrl } from '../utils/crypto';
import { resolvePlaylistCategory } from '../utils/playlistCategory';
import { findPlaylistBySlug, getPlaylistPath } from '../utils/playlistSlug';
import { IconGlyph } from './IconGlyph';
import { PlaylistMoodRadar } from './PlaylistMoodRadar';
import { ResilientImage } from './ResilientImage';
import { ShowcaseHeader } from './ShowcaseHeader';

interface PlaylistDetailPageProps {
  slug: string;
}

export const PlaylistDetailPage: React.FC<PlaylistDetailPageProps> = ({ slug }) => {
  const { config, navigate, showToast } = useSite();
  const { brand, theme, playlists } = config;

  const [trackSearch, setTrackSearch] = useState('');
  const [hoveredTrackId, setHoveredTrackId] = useState<string | null>(null);
  const [copiedType, setCopiedType] = useState<'page' | 'spotify' | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const accent = theme.accentColor || '#1DB954';
  const accentText = getContrastTextColor(accent);

  const visiblePlaylists = useMemo(
    () => playlists.filter((p) => p.visible),
    [playlists]
  );

  const playlist = useMemo(
    () => findPlaylistBySlug(visiblePlaylists, slug),
    [visiblePlaylists, slug]
  );

  useEffect(() => {
    setTrackSearch('');
    setHoveredTrackId(null);
    setCopiedType(null);
  }, [slug]);

  const filteredTracks = useMemo(() => {
    if (!playlist) return [];
    const q = trackSearch.trim().toLowerCase();
    if (!q) return playlist.tracks;
    return playlist.tracks.filter(
      (t) => t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q)
    );
  }, [playlist, trackSearch]);

  const otherPlaylists = useMemo(() => {
    if (!playlist) return visiblePlaylists.slice(0, 3);
    const others = visiblePlaylists.filter((p) => p.id !== playlist.id);
    return others.slice(0, 3);
  }, [visiblePlaylists, playlist]);

  const copyText = async (value: string, type: 'page' | 'spotify', label: string) => {
    let copiedOk = false;
    try {
      await navigator.clipboard.writeText(value);
      copiedOk = true;
    } catch {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = value;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        copiedOk = document.execCommand('copy');
        document.body.removeChild(textarea);
      } catch {
        copiedOk = false;
      }
    }

    if (!copiedOk) {
      showToast('Unable to copy link in this browser context', 'error');
      return;
    }

    setCopiedType(type);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedType((prev) => (prev === type ? null : prev));
    }, 1800);
    showToast(label);
  };

  if (!playlist) {
    return (
      <div className="min-h-screen bg-[#050505] text-[#F4F4F5] flex flex-col">
        <ShowcaseHeader />
        <main className="flex-1 max-w-[1200px] w-full mx-auto px-5 sm:px-6 lg:px-8 py-16 flex items-center justify-center">
          <div className="max-w-lg w-full rounded-2xl border border-zinc-800 bg-[#111113] p-8 sm:p-10 text-center space-y-5">
            <p className="text-xs font-mono-tabular text-zinc-500">/playlist/{slug}</p>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white text-balance">
              Playlist not found
            </h1>
            <p className="text-sm text-zinc-400 leading-relaxed">
              This playlist link may have been renamed, hidden, or removed from the archive.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigate('/playlist')}
                style={{ backgroundColor: accent, color: accentText }}
                className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[42px] rounded-lg text-sm font-semibold whitespace-nowrap cursor-pointer hover:opacity-95"
              >
                <span>Browse All Playlists</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/')}
                className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[42px] rounded-lg border border-zinc-800 bg-zinc-900/70 hover:bg-zinc-800 text-sm font-medium text-zinc-200 whitespace-nowrap cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back Home</span>
              </button>
            </div>
          </div>
        </main>
        <footer className="border-t border-zinc-800/80 bg-[#050505]">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-zinc-500">
            <p>{brand.footerCopyright}</p>
            <p>{brand.footerSubline}</p>
          </div>
        </footer>
      </div>
    );
  }

  const totalRuntime = formatTotalDuration(playlist.tracks.map((t) => t.duration));
  const hoveredTrack = playlist.tracks.find((t) => t.id === hoveredTrackId) || null;
  const canonicalPagePath = getPlaylistPath(playlist, visiblePlaylists);
  const fullPageUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${canonicalPagePath}` : canonicalPagePath;

  return (
    <div className="min-h-screen bg-[#050505] text-[#F4F4F5] flex flex-col">
      <ShowcaseHeader />

      <main className="flex-1 max-w-[1200px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 lg:py-12 space-y-10 sm:space-y-12">
        {/* Breadcrumb Navigation */}
        <nav aria-label="Breadcrumb" className="flex items-center justify-between gap-3 text-xs text-zinc-400">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 truncate">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigate('/');
              }}
              className="hover:text-white transition-colors shrink-0"
            >
              Home
            </a>
            <span aria-hidden="true">/</span>
            <a
              href="/playlist"
              onClick={(e) => {
                e.preventDefault();
                navigate('/playlist');
              }}
              className="hover:text-white transition-colors shrink-0"
            >
              Playlists
            </a>
            <span aria-hidden="true">/</span>
            <span className="text-zinc-200 truncate">{playlist.title}</span>
          </div>

          <a
            href="/playlist"
            onClick={(e) => {
              e.preventDefault();
              navigate('/playlist');
            }}
            className="inline-flex items-center gap-1.5 text-zinc-400 hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">All Playlists</span>
            <span className="sm:hidden">All</span>
          </a>
        </nav>

        {/* Split-Screen Editorial Playlist Hero */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-5">
            <div className="aspect-square w-full max-w-[300px] sm:max-w-[380px] lg:max-w-none mx-auto lg:mx-0 rounded-2xl overflow-hidden border border-zinc-800/90 bg-[#111113]">
              <ResilientImage
                src={playlist.coverUrl}
                alt={`${playlist.title} cover artwork`}
                fallbackTitle={playlist.title}
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-zinc-800/90 bg-[#0D0D10] p-5 sm:p-8 flex flex-col justify-between gap-6 min-w-0">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                <span className="text-zinc-200 font-medium">{resolvePlaylistCategory(playlist)}</span>
                <span aria-hidden="true">·</span>
                <span>{playlist.mood}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">{playlist.year}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">{playlist.tracks.length} tracks</span>
                {totalRuntime !== '0m' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{totalRuntime}</span>
                  </>
                )}
              </div>

              <h1 className="font-display text-[clamp(2rem,4vw,3.25rem)] font-semibold leading-[1.06] tracking-tight text-white text-balance">
                {playlist.title}
              </h1>

              <p className="text-sm sm:text-base text-zinc-300 leading-relaxed max-w-[62ch]">
                {playlist.description}
              </p>

              {playlist.curatorNote && (
                <div className="pt-4 border-t border-zinc-800/80 space-y-1.5">
                  <p className="text-xs font-medium text-zinc-400">
                    Curator Liner Notes — {brand.curatorName}
                  </p>
                  <p className="text-sm text-zinc-300 font-editorial italic leading-relaxed">
                    “{playlist.curatorNote}”
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <a
                href={sanitizeExternalUrl(playlist.spotifyUrl)}
                target="_blank"
                rel="noopener noreferrer"
                style={{ backgroundColor: accent, color: accentText }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] sm:min-h-[42px] rounded-lg text-sm font-semibold transition-opacity hover:opacity-95 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <IconGlyph name="spotify" className="w-4 h-4 shrink-0" />
                <span>Play on Spotify</span>
              </a>

              <button
                type="button"
                onClick={() =>
                  copyText(fullPageUrl, 'page', `Copied page link for "${playlist.title}"`)
                }
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-3.5 sm:px-4 py-2.5 min-h-[44px] sm:min-h-[42px] rounded-lg border border-zinc-800 bg-zinc-900/70 hover:bg-zinc-800 text-xs sm:text-sm font-medium text-zinc-200 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400"
              >
                {copiedType === 'page' ? (
                  <Check className="w-4 h-4 shrink-0" style={{ color: accent }} />
                ) : (
                  <Share2 className="w-4 h-4 text-zinc-400 shrink-0" />
                )}
                <span>{copiedType === 'page' ? 'Copied' : 'Copy Page Link'}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  copyText(
                    sanitizeExternalUrl(playlist.spotifyUrl),
                    'spotify',
                    `Copied "${playlist.title}" Spotify URL`
                  )
                }
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-3.5 sm:px-4 py-2.5 min-h-[44px] sm:min-h-[42px] rounded-lg border border-zinc-800 bg-zinc-900/70 hover:bg-zinc-800 text-xs sm:text-sm font-medium text-zinc-200 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400"
              >
                {copiedType === 'spotify' ? (
                  <Check className="w-4 h-4 shrink-0" style={{ color: accent }} />
                ) : (
                  <Copy className="w-4 h-4 text-zinc-400 shrink-0" />
                )}
                <span>{copiedType === 'spotify' ? 'Copied' : 'Copy Spotify URL'}</span>
              </button>

              {playlist.customButtons.map((btn) => (
                <a
                  key={btn.id}
                  href={sanitizeExternalUrl(btn.url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-lg border border-zinc-800 hover:border-zinc-700 text-xs sm:text-sm font-medium text-zinc-300 hover:text-white transition-colors whitespace-nowrap shrink-0"
                >
                  <IconGlyph name={btn.icon} className="w-3.5 h-3.5" />
                  <span>{btn.label}</span>
                </a>
              ))}
            </div>
          </div>
        </section>

        {/* Two-Column Tracklist + D3 Mood Radar Workspace */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Full Searchable Tracklist */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <h2 className="font-display text-xl font-semibold text-white">Tracklist</h2>
                <span className="text-xs font-mono-tabular text-zinc-500">
                  {filteredTracks.length} of {playlist.tracks.length} tracks
                </span>
              </div>

              {playlist.tracks.length > 5 && (
                <div className="relative sm:w-64">
                  <Search
                    className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={trackSearch}
                    onChange={(e) => setTrackSearch(e.target.value)}
                    placeholder="Filter tracks or artists..."
                    aria-label="Filter tracks or artists"
                    className="w-full h-10 pl-9 pr-8 rounded-lg border border-zinc-800 bg-[#0D0D10] text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-zinc-500"
                  />
                  {trackSearch && (
                    <button
                      type="button"
                      onClick={() => setTrackSearch('')}
                      aria-label="Clear track filter"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>

            {filteredTracks.length === 0 ? (
              <div className="rounded-xl border border-zinc-800/90 bg-[#111113] p-8 text-center space-y-2">
                <p className="text-sm text-zinc-300">No matching tracks found.</p>
                {trackSearch && (
                  <button
                    type="button"
                    onClick={() => setTrackSearch('')}
                    className="text-xs text-zinc-400 hover:text-white underline underline-offset-4 cursor-pointer"
                  >
                    Clear search
                  </button>
                )}
              </div>
            ) : (
              <ol className="rounded-2xl border border-zinc-800/90 bg-[#0D0D10] divide-y divide-zinc-800/70 overflow-hidden">
                {filteredTracks.map((track) => {
                  const originalIndex = playlist.tracks.findIndex((t) => t.id === track.id);
                  const isHovered = hoveredTrackId === track.id;
                  return (
                    <li
                      key={track.id}
                      onMouseEnter={() => setHoveredTrackId(track.id)}
                      onMouseLeave={() =>
                        setHoveredTrackId((prev) => (prev === track.id ? null : prev))
                      }
                      onClick={() =>
                        setHoveredTrackId((prev) => (prev === track.id ? null : track.id))
                      }
                      onFocus={() => setHoveredTrackId(track.id)}
                      onBlur={() =>
                        setHoveredTrackId((prev) => (prev === track.id ? null : prev))
                      }
                      className={`group flex items-center justify-between gap-2.5 sm:gap-4 px-3.5 sm:px-5 py-3 transition-colors cursor-pointer ${
                        isHovered ? 'bg-zinc-900/75' : 'hover:bg-zinc-900/50'
                      }`}
                    >
                      <div className="flex items-center gap-3 sm:gap-3.5 min-w-0">
                        <span className="w-5 sm:w-6 text-xs font-mono-tabular text-zinc-500 shrink-0">
                          {String(originalIndex + 1).padStart(2, '0')}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-zinc-100 truncate">
                            {track.title}
                          </p>
                          <p className="text-xs text-zinc-400 truncate">{track.artist}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
                        <span className="text-xs font-mono-tabular text-zinc-500">
                          {track.duration}
                        </span>
                        <a
                          href={sanitizeExternalUrl(track.spotifyTrackUrl || playlist.spotifyUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          aria-label={`Open ${track.title} on Spotify`}
                          className="w-9 h-9 rounded-md text-zinc-500 hover:text-white hover:bg-zinc-800 flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>

          {/* Right: Sticky D3 Playlist Mood Radar */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-4">
            <PlaylistMoodRadar
              tracks={playlist.tracks}
              playlistMood={playlist.mood}
              accentColor={accent}
              hoveredTrack={hoveredTrack}
            />
            <p className="text-xs text-zinc-500 leading-relaxed px-1">
              Hover or tap any track in the list to compare its energy, acousticness, and mood
              valence against the playlist average.
            </p>
          </div>
        </section>

        {/* More Playlists Shelf */}
        {otherPlaylists.length > 0 && (
          <section className="pt-8 border-t border-zinc-800/80 space-y-6">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-xl font-semibold text-white">
                More from {brand.curatorName}
              </h2>
              <a
                href="/playlist"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/playlist');
                }}
                style={{ color: accent }}
                className="text-xs sm:text-sm font-semibold hover:underline underline-offset-4 whitespace-nowrap"
              >
                View all playlists
              </a>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {otherPlaylists.map((item) => {
                const path = getPlaylistPath(item, visiblePlaylists);
                return (
                  <a
                    key={item.id}
                    href={path}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(path);
                    }}
                    className="group rounded-2xl border border-zinc-800/90 bg-[#111113] overflow-hidden flex flex-col hover:border-zinc-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-zinc-950">
                      <ResilientImage
                        src={item.coverUrl}
                        alt={`${item.title} cover`}
                        fallbackTitle={item.title}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                      <div className="absolute bottom-3 left-4 right-4 flex items-center gap-2 text-xs text-zinc-300 truncate">
                        <span>{resolvePlaylistCategory(item)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.mood}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular">{item.tracks.length} tracks</span>
                      </div>
                    </div>
                    <div className="p-5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="font-display text-base font-semibold text-white truncate group-hover:underline underline-offset-4">
                          {item.title}
                        </h3>
                        <p className="text-xs text-zinc-400 truncate mt-0.5">{item.description}</p>
                      </div>
                      <ArrowUpRight className="w-4 h-4 text-zinc-500 group-hover:text-white shrink-0 transition-colors" />
                    </div>
                  </a>
                );
              })}
            </div>
          </section>
        )}
      </main>

      <footer className="border-t border-zinc-800/80 bg-[#050505]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-8 pb-[max(1.75rem,env(safe-area-inset-bottom))] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4 text-xs text-zinc-500">
          <p className="break-words">{brand.footerCopyright}</p>
          <p className="break-words">{brand.footerSubline}</p>
        </div>
      </footer>
    </div>
  );
};
