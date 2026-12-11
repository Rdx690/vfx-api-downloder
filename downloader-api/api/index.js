// Vercel adapter
import { handleRequest } from '../src/index.js';

export default {
  fetch(request) {
    const url = new URL(request.url);
    const path = url.searchParams.get('__path');
    if (path !== null) {
      url.pathname = `/api/${path}`;
      url.searchParams.delete('__path');
    }
    return handleRequest(new Request(url, { method: request.method, headers: request.headers }), process.env);
  }
};
