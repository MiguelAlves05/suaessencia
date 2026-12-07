package com.suaessencia.backend.config;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.Set;
import java.util.UUID;

/**
 * Executa na inicialização para registrar o usuário admin (em memória).
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class DataInitializer implements CommandLineRunner {

    private static final int SENHA_MIN = 12;
    private static final Set<String> SENHAS_FRACAS = Set.of(
            "admin", "admin123", "123456", "12345678", "password", "senha", "senha123", "suaessencia");

    private final AdminUserStore adminUserStore;
    private final PasswordEncoder passwordEncoder;

    @Value("${admin.username}")
    private String adminUsername;

    @Value("${admin.password}")
    private String adminPassword;

    @Override
    public void run(String... args) {
        if (adminUsername == null || adminUsername.isBlank()) {
            throw new IllegalStateException("ADMIN_USERNAME não configurado");
        }
        if (adminPassword == null || adminPassword.isBlank()) {
            throw new IllegalStateException("ADMIN_PASSWORD não configurado");
        }
        if (adminPassword.length() < SENHA_MIN || SENHAS_FRACAS.contains(adminPassword.toLowerCase())) {
            log.warn("⚠️  ADMIN_PASSWORD é fraca! Use pelo menos {} caracteres misturando letras, números e símbolos.",
                    SENHA_MIN);
        }

        adminUserStore.register(adminUsername, passwordEncoder.encode(adminPassword));
        adminUserStore.setDummyHash(passwordEncoder.encode(UUID.randomUUID().toString()));
        log.info("✅ Admin registrado");
    }
}
