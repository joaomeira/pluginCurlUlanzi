// Gera os ícones dos botões em SVG (196x196) e devolve como data URL base64.
// Só formas simples e <text>: o renderizador do Ulanzi é um SVG "básico".

const S = 196;
const FONT = 'Arial';

const C = {
  bg: '#1a1a22',
  bgDim: '#141418',
  accent: '#4cc9f0',
  white: '#ffffff',
  grey: '#8b8b97',
  greyDark: '#4a4a55',
  green: '#1f9d55',
  failBg: '#a61e2b',
  busyBg: '#2b2b3a',
};

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));

function text(str, y, size, color, weight = 700) {
  if (!str) return '';
  let s = String(str);
  if (s.length > 18) s = s.slice(0, 17) + '…';
  const max = Math.floor((S - 20) / (size * 0.66));
  const fs = s.length > max ? Math.max(14, Math.floor(size * max / s.length)) : size;
  return `<text x="${S / 2}" y="${y}" text-anchor="middle" font-family="${FONT}" font-size="${fs}" font-weight="${weight}" fill="${color}">${esc(s)}</text>`;
}

// Atributos de traço comuns
const ln = (c, w = 9) => `stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
const st = (c, w = 9) => `fill="none" ${ln(c, w)}`;

// Ícones que o usuário pode escolher (desenhados em ~44..152 x 30..130)
export const GLYPHS = {
  terminal: (c) => `
    <rect x="44" y="36" width="108" height="84" rx="12" ${st(c)}/>
    <path d="M66 62 L86 78 L66 94" ${st(c)}/>
    <path d="M96 96 H128" ${st(c)}/>`,
  raio: (c) => `<path d="M110 30 L64 88 H96 L84 130 L132 66 H100 Z" fill="${c}" ${ln(c, 4)}/>`,
  lampada: (c) => `
    <path d="M98 32 a32 32 0 0 1 20 57 v11 h-40 v-11 a32 32 0 0 1 20 -57 z" ${st(c)}/>
    <path d="M84 116 H112 M88 128 H108" ${st(c)}/>`,
  tomada: (c) => `
    <rect x="54" y="36" width="88" height="88" rx="22" ${st(c)}/>
    <rect x="77" y="58" width="10" height="24" rx="4" fill="${c}"/>
    <rect x="109" y="58" width="10" height="24" rx="4" fill="${c}"/>
    <circle cx="98" cy="102" r="7" fill="${c}"/>`,
  power: (c) => `
    <path d="M73 52 A38 38 0 1 0 123 52" ${st(c)}/>
    <path d="M98 34 V80" ${st(c)}/>`,
  casa: (c) => `
    <path d="M48 82 L98 40 L148 82" ${st(c)}/>
    <path d="M62 72 V126 H134 V72" ${st(c)}/>
    <rect x="87" y="96" width="22" height="30" rx="3" fill="${c}"/>`,
  tv: (c) => `
    <rect x="42" y="38" width="112" height="74" rx="10" ${st(c)}/>
    <path d="M74 128 H122" ${st(c)}/>`,
  musica: (c) => `
    <path d="M82 106 V46 L136 34 V94" ${st(c)}/>
    <circle cx="70" cy="108" r="15" fill="${c}"/>
    <circle cx="124" cy="96" r="15" fill="${c}"/>`,
  sino: (c) => `
    <path d="M66 104 V78 a32 32 0 0 1 64 0 V104" ${st(c)}/>
    <path d="M54 106 H142" ${st(c)}/>
    <path d="M98 34 V42" ${st(c)}/>
    <circle cx="98" cy="124" r="8" fill="${c}"/>`,
  cadeado: (c) => `
    <path d="M74 76 V60 a24 24 0 0 1 48 0 V76" ${st(c)}/>
    <rect x="58" y="74" width="80" height="56" rx="10" fill="${c}"/>`,
  termometro: (c) => `
    <path d="M86 94 V46 a12 12 0 0 1 24 0 V94 a22 22 0 1 1 -24 0 z" ${st(c, 8)}/>
    <circle cx="98" cy="112" r="10" fill="${c}"/>
    <path d="M98 108 V62" ${st(c, 8)}/>`,
  fala: (c) => `
    <path d="M50 48 a12 12 0 0 1 12 -12 h72 a12 12 0 0 1 12 12 v46 a12 12 0 0 1 -12 12 h-46 l-26 22 v-22 h0 a12 12 0 0 1 -12 -12 z" ${st(c)}/>
    <circle cx="76" cy="72" r="6" fill="${c}"/><circle cx="98" cy="72" r="6" fill="${c}"/><circle cx="120" cy="72" r="6" fill="${c}"/>`,
  play: (c) => `<path d="M78 42 L134 80 L78 118 Z" fill="${c}" ${ln(c, 8)}/>`,
  camera: (c) => `
    <path d="M58 54 h18 l9 -14 h26 l9 14 h18 a8 8 0 0 1 8 8 v52 a8 8 0 0 1 -8 8 h-80 a8 8 0 0 1 -8 -8 v-52 a8 8 0 0 1 8 -8 z" ${st(c)}/>
    <circle cx="98" cy="88" r="17" ${st(c)}/>`,
  globo: (c) => `
    <circle cx="98" cy="80" r="44" ${st(c, 8)}/>
    <ellipse cx="98" cy="80" rx="19" ry="44" ${st(c, 7)}/>
    <path d="M54 80 H142" ${st(c, 7)}/>`,
  estrela: (c) => `<path d="M98 34 L111 66 L146 68 L119 90 L128 124 L98 105 L68 124 L77 90 L50 68 L85 66 Z" fill="${c}" ${ln(c, 5)}/>`,
};

export const COLORS = {
  ciano: '#4cc9f0',
  amarelo: '#ffc23d',
  verde: '#3ddc84',
  vermelho: '#ff5c6c',
  azul: '#5b8cff',
  roxo: '#b48cff',
  laranja: '#ff9f43',
  rosa: '#ff7eb6',
  branco: '#ffffff',
};

const glyph = {
  terminal: GLYPHS.terminal,
  check: (c) => `<path d="M58 80 L86 108 L140 50" fill="none" stroke="${c}" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/>`,
  cross: (c) => `<path d="M68 48 L128 108 M128 48 L68 108" fill="none" stroke="${c}" stroke-width="14" stroke-linecap="round"/>`,
  dots: (c) => `<circle cx="66" cy="78" r="11" fill="${c}"/><circle cx="98" cy="78" r="11" fill="${c}"/><circle cx="130" cy="78" r="11" fill="${c}"/>`,
};

function svg(bg, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}"><rect width="${S}" height="${S}" fill="${bg}"/>${body}</svg>`;
}

