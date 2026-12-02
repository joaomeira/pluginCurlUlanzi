// Transforma o texto colado pelo usuário em argumentos do curl e executa.
// O curl roda direto (execFile), sem passar por cmd/PowerShell: nada de
// variáveis, pipes ou redirecionamentos — só os argumentos do próprio curl.
import { execFile } from 'child_process';
import fs from 'fs';
import path from 'path';

const WIN_CURL = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'curl.exe');
export const CURL_BIN = process.env.CURL_BIN || (process.platform === 'win32' && fs.existsSync(WIN_CURL) ? WIN_CURL : 'curl');

const MARK = '\n__ULANZI_CURL__:';

/**
 * Quebra uma linha de comando em argumentos, no estilo do shell:
 * aspas simples e duplas, \" dentro de aspas duplas e continuação de linha
 * com \ (bash), ^ (cmd) ou ` (PowerShell).
 */
export function tokenize(input) {
  let s = String(input ?? '');
  // "Copy as cURL (cmd)" do Chrome escapa tudo com ^ — remove esses escapes
  if (/\^["&|<>^%]/.test(s)) s = s.replace(/\^\r?\n/g, ' ').replace(/\^(.)/g, '$1');
  s = s.replace(/[\\^`][ \t]*\r?\n/g, ' ').replace(/\r?\n/g, ' ');

  const out = [];
  let cur = '';
  let has = false;
  let q = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q === "'") {
      if (c === "'") q = null; else cur += c;
      continue;
    }
    if (q === '"') {
      if (c === '"') { q = null; continue; }
      if (c === '\\' && (s[i + 1] === '"' || s[i + 1] === '\\')) { cur += s[++i]; continue; }
      cur += c;
      continue;
    }
    if (c === "'" || c === '"') { q = c; has = true; continue; }
    if (/\s/.test(c)) {
      if (has) { out.push(cur); cur = ''; has = false; }
      continue;
    }
    if (c === '\\' && i + 1 < s.length && /[\s"'\\]/.test(s[i + 1])) { cur += s[++i]; has = true; continue; }
    cur += c;
    has = true;
  }
  if (q) throw new Error('Aspas sem fechar no comando');
  if (has) out.push(cur);
  return out;
}

/** Texto do usuário -> argumentos do curl (sem o "curl" do começo). */
export function parseCommand(text) {
  const tokens = tokenize(text);
  if (tokens.length && /^curl(\.exe)?$/i.test(path.basename(tokens[0]))) tokens.shift();
  if (!tokens.length) throw new Error('Comando vazio');
  return tokens;
}

/** Host da primeira URL do comando, para mostrar no botão (sem caminho nem token). */
export function hostOf(args) {
  for (const a of args) {
    if (/^https?:\/\//i.test(a)) {
      try { return new URL(a).host; } catch { /* segue */ }
    }
  }
  return '';
}

const CURL_ERRORS = {
  2: 'ARGUMENTO?',
  3: 'URL INVÁLIDA',
  5: 'PROXY?',
  6: 'SEM DNS',
  7: 'SEM CONEXÃO',
  28: 'TIMEOUT',
  35: 'ERRO SSL',
  52: 'SEM RESPOSTA',
  56: 'CONEXÃO CAIU',
  60: 'CERTIFICADO',
};

/**
 * Executa o curl. Resolve sempre (nunca rejeita) com:
 * { ok, httpCode, exitCode, label, body, stderr, ms }
 */
export function runCurl(text, { timeoutSec = 20 } = {}) {
  const started = Date.now();
  let args;
  try {
    args = parseCommand(text);
  } catch (e) {
    return Promise.resolve({ ok: false, httpCode: 0, exitCode: -1, label: 'COMANDO?', body: '', stderr: e.message, ms: 0 });
  }

  const extra = ['-s', '-S', '-w', `${MARK}%{http_code}`];
  if (!args.some((a) => /^(-m|--max-time)/.test(a))) extra.push('--max-time', String(timeoutSec));

  return new Promise((resolve) => {
    execFile(CURL_BIN, [...args, ...extra], {
      windowsHide: true,
      encoding: 'utf8',
      maxBuffer: 4 * 1024 * 1024,
      timeout: (timeoutSec + 10) * 1000,
    }, (err, stdout = '', stderr = '') => {
      const ms = Date.now() - started;
      const at = stdout.lastIndexOf(MARK);
      const httpCode = at >= 0 ? Number(stdout.slice(at + MARK.length).trim()) || 0 : 0;
      const body = at >= 0 ? stdout.slice(0, at) : stdout;

      let exitCode = 0;
      if (err) exitCode = typeof err.code === 'number' ? err.code : (err.killed ? 28 : -1);

      let ok;
      let label;
      if (err && err.code === 'ENOENT') {
        ok = false; label = 'SEM CURL';
      } else if (exitCode === 22 || (exitCode === 0 && httpCode >= 400)) {
        ok = false; label = `HTTP ${httpCode || '?'}`;
      } else if (exitCode !== 0) {
        ok = false; label = CURL_ERRORS[exitCode] || `ERRO ${exitCode}`;
      } else {
        ok = true; label = httpCode ? `HTTP ${httpCode}` : 'OK';
      }
      resolve({ ok, httpCode, exitCode, label, body, stderr: String(stderr || (err && !stderr ? err.message : '')).trim(), ms });
    });
  });
}
