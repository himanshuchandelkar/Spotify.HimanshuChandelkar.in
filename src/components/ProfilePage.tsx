import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronRight,
  Copy,
  Mail,
} from 'lucide-react';
import { useSite } from '../context/SiteContext';
import { Playlist } from '../types/site';
import { formatTotalDuration, getContrastTextColor, sanitizeExternalUrl } from '../utils/crypto';
import { resolvePlaylistCategory } from '../utils/playlistCategory';
import { getPlaylistPath } from '../utils/playlistSlug';
import { IconGlyph } from './IconGlyph';
import { ResilientImage } from './ResilientImage';
import { ShowcaseHeader } from './ShowcaseHeader';

async function copyTextWithFallback(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  }
}

const InstagramGlyph: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <rect x="2.5" y="2.5" width="19" height="19" rx="5" />
    <circle cx="12" cy="12" r="4.2" />
    <circle cx="17.5" cy="6.5" r="0.9" fill="currentColor" stroke="none" />
  </svg>
);

const LinkedInGlyph: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
    aria-hidden="true"
  >
    <path d="M5.2 3.5a2.1 2.1 0 1 1 0 4.2 2.1 2.1 0 0 1 0-4.2ZM3.4 9.2h3.6V20.5H3.4V9.2Zm6 0h3.45v1.55h.05c.48-.91 1.65-1.87 3.4-1.87 3.64 0 4.3 2.4 4.3 5.51v6.11H17v-5.42c0-1.29-.03-2.95-1.8-2.95-1.8 0-2.08 1.4-2.08 2.86v5.51H9.4V9.2Z" />
  </svg>
);

