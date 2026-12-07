/* =============================================
   LOJA.JS — Sacola, favoritos, cabeçalho e cartões
   Compartilhado por todas as páginas públicas.
   Depende de api.js (escapeHTML, safeUrl, safeId).
   ============================================= */

const WHATSAPP = '5516981840032';
const RAIZ = document.body.dataset.raiz || '';   // '' na home, '../' em /pages

const fmtBRL = v => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const linkWhats = texto => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(texto)}`;
const linkProduto = id => `${RAIZ}pages/produto.html?id=${id}`;

const ICONES = {
  sacola: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 7h12l1 14H5L6 7Z"/><path d="M9 7V6a3 3 0 0 1 6 0v1"/></svg>',
  coracao: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19.5 12.6 12 20l-7.5-7.4A4.6 4.6 0 0 1 12 6.3a4.6 4.6 0 0 1 7.5 6.3Z"/></svg>',
  mais: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  menos: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14"/></svg>',
  fechar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  whats: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.08-.3-.15-1.26-.47-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.07c.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.7.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2-1.42.25-.69.25-1.29.18-1.41-.08-.13-.28-.2-.57-.35ZM12 0C5.37 0 0 5.37 0 12c0 2.63.85 5.06 2.28 7.04L.79 23.21l4.33-1.38A11.95 11.95 0 0 0 12 24c6.63 0 12-5.37 12-12S18.63 0 12 0Z"/></svg>',
};

/* ── Armazenamento local ── */
const Guardado = {
  ler(chave, padrao) {
    try { const v = JSON.parse(localStorage.getItem(chave)); return v ?? padrao; } catch { return padrao; }
  },
  gravar(chave, v) { try { localStorage.setItem(chave, JSON.stringify(v)); } catch {} },
};

/* ── Favoritos ── */
const Favoritos = {
  ids() { return new Set(Guardado.ler('se_favoritos', []).map(safeId).filter(Boolean)); },
  tem(id) { return this.ids().has(safeId(id)); },
  alternar(id) {
    const s = this.ids(), n = safeId(id);
    if (!n) return false;
    s.has(n) ? s.delete(n) : s.add(n);
    Guardado.gravar('se_favoritos', [...s]);
    atualizarContadores();
    document.dispatchEvent(new CustomEvent('favoritos:mudou'));
    return s.has(n);
  },
};

/* ── Sacola ── */
const Sacola = {
  itens() {
    return Guardado.ler('se_sacola', []).filter(i => safeId(i.id) && i.qtd > 0);
  },
  salvar(itens) { Guardado.gravar('se_sacola', itens); atualizarContadores(); renderSacola(); },
  adicionar(p, qtd = 1) {
    const id = safeId(p.id);
    if (!id) return;
    const itens = this.itens();
    const atual = itens.find(i => i.id === id);
    if (atual) atual.qtd = Math.min(atual.qtd + qtd, 20);
    else itens.push({
      id, qtd,
      nome: String(p.nome || '').slice(0, 150),
      categoria: String(p.categoria || '').slice(0, 50),
      preco: Number(p.preco) || 0,
      img: safeUrl(p.imagemUrl || p.img || ''),
    });
    this.salvar(itens);
  },
  mudarQtd(id, delta) {
    const itens = this.itens();
    const it = itens.find(i => i.id === safeId(id));
    if (!it) return;
    it.qtd = Math.max(0, Math.min(it.qtd + delta, 20));
    this.salvar(itens.filter(i => i.qtd > 0));
  },
  remover(id) { this.salvar(this.itens().filter(i => i.id !== safeId(id))); },
  total() { return this.itens().reduce((s, i) => s + i.preco * i.qtd, 0); },
  quantidade() { return this.itens().reduce((s, i) => s + i.qtd, 0); },
};

/* ── Cartão de produto (catálogo, vitrines, relacionados) ── */
function cardHTML(p, opcoes = {}) {
  const id = safeId(p.id);
  if (!id) return '';
  const img = safeUrl(p.imagemUrl || p.imagem);
  const desconto = p.precoAnt && Number(p.precoAnt) > Number(p.preco)
    ? Math.round((1 - Number(p.preco) / Number(p.precoAnt)) * 100) : 0;
  const selos = [
    desconto ? `<span class="selo selo-oferta">−${desconto}%</span>` : '',
    p.destaque ? `<span class="selo">Mais vendido</span>` : '',
  ].join('');
  const fav = Favoritos.tem(id);
  const nome = escapeHTML(p.nome);
  const href = escapeHTML(linkProduto(id));

  return `
    <article class="card ${opcoes.classe || ''}" data-id="${id}">
      <a class="card-midia" href="${href}" tabindex="-1" aria-hidden="true">
        ${img ? `<img src="${escapeHTML(img)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`
              : `<div class="card-vazio">${escapeHTML((p.nome || 'S').trim().charAt(0))}</div>`}
      </a>
      ${selos ? `<div class="selos">${selos}</div>` : ''}
      <button class="favoritar" type="button" data-favoritar="${id}" aria-pressed="${fav}" aria-label="${fav ? 'Remover dos favoritos' : 'Salvar nos favoritos'}: ${nome}">${ICONES.coracao}</button>
      <div class="card-info">
        <span class="card-cat">${escapeHTML([p.categoria, p.genero].filter(Boolean).join(', '))}</span>
        <a class="card-nome" href="${href}">${nome}</a>
        <div class="card-linha">
          <span class="preco">${desconto ? `<s>${fmtBRL(p.precoAnt)}</s>` : ''}${fmtBRL(p.preco)}</span>
          <button class="add" type="button" data-adicionar="${id}" aria-label="Adicionar à sacola: ${nome}">${ICONES.sacola}<span>Adicionar</span></button>
        </div>
      </div>
    </article>`;
}

// Delegação: qualquer container com cartões
function ligarCartoes(container, buscarProduto) {
  container.addEventListener('click', e => {
    const fav = e.target.closest('[data-favoritar]');
    if (fav) {
      const ativo = Favoritos.alternar(fav.dataset.favoritar);
      fav.setAttribute('aria-pressed', ativo);
      fav.setAttribute('aria-label', fav.getAttribute('aria-label').replace(/^[^:]+/, ativo ? 'Remover dos favoritos' : 'Salvar nos favoritos'));
      avisar(ativo ? 'Salvo nos favoritos' : 'Removido dos favoritos');
      return;
    }
    const add = e.target.closest('[data-adicionar]');
    if (add) {
      const p = buscarProduto(Number(add.dataset.adicionar));
      if (!p) return;
      Sacola.adicionar(p);
      add.classList.add('ok');
      add.innerHTML = `${ICONES.check}<span>Na sacola</span>`;
      setTimeout(() => { add.classList.remove('ok'); add.innerHTML = `${ICONES.sacola}<span>Adicionar</span>`; }, 1800);
      avisar(`${p.nome} foi para a sacola`);
    }
  });
  // Só imagens de cartão viram placeholder; outras (ex.: galeria do produto) têm tratamento próprio
  container.addEventListener('error', e => {
    if (e.target.tagName === 'IMG' && e.target.closest('.card-midia')) {
      const ph = document.createElement('div');
      ph.className = 'card-vazio';
      ph.textContent = 'S';
      e.target.replaceWith(ph);
    }
  }, true);
}

/* ── Aviso ── */
let avisoT;
function avisar(texto) {
  let el = document.getElementById('aviso');
  if (!el) {
    el = document.createElement('div');
    el.id = 'aviso'; el.className = 'aviso'; el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  el.textContent = texto;
  el.classList.add('visivel');
  clearTimeout(avisoT);
  avisoT = setTimeout(() => el.classList.remove('visivel'), 2400);
}

/* ── Contadores do cabeçalho ── */
function atualizarContadores() {
  const q = Sacola.quantidade(), f = Favoritos.ids().size;
  document.querySelectorAll('[data-contador="sacola"]').forEach(el => {
    if (el.textContent !== String(q) && q > 0) { el.classList.remove('pulsa'); void el.offsetWidth; el.classList.add('pulsa'); }
    el.textContent = q; el.dataset.zero = q === 0;
  });
  document.querySelectorAll('[data-contador="favoritos"]').forEach(el => { el.textContent = f; el.dataset.zero = f === 0; });
  document.querySelectorAll('[data-abrir-sacola]').forEach(b => b.setAttribute('aria-label', `Abrir sacola, ${q} ${q === 1 ? 'item' : 'itens'}`));
}

/* ── Gaveta da sacola ── */
function montarSacola() {
  const veu = document.createElement('div');
  veu.className = 'veu'; veu.id = 'veuSacola';
  const aside = document.createElement('aside');
  aside.className = 'sacola'; aside.id = 'sacola';
  aside.setAttribute('role', 'dialog'); aside.setAttribute('aria-modal', 'true'); aside.setAttribute('aria-labelledby', 'sacolaTitulo');
  aside.innerHTML = `
    <div class="sacola-topo">
      <h2 id="sacolaTitulo">Sua sacola</h2>
      <button class="fechar" type="button" data-fechar-sacola aria-label="Fechar sacola">${ICONES.fechar}</button>
    </div>
    <div class="sacola-corpo" id="sacolaCorpo"></div>
    <form class="sacola-pe" id="sacolaPe" novalidate>
      <div class="subtotal"><span>Subtotal</span><strong id="sacolaTotal">R$ 0,00</strong></div>
      <p class="nota-frete">O frete é calculado pelo CEP e confirmado no WhatsApp antes do pagamento.</p>
      <div class="campos">
        <div class="campos-linha">
          <div class="campo"><label for="pedNome">Seu nome</label><input id="pedNome" autocomplete="name" maxlength="80" required></div>
          <div class="campo"><label for="pedCep">CEP de entrega</label><input id="pedCep" inputmode="numeric" autocomplete="postal-code" maxlength="9" placeholder="00000-000" required></div>
        </div>
        <p class="campo"><span class="ajuda" id="pedCepInfo" aria-live="polite"></span></p>
        <fieldset class="campo" style="border:0">
          <legend class="sr-only">Forma de pagamento</legend>
          <div class="pagamento">
            <label><input type="radio" name="pag" value="Pix" checked><span>Pix</span></label>
            <label><input type="radio" name="pag" value="Cartão de crédito"><span>Cartão de crédito</span></label>
          </div>
        </fieldset>
      </div>
      <button class="btn btn-escuro btn-largo" type="submit">${ICONES.whats} Enviar pedido pelo WhatsApp</button>
    </form>`;
  document.body.append(veu, aside);

  let gatilho = null;
  const abrir = () => {
    gatilho = document.activeElement;
    renderSacola();
    veu.classList.add('aberto'); aside.classList.add('aberta');
    document.documentElement.style.overflow = 'hidden';
    setTimeout(() => aside.querySelector('.fechar').focus(), 50);
  };
  const fechar = () => {
    veu.classList.remove('aberto'); aside.classList.remove('aberta');
    document.documentElement.style.overflow = '';
    gatilho?.focus?.();
  };
  window.abrirSacola = abrir;

  document.addEventListener('click', e => {
    if (e.target.closest('[data-abrir-sacola]')) { e.preventDefault(); abrir(); }
    if (e.target.closest('[data-fechar-sacola]') || e.target === veu) fechar();
  });
  document.addEventListener('keydown', e => {
    if (!aside.classList.contains('aberta')) return;
    if (e.key === 'Escape') fechar();
    if (e.key === 'Tab') {   // mantém o foco dentro da gaveta
      const f = [...aside.querySelectorAll('button, input, select, a[href]')].filter(el => !el.disabled && el.offsetParent);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f.at(-1).focus(); }
      else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); }
    }
  });

  aside.querySelector('#sacolaCorpo').addEventListener('click', e => {
    const b = e.target.closest('[data-qtd]');
    if (b) return Sacola.mudarQtd(b.dataset.id, Number(b.dataset.qtd));
    const r = e.target.closest('[data-remover]');
    if (r) Sacola.remover(r.dataset.remover);
  });

  // CEP → cidade (ViaCEP)
  const cep = aside.querySelector('#pedCep'), info = aside.querySelector('#pedCepInfo');
  let endereco = '';
  cep.value = Guardado.ler('se_cep', '');
  aside.querySelector('#pedNome').value = Guardado.ler('se_nome', '');
  const consultar = async () => {
    const n = cep.value.replace(/\D/g, '');
    cep.value = n.length > 5 ? `${n.slice(0, 5)}-${n.slice(5, 8)}` : n;
    endereco = '';
    info.classList.remove('erro');
    if (n.length !== 8) { info.textContent = ''; return; }
    info.textContent = 'Consultando CEP…';
    try {
      const r = await fetch(`https://viacep.com.br/ws/${n}/json/`, { credentials: 'omit', referrerPolicy: 'no-referrer' });
      const d = await r.json();
      if (d.erro) throw new Error();
      endereco = [d.logradouro, d.bairro, `${d.localidade}/${d.uf}`].filter(Boolean).join(', ');
      info.textContent = `Entrega para ${endereco}`;
      Guardado.gravar('se_cep', cep.value);
    } catch {
      info.textContent = 'Não encontramos esse CEP. Confira os 8 números.';
      info.classList.add('erro');
    }
  };
  cep.addEventListener('input', consultar);
  if (cep.value) consultar();

  aside.querySelector('#sacolaPe').addEventListener('submit', e => {
    e.preventDefault();
    const itens = Sacola.itens();
    const nome = aside.querySelector('#pedNome').value.trim().slice(0, 80);
    const pag = aside.querySelector('input[name=pag]:checked').value;
    if (!itens.length) return;
    if (!nome) { aside.querySelector('#pedNome').focus(); avisar('Digite seu nome para enviar o pedido'); return; }
    if (cep.value.replace(/\D/g, '').length !== 8) { cep.focus(); avisar('Digite o CEP de entrega'); return; }
    Guardado.gravar('se_nome', nome);
    const linhas = itens.map(i => `${i.qtd}x *${i.nome}*: ${fmtBRL(i.preco * i.qtd)}`).join('\n');
    const msg = `Olá! Quero fazer um pedido na *Sua Essência*:\n\n${linhas}\n\nSubtotal: *${fmtBRL(Sacola.total())}*\n\nNome: ${nome}\nCEP: ${cep.value}${endereco ? ` (${endereco})` : ''}\nPagamento: ${pag}\n\nPode calcular o frete e me enviar o link de pagamento?`;
    window.open(linkWhats(msg), '_blank', 'noopener,noreferrer');
  });
}

