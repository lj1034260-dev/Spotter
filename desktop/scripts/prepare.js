'use strict';
/* Monta a pasta desktop/app/ com o programa + bibliotecas EMBUTIDAS (sem CDN), para o app abrir offline.
   Uso: node scripts/prepare.js [pastaDoPrograma] [pastaDeSaida] [node_modules]
   Roda no GitHub Actions depois de "npm install" (que baixa as bibliotecas). */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..', '..'));
const OUT = path.resolve(process.argv[3] || path.join(__dirname, '..', 'app'));
const NM = path.resolve(process.argv[4] || path.join(__dirname, '..', 'node_modules'));

const FILES = ['index.html', 'style.css', 'script.js', 'cloud.js', 'supabase-config.js', 'data-incidencia.js', 'data-edital.js', 'data-edital-prf.js', 'data-assets.js', 'manifest.webmanifest'];
const fail = m => { console.error('ERRO: ' + m); process.exit(1); };
const need = (p, what) => { if (!fs.existsSync(p)) fail(`${what} não encontrado: ${p}`); return p; };
const first = (base, list, what) => { for (const r of list) { const p = path.join(base, r); if (fs.existsSync(p)) return p; } fail(`${what}: nenhum destes existe em ${base}: ${list.join(', ')}`); };
const copy = (from, to) => { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to); };
const copyDir = (from, to) => { fs.mkdirSync(to, { recursive: true }); for (const f of fs.readdirSync(from)) { const a = path.join(from, f), b = path.join(to, f); fs.statSync(a).isDirectory() ? copyDir(a, b) : copy(a, b); } };

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

/* 1) arquivos do programa */
for (const f of FILES) copy(need(path.join(ROOT, f), 'Arquivo do programa'), path.join(OUT, f));
copyDir(need(path.join(ROOT, 'icons'), 'Pasta icons'), path.join(OUT, 'icons'));

/* 2) bibliotecas */
const V = path.join(OUT, 'vendor');
copy(first(path.join(NM, 'chart.js'), ['dist/chart.umd.min.js', 'dist/chart.umd.js'], 'Chart.js'), path.join(V, 'chart.umd.js'));
copy(need(path.join(NM, 'xlsx/dist/xlsx.full.min.js'), 'SheetJS'), path.join(V, 'xlsx.full.min.js'));
copy(need(path.join(NM, '@supabase/supabase-js/dist/umd/supabase.js'), 'supabase-js'), path.join(V, 'supabase.js'));
const FA = path.join(NM, '@fortawesome/fontawesome-free');
copy(need(path.join(FA, 'css/all.min.css'), 'Font Awesome (css)'), path.join(V, 'fontawesome/css/all.min.css'));
copyDir(need(path.join(FA, 'webfonts'), 'Font Awesome (fontes)'), path.join(V, 'fontawesome/webfonts'));

/* 3) fontes (Inter, IBM Plex Mono, UnifrakturCook) -> fonts.css local */
const FONTS = [['inter', 'Inter', [400, 500, 600, 700]], ['ibm-plex-mono', 'IBM Plex Mono', [400, 500]], ['unifrakturcook', 'UnifrakturCook', [700]]];
let css = '/* gerado por prepare.js */\n';
for (const [pkg, family, weights] of FONTS) for (const w of weights) {
  const file = `${pkg}-latin-${w}-normal.woff2`;
  copy(need(path.join(NM, '@fontsource', pkg, 'files', file), `Fonte ${family} ${w}`), path.join(V, 'fonts', file));
  css += `@font-face{font-family:'${family}';font-style:normal;font-weight:${w};font-display:swap;src:url(${file}) format('woff2');}\n`;
}
fs.writeFileSync(path.join(V, 'fonts/fonts.css'), css);

/* 4) index.html: troca CDN por arquivos locais e tira o script "inline" (a política de segurança do app não aceita) */
let html = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8');
const sub = (re, rep, what) => { if (!re.test(html)) fail(`index.html: não achei ${what} (o index.html mudou? atualize scripts/prepare.js)`); html = html.replace(re, rep); };
html = html.replace(/\s*<link rel="preconnect"[^>]*>/g, '');
sub(/<link href="https:\/\/fonts\.googleapis\.com[^>]*>/, '<link href="vendor/fonts/fonts.css" rel="stylesheet">', 'o link das fontes do Google');
sub(/<link rel="stylesheet" href="https:\/\/cdnjs\.cloudflare\.com[^>]*font-awesome[^>]*>/, '<link rel="stylesheet" href="vendor/fontawesome/css/all.min.css">', 'o link do Font Awesome');
sub(/<script src="https:\/\/cdn\.jsdelivr\.net\/npm\/chart\.js[^"]*"><\/script>/, '<script src="vendor/chart.umd.js"></script>', 'Chart.js');
sub(/<script src="https:\/\/cdn\.jsdelivr\.net\/npm\/xlsx[^"]*"><\/script>/, '<script src="vendor/xlsx.full.min.js"></script>', 'SheetJS');
sub(/<script src="https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase[^"]*"><\/script>/, '<script src="vendor/supabase.js"></script>', 'supabase-js');
const inl = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
if (inl.length !== 1) fail(`esperava 1 script inline no index.html, achei ${inl.length}`);
fs.writeFileSync(path.join(OUT, 'boot-check.js'), inl[0][1].trim() + '\n');
html = html.replace(inl[0][0], '<script src="boot-check.js"></script>');
if (/(?:src|href)\s*=\s*["']https?:\/\//i.test(html)) fail('sobrou referência externa (http/https) no index.html');
if (/https?:\/\//.test(fs.readFileSync(path.join(OUT, 'style.css'), 'utf8'))) fail('style.css contém endereço externo');
fs.writeFileSync(path.join(OUT, 'index.html'), html);
console.log('OK: programa embutido montado em ' + OUT);
