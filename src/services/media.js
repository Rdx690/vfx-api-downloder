import { ApiError } from '../utils/response.js';
import { isTrusted, allowedHosts } from '../utils/validation.js';

export const MIME = { mp3: 'audio/mpeg', mp4: 'video/mp4' };

// fetch that re-validates every redirect hop (SSRF protection)
export async function safeFetch(url, env, init = {}) {
  let current = new URL(url);
  for (let hop = 0; hop < 5; hop++) {
    if (!isTrusted(current, env)) throw new ApiError(403, 'SOURCE_NOT_SUPPORTED', 'Redirected to an untrusted host');
    let res;
    try {
      res = await fetch(current.href, {
        ...init,
        redirect: 'manual',
        headers: { 'User-Agent': 'SOURAJITVFX-Downloader/1.0', ...init.headers }
      });
    } catch {
      throw new ApiError(502, 'UPSTREAM_ERROR', 'Could not reach the media source');
    }
    const location = res.headers.get('location');
    if (res.status >= 300 && res.status < 400 && location) {
      current = new URL(location, current);
      continue;
    }
    return res;
  }
  throw new ApiError(502, 'UPSTREAM_ERROR', 'Too many redirects');
}

export const isOpenLicense = (license) => /^https?:\/\/creativecommons\.org\//i.test(license || '');

const first = (v) => (Array.isArray(v) ? v.join(', ') : v ?? null);

export function seconds(length) {
  if (!length) return null;
  const n = String(length).split(':').reduce((total, part) => total * 60 + Number(part), 0);
  return Number.isFinite(n) ? Math.round(n) : null;
}

const fileUrl = (id, name) =>
  `https://archive.org/download/${encodeURIComponent(id)}/${name.split('/').map(encodeURIComponent).join('/')}`;

export async function archiveItem(id, env) {
  const res = await safeFetch(`https://archive.org/metadata/${encodeURIComponent(id)}`, env);
  if (!res.ok) throw new ApiError(502, 'UPSTREAM_ERROR', 'Internet Archive metadata request failed');
  const data = await res.json();
  const meta = data.metadata;
  if (!meta || data.is_dark) throw new ApiError(404, 'NOT_FOUND', 'Media item not found');
  if (!isOpenLicense(meta.licenseurl) || meta['access-restricted-item'] === 'true') {
    throw new ApiError(403, 'NOT_PERMITTED', 'This item has no Creative Commons / public domain licence or is restricted');
  }

  const files = (data.files || [])
    .filter((f) => /\.(mp3|mp4)$/i.test(f.name) && f.private !== 'true')
    .map((f) => ({
      name: f.name,
      format: f.name.slice(-3).toLowerCase(),
      quality: f.format || null,
      bitrate: f.bitrate ? Number(f.bitrate) : null,
      width: f.width ? Number(f.width) : null,
      height: f.height ? Number(f.height) : null,
      size: f.size ? Number(f.size) : null,
      duration: seconds(f.length),
      url: fileUrl(id, f.name)
    }));

  return {
    id,
    title: first(meta.title) || id,
    description: first(meta.description),
    channel: first(meta.creator) || first(meta.uploader),
    upload_date: meta.publicdate || meta.addeddate || null,
    license: meta.licenseurl,
    thumbnail: `https://archive.org/services/img/${encodeURIComponent(id)}`,
    duration: files.find((f) => f.duration)?.duration ?? null,
    source_url: `https://archive.org/details/${encodeURIComponent(id)}`,
    files
  };
}

// Resolve any supported URL to one common shape
export async function resolveMedia(url, env) {
  let parts;
  try { parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent); }
  catch { throw new ApiError(400, 'INVALID_INPUT', 'Malformed URL'); }
  const isArchive = url.hostname === 'archive.org' || url.hostname === 'www.archive.org';

  if (isArchive && ['details', 'download'].includes(parts[0]) && parts[1]) {
    const item = await archiveItem(parts[1], env);
    const wanted = parts.slice(2).join('/');
    if (wanted) {
      item.files = item.files.filter((f) => f.name === wanted);
      item.duration = item.files[0]?.duration ?? null;
    }
    return item;
  }

  const name = parts.at(-1) || '';
  const ext = name.split('.').pop().toLowerCase();
  if (!allowedHosts(env).includes(url.hostname) || !name.includes('.') || !Object.hasOwn(MIME, ext)) {
    throw new ApiError(422, 'UNSUPPORTED_URL', 'Use an archive.org item URL, or a direct .mp3/.mp4 URL on an allowed host');
  }
  const head = await safeFetch(url, env, { method: 'HEAD' });
  if (!head.ok) throw new ApiError(502, 'UPSTREAM_ERROR', `Source returned HTTP ${head.status}`);
  const size = Number(head.headers.get('content-length')) || null;
  return {
    id: null, title: name.slice(0, -4), description: null, channel: null, upload_date: null,
    license: null, thumbnail: null, duration: null, source_url: url.href,
    files: [{ name, format: ext, quality: 'original', bitrate: null, width: null, height: null, size, duration: null, url: url.href }]
  };
}

// Best existing file (resolution, bitrate, size). No transcoding.
export function pickFile(item, format) {
  const list = item.files.filter((f) => f.format === format)
    .sort((a, b) => (b.height || 0) - (a.height || 0) || (b.bitrate || 0) - (a.bitrate || 0) || (b.size || 0) - (a.size || 0));
  if (!list.length) throw new ApiError(404, 'FORMAT_UNAVAILABLE', `No ${format.toUpperCase()} file is available for this media`);
  return list[0];
}
