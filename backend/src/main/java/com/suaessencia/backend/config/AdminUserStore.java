package com.suaessencia.backend.config;

import org.springframework.stereotype.Component;

import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Armazena credenciais de admin em memória (thread-safe).
 * Para um sistema com múltiplos usuários, substitua por uma entidade JPA + tabela "usuarios".
 */
@Component
public class AdminUserStore {

    // username → senha criptografada com BCrypt
    private final Map<String, String> users = new ConcurrentHashMap<>();

    // Hash usado quando o usuário não existe, para igualar o tempo de resposta
    private volatile String dummyHash;

    public void register(String username, String encodedPassword) {
        users.put(username, encodedPassword);
    }

    public void setDummyHash(String dummyHash) {
        this.dummyHash = dummyHash;
    }

    public String getDummyHash() {
        return dummyHash;
    }

    public Optional<String> getEncodedPassword(String username) {
        if (username == null) return Optional.empty();
        return Optional.ofNullable(users.get(username));
    }

    public boolean exists(String username) {
        return username != null && users.containsKey(username);
    }
}
