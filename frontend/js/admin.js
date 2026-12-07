/* =============================================
   ADMIN.JS — Dashboard administrativo
   Sem handlers inline: tudo via addEventListener (compatível com CSP)
   ============================================= */

let todosProdutos = [];
let editandoId = null;
let timerSessao = null;
let erroCarga = false;   // true quando a lista nunca chegou a carregar

const $ = id => document.getElementById(id);

/* ── INICIALIZAÇÃO ── */
document.addEventListener('DOMContentLoaded', () => {
  $('loginForm').addEventListener('submit', fazerLogin);
  $('produtoForm').addEventListener('submit', salvarProduto);
  $('modalOverlay').addEventListener('click', e => {
    if (e.target.id === 'modalOverlay') fecharModal();
  });
  document.querySelectorAll('[data-fechar-modal]').forEach(b => b.addEventListener('click', fecharModal));
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if ($('modalOverlay').classList.contains('open')) fecharModal();
    else fecharMenu();
  });

  // Menu lateral no celular
  $('btnMenu').addEventListener('click', () => ($('sidebar').classList.contains('aberta') ? fecharMenu() : abrirMenu()));
  $('sidebarVeu').addEventListener('click', fecharMenu);

  $('btnLogout').addEventListener('click', logout);
  $('btnNovo').addEventListener('click', () => abrirModal());
  $('navProdutos').addEventListener('click', () => { irPara('produtos'); fecharMenu(); });
  $('navCatalogo').addEventListener('click', () => { fecharMenu(); window.open('../index.html', '_blank', 'noopener,noreferrer'); });

  $('adminSearch').addEventListener('input', filtrarTabela);
  $('filterCat').addEventListener('change', filtrarTabela);
  $('filterDisp').addEventListener('change', filtrarTabela);

  // Ações da tabela (delegação de eventos)
  $('produtosTabela').addEventListener('click', e => {
    const btn = e.target.closest('button[data-acao]');
    if (!btn) return;
    if (btn.dataset.acao === 'recarregar') { carregarProdutos(); return; }
    const id = safeId(btn.dataset.id);
    if (!id) return;
    if (btn.dataset.acao === 'editar')  editarProduto(id);
    if (btn.dataset.acao === 'toggle')  toggleDisp(id);
    if (btn.dataset.acao === 'excluir') deletarProduto(id);
  });
  $('produtosTabela').addEventListener('error', e => {
    if (e.target.tagName === 'IMG') e.target.style.display = 'none';
  }, true);

  if (AuthAPI.isLoggedIn()) mostrarApp();
});

/* ── AUTH ── */
async function fazerLogin(e) {
  e.preventDefault();
  const user = $('loginUser').value.trim();
  const pass = $('loginPass').value;
  const errEl = $('loginError');
  const btn = e.submitter || $('loginForm').querySelector('button[type=submit]');
  errEl.style.display = 'none';
  if (btn) btn.disabled = true;
  try {
    await AuthAPI.login(user, pass);
    $('loginPass').value = '';
    mostrarApp();
  } catch (err) {
    errEl.textContent = err.status === 429
      ? 'Muitas tentativas. Aguarde alguns minutos e tente novamente.'
      : 'Usuário ou senha incorretos.';
    errEl.style.display = 'block';
  } finally {
    if (btn) btn.disabled = false;
  }
}

function mostrarApp() {
  $('loginScreen').style.display = 'none';
  $('adminApp').style.display = 'block';
  agendarFimDaSessao();
  carregarProdutos();
}

// Desloga automaticamente quando o token expira
function agendarFimDaSessao() {
  clearTimeout(timerSessao);
  try {
    const t = getToken();
    const exp = JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp * 1000;
    timerSessao = setTimeout(() => sessaoExpirada(), Math.max(exp - Date.now(), 0));
  } catch { sessaoExpirada(); }
}

function sessaoExpirada() {
  AuthAPI.logout();
  alert('Sua sessão expirou. Faça login novamente.');
  location.reload();
}

function logout() {
  AuthAPI.logout();
  location.reload();
}

// Se a API responder 401 (token inválido/expirado), volta para o login
function tratarErro(err) {
  if (err.status === 401) { sessaoExpirada(); return; }
  const detalhes = err.erros ? ' — ' + Object.values(err.erros).join('; ') : '';
  toast('Erro: ' + err.message + detalhes, 'error');
}

