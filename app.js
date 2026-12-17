(() => {
  'use strict';

  /* ------------------------------------------------------------
   * Estado (salvo no localStorage deste navegador)
   * ------------------------------------------------------------ */
  const KEY = 'estudos-vivos:v1';
  const vazio = () => ({
    status: {}, saved: {}, posted: {}, notes: {}, custom: [],
    lidas: {},     // aulaId -> timestamp
    nota: {},      // aulaId -> nota geral da aula
    roteiro: {},   // aulaId -> rascunho de roteiro
    hl: {},        // aulaId -> [{id,b,i,f,t,cor,nota,criado}]
    imgs: {},      // imgId -> {aula, legenda, criado}  (os bytes ficam no IndexedDB)
    ultima: null,  // {t, a}
    rm: {},        // roadmapId -> {indiceEtapa: true}
  });
  function carregar() {
    try { return Object.assign(vazio(), JSON.parse(localStorage.getItem(KEY) || '{}')); }
    catch { return vazio(); }
  }
  let S = carregar();
  const salvar = () => localStorage.setItem(KEY, JSON.stringify(S));

  /* ---- preferências de interface (tema, tamanho da letra, modo foco) ---- */
  const UI_KEY = 'estudos-vivos:ui';
  const UI_PADRAO = { tema: null, fonte: 18.5, foco: false, onboard: false };
  let UI = (() => { try { return Object.assign({}, UI_PADRAO, JSON.parse(localStorage.getItem(UI_KEY) || '{}')); } catch { return { ...UI_PADRAO }; } })();
  const salvarUI = () => localStorage.setItem(UI_KEY, JSON.stringify(UI));
  const FONTES = [16.5, 17.5, 18.5, 20, 22];

  /* ---- desfazer / refazer (Ctrl+Z) ----
   * Antes de cada ação guardamos uma foto do estado. As imagens em si ficam no
   * IndexedDB e só são limpas na próxima abertura, então dá pra desfazer a exclusão. */
  const pilhaDesfazer = [], pilhaRefazer = [];
  function snap() {
    pilhaDesfazer.push(JSON.stringify(S));
    if (pilhaDesfazer.length > 60) pilhaDesfazer.shift();
    pilhaRefazer.length = 0;
    atualizarUndoUI();
  }
  function restaurar(json) {
    S = Object.assign(vazio(), JSON.parse(json));
    salvar();
    render({ manterScroll: true });
    atualizarUndoUI();
  }
  function desfazer() {
    if (!pilhaDesfazer.length) return toast('Nada pra desfazer');
    pilhaRefazer.push(JSON.stringify(S));
    restaurar(pilhaDesfazer.pop());
    toast('Desfeito', { acao: 'Refazer', fn: refazer });
  }
  function refazer() {
    if (!pilhaRefazer.length) return toast('Nada pra refazer');
    pilhaDesfazer.push(JSON.stringify(S));
    restaurar(pilhaRefazer.pop());
    toast('Refeito');
  }
  function atualizarUndoUI() {
    const u = document.getElementById('btn-undo'), r = document.getElementById('btn-redo');
    if (u) u.disabled = !pilhaDesfazer.length;
    if (r) r.disabled = !pilhaRefazer.length;
  }

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const urlSegura = u => (/^https?:\/\//i.test(u || '') ? u : '');
  const $ = (sel, el = document) => el.querySelector(sel);

  /* ------------------------------------------------------------
   * Módulos: cada área tem cor e um "motivo" visual da própria história
   * ------------------------------------------------------------ */
  const MOTIVOS = {
    1: () => `<rect width="200" height="140" fill="#efe9dc"/>
      <circle cx="62" cy="72" r="42" fill="#d7262b"/>
      <rect x="104" y="26" width="58" height="58" fill="#1f4aa8"/>
      <polygon points="126,126 188,126 157,76" fill="#f2c230"/>
      <rect x="14" y="122" width="96" height="6" fill="#151515"/>`,
    2: () => {
      let g = '';
      for (let x = 25; x < 200; x += 25) g += `<line x1="${x}" y1="0" x2="${x}" y2="140"/>`;
      for (let y = 20; y < 140; y += 20) g += `<line x1="0" y1="${y}" x2="200" y2="${y}"/>`;
      return `<rect width="200" height="140" fill="#e3001b"/>
        <g stroke="rgba(255,255,255,.28)" stroke-width=".6">${g}</g>
        <text x="8" y="122" font-family="Inter Tight, sans-serif" font-weight="800" font-size="104" letter-spacing="-8" fill="#fff">Aa</text>
        <text x="152" y="16" font-family="JetBrains Mono, monospace" font-size="9" fill="#fff">GRID/02</text>`;
    },
    3: () => {
      let d = '';
      for (let r = 0; r < 7; r++) for (let c = 0; c < 9; c++)
        d += `<circle cx="${20 + c * 12}" cy="${26 + r * 12}" r="3.1"/>`;
      return `<rect width="200" height="140" fill="#e8e5de"/>
        <g fill="#2a2a2a">${d}</g>
        <circle cx="160" cy="58" r="17" fill="#f26b1d"/>
        <rect x="140" y="100" width="40" height="5" rx="2.5" fill="#2a2a2a"/>
        <rect x="150" y="96" width="8" height="13" rx="2" fill="#f7f5f0" stroke="#2a2a2a"/>`;
    },
    4: id => `<defs>
        <linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2fa8ff"/><stop offset="1" stop-color="#e6f8ff"/></linearGradient>
        <radialGradient id="${id}b" cx=".32" cy=".3" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".45" stop-color="#bff0ff" stop-opacity=".45"/><stop offset="1" stop-color="#7fd7ff" stop-opacity=".15"/></radialGradient>
        <linearGradient id="${id}c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".48" stop-color="#8b97a5"/><stop offset=".52" stop-color="#3e4856"/><stop offset="1" stop-color="#dfe6ee"/></linearGradient>
      </defs>
      <rect width="200" height="140" fill="url(#${id}s)"/>
      <ellipse cx="70" cy="168" rx="150" ry="58" fill="#62cf5a"/>
      <ellipse cx="190" cy="176" rx="110" ry="58" fill="#3fb24a"/>
      <circle cx="150" cy="40" r="24" fill="url(#${id}b)" stroke="#fff" stroke-opacity=".7"/>
      <circle cx="178" cy="78" r="11" fill="url(#${id}b)" stroke="#fff" stroke-opacity=".7"/>
      <circle cx="122" cy="84" r="7" fill="url(#${id}b)" stroke="#fff" stroke-opacity=".7"/>
      <text x="14" y="72" font-family="Inter Tight, sans-serif" font-style="italic" font-weight="800" font-size="50" letter-spacing="-2" fill="url(#${id}c)" stroke="#1d2a3a" stroke-width=".6">2000</text>`,
    5: () => `<rect width="200" height="140" fill="#fbfaf6"/>
      <g fill="none" stroke="#151515" stroke-width="1.4">
        <circle cx="96" cy="70" r="58"/><circle cx="96" cy="70" r="42"/><circle cx="96" cy="70" r="26"/>
      </g>
      <circle cx="96" cy="70" r="11" fill="#7a3cff"/>
      <path d="M112 78 L112 112 L121 103 L127 117 L133 114 L127 101 L139 101 Z" fill="#151515" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>
      <text x="10" y="132" font-family="JetBrains Mono, monospace" font-size="8" fill="#6b675f">T = a + b·log₂(D/W + 1)</text>`,
    6: () => `<rect width="200" height="140" fill="#0e0f0c"/>
      <rect x="20" y="18" width="160" height="104" rx="10" fill="#181a15" stroke="#2c2f27"/>
      <circle cx="33" cy="30" r="3" fill="#ff5f57"/><circle cx="43" cy="30" r="3" fill="#febc2e"/><circle cx="53" cy="30" r="3" fill="#28c840"/>
      <g font-family="JetBrains Mono, monospace" font-size="10">
        <text x="32" y="56" fill="#7c8270">&lt;<tspan fill="#c6ff3d">Button</tspan></text>
        <text x="44" y="70" fill="#9fb4ff">spring<tspan fill="#7c8270">={</tspan><tspan fill="#ffb86b">0.3</tspan><tspan fill="#7c8270">}</tspan></text>
        <text x="32" y="84" fill="#7c8270">/&gt;</text>
      </g>
      <rect x="112" y="92" width="56" height="20" rx="10" fill="#c6ff3d"/>
      <text x="140" y="105.5" text-anchor="middle" font-family="Inter Tight, sans-serif" font-weight="700" font-size="9" fill="#0e0f0c">Salvar</text>`,
    7: id => {
      let st = '';
      const pts = [[14,12],[40,30],[70,8],[96,22],[128,10],[160,26],[186,14],[24,44],[178,48],[150,6],[58,38]];
      pts.forEach(([x, y], i) => st += `<circle cx="${x}" cy="${y}" r="${i % 3 ? .8 : 1.3}" fill="#fff"/>`);
      let gr = '';
      [88, 92, 98, 106, 117, 132].forEach(y => gr += `<line x1="0" y1="${y}" x2="200" y2="${y}"/>`);
      for (let x = -200; x <= 400; x += 40) gr += `<line x1="100" y1="84" x2="${x}" y2="140"/>`;
      return `<defs><linearGradient id="${id}sun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe27a"/><stop offset="1" stop-color="#ff2e93"/></linearGradient></defs>
        <rect width="200" height="140" fill="#160233"/>${st}
        <circle cx="100" cy="78" r="36" fill="url(#${id}sun)"/>
        <g fill="#160233"><rect x="60" y="64" width="80" height="2.5"/><rect x="60" y="71" width="80" height="3.5"/><rect x="60" y="78" width="80" height="4.5"/></g>
        <rect y="84" width="200" height="56" fill="#160233"/>
        <g stroke="#ff3df2" stroke-opacity=".8" stroke-width=".8">${gr}</g>`;
    },
    8: () => `<rect width="200" height="140" fill="#ece4d8"/>
      <rect x="14" y="16" width="112" height="26" rx="13" fill="#fff"/>
      <text x="26" y="33" font-family="Inter Tight, sans-serif" font-size="10" fill="#151515">Oi! Como posso ajudar?</text>
      <rect x="70" y="52" width="116" height="26" rx="13" fill="#c9f5a8"/>
      <text x="82" y="69" font-family="Inter Tight, sans-serif" font-size="10" fill="#151515">quero falar com humano</text>
      <rect x="14" y="88" width="52" height="26" rx="13" fill="#fff"/>
      <circle cx="30" cy="101" r="3.2" fill="#9a948a"/><circle cx="40" cy="101" r="3.2" fill="#b7b1a6"/><circle cx="50" cy="101" r="3.2" fill="#d2ccc1"/>
      <text x="186" y="130" text-anchor="end" font-family="JetBrains Mono, monospace" font-size="8" fill="#6b675f">turn-taking · grice</text>`,
    9: () => {
      let w = '';
      for (let i = 0; i < 9; i++) {
        const y = 6 + i * 17;
        w += `<path d="M-20 ${y} Q 5 ${y - 13} 30 ${y} T 80 ${y} T 130 ${y} T 180 ${y} T 230 ${y}"/>`;
      }
      return `<rect width="200" height="140" fill="#f7f3e8"/>
        <g fill="none" stroke="#151515" stroke-width="7.5">${w}</g>
        <circle cx="168" cy="112" r="16" fill="#f2b705" stroke="#0b7a3b" stroke-width="5"/>`;
    },
    0: () => {
      const t = 'DEZEEN · SIDEBAR · 99PI · GODLY · FONTS IN USE · DESIGN MATTERS · ';
      let r = '';
      for (let i = 0; i < 9; i++)
        r += `<text x="${i % 2 ? -40 : -8}" y="${18 + i * 15}" fill="${i % 3 === 1 ? '#ffcc00' : '#f3f0e8'}">${t + t}</text>`;
      return `<rect width="200" height="140" fill="#151515"/><g font-family="JetBrains Mono, monospace" font-size="10" letter-spacing="1">${r}</g>`;
    },
  };

  const MODULOS = [
    { n: 1, titulo: 'História e fundamentos', kicker: 'Bauhaus · Rams · Loewy', cor: '#1f4aa8',
      desc: 'De onde vem o design moderno: Bauhaus, "a forma segue a função", Dieter Rams e o princípio MAYA de Raymond Loewy.' },
    { n: 2, titulo: 'Design gráfico e tipografia', kicker: 'Grid · Tipo · Gestalt', cor: '#e3001b',
      desc: 'Grid, tipografia, Estilo Suíço, Gestalt e identidade visual, e por que tantas marcas ficaram iguais.' },
    { n: 3, titulo: 'Industrial e objetos icônicos', kicker: 'Eames · Walkman · iMac', cor: '#f26b1d',
      desc: 'Objetos que mudaram a cultura e o motivo de cada um ter a forma que tem.' },
    { n: 4, titulo: 'Anos 2000 e a virada do celular', kicker: 'Y2K · Frutiger Aero · iPhone', cor: '#1d9bf0',
      desc: 'A era da liberdade criativa, a chegada do iPhone e a guerra entre skeuomorfismo e flat.' },
    { n: 5, titulo: 'UX: experiência e comportamento', kicker: 'Norman · Nielsen · Fitts', cor: '#7a3cff',
      desc: 'Como as pessoas usam as coisas, heurísticas, leis de UX e padrões enganosos.' },
    { n: 6, titulo: 'UI e design engineering', kicker: 'Interface · Motion · Código', cor: '#5f9900',
      desc: 'Interface, sistemas de design, animação e o profissional que desenha e programa.' },
    { n: 7, titulo: 'Tecnologia × design e o futuro', kicker: 'Engelbart · PARC · Sci-fi', cor: '#c21bb5',
      desc: 'Visionários, demos históricas, ficção científica e gadgets que deram certo e errado.' },
    { n: 8, titulo: 'Design conversacional e IA', kicker: 'ELIZA · Clippy · LLMs', cor: '#00a884',
      desc: 'O diálogo como interface: do ELIZA ao ChatGPT. Aqui entra a sua vivência com bots.' },
    { n: 9, titulo: 'Design brasileiro', kicker: 'ESDI · Lina · Burle Marx', cor: '#0b7a3b',
      desc: 'ESDI, Aloísio Magalhães, Lina Bo Bardi, Burle Marx, Sergio Rodrigues e Irmãos Campana.' },
    { n: 0, titulo: 'Contínuo', kicker: 'Sites · Podcasts · Acervos', cor: '#151515',
      desc: 'Fontes pra acompanhar sempre e garimpar pauta toda semana.' },
  ];
  const MOD = Object.fromEntries(MODULOS.map(m => [m.n, m]));
  let svgSeq = 0;
  const motivo = (n, cls = '') =>
    `<svg class="motif ${cls}" viewBox="0 0 200 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${MOTIVOS[n]('m' + (svgSeq++) + '-')}</svg>`;

  const TIPO_ICON = { Conceito: '◎', Artigo: '¶', Livro: '▤', Vídeo: '▶', Documentário: '◉', Filme: '✦',
    Produto: '◆', Pessoa: '●', Site: '⌘', Podcast: '◖', Ferramenta: '⚒', Outro: '·' };
  const TIPOS = Object.keys(TIPO_ICON);
  const STATUS = ['afazer', 'fazendo', 'feito'];
  const STATUS_LABEL = { afazer: 'A fazer', fazendo: 'Fazendo', feito: 'Feito' };

  const todos = () => [...window.ITENS, ...S.custom];
  const porId = id => todos().find(i => i.id === id);
  const st = id => S.status[id] || 'afazer';

  function progresso(lista) {
    const total = lista.length;
    const feito = lista.filter(i => st(i.id) === 'feito').length;
    return { total, feito, pct: total ? Math.round((feito / total) * 100) : 0 };
  }

  /* ------------------------------------------------------------
   * Componentes
   * ------------------------------------------------------------ */
  /* ============================================================
   * TRILHAS: aulas com conteúdo, grifos, comentários e imagens
   * ============================================================ */
  const TR = window.TRILHAS || [];
  const trPorId = id => TR.find(t => t.id === id);
  const achaAula = aid => {
    for (const t of TR) { const a = t.aulas.find(x => x.id === aid); if (a) return { t, a }; }
    return null;
  };
  const progTrilha = t => {
    const f = t.aulas.filter(a => S.lidas[a.id]).length;
    return { f, total: t.aulas.length, pct: t.aulas.length ? Math.round((f / t.aulas.length) * 100) : 0 };
  };
  const CORES = { amarelo: '#ffe066', verde: '#b8f2a6', rosa: '#ffc2e0', azul: '#b9dcff' };
  const PIX = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

  /* ---- imagens ficam no IndexedDB (localStorage é pequeno demais) ---- */
  const idb = (() => {
    let p;
    const abrir = () => p || (p = new Promise((res, rej) => {
      const r = indexedDB.open('estudos-vivos', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('imgs');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    }));
    const tx = async (modo, fn) => {
      const db = await abrir();
      return new Promise((res, rej) => {
        const t = db.transaction('imgs', modo);
        const req = fn(t.objectStore('imgs'));
        t.oncomplete = () => res(req.result);
        t.onerror = () => rej(t.error);
        t.onabort = () => rej(t.error);
      });
    };
    return {
      get: k => tx('readonly', s => s.get(k)),
      put: (k, v) => tx('readwrite', s => s.put(v, k)),
      del: k => tx('readwrite', s => s.delete(k)),
      keys: () => tx('readonly', s => s.getAllKeys()),
    };
  })();

  function reduzir(file, max = 1400) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file);
      const im = new Image();
      im.onload = () => {
        const k = Math.min(1, max / Math.max(im.width, im.height));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(im.width * k));
        c.height = Math.max(1, Math.round(im.height * k));
        const x = c.getContext('2d');
        x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
        x.drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        res(c.toDataURL('image/jpeg', 0.85));
      };
      im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('imagem inválida')); };
      im.src = url;
    });
  }

  async function addImagem(file, aulaId) {
    if (!file || !/^image\//.test(file.type)) return toast('Isso não parece uma imagem');
    try {
      const data = await reduzir(file);
      const id = 'i-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
      await idb.put(id, data);
      snap();
      S.imgs[id] = { aula: aulaId || '', legenda: '', criado: Date.now() };
      salvar();
      render({ manterScroll: true });
      toast('Imagem salva');
    } catch { toast('Não consegui salvar a imagem'); }
  }

  async function hidratarImagens() {
    for (const el of app.querySelectorAll('img[data-img]')) {
      try { const d = await idb.get(el.dataset.img); if (d) el.src = d; } catch { /* ignora */ }
    }
  }

  /* ---- grifos ---- */
  const achaGrifo = id => {
    for (const [aid, lista] of Object.entries(S.hl)) {
      const h = lista.find(x => x.id === id);
      if (h) return { aid, h, lista };
    }
    return null;
  };

  function blocoHtml(texto, aulaId, bi) {
    const lista = (S.hl[aulaId] || []).filter(h => h.b === bi).sort((a, b) => a.i - b.i);
    let out = '', pos = 0;
    for (const h of lista) {
      if (h.i < pos || h.i >= h.f || h.f > texto.length || texto.slice(h.i, h.f) !== h.t) continue;
      out += esc(texto.slice(pos, h.i));
      out += `<mark class="gr gr-${esc(h.cor)}" data-hl="${esc(h.id)}"${h.nota ? ' data-has-note' : ''} tabindex="0">${esc(texto.slice(h.i, h.f))}</mark>`;
      pos = h.f;
    }
    return out + esc(texto.slice(pos));
  }

  function corpoHtml(a) {
    return a.corpo.map((t, bi) => {
      if (t.startsWith('## ')) return `<h2 class="blk" data-b="${bi}">${blocoHtml(t.slice(3), a.id, bi)}</h2>`;
      if (t.startsWith('> ')) return `<blockquote class="blk" data-b="${bi}">${blocoHtml(t.slice(2), a.id, bi)}</blockquote>`;
      return `<p class="blk" data-b="${bi}">${blocoHtml(t, a.id, bi)}</p>`;
    }).join('');
  }

  const grifoCard = (h, link = '') => `<div class="gcard" data-gcard="${esc(h.id)}" style="--g:${CORES[h.cor] || CORES.amarelo}">
    <blockquote>${esc(h.t)}</blockquote>
    <textarea rows="2" data-i="gnota" data-g="${esc(h.id)}" placeholder="Seu comentário…">${esc(h.nota || '')}</textarea>
    <div class="gtools">
      ${Object.keys(CORES).map(c => `<button type="button" class="sw ${h.cor === c ? 'on' : ''}" style="background:${CORES[c]}" data-do="gcor" data-g="${esc(h.id)}" data-cor="${c}" aria-label="Cor ${c}"></button>`).join('')}
      ${link ? `<a class="act" href="${esc(link)}">Abrir aula</a>` : `<button type="button" class="act" data-do="gir" data-g="${esc(h.id)}">Ir ao trecho</button>`}
      <button type="button" class="act del" data-do="gdel" data-g="${esc(h.id)}">Excluir</button>
    </div>
  </div>`;

  const imgCard = ([id, v]) => `<figure class="icard">
    <img src="${PIX}" data-img="${esc(id)}" data-do="imgzoom" alt="${esc(v.legenda || 'Imagem salva')}">
    <figcaption>
      <input data-i="imgleg" data-id="${esc(id)}" value="${esc(v.legenda || '')}" maxlength="200" placeholder="Legenda / de onde veio">
      <button type="button" class="act del" data-do="imgdel" data-id="${esc(id)}">Excluir</button>
    </figcaption>
  </figure>`;

  /* ---- barra flutuante de seleção ---- */
  const bar = document.createElement('div');
  bar.className = 'selbar';
  bar.hidden = true;
  bar.innerHTML = Object.keys(CORES).map(c =>
    `<button type="button" class="sw" style="background:${CORES[c]}" data-cor="${c}" aria-label="Grifar de ${c}"></button>`).join('') +
    `<button type="button" class="sb-com" data-sb="com">💬 Comentar</button>
     <span class="sb-in"><input type="text" maxlength="400" placeholder="Seu comentário (Enter)"><button type="button" data-sb="ok">OK</button></span>`;
  document.body.appendChild(bar);
  let selAtual = null, selT;

  function esconderBarra() {
    bar.hidden = true; bar.classList.remove('com');
    bar.querySelector('input').value = '';
    selAtual = null;
  }

  function lerSelecao() {
    const sel = getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
    const r = sel.getRangeAt(0);
    const no = r.commonAncestorContainer.nodeType === 1 ? r.commonAncestorContainer : r.commonAncestorContainer.parentElement;
    const bloco = no && no.closest('.blk');
    if (!bloco || !bloco.closest('.leitor')) return null;
    const pre = document.createRange();
    pre.selectNodeContents(bloco);
    pre.setEnd(r.startContainer, r.startOffset);
    const i = pre.toString().length;
    const t = r.toString();
    if (!t.trim()) return null;
    return { b: Number(bloco.dataset.b), i, f: i + t.length, t, rect: r.getBoundingClientRect() };
  }

  function mostrarBarra() {
    if (bar.contains(document.activeElement)) return;
    const s = rota().nome === 'aula' ? lerSelecao() : null;
    if (!s) return esconderBarra();
    selAtual = s;
    bar.hidden = false;
    const w = bar.offsetWidth, h = bar.offsetHeight;
    const x = Math.min(Math.max(8, s.rect.left + s.rect.width / 2 - w / 2), innerWidth - w - 8);
    const y = s.rect.top - h - 10;
    bar.style.left = x + 'px';
    bar.style.top = (y < 8 ? s.rect.bottom + 10 : y) + 'px';
  }

  function criarGrifo(cor, nota = '') {
    const s = selAtual;
    const aulaId = rota().aula;
    if (!s || !aulaId) return;
    const lista = S.hl[aulaId] = S.hl[aulaId] || [];
    if (lista.some(h => h.b === s.b && s.i < h.f && s.f > h.i)) { toast('Esse trecho já tem grifo'); return; }
    snap();
    lista.push({ id: 'g-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 4),
      b: s.b, i: s.i, f: s.f, t: s.t, cor, nota, criado: Date.now() });
    salvar();
    getSelection().removeAllRanges();
    esconderBarra();
    render({ manterScroll: true });
    toast(nota ? 'Comentário salvo' : 'Grifado', { acao: 'Desfazer', fn: desfazer });
  }

  /* ---- páginas das trilhas ---- */
  function cardTrilha(t) {
    const p = progTrilha(t);
    const min = t.aulas.reduce((s, a) => s + (a.min || 0), 0);
    return `<a class="mod-card trilha-card" href="#/t/${esc(t.id)}" style="--c:${t.cor}">
      <div class="mod-art">${motivo(t.motivo)}</div>
      <div class="mod-info">
        <span class="mod-num">${t.aulas.length} aulas</span>
        <h3>${esc(t.titulo)}</h3>
        <p class="mod-kicker">${esc(t.subtitulo)}</p>
        <div class="bar"><i style="width:${p.pct}%"></i></div>
        <p class="mod-count">${p.f}/${p.total} lidas · ${min} min</p>
      </div>
    </a>`;
  }

  function continuarHtml() {
    const u = S.ultima && achaAula(S.ultima.a);
    if (!u) return '';
    return `<a class="continuar" href="#/t/${esc(u.t.id)}/${esc(u.a.id)}" style="--c:${u.t.cor}">
      <span>Continuar de onde parou</span><b>${esc(u.a.titulo)}</b><i>${esc(u.t.titulo)} →</i></a>`;
  }

  /* ---- roadmaps ---- */
  const RM = window.ROADMAPS || [];
  const progRm = r => {
    const f = r.etapas.filter((_, i) => (S.rm[r.id] || {})[i]).length;
    return { f, total: r.etapas.length, pct: r.etapas.length ? Math.round((f / r.etapas.length) * 100) : 0 };
  };

  function cardRoadmap(r) {
    const p = progRm(r);
    return `<a class="rm-card" href="#/r/${esc(r.id)}" style="--c:${r.cor}">
      ${r.fav ? '<span class="fav">★ seu favorito</span>' : '<span class="fav ghost">visão geral</span>'}
      <h3>${esc(r.titulo)}</h3>
      <p class="mod-kicker">${esc(r.subtitulo)}</p>
      <div class="bar"><i style="width:${p.pct}%"></i></div>
      <p class="mod-count">${p.f} de ${p.total} etapas concluídas</p>
    </a>`;
  }

  function paginaRoadmaps() {
    return `
    <section class="estante-hero">
      <p class="eyebrow">Roadmaps</p>
      <h1>O caminho <em>inteiro.</em></h1>
      <p class="lead">Do olhar de designer até IA e agentes: etapas na ordem, com o que aprender, um projeto pra praticar e onde estudar aqui no site.</p>
    </section>
    <section class="section"><div class="rm-grid">${RM.map(cardRoadmap).join('')}</div></section>`;
  }

  function paginaRoadmap(id) {
    const r = RM.find(x => x.id === id);
    if (!r) return paginaNaoEncontrada();
    const p = progRm(r);
    const marc = S.rm[r.id] || {};
    const fontes = r.fontes ? `
      <section class="section">
        <div class="section-head"><h2>${esc(r.fontes.titulo)}</h2><p>${esc(r.fontes.aviso)}</p></div>
        <div class="tbl">${r.fontes.linhas.map(l => `
          <div class="tbl-row">
            <div><b>${esc(l.fonte)}</b><span class="conf">${esc(l.conf)}</span></div>
            <p>${esc(l.foco)}</p>
            ${urlSegura(l.link) ? `<a href="${esc(l.link)}" target="_blank" rel="noopener">Abrir ↗</a>` : ''}
          </div>`).join('')}</div>
      </section>` : '';
    return `
    <section class="rm-hero" style="--c:${r.cor}">
      <a class="back" href="#/roadmaps">← Todos os roadmaps</a>
      <p class="eyebrow">${r.fav ? '★ Seu favorito · ' : ''}${r.etapas.length} etapas</p>
      <h1>${esc(r.titulo)}</h1>
      <p class="lead">${esc(r.desc)}</p>
      <div class="bar big"><i style="width:${p.pct}%"></i></div>
      <p class="mod-count">${p.f} de ${p.total} etapas concluídas · ${p.pct}%</p>
    </section>
    <section class="section">
      <ol class="rm-steps" style="--c:${r.cor}">${r.etapas.map((e, i) => `
        <li class="${marc[i] ? 'feita' : ''}">
          <button type="button" class="rm-check" data-do="rmstep" data-r="${esc(r.id)}" data-i="${i}" aria-pressed="${!!marc[i]}" aria-label="Marcar etapa como concluída"></button>
          <div class="rm-body">
            <p class="rm-meta"><span>Etapa ${String(i + 1).padStart(2, '0')}</span>${esc(e.meta)}</p>
            <h3>${esc(e.t)}</h3>
            <div class="rm-cols">
              <div><span class="rotulo">Aprender</span><ul>${e.aprender.map(a => `<li>${esc(a)}</li>`).join('')}</ul></div>
              <div><span class="rotulo">Praticar</span><p>${esc(e.praticar)}</p></div>
            </div>
            <div class="chips">${e.links.map(([n, h]) => `<a class="chip" href="${esc(h)}">${esc(n)} →</a>`).join('')}</div>
          </div>
        </li>`).join('')}</ol>
    </section>${fontes}`;
  }

  function paginaTrilhas() {
    return `
    <section class="estante-hero">
      <p class="eyebrow">Trilhas · ${TR.length} trilhas · ${TR.reduce((s, t) => s + t.aulas.length, 0)} aulas</p>
      <h1>Aprender <em>em sequência.</em></h1>
      <p class="lead">Cada trilha é uma história contada em aulas curtas. Leia aqui mesmo, grife, comente, cole imagens e deixe o roteiro do seu conteúdo nascer junto.</p>
      ${continuarHtml()}
    </section>
    <section class="section"><div class="mod-grid">${TR.map(cardTrilha).join('')}</div></section>`;
  }

  function paginaTrilha(tid) {
    const t = trPorId(tid);
    if (!t) return paginaNaoEncontrada();
    const p = progTrilha(t);
    const min = t.aulas.reduce((s, a) => s + (a.min || 0), 0);
    const prox = t.aulas.find(a => !S.lidas[a.id]) || t.aulas[0];
    return `
    <section class="mod-hero" style="--c:${t.cor}">
      <div class="mod-hero-art">${motivo(t.motivo, 'big')}</div>
      <div class="mod-hero-txt">
        <a class="back" href="#/trilhas">← Todas as trilhas</a>
        <p class="eyebrow">Trilha · ${t.aulas.length} aulas · ${min} min</p>
        <h1>${esc(t.titulo)}</h1>
        <p class="lead">${esc(t.desc)}</p>
        <div class="bar big"><i style="width:${p.pct}%"></i></div>
        <p class="mod-count">${p.f} de ${p.total} aulas lidas · ${p.pct}%</p>
        <div class="hero-cta"><a class="btn" href="#/t/${esc(t.id)}/${esc(prox.id)}">${p.f ? 'Continuar' : 'Começar'} →</a></div>
      </div>
    </section>
    <section class="section">
      <ol class="aulas" style="--c:${t.cor}">${t.aulas.map((a, i) => {
        const ng = (S.hl[a.id] || []).length;
        return `<li class="${S.lidas[a.id] ? 'lida' : ''}"><a href="#/t/${esc(t.id)}/${esc(a.id)}">
          <span class="an">${String(i + 1).padStart(2, '0')}</span>
          <div><h3>${esc(a.titulo)}</h3><p>${esc(a.resumo)}</p></div>
          <span class="am">${a.min} min${ng ? ` · ✎ ${ng}` : ''}${S.lidas[a.id] ? ' · ✓' : ''}</span></a></li>`;
      }).join('')}</ol>
    </section>`;
  }

  function paginaAula(tid, aid) {
    const t = trPorId(tid);
    const a = t && t.aulas.find(x => x.id === aid);
    if (!a) return paginaNaoEncontrada();
    const idx = t.aulas.indexOf(a);
    const prev = t.aulas[idx - 1], next = t.aulas[idx + 1];
    const hls = (S.hl[aid] || []).slice().sort((x, y) => x.b - y.b || x.i - y.i);
    const ims = Object.entries(S.imgs).filter(([, v]) => v.aula === aid);
    const itens = (a.itens || []).map(porId).filter(Boolean);
    const lida = !!S.lidas[aid];
    return `
    <div class="aula-wrap${UI.foco ? ' foco' : ''}" style="--c:${t.cor}">
      <article class="leitor">
        <a class="back" href="#/t/${esc(t.id)}">← ${esc(t.titulo)}</a>
        <p class="eyebrow">Aula ${idx + 1} de ${t.aulas.length} · ${a.min} min de leitura</p>
        <h1>${esc(a.titulo)}</h1>
        <p class="lead">${esc(a.resumo)}</p>
        <div class="dica">
          <span class="dica-ico" aria-hidden="true">✎</span>
          <p><b>Selecione qualquer trecho</b> do texto: aparece uma barrinha pra <b>grifar</b> ou <b>comentar</b>.
          Com o trecho selecionado, <kbd>H</kbd> grifa e <kbd>C</kbd> comenta. Errou? <kbd>Ctrl</kbd>+<kbd>Z</kbd> desfaz.</p>
        </div>
        <div class="rtools" role="group" aria-label="Opções de leitura">
          <button type="button" data-do="fonte-" aria-label="Diminuir o tamanho da letra">A<small>−</small></button>
          <button type="button" data-do="fonte+" aria-label="Aumentar o tamanho da letra">A<small>+</small></button>
          <button type="button" data-do="foco" aria-pressed="${UI.foco}">${UI.foco ? 'Sair do modo foco' : 'Modo foco'}</button>
          <button type="button" data-do="ajuda">Atalhos <kbd>?</kbd></button>
        </div>
        <div class="corpo">${corpoHtml(a)}</div>

        ${(a.conceitos || []).length ? `<div class="conceitos"><span>Conceitos</span>${a.conceitos.map(c => `<i>${esc(c)}</i>`).join('')}</div>` : ''}

        <div class="pauta-box">
          <span class="rotulo">Ideia de pauta</span>
          <p>${esc(a.pauta)}</p>
          <textarea rows="5" data-i="roteiro" data-a="${esc(aid)}" placeholder="Seu roteiro: gancho, fato surpreendente, conceito, sua opinião, pergunta…">${esc(S.roteiro[aid] || '')}</textarea>
        </div>
        ${a.pergunta ? `<div class="pergunta"><span class="rotulo">Pergunta pra comentar</span><p>${esc(a.pergunta)}</p></div>` : ''}

        ${itens.length ? `<div class="fontes"><h3>Pra aprofundar</h3><ul class="items">${itens.map(itemRow).join('')}</ul></div>` : ''}

        <div class="aula-nav">
          ${prev ? `<a href="#/t/${esc(t.id)}/${esc(prev.id)}">← ${esc(prev.titulo)}</a>` : '<span></span>'}
          <button type="button" class="btn ${lida ? 'ghost' : ''}" data-do="lida" data-a="${esc(aid)}">${lida ? '✓ Lida (desmarcar)' : 'Marcar como lida'}</button>
          ${next ? `<a href="#/t/${esc(t.id)}/${esc(next.id)}">${esc(next.titulo)} →</a>` : '<span></span>'}
        </div>
      </article>

      <aside class="painel" aria-label="Seu caderno desta aula">
        <section>
          <h3>Grifos e comentários <span>${hls.length}</span></h3>
          ${hls.map(h => grifoCard(h)).join('') || `<div class="painel-vazio"><span aria-hidden="true">✎</span><p><b>Nada grifado ainda.</b><br>Selecione um trecho do texto ao lado e escolha uma cor, ou toque em 💬 pra comentar. Tudo aparece aqui e no seu <a href="#/caderno">Caderno</a>.</p></div>`}
        </section>
        <section>
          <h3>Nota sobre a aula</h3>
          <textarea rows="4" data-i="aulanota" data-a="${esc(aid)}" placeholder="O que ficou na sua cabeça?">${esc(S.nota[aid] || '')}</textarea>
        </section>
        <section>
          <h3>Imagens <span>${ims.length}</span></h3>
          <label class="btn ghost sm">+ Adicionar imagem<input type="file" accept="image/*" multiple hidden data-do-file="img" data-aula="${esc(aid)}"></label>
          <p class="vazio-p">Ou cole (Ctrl+V) / arraste uma imagem para esta página.</p>
          <div class="igrid">${ims.map(imgCard).join('')}</div>
        </section>
      </aside>
    </div>`;
  }

  function cadernoMd() {
    const L = ['# Meu caderno de estudos', ''];
    for (const t of TR) for (const a of t.aulas) {
      const hl = S.hl[a.id] || [], n = S.nota[a.id], r = S.roteiro[a.id];
      const ims = Object.values(S.imgs).filter(v => v.aula === a.id && v.legenda);
      if (!hl.length && !n && !r && !ims.length) continue;
      L.push(`## ${a.titulo}`, `_${t.titulo}_`, '');
      hl.forEach(h => { L.push(`> ${h.t}`); if (h.nota) L.push('', `**Meu comentário:** ${h.nota}`); L.push(''); });
      if (n) L.push('**Nota:**', '', n, '');
      if (r) L.push('**Roteiro:**', '', r, '');
      ims.forEach(v => L.push(`- Imagem: ${v.legenda}`));
      if (ims.length) L.push('');
    }
    const notas = todos().filter(i => (S.notes[i.id] || '').trim());
    if (notas.length) {
      L.push('## Anotações em itens da biblioteca', '');
      notas.forEach(i => L.push(`### ${i.nome}`, '', S.notes[i.id], ''));
    }
    return L.join('\n');
  }

  function paginaCaderno() {
    const blocos = [];
    for (const t of TR) for (const a of t.aulas) {
      const hl = (S.hl[a.id] || []).slice().sort((x, y) => x.b - y.b || x.i - y.i);
      const n = S.nota[a.id], r = S.roteiro[a.id];
      const ims = Object.entries(S.imgs).filter(([, v]) => v.aula === a.id);
      if (!hl.length && !n && !r && !ims.length) continue;
      const link = `#/t/${t.id}/${a.id}`;
      blocos.push(`<article class="cad" style="--c:${t.cor}">
        <header><span>${esc(t.titulo)}</span><h3><a href="${esc(link)}">${esc(a.titulo)}</a></h3></header>
        ${hl.map(h => grifoCard(h, link)).join('')}
        ${n ? `<div class="cad-nota"><span class="rotulo">Nota</span><p>${esc(n)}</p></div>` : ''}
        ${r ? `<div class="cad-nota roteiro"><span class="rotulo">Roteiro</span><p>${esc(r)}</p></div>` : ''}
        ${ims.length ? `<div class="igrid">${ims.map(imgCard).join('')}</div>` : ''}
      </article>`);
    }
    const soltas = Object.entries(S.imgs).filter(([, v]) => !v.aula);
    const notas = todos().filter(i => (S.notes[i.id] || '').trim());
    const nG = Object.values(S.hl).reduce((s, l) => s + l.length, 0);
    const nC = Object.values(S.hl).reduce((s, l) => s + l.filter(h => h.nota).length, 0);
    const nN = Object.keys(S.nota).length + Object.keys(S.roteiro).length + notas.length;
    const nI = Object.keys(S.imgs).length;
    const semNada = !nG && !nN && !nI;
    const u = S.ultima && achaAula(S.ultima.a);
    const primeira = u ? `#/t/${u.t.id}/${u.a.id}` : '#/t/celular/cel-1';
    return `
    <section class="estante-hero">
      <p class="eyebrow">Meu caderno</p>
      <h1>Tudo que você <em>grifou e anotou.</em></h1>
      <p class="lead">O caderno é o seu espaço de revisão. Quando você lê uma aula e marca trechos, comenta ou cola imagens, tudo é guardado aqui, organizado por aula. É daqui que sai a matéria-prima dos seus roteiros.</p>
      <ol class="cad-how">
        <li><b>Leia uma aula</b><span>Abra uma trilha e comece por qualquer aula.</span></li>
        <li><b>Selecione um trecho</b><span>Grife em 4 cores ou comente. Atalhos: <kbd>H</kbd> e <kbd>C</kbd>.</span></li>
        <li><b>Volte aqui</b><span>Tudo aparece junto. Copie pro seu roteiro, Notion ou Docs.</span></li>
      </ol>
      ${semNada ? '' : `
      <div class="cad-stats" aria-label="Resumo do caderno">
        <span><b>${nG}</b> grifos</span><span><b>${nC}</b> comentários</span><span><b>${nN}</b> notas e roteiros</span><span><b>${nI}</b> imagens</span>
      </div>
      <div class="hero-cta">
        <button type="button" class="btn" data-do="md-copiar">Copiar tudo</button>
        <button type="button" class="btn ghost" data-do="md-baixar">Baixar arquivo .md</button>
        <label class="btn ghost">Guardar imagem avulsa<input type="file" accept="image/*" multiple hidden data-do-file="img" data-aula=""></label>
      </div>
      <p class="hint">“Copiar tudo” gera um texto em Markdown, que você cola direto no Notion, no Google Docs ou onde escreve seus roteiros.</p>`}
    </section>
    <section class="section caderno">
      ${blocos.join('') || ''}
      ${semNada ? `<div class="empty-art">
        <div class="empty-demo" aria-hidden="true"><span>Quando não existe padrão, o mais avançado que ainda é <mark class="gr gr-amarelo">aceitável pode ser muito avançado.</mark></span><i>✎ grifado</i></div>
        <h2>Ainda não tem nada aqui, e tá tudo certo.</h2>
        <p>Seu caderno começa a encher assim que você grifar a primeira frase de uma aula.</p>
        <a class="btn" href="${esc(primeira)}">${u ? 'Voltar pra aula em andamento' : 'Abrir a primeira aula'} →</a>
      </div>` : ''}
      ${soltas.length ? `<article class="cad" style="--c:#151515"><header><span>Sem aula</span><h3>Imagens soltas</h3></header><div class="igrid">${soltas.map(imgCard).join('')}</div></article>` : ''}
      ${notas.length ? `<article class="cad" style="--c:#151515"><header><span>Biblioteca</span><h3>Anotações em itens</h3></header>${notas.map(i => `<div class="cad-nota"><span class="rotulo">${esc(i.nome)}</span><p>${esc(S.notes[i.id])}</p></div>`).join('')}</article>` : ''}
    </section>`;
  }

  function itemRow(it) {
    const s = st(it.id);
    const m = MOD[it.semana] || MOD[0];
    const url = urlSegura(it.link);
    const nota = S.notes[it.id] || '';
    return `<li class="item st-${s}" data-id="${esc(it.id)}" style="--c:${m.cor}">
      <button class="st" data-act="status" aria-label="Status: ${STATUS_LABEL[s]}. Clique para mudar" title="${STATUS_LABEL[s]}">
        <span class="st-dot"></span>
      </button>
      <div class="item-body">
        <div class="meta">
          <span class="tipo">${TIPO_ICON[it.tipo] || '·'} ${esc(it.tipo)}</span>
          <span class="area">${esc(it.area)}</span>
          ${it.custom ? '<span class="tag-c">seu achado</span>' : ''}
          ${it.fila ? '<span class="tag-c">sua lista</span>' : ''}
          ${s !== 'afazer' ? `<span class="st-label">${STATUS_LABEL[s]}</span>` : ''}
        </div>
        <h3>${url ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(it.nome)}<span class="ext">↗</span></a>` : esc(it.nome)}</h3>
        ${it.porque ? `<p class="porque">${esc(it.porque)}</p>` : ''}
        <details${nota ? ' open' : ''}>
          <summary>${it.pauta ? 'Pauta e anotações' : 'Anotações'}${nota ? ' <span class="dot-note"></span>' : ''}</summary>
          ${it.pauta ? `<p class="pauta"><span>Ideia de pauta</span>${esc(it.pauta)}</p>` : ''}
          <textarea data-act="note" rows="3" placeholder="Ganchos, frases, prints, o que te surpreendeu…">${esc(nota)}</textarea>
        </details>
      </div>
      <div class="actions">
        <button class="act save ${S.saved[it.id] ? 'on' : ''}" data-act="save" aria-pressed="${!!S.saved[it.id]}" title="Salvar na estante">${S.saved[it.id] ? '★' : '☆'}<span> ${S.saved[it.id] ? 'Salvo' : 'Salvar'}</span></button>
        <button class="act posted ${S.posted[it.id] ? 'on' : ''}" data-act="posted" aria-pressed="${!!S.posted[it.id]}" title="Já virou conteúdo?">${S.posted[it.id] ? '✓ Postado' : 'Virou post?'}</button>
        ${it.custom ? '<button class="act del" data-act="del" title="Excluir este achado">Excluir</button>' : ''}
      </div>
    </li>`;
  }

  /* ---- peças visuais da home ---- */
  const heroArt = () => `<div class="hero-art" aria-hidden="true">
    <svg viewBox="0 0 560 560" focusable="false">
      <g class="p" style="--k:-26"><circle class="spin" cx="190" cy="200" r="130" style="fill:var(--red);stroke:var(--edge)" stroke-width="6"/></g>
      <g class="p" style="--k:34"><rect x="300" y="60" width="200" height="200" rx="8" style="fill:var(--blue);stroke:var(--edge)" stroke-width="6"/></g>
      <g class="p" style="--k:-14"><path d="M110 500 L350 500 L230 300 Z" style="fill:var(--yellow);stroke:var(--edge)" stroke-width="6" stroke-linejoin="round"/></g>
      <g class="p" style="--k:20"><path d="M330 520 a120 120 0 0 1 220 0 Z" style="fill:var(--green);stroke:var(--edge)" stroke-width="6" stroke-linejoin="round"/></g>
      <g class="p" style="--k:-40"><circle class="spin" cx="430" cy="350" r="56" fill="none" style="stroke:var(--edge)" stroke-width="16" stroke-dasharray="30 18"/></g>
      <g class="p" style="--k:28"><path d="M30 330 q30 -44 60 0 t60 0 t60 0" fill="none" style="stroke:var(--pink)" stroke-width="12" stroke-linecap="round"/></g>
      <g class="p" style="--k:12">${[0, 1, 2].map(r => [0, 1, 2].map(c => `<circle cx="${60 + c * 26}" cy="${70 + r * 26}" r="6" style="fill:var(--edge)"/>`).join('')).join('')}</g>
    </svg>
  </div>`;

  const marqueeHtml = () => {
    const w = ['BAUHAUS', 'DIETER RAMS', 'Y2K', 'FRUTIGER AERO', 'GESTALT', 'UX', 'DESIGN ENGINEER', 'MAYA', 'AFFORDANCE', 'LIQUID GLASS', 'AGENTES', 'DESIGN BRASILEIRO'];
    const faixa = w.map(x => `<span>${x}</span><i>✦</i>`).join('');
    return `<div class="marquee" aria-hidden="true"><div class="marquee-track">${faixa}${faixa}</div></div>`;
  };

  const onboardHtml = () => UI.onboard ? '' : `<section class="onboard" aria-label="Como usar este site">
    <div class="onboard-head"><h2>Como usar este site</h2><button type="button" class="btn ghost sm" data-do="onboard-ok">Entendi, esconder</button></div>
    <ol>
      <li><b><i>1</i> Escolha um caminho</b><span>Os roadmaps mostram a ordem. As trilhas são as aulas.</span></li>
      <li><b><i>2</i> Leia e selecione</b><span>Selecione um trecho do texto pra grifar ou comentar.</span></li>
      <li><b><i>3</i> Revise no Caderno</b><span>Tudo que você marcou fica junto, organizado por aula.</span></li>
      <li><b><i>4</i> Vire conteúdo</b><span>Copie pro seu roteiro. Errou algo? <kbd>Ctrl</kbd>+<kbd>Z</kbd> desfaz.</span></li>
    </ol>
  </section>`;

  function cardModulo(m) {
    const lista = todos().filter(i => i.semana === m.n);
    const p = progresso(lista);
    return `<a class="mod-card" href="#/m/${m.n}" style="--c:${m.cor}">
      <div class="mod-art">${motivo(m.n)}</div>
      <div class="mod-info">
        <span class="mod-num">${m.n ? String(m.n).padStart(2, '0') : '∞'}</span>
        <h3>${esc(m.titulo)}</h3>
        <p class="mod-kicker">${esc(m.kicker)}</p>
        <div class="bar"><i style="width:${p.pct}%"></i></div>
        <p class="mod-count">${p.feito}/${p.total} feitos</p>
      </div>
    </a>`;
  }

  /* ------------------------------------------------------------
   * Páginas
   * ------------------------------------------------------------ */
  function paginaHome() {
    const all = todos();
    const p = progresso(all);
    const fazendo = all.filter(i => st(i.id) === 'fazendo').length;
    const salvos = all.filter(i => S.saved[i.id]).length;
    const postados = all.filter(i => S.posted[i.id]).length;
    const seg = MODULOS.map(m => {
      const l = all.filter(i => i.semana === m.n), pp = progresso(l);
      return `<span class="seg" style="--c:${m.cor};flex:${l.length || 1}" title="${esc(m.titulo)}: ${pp.feito}/${pp.total}"><i style="width:${pp.pct}%"></i></span>`;
    }).join('');

    return `
    <section class="hero">
     <div class="hero-grid">
      <div class="hero-txt">
      <p class="eyebrow">Plano de estudos vivo · ${all.length} itens · ${TR.length} trilhas</p>
      <h1>Design <em>+</em> tecnologia, aprendido <span class="hl">em público.</span></h1>
      <p class="lead">Conceitos, livros, filmes, documentários, produtos e pessoas que ajudam a entender por que as coisas têm a forma que têm. Tudo o que entra aqui vira repertório e vira conteúdo.</p>
      <div class="hero-cta">
        <a class="btn" href="#/trilhas">Ver as trilhas →</a>
        <button class="btn ghost" data-global="sortear">🎲 Me sugere algo pra hoje</button>
      </div>
      </div>
      ${heroArt()}
     </div>
      <div class="stats">
        <div><b>${p.pct}%</b><span>concluído</span></div>
        <div><b>${p.feito}</b><span>feitos</span></div>
        <div><b>${fazendo}</b><span>em andamento</span></div>
        <div><b>${salvos}</b><span>na estante</span></div>
        <div><b>${postados}</b><span>viraram post</span></div>
      </div>
      <div class="segbar" aria-label="Progresso por módulo">${seg}</div>
    </section>
    ${marqueeHtml()}
    ${onboardHtml()}

    <section class="section">
      <div class="section-head"><h2>Roadmaps</h2><p>O caminho inteiro, em etapas. O seu favorito é Design + Tecnologia.</p></div>
      <div class="rm-grid">${RM.map(cardRoadmap).join('')}</div>
    </section>

    <section class="section">
      <div class="section-head"><h2>Trilhas</h2><p>Aulas curtas pra ler aqui mesmo, grifar, comentar e transformar em roteiro.</p></div>
      ${continuarHtml()}
      <div class="mod-grid">${TR.map(cardTrilha).join('')}</div>
    </section>

    <section class="section">
      <div class="section-head"><h2>Biblioteca por módulo</h2><p>Um por semana, cerca de 30 minutos por dia. Ou pule direto pro que te chamar.</p></div>
      <div class="mod-grid">${MODULOS.map(cardModulo).join('')}</div>
    </section>

    <section class="section formula">
      <div class="section-head"><h2>A fórmula que já funcionou</h2><p>Nostalgia + objeto concreto + opinião. Cada item da biblioteca cabe nesse molde.</p></div>
      <ol class="steps">
        <li><b>Gancho visual</b><span>O objeto na tela nos primeiros 2 segundos.</span></li>
        <li><b>Fato surpreendente</b><span>"Em 1968 alguém já fazia videochamada."</span></li>
        <li><b>Um conceito</b><span>MAYA, affordance, Gestalt, Fitts…</span></li>
        <li><b>Sua opinião</b><span>"E é por isso que hoje tudo é igual."</span></li>
        <li><b>Pergunta</b><span>"Qual desses você teve?"</span></li>
      </ol>
    </section>

    <section class="section">
      <div class="section-head"><h2>Séries de conteúdo</h2><p>Formatos recorrentes pra transformar estudo em calendário.</p></div>
      <div class="series">
        <div><h3>Design que sumiu</h3><p>Giratório, roda do iPod, disquete: objetos e interfaces que desapareceram.</p></div>
        <div><h3>Por que tudo ficou igual?</h3><p>Blanding, retângulo de vidro, apps idênticos.</p></div>
        <div><h3>O futuro que previram</h3><p>Memex, Mother of All Demos, Knowledge Navigator, filmes.</p></div>
        <div><h3>Objeto explicado</h3><p>60 segundos sobre por que um objeto famoso é do jeito que é.</p></div>
        <div><h3>Bastidores de interface</h3><p>UX e design conversacional a partir da vivência com bots.</p></div>
        <div><h3>Design brasileiro</h3><p>A série que quase ninguém faz.</p></div>
      </div>
    </section>`;
  }

  const filtros = { tipo: 'Todos', status: 'Todos' };

  function paginaModulo(n) {
    const m = MOD[n];
    if (!m) return paginaNaoEncontrada();
    const lista = todos().filter(i => i.semana === n);
    const p = progresso(lista);
    const tipos = ['Todos', ...TIPOS.filter(t => lista.some(i => i.tipo === t))];
    if (!tipos.includes(filtros.tipo)) filtros.tipo = 'Todos';
    const vis = lista.filter(i =>
      (filtros.tipo === 'Todos' || i.tipo === filtros.tipo) &&
      (filtros.status === 'Todos' || st(i.id) === filtros.status));
    const ordem = MODULOS.map(x => x.n);
    const idx = ordem.indexOf(n);
    const prev = MOD[ordem[idx - 1]], next = MOD[ordem[idx + 1]];

    return `
    <section class="mod-hero" style="--c:${m.cor}">
      <div class="mod-hero-art">${motivo(n, 'big')}</div>
      <div class="mod-hero-txt">
        <a class="back" href="#/">← Todos os módulos</a>
        <p class="eyebrow">${n ? 'Módulo ' + String(n).padStart(2, '0') : 'Sempre'} · ${esc(m.kicker)}</p>
        <h1>${esc(m.titulo)}</h1>
        <p class="lead">${esc(m.desc)}</p>
        <div class="bar big"><i style="width:${p.pct}%"></i></div>
        <p class="mod-count">${p.feito} de ${p.total} feitos · ${p.pct}%</p>
      </div>
    </section>

    <section class="section">
      <div class="filters">
        <div class="chips" role="group" aria-label="Filtrar por tipo">
          ${tipos.map(t => `<button class="chip ${filtros.tipo === t ? 'on' : ''}" data-filter="tipo" data-v="${esc(t)}">${t === 'Todos' ? 'Todos' : (TIPO_ICON[t] + ' ' + t)}</button>`).join('')}
        </div>
        <div class="chips" role="group" aria-label="Filtrar por status">
          ${['Todos', ...STATUS].map(s => `<button class="chip sm ${filtros.status === s ? 'on' : ''}" data-filter="status" data-v="${s}">${s === 'Todos' ? 'Qualquer status' : STATUS_LABEL[s]}</button>`).join('')}
        </div>
      </div>
      <ul class="items">${vis.map(itemRow).join('') || '<li class="empty">Nada com esse filtro.</li>'}</ul>
      <div class="mod-nav">
        ${prev ? `<a href="#/m/${prev.n}" style="--c:${prev.cor}">← ${esc(prev.titulo)}</a>` : '<span></span>'}
        ${next ? `<a href="#/m/${next.n}" style="--c:${next.cor}">${esc(next.titulo)} →</a>` : ''}
      </div>
    </section>`;
  }

  let abaEstante = 'salvos';
  function paginaEstante() {
    const all = todos();
    const abas = {
      salvos: { label: '★ Salvos', lista: all.filter(i => S.saved[i.id]), vazio: 'Toque em ☆ Salvar em qualquer item pra ele aparecer aqui.' },
      achados: { label: '✚ Meus achados', lista: S.custom.slice().reverse(), vazio: 'Guarde aqui qualquer coisa que você encontrar: um vídeo, um post, um produto.' },
      fazendo: { label: '◐ Em andamento', lista: all.filter(i => st(i.id) === 'fazendo'), vazio: 'Nada em andamento. Clique no círculo de um item pra marcar.' },
      notas: { label: '✎ Com anotações', lista: all.filter(i => (S.notes[i.id] || '').trim()), vazio: 'Suas anotações aparecem aqui.' },
      postados: { label: '✓ Viraram post', lista: all.filter(i => S.posted[i.id]), vazio: 'Quando algo virar conteúdo, marque "Virou post?".' },
    };
    const a = abas[abaEstante] || abas.salvos;
    return `
    <section class="estante-hero">
      <p class="eyebrow">Sua estante</p>
      <h1>Guardado <em>pra depois.</em></h1>
      <p class="lead">Salve itens da biblioteca e guarde qualquer achado da internet: vídeo, artigo, post, produto, ideia solta.</p>
    </section>

    <section class="section">
      <form class="add" id="form-add" autocomplete="off">
        <h2>Guardar um achado</h2>
        <div class="add-grid">
          <label class="f-nome"><span>O que é</span><input name="nome" required maxlength="160" placeholder="Ex.: vídeo sobre o Nokia N-Gage"></label>
          <label class="f-link"><span>Link</span><input name="link" type="url" maxlength="600" placeholder="https://…"></label>
          <label><span>Módulo</span><select name="semana">${MODULOS.map(m => `<option value="${m.n}">${m.n ? String(m.n).padStart(2, '0') + ' · ' : ''}${esc(m.titulo)}</option>`).join('')}</select></label>
          <label><span>Tipo</span><select name="tipo">${TIPOS.map(t => `<option${t === 'Vídeo' ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
          <label class="f-porque"><span>Por que guardar / ideia de pauta</span><input name="porque" maxlength="300" placeholder="Ex.: mostra o side-talking, dá um vídeo de fracassos"></label>
        </div>
        <button class="btn" type="submit">Guardar na estante</button>
      </form>
    </section>

    <section class="section">
      <div class="tabs" role="tablist">
        ${Object.entries(abas).map(([k, v]) => `<button role="tab" aria-selected="${k === abaEstante}" class="tab ${k === abaEstante ? 'on' : ''}" data-tab="${k}">${v.label} <span>${v.lista.length}</span></button>`).join('')}
      </div>
      <ul class="items">${a.lista.map(itemRow).join('') || `<li class="empty">${a.vazio}</li>`}</ul>
    </section>`;
  }

  function paginaBusca(q) {
    const termo = q.trim().toLowerCase();
    const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const t = norm(termo);
    const res = todos().filter(i => norm([i.nome, i.tipo, i.area, i.porque, i.pauta, S.notes[i.id]].join(' ')).includes(t));
    return `
    <section class="estante-hero">
      <p class="eyebrow">Busca</p>
      <h1>“${esc(q)}”</h1>
      <p class="lead">${res.length} resultado${res.length === 1 ? '' : 's'} em toda a biblioteca, nos seus achados e nas anotações.</p>
    </section>
    <section class="section"><ul class="items">${res.map(itemRow).join('') || '<li class="empty">Nada encontrado. Que tal guardar isso como achado na sua estante?</li>'}</ul></section>`;
  }

  const paginaNaoEncontrada = () =>
    `<section class="estante-hero"><h1>Página não encontrada</h1><p><a href="#/">Voltar ao início</a></p></section>`;

  /* ------------------------------------------------------------
   * Roteamento
   * ------------------------------------------------------------ */
  const app = $('#app');
  const qInput = $('#q');

  function rota() {
    const h = location.hash.replace(/^#\/?/, '');
    const [r, arg, arg2] = h.split('/');
    if (r === 'm') return { nome: 'mod', html: () => paginaModulo(Number(arg)) };
    if (r === 'estante') return { nome: 'estante', html: paginaEstante };
    if (r === 'trilhas') return { nome: 'trilhas', html: paginaTrilhas };
    if (r === 't' && arg2) return { nome: 'aula', aula: arg2, html: () => paginaAula(arg, arg2) };
    if (r === 't') return { nome: 'trilha', html: () => paginaTrilha(arg) };
    if (r === 'caderno') return { nome: 'caderno', html: paginaCaderno };
    if (r === 'roadmaps') return { nome: 'roadmaps', html: paginaRoadmaps };
    if (r === 'r') return { nome: 'roadmap', html: () => paginaRoadmap(arg) };
    if (r === 'busca') return { nome: 'busca', html: () => paginaBusca(decodeURIComponent(arg || '')) };
    if (r === '') return { nome: 'home', html: paginaHome };
    return { nome: '404', html: paginaNaoEncontrada };
  }

  function render({ manterScroll = false } = {}) {
    const y = window.scrollY;
    const r = rota();
    esconderBarra();
    app.innerHTML = r.html();
    const navKey = { trilha: 'trilhas', aula: 'trilhas', mod: 'home', roadmap: 'roadmaps' }[r.nome] || r.nome;
    document.querySelectorAll('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === navKey));
    if (r.nome === 'aula') {
      const f = achaAula(r.aula);
      if (f) { S.ultima = { t: f.t.id, a: f.a.id }; salvar(); }
    }
    hidratarImagens();
    // título da aba e foco para leitores de tela / teclado
    const partes = location.hash.replace(/^#\/?/, '').split('/');
    let tt = { trilhas: 'Trilhas', caderno: 'Meu caderno', roadmaps: 'Roadmaps', estante: 'Minha estante', busca: 'Busca' }[r.nome] || '';
    if (r.nome === 'aula') { const f = achaAula(r.aula); if (f) { tt = f.a.titulo; document.querySelector('.readbar').style.setProperty('--c', f.t.cor); } }
    if (r.nome === 'trilha') { const t = trPorId(partes[1]); if (t) tt = t.titulo; }
    if (r.nome === 'roadmap') { const x = RM.find(y => y.id === partes[1]); if (x) tt = x.titulo; }
    if (r.nome === 'mod') { const m = MOD[Number(partes[1])]; if (m) tt = m.titulo; }
    document.title = (tt ? tt + ' · ' : '') + 'Estudos vivos · design + tecnologia';
    atualizarLeitura();
    $('#badge-salvos').textContent = todos().filter(i => S.saved[i.id]).length;
    if (r.nome !== 'busca' && document.activeElement !== qInput) qInput.value = '';
    if (r.nome === 'busca' && !qInput.value) qInput.value = decodeURIComponent(location.hash.split('/')[2] || '');
    if (manterScroll) window.scrollTo(0, y);
  }

  window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); app.focus({ preventScroll: true }); });

  /* ------------------------------------------------------------
   * Interações
   * ------------------------------------------------------------ */
  function toast(msg, opt = {}) {
    const t = $('#toast');
    t.textContent = '';
    const sp = document.createElement('span');
    sp.textContent = msg;
    t.appendChild(sp);
    if (opt.acao) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = opt.acao;
      b.onclick = () => { t.classList.remove('on'); opt.fn(); };
      t.appendChild(b);
    }
    t.classList.add('on');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove('on'), opt.acao ? 6500 : 2400);
  }

  function atualizarLinha(li, id) {
    const it = porId(id);
    if (!it) return li.remove();
    const tmp = document.createElement('div');
    tmp.innerHTML = itemRow(it);
    li.replaceWith(tmp.firstElementChild);
    $('#badge-salvos').textContent = todos().filter(i => S.saved[i.id]).length;
  }

  app.addEventListener('click', e => {
    const f = e.target.closest('[data-filter]');
    if (f) { filtros[f.dataset.filter] = f.dataset.v; return render({ manterScroll: true }); }
    const tab = e.target.closest('[data-tab]');
    if (tab) { abaEstante = tab.dataset.tab; return render({ manterScroll: true }); }

    const b = e.target.closest('[data-act]');
    if (!b || b.dataset.act === 'note') return;
    const li = b.closest('.item');
    const id = li.dataset.id;
    const act = b.dataset.act;
    snap();
    if (act === 'status') {
      const prox = STATUS[(STATUS.indexOf(st(id)) + 1) % STATUS.length];
      if (prox === 'afazer') delete S.status[id]; else S.status[id] = prox;
      if (prox === 'feito') toast('Feito! Agora vira conteúdo? ✨');
    } else if (act === 'save') {
      if (S.saved[id]) { delete S.saved[id]; toast('Removido da estante'); }
      else { S.saved[id] = Date.now(); toast('Salvo na sua estante ★'); }
    } else if (act === 'posted') {
      if (S.posted[id]) delete S.posted[id]; else { S.posted[id] = Date.now(); toast('Mais um post no ar 🎉'); }
    } else if (act === 'del') {
      S.custom = S.custom.filter(c => c.id !== id);
      delete S.saved[id]; delete S.status[id]; delete S.posted[id]; delete S.notes[id];
      toast('Achado excluído', { acao: 'Desfazer', fn: desfazer });
    }
    salvar();
    const rerenderPagina = rota().nome === 'estante' || filtros.status !== 'Todos';
    if (rerenderPagina) render({ manterScroll: true }); else atualizarLinha(li, id);
  });

  let notaTimer;
  app.addEventListener('input', e => {
    if (e.target.dataset.act !== 'note') return;
    const id = e.target.closest('.item').dataset.id;
    const v = e.target.value;
    clearTimeout(notaTimer);
    notaTimer = setTimeout(() => {
      if (v.trim()) S.notes[id] = v; else delete S.notes[id];
      salvar();
    }, 300);
  });

  app.addEventListener('submit', e => {
    if (e.target.id !== 'form-add') return;
    e.preventDefault();
    const fd = new FormData(e.target);
    const nome = String(fd.get('nome') || '').trim();
    if (!nome) return;
    const sem = Number(fd.get('semana'));
    const novo = {
      id: 'c-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      nome, link: urlSegura(String(fd.get('link') || '').trim()),
      tipo: String(fd.get('tipo') || 'Outro'), semana: sem, area: MOD[sem].titulo,
      porque: String(fd.get('porque') || '').trim(), pauta: '', custom: true, criado: Date.now(),
    };
    snap();
    S.custom.push(novo);
    S.saved[novo.id] = Date.now();
    salvar();
    abaEstante = 'achados';
    toast('Guardado! Também aparece no módulo escolhido.');
    render({ manterScroll: true });
  });

  qInput.addEventListener('input', () => {
    const q = qInput.value;
    if (!q.trim()) { if (location.hash.startsWith('#/busca')) location.hash = '#/'; return; }
    history.replaceState(null, '', '#/busca/' + encodeURIComponent(q));
    render();
  });

  function sortear() {
    const op = todos().filter(i => st(i.id) !== 'feito');
    if (!op.length) return toast('Você fez tudo. Hora de adicionar mais achados!');
    const it = op[Math.floor(Math.random() * op.length)];
    filtros.tipo = 'Todos'; filtros.status = 'Todos';
    location.hash = '#/m/' + it.semana;
    setTimeout(() => {
      const li = document.querySelector(`.item[data-id="${CSS.escape(it.id)}"]`);
      if (li) { li.classList.add('flash'); li.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    }, 60);
  }

  async function exportar() {
    const imagens = {};
    for (const id of Object.keys(S.imgs)) {
      try { const d = await idb.get(id); if (d) imagens[id] = d; } catch { /* ignora */ }
    }
    const blob = new Blob([JSON.stringify({ app: 'estudos-vivos', versao: 2, exportado: new Date().toISOString(), dados: S, imagens }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `estudos-vivos-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast('Backup exportado');
  }

  function importar(file) {
    const r = new FileReader();
    r.onload = async () => {
      try {
        const j = JSON.parse(r.result);
        const d = j.dados || j;
        if (typeof d !== 'object' || !d) throw new Error();
        snap();
        ['status', 'saved', 'posted', 'notes', 'lidas', 'nota', 'roteiro', 'imgs'].forEach(k => Object.assign(S[k], d[k] || {}));
        Object.entries(d.hl || {}).forEach(([aid, lista]) => {
          const atual = S.hl[aid] = S.hl[aid] || [];
          const ids = new Set(atual.map(h => h.id));
          (Array.isArray(lista) ? lista : []).forEach(h => { if (h && h.id && !ids.has(h.id) && CORES[h.cor]) atual.push(h); });
        });
        for (const [id, data] of Object.entries(j.imagens || {})) {
          if (typeof data === 'string' && data.startsWith('data:image/')) await idb.put(id, data);
        }
        const ids = new Set(S.custom.map(c => c.id));
        (Array.isArray(d.custom) ? d.custom : []).forEach(c => {
          if (c && c.id && c.nome && !ids.has(c.id)) {
            S.custom.push({ ...c, link: urlSegura(c.link), custom: true, semana: MOD[c.semana] ? c.semana : 0 });
          }
        });
        salvar(); render();
        toast('Backup juntado ao que você já tinha', { acao: 'Desfazer', fn: desfazer });
      } catch { toast('Arquivo inválido'); }
    };
    r.readAsText(file);
  }

  document.addEventListener('click', e => {
    const g = e.target.closest('[data-global]');
    if (!g) return;
    if (g.dataset.global === 'sortear') sortear();
    if (g.dataset.global === 'export') exportar();
  });
  document.addEventListener('change', e => {
    if (e.target.dataset.global === 'import' && e.target.files[0]) { importar(e.target.files[0]); e.target.value = ''; }
  });
  document.addEventListener('keydown', e => {
    if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement.tagName)) { e.preventDefault(); qInput.focus(); }
  });

  /* ------------------------------------------------------------
   * Interações das trilhas (grifos, notas, imagens, caderno)
   * ------------------------------------------------------------ */
  document.addEventListener('selectionchange', () => { clearTimeout(selT); selT = setTimeout(mostrarBarra, 120); });
  window.addEventListener('scroll', () => { if (!bar.hidden && !bar.contains(document.activeElement)) mostrarBarra(); }, { passive: true });

  bar.addEventListener('mousedown', e => { if (e.target.tagName !== 'INPUT') e.preventDefault(); });
  bar.addEventListener('click', e => {
    const c = e.target.closest('[data-cor]');
    if (c) return criarGrifo(c.dataset.cor);
    const s = e.target.closest('[data-sb]');
    if (!s) return;
    if (s.dataset.sb === 'com') { bar.classList.add('com'); bar.querySelector('input').focus(); }
    if (s.dataset.sb === 'ok') criarGrifo('amarelo', bar.querySelector('input').value.trim());
  });
  bar.querySelector('input').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); bar.querySelector('[data-sb="ok"]').click(); }
    if (e.key === 'Escape') esconderBarra();
  });

  function baixarTexto(nome, txt) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([txt], { type: 'text/markdown;charset=utf-8' }));
    a.download = nome;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  app.addEventListener('click', e => {
    const m = e.target.closest('mark[data-hl]');
    if (m) {
      const c = document.querySelector(`[data-gcard="${CSS.escape(m.dataset.hl)}"]`);
      if (c) { c.scrollIntoView({ behavior: 'smooth', block: 'center' }); c.classList.add('flash'); setTimeout(() => c.classList.remove('flash'), 1800); }
      return;
    }
    const b = e.target.closest('[data-do]');
    if (!b) return;
    const d = b.dataset.do;
    if (d === 'lida') {
      const id = b.dataset.a;
      snap();
      if (S.lidas[id]) delete S.lidas[id]; else { S.lidas[id] = Date.now(); toast('Aula concluída ✓'); }
      salvar(); render({ manterScroll: true });
    } else if (d === 'gdel') {
      excluirGrifo(b.dataset.g);
    } else if (d === 'gcor') {
      const f = achaGrifo(b.dataset.g);
      if (f && CORES[b.dataset.cor]) { snap(); f.h.cor = b.dataset.cor; salvar(); render({ manterScroll: true }); }
    } else if (d === 'gir') {
      const el = document.querySelector(`mark[data-hl="${CSS.escape(b.dataset.g)}"]`);
      if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1800); }
    } else if (d === 'imgdel') {
      snap();
      delete S.imgs[b.dataset.id];   // os bytes ficam no IndexedDB até a próxima abertura, pra dar pra desfazer
      salvar(); render({ manterScroll: true });
      toast('Imagem excluída', { acao: 'Desfazer', fn: desfazer });
    } else if (d === 'imgzoom') {
      const lb = document.createElement('div');
      lb.className = 'lightbox';
      lb.innerHTML = '<img alt="">';
      lb.firstChild.src = b.src;
      lb.onclick = () => lb.remove();
      document.body.appendChild(lb);
    } else if (d === 'rmstep') {
      snap();
      const r = S.rm[b.dataset.r] = S.rm[b.dataset.r] || {};
      if (r[b.dataset.i]) delete r[b.dataset.i]; else { r[b.dataset.i] = Date.now(); toast('Etapa concluída ✓'); }
      salvar(); render({ manterScroll: true });
    } else if (d === 'fonte+' || d === 'fonte-') {
      const i = Math.max(0, FONTES.findIndex(x => x >= UI.fonte));
      UI.fonte = FONTES[Math.min(FONTES.length - 1, Math.max(0, i + (d === 'fonte+' ? 1 : -1)))];
      salvarUI();
      document.documentElement.style.setProperty('--fs', UI.fonte + 'px');
    } else if (d === 'foco') {
      UI.foco = !UI.foco; salvarUI(); render({ manterScroll: true });
    } else if (d === 'onboard-ok') {
      UI.onboard = true; salvarUI(); render({ manterScroll: true });
    } else if (d === 'ajuda') {
      abrirAjuda();
    } else if (d === 'md-copiar') {
      navigator.clipboard.writeText(cadernoMd()).then(() => toast('Caderno copiado em Markdown'), () => toast('Não consegui copiar'));
    } else if (d === 'md-baixar') {
      baixarTexto('meu-caderno-de-estudos.md', cadernoMd());
    }
  });

  // campos de texto salvam na hora (são pequenos e o re-render não os perde)
  app.addEventListener('input', e => {
    const t = e.target, k = t.dataset.i;
    if (!k) return;
    const v = t.value;
    if (k === 'gnota') {
      const f = achaGrifo(t.dataset.g);
      if (f) f.h.nota = v;
    } else if (k === 'aulanota') {
      if (v.trim()) S.nota[t.dataset.a] = v; else delete S.nota[t.dataset.a];
    } else if (k === 'roteiro') {
      if (v.trim()) S.roteiro[t.dataset.a] = v; else delete S.roteiro[t.dataset.a];
    } else if (k === 'imgleg') {
      if (S.imgs[t.dataset.id]) S.imgs[t.dataset.id].legenda = v;
    }
    salvar();
  });
  // ao sair do campo de comentário, atualiza a marca ✎ no texto
  app.addEventListener('focusout', e => {
    if (e.target.dataset.i === 'gnota') render({ manterScroll: true });
  });

  document.addEventListener('change', async e => {
    if (e.target.dataset.doFile !== 'img') return;
    const aula = e.target.dataset.aula || '';
    const arqs = [...e.target.files];
    e.target.value = '';
    for (const f of arqs) await addImagem(f, aula);
  });

  const aulaAtual = () => { const r = rota(); return r.nome === 'aula' ? r.aula : r.nome === 'caderno' ? '' : null; };
  document.addEventListener('paste', async e => {
    const aula = aulaAtual();
    if (aula === null) return;
    const imgs = [...(e.clipboardData?.files || [])].filter(f => /^image\//.test(f.type));
    if (!imgs.length) return;
    e.preventDefault();
    for (const f of imgs) await addImagem(f, aula);
  });
  app.addEventListener('dragover', e => { if (aulaAtual() !== null) e.preventDefault(); });
  app.addEventListener('drop', async e => {
    const aula = aulaAtual();
    if (aula === null) return;
    const imgs = [...(e.dataTransfer?.files || [])].filter(f => /^image\//.test(f.type));
    if (!imgs.length) return;
    e.preventDefault();
    for (const f of imgs) await addImagem(f, aula);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') document.querySelectorAll('.lightbox').forEach(l => l.remove());
  });

  /* ------------------------------------------------------------
   * Teclado, tema, ajuda, leitura e detalhes de UX
   * ------------------------------------------------------------ */
  function excluirGrifo(id) {
    const f = achaGrifo(id);
    if (!f) return;
    snap();
    f.lista.splice(f.lista.indexOf(f.h), 1);
    salvar();
    render({ manterScroll: true });
    toast('Grifo excluído', { acao: 'Desfazer', fn: desfazer });
  }

  let focoAntes = null;
  function fecharModal() {
    const m = document.getElementById('modal');
    if (m) m.remove();
    if (focoAntes && focoAntes.focus) focoAntes.focus();
    focoAntes = null;
  }
  function abrirAjuda() {
    fecharModal();
    focoAntes = document.activeElement;
    const m = document.createElement('div');
    m.className = 'modal';
    m.id = 'modal';
    m.setAttribute('role', 'dialog');
    m.setAttribute('aria-modal', 'true');
    m.setAttribute('aria-labelledby', 'modal-titulo');
    m.innerHTML = `<div class="modal-box">
      <h2 id="modal-titulo">Como usar e atalhos</h2>
      <div class="modal-cols">
        <div>
          <h3>Grifar e comentar</h3>
          <p>Em qualquer aula, <b>selecione um trecho</b> do texto. Aparece uma barrinha com 4 cores e o botão de comentar. Seus grifos ficam no painel ao lado e no Caderno.</p>
          <h3>Desfazer</h3>
          <p>Errou? <kbd>Ctrl</kbd>+<kbd>Z</kbd> desfaz quase tudo (grifos, imagens, status, etapas). <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Z</kbd> refaz. Dentro de um campo de texto, o Ctrl+Z desfaz a digitação, como sempre.</p>
        </div>
        <dl class="atalhos">
          <div><dt><kbd>H</kbd></dt><dd>grifar o trecho selecionado</dd></div>
          <div><dt><kbd>C</kbd></dt><dd>comentar o trecho selecionado</dd></div>
          <div><dt><kbd>Delete</kbd></dt><dd>excluir o grifo em foco</dd></div>
          <div><dt><kbd>Ctrl</kbd> <kbd>Z</kbd></dt><dd>desfazer</dd></div>
          <div><dt><kbd>Ctrl</kbd> <kbd>Shift</kbd> <kbd>Z</kbd></dt><dd>refazer (ou <kbd>Ctrl</kbd> <kbd>Y</kbd>)</dd></div>
          <div><dt><kbd>N</kbd> / <kbd>P</kbd></dt><dd>próxima / aula anterior</dd></div>
          <div><dt><kbd>/</kbd></dt><dd>buscar</dd></div>
          <div><dt><kbd>?</kbd></dt><dd>abrir esta ajuda</dd></div>
          <div><dt><kbd>Esc</kbd></dt><dd>fechar</dd></div>
        </dl>
      </div>
      <button type="button" class="btn sm" data-fechar>Fechar</button>
    </div>`;
    document.body.appendChild(m);
    m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-fechar]')) fecharModal(); });
    m.querySelector('[data-fechar]').focus();
  }

  document.getElementById('btn-ajuda').addEventListener('click', abrirAjuda);
  document.getElementById('btn-undo').addEventListener('click', desfazer);
  document.getElementById('btn-redo').addEventListener('click', refazer);
  document.getElementById('btn-tema').addEventListener('click', () => {
    const novo = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = novo;
    UI.tema = novo;
    salvarUI();
  });

  document.addEventListener('keydown', e => {
    const ae = document.activeElement;
    const campo = ae && (/^(input|textarea|select)$/i.test(ae.tagName) || ae.isContentEditable);
    const mod = e.ctrlKey || e.metaKey;
    const k = (e.key || '').toLowerCase();
    if (e.key === 'Escape') { fecharModal(); return; }
    if (mod && !e.altKey && (k === 'z' || k === 'y')) {
      if (campo) return;                       // dentro de campos o Ctrl+Z é do texto
      e.preventDefault();
      if (k === 'y' || e.shiftKey) refazer(); else desfazer();
      return;
    }
    if (campo || mod || e.altKey) return;
    if (e.key === '?') { e.preventDefault(); abrirAjuda(); return; }
    if ((e.key === 'Delete' || e.key === 'Backspace') && ae && ae.matches && ae.matches('mark[data-hl]')) {
      e.preventDefault(); excluirGrifo(ae.dataset.hl); return;
    }
    const r = rota();
    if (r.nome !== 'aula') return;
    if (selAtual && k === 'h') { e.preventDefault(); criarGrifo('amarelo'); return; }
    if (selAtual && k === 'c') { e.preventDefault(); bar.classList.add('com'); bar.querySelector('input').focus(); return; }
    if (k === 'n' || k === 'p') {
      const f = achaAula(r.aula);
      const alvo = f && f.t.aulas[f.t.aulas.indexOf(f.a) + (k === 'n' ? 1 : -1)];
      if (alvo) location.hash = `#/t/${f.t.id}/${alvo.id}`;
    }
  });

  // Enter/Espaço num grifo (marca focável) leva ao cartão dele
  app.addEventListener('keydown', e => {
    const m = e.target.closest && e.target.closest('mark[data-hl]');
    if (m && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); m.click(); }
  });

  // composição geométrica da home reage ao ponteiro
  app.addEventListener('pointermove', e => {
    const h = e.target.closest && e.target.closest('.hero');
    if (!h) return;
    const r = h.getBoundingClientRect();
    h.style.setProperty('--mx', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
    h.style.setProperty('--my', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
  });

  // barra de progresso de leitura
  function atualizarLeitura() {
    const i = document.querySelector('.readbar i');
    if (!i) return;
    const corpo = rota().nome === 'aula' ? document.querySelector('.corpo') : null;
    if (!corpo) { i.style.width = '0'; return; }
    const r = corpo.getBoundingClientRect();
    const pct = (innerHeight * 0.45 - r.top) / r.height;
    i.style.width = Math.round(Math.min(1, Math.max(0, pct)) * 100) + '%';
  }
  window.addEventListener('scroll', atualizarLeitura, { passive: true });
  window.addEventListener('resize', atualizarLeitura);

  // limpa bytes de imagens que não pertencem mais a nada (a exclusão ficou desfazível até agora)
  setTimeout(() => {
    idb.keys().then(ks => (ks || []).forEach(k => { if (!S.imgs[k]) idb.del(k).catch(() => {}); })).catch(() => {});
  }, 4000);

  atualizarUndoUI();
  render();
})();
