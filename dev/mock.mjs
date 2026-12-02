// Teste do plugin sem o Ulanzi Studio real.
// Sobe um servidor HTTP local e um Ulanzi falso, aperta os botões e confere o resultado.
// SVGs de cada etapa vão para dev/shots/.
import { WebSocketServer } from '../br.com.meyrx.ulanzi.curl.ulanziPlugin/node_modules/ws/wrapper.mjs';
import { spawn } from 'child_process';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const DEV = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(DEV, '..', 'br.com.meyrx.ulanzi.curl.ulanziPlugin');
const HOST_PORT = 23907, HTTP_PORT = 22681;
const B = 'br.com.meyrx.curl.request';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- servidor HTTP falso
const hits = [];
const server = http.createServer((req, res) => {
  let body = '';
  req.on('data', (d) => (body += d));
  req.on('end', () => {
    hits.push({ method: req.method, url: req.url, type: req.headers['content-type'] || '', body });
    if (req.url.startsWith('/erro')) { res.writeHead(500); res.end('falhou'); return; }
    if (req.url.startsWith('/devagar')) { setTimeout(() => { res.writeHead(200); res.end('ok'); }, 800); return; }
    if (req.url.startsWith('/lento')) { setTimeout(() => { res.writeHead(200); res.end('ok'); }, 4000); return; }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, recebido: body || null }));
  });
});
await new Promise((r) => server.listen(HTTP_PORT, '127.0.0.1', r));

// ---- Ulanzi Studio falso
const icons = {};
const sent = {};
const toPI = [];
const host = new WebSocketServer({ port: HOST_PORT, host: '127.0.0.1' });
let hws;
const send = (cmd, key, extra = {}) => hws.send(JSON.stringify({ cmd, uuid: B, key, actionid: 'a' + key, ...extra }));
host.on('connection', (ws) => {
  hws = ws;
  ws.on('message', (raw) => {
    const m = JSON.parse(raw);
    if (m.cmd === 'state') {
      for (const s of m.param.statelist) {
        (sent[s.key] ||= []).push(s.data);
        (icons[s.key] ||= []).push(Buffer.from(s.data.split(',')[1], 'base64').toString());
      }
    } else if (m.cmd === 'sendToPropertyInspector') toPI.push(m.payload);
  });
});