function renderSacola() {
  const corpo = document.getElementById('sacolaCorpo');
  if (!corpo) return;
  const itens = Sacola.itens();
  const pe = document.getElementById('sacolaPe');
  pe.hidden = itens.length === 0;
  document.getElementById('sacolaTotal').textContent = fmtBRL(Sacola.total());
  if (!itens.length) {
    corpo.innerHTML = `
      <div class="sacola-vazia">
        <p>Sua sacola está vazia.</p>
        <span>Escolha uma fragrância no catálogo e ela aparece aqui.</span>
        <a class="btn btn-linha" href="${escapeHTML(RAIZ)}index.html#catalogo" data-fechar-sacola>Ver o catálogo</a>
      </div>`;
    return;
  }
  corpo.innerHTML = itens.map(i => `
    <div class="item">
      ${i.img ? `<img class="item-img" src="${escapeHTML(safeUrl(i.img))}" alt="" referrerpolicy="no-referrer">` : `<div class="item-img"></div>`}
      <div>
        <a class="item-nome" href="${escapeHTML(linkProduto(i.id))}" style="text-decoration:none">${escapeHTML(i.nome)}</a>
        <div class="item-cat">${escapeHTML(i.categoria)}</div>
        <div class="qtd" role="group" aria-label="Quantidade de ${escapeHTML(i.nome)}">
          <button type="button" data-qtd="-1" data-id="${i.id}" aria-label="Diminuir">${ICONES.menos}</button>
          <span>${i.qtd}</span>
          <button type="button" data-qtd="1" data-id="${i.id}" aria-label="Aumentar">${ICONES.mais}</button>
        </div>
      </div>
      <div>
        <div class="item-preco">${fmtBRL(i.preco * i.qtd)}</div>
        <button class="remover" type="button" data-remover="${i.id}">Remover</button>
      </div>
    </div>`).join('');
}

