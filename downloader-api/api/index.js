// Vercel Node.js serverless adapter. The shared API remains platform-neutral.
import { Readable } from 'node:stream';
import { handleRequest } from '../src/index.js';

export default async function handler(req, res) {
  const url = new URL(req.url || '/', `https://${req.headers.host || 'localhost'}`);
  const routedPath = url.searchParams.get('__path');

  // vercel.json rewrites /api/<endpoint> to this function.
  if (routedPath !== null) {
    url.pathname = `/api/${routedPath}`;
    url.searchParams.delete('__path');
  }

  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers || {})) {
    if (Array.isArray(value)) value.forEach((item) => headers.append(name, item));
    else if (value !== undefined) headers.set(name, String(value));
  }

  const request = new Request(url, { method: req.method || 'GET', headers });
  const response = await handleRequest(request, process.env);

  res.statusCode = response.status;
  response.headers.forEach((value, name) => res.setHeader(name, value));

  if (!response.body || req.method === 'HEAD') return res.end();
  Readable.fromWeb(response.body).pipe(res);
}
