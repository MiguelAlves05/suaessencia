/* =============================================
   PRODUTO.JS — Página de detalhe do produto
   Depende de api.js e loja.js.
   ============================================= */

const SETA = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
let produto = null, fotos = [], fotoAtual = 0, qtd = 1, relacionados = [], timerFoto = 0;

function estado(titulo, texto, acao = '') {
  const raiz = document.getElementById('produtoRaiz');
  raiz.setAttribute('aria-busy', 'false');
  raiz.innerHTML = `<div class="estado"><p>${escapeHTML(titulo)}</p><span>${escapeHTML(texto)}</span>${acao}</div>`;
}

function trocarFoto(i) {
  if (i < 0 || i >= fotos.length) return;
  fotoAtual = i;
  const img = document.getElementById('fotoPrincipal');
  if (img) {
    img.style.opacity = '0';
    // cliques rápidos: só a última troca vale
    clearTimeout(timerFoto);
    timerFoto = setTimeout(() => {
      img.closest('.galeria-palco')?.classList.remove('sem-foto');
      img.src = fotos[fotoAtual];
      img.style.opacity = '1';
    }, 180);
  }
  document.querySelectorAll('[data-foto]').forEach((b, k) => b.setAttribute('aria-current', k === i));
  const ant = document.querySelector('.seta-ant'), prox = document.querySelector('.seta-prox');
  if (ant) ant.disabled = i === 0;
  if (prox) prox.disabled = i === fotos.length - 1;
}

// Foto que não carrega: mostra o placeholder sem remover o <img>, para a galeria continuar funcionando
function ligarErrosDaGaleria() {
  const galeria = document.querySelector('.galeria');
  galeria?.addEventListener('error', e => {
    const img = e.target;
    if (img.tagName !== 'IMG') return;
    if (img.id === 'fotoPrincipal') img.closest('.galeria-palco').classList.add('sem-foto');
    else img.classList.add('quebrada');   // miniatura
  }, true);
}

