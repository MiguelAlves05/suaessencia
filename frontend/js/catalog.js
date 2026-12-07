/* =============================================
   CATALOG.JS — Página inicial: coleções, vitrine,
   notas olfativas e catálogo com filtros.
   Depende de api.js e loja.js.
   ============================================= */

let todosOsProdutos = [];
const filtro = { cat: 'todos', genero: 'todos', extra: null, termo: '', precoMax: 0, ordem: '' };
const porId = id => todosOsProdutos.find(p => safeId(p.id) === id);
const normalizar = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

document.addEventListener('DOMContentLoaded', async () => {
  const grid = document.getElementById('productsGrid');
  ligarCartoes(grid, porId);
  ligarCartoes(document.getElementById('trilho'), porId);
  iniciarFiltros();
  iniciarColecoes();
  iniciarAbas();
  iniciarNotas();
  iniciarParallax();
  document.getElementById('btnConsultoria').href =
    linkWhats('Olá! Quero ajuda para escolher uma fragrância. Gosto de perfumes…');

  grid.innerHTML = Array.from({ length: 8 }, () => '<div class="esqueleto" aria-hidden="true"></div>').join('');
  await carregarProdutos();
  if (location.hash === '#favoritos') mostrarFavoritos();
});

async function carregarProdutos() {
  const grid = document.getElementById('productsGrid');
  try {
    const dados = await ProdutosAPI.listar();
    todosOsProdutos = Array.isArray(dados) ? dados : [];
  } catch {
    grid.setAttribute('aria-busy', 'false');
    grid.innerHTML = `
      <div class="erro-carga">
        <p>Não conseguimos carregar o catálogo.</p>
        <span>O servidor pode levar alguns segundos para acordar. Tente de novo.</span>
        <button class="btn btn-linha" type="button" id="btnTentar">Tentar de novo</button>
      </div>`;
    document.getElementById('btnTentar').addEventListener('click', () => {
      grid.innerHTML = Array.from({ length: 8 }, () => '<div class="esqueleto" aria-hidden="true"></div>').join('');
      carregarProdutos();
    });
    return;
  }
  grid.setAttribute('aria-busy', 'false');
  contarColecoes();
  renderDestaques('destaque');
  aplicarFiltros();
  window.ScrollTrigger?.refresh();
}

/* ── Catálogo ── */
function renderizar(lista) {
  const grid = document.getElementById('productsGrid');
  const vazio = document.getElementById('emptyState');
  const count = document.getElementById('resultsCount');
  vazio.hidden = lista.length > 0;
  count.textContent = lista.length
    ? `${lista.length} ${lista.length === 1 ? 'produto' : 'produtos'}`
    : '';
  const editorial = !filtro.termo && lista.length >= 7;
  grid.innerHTML = lista.map((p, i) => cardHTML(p, { classe: editorial && i % 7 === 0 ? 'amplo' : '' })).join('');
}

function aplicarFiltros() {
  const termo = normalizar(filtro.termo.trim());
  const favs = Favoritos.ids();
  let lista = todosOsProdutos.filter(p =>
    (filtro.cat === 'todos' || p.categoria === filtro.cat) &&
    (filtro.genero === 'todos' || p.genero === filtro.genero) &&
    (filtro.extra !== 'destaque' || p.destaque) &&
    (filtro.extra !== 'promocao' || p.promocao) &&
    (filtro.extra !== 'favoritos' || favs.has(safeId(p.id))) &&
    (!filtro.precoMax || Number(p.preco) <= filtro.precoMax) &&
    (!termo || normalizar(`${p.nome} ${p.descricao} ${p.categoria}`).includes(termo))
  );
  const ordens = {
    menor: (a, b) => a.preco - b.preco,
    maior: (a, b) => b.preco - a.preco,
    novos: (a, b) => b.id - a.id,
    nome:  (a, b) => String(a.nome).localeCompare(String(b.nome), 'pt-BR'),
  };
  if (ordens[filtro.ordem]) lista = [...lista].sort(ordens[filtro.ordem]);
  else lista = [...lista].sort((a, b) => (b.destaque - a.destaque));
  renderizar(lista);
}

function marcar(seletor, ativo) {
  document.querySelectorAll(seletor).forEach(b => b.setAttribute('aria-pressed', b === ativo));
}

