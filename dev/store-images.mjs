// Gera as imagens da loja (resources/*.png) com os ícones reais do plugin.
// Precisa do Chrome ou Edge instalado (ou defina CHROME com o caminho do executável).
import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const DEV = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(DEV, '..');
const OUT = path.join(ROOT, 'resources');
const I = await import(pathToFileURL(path.join(ROOT, 'br.com.meyrx.ulanzi.curl.ulanziPlugin', 'plugin', 'icons.js')).href);

const CHROME = process.env.CHROME || [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
].find((p) => fs.existsSync(p));
if (!CHROME) throw new Error('Chrome/Edge não encontrado. Defina CHROME=<caminho>.');

const W = 1280, H = 720;
const src = (svg) => I.toDataUrl(svg);
const key = (svg, label = '') => `<figure><img src="${src(svg)}"><figcaption>${label}</figcaption></figure>`;

const page = (body) => `<!doctype html><html><head><meta charset="utf-8"><style>
  * { box-sizing: border-box; margin: 0; }
  html, body { width: ${W}px; height: ${H}px; overflow: hidden; }
  body { background: radial-gradient(circle at 75% 30%, #123543 0%, #10141a 55%, #0a0b0f 100%);
         color: #f2f2f5; font-family: 'Segoe UI', Arial, sans-serif; display: flex; align-items: center; padding: 0 80px; gap: 64px; }
  h1 { font-size: 76px; font-weight: 800; letter-spacing: -2px; line-height: 1; }
  h2 { font-size: 30px; font-weight: 400; color: #a9c4cf; margin-top: 12px; }
  p  { font-size: 22px; color: #93a3ab; margin-top: 28px; line-height: 1.45; max-width: 470px; }
  code { font-family: Consolas, monospace; font-size: 18px; color: #4cc9f0; }
  .text { flex: 1; }
  .grid { display: grid; grid-template-columns: repeat(3, 170px); gap: 22px; padding: 26px; border-radius: 28px;
          background: #050507; box-shadow: 0 30px 80px rgba(0,0,0,.6), inset 0 0 0 2px #22262d; }
  .row  { display: flex; gap: 26px; }
  figure { display: flex; flex-direction: column; align-items: center; gap: 14px; }
  img { width: 170px; height: 170px; border-radius: 22px; display: block; }
  .row img { width: 190px; height: 190px; }
  figcaption { font-size: 19px; color: #a9c4cf; }
  figcaption:empty { display: none; }
  .center { display: flex; width: 100%; flex-direction: column; justify-content: center; align-items: center; gap: 40px; }
  .center h1 { font-size: 52px; letter-spacing: -1px; text-align: center; }
</style></head><body>${body}</body></html>`;

const deck = [
  I.idle('Luz sala', { icon: 'lampada', color: 'amarelo' }),
  I.idle('Tomada', { icon: 'tomada', color: 'verde' }),
  I.idle('Alexa', { icon: 'fala', color: 'ciano' }),
  I.idle('TV', { icon: 'tv', color: 'laranja' }),
  I.idle('Alarme', { icon: 'sino', color: 'vermelho' }),
  I.idle('Webhook', { icon: 'globo', color: 'roxo' }),
].map((s) => key(s)).join('');

const images = {
  'cover.png': page(`
    <div class="text"><h1>Curl</h1><h2>para Ulanzi Studio</h2>
      <p>Um botão para cada webhook ou API: Voice Monkey (Alexa), Home Assistant, IFTTT… Cole o comando <code>curl</code> e veja a resposta no próprio botão.</p></div>
    <div class="grid">${deck}</div>`),
  'screenshot-multi.png': page(`<div class="center">
    <h1>Liga e desliga no mesmo botão</h1>
    <div class="row">
      ${key(I.idle('Luz', { icon: 'power', color: 'verde' }), 'parado')}
      ${key(I.ok('OK', '1 clique'), '1 clique: liga')}
      ${key(I.ok('OK', '2 cliques'), '2 cliques: desliga')}
      ${key(I.ok('OK', 'segurar'), 'segurar: cena')}
    </div></div>`),
  'screenshot-respostas.png': page(`<div class="center">
    <h1>A resposta aparece no botão</h1>
    <div class="row">
      ${key(I.busy(), 'enviando')}
      ${key(I.ok('OK'), 'deu certo')}
      ${key(I.fail('HTTP 401'), 'erro da API')}
      ${key(I.fail('SEM CONEXÃO'), 'sem internet')}
      ${key(I.fail('TIMEOUT'), 'demorou')}
    </div></div>`),
  'screenshot-icones.png': page(`<div class="center">
    <h1>16 ícones, 9 cores ou a sua imagem</h1>
    <div class="row">
      ${key(I.idle('Luz', { icon: 'lampada', color: 'amarelo' }))}
      ${key(I.idle('Música', { icon: 'musica', color: 'rosa' }))}
      ${key(I.idle('Porta', { icon: 'cadeado', color: 'azul' }))}
      ${key(I.idle('Clima', { icon: 'termometro', color: 'laranja' }))}
      ${key(I.idle('Casa', { icon: 'casa', color: 'roxo' }))}
    </div></div>`),
};

fs.mkdirSync(OUT, { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'store-images-'));
for (const [name, html] of Object.entries(images)) {
  const htmlFile = path.join(tmp, name.replace('.png', '.html'));
  fs.writeFileSync(htmlFile, html);
  const png = path.join(OUT, name);
  execFileSync(CHROME, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
    `--user-data-dir=${path.join(tmp, 'profile')}`,
    `--window-size=${W},${H}`, `--screenshot=${png}`, pathToFileURL(htmlFile).href,
  ], { stdio: 'ignore' });
  console.log('ok', path.relative(ROOT, png));
}
fs.rmSync(tmp, { recursive: true, force: true });
