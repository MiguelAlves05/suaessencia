package com.suaessencia.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.*;

public class AuthDTO {

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor
    public static class LoginRequest {
        @NotBlank(message = "Username é obrigatório")
        @Size(max = 64, message = "Username muito longo")
        private String username;

        // BCrypt ignora tudo após 72 bytes; limitar também evita abuso de CPU
        @NotBlank(message = "Senha é obrigatória")
        @Size(max = 72, message = "Senha muito longa")
        private String password;
    }

    @Getter @AllArgsConstructor
    public static class LoginResponse {
        private String token;
        private String username;
        private long expiresIn;
    }
}
