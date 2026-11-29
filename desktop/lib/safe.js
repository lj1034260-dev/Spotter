'use strict';
/* SPOTTER CODE desktop — funções de segurança puras (sem Electron), para poderem ser testadas.
   - resolveAppPath: transforma um endereço app://spotter/... em um arquivo DENTRO da pasta do programa (nunca fora dela).
   - isAppUrl / isSafeExternal: decidem o que a janela pode abrir.
   - CSP: lista do que a página tem permissão de carregar/contatar. */
const path = require('path');

const SCHEME = 'app';
const HOST = 'spotter';
const SUPABASE = 'https://eozykzwnnvgkwazhokbo.supabase.co';   // deve ser igual ao supabase-config.js (há teste para isso)
const START_URL = `${SCHEME}://${HOST}/index.html`;

const CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self' ${SUPABASE} ${SUPABASE.replace('https:', 'wss:')}`,
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'"
].join('; ');

function resolveAppPath(root, urlStr) {
  let u;
  try { u = new URL(urlStr); } catch { return null; }
  if (u.protocol !== SCHEME + ':' || u.hostname !== HOST) return null;
  let p;
  try { p = decodeURIComponent(u.pathname); } catch { return null; }
  if (p.includes('\0') || p.includes('\\')) return null;
  if (p === '/' || p === '') p = '/index.html';
  const base = path.resolve(root);
  const full = path.resolve(base, '.' + p);
  if (full !== base && !full.startsWith(base + path.sep)) return null;
  return full;
}

function isAppUrl(urlStr) {
  try { const u = new URL(urlStr); return u.protocol === SCHEME + ':' && u.hostname === HOST; } catch { return false; }
}

function isSafeExternal(urlStr) {
  try { const u = new URL(urlStr); return u.protocol === 'https:' && !u.username && !u.password; } catch { return false; }
}

module.exports = { SCHEME, HOST, SUPABASE, START_URL, CSP, resolveAppPath, isAppUrl, isSafeExternal };
