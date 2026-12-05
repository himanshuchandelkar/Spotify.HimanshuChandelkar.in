import { Playlist, SiteConfig } from '../types/site';
import { sanitizeExternalUrl } from './crypto';
import { resolvePlaylistCategory } from './playlistCategory';
import { findPlaylistBySlug, getPlaylistPath } from './playlistSlug';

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

function buildPlaylistSchema(
  playlist: Playlist,
  curatorId: string,
  origin: string,
  allVisible: Playlist[]
) {
  const category = resolvePlaylistCategory(playlist);
  const genres = Array.from(
    new Set([category, playlist.mood].map((v) => v?.trim()).filter(Boolean))
  );
  const pageUrl = `${origin}${getPlaylistPath(playlist, allVisible)}`;
  const spotifyUrl = sanitizeExternalUrl(playlist.spotifyUrl);

  return {
    '@type': 'MusicPlaylist',
    '@id': `${pageUrl}#playlist`,
    name: playlist.title,
    description: playlist.description,
    url: pageUrl,
    sameAs: spotifyUrl.startsWith('http') ? spotifyUrl : undefined,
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

function buildCuratorEntity(config: SiteConfig, origin: string) {
  const visiblePlaylists = config.playlists.filter((p) => p.visible);
  const curatorId = `${origin}/#curator`;

  const sameAsLinks = Array.from(
    new Set(
      [
        config.brand.spotifyProfileUrl,
        config.curator.websiteUrl || '',
        config.curator.instagramUrl || '',
        config.curator.linkedinUrl || '',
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

  return {
    '@type': 'Person',
    '@id': curatorId,
    name: config.brand.curatorName,
    alternateName: config.brand.spotifyHandle,
    jobTitle: config.curator.profileTagline || config.brand.curatorRole || 'Playlist Curator',
    description: config.curator.bio,
    image: config.brand.curatorAvatarUrl || undefined,
    url: `${origin}/about`,
    ...(config.curator.contactEmail ? { email: `mailto:${config.curator.contactEmail}` } : {}),
    ...(config.curator.location
      ? {
          homeLocation: {
            '@type': 'Place',
            name: config.curator.location,
          },
        }
      : {}),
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
  };
}

export function buildStructuredDataGraph(config: SiteConfig, canonicalUrl: string) {
  const origin = getAbsoluteSiteOrigin(config);
  const visiblePlaylists = config.playlists.filter((p) => p.visible);
  const curatorId = `${origin}/#curator`;
  const websiteId = `${origin}/#website`;
  const playlistListId = `${origin}/#playlists`;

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
      buildCuratorEntity(config, origin),
      {
        '@type': 'ItemList',
        '@id': playlistListId,
        name: `${config.brand.curatorName}'s Curated Spotify Playlists`,
        numberOfItems: visiblePlaylists.length,
        itemListElement: visiblePlaylists.map((pl, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          item: buildPlaylistSchema(pl, curatorId, origin, visiblePlaylists),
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

function buildPlaylistsIndexGraph(config: SiteConfig, canonicalUrl: string) {
  const origin = getAbsoluteSiteOrigin(config);
  const visiblePlaylists = config.playlists.filter((p) => p.visible);
  const curatorId = `${origin}/#curator`;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${canonicalUrl}#collection`,
        url: canonicalUrl,
        name: `All Playlists – ${config.brand.curatorName}`,
        description: buildSeoDescription(config),
        author: { '@id': curatorId },
        mainEntity: { '@id': `${origin}/playlist#itemlist` },
      },
      buildCuratorEntity(config, origin),
      {
        '@type': 'ItemList',
        '@id': `${origin}/playlist#itemlist`,
        name: `All Spotify Playlists by ${config.brand.curatorName}`,
        numberOfItems: visiblePlaylists.length,
        itemListElement: visiblePlaylists.map((pl, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          item: buildPlaylistSchema(pl, curatorId, origin, visiblePlaylists),
        })),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
          { '@type': 'ListItem', position: 2, name: 'Playlists', item: `${origin}/playlist` },
        ],
      },
    ],
  };
}

function buildPlaylistDetailGraph(
  config: SiteConfig,
  playlist: Playlist,
  canonicalUrl: string
) {
  const origin = getAbsoluteSiteOrigin(config);
  const visiblePlaylists = config.playlists.filter((p) => p.visible);
  const curatorId = `${origin}/#curator`;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      buildCuratorEntity(config, origin),
      buildPlaylistSchema(playlist, curatorId, origin, visiblePlaylists),
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
          { '@type': 'ListItem', position: 2, name: 'Playlists', item: `${origin}/playlist` },
          { '@type': 'ListItem', position: 3, name: playlist.title, item: canonicalUrl },
        ],
      },
    ],
  };
}

function buildAboutProfileGraph(config: SiteConfig, canonicalUrl: string) {
  const origin = getAbsoluteSiteOrigin(config);
  const curatorId = `${origin}/#curator`;
  const websiteId = `${origin}/#website`;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'ProfilePage',
        '@id': `${canonicalUrl}#aboutprofile`,
        url: canonicalUrl,
        name: `About ${config.brand.curatorName} – Profile & Playlists`,
        description: config.curator.bio,
        isPartOf: { '@id': websiteId },
        mainEntity: { '@id': curatorId },
      },
      buildCuratorEntity(config, origin),
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
          { '@type': 'ListItem', position: 2, name: 'Profile', item: canonicalUrl },
        ],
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