export function toDataUrl(svgStr) {
  return 'data:image/svg+xml;base64,' + Buffer.from(svgStr, 'utf8').toString('base64');
}

/** Botão parado: ícone escolhido + título + linha pequena (host ou "configurar"). */
export function idle(title, { sub = '', dim = false, icon = 'terminal', color = 'ciano' } = {}) {
  const draw = GLYPHS[icon] || GLYPHS.terminal;
  const c = COLORS[color] || (/^#[0-9a-f]{6}$/i.test(color) ? color : C.accent);
  return svg(dim ? C.bgDim : C.bg,
    draw(dim ? C.greyDark : c) +
    text(title, sub ? 158 : 166, 28, dim ? C.grey : C.white) +
    (sub ? text(sub, 184, 17, dim ? C.greyDark : C.grey, 400) : ''));
}

export function busy(label = 'ENVIANDO', sub = '') {
  return svg(C.busyBg, glyph.dots(C.accent) + text(label, sub ? 156 : 160, 26, C.white) + (sub ? text(sub, 182, 17, C.grey, 400) : ''));
}

export function ok(label = 'OK', sub = '') {
  return svg(C.green, glyph.check(C.white) + text(label, sub ? 156 : 164, 28, C.white) + (sub ? text(sub, 182, 17, '#d6f5e3', 400) : ''));
}

export function fail(label = 'FALHOU', sub = '') {
  return svg(C.failBg, glyph.cross(C.white) + text(label, sub ? 156 : 164, 24, C.white) + (sub ? text(sub, 182, 17, '#ffd0d5', 400) : ''));
}

export function plainIcon() {
  return svg(C.bg, glyph.terminal(C.accent));
}
