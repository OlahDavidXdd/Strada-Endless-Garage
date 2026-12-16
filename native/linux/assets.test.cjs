const assert = require('node:assert/strict');
const test = require('node:test');
const { bundledPath } = require('./assets.cjs');
const root = '/opt/strada/game';
test('serves bundled resources on the private app origin', () => {
  assert.equal(bundledPath(root, 'strada://game/?offline=1'), root + '/index.html');
  assert.equal(bundledPath(root, 'strada://game/models/0.car'), root + '/models/0.car');
  assert.equal(bundledPath(root, 'strada://game/assets/a%20b.js'), root + '/assets/a b.js');
});
test('rejects network origins and escaping filesystem paths', () => {
  for (const uri of ['https://game/foo', 'strada://other/foo', 'strada://user@game/foo',
    'strada://game/%2fetc/passwd', 'strada://game/..%2fpasswd', 'strada://game/%00',
    'strada://game/%5cpasswd']) assert.equal(bundledPath(root, uri), null, uri);
});

test('serves scripts, rejects missing assets, and handles audio byte ranges', async t => {
  const fs = require('node:fs/promises');
  const os = require('node:os');
  const path = require('node:path');
  const { bundledResponse } = require('./assets.cjs');
  const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'strada-linux-test-'));
  t.after(() => fs.rm(folder, { recursive: true, force: true }));
  await fs.writeFile(path.join(folder, 'module.js'), 'export default 1;');
  await fs.writeFile(path.join(folder, 'audio.mp3'), 'ABCDE');
  const r = (url, init) => bundledResponse(folder, new Request('strada://game/' + url, init));
  const script = await r('module.js');
  assert.match(script.headers.get('Content-Type'), /^text\/javascript/);
  assert.equal(await script.text(), 'export default 1;');
  const audio = await r('audio.mp3', { headers: { range: 'bytes=1-3' } });
  assert.equal(audio.status, 206);
  assert.equal(audio.headers.get('Content-Range'), 'bytes 1-3/5');
  assert.equal(await audio.text(), 'BCD');
  const empty = await r('audio.mp3', {method:'HEAD'});
  assert.equal(empty.headers.get('Content-Length'), '5');
  assert.equal(await empty.text(), '');
  assert.equal((await r('audio.mp3', { headers: { range: 'bytes=9-20' } })).status, 416);
  assert.equal((await r('missing.js')).status, 404);
});
