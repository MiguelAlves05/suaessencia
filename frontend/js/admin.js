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

  configurarCamposImagem();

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
  sessaoModal++;
  envioPendentes = 0;
  atualizarBotaoSalvar();
  document.querySelectorAll('.campo-imagem').forEach(c => { setStatus(c, ''); atualizarPrevia(c); });
  $('modalOverlay').classList.add('open');
}

function fecharModal() {
  $('modalOverlay').classList.remove('open');
  $('produtoForm').reset();
  editandoId = null;
  sessaoModal++;          // uploads ainda em andamento não mexem mais no formulário
  envioPendentes = 0;
  atualizarBotaoSalvar();
  document.querySelectorAll('.campo-imagem').forEach(c => { setStatus(c, ''); atualizarPrevia(c); });
}

/* ── IMAGENS (upload do computador) ── */
const IMG_LADO_MAX = 1600;               // px no maior lado
const IMG_QUALIDADE = 0.85;
const IMG_BYTES_MAX = 5 * 1024 * 1024;   // mesmo limite do backend
let envioPendentes = 0;
let sessaoModal = 0;

function configurarCamposImagem() {
  document.querySelectorAll('.campo-imagem').forEach(campo => {
    const inputUrl = $(campo.dataset.campo);
    const inputArquivo = campo.querySelector('[data-arquivo]');
    const img = campo.querySelector('.imagem-previa img');

    campo.querySelector('[data-escolher]').addEventListener('click', () => inputArquivo.click());
    campo.querySelector('[data-remover]').addEventListener('click', () => {
      inputUrl.value = '';
      setStatus(campo, '');
      atualizarPrevia(campo);
    });
    inputUrl.addEventListener('input', () => { setStatus(campo, ''); atualizarPrevia(campo); });
    img.addEventListener('error', () => {
      img.hidden = true;
      if (inputUrl.value.trim()) setStatus(campo, 'Não foi possível exibir essa imagem.', 'erro');
    });
    inputArquivo.addEventListener('change', () => {
      const arquivo = inputArquivo.files && inputArquivo.files[0];
      inputArquivo.value = '';   // permite escolher o mesmo arquivo de novo
      if (arquivo) enviarArquivo(campo, arquivo);
    });
  });
}

function atualizarPrevia(campo) {
  const url = safeUrl($(campo.dataset.campo).value.trim());
  const img = campo.querySelector('.imagem-previa img');
  if (url) {
    if (img.getAttribute('src') !== url) img.src = url;
    img.hidden = false;
  } else {
    img.removeAttribute('src');
    img.hidden = true;
  }
  campo.querySelector('[data-remover]').hidden = !$(campo.dataset.campo).value.trim();
}

function setStatus(campo, msg, tipo = '') {
  const el = campo.querySelector('.imagem-status');
  el.textContent = msg;
  el.className = 'imagem-status' + (tipo ? ' ' + tipo : '');
}

function atualizarBotaoSalvar() {
  const btn = $('produtoForm').querySelector('button[type=submit]');
  btn.disabled = envioPendentes > 0;
  btn.textContent = envioPendentes > 0 ? 'Aguarde o envio da imagem...' : 'Salvar Produto';
}

async function enviarArquivo(campo, arquivo) {
  const sessao = sessaoModal;
  const btnEscolher = campo.querySelector('[data-escolher]');
  btnEscolher.disabled = true;
  envioPendentes++;
  atualizarBotaoSalvar();
  setStatus(campo, 'Preparando imagem...');
  try {
    const blob = await prepararImagem(arquivo);
    if (sessao !== sessaoModal) return;
    setStatus(campo, `Enviando (${formatarTamanho(blob.size)})...`);
    const { url } = await ProdutosAPI.enviarImagem(blob);
    if (sessao !== sessaoModal) return;
    if (!safeUrl(url)) throw new Error('Resposta inesperada do servidor');
    $(campo.dataset.campo).value = url;
    atualizarPrevia(campo);
    setStatus(campo, 'Imagem enviada. Clique em "Salvar Produto" para concluir.', 'ok');
  } catch (err) {
    if (sessao !== sessaoModal) return;
    if (err.status === 401) { sessaoExpirada(); return; }
    const msg = err.status === 413 ? 'Imagem grande demais (máximo 5 MB).'
              : err.status === 503 ? 'Upload ainda não configurado no servidor.'
              : (err.message || 'Falha ao enviar a imagem.');
    setStatus(campo, msg, 'erro');
  } finally {
    btnEscolher.disabled = false;
    if (sessao === sessaoModal) {
      envioPendentes = Math.max(envioPendentes - 1, 0);
      atualizarBotaoSalvar();
    }
  }
}

