import React from 'react';
import { useSite } from '../context/SiteContext';
import { getContrastTextColor, sanitizeExternalUrl } from '../utils/crypto';
import { BrandLogo } from './BrandLogo';
import { IconGlyph } from './IconGlyph';

interface ShowcaseHeaderProps {
  onOpenFeatured?: () => void;
}

export const ShowcaseHeader: React.FC<ShowcaseHeaderProps> = () => {
  const { config, parsedRoute, navigate } = useSite();
  const { brand, theme } = config;
  const accent = theme.accentColor || '#1DB954';
  const accentText = getContrastTextColor(accent);

  const isHome = parsedRoute.page === 'home';
  const isPlaylistsArea =
    parsedRoute.page === 'playlists' || parsedRoute.page === 'playlist_detail';

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    e.preventDefault();
    navigate(path);
  };

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-[#050505]/90 backdrop-blur-md">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Customizable Brand Logo */}
        <a
          href="/"
          onClick={(e) => handleNavClick(e, '/')}
          aria-label={`${brand.curatorName} — Home`}
          className="inline-flex items-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 rounded-md"
        >
          <BrandLogo
            logoUrl={brand.logoUrl}
            accentColor={accent}
            alt={brand.curatorName}
            className="h-9 w-auto"
          />
        </a>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="flex items-center gap-5 sm:gap-7 text-sm font-medium text-zinc-400"
        >
          <a
            href="/"
            onClick={(e) => handleNavClick(e, '/')}
            className={`hidden md:inline hover:text-zinc-100 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 rounded-sm ${
              isHome ? 'text-white underline underline-offset-8 decoration-zinc-500' : ''
            }`}
          >
            Home
          </a>
          <a
            href="/playlist"
            onClick={(e) => handleNavClick(e, '/playlist')}
            className={`hover:text-zinc-100 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 rounded-sm ${
              isPlaylistsArea ? 'text-white underline underline-offset-8 decoration-zinc-500' : ''
            }`}
          >
            Playlists
          </a>
          {theme.showCuratorSection && (
            <>
              <a
                href="/#curator"
                onClick={(e) => handleNavClick(e, '/#curator')}
                className="hidden md:inline hover:text-zinc-100 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 rounded-sm"
              >
                Curator
              </a>
              <a
                href="/#connect"
                onClick={(e) => handleNavClick(e, '/#connect')}
                className="hidden md:inline hover:text-zinc-100 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 rounded-sm"
              >
                Connect
              </a>
            </>
          )}
        </nav>

        {/* Zone 3: 1 primary CTA button */}
        <div className="shrink-0">
          <a
            href={sanitizeExternalUrl(brand.headerCtaUrl)}
            target="_blank"
            rel="me noopener noreferrer"
            style={{ backgroundColor: accent, color: accentText }}
            className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-lg text-xs sm:text-sm font-semibold transition-transform duration-150 hover:opacity-95 active:scale-[0.98] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <IconGlyph name="spotify" className="w-4 h-4 shrink-0" />
            <span>{brand.headerCtaLabel || 'Open Spotify'}</span>
          </a>
        </div>
      </div>
    </header>
  );
};
