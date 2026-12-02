// Código comum das telas de configuração (botão simples e botão múltiplo).
//
// Cada tela chama initCurlInspector({ fields }) depois de carregar o SDK.
//   fields: [{ key, id, def }]  -> campos salvos nas configurações do botão
// Elementos que esta parte preenche sozinha:
//   <select id="icon">, <select id="color">, #color-row, #image-row (escolha de imagem)
//   <div class="test" data-command="<id do textarea>"> -> vira botão "Testar" + resultado
(function () {
  const SIZE = 196;
  const ICONS = [
    ['terminal', 'Terminal (padrão)'], ['lampada', 'Lâmpada'], ['tomada', 'Tomada'], ['raio', 'Raio'],
    ['power', 'Liga/desliga'], ['casa', 'Casa'], ['tv', 'TV'], ['musica', 'Música'], ['fala', 'Balão de fala'],
    ['sino', 'Sino / alarme'], ['cadeado', 'Cadeado'], ['termometro', 'Termômetro'], ['camera', 'Câmera'],
    ['play', 'Play'], ['globo', 'Globo / web'], ['estrela', 'Estrela'], ['image', 'Imagem do computador…'],
  ];
  const COLORS = [
    ['ciano', 'Ciano'], ['amarelo', 'Amarelo'], ['verde', 'Verde'], ['vermelho', 'Vermelho'], ['azul', 'Azul'],
    ['roxo', 'Roxo'], ['laranja', 'Laranja'], ['rosa', 'Rosa'], ['branco', 'Branco'],
  ];

  const $ = (id) => document.getElementById(id);
  let SETTINGS = {};
  let FIELDS = [];
  let ready = false;

  const options = (sel, list) => { if (sel) sel.innerHTML = list.map(([v, t]) => `<option value="${v}">${t}</option>`).join(''); };

  // ---- imagem personalizada ----------------------------------------------
  const loadImg = (src) => new Promise((ok, err) => { const i = new Image(); i.onload = () => ok(i); i.onerror = err; i.src = src; });

  // Reduz a imagem escolhida para caber em 196x196 (guardada para remontar quando o título mudar)
  async function shrink(dataUrl) {
    const img = await loadImg(dataUrl);
    const w0 = img.naturalWidth || SIZE, h0 = img.naturalHeight || SIZE;
    const s = Math.min(1, SIZE / Math.max(w0, h0));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w0 * s));
    c.height = Math.max(1, Math.round(h0 * s));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/png');
  }

  // Monta o ícone final: fundo escuro, imagem centralizada e o título embaixo (se houver)
  async function compose() {
    if (!SETTINGS.imageSrc) return '';
    const img = await loadImg(SETTINGS.imageSrc);
    const title = (($('title') && $('title').value) || '').trim();
    const c = document.createElement('canvas');
    c.width = SIZE; c.height = SIZE;
    const g = c.getContext('2d');
    g.fillStyle = '#1a1a22';
    g.fillRect(0, 0, SIZE, SIZE);
    const box = title ? { x: 14, y: 10, w: SIZE - 28, h: 132 } : { x: 10, y: 10, w: SIZE - 20, h: SIZE - 20 };
    const s = Math.min(box.w / img.naturalWidth, box.h / img.naturalHeight);
    const w = img.naturalWidth * s, h = img.naturalHeight * s;
    g.drawImage(img, box.x + (box.w - w) / 2, box.y + (box.h - h) / 2, w, h);
    if (title) {
      let fs = 28;
      g.font = `bold ${fs}px Arial`;
      while (fs > 14 && g.measureText(title).width > SIZE - 16) { fs -= 1; g.font = `bold ${fs}px Arial`; }
      g.fillStyle = '#ffffff';
      g.textAlign = 'center';
      g.fillText(title, SIZE / 2, 176);
    }
    return c.toDataURL('image/png');
  }

  function syncIconRows() {
    const isImg = $('icon') && $('icon').value === 'image';
    if ($('color-row')) $('color-row').classList.toggle('hidden-row', isImg);
    if ($('image-row')) $('image-row').classList.toggle('hidden-row', !isImg);
    const prev = $('preview');
    if (prev) {
      prev.style.display = isImg && SETTINGS.iconData ? 'block' : 'none';
      if (SETTINGS.iconData) prev.src = SETTINGS.iconData;
    }
  }

  // ---- configurações -----------------------------------------------------
  function fill() {
    if (!ready) return;
    for (const f of FIELDS) {
      const el = $(f.id);
      if (el) el.value = SETTINGS[f.key] != null && SETTINGS[f.key] !== '' ? SETTINGS[f.key] : (f.def || '');
    }
    syncIconRows();
  }

  async function save() {
    for (const f of FIELDS) {
      const el = $(f.id);
      if (el) SETTINGS[f.key] = el.value;
    }
    if (SETTINGS.icon === 'image' && SETTINGS.imageSrc) {
      try { SETTINGS.iconData = await compose(); } catch (e) { /* mantém o anterior */ }
    }
    syncIconRows();
    $UD.sendParamFromPlugin(SETTINGS);
  }

  // ---- botões "Testar" -----------------------------------------------------
  function buildTests() {
    document.querySelectorAll('.test').forEach((box) => {
      const id = box.dataset.command;
      box.innerHTML = `<div class="row"><button type="button" class="btn">Testar</button><span class="status"></span></div><div class="output"></div>`;
      const btn = box.querySelector('button');
      btn.addEventListener('click', () => {
        btn.disabled = true;
        const st = box.querySelector('.status');
        st.className = 'status';
        st.textContent = 'executando…';
        box.querySelector('.output').style.display = 'none';
        $UD.sendToPlugin({ type: 'test', id, command: ($(id) && $(id).value) || '', timeout: ($('timeout') && $('timeout').value) || '' });
        setTimeout(() => { if (btn.disabled) showResult({ id, ok: false, label: 'sem resposta do plugin', ms: 0 }); }, 75000);
      });
    });
  }

  function showResult(r) {
    const box = document.querySelector(`.test[data-command="${r.id}"]`) || document.querySelector('.test');
    if (!box) return;
    box.querySelector('button').disabled = false;
    const st = box.querySelector('.status');
    st.className = `status ${r.ok ? 'ok' : 'fail'}`;
    st.textContent = `${r.ok ? '✓' : '✗'} ${r.label}  (${r.ms} ms)`;
    const out = [r.stderr, r.body].filter(Boolean).join('\n\n').trim();
    const o = box.querySelector('.output');
    o.style.display = out ? 'block' : 'none';
    o.textContent = out;
  }

  // ---- início ---------------------------------------------------------------
  window.initCurlInspector = function ({ fields }) {
    FIELDS = fields;
    options($('icon'), ICONS);
    options($('color'), COLORS);
    buildTests();

    $UD.connect();
    $UD.onConnected(() => {
      ready = true;
      const form = document.querySelector('#property-inspector');
      document.querySelector('.uspi-wrapper').classList.remove('hidden');
      fill();
      form.addEventListener('input', Utils.debounce(save));
      form.addEventListener('change', save);

      const pick = $('pick'), file = $('file');
      if (pick && file) {
        pick.addEventListener('click', () => file.click());
        file.addEventListener('change', () => {
          const f = file.files && file.files[0];
          if (!f) return;
          const rd = new FileReader();
          rd.onload = async () => {
            try {
              SETTINGS.imageSrc = await shrink(rd.result);
              await save();
            } catch (e) {
              const st = $('image-status');
              if (st) st.textContent = '✗ não consegui abrir essa imagem';
            }
            file.value = '';
          };
          rd.readAsDataURL(f);
        });
      }
    });
    const load = (j) => { if (j && j.param) { SETTINGS = { ...j.param }; fill(); } };
    $UD.onAdd(load);
    $UD.onParamFromApp(load);
    $UD.onSendToPropertyInspector((j) => {
      const p = j.payload || j.param || {};
      if (p.type === 'testResult') showResult(p);
    });
  };
})();
