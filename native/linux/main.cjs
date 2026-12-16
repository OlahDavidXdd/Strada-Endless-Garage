const { app, BrowserWindow, protocol, session } = require('electron');
const path = require('node:path');
const { ORIGIN, bundledPath, bundledResponse } = require('./assets.cjs');

const root = path.join(__dirname, 'game');
const smoke = process.argv.includes('--offline-smoke');
protocol.registerSchemesAsPrivileged([{
  scheme: 'strada',
  privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true },
}]);

if (!app.requestSingleInstanceLock() && !smoke) app.quit();
app.on('second-instance', () => BrowserWindow.getAllWindows()[0]?.focus());
app.on('window-all-closed', () => app.quit());

app.whenReady().then(async () => {
  const partition = smoke ? 'strada-test' : 'persist:strada-offline';
  const siteSession = session.fromPartition(partition);
  // Protocol handlers are registered per session. Restrict the renderer to
  // bundled game files and in-memory engine resources; no remote URLs.
  siteSession.protocol.handle('strada', request => bundledResponse(root, request));
  siteSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] }, (_, done) => done({ cancel: true }));
  siteSession.setPermissionRequestHandler((_contents, _permission, finish) => finish(false));
  siteSession.setPermissionCheckHandler(() => false);
  const win = new BrowserWindow({
    width: 1280, height: 800, minWidth: 560, minHeight: 420, show: !smoke,
    title: 'Strada — Endless Garage', icon: path.join(root, 'icons', 'strada-512.png'),
    backgroundColor: '#101316', autoHideMenuBar: true,
    webPreferences: { partition, sandbox: true, nodeIntegration: false, contextIsolation: true },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event, url) => { if (!bundledPath(root, url)) event.preventDefault(); });
  await win.loadURL(ORIGIN + '/?offline=1' + (smoke ? '&diagnostics=1' : ''));
  if (!smoke) return;
  const summary = await win.webContents.executeJavaScript(`(async () => {
    const manifest = await (await fetch('./strada.webmanifest')).json();
    const part = await fetch('./models/0.car');
    const remoteBlocked = await fetch('https://example.com').then(() => false, () => true);
    return { title: document.title, local: location.href, modelOK: part.ok,
      manifestOK: manifest.short_name === 'Strada', remoteBlocked };
  })()`);
  console.log(JSON.stringify(summary));
  app.exit(summary.modelOK && summary.manifestOK && summary.remoteBlocked ? 0 : 1);
}).catch(error => {
  console.error(error.message);
  app.exit(1);
});
