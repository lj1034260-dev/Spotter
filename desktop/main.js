'use strict';
/* SPOTTER CODE — app de Windows (Electron).
   O programa fica EMBUTIDO na pasta app/ e é aberto pelo endereço interno app://spotter/ (funciona sem internet).
   Segurança: janela isolada (sem Node), sem permissões de câmera/microfone/etc., só abre arquivos da pasta app/,
   só conversa com o seu Supabase, e links externos (somente https) abrem no navegador, nunca dentro do app. */
const { app, BrowserWindow, protocol, session, shell, Menu, net } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');
const { SCHEME, START_URL, CSP, resolveAppPath, isAppUrl, isSafeExternal } = require('./lib/safe');

const APP_DIR = path.join(__dirname, 'app');
let win = null;

protocol.registerSchemesAsPrivileged([
  { scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }
]);

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(start);
  app.on('window-all-closed', () => app.quit());
}

function openExternal(url) { if (isSafeExternal(url)) shell.openExternal(url); }

function start() {
  // 1) Servir os arquivos embutidos
  protocol.handle(SCHEME, async req => {
    const file = resolveAppPath(APP_DIR, req.url);
    if (!file) return new Response('Não encontrado', { status: 404 });
    try {
      const r = await net.fetch(pathToFileURL(file).toString());
      const h = new Headers(r.headers);
      h.set('Content-Security-Policy', CSP);
      h.set('X-Content-Type-Options', 'nosniff');
      return new Response(r.body, { status: r.status, headers: h });
    } catch { return new Response('Não encontrado', { status: 404 }); }
  });

  // 2) Nenhuma permissão especial (câmera, microfone, localização, notificações...)
  const ses = session.defaultSession;
  ses.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
  ses.setPermissionCheckHandler(() => false);

  // 3) Regras para qualquer janela criada
  app.on('web-contents-created', (_e, contents) => {
    contents.on('will-navigate', (e, url) => { if (!isAppUrl(url)) { e.preventDefault(); openExternal(url); } });
    contents.on('will-attach-webview', e => e.preventDefault());
    contents.setWindowOpenHandler(({ url }) => { openExternal(url); return { action: 'deny' }; });
  });

  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'Visualizar', submenu: [
      { role: 'reload', label: 'Recarregar' }, { type: 'separator' },
      { role: 'zoomIn', label: 'Aumentar zoom' }, { role: 'zoomOut', label: 'Diminuir zoom' }, { role: 'resetZoom', label: 'Zoom padrão' },
      { type: 'separator' }, { role: 'togglefullscreen', label: 'Tela cheia' }
    ] },
    { label: 'Janela', submenu: [{ role: 'minimize', label: 'Minimizar' }, { role: 'close', label: 'Fechar' }] }
  ]));

  win = new BrowserWindow({
    width: 1366, height: 860, minWidth: 360, minHeight: 560,
    show: false, autoHideMenuBar: true, backgroundColor: '#0c0c0d', title: 'SPOTTER CODE',
    icon: path.join(APP_DIR, 'icons', 'icon-512.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, nodeIntegration: false, sandbox: true,
      webSecurity: true, allowRunningInsecureContent: false, spellcheck: false,
      devTools: !app.isPackaged
    }
  });
  win.once('ready-to-show', () => win.show());
  win.on('closed', () => { win = null; });
  win.loadURL(START_URL);
}
