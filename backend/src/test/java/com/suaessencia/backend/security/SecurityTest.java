package com.suaessencia.backend.security;

import com.suaessencia.backend.config.AdminUserStore;
import com.suaessencia.backend.config.GlobalExceptionHandler;
import com.suaessencia.backend.config.SecurityConfig;
import com.suaessencia.backend.controller.AuthController;
import com.suaessencia.backend.controller.ImagemController;
import com.suaessencia.backend.exception.ArmazenamentoException;
import com.suaessencia.backend.controller.ProdutoController;
import com.suaessencia.backend.exception.ProdutoNaoEncontradoException;
import com.suaessencia.backend.service.ProdutoService;
import com.suaessencia.backend.storage.ImagemStorageService;
import com.suaessencia.backend.storage.TipoImagem;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(controllers = {ProdutoController.class, AuthController.class, ImagemController.class})
@Import({SecurityConfig.class, JwtFilter.class, JwtUtil.class, AdminUserStore.class,
        LoginAttemptService.class, GlobalExceptionHandler.class, RequestSizeLimitFilter.class})
@TestPropertySource(properties = {
        "cors.allowed-origins=https://suaessenciaperfumaria.com.br",
        "jwt.secret=segredo-de-teste-com-mais-de-32-bytes-123456",
        "jwt.expiration.ms=3600000"
})
class SecurityTest {

    @Autowired MockMvc mvc;
    @Autowired JwtUtil jwtUtil;
    @Autowired AdminUserStore store;
    @Autowired PasswordEncoder encoder;
    @Autowired LoginAttemptService loginAttempts;
    @MockitoBean ProdutoService service;
    @MockitoBean ImagemStorageService storage;

    static final String PRODUTO_OK = """
        {"nome":"Oud","categoria":"Árabe","preco":10.5,"imagemUrl":"https://res.cloudinary.com/x.jpg"}""";

    @BeforeEach
    void setup() {
        store.register("admin", encoder.encode("SenhaForte#2026"));
        store.setDummyHash(encoder.encode("dummy"));
        loginAttempts.limparTudo();
        when(service.listarTodos()).thenReturn(List.of());
        when(service.listarDisponiveis()).thenReturn(List.of());
    }

    String token() { return "Bearer " + jwtUtil.gerarToken("admin"); }

    @Test void catalogoPublicoAberto() throws Exception {
        mvc.perform(get("/api/produtos")).andExpect(status().isOk());
    }