async function carregar() {
  const id = safeId(new URLSearchParams(location.search).get('id'));
  if (!id) { location.href = '../index.html#catalogo'; return; }

  try {
    produto = await ProdutosAPI.buscar(id);
  } catch (e) {
    return e.status === 404
      ? estado('Este produto saiu do catálogo.', 'Veja outras fragrâncias disponíveis.', '<a class="btn btn-linha" href="../index.html#catalogo">Ver o catálogo</a>')
      : estado('Não conseguimos carregar o produto.', 'O servidor pode levar alguns segundos para acordar.', '<button class="btn btn-linha" type="button" data-recarregar>Tentar de novo</button>');
  }

  const p = produto;
  document.title = `${p.nome} — Sua Essência`;
  document.querySelector('meta[name="description"]')?.setAttribute('content', String(p.descricao || p.nome).slice(0, 155));
  fotos = [p.imagemUrl, p.imagemUrl2, p.imagemUrl3].map(safeUrl).filter(Boolean);
  const desconto = p.precoAnt && Number(p.precoAnt) > Number(p.preco) ? Math.round((1 - p.preco / p.precoAnt) * 100) : 0;
  const nome = escapeHTML(p.nome);
  const cat = escapeHTML(p.categoria);
  const fav = Favoritos.tem(p.id);
  const msg = `Olá! Vi na loja da *Sua Essência* e quero comprar:\n\n*${p.nome}*: ${fmtBRL(p.preco)}\n\nPode me passar o frete e o link de pagamento?`;

  const raiz = document.getElementById('produtoRaiz');
  raiz.setAttribute('aria-busy', 'false');
  raiz.innerHTML = `
    <ol class="trilha-nav" aria-label="Você está em">
      <li><a href="../index.html#catalogo">Catálogo</a></li>
      <li><a href="../index.html#catalogo" data-ir-categoria>${cat}</a></li>
      <li aria-current="page">${nome}</li>
    </ol>
    <article class="produto">
      <div class="galeria">
        <div class="galeria-palco">
          ${fotos.length
            ? `<img id="fotoPrincipal" src="${escapeHTML(fotos[0])}" alt="${nome}" referrerpolicy="no-referrer" fetchpriority="high">
               <div class="card-vazio galeria-vazio" aria-hidden="true">${escapeHTML(p.nome.trim().charAt(0))}</div>`
            : `<div class="card-vazio">${escapeHTML(p.nome.trim().charAt(0))}</div>`}
          ${fotos.length > 1 ? `
            <button class="seta seta-ant" type="button" data-nav="-1" aria-label="Foto anterior" disabled>${SETA('M15 18l-6-6 6-6')}</button>
            <button class="seta seta-prox" type="button" data-nav="1" aria-label="Próxima foto">${SETA('M9 18l6-6-6-6')}</button>` : ''}
        </div>
        ${fotos.length > 1 ? `<div class="miniaturas">${fotos.map((f, i) => `
          <button type="button" data-foto="${i}" aria-current="${i === 0}" aria-label="Ver foto ${i + 1} de ${fotos.length}">
            <img src="${escapeHTML(f)}" alt="" loading="lazy" referrerpolicy="no-referrer">
          </button>`).join('')}</div>` : ''}
      </div>

      <div class="produto-info">
        <p class="produto-cat">${escapeHTML([p.categoria, p.genero].filter(Boolean).join(', '))}</p>
        <h1 class="produto-nome">${nome}</h1>
        <div class="produto-preco">
          <strong>${fmtBRL(p.preco)}</strong>
          ${desconto ? `<s>${fmtBRL(p.precoAnt)}</s><span class="selo selo-oferta">−${desconto}%</span>` : ''}
          ${p.destaque ? '<span class="selo" style="background:var(--cetim)">Mais vendido</span>' : ''}
        </div>
        <p class="pix">Pagamento por Pix ou cartão de crédito, combinado no atendimento.</p>
        <div class="comprar">
          <div class="qtd" role="group" aria-label="Quantidade">
            <button type="button" data-q="-1" aria-label="Diminuir quantidade">${ICONES.menos}</button>
            <span id="qtd" aria-live="polite">1</span>
            <button type="button" data-q="1" aria-label="Aumentar quantidade">${ICONES.mais}</button>
          </div>
          <button class="btn btn-escuro" type="button" id="btnAdicionar">${ICONES.sacola} Adicionar à sacola</button>
          <button class="favoritar" type="button" data-favoritar="${safeId(p.id)}" aria-pressed="${fav}" aria-label="${fav ? 'Remover dos favoritos' : 'Salvar nos favoritos'}: ${nome}">${ICONES.coracao}</button>
        </div>
        <a class="btn btn-linha btn-largo" href="${escapeHTML(linkWhats(msg))}" target="_blank" rel="noopener noreferrer">${ICONES.whats} Comprar direto pelo WhatsApp</a>
        ${p.descricao ? `<p class="produto-desc">${escapeHTML(p.descricao)}</p>` : ''}
        <div class="passos">
          <h2>Como funciona a compra</h2>
          <ol class="passos-lista">
          <li>Adicione os produtos à sacola e informe seu CEP.</li>
          <li>Envie o pedido pelo WhatsApp. Respondemos com o frete e o total.</li>
          <li>Pague por Pix ou cartão de crédito e combine a entrega com a gente.</li>
          </ol>
        </div>
      </div>
    </article>`;

  ligarPagina();
  carregarRelacionados();
}

function ligarPagina() {
  const raiz = document.getElementById('produtoRaiz');
  ligarCartoes(raiz, () => produto);
  raiz.addEventListener('click', e => {
    const f = e.target.closest('[data-foto]');
    if (f) return trocarFoto(Number(f.dataset.foto));
    const n = e.target.closest('[data-nav]');
    if (n) return trocarFoto(fotoAtual + Number(n.dataset.nav));
    const q = e.target.closest('[data-q]');
    if (q) { qtd = Math.max(1, Math.min(20, qtd + Number(q.dataset.q))); document.getElementById('qtd').textContent = qtd; }
  });
  document.getElementById('btnAdicionar').addEventListener('click', () => {
    Sacola.adicionar(produto, qtd);
    avisar(`${qtd > 1 ? qtd + ' unidades de ' : ''}${produto.nome} na sacola`);
    window.abrirSacola?.();
  });
  ligarErrosDaGaleria();
  // setas do teclado navegam pela galeria
  document.querySelector('.galeria')?.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') trocarFoto(fotoAtual + 1);
    if (e.key === 'ArrowLeft') trocarFoto(fotoAtual - 1);
  });
}

async function carregarRelacionados() {
  try {
    const todos = await ProdutosAPI.listar();
    relacionados = (Array.isArray(todos) ? todos : [])
      .filter(x => x.categoria === produto.categoria && safeId(x.id) !== safeId(produto.id))
      .slice(0, 4);
  } catch { relacionados = []; }
  if (!relacionados.length) return;
  const grade = document.getElementById('relGrade');
  grade.innerHTML = relacionados.map(p => cardHTML(p)).join('');
  ligarCartoes(grade, id => relacionados.find(p => safeId(p.id) === id));
  document.getElementById('relacionados').hidden = false;
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('produtoRaiz').addEventListener('click', e => {
    if (e.target.closest('[data-recarregar]')) location.reload();
  });
  carregar();
});