/**
 * Reduz a foto para no máximo 1600 px e converte para WebP (ou JPEG, se o navegador
 * não gerar WebP). Uma foto de celular de 4 MB costuma cair para 150–400 KB.
 */
async function prepararImagem(arquivo) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(arquivo);
  } catch {
    throw new Error('Formato não suportado. Use uma imagem JPG, PNG ou WebP.');
  }

  const escala = Math.min(1, IMG_LADO_MAX / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * escala);
  canvas.height = Math.round(bitmap.height * escala);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();

  const originalAceito = /^image\/(jpeg|png|webp)$/.test(arquivo.type);

  // Alguns navegadores (proteção contra rastreamento, certos PNGs) desenham a imagem
  // em branco sem avisar. Nesse caso envia o arquivo original em vez de uma imagem vazia.
  if (canvasEmBranco(ctx, canvas.width, canvas.height)) {
    if (originalAceito && arquivo.size <= IMG_BYTES_MAX) return arquivo;
    throw new Error('Não foi possível processar essa imagem neste navegador. Tente salvá-la como JPG ou use outro navegador.');
  }

  let blob = await canvasParaBlob(canvas, 'image/webp');
  if (!blob || blob.type !== 'image/webp') {
    // JPEG não tem transparência: pinta o fundo de branco antes
    ctx.globalCompositeOperation = 'destination-over';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    blob = await canvasParaBlob(canvas, 'image/jpeg');
  }

  // Se a conversão não ajudou (imagem já pequena e otimizada), envia o original
  if (originalAceito && escala === 1 && (!blob || arquivo.size <= blob.size)) blob = arquivo;

  if (!blob) throw new Error('Não foi possível processar a imagem.');
  if (blob.size > IMG_BYTES_MAX) throw new Error('Imagem grande demais (máximo 5 MB).');
  return blob;
}

/**
 * true se a imagem desenhada está vazia: quase tudo transparente ou de uma cor só.
 * Usa tolerância porque o Brave (e outros navegadores com proteção contra rastreamento)
 * acrescenta um leve "ruído" aos pixels, e aí uma imagem vazia não fica exatamente uniforme.
 */
function canvasEmBranco(ctx, largura, altura) {
  let dados;
  try {
    dados = ctx.getImageData(0, 0, largura, altura).data;
  } catch {
    return false;   // sem acesso aos pixels: não dá para conferir, segue normal
  }
  const TOLERANCIA = 12;          // diferença por canal considerada "ruído"
  const totalPixels = dados.length / 4;
  // Confere cerca de 20 mil pixels espalhados, para não travar em fotos grandes
  const passo = Math.max(1, Math.floor(totalPixels / 20000)) * 4;
  const [r0, g0, b0, a0] = dados;
  let amostras = 0, comConteudo = 0;
  for (let i = 0; i < dados.length; i += passo) {
    amostras++;
    const a = dados[i + 3];
    if (a < TOLERANCIA) continue;  // praticamente transparente
    if (Math.abs(dados[i] - r0) > TOLERANCIA || Math.abs(dados[i + 1] - g0) > TOLERANCIA ||
        Math.abs(dados[i + 2] - b0) > TOLERANCIA || Math.abs(a - a0) > TOLERANCIA) {
      comConteudo++;
    }
  }
  // Menos de 0,5% dos pixels com algo diferente = imagem vazia
  return comConteudo < amostras * 0.005;
}

function canvasParaBlob(canvas, tipo) {
  return new Promise(resolve => canvas.toBlob(resolve, tipo, IMG_QUALIDADE));
}

function formatarTamanho(bytes) {
  return bytes >= 1024 * 1024
    ? (bytes / 1024 / 1024).toFixed(1).replace('.', ',') + ' MB'
    : Math.max(1, Math.round(bytes / 1024)) + ' KB';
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
