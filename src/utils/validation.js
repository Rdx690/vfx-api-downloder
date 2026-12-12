import { ApiError } from './response.js';

const bad = (message) => new ApiError(400, 'INVALID_INPUT', message);

export function query(value) {
  const q = (value || '').replace(/[+\-&|!(){}\[\]^"~*?:\\\/]/g, ' ')
    .replace(/\b(AND|OR|NOT)\b/g, ' ').replace(/\s+/g, ' ').trim();
  if (!q || q.length > 100) throw bad('q is required (1-100 characters)');
  return q;
}

export function format(value) {
  if (value !== 'mp3' && value !== 'mp4') throw bad('format must be mp3 or mp4');
  return value;
}

export const allowedHosts = (env) =>
  (env.ALLOWED_HOSTS || '').split(',').map((h) => h.trim().toLowerCase()).filter(Boolean);

export function isTrusted(url, env) {
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return false;
  const host = url.hostname.toLowerCase();
  return host === 'archive.org' || host.endsWith('.archive.org') || host === 'itunes.apple.com' || allowedHosts(env).includes(host);
}

export function mediaUrl(value, env) {
  let url;
  try { url = new URL(value); } catch { throw bad('url must be a valid absolute URL'); }
  if (!isTrusted(url, env)) {
    throw new ApiError(403, 'SOURCE_NOT_SUPPORTED',
      'Only archive.org openly licensed items and hosts listed in ALLOWED_HOSTS (https) are supported');
  }
  return url;
}
