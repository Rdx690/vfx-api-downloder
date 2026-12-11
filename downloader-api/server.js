// Optional plain Node.js server (local testing / VPS)
import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { handleRequest } from './src/index.js';

createServer(async (req, res) => {
  try {
    const headers = { ...req.headers, 'x-forwarded-for': req.socket.remoteAddress };
    delete headers['cf-connecting-ip'];
    const request = new Request(new URL(req.url, 'http://localhost'), { method: req.method, headers });
    const response = await handleRequest(request, process.env);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    if (response.body && req.method !== 'HEAD') await pipeline(Readable.fromWeb(response.body), res);
    else res.end();
  } catch {
    res.destroy();
  }
}).listen(process.env.PORT || 3000, () => console.log(`http://localhost:${process.env.PORT || 3000}/api/health`));
