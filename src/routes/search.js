import { json, ApiError } from '../utils/response.js';
import { query } from '../utils/validation.js';
import { searchMedia } from '../services/search.js';

export default async ({ url, env }) => {
  const q = query(url.searchParams.get('q'));
  const type = url.searchParams.get('type');
  if (type && type !== 'song' && type !== 'video') throw new ApiError(400, 'INVALID_INPUT', 'type must be song or video');
  const results = await searchMedia(q, type, env);
  return json({ success: true, query: q, count: results.length, results });
};
