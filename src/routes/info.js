import { json } from '../utils/response.js';
import { mediaUrl } from '../utils/validation.js';
import { resolveMedia } from '../services/media.js';
import { viewCount } from '../services/search.js';

export default async ({ url, env }) => {
  const { id, files, ...item } = await resolveMedia(mediaUrl(url.searchParams.get('url'), env), env);
  return json({
    success: true,
    ...item,
    view_count: id ? await viewCount(id, env) : null,
    formats: files.map(({ url: direct, ...f }) => ({ ...f, download_url: direct }))
  });
};
