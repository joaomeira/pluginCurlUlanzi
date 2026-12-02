import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

import UlanziApi from './ulanzi-api/index.js';
import * as icons from './icons.js';
import { runCurl, parseCommand, hostOf, CURL_BIN } from './curl.js';

const PLUGIN_UUID = 'br.com.meyrx.curl';
const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ---- log em arquivo (pasta do plugin). Nunca grava o comando: ele pode ter tokens.
const LOG_FILE = path.join(__dirname, '..', 'curl-plugin.log');
try { if (fs.statSync(LOG_FILE).size > 256 * 1024) fs.writeFileSync(LOG_FILE, ''); } catch {}
function log(msg) {
  try { fs.appendFileSync(LOG_FILE, `[${new Date().toISOString()}] ${msg}\n`); } catch {}
}
process.on('uncaughtException', (e) => log(`uncaughtException: ${e.stack || e}`));
process.on('unhandledRejection', (e) => log(`unhandledRejection: ${e?.stack || e}`));

// O SDK imprime cada mensagem enviada; corta esse barulho
const _warn = console.warn;
console.warn = (...a) => { if (typeof a[0] === 'string' && (a[0].startsWith('[ULANZIDECK] send') || a[0].startsWith('===---setSettings'))) return; _warn(...a); };

// ---- estado -----------------------------------------------------------------
const $UD = new UlanziApi();
const actions = new Map(); // context -> { settings, active, running, flash, flashTimer, lastSent }

function ensure(jsn) {
  const ctx = jsn.context;
  let a = actions.get(ctx);
  if (!a) {
    a = { settings: {}, active: true, running: false, flash: null, flashTimer: null, lastSent: '' };
    actions.set(ctx, a);
  }
  if (jsn.param && typeof jsn.param === 'object') a.settings = { ...a.settings, ...jsn.param };
  return a;
}

const titleOf = (a) => String(a.settings.title || '').trim() || 'CURL';
const commandOf = (a) => String(a.settings.command || '').trim();

function hostLabel(cmd) {
  try { return hostOf(parseCommand(cmd)); } catch { return ''; }
}

// Imagem escolhida pelo usuário: a tela de configuração já manda pronta (196x196, com o título)
const customImage = (a) => {
  const d = a.settings.icon === 'image' ? String(a.settings.iconData || '') : '';
  return /^data:image\/(png|jpeg|svg\+xml);base64,/.test(d) ? d : '';
};

// Devolve a data URL do botão no estado atual. Respostas (enviando/ok/erro) sempre por cima.
function viewFor(a) {
  if (a.flash) return icons.toDataUrl(a.flash);
  const cmd = commandOf(a);
  const img = customImage(a);
  if (img) return img;
  const look = { icon: a.settings.icon, color: a.settings.color };
  if (!cmd) return icons.toDataUrl(icons.idle(titleOf(a), { ...look, sub: 'configurar', dim: true }));
  return icons.toDataUrl(icons.idle(titleOf(a), { ...look, sub: a.settings.title ? '' : hostLabel(cmd) }));
}

function render(ctx) {
  const a = actions.get(ctx);
  if (!a || !a.active) return;
  const url = viewFor(a);
  if (url === a.lastSent) return;
  a.lastSent = url;
  $UD.setBaseDataIcon(ctx, url);
}

function flash(ctx, svg, ms) {
  const a = actions.get(ctx);
  if (!a) return;
  clearTimeout(a.flashTimer);
  a.flash = svg;
  render(ctx);
  if (ms) a.flashTimer = setTimeout(() => { a.flash = null; render(ctx); }, ms);
}

// ---- ação -------------------------------------------------------------------
async function press(ctx) {
  const a = actions.get(ctx);
  if (!a || a.running) return;
  const cmd = commandOf(a);
  if (!cmd) {
    $UD.showAlert(ctx);
    flash(ctx, icons.fail('CONFIGURE', 'sem comando'), 2000);
    return;
  }

  a.running = true;
  flash(ctx, icons.busy());
  const r = await runCurl(cmd, { timeoutSec: Number(a.settings.timeout) > 0 ? Number(a.settings.timeout) : 20 });
  a.running = false;
  log(`"${titleOf(a)}" ${hostLabel(cmd) || '(sem host)'} -> ${r.ok ? 'ok' : 'falha'} ${r.label} exit=${r.exitCode} ${r.ms}ms${r.ok ? '' : ` ${r.stderr.slice(0, 200)}`}`);

  if (r.ok) flash(ctx, icons.ok(r.label === 'HTTP 200' ? 'OK' : r.label), 1500);
  else {
    $UD.showAlert(ctx);
    flash(ctx, icons.fail(r.label), 3000);
  }
}

// ---- eventos do Ulanzi Studio -------------------------------------------------
const safe = (fn) => (jsn) => { try { Promise.resolve(fn(jsn)).catch((e) => log(`erro: ${e.stack || e}`)); } catch (e) { log(`erro: ${e.stack || e}`); } };
const refresh = (jsn) => { const a = ensure(jsn); a.lastSent = ''; render(jsn.context); };

$UD.connect(PLUGIN_UUID);

$UD.onConnected(safe(() => log(`Conectado ao Ulanzi Studio (curl: ${CURL_BIN})`)));
$UD.onClose(safe(() => { log('Ulanzi Studio fechou a conexão; encerrando'); setTimeout(() => process.exit(0), 200); }));

$UD.onAdd(safe(refresh));
$UD.onParamFromApp(safe(refresh));
$UD.onParamFromPlugin(safe(refresh));
$UD.onSetActive(safe((jsn) => {
  const a = ensure(jsn);
  a.active = jsn.active === true || String(jsn.active) === 'true';
  if (a.active) { a.lastSent = ''; render(jsn.context); }
}));
$UD.onRun(safe((jsn) => { ensure(jsn); return press(jsn.context); }));
$UD.onClear(safe((jsn) => {
  for (const item of jsn.param || []) {
    const a = actions.get(item.context);
    if (a) clearTimeout(a.flashTimer);
    actions.delete(item.context);
  }
}));

// Botão "Testar" da tela de configuração: roda o comando digitado e devolve o resultado
$UD.onSendToPlugin(safe(async (jsn) => {
  const p = jsn.payload || {};
  if (p.type !== 'test') return;
  const r = await runCurl(String(p.command || ''), { timeoutSec: Number(p.timeout) > 0 ? Number(p.timeout) : 20 });
  $UD.sendToPropertyInspector({
    type: 'testResult',
    ok: r.ok,
    label: r.label,
    httpCode: r.httpCode,
    exitCode: r.exitCode,
    ms: r.ms,
    body: r.body.slice(0, 1500),
    stderr: r.stderr.slice(0, 500),
  }, jsn.context);
}));

log(`Plugin iniciado (node ${process.version})`);
