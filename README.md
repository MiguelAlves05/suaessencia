# 🌹 Sua Essência — Catálogo de Perfumes

> Catálogo digital para a perfumaria **Sua Essência** — desenvolvido com HTML/CSS/JS, Spring Boot, PostgreSQL e Docker.

---

## 📱 Demonstração

| Página | Descrição |
|--------|-----------|
| `/index.html` | Catálogo público com filtros e busca |
| `/pages/produto.html` | Página de detalhe do produto com galeria |
| `/pages/quem-somos.html` | História e valores da marca |
| `/pages/contato.html` | Formulário de contato via WhatsApp |
| `/pages/admin.html` | Dashboard administrativo (requer login) |

---

## 🗂️ Estrutura do Projeto

```
suaessencia/
├── frontend/
│   ├── index.html               ← Catálogo público
│   ├── css/
│   │   ├── global.css           ← Sistema visual (cores, tipo, cabeçalho, sacola, cartões, rodapé)
│   │   ├── catalog.css          ← Home: hero, coleções, notas olfativas, catálogo
│   │   └── paginas.css          ← Produto, Quem somos, Contato
│   ├── js/
│   │   ├── api.js               ← Comunicação com o backend (JWT + REST)
│   │   ├── loja.js              ← Sacola, favoritos, cabeçalho e cartões (todas as páginas)
│   │   ├── catalog.js           ← Home: coleções, vitrine, notas, filtros e busca
│   │   ├── src/hero3d.js        ← Frasco 3D do hero (fonte)
│   │   └── hero3d.min.js        ← Bundle gerado por `npm run build:hero`
│   ├── vendor/                  ← GSAP + ScrollTrigger
│   └── pages/
│       ├── produto.html         ← Página de detalhe com galeria de fotos
│       ├── quem-somos.html      ← Página institucional
│       ├── contato.html         ← Fale conosco via WhatsApp
│       └── admin.html           ← Dashboard admin protegido por JWT
│
├── backend/
│   ├── Dockerfile
│   ├── .dockerignore            ← Mantém .properties locais e target/ fora da imagem
│   ├── pom.xml
│   └── src/main/java/com/suaessencia/backend/
│       ├── BackendApplication.java
│       ├── controller/
│       │   ├── ProdutoController.java   ← Endpoints REST
│       │   └── AuthController.java      ← Login JWT
│       ├── model/
│       │   └── Produto.java             ← Entidade JPA
│       ├── dto/
│       │   ├── ProdutoDTO.java
│       │   └── AuthDTO.java
│       ├── repository/
│       │   └── ProdutoRepository.java
│       ├── service/
│       │   └── ProdutoService.java
│       ├── security/
│       │   ├── JwtUtil.java
│       │   └── JwtFilter.java
│       └── config/
│           ├── SecurityConfig.java
│           ├── GlobalExceptionHandler.java
│           ├── AdminUserStore.java
│           └── DataInitializer.java
│
├── docker-compose.yml           ← PostgreSQL + Backend juntos
├── .gitignore
└── README.md
```

---

## ✨ Funcionalidades

### Catálogo Público
- Grid responsivo de produtos com foto, nome e preço
- **Página de detalhe** com galeria de até 3 fotos e navegação por setas
- Filtro por **categoria** (Árabe, Importados, Body Splash, Maquiagem, Miniaturas)
- Filtro por **gênero** (Feminino, Masculino, Unissex)
- Filtro por **Mais Vendidos** e **Promoções**
- Barra de **busca** por nome e descrição
- Botão **"Finalizar no WhatsApp"** com mensagem automática do produto
- Página **Quem Somos** institucional
- Página **Fale Conosco** com formulário que abre o WhatsApp

### Dashboard Admin
- Login seguro com **JWT** (token de 24 horas)
- Estatísticas: total de produtos, disponíveis, indisponíveis e promoções
- **Adicionar** produto com nome, categoria, gênero, preço, preço antigo, descrição e até 3 imagens
- **Editar** produto existente
- **Ativar/Desativar** disponibilidade sem excluir
- **Excluir** produto
- Busca e filtros na tabela de produtos
- Produtos indisponíveis somem do catálogo mas continuam visíveis no admin

---

## 🎨 Identidade visual