    @Test void rotaAdminExigeLogin() throws Exception {
        mvc.perform(get("/api/produtos/admin/todos")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/produtos/admin/buscar").param("termo", "oud")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/produtos/admin/todos").header("Authorization", token())).andExpect(status().isOk());
    }

    @Test void escritaExigeLogin() throws Exception {
        mvc.perform(post("/api/produtos").contentType(MediaType.APPLICATION_JSON).content(PRODUTO_OK))
           .andExpect(status().isUnauthorized());
        mvc.perform(delete("/api/produtos/1")).andExpect(status().isUnauthorized());
        mvc.perform(patch("/api/produtos/1/disponibilidade")).andExpect(status().isUnauthorized());
        mvc.perform(put("/api/produtos/1").contentType(MediaType.APPLICATION_JSON).content(PRODUTO_OK))
           .andExpect(status().isUnauthorized());
    }

    @Test void tokenInvalidoOuForjadoRecusado() throws Exception {
        // token com "alg": "none"
        String semAssinatura = "eyJhbGciOiJub25lIn0.eyJzdWIiOiJhZG1pbiJ9.";
        mvc.perform(get("/api/produtos/admin/todos").header("Authorization", "Bearer " + semAssinatura))
           .andExpect(status().isUnauthorized());
        String adulterado = jwtUtil.gerarToken("admin") + "x";
        mvc.perform(get("/api/produtos/admin/todos").header("Authorization", "Bearer " + adulterado))
           .andExpect(status().isUnauthorized());
        // token válido de um usuário que não existe
        mvc.perform(get("/api/produtos/admin/todos").header("Authorization", "Bearer " + jwtUtil.gerarToken("hacker")))
           .andExpect(status().isUnauthorized());
    }

    @Test void rotaDesconhecidaNegada() throws Exception {
        mvc.perform(get("/api/qualquer-coisa").header("Authorization", token())).andExpect(status().isForbidden());
    }

    @Test void validacaoBloqueiaUrlMaliciosa() throws Exception {
        String xss = """
            {"nome":"x","categoria":"Árabe","preco":10,"imagemUrl":"javascript:alert(1)"}""";
        mvc.perform(post("/api/produtos").header("Authorization", token())
                .contentType(MediaType.APPLICATION_JSON).content(xss))
           .andExpect(status().isBadRequest());
        String aspas = """
            {"nome":"x","categoria":"Árabe","preco":10,"imagemUrl":"https://a.com/x\\" onerror=\\"alert(1)"}""";
        mvc.perform(post("/api/produtos").header("Authorization", token())
                .contentType(MediaType.APPLICATION_JSON).content(aspas))
           .andExpect(status().isBadRequest());
        String catInvalida = """
            {"nome":"x","categoria":"<script>","preco":10}""";
        mvc.perform(post("/api/produtos").header("Authorization", token())
                .contentType(MediaType.APPLICATION_JSON).content(catInvalida))
           .andExpect(status().isBadRequest());
    }

    @Test void produtoValidoAceito() throws Exception {
        mvc.perform(post("/api/produtos").header("Authorization", token())
                .contentType(MediaType.APPLICATION_JSON).content(PRODUTO_OK))
           .andExpect(status().isCreated());
    }

    @Test void loginCorretoEForcaBrutaBloqueada() throws Exception {
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\":\"admin\",\"password\":\"SenhaForte#2026\"}"))
           .andExpect(status().isOk()).andExpect(jsonPath("$.token").exists());

        for (int i = 0; i < LoginAttemptService.MAX_FALHAS_POR_IP; i++) {
            mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                    .content("{\"username\":\"admin\",\"password\":\"errada\"}"))
               .andExpect(status().isUnauthorized());
        }
        // mesmo com a senha certa, o IP agora está bloqueado
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\":\"admin\",\"password\":\"SenhaForte#2026\"}"))
           .andExpect(status().isTooManyRequests()).andExpect(header().exists("Retry-After"));
    }

    @Test void xForwardedForForjadoNaoBurlaBloqueio() throws Exception {
        // sem TRUST_PROXY, trocar o X-Forwarded-For a cada tentativa não cria um "IP novo"
        for (int i = 0; i < LoginAttemptService.MAX_FALHAS_POR_IP; i++) {
            mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                    .header("X-Forwarded-For", "10.0.0." + i)
                    .content("{\"username\":\"outro\",\"password\":\"errada\"}"))
               .andExpect(status().isUnauthorized());
        }
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .header("X-Forwarded-For", "10.0.0.99")
                .content("{\"username\":\"outro2\",\"password\":\"errada\"}"))
           .andExpect(status().isTooManyRequests());
    }

    @Test void corsSoParaOrigemPermitida() throws Exception {
        mvc.perform(options("/api/produtos").header("Origin", "https://site-malicioso.com")
                .header("Access-Control-Request-Method", "GET"))
           .andExpect(status().isForbidden());
        mvc.perform(options("/api/produtos").header("Origin", "https://suaessenciaperfumaria.com.br")
                .header("Access-Control-Request-Method", "GET"))
           .andExpect(status().isOk())
           .andExpect(header().string("Access-Control-Allow-Origin", "https://suaessenciaperfumaria.com.br"));
    }

    @Test void erroNaoVazaDetalhes() throws Exception {
        when(service.buscarDisponivelPorId(anyLong())).thenThrow(new ProdutoNaoEncontradoException(99L));
        mvc.perform(get("/api/produtos/99")).andExpect(status().isNotFound())
           .andExpect(jsonPath("$.message").value("Produto não encontrado"));
        org.mockito.Mockito.doThrow(new IllegalStateException("SQL: senha do banco xyz")).when(service).buscarDisponivelPorId(5L);
        mvc.perform(get("/api/produtos/5")).andExpect(status().isInternalServerError())
           .andExpect(jsonPath("$.message").value("Erro interno"));
        mvc.perform(get("/api/produtos/abc")).andExpect(status().isBadRequest());
    }

    @Test void cabecalhosDeSeguranca() throws Exception {
        mvc.perform(get("/api/produtos"))
           .andExpect(header().string("X-Content-Type-Options", "nosniff"))
           .andExpect(header().string("X-Frame-Options", "DENY"))
           .andExpect(header().exists("Content-Security-Policy"));
    }

    @Test void corpoGrandeRecusado() throws Exception {
        String grande = "{\"nome\":\"" + "a".repeat(70_000) + "\"}";
        mvc.perform(post("/api/produtos").header("Authorization", token())
                .contentType(MediaType.APPLICATION_JSON).content(grande))
           .andExpect(status().isPayloadTooLarge());
    }

    // ── Upload de imagens ──────────────────────────────────────────

    static final String ROTA_UPLOAD = RequestSizeLimitFilter.ROTA_UPLOAD_IMAGEM;
    static final byte[] PNG_MINIMO = {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 13, 'I', 'H', 'D', 'R'};

    @Test void uploadExigeLogin() throws Exception {
        mvc.perform(post(ROTA_UPLOAD).contentType(MediaType.IMAGE_PNG).content(PNG_MINIMO))
           .andExpect(status().isUnauthorized());
    }

    @Test void uploadDeImagemValidaDevolveUrl() throws Exception {
        String url = "https://abc.supabase.co/storage/v1/object/public/produtos/2026/12/x.png";
        when(storage.enviar(any(), eq(TipoImagem.PNG))).thenReturn(url);
        mvc.perform(post(ROTA_UPLOAD).header("Authorization", token())
                .contentType(MediaType.IMAGE_PNG).content(PNG_MINIMO))
           .andExpect(status().isCreated())
           .andExpect(jsonPath("$.url").value(url));
    }

    @Test void uploadRecusaArquivoDisfarcado() throws Exception {
        // SVG com Content-Type de PNG: a assinatura do arquivo não bate e ele é recusado
        byte[] svg = "<svg xmlns='http://www.w3.org/2000/svg' onload='alert(1)'/>".getBytes();
        mvc.perform(post(ROTA_UPLOAD).header("Authorization", token())
                .contentType(MediaType.IMAGE_PNG).content(svg))
           .andExpect(status().isBadRequest());
        // Tipo fora da lista permitida
        mvc.perform(post(ROTA_UPLOAD).header("Authorization", token())
                .contentType("image/svg+xml").content(svg))
           .andExpect(status().isUnsupportedMediaType());
    }

    @Test void uploadAceitaAte5MbERecusaAcima() throws Exception {
        when(storage.enviar(any(), any())).thenReturn("https://abc.supabase.co/x.png");
        byte[] medio = new byte[200_000];   // acima do limite comum de 64 KB, abaixo de 5 MB
        System.arraycopy(PNG_MINIMO, 0, medio, 0, PNG_MINIMO.length);
        mvc.perform(post(ROTA_UPLOAD).header("Authorization", token())
                .contentType(MediaType.IMAGE_PNG).content(medio))
           .andExpect(status().isCreated());

        byte[] enorme = new byte[(int) RequestSizeLimitFilter.MAX_BYTES_IMAGEM + 1];
        System.arraycopy(PNG_MINIMO, 0, enorme, 0, PNG_MINIMO.length);
        mvc.perform(post(ROTA_UPLOAD).header("Authorization", token())
                .contentType(MediaType.IMAGE_PNG).content(enorme))
           .andExpect(status().isPayloadTooLarge());
    }

    @Test void limiteMaiorValeSoParaOUpload() throws Exception {
        // 200 KB em outra rota continua recusado
        String grande = "{\"nome\":\"" + "a".repeat(200_000) + "\"}";
        mvc.perform(put("/api/produtos/1").header("Authorization", token())
                .contentType(MediaType.APPLICATION_JSON).content(grande))
           .andExpect(status().isPayloadTooLarge());
    }

    @Test void uploadSemConfiguracaoAvisaSemQuebrar() throws Exception {
        when(storage.enviar(any(), any())).thenThrow(
            new ArmazenamentoException(true, "Upload de imagens não configurado no servidor"));
        mvc.perform(post(ROTA_UPLOAD).header("Authorization", token())
                .contentType(MediaType.IMAGE_PNG).content(PNG_MINIMO))
           .andExpect(status().isServiceUnavailable())
           .andExpect(jsonPath("$.message").value("Upload de imagens não configurado no servidor"));
    }
}
