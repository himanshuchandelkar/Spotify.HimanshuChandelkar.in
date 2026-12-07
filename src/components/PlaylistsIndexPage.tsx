import React, { useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Check, Copy, ListMusic, Search, X } from 'lucide-react';
import { useSite } from '../context/SiteContext';
import { Playlist } from '../types/site';
import { formatTotalDuration, getContrastTextColor, sanitizeExternalUrl } from '../utils/crypto';
import { DEFAULT_PLAYLIST_CATEGORIES, resolvePlaylistCategory } from '../utils/playlistCategory';
import { getPlaylistPath } from '../utils/playlistSlug';
import { IconGlyph } from './IconGlyph';
import { ResilientImage } from './ResilientImage';
import { ShowcaseHeader } from './ShowcaseHeader';

export const PlaylistsIndexPage: React.FC = () => {
  const { config, navigate, showToast } = useSite();
  const { brand, theme, playlists } = config;

  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedMood, setSelectedMood] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const accent = theme.accentColor || '#1DB954';
  const accentText = getContrastTextColor(accent);

  const visiblePlaylists = useMemo(
    () => playlists.filter((p) => p.visible),
    [playlists]
  );

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const cat of DEFAULT_PLAYLIST_CATEGORIES) {
      counts.set(cat, 0);
    }
    for (const pl of visiblePlaylists) {
      const resolved = resolvePlaylistCategory(pl);
      counts.set(resolved, (counts.get(resolved) || 0) + 1);
    }
    const items = Array.from(counts.entries())
      .filter(
        ([name, count]) =>
          count > 0 || (DEFAULT_PLAYLIST_CATEGORIES as readonly string[]).includes(name)
      )
      .map(([name, count]) => ({ name, count }));

    return [{ name: 'All', count: visiblePlaylists.length }, ...items];
  }, [visiblePlaylists]);

  const categoryScopedPlaylists = useMemo(() => {
    if (selectedCategory === 'All') return visiblePlaylists;
    return visiblePlaylists.filter(
      (p) => resolvePlaylistCategory(p) === selectedCategory
    );
  }, [visiblePlaylists, selectedCategory]);

  const moods = useMemo(() => {
    const unique = Array.from(
      new Set(categoryScopedPlaylists.map((p) => p.mood).filter(Boolean))
    );
    return ['All', ...unique];
  }, [categoryScopedPlaylists]);

  const filteredPlaylists = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return categoryScopedPlaylists.filter((playlist) => {
      const moodMatch = selectedMood === 'All' || playlist.mood === selectedMood;
      if (!moodMatch) return false;
      if (!query) return true;
      const categoryLabel = resolvePlaylistCategory(playlist).toLowerCase();
      const inMeta =
        playlist.title.toLowerCase().includes(query) ||
        playlist.description.toLowerCase().includes(query) ||
        playlist.mood.toLowerCase().includes(query) ||
        categoryLabel.includes(query);
      const inTracks = playlist.tracks.some(
        (t) =>
          t.title.toLowerCase().includes(query) || t.artist.toLowerCase().includes(query)
      );
      return inMeta || inTracks;
    });
  }, [categoryScopedPlaylists, selectedMood, searchQuery]);

  const totalTracksCount = useMemo(
    () => visiblePlaylists.reduce((sum, p) => sum + p.tracks.length, 0),
    [visiblePlaylists]
  );

  const totalRuntime = useMemo(() => {
    const allDurations = visiblePlaylists.flatMap((p) => p.tracks.map((t) => t.duration));
    return formatTotalDuration(allDurations) || '0m';
  }, [visiblePlaylists]);

  const handleSelectCategory = (category: string) => {
    setSelectedCategory(category);
    setSelectedMood('All');
  };

  const handleCopyPageLink = async (playlist: Playlist) => {
    const path = getPlaylistPath(playlist, visiblePlaylists);
    const fullUrl = `${window.location.origin}${path}`;

    let copiedOk = false;
    try {
      await navigator.clipboard.writeText(fullUrl);
      copiedOk = true;
    } catch {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = fullUrl;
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
      showToast('Unable to copy page link in this browser context', 'error');
      return;
    }

    setCopiedId(playlist.id);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedId((prev) => (prev === playlist.id ? null : prev));
    }, 1800);
    showToast(`Copied link to "${playlist.title}"`);
  };

  return (
    <div className="min-h-screen bg-[#050505] text-[#F4F4F5] flex flex-col">
      <ShowcaseHeader />

      <main className="flex-1 max-w-[1200px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 lg:py-14 space-y-6 sm:space-y-8">
        {/* Breadcrumb & Page Heading */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigate('/');
              }}
              className="inline-flex items-center gap-1.5 text-zinc-400 hover:text-white transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Home</span>
            </a>
            <span aria-hidden="true">/</span>
            <span className="text-zinc-200">Playlists</span>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-6 border-b border-zinc-800/80">
            <div className="space-y-2 max-w-2xl">
              <h1 className="font-display text-[clamp(2rem,3.6vw,3rem)] font-semibold leading-[1.08] tracking-tight text-white text-balance">
                All Curated{' '}
                <span className="font-editorial italic font-medium text-zinc-200">
                  Playlists.
                </span>
              </h1>
              <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
                Every public collection sequenced by {brand.curatorName}. Open any playlist page for
                its full tracklist, mood radar chart, and liner notes.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-400 font-mono-tabular shrink-0">
              <span>{visiblePlaylists.length} Playlists</span>
              <span aria-hidden="true">·</span>
              <span>{totalTracksCount} Tracks</span>
              <span aria-hidden="true">·</span>
              <span>{totalRuntime}</span>
            </div>
          </div>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search playlists, moods, tracks, or artists..."
                aria-label="Search playlists, moods, tracks, or artists"
                className="w-full h-12 pl-11 pr-10 rounded-xl border border-zinc-800/90 bg-[#0D0D10] text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-zinc-500 transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-3 text-xs text-zinc-400 font-mono-tabular shrink-0 px-1">
              <span>
                Showing {filteredPlaylists.length} of {visiblePlaylists.length}
              </span>
              {(searchQuery.trim() || selectedCategory !== 'All' || selectedMood !== 'All') && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedCategory('All');
                      setSelectedMood('All');
                    }}
                    className="text-zinc-200 hover:text-white underline underline-offset-4 cursor-pointer"
                  >
                    Clear filters
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Filter playlists by category"
              className="flex sm:inline-flex items-center gap-1 p-1 rounded-xl border border-zinc-800/90 bg-[#0D0D10] overflow-x-auto no-scrollbar max-w-full"
            >
              {categories.map((cat) => {
                const isActive = selectedCategory === cat.name;
                return (
                  <button
                    key={cat.name}
                    role="tab"
                    type="button"
                    aria-selected={isActive}
                    onClick={() => handleSelectCategory(cat.name)}
                    style={isActive ? { backgroundColor: accent, color: accentText } : undefined}
                    className={`inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 min-h-[42px] sm:min-h-[40px] rounded-lg text-xs sm:text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                      isActive
                        ? 'font-semibold'
                        : 'font-medium text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900/70'
                    }`}
                  >
                    <span>{cat.name}</span>
                    <span
                      className={`text-[11px] font-mono-tabular ${
                        isActive ? 'opacity-80' : 'text-zinc-500'
                      }`}
                    >
                      {cat.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {moods.length > 2 && (
              <div
                role="tablist"
                aria-label="Refine playlists by tag"
                className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0 max-w-full"
              >
                {moods.map((mood) => {
                  const isActive = selectedMood === mood;
                  return (
                    <button
                      key={mood}
                      role="tab"
                      type="button"
                      aria-selected={isActive}
                      onClick={() => setSelectedMood(mood)}
                      className={`px-3.5 py-2 min-h-[42px] sm:min-h-[40px] rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                        isActive
                          ? 'bg-zinc-800 border border-zinc-600 text-white'
                          : 'bg-[#111113] border border-zinc-800/90 text-zinc-400 hover:text-zinc-100 hover:border-zinc-700'
                      }`}
                    >
                      {mood === 'All' ? 'All Tags' : mood}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Playlist Directory Grid */}
        {filteredPlaylists.length === 0 ? (
          <div className="rounded-2xl border border-zinc-800 bg-[#111113] p-12 text-center space-y-4">
            <p className="font-display text-lg font-medium text-zinc-200">
              No playlists match this filter
            </p>
            <p className="text-sm text-zinc-400">
              Try switching back to All categories or clearing your search term.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('All');
                setSelectedMood('All');
                setSearchQuery('');
              }}
              style={{ backgroundColor: accent, color: accentText }}
              className="inline-flex items-center px-4 py-2 min-h-[40px] rounded-lg text-sm font-semibold cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredPlaylists.map((playlist: Playlist, index: number) => {
              const isBentoLead =
                theme.layoutMode === 'bento' &&
                (playlist.featured || index === 0) &&
                filteredPlaylists.length >= 2;
              const runtime = formatTotalDuration(playlist.tracks.map((t) => t.duration));
              const detailPath = getPlaylistPath(playlist, visiblePlaylists);

              return (
                <article
                  key={playlist.id}
                  className={`group rounded-2xl border border-zinc-800/90 bg-[#111113] overflow-hidden flex flex-col transition-colors duration-200 hover:border-zinc-700 ${
                    isBentoLead ? 'md:col-span-2 lg:col-span-2' : ''
                  }`}
                >
                  <a
                    href={detailPath}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(detailPath);
                    }}
                    className={`relative w-full overflow-hidden bg-zinc-950 block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                      isBentoLead ? 'aspect-[16/9]' : 'aspect-[4/3]'
                    }`}
                  >
                    <ResilientImage
                      src={playlist.coverUrl}
                      alt={`${playlist.title} cover`}
                      fallbackTitle={playlist.title}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                    <div className="absolute bottom-3.5 left-4 right-4 sm:bottom-4 sm:left-5 sm:right-5 flex items-center justify-between gap-3 text-xs text-zinc-300">
                      <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 truncate">
                        <span className="truncate">{resolvePlaylistCategory(playlist)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{playlist.mood}</span>
                        <span aria-hidden="true" className="hidden sm:inline">·</span>
                        <span className="hidden sm:inline font-mono-tabular">{playlist.year}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular shrink-0">{playlist.tracks.length} tracks</span>
                        {runtime !== '0m' && (
                          <>
                            <span aria-hidden="true" className="hidden sm:inline">·</span>
                            <span className="hidden sm:inline font-mono-tabular">{runtime}</span>
                          </>
                        )}
                      </div>
                      {playlist.featured && (
                        <span className="font-medium text-white shrink-0">Featured</span>
                      )}
                    </div>
                  </a>

                  <div className="p-4 sm:p-6 flex-1 flex flex-col justify-between gap-4 sm:gap-5">
                    <div className="space-y-2">
                      <h2 className="font-display text-lg sm:text-xl font-semibold tracking-tight text-white text-balance">
                        <a
                          href={detailPath}
                          onClick={(e) => {
                            e.preventDefault();
                            navigate(detailPath);
                          }}
                          className="hover:underline underline-offset-4"
                        >
                          {playlist.title}
                        </a>
                      </h2>
                      <p className="text-sm text-zinc-400 leading-relaxed line-clamp-2">
                        {playlist.description}
                      </p>
                      <p className="text-[11px] font-mono-tabular text-zinc-500 truncate">
                        {detailPath}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <a
                        href={detailPath}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(detailPath);
                        }}
                        style={{ backgroundColor: accent, color: accentText }}
                        className="inline-flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-4 py-2 min-h-[42px] sm:min-h-[40px] rounded-lg text-xs sm:text-sm font-semibold transition-opacity hover:opacity-95 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                      >
                        <ListMusic className="w-4 h-4 shrink-0" />
                        <span>Open Playlist</span>
                      </a>

                      <a
                        href={sanitizeExternalUrl(playlist.spotifyUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 min-h-[42px] sm:min-h-[40px] rounded-lg border border-zinc-800 bg-zinc-900/60 hover:bg-zinc-800 text-xs sm:text-sm font-medium text-zinc-200 hover:text-white transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400"
                      >
                        <IconGlyph name="spotify" className="w-3.5 h-3.5 shrink-0" />
                        <span>Spotify</span>
                        <ArrowUpRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                      </a>

                      <button
                        type="button"
                        onClick={() => handleCopyPageLink(playlist)}
                        aria-label={`Copy page link for ${playlist.title}`}
                        className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 min-h-[42px] sm:min-h-[40px] rounded-lg border border-zinc-800 bg-zinc-900/60 hover:bg-zinc-800 text-xs sm:text-sm font-medium text-zinc-200 hover:text-white transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400"
                      >
                        {copiedId === playlist.id ? (
                          <Check className="w-3.5 h-3.5 shrink-0" style={{ color: accent }} />
                        ) : (
                          <Copy className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                        )}
                        <span>{copiedId === playlist.id ? 'Copied' : 'Share Link'}</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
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