| Nome | Hex | Uso |
|------|-----|-----|
| Preto | `#000000` | Hero, notas olfativas, história, rodapé |
| Marfim | `#F2EBDF` | Fundo principal |
| Cetim | `#E4D6C2` | Fundos de foto, estados ativos |
| Champagne | `#C9A96B` | Destaques, contadores |
| Rose gold | `#B7737A` | Favoritos, acentos |
| Âmbar | `#B5743A` | Brilhos e banner |
| Tinta | `#1B1713` | Texto sobre claro |

Tipografia: **Inter** (títulos e texto), via Google Fonts.

### Frontend: build do hero 3D

O frasco 3D do hero usa Three.js e fica em `frontend/js/src/hero3d.js`. O arquivo servido é o bundle `frontend/js/hero3d.min.js`, gerado assim:

```bash
cd frontend
npm install
npm run build:hero
```

GSAP e ScrollTrigger ficam em `frontend/vendor/` (servidos pelo próprio site, por causa da CSP `script-src 'self'`). O resto do frontend continua sem build.

A sacola e os favoritos ficam no `localStorage` do navegador. O pedido segue pelo WhatsApp com itens, subtotal, CEP (endereço consultado no ViaCEP) e forma de pagamento.

---

## 🛠️ Tecnologias

| Camada | Tecnologia |
|--------|-----------|
| Frontend | HTML5, CSS3, JavaScript (Vanilla), Three.js (hero 3D), GSAP + ScrollTrigger |
| Backend | Java 17, Spring Boot 3.4.1 |
| Segurança | Spring Security + JWT (jjwt 0.12.6) |
| Banco de Dados | PostgreSQL 16 |
| ORM | Hibernate / Spring Data JPA |
| Containerização | Docker + Docker Compose |
| Imagens | Cloudinary |
| Deploy Backend | Render (Docker) |
| Deploy Frontend | GitHub Pages (domínio próprio) |

---

## 📡 Endpoints da API

| Método | Rota | Acesso | Descrição |
|--------|------|--------|-----------|
| `GET` | `/api/produtos` | Público | Lista produtos disponíveis |
| `GET` | `/api/produtos/{id}` | Público | Detalhe de um produto |
| `POST` | `/api/auth/login` | Público | Login, retorna token JWT |
| `GET` | `/api/produtos/admin/todos` | Admin | Lista todos (incl. inativos) |
| `POST` | `/api/produtos` | Admin | Cria produto |
| `PUT` | `/api/produtos/{id}` | Admin | Edita produto |
| `PATCH` | `/api/produtos/{id}/disponibilidade` | Admin | Ativa/desativa |
| `DELETE` | `/api/produtos/{id}` | Admin | Remove produto |

---

## ⚙️ Pré-requisitos

- Java 17
- Docker Desktop
- Maven 3.9+

---

## 🚀 Rodando Localmente

**1. Clone o repositório:**
```bash
git clone https://github.com/MiguelAlves05/suaessencia.git
cd suaessencia
```

**2. Crie o `.env` com os segredos:**
```bash
cp .env.example .env
```
Edite o arquivo e troque todos os valores (gere segredos com `openssl rand -base64 48`).

**3. Suba com Docker:**
```bash
docker-compose up --build
```

**4. Acesse o frontend:**

Abra `frontend/index.html` com o Live Server do VSCode em:
```
http://127.0.0.1:5500/frontend/index.html
```

**5. Dashboard admin:**
```
http://127.0.0.1:5500/frontend/pages/admin.html
```
- Usuário e senha: os valores de `ADMIN_USERNAME` e `ADMIN_PASSWORD` no `.env`

> No Docker, o backend lê a configuração **só** das variáveis de ambiente do `docker-compose.yml`/`.env`.
> Os arquivos `application*.properties` ficam fora da imagem (`backend/.dockerignore`), assim nenhuma senha local vai parar dentro dela.

---

## ☁️ Deploy em Produção

