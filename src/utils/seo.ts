import { Playlist, SiteConfig } from '../types/site';
import { sanitizeExternalUrl } from './crypto';
import { resolvePlaylistCategory } from './playlistCategory';

const JSON_LD_SCRIPT_ID = 'structured-data-jsonld';

export function toIso8601Duration(duration: string): string | undefined {
  const parts = duration.trim().split(':').map(Number);
  if (parts.some((n) => Number.isNaN(n) || n < 0)) return undefined;
  if (parts.length === 2) {
    return `PT${parts[0]}M${parts[1]}S`;
  }
  if (parts.length === 3) {
    return `PT${parts[0]}H${parts[1]}M${parts[2]}S`;
  }
  return undefined;
}

export function buildSeoTitle(config: SiteConfig): string {
  const curator = config.brand.curatorName?.trim() || config.brand.domainName;
  const candidate = `${curator} – Curated Spotify Playlists`;
  if (candidate.length <= 60) return candidate;
  return `${config.brand.domainName} – Spotify Playlists`;
}

export function buildSeoDescription(config: SiteConfig): string {
  const visible = config.playlists.filter((p) => p.visible);
  const curator = config.brand.curatorName?.trim() || config.brand.domainName;
  const names = visible
    .slice(0, 3)
    .map((p) => p.title)
    .join(', ');

  if (names) {
    const summary = `Stream curated Spotify playlists by ${curator}: ${names}. Explore tracklists, mood analytics, and liner notes.`;
    return summary.length > 160 ? `${summary.slice(0, 157).trimEnd()}...` : summary;
  }

  const fallback =
    config.hero.subheadline?.trim() ||
    `Explore curated Spotify playlists, liner notes, and interactive tracklists by ${curator}.`;
  return fallback.length > 160 ? `${fallback.slice(0, 157).trimEnd()}...` : fallback;
}

function getAbsoluteSiteOrigin(config: SiteConfig): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  const cleanDomain = (config.brand.domainName || 'spotify.himanshuchandelkar.in')
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '');
  return `https://${cleanDomain}`;
}

function buildPlaylistSchema(playlist: Playlist, curatorId: string) {
  const category = resolvePlaylistCategory(playlist);
  const genres = Array.from(
    new Set([category, playlist.mood].map((v) => v?.trim()).filter(Boolean))
  );

  return {
    '@type': 'MusicPlaylist',
    '@id': `${sanitizeExternalUrl(playlist.spotifyUrl)}`,
    name: playlist.title,
    description: playlist.description,
    url: sanitizeExternalUrl(playlist.spotifyUrl),
    image: playlist.coverUrl || undefined,
    numTracks: playlist.tracks.length,
    genre: genres,
    creator: { '@id': curatorId },
    track: playlist.tracks.slice(0, 25).map((tr, index) => {
      const isoDuration = toIso8601Duration(tr.duration);
      return {
        '@type': 'MusicRecording',
        position: index + 1,
        name: tr.title,
        byArtist: {
          '@type': 'MusicGroup',
          name: tr.artist,
        },
        ...(isoDuration ? { duration: isoDuration } : {}),
        url: sanitizeExternalUrl(tr.spotifyTrackUrl || playlist.spotifyUrl),
      };
    }),
  };
}