const p = spawn(process.execPath, ['plugin/app.js', '127.0.0.1', String(HOST_PORT), 'pt_BR'], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
let perr = ''; p.stderr.on('data', (d) => (perr += d));

const shots = path.join(DEV, 'shots');
fs.mkdirSync(shots, { recursive: true });
const last = (key) => (icons[key] || []).at(-1) || '';
const label = (key) => [...last(key).matchAll(/<text[^>]*>([^<]*)</g)].map((m) => m[1]).join(' | ');
const snap = (name, key) => fs.writeFileSync(path.join(shots, `${name}.svg`), last(key));

const U = `http://127.0.0.1:${HTTP_PORT}`;
const results = [];
const check = (name, cond, info = '') => results.push(`${cond ? 'OK  ' : 'FALHOU'} ${name}${info ? `  (${info})` : ''}`);

await wait(1500);
// botões: 0_0 GET simples, 1_0 POST JSON multilinha, 2_0 erro 500, 3_0 servidor fora, 4_0 sem comando, 0_1 lento com timeout 2s
send('add', '0_0', { param: { title: 'Luz sala', command: `curl "${U}/devagar?token=SEGREDO&device=luz"`, icon: 'lampada', color: 'amarelo' } });
send('add', '1_0', { param: { command: `curl -X POST ${U}/announcement \\\n  -H 'Content-Type: application/json' \\\n  -d '{"text":"olá mundo"}'` } });
send('add', '2_0', { param: { title: 'Erro', command: `${U}/erro` } });
send('add', '3_0', { param: { title: 'Fora', command: 'curl http://127.0.0.1:1/nada' } });
send('add', '4_0', { param: {} });
send('add', '0_1', { param: { title: 'Lento', command: `${U}/lento`, timeout: '2' } });
// imagem própria (PNG 1x1) já montada pela tela de configuração
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
send('add', '1_1', { param: { title: 'Foto', command: `${U}/foto`, icon: 'image', iconData: PNG, imageSrc: PNG } });
send('add', '2_1', { param: { title: 'Inválido', command: `${U}/x`, icon: 'image', iconData: 'javascript:alert(1)' } });
await wait(800);
for (const k of ['0_0', '1_0', '2_0', '3_0', '4_0', '0_1']) snap(`01-parado-${k}`, k);
check('parado: título', label('0_0') === 'Luz sala', label('0_0'));
check('parado: sem título mostra host', label('1_0').includes('127.0.0.1'), label('1_0'));
check('parado: sem comando', label('4_0').includes('configurar'), label('4_0'));
check('ícone da biblioteca + cor', last('0_0').includes('#ffc23d') && last('0_0').includes('M98 32'), 'lampada amarela');
check('ícone padrão é o terminal', last('1_0').includes('#4cc9f0') && last('1_0').includes('M66 62'));
check('imagem própria vai direto', (sent['1_1'] || []).at(-1) === PNG);
check('imagem inválida cai no ícone padrão', (sent['2_1'] || []).at(-1)?.startsWith('data:image/svg+xml'));

send('run', '0_0'); await wait(60); snap('02-enviando', '0_0');
check('enviando', label('0_0').includes('ENVIANDO'), label('0_0'));
send('run', '0_0'); // segundo toque enquanto roda deve ser ignorado
await wait(1500); snap('03-ok', '0_0');
check('GET ok', label('0_0') === 'OK', label('0_0'));
check('duplo toque executa 1 vez', hits.filter((h) => h.url.startsWith('/devagar')).length === 1, hits.map((h) => h.url).join(' '));

send('run', '1_0'); await wait(1500);
const post = hits.find((h) => h.url === '/announcement');
check('POST JSON multilinha', post && post.method === 'POST' && post.type === 'application/json' && post.body === '{"text":"olá mundo"}', JSON.stringify(post));

send('run', '2_0'); await wait(1500); snap('04-http-500', '2_0');
check('HTTP 500', label('2_0').includes('HTTP 500'), label('2_0'));
send('run', '3_0'); await wait(2500); snap('05-sem-conexao', '3_0');
check('servidor fora', label('3_0').includes('SEM CONEXÃO'), label('3_0'));
send('run', '4_0'); await wait(300); snap('06-sem-comando', '4_0');
check('sem comando', label('4_0').includes('CONFIGURE'), label('4_0'));
send('run', '0_1'); await wait(3500); snap('07-timeout', '0_1');
check('timeout', label('0_1').includes('TIMEOUT'), label('0_1'));

// ---- botão múltiplo: 1 clique, 2 cliques e segurar (keydown/keyup medidos pelo plugin)
const M = 'br.com.meyrx.curl.multi';
const mk = (key, param) => send('add', key, { uuid: M, param });
const down = (key) => send('keydown', key, { uuid: M });
const up = (key) => send('keyup', key, { uuid: M });
const run = (key) => send('run', key, { uuid: M });
const count = (p) => hits.filter((h) => h.url.startsWith(p)).length;
// toque como o Ulanzi manda: keydown, run, keyup
const tap = async (key, holdFor = 80) => { down(key); run(key); await wait(holdFor); up(key); };

mk('1_2', { title: 'Luz', cmdClick: `${U}/um`, cmdDouble: `${U}/dois`, cmdHold: `${U}/segurar`, holdMs: '500', doubleMs: '300' });
mk('2_2', { title: 'Rápido', cmdClick: `${U}/rapido` });
mk('3_2', { title: 'Sem teclas', cmdClick: `${U}/fallback` });
mk('4_2', { title: 'Vazio', cmdClick: `${U}/so-um` });
await wait(400);

await tap('1_2'); await wait(150);
check('multi: 1 clique espera o duplo', count('/um') === 0);
await wait(500); snap('08-multi-1-clique', '1_2');
check('multi: 1 clique', count('/um') === 1 && count('/dois') === 0 && count('/segurar') === 0, label('1_2'));
check('multi: resposta mostra o gesto', label('1_2').includes('1 clique'), label('1_2'));
await wait(1600);

await tap('1_2'); await wait(100); await tap('1_2'); await wait(400); snap('09-multi-2-cliques', '1_2');
check('multi: 2 cliques', count('/dois') === 1 && count('/um') === 1, `um=${count('/um')} dois=${count('/dois')}`);
check('multi: resposta 2 cliques', label('1_2').includes('2 cliques'), label('1_2'));
await wait(1600);

down('1_2'); run('1_2'); await wait(650);
check('multi: segurar dispara sem soltar', count('/segurar') === 1, label('1_2'));
snap('10-multi-segurar', '1_2');
await wait(400); up('1_2'); await wait(500);
check('multi: segurar não vira clique', count('/um') === 1 && count('/segurar') === 1, `um=${count('/um')} segurar=${count('/segurar')}`);
check('multi: resposta segurar', label('1_2').includes('segurar'), label('1_2'));
await wait(1600);

await tap('2_2'); await wait(120);
check('multi sem duplo: dispara na hora', count('/rapido') === 1);
await wait(1600);
down('2_2'); await wait(800); up('2_2'); await wait(300);
check('multi sem "segurar": segurar vira clique', count('/rapido') === 2);
await wait(1600);

run('3_2'); await wait(800);
check('multi: sem keydown/keyup usa o run', count('/fallback') === 1);

await tap('4_2'); await wait(100); await tap('4_2'); await wait(400);
check('multi só com 1 clique: 2 toques = 2 cliques (o 2º ignorado se ainda roda)', count('/so-um') >= 1, `so-um=${count('/so-um')}`);

// botão simples recebe keydown/keyup também: não pode disparar duas vezes
const before = count('/devagar');
send('keydown', '0_0'); send('run', '0_0'); await wait(80); send('keyup', '0_0'); await wait(1300);
check('botão simples ignora keydown/keyup', count('/devagar') === before + 1, `${count('/devagar') - before}x`);
await wait(1600);

// botão "Testar" da tela de configuração
send('sendToPlugin', '0_0', { payload: { type: 'test', command: `curl -s ${U}/teste` } });
await wait(1500);
send('run', '1_1'); await wait(300);
check('imagem própria: resposta OK por cima', label('1_1') === 'OK', label('1_1'));
await wait(1700);
check('imagem própria: volta para a imagem', (sent['1_1'] || []).at(-1) === PNG);
const t = toPI.find((x) => x.type === 'testResult');
check('Testar devolve resultado', t && t.ok && t.httpCode === 200 && t.body.includes('"ok":true'), JSON.stringify(t));

await wait(1500);
check('volta ao normal depois do OK', label('0_0') === 'Luz sala', label('0_0'));

const logFile = path.join(ROOT, 'curl-plugin.log');
const logTxt = fs.existsSync(logFile) ? fs.readFileSync(logFile, 'utf8') : '';
check('log não grava o token', logTxt.length > 0 && !logTxt.includes('SEGREDO'));

p.kill();
server.close();
host.close();
console.log(results.join('\n'));
if (perr) console.log('--- stderr:\n' + perr.slice(0, 2000));
console.log(`\nSVGs salvos em ${shots}`);
process.exit(results.some((r) => r.startsWith('FALHOU')) ? 1 : 0);