function iniciarFiltros() {
  const filtros = document.getElementById('filtros');
  filtros.addEventListener('click', e => {
    const b = e.target.closest('.chip');
    if (!b) return;
    if (b.dataset.cat)    { filtro.cat = b.dataset.cat; marcar('[data-cat]', b); }
    if (b.dataset.genero) { filtro.genero = b.dataset.genero; marcar('[data-genero]', b); }
    if (b.dataset.filter) {
      const mesmo = filtro.extra === b.dataset.filter;
      filtro.extra = mesmo ? null : b.dataset.filter;
      marcar('[data-filter]', mesmo ? null : b);
    }
    aplicarFiltros();
  });
  let t;
  document.getElementById('searchInput').addEventListener('input', e => {
    clearTimeout(t);
    t = setTimeout(() => { filtro.termo = e.target.value; aplicarFiltros(); }, 120);
  });
  document.getElementById('precoMax').addEventListener('change', e => { filtro.precoMax = Number(e.target.value) || 0; aplicarFiltros(); });
  document.getElementById('ordem').addEventListener('change', e => { filtro.ordem = e.target.value; aplicarFiltros(); });
  document.getElementById('btnLimparFiltros').addEventListener('click', resetFiltros);
  document.querySelectorAll('[data-ver-favoritos]').forEach(a => a.addEventListener('click', () => mostrarFavoritos()));
  document.addEventListener('favoritos:mudou', () => { if (filtro.extra === 'favoritos') aplicarFiltros(); });
}

function definirFiltro({ cat = 'todos', genero = 'todos', extra = null } = {}) {
  Object.assign(filtro, { cat, genero, extra, termo: '', precoMax: 0 });
  document.getElementById('searchInput').value = '';
  document.getElementById('precoMax').value = '';
  marcar('[data-cat]', document.querySelector(`[data-cat="${CSS.escape(cat)}"]`));
  marcar('[data-genero]', document.querySelector(`[data-genero="${CSS.escape(genero)}"]`));
  marcar('[data-filter]', extra ? document.querySelector(`[data-filter="${extra}"]`) : null);
  aplicarFiltros();
}
function resetFiltros() { definirFiltro(); }
function mostrarFavoritos() { definirFiltro({ extra: 'favoritos' }); }

