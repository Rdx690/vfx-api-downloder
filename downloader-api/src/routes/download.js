import { json, ApiError, CORS } from '../utils/response.js';
import { mediaUrl, format as checkFormat } from '../utils/validation.js';
import { resolveMedia, pickFile, safeFetch, MIME } from '../services/media.js';

function disposition(title, ext) {
  // Array.from keeps surrogate pairs whole; lone surrogates are dropped
  const clean = Array.from(String(title).replace(/[\x00-\x1f\x7f"\\/:*?<>|]/g, ''))
    .filter((c) => !/^[\uD800-\uDFFF]$/.test(c)).slice(0, 100).join('').trim() || 'media';
  const ascii = clean.replace(/[^\x20-\x7e]/g, '_');
  const utf = encodeURIComponent(clean).replace(/['()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
  return `attachment; filename="${ascii}.${ext}"; filename*=UTF-8''${utf}.${ext}`;
}

export default async ({ url, env, request }) => {
  const format = checkFormat(url.searchParams.get('format'));
  const item = await resolveMedia(mediaUrl(url.searchParams.get('url'), env), env);
  const file = pickFile(item, format);

  if (url.searchParams.get('json') === '1') {
    return json({
      success: true, title: item.title, thumbnail: item.thumbnail, duration: file.duration ?? item.duration,
      format, quality: file.quality, size: file.size, download_url: file.url
    });
  }

  const range = request.headers.get('range');
  const upstream = await safeFetch(file.url, env, {
    method: request.method,
    headers: { 'Accept-Encoding': 'identity', ...(range && { Range: range }) }
  });
  const isPage = (upstream.headers.get('content-type') || '').includes('text/html');
  if (![200, 206].includes(upstream.status) || isPage) {
    await upstream.body?.cancel();
    throw new ApiError(502, 'DOWNLOAD_FAILED', `Source returned ${isPage ? 'a web page' : 'HTTP ' + upstream.status}; this file cannot be downloaded`);
  }

  const headers = new Headers({ ...CORS, 'Content-Type': MIME[format], 'Content-Disposition': disposition(item.title, format) });
  for (const h of ['content-length', 'content-range', 'accept-ranges']) {
    const v = upstream.headers.get(h);
    if (v) headers.set(h, v);
  }
  return new Response(upstream.body, { status: upstream.status, headers });
};
