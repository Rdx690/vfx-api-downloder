// Offline tests: the upstream (archive.org) is mocked
import test from 'node:test';
import assert from 'node:assert/strict';
import { handleRequest } from '../src/index.js';

const meta = {
  metadata: { title: 'Demo Song', creator: 'Artist', licenseurl: 'https://creativecommons.org/licenses/by/4.0/' },
  files: [{ name: 'demo.mp3', length: '3:00', size: '4' }, { name: 'demo.mp4', length: '180', height: '480' }]
};

globalThis.fetch = async (u) => {
  const url = new URL(u);
  if (url.pathname.startsWith('/metadata/')) return Response.json(meta);
  if (url.pathname === '/advancedsearch.php') return Response.json({ response: { docs: [{ identifier: 'demo', downloads: 7 }] } });
  if (url.hostname === 'itunes.apple.com') return Response.json({ resultCount: 1, results: [{ trackId: 123, trackName: 'iTunes Demo', artistName: 'iTunes Artist', previewUrl: 'https://audio.example/preview.m4a', trackTimeMillis: 180000 }] });
  if (url.pathname.includes('evil')) return new Response(null, { status: 302, headers: { location: 'https://evil.example/x' } });
  return new Response('DATA', { headers: { 'content-length': '4' } });
};

const call = (path, env = { RATE_LIMIT_PER_MINUTE: 1000 }) => handleRequest(new Request('https://api.test' + path), env);
const item = encodeURIComponent('https://archive.org/details/demo');

test('health', async () => assert.equal((await call('/api/health')).status, 200));

test('search', async () => {
  const body = await (await call('/api/search?q=demo')).json();
  assert.equal(body.results.length, 2);
  const archive = body.results.find((x) => x.provider === 'internet_archive');
  const itunes = body.results.find((x) => x.provider === 'itunes');
  assert.equal(archive.duration, 180);
  assert.deepEqual(archive.available_formats, ['mp3', 'mp4']);
  assert.equal(itunes.preview_url, 'https://audio.example/preview.m4a');
  assert.equal(itunes.downloadable, false);
});

test('info', async () => {
  const body = await (await call(`/api/info?url=${item}`)).json();
  assert.equal(body.view_count, 7);
  assert.equal(body.formats.length, 2);
});

for (const [format, mime] of [['mp3', 'audio/mpeg'], ['mp4', 'video/mp4']]) {
  test(`download ${format}`, async () => {
    const res = await call(`/api/download?url=${item}&format=${format}`);
    assert.equal(res.headers.get('content-type'), mime);
    assert.match(res.headers.get('content-disposition'), new RegExp(`Demo Song\\.${format}`));
    assert.equal(await res.text(), 'DATA');
  });
}

test('download json', async () => {
  const body = await (await call(`/api/download?url=${item}&format=mp3&json=1`)).json();
  assert.equal(body.download_url, 'https://archive.org/download/demo/demo.mp3');
});

test('errors', async () => {
  assert.equal((await call('/api/search')).status, 400);
  assert.equal((await call(`/api/download?url=${item}&format=avi`)).status, 400);
  assert.equal((await call('/api/info?url=https://youtube.com/watch')).status, 403);
  assert.equal((await call('/api/nope')).status, 404);
  const env = { ALLOWED_HOSTS: 'my.host' };
  assert.equal((await call('/api/info?url=https://my.host/evil.mp3', env)).status, 403);
});

test('rate limit', async () => {
  let res;
  for (let i = 0; i < 3; i++) res = await call('/api/search', { RATE_LIMIT_PER_MINUTE: 1 });
  assert.equal(res.status, 429);
});