/* ── PRODUTOS ── */
async function carregarProdutos() {
  // Primeira carga (ou nova tentativa após erro): mostra "Carregando..."
  if (!todosProdutos.length) {
    $('produtosTabela').innerHTML = '<tr class="loading-row"><td colspan="7">Carregando...</td></tr>';
  }
  try {
    const dados = await ProdutosAPI.listarTodos();
    todosProdutos = Array.isArray(dados) ? dados : [];
    erroCarga = false;
  } catch (err) {
    if (err.status === 401) { sessaoExpirada(); return; }
    if (todosProdutos.length) {
      // Já havia uma lista na tela: mantém e avisa que pode estar desatualizada
      toast('Não foi possível atualizar a lista de produtos. Recarregue a página em instantes.', 'error');
      return;
    }
    erroCarga = true;
  }
  atualizarStats();
  filtrarTabela();
}

function renderErroCarga() {
  $('produtosTabela').innerHTML = `
    <tr class="erro-row"><td colspan="7">
      Não foi possível carregar os produtos.
      <span>O servidor pode levar alguns segundos para acordar. Verifique a conexão e tente de novo.</span>
      <button class="btn-sm btn-edit" type="button" data-acao="recarregar">Tentar de novo</button>
    </td></tr>`;
}

function atualizarStats() {
  if (erroCarga) {
    ['statTotal', 'statDisp', 'statIndisp', 'statPromo'].forEach(id => { $(id).textContent = '—'; });
    return;
  }
  const total  = todosProdutos.length;
  const disp   = todosProdutos.filter(p => p.disponivel).length;
  const promo  = todosProdutos.filter(p => p.promocao).length;
  $('statTotal').textContent  = total;
  $('statDisp').textContent   = disp;
  $('statIndisp').textContent = total - disp;
  $('statPromo').textContent  = promo;
}

function renderTabela(lista) {
  const tbody = $('produtosTabela');
  if (lista.length === 0) {
    tbody.innerHTML = '<tr class="loading-row"><td colspan="7">Nenhum produto encontrado</td></tr>';
    return;
  }
  const fmtPreco = v => v != null ? 'R$ ' + (parseFloat(v) || 0).toFixed(2).replace('.', ',') : '';
  tbody.innerHTML = lista.map(p => {
    const id = safeId(p.id);
    if (!id) return '';
    const img = safeUrl(p.imagemUrl || p.imagem);
    return `
    <tr>
      <td>${img ? `<img src="${escapeHTML(img)}" alt="${escapeHTML(p.nome)}" referrerpolicy="no-referrer">` : ''}</td>
      <td><strong>${escapeHTML(p.nome)}</strong></td>
      <td><span class="badge-sm badge-cat">${escapeHTML(p.categoria)}</span></td>
      <td>
        ${p.precoAnt ? `<small style="text-decoration:line-through;color:#aaa">${fmtPreco(p.precoAnt)}</small><br>` : ''}
        <strong style="color:var(--tinta)">${fmtPreco(p.preco)}</strong>
      </td>
      <td>
        <div class="tags">
          ${p.destaque ? '<span class="badge-sm badge-dest">⭐ Destaque</span>' : ''}
          ${p.promocao ? '<span class="badge-sm badge-promo">🏷 Promo</span>' : ''}
        </div>
      </td>
      <td>
        <span class="badge-sm ${p.disponivel ? 'badge-disp' : 'badge-indisp'}">
          ${p.disponivel ? '✓ Disponível' : '✗ Indisponível'}
        </span>
      </td>
      <td>
        <div class="td-actions">
          <button class="btn-sm btn-edit" data-acao="editar" data-id="${id}">Editar</button>
          <button class="btn-sm btn-toggle ${p.disponivel ? '' : 'off'}" data-acao="toggle" data-id="${id}">
            ${p.disponivel ? 'Desativar' : 'Ativar'}
          </button>
          <button class="btn-sm btn-del" data-acao="excluir" data-id="${id}">Excluir</button>
        </div>
      </td>
    </tr>`;
  }).join('');
}

/* ── FILTROS ── */
function filtrarTabela() {
  if (erroCarga) { renderErroCarga(); return; }
  const termo = $('adminSearch').value.toLowerCase();
  const cat   = $('filterCat').value;
  const disp  = $('filterDisp').value;
  let lista = todosProdutos;
  if (termo) lista = lista.filter(p => (p.nome || '').toLowerCase().includes(termo) || (p.descricao || '').toLowerCase().includes(termo));
  if (cat)   lista = lista.filter(p => p.categoria === cat);
  if (disp !== '') lista = lista.filter(p => String(p.disponivel) === disp);
  renderTabela(lista);
}