/* ── Coleções: contagem e foto que segue o cursor ── */
function itensDaColecao(chave) {
  const [tipo, valor] = chave.split(':');
  return todosOsProdutos.filter(p => (tipo === 'cat' ? p.categoria : p.genero) === valor);
}
function contarColecoes() {
  document.querySelectorAll('[data-colecao]').forEach(a => {
    const n = itensDaColecao(a.dataset.colecao).length;
    a.querySelector('[data-qtd]').textContent = n ? String(n).padStart(2, '0') : '';
    a.setAttribute('aria-label', `${a.querySelector('.indice-nome').textContent}, ${n} ${n === 1 ? 'produto' : 'produtos'}`);
  });
}
function iniciarColecoes() {
  const indice = document.getElementById('indiceColecoes');
  indice.addEventListener('click', e => {
    const a = e.target.closest('[data-colecao]');
    if (!a) return;
    const [tipo, valor] = a.dataset.colecao.split(':');
    definirFiltro(tipo === 'cat' ? { cat: valor } : { genero: valor });
  });

  const foto = document.getElementById('indiceFoto');
  const img = foto.querySelector('img');
  if (!matchMedia('(pointer: fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let x = 0, y = 0, fx = 0, fy = 0, raf = 0;
  const seguir = () => {
    fx += (x - fx) * 0.14; fy += (y - fy) * 0.14;
    foto.style.left = `${fx}px`; foto.style.top = `${fy}px`;
    raf = foto.classList.contains('visivel') ? requestAnimationFrame(seguir) : 0;
  };
  indice.addEventListener('pointermove', e => {
    x = e.clientX + 160; y = e.clientY;
    const a = e.target.closest('[data-colecao]');
    const p = a && itensDaColecao(a.dataset.colecao).find(p => safeUrl(p.imagemUrl));
    if (!p) { foto.classList.remove('visivel'); return; }
    const src = safeUrl(p.imagemUrl);
    if (img.src !== src) { img.src = src; img.referrerPolicy = 'no-referrer'; }
    if (!foto.classList.contains('visivel')) { fx = x; fy = y; foto.classList.add('visivel'); }
    if (!raf) raf = requestAnimationFrame(seguir);
  });
  indice.addEventListener('pointerleave', () => foto.classList.remove('visivel'));
}

/* ── Vitrine com abas ── */
function renderDestaques(aba) {
  const secao = document.getElementById('destaques');
  const trilho = document.getElementById('trilho');
  const listas = {
    destaque: todosOsProdutos.filter(p => p.destaque),
    promocao: todosOsProdutos.filter(p => p.promocao || (p.precoAnt && p.precoAnt > p.preco)),
    novidades: [...todosOsProdutos].sort((a, b) => b.id - a.id).slice(0, 10),
  };
  document.querySelectorAll('[data-aba]').forEach(b => { b.hidden = listas[b.dataset.aba].length === 0; });
  if (!listas[aba].length) aba = Object.keys(listas).find(k => listas[k].length);
  if (!aba) { secao.hidden = true; return; }
  secao.hidden = false;
  document.querySelectorAll('[data-aba]').forEach(b => b.setAttribute('aria-selected', b.dataset.aba === aba));
  trilho.innerHTML = listas[aba].slice(0, 12).map(p => cardHTML(p)).join('');
  trilho.scrollLeft = 0;
  window.ScrollTrigger?.refresh();
}
function iniciarAbas() {
  document.querySelector('.abas').addEventListener('click', e => {
    const b = e.target.closest('[data-aba]');
    if (b) renderDestaques(b.dataset.aba);
  });
}

/* ── Notas olfativas: camadas trocadas pela rolagem ── */
function iniciarNotas() {
  const secao = document.getElementById('descobrir');
  const { gsap, ScrollTrigger } = window;
  const camadas = [...secao.querySelectorAll('.camada')];
  const amplo = matchMedia('(min-width: 901px) and (min-height: 640px)').matches;
  if (!gsap || !ScrollTrigger || !amplo || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  gsap.registerPlugin(ScrollTrigger);
  secao.classList.add('encenado');
  const trilha = document.createElement('div');
  trilha.className = 'trilha-camadas';
  trilha.setAttribute('aria-hidden', 'true');
  trilha.innerHTML = camadas.map(() => '<span><i></i></span>').join('');
  secao.querySelector('.notas-cabeca').appendChild(trilha);
  const barras = trilha.querySelectorAll('i');
  const fim = secao.querySelector('.notas-fim');

  gsap.set(camadas.slice(1), { autoAlpha: 0, y: 40 });
  gsap.set(fim, { autoAlpha: 0 });
  const tl = gsap.timeline({
    defaults: { ease: 'power2.inOut' },
    scrollTrigger: {
      trigger: secao.querySelector('.notas-palco'), start: 'top top', end: '+=240%',
      pin: true, scrub: 0.8,
      onUpdate: s => { secao.dataset.tom = ['saida', 'coracao', 'fundo'][Math.min(2, Math.floor(s.progress * 3))]; },
    },
  });
  tl.to(barras[0], { scaleX: 1, duration: 1, ease: 'none' })
    .to(camadas[0], { autoAlpha: 0, y: -40, duration: 0.5 })
    .to(camadas[1], { autoAlpha: 1, y: 0, duration: 0.5 }, '<0.2')
    .to(barras[1], { scaleX: 1, duration: 1, ease: 'none' })
    .to(camadas[1], { autoAlpha: 0, y: -40, duration: 0.5 })
    .to(camadas[2], { autoAlpha: 1, y: 0, duration: 0.5 }, '<0.2')
    .to(barras[2], { scaleX: 1, duration: 1, ease: 'none' })
    .to(fim, { autoAlpha: 1, duration: 0.4 }, '<0.4');
}

/* ── Parallax suave na foto da história ── */
function iniciarParallax() {
  const { gsap, ScrollTrigger } = window;
  const img = document.querySelector('[data-parallax]');
  if (!img || !gsap || !ScrollTrigger || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  gsap.registerPlugin(ScrollTrigger);
  gsap.fromTo(img, { yPercent: -8 }, {
    yPercent: 0, ease: 'none',
    scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: true },
  });
}
