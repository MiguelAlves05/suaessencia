package com.suaessencia.backend.security;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Proteção contra força bruta no login.
 *
 * - Por IP: após {@link #MAX_FALHAS_POR_IP} falhas na janela, o IP fica bloqueado.
 * - Por usuário: após {@link #MAX_FALHAS_POR_USUARIO} falhas (somando todos os IPs),
 *   o usuário fica bloqueado — barra ataques distribuídos entre muitos IPs.
 *
 * Armazenado em memória: suficiente para uma única instância do backend.
 */
@Service
public class LoginAttemptService {

    static final int MAX_FALHAS_POR_IP = 5;
    static final int MAX_FALHAS_POR_USUARIO = 20;
    static final Duration JANELA = Duration.ofMinutes(15);
    private static final int MAX_ENTRADAS = 10_000;

    private record Registro(int falhas, Instant inicio) {
        boolean expirado(Instant agora) { return agora.isAfter(inicio.plus(JANELA)); }
    }

    private final Map<String, Registro> porIp = new ConcurrentHashMap<>();
    private final Map<String, Registro> porUsuario = new ConcurrentHashMap<>();

    public boolean bloqueado(String ip, String username) {
        Instant agora = Instant.now();
        return excedeu(porIp.get(ip), MAX_FALHAS_POR_IP, agora)
            || excedeu(porUsuario.get(normalizar(username)), MAX_FALHAS_POR_USUARIO, agora);
    }

    public void registrarFalha(String ip, String username) {
        incrementar(porIp, ip);
        incrementar(porUsuario, normalizar(username));
    }

    public void registrarSucesso(String ip, String username) {
        porIp.remove(ip);
        porUsuario.remove(normalizar(username));
    }

    /** Segundos restantes de bloqueio para o IP (usado no header Retry-After). */
    public long segundosParaLiberar(String ip, String username) {
        Instant agora = Instant.now();
        long max = 0;
        for (Registro r : new Registro[]{ porIp.get(ip), porUsuario.get(normalizar(username)) }) {
            if (r != null && !r.expirado(agora)) {
                max = Math.max(max, Duration.between(agora, r.inicio().plus(JANELA)).toSeconds());
            }
        }
        return Math.max(max, 1);
    }

    /**
     * Só confie no X-Forwarded-For quando houver um proxy na frente (Render: TRUST_PROXY=true).
     * Sem proxy, o cliente escreveria esse cabeçalho como quisesse e trocaria de "IP"
     * a cada tentativa, burlando o limite.
     */
    @Value("${app.proxy-confiavel:${TRUST_PROXY:false}}")
    private boolean proxyConfiavel;

    /**
     * IP real do cliente. Atrás do proxy do Render, o IP do cliente é o ÚLTIMO
     * valor do X-Forwarded-For (o que o proxy adicionou). Valores anteriores
     * podem ser forjados pelo cliente, por isso são ignorados.
     */
    public String ipDoCliente(HttpServletRequest req) {
        String xff = proxyConfiavel ? req.getHeader("X-Forwarded-For") : null;
        if (xff != null && !xff.isBlank()) {
            String[] partes = xff.split(",");
            String ultimo = partes[partes.length - 1].trim();
            if (!ultimo.isEmpty()) return ultimo;
        }
        return req.getRemoteAddr();
    }

    @Scheduled(fixedRate = 5 * 60 * 1000)
    public void limparExpirados() {
        Instant agora = Instant.now();
        porIp.values().removeIf(r -> r.expirado(agora));
        porUsuario.values().removeIf(r -> r.expirado(agora));
    }

    /** Usado pelos testes para começar sem bloqueios. */
    void limparTudo() {
        porIp.clear();
        porUsuario.clear();
    }

    // ── internos ──────────────────────────────────────────────────

    private static boolean excedeu(Registro r, int limite, Instant agora) {
        return r != null && !r.expirado(agora) && r.falhas() >= limite;
    }

    private static void incrementar(Map<String, Registro> mapa, String chave) {
        if (mapa.size() >= MAX_ENTRADAS && !mapa.containsKey(chave)) {
            Instant agora = Instant.now();
            mapa.values().removeIf(r -> r.expirado(agora));
            if (mapa.size() >= MAX_ENTRADAS) return; // evita estouro de memória
        }
        Instant agora = Instant.now();
        mapa.merge(chave, new Registro(1, agora), (antigo, novo) ->
            antigo.expirado(agora) ? novo : new Registro(antigo.falhas() + 1, antigo.inicio()));
    }

    private static String normalizar(String username) {
        return username == null ? "" : username.trim().toLowerCase(Locale.ROOT);
    }
}