/* ── MODAL ── */
function abrirModal(p = null) {
  editandoId = p ? safeId(p.id) : null;
  $('modalTitulo').textContent = p ? 'Editar Produto' : 'Novo Produto';
  $('fId').value          = p?.id ?? '';
  $('fNome').value        = p?.nome ?? '';
  $('fCategoria').value   = p?.categoria ?? '';
  $('fPreco').value       = p?.preco ?? '';
  $('fPrecoAnt').value    = p?.precoAnt ?? '';
  $('fDescricao').value   = p?.descricao ?? '';
  $('fImagem').value      = p?.imagemUrl ?? p?.imagem ?? '';
  $('fImagem2').value     = p?.imagemUrl2 ?? '';
  $('fImagem3').value     = p?.imagemUrl3 ?? '';
  $('fGenero').value      = p?.genero ?? '';
  $('fDestaque').checked  = p?.destaque ?? false;
  $('fPromocao').checked  = p?.promocao ?? false;
  $('fDisponivel').checked = p?.disponivel ?? true;
  $('modalOverlay').classList.add('open');
}

function fecharModal() {
  $('modalOverlay').classList.remove('open');
  $('produtoForm').reset();
  editandoId = null;
}

function editarProduto(id) {
  const p = todosProdutos.find(x => x.id === id);
  if (p) abrirModal(p);
}

/* ── CRUD ── */
function urlOuNull(v) {
  v = v.trim();
  return v ? v : null;
}

async function salvarProduto(e) {
  e.preventDefault();
  const precoAntVal = $('fPrecoAnt').value;
  const dto = {
    nome:       $('fNome').value.trim(),
    categoria:  $('fCategoria').value,
    preco:      parseFloat($('fPreco').value),
    precoAnt:   precoAntVal ? parseFloat(precoAntVal) : null,
    descricao:  $('fDescricao').value.trim() || null,
    imagemUrl:  urlOuNull($('fImagem').value),
    imagemUrl2: urlOuNull($('fImagem2').value),
    imagemUrl3: urlOuNull($('fImagem3').value),
    genero:     $('fGenero').value || null,
    destaque:   $('fDestaque').checked,
    promocao:   $('fPromocao').checked,
    disponivel: $('fDisponivel').checked,
  };

  for (const campo of ['imagemUrl', 'imagemUrl2', 'imagemUrl3']) {
    if (dto[campo] && !safeUrl(dto[campo])) {
      toast('As imagens precisam ser URLs começando com https://', 'error');
      return;
    }
  }

  try {
    if (editandoId) {
      await ProdutosAPI.atualizar(editandoId, dto);
      toast('Produto atualizado!', 'success');
    } else {
      await ProdutosAPI.criar(dto);
      toast('Produto criado!', 'success');
    }
    fecharModal();
    await carregarProdutos();
  } catch (err) {
    tratarErro(err);
  }
}

async function toggleDisp(id) {
  try {
    await ProdutosAPI.alternarDisponibilidade(id);
    toast('Status atualizado!', 'success');
    await carregarProdutos();
  } catch (err) {
    tratarErro(err);
  }
}

async function deletarProduto(id) {
  const p = todosProdutos.find(x => x.id === id);
  if (!confirm(`Excluir "${p?.nome ?? ''}"? Esta ação não pode ser desfeita.`)) return;
  try {
    await ProdutosAPI.deletar(id);
    toast('Produto excluído!', 'success');
    await carregarProdutos();
  } catch (err) {
    tratarErro(err);
  }
}

/* ── TOAST ── */
function toast(msg, tipo = '') {
  const el = $('toast');
  el.textContent = msg;
  el.className = 'toast ' + tipo;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 3500);
}

/* ── MENU LATERAL (celular) ── */
function abrirMenu() {
  $('sidebar').classList.add('aberta');
  $('sidebarVeu').classList.add('aberto');
  $('btnMenu').setAttribute('aria-expanded', 'true');
  $('btnMenu').setAttribute('aria-label', 'Fechar menu');
}

function fecharMenu() {
  if (!$('sidebar').classList.contains('aberta')) return;
  $('sidebar').classList.remove('aberta');
  $('sidebarVeu').classList.remove('aberto');
  $('btnMenu').setAttribute('aria-expanded', 'false');
  $('btnMenu').setAttribute('aria-label', 'Abrir menu');
  $('btnMenu').focus();
}

function irPara(secao) {
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  $('navProdutos').classList.add('active');
}