export function buildStructuredDataGraph(config: SiteConfig, canonicalUrl: string) {
  const origin = getAbsoluteSiteOrigin(config);
  const visiblePlaylists = config.playlists.filter((p) => p.visible);
  const curatorId = `${origin}/#curator`;
  const websiteId = `${origin}/#website`;
  const playlistListId = `${origin}/#playlists`;

  const sameAsLinks = Array.from(
    new Set(
      [
        config.brand.spotifyProfileUrl,
        ...config.curator.socialButtons
          .filter((b) => b.visible && b.actionType === 'link')
          .map((b) => b.url),
        ...config.hero.actionButtons
          .filter((b) => b.visible && b.actionType === 'link')
          .map((b) => b.url),
      ]
        .map((url) => sanitizeExternalUrl(url))
        .filter((url) => url.startsWith('http://') || url.startsWith('https://'))
    )
  );

  const featuredPlaylist =
    visiblePlaylists.find((p) => p.featured) || visiblePlaylists[0] || null;
  const totalTracks = visiblePlaylists.reduce((sum, p) => sum + p.tracks.length, 0);

  const topArtists = Array.from(
    new Set(
      visiblePlaylists
        .flatMap((p) => p.tracks)
        .flatMap((t) => t.artist.split(',').map((a) => a.trim()))
        .filter(Boolean)
    )
  ).slice(0, 12);

  const playlistNames = visiblePlaylists.map((p) => p.title).join(', ');
  const faqItems = [
    {
      '@type': 'Question',
      name: `What Spotify playlists does ${config.brand.curatorName} curate?`,
      acceptedAnswer: {
        '@type': 'Answer',
        text: visiblePlaylists.length
          ? `${config.brand.curatorName} curates ${visiblePlaylists.length} public Spotify playlists (${totalTracks} tracks total) on ${config.brand.domainName}: ${playlistNames}.`
          : `${config.brand.curatorName} curates hand-sequenced Spotify playlists on ${config.brand.domainName}.`,
      },
    },
    ...(featuredPlaylist
      ? [
          {
            '@type': 'Question',
            name: `What kind of music is on "${featuredPlaylist.title}"?`,
            acceptedAnswer: {
              '@type': 'Answer',
              text: `${featuredPlaylist.description} It includes ${featuredPlaylist.tracks.length} tracks curated by ${config.brand.curatorName} and can be streamed directly on Spotify.`,
            },
          },
        ]
      : []),
    {
      '@type': 'Question',
      name: `Which artists are featured in ${config.brand.curatorName}'s playlists?`,
      acceptedAnswer: {
        '@type': 'Answer',
        text: topArtists.length
          ? `Featured artists across the archive include ${topArtists.join(', ')}, alongside emerging Hindi indie, Urdu acoustic, and mellow vocalists.`
          : `The archive features hand-picked indie, acoustic, and late-night tracks.`,
      },
    },
    {
      '@type': 'Question',
      name: `Where can I follow ${config.brand.curatorName} on Spotify?`,
      acceptedAnswer: {
        '@type': 'Answer',
        text: `You can follow ${config.brand.curatorName} (${config.brand.spotifyHandle}) directly on Spotify at ${sanitizeExternalUrl(
          config.brand.spotifyProfileUrl
        )} or browse every tracklist on ${config.brand.domainName}.`,
      },
    },
  ];

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': websiteId,
        url: origin,
        name: config.brand.domainName,
        alternateName: `${config.brand.curatorName} Spotify Playlists`,
        description: buildSeoDescription(config),
        inLanguage: 'en',
        publisher: { '@id': curatorId },
      },
      {
        '@type': 'ProfilePage',
        '@id': `${canonicalUrl}#profilepage`,
        url: canonicalUrl,
        name: buildSeoTitle(config),
        description: buildSeoDescription(config),
        isPartOf: { '@id': websiteId },
        mainEntity: { '@id': curatorId },
        hasPart: { '@id': playlistListId },
      },
      {
        '@type': 'Person',
        '@id': curatorId,
        name: config.brand.curatorName,
        alternateName: config.brand.spotifyHandle,
        jobTitle: config.brand.curatorRole || 'Playlist Curator',
        description: config.curator.bio,
        image: config.brand.curatorAvatarUrl || undefined,
        url: origin,
        sameAs: sameAsLinks,
        knowsAbout: Array.from(
          new Set([
            'Spotify Playlist Curation',
            'Hindi Indie Music',
            'Acoustic Music',
            ...visiblePlaylists.map((p) => p.mood).filter(Boolean),
            ...visiblePlaylists.map((p) => resolvePlaylistCategory(p)),
          ])
        ),
      },
      {
        '@type': 'ItemList',
        '@id': playlistListId,
        name: `${config.brand.curatorName}'s Curated Spotify Playlists`,
        numberOfItems: visiblePlaylists.length,
        itemListElement: visiblePlaylists.map((pl, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          item: buildPlaylistSchema(pl, curatorId),
        })),
      },
      {
        '@type': 'FAQPage',
        '@id': `${origin}/#faq`,
        mainEntity: faqItems,
      },
    ],
  };
}

