/* Parte "apresentações": palco ao vivo com um deck por vez, lista de nomes e apresentador em
   tela cheia. O palco (js/palco.js) e as camadas (js/decks.js) vêm do site Apresentações. */
window.Apresentacoes = ({ $, $$, E, T, esc, REDUZ, FINO, aoMudar }) => {
  const D = E.apresentacoes.decks, sec = $('#presentations'), quadro = $('.ap-quadro'), ap = $('.ap');
  const N = (n) => DECKS[D[n].id].s.length;
  const PASSO = 5200, CAPA = 2400;          // a capa fica menos tempo: logo vem a primeira passagem
  const X = () => T().apresentacoes;
  const riscos = (n) => Array.from({ length: N(n) }, (_, i) => `<button type="button" data-i="${i}" aria-label="${esc(X().ir)} ${i + 1}"><i></i></button>`).join('');
  const marcar = (el, i) => $$('button', el).forEach((b, k) => { b.classList.toggle('visto', k < i); b.classList.toggle('agora', k === i); });

  /* ---------- na página ---------- */
  // uma folha por deck: ao trocar de deck a folha nova sobe por cima, como o projeto ao abrir
  const folhas = D.map((d) => {
    const f = document.createElement('div');
    f.className = 'ap-folha'; f.style.cssText = `background:${d.fundo};--cor:${d.cor};--r:${DECKS[d.id].r}`;
    f.innerHTML = '<div></div>'; quadro.append(f);
    return { f, palco: new Palco(f.firstChild), i: -1 };
  });
  let n = 0, z = 1, visivel = false, aberto = false, relogio = 0, espera = 0;
  const itens = $$('.ap-item'), rs = $('.ap-riscos');
  function contar() {
    clearTimeout(relogio); sec.classList.remove('contando');
    if (REDUZ || !visivel || aberto || document.hidden || folhas[n].i < 0) return;
    const t = folhas[n].i ? PASSO : CAPA;
    sec.style.setProperty('--passo', t + 'ms'); void sec.offsetWidth; sec.classList.add('contando');
    relogio = setTimeout(() => (folhas[n].i + 1 < N(n) ? ir(folhas[n].i + 1) : escolher((n + 1) % D.length, 0)), t);
  }
  async function ir(i, dir = 1, seco = false) {
    const k = n, fo = folhas[k];
    clearTimeout(relogio); sec.classList.remove('contando'); fo.i = i; marcar(rs, i);
    if (await fo.palco.mostrar(D[k].id, i, { dir, cor: D[k].cor, seco }) && k === n) contar();
  }
  function escrever() {
    itens.forEach((b, k) => { b.classList.toggle('ativo', k === n); b.setAttribute('aria-pressed', String(k === n)); });
    $('.ap-texto').textContent = X().textos[D[n].id];
    rs.innerHTML = riscos(n); marcar(rs, Math.max(0, folhas[n].i));
    quadro.setAttribute('aria-label', `${X().abrir}: ${D[n].nome}`);
  }
  function escolher(k, i) {
    if (k === n) return;
    n = k; const fo = folhas[k];
    fo.f.style.zIndex = ++z;
    if (!REDUZ) fo.f.animate([{ clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 850, easing: 'cubic-bezier(.76,0,.24,1)' });
    const novo = i ?? Math.max(0, fo.i);
    escrever(); ir(novo, 1, fo.i === novo);
  }
  folhas[0].f.style.zIndex = z; escrever();
  itens.forEach((b, k) => {
    // com mouse, passar pelo nome já troca o palco e o clique abre; no toque o primeiro toque só escolhe
    if (FINO) {
      b.addEventListener('pointerenter', () => { clearTimeout(espera); espera = setTimeout(() => escolher(k), 110); });
      b.addEventListener('pointerleave', () => clearTimeout(espera));
      b.addEventListener('focus', () => { if (b.matches(':focus-visible')) escolher(k); });
    }
    b.addEventListener('click', () => { clearTimeout(espera); if (FINO || k === n) { escolher(k); abrir(); } else escolher(k); });
  });
  rs.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && +b.dataset.i !== folhas[n].i) ir(+b.dataset.i, +b.dataset.i > folhas[n].i ? 1 : -1); });
  quadro.addEventListener('click', () => abrir());
  quadro.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(); } });
  $('.ap-abrir').addEventListener('click', () => abrir());
  new IntersectionObserver(([en]) => {
    visivel = en.isIntersecting;
    if (visivel && folhas[n].i < 0) ir(0); else contar();
  }, { threshold: 0.35 }).observe(quadro);
  document.addEventListener('visibilitychange', contar);

  /* ---------- tela cheia ---------- */
  const area = $('.ap-area'), palco = new Palco($('.ap-palco')), S = { n: 0, i: 0, foco: null, arrastou: false };
  const fora = ['.topo-pag', '.secoes', '.menu'].map((s) => $(s));
  function caber() {
    const r = DECKS[D[S.n].id].r, w = Math.min(area.clientWidth, area.clientHeight * r);
    palco.el.style.width = Math.round(w) + 'px'; palco.el.style.height = Math.round(w / r) + 'px';
  }
  function vestir() {
    const d = D[S.n];
    area.style.background = d.fundo; ap.style.setProperty('--cor', d.cor);
    ap.setAttribute('aria-label', d.nome); $('.ap-nome').textContent = d.nome; $('.ap-barra .riscos').innerHTML = riscos(S.n);
    caber();
  }
  async function apIr(k, i, dir = 1, seco = false) {
    const mudou = k !== S.n; S.n = k; S.i = i;
    if (mudou) { palco.terminar(); palco.atual?.remove(); palco.atual = null; vestir(); }
    marcar($('.ap-barra .riscos'), i); $('.ap-conta').textContent = `${i + 1} / ${N(k)}`;
    await palco.mostrar(D[k].id, i, { dir, cor: D[k].cor, seco });
  }
  function passo(d) {                       // depois do último slide segue para o próximo deck
    let k = S.n, i = S.i + d;
    if (i >= N(k)) { k = (k + 1) % D.length; i = 0; } else if (i < 0) { k = (k + D.length - 1) % D.length; i = N(k) - 1; }
    apIr(k, i, d);
  }
  const curva = { duration: 900, easing: 'cubic-bezier(.76,0,.24,1)' };
  function recorte() {
    const r = quadro.getBoundingClientRect();
    return `inset(${Math.max(0, r.top)}px ${Math.max(0, innerWidth - r.right)}px ${Math.max(0, innerHeight - r.bottom)}px ${Math.max(0, r.left)}px)`;
  }
  // o slide sai do lugar em que está na página e cresce até o tamanho da tela
  function voo() {
    const a = folhas[n].palco.el.getBoundingClientRect(), b = palco.el.getBoundingClientRect();
    return `translate(${a.left - b.left}px,${a.top - b.top}px) scale(${a.width / b.width})`;
  }
  function abrir() {
    if (aberto) return;
    aberto = true; aoMudar(true); contar();
    S.foco = document.activeElement; S.n = n; ap.hidden = false; document.documentElement.style.overflow = 'hidden';
    fora.forEach((e) => (e.inert = true)); vestir();
    palco.terminar(); palco.atual?.remove(); palco.atual = null;
    if (!REDUZ) {
      ap.animate([{ clipPath: recorte() }, { clipPath: 'inset(0 0 0 0)' }], curva);
      palco.el.animate([{ transform: voo(), transformOrigin: '0 0' }, { transform: 'none', transformOrigin: '0 0' }], curva);
    }
    apIr(n, Math.max(0, folhas[n].i), 1, true);
    $('[data-b="prox"]', ap).focus({ preventScroll: true });
  }
  function fechar() {
    if (!aberto || S.fechando) return;
    S.fechando = true;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    if (S.n !== n) { n = S.n; folhas[n].f.style.zIndex = ++z; }
    escrever(); ir(S.i, 1, true);
    const fim = () => {
      ap.hidden = true; S.fechando = aberto = false; document.documentElement.style.overflow = '';
      fora.forEach((e) => (e.inert = false)); aoMudar(false);
      palco.terminar(); palco.atual?.remove(); palco.atual = null;
      S.foco?.focus?.({ preventScroll: true }); contar();
    };
    if (REDUZ) return fim();
    palco.el.animate([{ transform: 'none', transformOrigin: '0 0' }, { transform: voo(), transformOrigin: '0 0' }], { ...curva, fill: 'forwards' })
      .finished.then((a) => { fim(); a.cancel(); });
    const c = ap.animate([{ clipPath: 'inset(0 0 0 0)' }, { clipPath: recorte() }], { ...curva, fill: 'forwards' });
    c.finished.then(() => setTimeout(() => c.cancel(), 0));
  }
  ap.addEventListener('click', (e) => {
    const b = e.target.closest('[data-b]')?.dataset.b, r = e.target.closest('[data-i]');
    if (r) { const i = +r.dataset.i; if (i !== S.i) apIr(S.n, i, i > S.i ? 1 : -1); return; }
    if (b === 'ant') passo(-1); else if (b === 'prox') passo(1); else if (b === 'fechar') fechar();
    // tela cheia no documento inteiro: o cursor do site fica fora do apresentador e sumiria
    else if (b === 'cheia') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {});
    else if (e.target.closest('.ap-area') && !S.arrastou) passo(e.clientX < innerWidth * 0.3 ? -1 : 1);
  });
  if (!document.fullscreenEnabled) $('[data-b="cheia"]', ap).hidden = true;
  addEventListener('keydown', (e) => {
    if (!aberto) return;
    const k = e.key;
    if (k === 'Escape') return fechar();
    if (k === 'Tab') {                      // o foco fica dentro do apresentador
      const f = $$('button', ap).filter((b) => b.offsetParent), a = document.activeElement;
      if (e.shiftKey && a === f[0]) { e.preventDefault(); f.at(-1).focus(); } else if (!e.shiftKey && a === f.at(-1)) { e.preventDefault(); f[0].focus(); }
      return;
    }
    if (['ArrowRight', 'ArrowDown', 'PageDown'].includes(k) || (k === ' ' && !e.target.closest('button'))) { e.preventDefault(); passo(1); }
    else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(k)) { e.preventDefault(); passo(-1); }
    else if (k === 'Home') apIr(S.n, 0, -1); else if (k === 'End') apIr(S.n, N(S.n) - 1, 1);
  });
  // roda: um slide por gesto; o embalo do trackpad não conta como gesto novo
  let trava = 0, ultima = 0;
  ap.addEventListener('wheel', (e) => {
    e.preventDefault();
    const t = performance.now(), novo = t - ultima > 160, v = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX; ultima = t;
    if (Math.abs(v) < 8 || t < trava || (!novo && t < trava + 700)) return;
    trava = t + 850; passo(v > 0 ? 1 : -1);
  }, { passive: false });
  let toque = null;
  area.addEventListener('pointerdown', (e) => { toque = { x: e.clientX, y: e.clientY }; S.arrastou = false; });
  addEventListener('pointerup', (e) => {
    if (!toque) return;
    const dx = e.clientX - toque.x, dy = e.clientY - toque.y; toque = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { S.arrastou = true; passo(dx < 0 ? 1 : -1); setTimeout(() => (S.arrastou = false), 50); }
  });
  addEventListener('pointercancel', () => (toque = null));
  addEventListener('resize', () => { if (aberto) caber(); });

  function traduzir() {
    const x = X();
    $('.rotulo', sec).innerHTML = x.rotulo; $('.ap-abrir').textContent = x.abrir;
    $$('.ap-item small').forEach((s, k) => (s.textContent = `${N(k)} slides`));
    $$('[data-b]', ap).forEach((b) => { const s = $('b', b); if (s) s.textContent = x[b.dataset.b]; else { b.title = x[b.dataset.b]; b.setAttribute('aria-label', x[b.dataset.b]); } });
    escrever();
    if (aberto) { vestir(); marcar($('.ap-barra .riscos'), S.i); }
  }
  traduzir();
  return { traduzir, abrir, fechar, S, folhas };
};