export const ProfilePage: React.FC = () => {
  const { config, navigate, showToast } = useSite();
  const { brand, hero, curator, theme, playlists } = config;

  const [copiedProfile, setCopiedProfile] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const profileCopyTimerRef = useRef<number | null>(null);
  const emailCopyTimerRef = useRef<number | null>(null);

  const accent = theme.accentColor || '#1DB954';
  const accentText = getContrastTextColor(accent);

  const visiblePlaylists = useMemo(
    () => playlists.filter((p) => p.visible),
    [playlists]
  );

  const featuredPlaylist = useMemo(
    () => visiblePlaylists.find((p) => p.featured) || visiblePlaylists[0] || null,
    [visiblePlaylists]
  );

  const highlightedPlaylists = useMemo(() => {
    const sorted = [...visiblePlaylists].sort((a, b) => {
      if (a.featured && !b.featured) return -1;
      if (!a.featured && b.featured) return 1;
      return b.tracks.length - a.tracks.length;
    });
    return sorted.slice(0, 3);
  }, [visiblePlaylists]);

  const totalTracksCount = useMemo(
    () => visiblePlaylists.reduce((sum, p) => sum + p.tracks.length, 0),
    [visiblePlaylists]
  );

  const totalRuntime = useMemo(() => {
    const allDurations = visiblePlaylists.flatMap((p) => p.tracks.map((t) => t.duration));
    return formatTotalDuration(allDurations) || '0m';
  }, [visiblePlaylists]);

  const tagline = curator.profileTagline?.trim() || 'Student';
  const location = curator.location?.trim() || 'Betul, Madhya Pradesh, India';
  const contactEmail = curator.contactEmail?.trim() || 'Direct@Himanshuchandelkar.in';
  const websiteHref = curator.websiteUrl?.trim()
    ? sanitizeExternalUrl(curator.websiteUrl)
    : '';
  const instagramHref = curator.instagramUrl?.trim()
    ? sanitizeExternalUrl(curator.instagramUrl)
    : '';
  const linkedinHref = curator.linkedinUrl?.trim()
    ? sanitizeExternalUrl(curator.linkedinUrl)
    : '';

  const handleCopyProfileUrl = async () => {
    const target = `${window.location.origin}/about`;
    const ok = await copyTextWithFallback(target);
    if (!ok) {
      showToast('Unable to copy link in this browser context', 'error');
      return;
    }
    setCopiedProfile(true);
    if (profileCopyTimerRef.current !== null) {
      window.clearTimeout(profileCopyTimerRef.current);
    }
    profileCopyTimerRef.current = window.setTimeout(() => {
      setCopiedProfile(false);
    }, 1800);
    showToast('Copied profile page link');
  };

  const handleCopyEmail = async () => {
    if (!contactEmail) return;
    const ok = await copyTextWithFallback(contactEmail);
    if (!ok) {
      showToast('Unable to copy email in this browser context', 'error');
      return;
    }
    setCopiedEmail(true);
    if (emailCopyTimerRef.current !== null) {
      window.clearTimeout(emailCopyTimerRef.current);
    }
    emailCopyTimerRef.current = window.setTimeout(() => {
      setCopiedEmail(false);
    }, 1800);
    showToast(`Copied ${contactEmail}`);
  };

  return (
    <div id="top" className="min-h-screen bg-[#050505] text-[#F4F4F5] flex flex-col">
      <ShowcaseHeader />

      <main className="flex-1">
        {/* Breadcrumb + Split-Screen Curator Profile Hero */}
        <section className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-10 sm:pt-6 sm:pb-12 lg:pt-8 lg:pb-16 space-y-5 sm:space-y-6">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-zinc-400">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigate('/');
              }}
              className="hover:text-white transition-colors"
            >
              Home
            </a>
            <ChevronRight className="w-3.5 h-3.5 text-zinc-600" aria-hidden="true" />
            <span className="text-zinc-200 font-medium">Profile</span>
          </nav>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 lg:gap-8 items-stretch">
            {/* Left Column: Portrait, Student · Location, Bio & Primary Actions */}
            <div className="lg:col-span-7 rounded-2xl border border-zinc-800/90 bg-[#0D0D10] p-5 sm:p-8 flex flex-col justify-between gap-6 sm:gap-7 min-w-0">
              <div className="space-y-5 sm:space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5">
                  <div className="w-20 h-20 sm:w-28 sm:h-28 rounded-2xl overflow-hidden border border-zinc-700/80 shrink-0 bg-zinc-900">
                    <ResilientImage
                      src={brand.curatorAvatarUrl}
                      alt={brand.curatorName}
                      fallbackTitle={brand.curatorName}
                    />
                  </div>

                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-400">
                      <span className="text-zinc-200 font-medium">{tagline}</span>
                      {location && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{location}</span>
                        </>
                      )}
                    </div>

                    <h1 className="font-display text-[clamp(1.75rem,3.4vw,2.9rem)] font-semibold leading-[1.08] tracking-tight text-white text-balance break-words">
                      {brand.curatorName}
                    </h1>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-400 font-mono-tabular min-w-0">
                      {brand.spotifyHandle && (
                        <span className="break-all sm:break-normal sm:truncate max-w-full">
                          {brand.spotifyHandle}
                        </span>
                      )}
                      {brand.spotifyHandle && websiteHref && <span aria-hidden="true">·</span>}
                      {websiteHref && (
                        <a
                          href={websiteHref}
                          target="_blank"
                          rel="me noopener noreferrer"
                          className="font-sans text-zinc-300 hover:text-white underline underline-offset-4 break-all sm:break-normal"
                        >
                          HimanshuChandelkar.in
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                <div className="pt-5 border-t border-zinc-800/80 space-y-4">
                  {curator.quote && (
                    <blockquote className="font-editorial italic text-xl sm:text-2xl text-zinc-100 leading-snug text-balance">
                      {curator.quote}
                    </blockquote>
                  )}
                  <p className="text-sm sm:text-base text-zinc-400 leading-relaxed max-w-[62ch]">
                    {curator.bio}
                  </p>
                </div>
              </div>

              {/* Primary Profile Actions */}
              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-1">
                {brand.spotifyProfileUrl && (
                  <a
                    href={sanitizeExternalUrl(brand.spotifyProfileUrl)}
                    target="_blank"
                    rel="me noopener noreferrer"
                    style={{ backgroundColor: accent, color: accentText }}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] sm:min-h-[42px] rounded-lg text-sm font-semibold transition-all duration-150 hover:opacity-95 active:scale-[0.98] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <IconGlyph name="spotify" className="w-4 h-4 shrink-0" />
                    <span>Follow on Spotify</span>
                  </a>
                )}

                {websiteHref && (
                  <a
                    href={websiteHref}
                    target="_blank"
                    rel="me noopener noreferrer"
                    className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-3.5 sm:px-4 py-2.5 min-h-[44px] sm:min-h-[42px] rounded-lg border border-zinc-700 bg-transparent hover:bg-zinc-900 hover:border-zinc-500 text-xs sm:text-sm font-medium text-zinc-100 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400"
                  >
                    <IconGlyph name="globe" className="w-4 h-4 text-zinc-400 shrink-0" />
                    <span>Main Website</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  </a>
                )}

                <button
                  type="button"
                  onClick={handleCopyProfileUrl}
                  className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-3.5 sm:px-4 py-2.5 min-h-[44px] sm:min-h-[42px] rounded-lg border border-zinc-800 bg-zinc-900/70 hover:bg-zinc-800 text-xs sm:text-sm font-medium text-zinc-200 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400"
                >
                  {copiedProfile ? (
                    <Check className="w-4 h-4 shrink-0" style={{ color: accent }} />
                  ) : (
                    <Copy className="w-4 h-4 text-zinc-400 shrink-0" />
                  )}
                  <span>{copiedProfile ? 'Link Copied' : 'Copy Profile Link'}</span>
                </button>
              </div>
            </div>

            {/* Right Column: Featured Playlist Spotlight at Matching Height */}
            <div className="lg:col-span-5 flex">
              {featuredPlaylist ? (
                <aside className="w-full rounded-2xl border border-zinc-800/90 bg-[#111113] overflow-hidden flex flex-col justify-between">
                  <div>
                    <a
                      href={getPlaylistPath(featuredPlaylist, visiblePlaylists)}
                      onClick={(e) => {
                        e.preventDefault();
                        navigate(getPlaylistPath(featuredPlaylist, visiblePlaylists));
                      }}
                      className="relative w-full aspect-[16/10] overflow-hidden bg-zinc-950 block group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                    >
                      <ResilientImage
                        src={featuredPlaylist.coverUrl}
                        alt={`${featuredPlaylist.title} featured cover`}
                        fallbackTitle={featuredPlaylist.title}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#111113] via-black/40 to-transparent" />
                      <div className="absolute inset-x-0 bottom-0 p-5 space-y-1">
                        <div className="flex items-center gap-2 text-xs text-zinc-300 truncate">
                          <span className="font-medium text-white">Signature Playlist</span>
                          <span aria-hidden="true">·</span>
                          <span>{resolvePlaylistCategory(featuredPlaylist)}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">
                            {featuredPlaylist.tracks.length} tracks
                          </span>
                        </div>
                        <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-white line-clamp-1">
                          {featuredPlaylist.title}
                        </h2>
                      </div>
                    </a>

                    <div className="px-5 pt-2 pb-4 space-y-3">
                      <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed line-clamp-3">
                        {featuredPlaylist.description}
                      </p>
                      {featuredPlaylist.curatorNote && (
                        <p className="text-xs font-editorial italic text-zinc-400 pt-2 border-t border-zinc-800/80 line-clamp-2">
                          {featuredPlaylist.curatorNote}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="px-5 pb-5 pt-1 flex flex-wrap items-center gap-2.5">
                    <a
                      href={getPlaylistPath(featuredPlaylist, visiblePlaylists)}
                      onClick={(e) => {
                        e.preventDefault();
                        navigate(getPlaylistPath(featuredPlaylist, visiblePlaylists));
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-lg border border-zinc-700 bg-zinc-900/80 hover:bg-zinc-800 text-xs sm:text-sm font-semibold text-white whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                    >
                      <span>Open Playlist Page</span>
                      <ArrowRight className="w-4 h-4 text-zinc-400 shrink-0" />
                    </a>

                    <a
                      href={sanitizeExternalUrl(featuredPlaylist.spotifyUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-lg border border-zinc-800 bg-transparent hover:bg-zinc-900 text-xs sm:text-sm font-medium text-zinc-200 hover:text-white whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400"
                    >
                      <IconGlyph name="spotify" className="w-4 h-4 shrink-0" />
                      <span>Play</span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-zinc-400" />
                    </a>
                  </div>
                </aside>
              ) : (
                <div className="relative w-full min-h-[300px] lg:h-full rounded-2xl overflow-hidden border border-zinc-800 bg-[#111113]">
                  <ResilientImage
                    src={hero.heroImageUrl}
                    alt={hero.heroImageCaption}
                    fallbackTitle={brand.curatorName}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-6">
                    <p className="text-xs text-zinc-300">{hero.heroImageCaption}</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Full-Width Spotify & Curation Stats Row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-zinc-800/90 border border-zinc-800/90 rounded-2xl overflow-hidden">
            <div className="bg-[#0B0B0E] p-4 sm:p-6">
              <p className="text-xs text-zinc-400">Spotify Followers</p>
              <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <p className="font-display text-xl sm:text-2xl font-semibold text-white font-mono-tabular">
                  {brand.followersCount || '0'}
                </p>
                {brand.followingCount && (
                  <span className="text-[11px] sm:text-xs text-zinc-500 font-mono-tabular whitespace-nowrap">
                    · {brand.followingCount} following
                  </span>
                )}
              </div>
            </div>
            <div className="bg-[#0B0B0E] p-4 sm:p-6">
              <p className="text-xs text-zinc-400">Public Playlists</p>
              <p className="mt-1 font-display text-xl sm:text-2xl font-semibold text-white font-mono-tabular">
                {String(visiblePlaylists.length).padStart(2, '0')}
              </p>
            </div>
            <div className="bg-[#0B0B0E] p-4 sm:p-6">
              <p className="text-xs text-zinc-400">Sequenced Tracks</p>
              <p className="mt-1 font-display text-xl sm:text-2xl font-semibold text-white font-mono-tabular">
                {totalTracksCount}
              </p>
            </div>
            <div className="bg-[#0B0B0E] p-4 sm:p-6">
              <p className="text-xs text-zinc-400">Archive Runtime</p>
              <p className="mt-1 font-display text-xl sm:text-2xl font-semibold text-white font-mono-tabular">
                {totalRuntime}
              </p>
            </div>
          </div>
        </section>

        {/* Connect & Social Links Band (Direct@Himanshuchandelkar.in + Spotify, Instagram, LinkedIn, Main Site) */}
        <section
          id="connect"
          className="border-y border-zinc-800/80 bg-[#08080A]"
        >
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 lg:py-14 flex flex-col lg:flex-row lg:items-center justify-between gap-6 sm:gap-8">
            <div className="space-y-2.5 max-w-xl min-w-0">
              <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-white">
                {curator.connectHeading || 'Connect & Direct Links'}
              </h2>
              <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
                {curator.connectSubtext}
              </p>

              {contactEmail && (
                <div className="pt-2 flex flex-wrap items-center gap-2.5 sm:gap-3 text-xs sm:text-sm min-w-0">
                  <a
                    href={`mailto:${contactEmail}`}
                    className="inline-flex items-center gap-2 font-mono-tabular text-zinc-100 hover:text-white underline underline-offset-4 break-all sm:break-normal"
                  >
                    <Mail className="w-4 h-4 text-zinc-400 shrink-0" />
                    <span>{contactEmail}</span>
                  </a>
                  <button
                    type="button"
                    onClick={handleCopyEmail}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg border border-zinc-800 bg-zinc-900/70 hover:bg-zinc-800 text-xs font-medium text-zinc-200 hover:text-white transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400"
                  >
                    {copiedEmail ? (
                      <Check className="w-3.5 h-3.5 shrink-0" style={{ color: accent }} />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                    )}
                    <span>{copiedEmail ? 'Email Copied' : 'Copy Email'}</span>
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {brand.spotifyProfileUrl && (
                <a
                  href={sanitizeExternalUrl(brand.spotifyProfileUrl)}
                  target="_blank"
                  rel="me noopener noreferrer"
                  style={{ backgroundColor: accent, color: accentText }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[42px] rounded-lg text-sm font-semibold transition-all duration-150 hover:opacity-95 active:scale-[0.98] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <IconGlyph name="spotify" className="w-4 h-4 shrink-0" />
                  <span>Spotify</span>
                  <ArrowUpRight className="w-3.5 h-3.5 opacity-80 shrink-0" />
                </a>
              )}

              {instagramHref && (
                <a
                  href={instagramHref}
                  target="_blank"
                  rel="me noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-lg border border-zinc-800 bg-zinc-900/90 hover:bg-zinc-800 text-sm font-semibold text-zinc-200 hover:text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400"
                >
                  <InstagramGlyph className="w-4 h-4 shrink-0" />
                  <span>Instagram</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                </a>
              )}

              {linkedinHref && (
                <a
                  href={linkedinHref}
                  target="_blank"
                  rel="me noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-lg border border-zinc-800 bg-zinc-900/90 hover:bg-zinc-800 text-sm font-semibold text-zinc-200 hover:text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400"
                >
                  <LinkedInGlyph className="w-4 h-4 shrink-0" />
                  <span>LinkedIn</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                </a>
              )}

              {websiteHref && (
                <a
                  href={websiteHref}
                  target="_blank"
                  rel="me noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-lg border border-zinc-800 bg-transparent hover:bg-zinc-900 text-sm font-medium text-zinc-300 hover:text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400"
                >
                  <IconGlyph name="globe" className="w-4 h-4 text-zinc-400 shrink-0" />
                  <span>HimanshuChandelkar.in</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                </a>
              )}
            </div>
          </div>
        </section>

        {/* Highlighted Playlists Shelf */}
        {highlightedPlaylists.length > 0 && (
          <section className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-14 lg:py-16 space-y-6 sm:space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-1.5">
                <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-white">
                  Highlighted Playlists
                </h2>
                <p className="text-sm text-zinc-400">
                  Start with these hand-sequenced rotations or explore the complete archive.
                </p>
              </div>
              <a
                href="/playlist"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/playlist');
                }}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-200 hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                <span>View All Playlists</span>
                <ArrowRight className="w-4 h-4" style={{ color: accent }} />
              </a>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {highlightedPlaylists.map((playlist: Playlist) => {
                const playlistPath = getPlaylistPath(playlist, visiblePlaylists);
                const runtime = formatTotalDuration(playlist.tracks.map((t) => t.duration));

                return (
                  <article
                    key={playlist.id}
                    className="group rounded-2xl border border-zinc-800/90 bg-[#111113] overflow-hidden flex flex-col transition-colors duration-200 hover:border-zinc-700"
                  >
                    <a
                      href={playlistPath}
                      onClick={(e) => {
                        e.preventDefault();
                        navigate(playlistPath);
                      }}
                      className="relative w-full aspect-[4/3] overflow-hidden bg-zinc-950 block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                    >
                      <ResilientImage
                        src={playlist.coverUrl}
                        alt={`${playlist.title} cover`}
                        fallbackTitle={playlist.title}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                      <div className="absolute bottom-3.5 left-4 right-4 flex items-center justify-between gap-2 text-xs text-zinc-300">
                        <div className="flex items-center gap-2 truncate">
                          <span>{resolvePlaylistCategory(playlist)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{playlist.mood}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">
                            {playlist.tracks.length} tracks
                          </span>
                          {runtime !== '0m' && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-tabular">{runtime}</span>
                            </>
                          )}
                        </div>
                        {playlist.featured && (
                          <span className="font-medium text-white shrink-0">Featured</span>
                        )}
                      </div>
                    </a>

                    <div className="p-5 flex-1 flex flex-col justify-between gap-5">
                      <div className="space-y-1.5">
                        <h3 className="font-display text-lg font-semibold tracking-tight text-white">
                          <a
                            href={playlistPath}
                            onClick={(e) => {
                              e.preventDefault();
                              navigate(playlistPath);
                            }}
                            className="hover:underline underline-offset-4"
                          >
                            {playlist.title}
                          </a>
                        </h3>
                        <p className="text-sm text-zinc-400 leading-relaxed line-clamp-2">
                          {playlist.description}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <a
                          href={playlistPath}
                          onClick={(e) => {
                            e.preventDefault();
                            navigate(playlistPath);
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg border border-zinc-700 bg-zinc-900/80 hover:bg-zinc-800 text-xs sm:text-sm font-medium text-white transition-colors whitespace-nowrap"
                        >
                          <span>Open Full Page</span>
                          <ArrowRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                        </a>

                        <a
                          href={sanitizeExternalUrl(playlist.spotifyUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg border border-zinc-800 bg-transparent hover:bg-zinc-900 text-xs sm:text-sm font-medium text-zinc-200 hover:text-white transition-colors whitespace-nowrap"
                        >
                          <IconGlyph name="spotify" className="w-3.5 h-3.5 shrink-0" />
                          <span>Spotify</span>
                          <ArrowUpRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                        </a>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-zinc-800/80 bg-[#050505]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-8 pb-[max(1.75rem,env(safe-area-inset-bottom))] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4 text-xs text-zinc-500">
          <p className="break-words">{brand.footerCopyright}</p>
          <p className="break-words">{brand.footerSubline}</p>
        </div>
      </footer>
    </div>
  );
};
