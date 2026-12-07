package com.suaessencia.backend.security;

import io.jsonwebtoken.*;
import io.jsonwebtoken.security.Keys;
import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.UUID;

@Component
public class JwtUtil {

    private static final String ISSUER = "suaessencia-api";
    private static final String AUDIENCE = "suaessencia-admin";
    private static final int SECRET_MIN_BYTES = 32; // 256 bits (HS256)

    @Value("${jwt.secret}")
    private String secret;

    @Value("${jwt.expiration.ms}")
    private long expirationMs;

    private SecretKey key;
    private JwtParser parser;

    @PostConstruct
    void init() {
        if (secret == null || secret.getBytes(StandardCharsets.UTF_8).length < SECRET_MIN_BYTES) {
            throw new IllegalStateException(
                "JWT_SECRET precisa ter pelo menos " + SECRET_MIN_BYTES + " bytes. Gere um com: openssl rand -base64 48");
        }
        if (expirationMs <= 0 || expirationMs > 7L * 24 * 60 * 60 * 1000) {
            throw new IllegalStateException("JWT_EXPIRATION_MS deve estar entre 1 ms e 7 dias");
        }
        key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        parser = Jwts.parser()
                .verifyWith(key)            // só aceita tokens assinados com HMAC + nossa chave (bloqueia "alg: none")
                .requireIssuer(ISSUER)
                .requireAudience(AUDIENCE)
                .clockSkewSeconds(30)
                .build();
    }

    public String gerarToken(String username) {
        Date agora = new Date();
        return Jwts.builder()
                .id(UUID.randomUUID().toString())
                .issuer(ISSUER)
                .audience().add(AUDIENCE).and()
                .subject(username)
                .issuedAt(agora)
                .expiration(new Date(agora.getTime() + expirationMs))
                .signWith(key, Jwts.SIG.HS256)
                .compact();
    }

    /** Valida o token e devolve o username, ou null se inválido/expirado. */
    public String validarEExtrairUsername(String token) {
        try {
            String sub = parser.parseSignedClaims(token).getPayload().getSubject();
            return (sub == null || sub.isBlank()) ? null : sub;
        } catch (JwtException | IllegalArgumentException e) {
            return null;
        }
    }

    public long getExpirationMs() {
        return expirationMs;
    }
}
