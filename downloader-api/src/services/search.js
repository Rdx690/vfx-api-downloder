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

export async function searchMedia(q, type, env) {
  const media = type === 'song' ? 'audio' : type === 'video' ? 'movies' : '(audio OR movies)';
  const docs = await advanced(
    `(title:(${q}) OR creator:(${q})) AND mediatype:${media} AND licenseurl:*creativecommons*`,
    ['identifier', 'downloads'], 8, env);

  const items = await Promise.all(docs.map(async (doc) => {
    try {
      const item = await archiveItem(doc.identifier, env);
      if (!item.files.length) return null;
      return {
        title: item.title, artist: item.channel, thumbnail: item.thumbnail, duration: item.duration,
        view_count: doc.downloads ?? null, source_url: item.source_url, license: item.license,
        available_formats: [...new Set(item.files.map((f) => f.format))]
      };
    } catch { return null; }
  }));
  return items.filter(Boolean);
}

export async function viewCount(id, env) {
  try {
    const [doc] = await advanced(`identifier:"${id.replace(/["\\]/g, '')}"`, ['downloads'], 1, env);
    return doc?.downloads ?? null;
  } catch { return null; }
}