export function syncDocumentSeo(config: SiteConfig, route: string) {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  const cleanRoute = route.replace(/\/+$/, '') || '/';
  const isAdminRoute = cleanRoute === '/admin' || cleanRoute === '/adminlogin';
  const isProfileRoute =
    cleanRoute === '/about' || cleanRoute === '/profile' || cleanRoute === '/curator';
  const isPlaylistsIndex = cleanRoute === '/playlist' || cleanRoute === '/playlists';
  const isPlaylistDetail = cleanRoute.startsWith('/playlist/');

  const visiblePlaylists = config.playlists.filter((p) => p.visible);
  const featured = visiblePlaylists.find((p) => p.featured) || visiblePlaylists[0];
  const matchedPlaylist = isPlaylistDetail
    ? findPlaylistBySlug(visiblePlaylists, cleanRoute.slice('/playlist/'.length))
    : null;

  let title = buildSeoTitle(config);
  let description = buildSeoDescription(config);
  let ogType = 'website';
  let robotsDirective =
    'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
  let socialImage =
    featured?.coverUrl || config.brand.curatorAvatarUrl || `${window.location.origin}/favicon.svg`;
  let socialImageAlt = `${config.brand.curatorName} — ${featured?.title || config.brand.domainName}`;

  if (isAdminRoute) {
    title = `Admin Studio – ${config.brand.domainName}`;
    robotsDirective = 'noindex, nofollow';
  } else if (isProfileRoute) {
    title = `About ${config.brand.curatorName} – Profile & Playlists`;
    ogType = 'profile';
    const identity = [config.curator.profileTagline, config.curator.location]
      .filter(Boolean)
      .join(' · ');
    const rawDesc = `${config.brand.curatorName}${identity ? ` (${identity})` : ''} — ${config.curator.bio}`;
    description = rawDesc.length > 160 ? `${rawDesc.slice(0, 157).trimEnd()}...` : rawDesc;
    if (config.brand.curatorAvatarUrl) {
      socialImage = config.brand.curatorAvatarUrl;
      socialImageAlt = `${config.brand.curatorName} — Curator portrait`;
    }
  } else if (isPlaylistsIndex) {
    title = `All Playlists – ${config.brand.curatorName}`;
    const summary = `Browse all ${visiblePlaylists.length} curated Spotify playlists by ${config.brand.curatorName}. Filter by Mood, Genre, or Activities and inspect every tracklist.`;
    description = summary.length > 160 ? `${summary.slice(0, 157).trimEnd()}...` : summary;
  } else if (isPlaylistDetail) {
    if (matchedPlaylist) {
      title = `${matchedPlaylist.title} – ${config.brand.curatorName}`;
      const rawDesc = `${matchedPlaylist.description} (${matchedPlaylist.tracks.length} tracks curated by ${config.brand.curatorName} on Spotify.)`;
      description = rawDesc.length > 160 ? `${rawDesc.slice(0, 157).trimEnd()}...` : rawDesc;
      if (matchedPlaylist.coverUrl) {
        socialImage = matchedPlaylist.coverUrl;
      }
      socialImageAlt = `${matchedPlaylist.title} — Spotify playlist by ${config.brand.curatorName}`;
    } else {
      title = `Playlist Not Found – ${config.brand.curatorName}`;
      robotsDirective = 'noindex, follow';
    }
  }

  const canonicalUrl = `${window.location.origin}${window.location.pathname}`;

  document.title = title;

  upsertMeta('meta[name="description"]', { name: 'description' }, description);
  upsertMeta('meta[name="author"]', { name: 'author' }, config.brand.curatorName);
  upsertMeta('meta[name="robots"]', { name: 'robots' }, robotsDirective);

  upsertCanonical(canonicalUrl);

  // OpenGraph tags
  upsertMeta('meta[property="og:type"]', { property: 'og:type' }, ogType);
  upsertMeta('meta[property="og:site_name"]', { property: 'og:site_name' }, config.brand.domainName);
  upsertMeta('meta[property="og:url"]', { property: 'og:url' }, canonicalUrl);
  upsertMeta('meta[property="og:title"]', { property: 'og:title' }, title);
  upsertMeta('meta[property="og:description"]', { property: 'og:description' }, description);
  if (socialImage) {
    upsertMeta('meta[property="og:image"]', { property: 'og:image' }, socialImage);
    upsertMeta('meta[property="og:image:alt"]', { property: 'og:image:alt' }, socialImageAlt);
  }

  // Twitter / X tags
  upsertMeta('meta[name="twitter:card"]', { name: 'twitter:card' }, 'summary_large_image');
  upsertMeta('meta[name="twitter:title"]', { name: 'twitter:title' }, title);
  upsertMeta('meta[name="twitter:description"]', { name: 'twitter:description' }, description);
  if (socialImage) {
    upsertMeta('meta[name="twitter:image"]', { name: 'twitter:image' }, socialImage);
    upsertMeta('meta[name="twitter:image:alt"]', { name: 'twitter:image:alt' }, socialImageAlt);
  }

  // Schema.org JSON-LD graph
  let jsonLdScript = document.getElementById(JSON_LD_SCRIPT_ID) as HTMLScriptElement | null;
  if (isAdminRoute || (isPlaylistDetail && !matchedPlaylist)) {
    if (jsonLdScript) jsonLdScript.remove();
    return;
  }

  if (!jsonLdScript) {
    jsonLdScript = document.createElement('script');
    jsonLdScript.id = JSON_LD_SCRIPT_ID;
    jsonLdScript.type = 'application/ld+json';
    document.head.appendChild(jsonLdScript);
  }

  const graphPayload = isProfileRoute
    ? buildAboutProfileGraph(config, canonicalUrl)
    : isPlaylistsIndex
    ? buildPlaylistsIndexGraph(config, canonicalUrl)
    : matchedPlaylist
    ? buildPlaylistDetailGraph(config, matchedPlaylist, canonicalUrl)
    : buildStructuredDataGraph(config, canonicalUrl);

  jsonLdScript.textContent = JSON.stringify(graphPayload);
}
