/* =============================================
   API.JS — Comunicação com o Backend
   ============================================= */

const API_BASE = 'https://suaessencia-api.onrender.com';

/* ── SEGURANÇA: helpers anti-XSS ── */

// Escapa texto antes de inserir em HTML (conteúdo ou atributos)
function escapeHTML(v) {
  return String(v ?? '').replace(/[&<>"'`=\/]/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;',
    "'": '&#39;', '`': '&#96;', '=': '&#61;', '/': '&#47;'
  }[c]));
}

// Só aceita URLs https:// bem formadas; qualquer outra coisa vira ''
function safeUrl(v) {
  if (!v) return '';
  try {
    const u = new URL(String(v));
    return u.protocol === 'https:' ? u.href : '';
  } catch { return ''; }
}

// IDs vindos da API devem ser inteiros positivos
function safeId(v) {
  const n = Number(v);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

/* ── TOKEN JWT (admin) ── */
// Guardado em sessionStorage: some ao fechar a aba (reduz janela de roubo)
function getToken()     { try { return sessionStorage.getItem('se_token'); } catch { return null; } }
function setToken(t)    { try { sessionStorage.setItem('se_token', t); } catch {} }
function removeToken()  {
  try { sessionStorage.removeItem('se_token'); } catch {}
  try { localStorage.removeItem('se_token'); } catch {} // limpa versões antigas
}

function tokenExpirado(token) {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return !payload.exp || payload.exp * 1000 <= Date.now();
  } catch { return true; }
}

async function apiFetch(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  const token = getToken();
  if (token && !tokenExpirado(token)) headers['Authorization'] = 'Bearer ' + token;

  const res = await fetch(API_BASE + path, {
    ...options,
    headers,
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
  });

  if (res.status === 401 && token) {
    removeToken(); // token inválido/expirado
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: 'Erro desconhecido' }));
    const e = new Error(err.message || `HTTP ${res.status}`);
    e.status = res.status;
    e.erros = err.erros;
    throw e;
  }
  if (res.status === 204) return null;
  return res.json();
}

/* ── PRODUTOS ── */
const ProdutosAPI = {
  listar: ()            => apiFetch('/api/produtos'),
  buscar: (id)          => apiFetch(`/api/produtos/${encodeURIComponent(id)}`),
  listarTodos: ()       => apiFetch('/api/produtos/admin/todos'),
  criar:  (data)        => apiFetch('/api/produtos', { method: 'POST', body: JSON.stringify(data) }),
  atualizar: (id, data) => apiFetch(`/api/produtos/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(data) }),
  alternarDisponibilidade: (id) => apiFetch(`/api/produtos/${encodeURIComponent(id)}/disponibilidade`, { method: 'PATCH' }),
  deletar: (id)         => apiFetch(`/api/produtos/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  // Envia o arquivo da imagem (Blob) e recebe { url } com o link público dela
  enviarImagem: (blob)  => apiFetch('/api/produtos/admin/imagens', {
    method: 'POST', headers: { 'Content-Type': blob.type }, body: blob,
  }),
};

/* ── AUTH ── */
const AuthAPI = {
  login: async (username, password) => {
    const data = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password })
    });
    setToken(data.token);
    return data;
  },
  logout: () => removeToken(),
  isLoggedIn: () => {
    const t = getToken();
    if (!t) return false;
    if (tokenExpirado(t)) { removeToken(); return false; }
    return true;
  },
};
