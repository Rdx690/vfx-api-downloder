import { ApiError } from '../utils/response.js';
import { safeFetch, archiveItem } from './media.js';

async function advanced(q, fields, rows, env) {
  const url = new URL('https://archive.org/advancedsearch.php');
  url.searchParams.set('q', q);
  for (const f of fields) url.searchParams.append('fl[]', f);
  url.searchParams.set('rows', rows);
  url.searchParams.set('output', 'json');
  const res = await safeFetch(url, env);
  if (!res.ok) throw new ApiError(502, 'UPSTREAM_ERROR', 'Search source failed');
  return (await res.json()).response?.docs || [];
}

async function searchInternetArchive(q, type, env) {
  const media = type === 'song' ? 'audio' : type === 'video' ? 'movies' : '(audio OR movies)';
  const docs = await advanced(
    `(title:(${q}) OR creator:(${q})) AND mediatype:${media} AND licenseurl:*creativecommons*`,
    ['identifier', 'downloads'], 12, env);

  const items = await Promise.all(docs.map(async (doc) => {
    try {
      const item = await archiveItem(doc.identifier, env);
      if (!item.files.length) return null;
      return {
        id: item.id, provider: 'internet_archive', title: item.title,
        artist: item.channel, album: null, thumbnail: item.thumbnail,
        duration: item.duration, view_count: doc.downloads ?? null,
        source_url: item.source_url, license: item.license,
        preview_url: null, downloadable: true,
        available_formats: [...new Set(item.files.map((f) => f.format))]
      };
    } catch { return null; }
  }));
  return items.filter(Boolean);
}

// Apple's public Search API supplies discovery metadata and short previews,
// not full-track download rights or full-length audio files.
async function searchItunes(q, env) {
  const url = new URL('https://itunes.apple.com/search');
  url.searchParams.set('term', q);
  url.searchParams.set('entity', 'song');
  url.searchParams.set('country', 'IN');
  url.searchParams.set('limit', '25');
  try {
    const res = await safeFetch(url, env);
    if (!res.ok) return [];
    const data = await res.json();
    return (data.results || []).map((track) => ({
      id: String(track.trackId || ''), provider: 'itunes',
      title: track.trackName || 'Unknown title', artist: track.artistName || 'Unknown artist',
      album: track.collectionName || null,
      thumbnail: (track.artworkUrl100 || '').replace('100x100bb', '600x600bb') || null,
      duration: track.trackTimeMillis ? Math.round(track.trackTimeMillis / 1000) : null,
      view_count: null, source_url: track.trackViewUrl || null,
      license: 'Apple Music preview only; follow Apple terms',
      preview_url: track.previewUrl || null, downloadable: false,
      available_formats: track.previewUrl ? ['preview'] : []
    }));
  } catch { return []; }
}

export async function searchMedia(q, type, env) {
  const jobs = [searchInternetArchive(q, type, env)];
  if (!type || type === 'song') jobs.push(searchItunes(q, env));
  const settled = await Promise.allSettled(jobs);
  const results = settled.flatMap((r) => r.status === 'fulfilled' ? r.value : []);
  const seen = new Set();
  return results.filter((item) => {
    const key = `${(item.title || '').toLowerCase()}|${(item.artist || '').toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export async function viewCount(id, env) {
  try {
    const [doc] = await advanced(`identifier:"${id.replace(/["\\]/g, '')}"`, ['downloads'], 1, env);
    return doc?.downloads ?? null;
  } catch { return null; }
}
