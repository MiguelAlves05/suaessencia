package com.suaessencia.backend.controller;

import com.suaessencia.backend.config.AdminUserStore;
import com.suaessencia.backend.dto.AuthDTO;
import com.suaessencia.backend.security.JwtUtil;
import com.suaessencia.backend.security.LoginAttemptService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@Slf4j
@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AdminUserStore adminUserStore;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;
    private final LoginAttemptService loginAttempts;

    /**
     * POST /api/auth/login
     * Body: { "username": "...", "password": "..." }
     * Retorna: { "token": "...", "username": "...", "expiresIn": 86400000 }
     */
    @PostMapping("/login")
    public ResponseEntity<?> login(@Valid @RequestBody AuthDTO.LoginRequest req, HttpServletRequest http) {
        String ip = loginAttempts.ipDoCliente(http);

        if (loginAttempts.bloqueado(ip, req.getUsername())) {
            log.warn("Login bloqueado por excesso de tentativas — ip={}", ip);
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .header(HttpHeaders.RETRY_AFTER, String.valueOf(loginAttempts.segundosParaLiberar(ip, req.getUsername())))
                    .body(Map.of("message", "Muitas tentativas. Tente novamente mais tarde."));
        }

        // Sempre executa o BCrypt, mesmo se o usuário não existir, para que o tempo
        // de resposta não revele quais usuários são válidos (timing attack).
        String hash = adminUserStore.getEncodedPassword(req.getUsername())
                .orElse(adminUserStore.getDummyHash());
        boolean senhaOk = passwordEncoder.matches(req.getPassword(), hash);
        boolean usuarioExiste = adminUserStore.exists(req.getUsername());

        if (!usuarioExiste || !senhaOk) {
            loginAttempts.registrarFalha(ip, req.getUsername());
            log.warn("Falha de login — ip={}", ip);
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Credenciais inválidas"));
        }

        loginAttempts.registrarSucesso(ip, req.getUsername());
        log.info("Login bem-sucedido — ip={}", ip);

        String token = jwtUtil.gerarToken(req.getUsername());
        return ResponseEntity.ok()
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(new AuthDTO.LoginResponse(token, req.getUsername(), jwtUtil.getExpirationMs()));
    }
}