/* ── Cabeçalho: menu e estado sobre o hero ── */
function iniciarTopo() {
  const topo = document.querySelector('.topo');
  const btn = document.getElementById('menuBtn');
  const nav = document.getElementById('navPrincipal');
  btn?.addEventListener('click', () => {
    const aberto = nav.classList.toggle('aberto');
    btn.setAttribute('aria-expanded', aberto);
    if (aberto && topo.classList.contains('sobre-escuro')) topo.classList.remove('sobre-escuro');
    else if (!aberto) ajustar();
  });
  nav?.addEventListener('click', e => { if (e.target.closest('a')) { nav.classList.remove('aberto'); btn?.setAttribute('aria-expanded', 'false'); } });

  const hero = document.querySelector('[data-hero-escuro]');
  function ajustar() {
    if (!hero || nav?.classList.contains('aberto')) return;
    const fim = hero.getBoundingClientRect().bottom;
    topo.classList.toggle('sobre-escuro', fim > 80);
  }
  // em rAF: deixa o ScrollTrigger desafixar o hero antes de medirmos
  let pendente = false;
  const agendar = () => { if (!pendente) { pendente = true; requestAnimationFrame(() => { pendente = false; ajustar(); }); } };
  if (hero) { ajustar(); addEventListener('scroll', agendar, { passive: true }); addEventListener('resize', agendar); }
}

document.addEventListener('DOMContentLoaded', () => {
  iniciarTopo();
  montarSacola();
  atualizarContadores();
  addEventListener('storage', () => { atualizarContadores(); renderSacola(); });
});