function upsertMeta(selector: string, attrs: Record<string, string>, content: string) {
  if (!content) return;
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, v);
    }
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string) {
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'canonical';
    document.head.appendChild(link);
  }
  link.href = href;
}

export function syncDocumentSeo(config: SiteConfig, route: '/' | '/adminlogin' | '/admin') {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  const isAdminRoute = route === '/admin' || route === '/adminlogin';
  const title = isAdminRoute
    ? `Admin Studio – ${config.brand.domainName}`
    : buildSeoTitle(config);
  const description = buildSeoDescription(config);
  const canonicalUrl = `${window.location.origin}${window.location.pathname}`;

  const visiblePlaylists = config.playlists.filter((p) => p.visible);
  const featured = visiblePlaylists.find((p) => p.featured) || visiblePlaylists[0];
  const socialImage =
    featured?.coverUrl || config.brand.curatorAvatarUrl || `${window.location.origin}/favicon.svg`;

  document.title = title;

  upsertMeta('meta[name="description"]', { name: 'description' }, description);
  upsertMeta('meta[name="author"]', { name: 'author' }, config.brand.curatorName);
  upsertMeta(
    'meta[name="robots"]',
    { name: 'robots' },
    isAdminRoute
      ? 'noindex, nofollow'
      : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
  );

  upsertCanonical(canonicalUrl);

  // OpenGraph tags
  upsertMeta('meta[property="og:type"]', { property: 'og:type' }, 'website');
  upsertMeta('meta[property="og:site_name"]', { property: 'og:site_name' }, config.brand.domainName);
  upsertMeta('meta[property="og:url"]', { property: 'og:url' }, canonicalUrl);
  upsertMeta('meta[property="og:title"]', { property: 'og:title' }, title);
  upsertMeta('meta[property="og:description"]', { property: 'og:description' }, description);
  if (socialImage) {
    upsertMeta('meta[property="og:image"]', { property: 'og:image' }, socialImage);
    upsertMeta(
      'meta[property="og:image:alt"]',
      { property: 'og:image:alt' },
      `${config.brand.curatorName} — ${featured?.title || config.brand.domainName}`
    );
  }

  // Twitter / X tags
  upsertMeta('meta[name="twitter:card"]', { name: 'twitter:card' }, 'summary_large_image');
  upsertMeta('meta[name="twitter:title"]', { name: 'twitter:title' }, title);
  upsertMeta('meta[name="twitter:description"]', { name: 'twitter:description' }, description);
  if (socialImage) {
    upsertMeta('meta[name="twitter:image"]', { name: 'twitter:image' }, socialImage);
    upsertMeta(
      'meta[name="twitter:image:alt"]',
      { name: 'twitter:image:alt' },
      `${config.brand.curatorName} — ${featured?.title || config.brand.domainName}`
    );
  }

  // Schema.org JSON-LD graph
  let jsonLdScript = document.getElementById(JSON_LD_SCRIPT_ID) as HTMLScriptElement | null;
  if (isAdminRoute) {
    if (jsonLdScript) jsonLdScript.remove();
    return;
  }

  if (!jsonLdScript) {
    jsonLdScript = document.createElement('script');
    jsonLdScript.id = JSON_LD_SCRIPT_ID;
    jsonLdScript.type = 'application/ld+json';
    document.head.appendChild(jsonLdScript);
  }
  jsonLdScript.textContent = JSON.stringify(buildStructuredDataGraph(config, canonicalUrl));
}
