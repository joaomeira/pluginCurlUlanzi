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
// Dois tipos de botão:
//   request -> um comando (settings.command), dispara no "run" do Ulanzi
//   multi   -> três comandos: 1 clique (cmdClick), 2 cliques (cmdDouble), segurar (cmdHold),
//              detectados pelo próprio plugin a partir de keydown/keyup
const GESTURES = {
  click: { key: 'cmdClick', label: '1 clique' },
  double: { key: 'cmdDouble', label: '2 cliques' },
  hold: { key: 'cmdHold', label: 'segurar' },
};

const $UD = new UlanziApi();
const actions = new Map(); // context -> estado do botão

const kindOf = (uuid) => (String(uuid || '').split('.').pop() === 'multi' ? 'multi' : 'request');

function ensure(jsn) {
  const ctx = jsn.context;
  let a = actions.get(ctx);
  if (!a) {
    a = {
      kind: kindOf(jsn.uuid), settings: {}, active: true, running: false, flash: null, flashTimer: null, lastSent: '',
      // gestos (só multi)
      keyEvents: false, down: false, consumed: false, clicks: 0, holdTimer: null, clickTimer: null,
    };
    actions.set(ctx, a);
  }
  if (jsn.param && typeof jsn.param === 'object') a.settings = { ...a.settings, ...jsn.param };
  return a;
}

const str = (v) => String(v ?? '').trim();
const titleOf = (a) => str(a.settings.title) || 'CURL';
const cmdFor = (a, gesture) => str(a.kind === 'multi' ? a.settings[GESTURES[gesture].key] : a.settings.command);
// Primeiro comando configurado (para o host mostrado no botão e o estado "configurar")
const anyCommand = (a) => (a.kind === 'multi' ? ['click', 'double', 'hold'].map((g) => cmdFor(a, g)).find(Boolean) || '' : cmdFor(a, 'click'));
const ms = (v, def, min, max) => { const n = Number(v); return n >= min && n <= max ? n : def; };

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
  const cmd = anyCommand(a);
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

function flash(ctx, svg, msDur) {
  const a = actions.get(ctx);
  if (!a) return;
  clearTimeout(a.flashTimer);
  a.flash = svg;
  render(ctx);
  if (msDur) a.flashTimer = setTimeout(() => { a.flash = null; render(ctx); }, msDur);
}

// ---- execução ---------------------------------------------------------------
async function execute(ctx, gesture) {
  const a = actions.get(ctx);
  if (!a || a.running) return;
  const cmd = cmdFor(a, gesture);
  const sub = a.kind === 'multi' ? GESTURES[gesture].label : '';
  if (!cmd) {
    $UD.showAlert(ctx);
    flash(ctx, icons.fail('CONFIGURE', sub ? `sem ${sub}` : 'sem comando'), 2000);
    return;
  }

  a.running = true;
  flash(ctx, icons.busy('ENVIANDO', sub));
  const r = await runCurl(cmd, { timeoutSec: ms(a.settings.timeout, 20, 1, 300) });
  a.running = false;
  log(`"${titleOf(a)}"${sub ? ` [${sub}]` : ''} ${hostLabel(cmd) || '(sem host)'} -> ${r.ok ? 'ok' : 'falha'} ${r.label} exit=${r.exitCode} ${r.ms}ms${r.ok ? '' : ` ${r.stderr.slice(0, 200)}`}`);

  if (r.ok) flash(ctx, icons.ok(r.label === 'HTTP 200' ? 'OK' : r.label, sub), 1500);
  else {
    $UD.showAlert(ctx);
    flash(ctx, icons.fail(r.label, sub), 3000);
  }
}

// ---- gestos do botão múltiplo ----------------------------------------------
function keyDown(ctx) {
  const a = actions.get(ctx);
  if (!a || a.kind !== 'multi') return;
  a.keyEvents = true;
  a.down = true;
  a.consumed = false;
  clearTimeout(a.holdTimer);

  // Segundo toque dentro do intervalo: é duplo clique, dispara já
  if (a.clicks === 1) {
    clearTimeout(a.clickTimer);
    a.clicks = 0;
    a.consumed = true;
    execute(ctx, 'double');
    return;
  }
  if (cmdFor(a, 'hold')) {
    a.holdTimer = setTimeout(() => {
      if (!a.down) return;
      a.consumed = true;
      execute(ctx, 'hold');
    }, ms(a.settings.holdMs, 500, 200, 3000));
  }
}

function keyUp(ctx) {
  const a = actions.get(ctx);
  if (!a || a.kind !== 'multi') return;
  a.down = false;
  clearTimeout(a.holdTimer);
  if (a.consumed) { a.consumed = false; return; }
  // Só espera um possível segundo clique se existir comando de 2 cliques
  if (cmdFor(a, 'double')) {
    a.clicks = 1;
    clearTimeout(a.clickTimer);
    a.clickTimer = setTimeout(() => { a.clicks = 0; execute(ctx, 'click'); }, ms(a.settings.doubleMs, 300, 150, 1000));
  } else {
    execute(ctx, 'click');
  }
}

// "run" do Ulanzi: botão simples dispara aqui. No múltiplo, só vale se o Ulanzi não mandar keydown/keyup.
function onRunEvent(ctx) {
  const a = actions.get(ctx);
  if (!a) return;
  if (a.kind !== 'multi') { execute(ctx, 'click'); return; }
  if (a.keyEvents) return;
  setTimeout(() => {
    if (a.keyEvents) return;
    if (!a.warnedNoKeys) { a.warnedNoKeys = true; log('Ulanzi não mandou keydown/keyup; botão múltiplo usando só 1 clique'); }
    execute(ctx, 'click');
  }, 250);
}

function clearAction(ctx) {
  const a = actions.get(ctx);
  if (!a) return;
  clearTimeout(a.flashTimer);
  clearTimeout(a.holdTimer);
  clearTimeout(a.clickTimer);
  actions.delete(ctx);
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
$UD.onRun(safe((jsn) => { ensure(jsn); onRunEvent(jsn.context); }));
$UD.onKeyDown(safe((jsn) => { ensure(jsn); keyDown(jsn.context); }));
$UD.onKeyUp(safe((jsn) => { ensure(jsn); keyUp(jsn.context); }));
$UD.onClear(safe((jsn) => { for (const item of jsn.param || []) clearAction(item.context); }));

// Botões "Testar" da tela de configuração: roda o comando digitado e devolve o resultado
$UD.onSendToPlugin(safe(async (jsn) => {
  const p = jsn.payload || {};
  if (p.type !== 'test') return;
  const r = await runCurl(String(p.command || ''), { timeoutSec: ms(p.timeout, 20, 1, 300) });
  $UD.sendToPropertyInspector({
    type: 'testResult',
    id: p.id || '',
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
