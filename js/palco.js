/* Palco: mostra um slide desmontado em camadas e faz a passagem para o próximo.
   Duas partes: a CENA (como a página inteira troca, conforme o tipo do slide que entra)
   e os EFEITOS (como cada camada chega). O quadro final é sempre o slide original. */
(() => {
const SUAVE = 'cubic-bezier(.76,0,.18,1)', CHEGA = 'cubic-bezier(.16,1,.3,1)';
const calmo = matchMedia('(prefers-reduced-motion: reduce)');
const pasta = d => `img/decks/${d}/`;
const nn = i => String(i + 1).padStart(2, '0');

/* Na versão publicada (window.PACOTE) as imagens de cada slide vêm juntas num .json em pk/;
   na pasta local são os arquivos soltos de img/. */
const soltas = new Map(), pedidos = new Map();
function pacote(nome) {
  if (!window.PACOTE) return Promise.resolve();
  if (!pedidos.has(nome)) pedidos.set(nome, fetch(`pk/${nome}.json`).then(r => { if (!r.ok) throw r.status; return r.json(); })
    .then(o => { for (const k in o) soltas.set(k, o[k]); }).catch(() => { pedidos.delete(nome); }));
  return pedidos.get(nome);
}
const endereco = src => soltas.get(src) || src;
function imagem(src) {
  const m = new Image(); m.src = endereco(src); m.alt = ''; m.draggable = false; return m;
}
const cache = new Map();
function precarregar(id, i) {            // baixa e decodifica antes, para não piscar no meio
  const s = DECKS[id]?.s[i]; if (!s) return Promise.resolve();
  const ch = id + i; if (cache.has(ch)) return cache.get(ch).p;
  const v = { ims: [] };                 // guarda as imagens vivas enquanto estiverem no cache
  const p = v.p = pacote(`${id}-${nn(i)}`).then(() => {
    v.ims = [imagem(pasta(id) + nn(i) + '.webp'), ...s.k.map(k => imagem(pasta(id) + k.a))];
    return Promise.all(v.ims.map(m => m.decode().catch(() => {})));
  });
  cache.set(ch, v);
  if (cache.size > 16) cache.delete(cache.keys().next().value);
  return p;
}

function montar(id, i) {
  const s = DECKS[id].s[i], el = document.createElement('div');
  el.className = 'slide';
  const f = document.createElement('div'); f.className = 'slide-fundo';
  f.append(imagem(pasta(id) + nn(i) + '.webp')); el.append(f);
  s.k.forEach(k => {
    const c = document.createElement('div'); c.className = 'camada';
    c.style.cssText = `left:${k.x}%;top:${k.y}%;width:${k.w}%;height:${k.h}%`;
    if (k.l?.length > 1) {               // título: uma janela por linha
      for (let q = 0; q < k.l.length - 1; q++) {
        const a = k.l[q], h = k.l[q + 1] - a, j = document.createElement('div');
        j.className = 'linha'; j.style.cssText = `top:${a}%;height:${h}%`;
        const m = imagem(pasta(id) + k.a);
        m.style.cssText = `height:${1e4 / h}%;top:${-a / h * 100}%`;
        const sobe = document.createElement('div'); sobe.className = 'sobe';   // recorta a vizinha enquanto sobe
        sobe.append(m); j.append(sobe); c.append(j);
      }
    } else if (k.l) {
      c.innerHTML = '<div class="linha" style="inset:0"><div class="sobe"></div></div>';
      c.firstChild.firstChild.append(imagem(pasta(id) + k.a));
    } else c.append(imagem(pasta(id) + k.a));
    c._k = k; el.append(c);
  });
  return el;
}

/* ---------- cenas: devolvem quando (ms) as camadas podem começar ---------- */
const inset = (t, r, b, l, c = [0, 0, 0, 0]) => `inset(${t}% ${r}% ${b}% ${l}% round ${c.map(v => v + '%').join(' ')})`;
const CENAS = {
  abre(x) {
    x.anda(x.sai, [{ opacity: 1 }, { opacity: 0 }], 700);
    x.anda(x.entra, [{ opacity: 0 }, { opacity: 1 }], 800);
    x.anda(x.fundo, [{ transform: 'scale(1.07)' }, { transform: 'none' }], 1700, 0, CHEGA);
    return 320;
  },
  luz(x) {                                // farol: o feixe varre a tela e deixa o slide atrás
    const d = x.dir, T = 1150, L = x.larg;
    x.anda(x.entra, [{ clipPath: d > 0 ? inset(0, 100, 0, 0) : inset(0, 0, 0, 100) }, { clipPath: inset(0, 0, 0, 0) }], T);
    x.anda(x.fundo, [{ transform: `translateX(${-7 * d}%) scale(1.1)` }, { transform: 'none' }], T + 500, 0, CHEGA);
    x.anda(x.sai, [{ transform: 'none', opacity: 1 }, { transform: `translateX(${9 * d}%)`, opacity: .25 }], T);
    const f = x.extra('feixe'); f.style.setProperty('--cor', x.cor);
    x.anda(f, [{ transform: `translateX(${d > 0 ? 0 : L}px)`, opacity: 0 }, { opacity: 1, offset: .15 }, { opacity: 1, offset: .8 },
      { transform: `translateX(${d > 0 ? L : 0}px)`, opacity: 0 }], T);
    return 480;
  },
  painel(x, [x0, y0, x1, y1, ...c]) {     // o painel do slide aparece primeiro e se abre
    const r = [y0, 100 - x1, 100 - y1, x0], raio = c.length ? c : [3, 3, 3, 3];
    const esq = (x0 + x1) / 2 < 50, fim = [...r];
    if (esq) fim[1] = 100 - x0; else fim[3] = x1;   // nasce da borda de fora
    x.anda(x.entra, [
      { clipPath: inset(...fim, raio), easing: 'cubic-bezier(.3,0,.1,1)' },
      { clipPath: inset(...r, raio), offset: .5, easing: 'cubic-bezier(.7,0,.1,1)' },
      { clipPath: inset(0, 0, 0, 0) }], 1350, 0, 'linear');
    x.anda(x.sai, [{ transform: 'none', opacity: 1 }, { transform: `translateX(${esq ? 5 : -5}%)`, opacity: .35 }], 1300);
    x.anda(x.fundo, [{ transform: 'scale(1.08)' }, { transform: 'none' }], 1700, 0, CHEGA);
    return 760;
  },
  iris(x, [forma, px, py, pr]) {          // hexágono, círculo ou quadrado que já está no slide
    const L = x.larg, A = x.alt, cx = px / 100 * L, cy = py / 100 * A, R = pr / 100 * L;
    const G = Math.hypot(Math.max(cx, L - cx), Math.max(cy, A - cy)) * (forma === 'circ' ? 1.02 : forma === 'hex' ? 1.18 : 1.05);
    const f = r => {
      if (forma === 'circ') return `circle(${r}px at ${cx}px ${cy}px)`;
      const p = forma === 'hex' ? [0, 60, 120, 180, 240, 300].map(g => [Math.cos(g * Math.PI / 180), Math.sin(g * Math.PI / 180)])
        : [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      return `polygon(${p.map(([a, b]) => `${cx + a * r}px ${cy + b * r}px`).join(',')})`;
    };
    const q = [{ clipPath: f(0), easing: CHEGA }, { clipPath: f(R), offset: .48, easing: 'cubic-bezier(.75,0,.15,1)' }, { clipPath: f(G) }];
    const cor = x.extra('forma', true); cor.style.background = x.cor;
    x.anda(cor, q, 1350, 0, 'linear'); x.anda(x.entra, q, 1350, 150, 'linear');
    x.anda(x.sai, [{ opacity: 1 }, { opacity: .4 }], 1300);
    x.anda(x.fundo, [{ transform: 'scale(1.08)' }, { transform: 'none' }], 1750, 0, CHEGA);
    return 860;
  },
  cortina(x, [corte]) {                   // foto desce, página sobe; encontram-se na divisa
    const s = corte * 100, d = x.dir;
    const f = p => { const q = 100 - p;
      return d > 0 ? `polygon(0% 0%,${s}% 0%,${s}% ${p}%,${s}% ${q}%,100% ${q}%,100% 100%,${s}% 100%,${s}% ${p}%,0% ${p}%)`
        : `polygon(0% ${q}%,${s}% ${q}%,${s}% 0%,100% 0%,100% ${p}%,${s}% ${p}%,${s}% 100%,${s}% 100%,0% 100%)`; };
    x.anda(x.entra, [{ clipPath: f(0) }, { clipPath: f(100) }], 1150);
    x.anda(x.fundo, [{ transform: 'scale(1.1)' }, { transform: 'none' }], 1600, 0, CHEGA);
    x.anda(x.sai, [{ opacity: 1, transform: 'none' }, { opacity: .3, transform: 'scale(.97)' }], 1150);
    return 620;
  },
  faixas(x, [n]) {                        // uma faixa por card, uma atrás da outra
    const N = 26, e = t => t < .5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2, q = [], d = x.dir;
    for (let i = 0; i <= N; i++) {
      const t = i / N, pts = [d > 0 ? '0% 0%' : '100% 0%'];
      for (let k = 0; k < n; k++) {
        const v = e(Math.min(1, Math.max(0, t * 1.5 - k * .5 / Math.max(1, n - 1)))) * 100, w = d > 0 ? v : 100 - v;
        pts.push(`${w}% ${k * 100 / n}%`, `${w}% ${(k + 1) * 100 / n}%`);
      }
      pts.push(d > 0 ? '0% 100%' : '100% 100%'); q.push({ clipPath: `polygon(${pts.join(',')})` });
    }
    x.anda(x.entra, q, 1250, 0, 'linear');
    x.anda(x.sai, [{ transform: 'none', opacity: 1 }, { transform: `translateX(${6 * d}%)`, opacity: .3 }], 1200);
    return 680;
  },
  tela(x, [x0, y0, x1, y1]) {             // a câmera sai de dentro da tela do aparelho
    const s = Math.min(100 / (x1 - x0), 100 / (y1 - y0)) * 1.02, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const de = `translate(${50 - cx * s}%,${50 - cy * s}%) scale(${s})`;
    x.fundo.style.transformOrigin = '0 0';
    x.anda(x.fundo, [{ transform: de }, { transform: 'translate(0%,0%) scale(1)' }], 1400, 0, 'cubic-bezier(.7,0,.12,1)');
    x.anda(x.entra, [{ opacity: 0 }, { opacity: 1 }], 380, 0, 'ease-out');
    x.anda(x.sai, [{ transform: 'none' }, { transform: 'scale(1.18)' }], 700);
    return 860;
  },
  troca(x) {                              // série com o mesmo desenho: só o conteúdo muda
    x.anda(x.entra, [{ opacity: 0 }, { opacity: 1 }], 600, 0, 'ease-in-out'); return 220;
  },
  fecho(x) {                              // a última folha é descoberta: a anterior sobe
    x.sai.style.zIndex = 3; const d = x.dir;
    x.anda(x.sai, [{ transform: 'none' }, { transform: `translateY(${-100 * d}%)` }], 1150);
    x.anda(x.entra, [{ transform: `translateY(${16 * d}%)`, opacity: .3 }, { transform: 'none', opacity: 1 }], 1150);
    return 560;
  }
};

/* ---------- efeitos das camadas ---------- */
const lado = { l: inset(0, 100, 0, 0), r: inset(0, 0, 0, 100), t: inset(0, 0, 100, 0), b: inset(100, 0, 0, 0) };
const SEM = inset(0, 0, 0, 0);
function efeito(x, c, t) {
  const k = c._k, f = k.f[0], d = k.f[1];
  const A = (q, ms, ez = CHEGA) => x.anda(c, q, ms, t, ez);
  if (f === 'T') {
    [...c.children].forEach((j, i) => x.anda(j.firstChild, [{ transform: 'translateY(102%)' }, { transform: 'none' }], 1050, t + i * 95, CHEGA));
    A([{ opacity: 0 }, { opacity: 1 }], 120, 'linear'); return 95 * c.children.length;
  }
  if (f === 'B') { A([{ opacity: 0, transform: `translateY(${x.larg * .014}px)` }, { opacity: 1, transform: 'none' }], 950); return 90; }
  if (f === 'R' || f === 'W') { A([{ clipPath: lado[d || 'l'] }, { clipPath: SEM }], f === 'W' ? 1300 : 1000, SUAVE); return 60; }
  if (f === 'V') { A([{ clipPath: lado[d || 't'] }, { clipPath: SEM }], 1100, SUAVE); return 80; }
  if (f === 'X') { A([{ clipPath: lado[d] }, { clipPath: SEM }], 900, SUAVE); return 50; }
  if (f === 'F') { A([{ clipPath: lado[d], transform: `translate${d === 'l' || d === 'r' ? 'X' : 'Y'}(${d === 'l' || d === 't' ? -4 : 4}%)` }, { clipPath: SEM, transform: 'none' }], 1100, SUAVE); return 480; }
  if (f === 'P') { A([{ transform: 'scale(.2)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], 900, 'cubic-bezier(.2,1.25,.35,1)'); return 90; }
  if (f === 'L') { A([{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], 1300); return 180; }
  if (f === 'C') { A([{ opacity: 0, transform: `translateY(${x.alt * .16}px)` }, { opacity: 1, transform: 'none' }], 1150); return 130; }
  if (f === 'Q') {                        // sai do círculo central do slide
    const px = (60.4 - k.x - k.w / 2) / 100 * x.larg * .55, py = (50.9 - k.y - k.h / 2) / 100 * x.alt * .55;
    A([{ opacity: 0, transform: `translate(${px}px,${py}px) scale(.35)` }, { opacity: 1, transform: 'none' }], 1200); return 80;
  }
  return 0;
}

class Palco {
  constructor(el) { this.el = el; el.classList.add('palco'); this.vez = 0; this.anims = []; this.atual = null; }
  medir() { this.larg = this.el.clientWidth; this.alt = this.el.clientHeight; }
  terminar() {                            // clique rápido: conclui a passagem em curso
    this.anims.forEach(a => a.cancel()); this.anims = [];
    this.el.querySelectorAll('.extra').forEach(e => e.remove());
    [...this.el.querySelectorAll('.slide')].forEach(s => s !== this.atual && s.remove());
    if (this.atual) this.atual.style.zIndex = '';
  }
  async mostrar(id, i, { dir = 1, cor = '#fff', seco = false } = {}) {
    const vez = ++this.vez; this.id = id; this.i = i;
    const espera = setTimeout(() => this.el.classList.add('carregando'), 350);
    await precarregar(id, i); clearTimeout(espera);
    if (vez !== this.vez) return false;
    this.el.classList.remove('carregando');
    this.terminar(); this.medir();
    const sai = this.atual, entra = montar(id, i); entra.style.zIndex = 2;
    this.el.append(entra); this.atual = entra;
    precarregar(id, i + 1); precarregar(id, i - 1);
    if (seco) { sai?.remove(); return true; }
    const x = {
      entra, sai: sai || document.createElement('div'), fundo: entra.firstChild, dir, cor, larg: this.larg, alt: this.alt,
      anda: (e, q, duration, delay = 0, easing = SUAVE) => { const a = e.animate(q, { duration, delay, easing, fill: 'both' }); this.anims.push(a); return a; },
      extra: (cls, atras) => { const e = document.createElement('div'); e.className = 'extra ' + cls; e.style.zIndex = atras ? 1 : 4; this.el.append(e); return e; }
    };
    if (calmo.matches) x.anda(entra, [{ opacity: 0 }, { opacity: 1 }], 250, 0, 'linear');
    else {
      const [tipo, ...par] = DECKS[id].s[i].c;
      let t = CENAS[sai ? tipo : 'abre'](x, par);
      [...entra.children].slice(1).forEach(c => { t += efeito(x, c, t); });
    }
    const minhas = this.anims;
    Promise.all(minhas.map(a => a.finished)).then(() => { if (this.anims === minhas) this.terminar(); }).catch(() => {});
    return true;
  }
}
window.Palco = Palco; window.pacote = pacote; window.endereco = endereco; window.precarregar = precarregar;
})();
