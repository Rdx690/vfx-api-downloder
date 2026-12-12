import health from './routes/health.js';
import search from './routes/search.js';
import info from './routes/info.js';
import download from './routes/download.js';
import { ApiError, CORS, fail } from './utils/response.js';

const routes = { '/api/health': health, '/api/search': search, '/api/info': info, '/api/download': download };
const hits = new Map(); // per-instance, best-effort rate limit

function rateLimit(request, env) {
  const ip = request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
  const max = Number(env.RATE_LIMIT_PER_MINUTE) || 30;
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  let entry = hits.get(ip);
  if (!entry || now > entry.reset) hits.set(ip, (entry = { count: 0, reset: now + 60000 }));
  if (++entry.count > max) throw new ApiError(429, 'RATE_LIMITED', 'Too many requests, try again in a minute');
}

export async function handleRequest(request, env = {}) {
  try {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (!['GET', 'HEAD'].includes(request.method)) throw new ApiError(405, 'METHOD_NOT_ALLOWED', 'Only GET is supported');
    const url = new URL(request.url);
    const route = routes[url.pathname.replace(/\/+$/, '')];
    if (!route) throw new ApiError(404, 'NOT_FOUND', 'Unknown endpoint');
    if (route !== health) {
      rateLimit(request, env);
      if (env.API_KEY && url.searchParams.get('key') !== env.API_KEY && request.headers.get('x-api-key') !== env.API_KEY) {
        throw new ApiError(401, 'UNAUTHORIZED', 'Missing or wrong API key');
      }
    }
    return await route({ request, url, env });
  } catch (e) {
    return fail(e);
  }
}

// Cloudflare Workers entry point
export default { fetch: (request, env) => handleRequest(request, env) };
