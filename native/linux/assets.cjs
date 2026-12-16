const path = require('node:path');
const { stat } = require('node:fs/promises');
const { createReadStream } = require('node:fs');
const { Readable } = require('node:stream');
const ORIGIN = 'strada://game';
const mime = {
  '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8', '.json':'application/json', '.webmanifest':'application/manifest+json',
  '.svg':'image/svg+xml', '.png':'image/png', '.webp':'image/webp',
  '.mp3':'audio/mpeg', '.wasm':'application/wasm', '.txt':'text/plain; charset=utf-8',
};

function bundledPath(root, uri) {
  try {
    const url = new URL(uri);
    if (url.protocol !== 'strada:' || url.host !== 'game' ||
        url.username || url.password) return null;
    const pathname = decodeURIComponent(url.pathname || '/');
    if (!pathname.startsWith('/') || pathname.startsWith('//') ||
        pathname.includes('\\') || pathname.includes('\0')) return null;
    const file = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
    const relative = path.relative(root, file);
    if (!relative || relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) return null;
    return file;
  } catch {
    return null;
  }
}

async function bundledResponse(root, request) {
  const { method, url } = request;
  if (!['GET', 'HEAD'].includes(method)) return new Response(null, { status: 405 });
  const file = bundledPath(root, url);
  if (!file) return new Response(null, { status: 404 });
  let info;
  try { info = await stat(file); } catch { return new Response(null, { status: 404 }); }
  if (!info.isFile()) return new Response(null, { status: 404 });
  const { size } = info;
  const headers = new Headers({
    'Content-Type': mime[path.extname(file)] || 'application/octet-stream',
    'Accept-Ranges': 'bytes', 'X-Content-Type-Options': 'nosniff',
  });
  const range = request.headers.get('range');
  let start = 0, end = size - 1, code = 200;
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    const invalid = () => new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
    if (!match || (!match[1] && !match[2])) return invalid();
    if (match[1]) {
      start = Number(match[1]);
      if (match[2]) end = Math.min(end, Number(match[2]));
    } else start = Math.max(0, size - Number(match[2]));
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= size || start > end) return invalid();
    code = 206;
    headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
  }
  headers.set('Content-Length', String(end - start + 1));
  const body = method === 'HEAD' || size === 0 ? null : Readable.toWeb(createReadStream(file, { start, end }));
  return new Response(body, { status: code, headers });
}

module.exports = { ORIGIN, bundledPath, bundledResponse };