### Backend → Render
1. Crie um **Web Service** no [render.com](https://render.com) apontando para este repositório, com **Root Directory** `backend` e ambiente **Docker** (usa o `backend/Dockerfile`)
2. Crie um banco **PostgreSQL** no Render
3. Configure as variáveis de ambiente do serviço:

| Variável | Valor |
|----------|-------|
| `SPRING_DATASOURCE_URL` | `jdbc:postgresql://HOST:5432/BANCO` (use a *Internal Database URL* trocando `postgresql://` por `jdbc:postgresql://` e sem usuário/senha) |
| `SPRING_DATASOURCE_USERNAME` | Usuário do PostgreSQL |
| `SPRING_DATASOURCE_PASSWORD` | Senha do PostgreSQL |
| `JWT_SECRET` | Chave aleatória com 32+ caracteres (`openssl rand -base64 48`) |
| `ADMIN_USERNAME` | Usuário do admin |
| `ADMIN_PASSWORD` | Senha forte (12+ caracteres) |
| `CORS_ALLOWED_ORIGINS` | `https://suaessenciaperfumaria.com.br,https://www.suaessenciaperfumaria.com.br` |
| `TRUST_PROXY` | `true` (o Render fica atrás de um proxy; ver "Segurança") |
| `SUPABASE_URL` | `https://<projeto>.supabase.co` (upload de imagens) |
| `SUPABASE_SERVICE_KEY` | Chave secreta do Supabase (*secret key* ou a antiga *service_role*). Nunca vai para o frontend |
| `SUPABASE_BUCKET` | Opcional. Nome do bucket público das imagens (padrão: `produtos`) |

A porta vem da variável `PORT`, que o próprio Render define.

**Upload de imagens:** o admin envia a foto escolhida no computador para `POST /api/produtos/admin/imagens` (só admin, até 5 MB, apenas JPG/PNG/WebP conferidos pelos bytes do arquivo). O backend grava no **Supabase Storage**, no bucket público `produtos`, e devolve o link, que é salvo no produto como antes. Antes de enviar, o navegador reduz a foto para no máximo 1600 px em WebP. Sem `SUPABASE_URL`/`SUPABASE_SERVICE_KEY`, o app funciona normalmente e só o botão de upload responde que não está configurado; colar links continua funcionando. Os arquivos `application*.properties` não vão para a imagem: em produção tudo vem dessas variáveis.

### Frontend → GitHub Pages
1. Em **Settings → Pages** do repositório, publique a branch `main` (pasta raiz)
2. O arquivo `CNAME` aponta o domínio `suaessenciaperfumaria.com.br`; o `index.html` da raiz redireciona para `frontend/index.html`
3. A URL da API fica em `frontend/js/api.js` (`API_BASE`) e também no `connect-src` da CSP de cada página HTML. Se a URL do Render mudar, atualize os dois

> Para testar o frontend contra o backend local (Docker), troque temporariamente `API_BASE` para `http://localhost:8080` e adicione essa origem ao `connect-src` da página.

---

## 🔑 Segurança

**Backend**
- Senhas com **BCrypt** (custo 12) e comparação em tempo constante (não revela se o usuário existe)
- **JWT** HS256 com issuer/audience validados, segredo mínimo de 32 bytes e expiração configurável
- Rotas admin (inclusive `GET /api/produtos/admin/**`) exigem token; rotas não mapeadas são negadas
- **Limite de tentativas de login**: 5 falhas por IP / 20 por usuário a cada 15 min → HTTP 429. O IP só é lido do `X-Forwarded-For` com `TRUST_PROXY=true` (atrás de proxy, como no Render); sem isso, usa o IP da conexão, que não pode ser forjado
- **CORS** restrito às origens em `CORS_ALLOWED_ORIGINS` (curinga `*` é recusado)
- Validação rígida de entrada: categorias/gêneros em lista fechada, imagens só `https://`, limites de tamanho
- Corpo de requisição limitado a 64 KB; erros nunca expõem stack trace ou mensagens internas
- Cabeçalhos: HSTS, CSP, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`
- Produtos indisponíveis não são expostos na API pública

**Frontend**
- Todo dado vindo da API é escapado antes de ir para o HTML (anti-XSS)
- **Content-Security-Policy** sem scripts inline (`script-src 'self'`)
- Token guardado em `sessionStorage` e descartado ao expirar ou ao receber 401
- Links externos com `rel="noopener noreferrer"`

**Segredos**
- `application.properties` e `.env` no `.gitignore`; use `.env.example` como modelo
- `application*.properties` também no `backend/.dockerignore`: nunca entram na imagem Docker

---

## 👤 Autor

**Miguel Alves** — Estudante de Análise e Desenvolvimento de Sistemas

[![GitHub](https://img.shields.io/badge/GitHub-MiguelAlves05-181717?logo=github)](https://github.com/MiguelAlves05)

---

*© 2026 Sua Essência — Perfumaria Exclusiva*
