package com.suaessencia.backend;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

import java.util.Map;

import static java.util.Map.entry;

@SpringBootApplication
@EnableScheduling
public class BackendApplication {
    public static void main(String[] args) {
        SpringApplication app = new SpringApplication(BackendApplication.class);
        // Padrões seguros (prioridade mínima: variáveis de ambiente e .properties sobrescrevem)
        app.setDefaultProperties(Map.ofEntries(
                // Render (e outros hosts) informam a porta na variável PORT
                entry("server.port", "${PORT:8080}"),
                entry("server.error.include-stacktrace", "never"),
                entry("server.error.include-message", "never"),
                entry("server.error.include-binding-errors", "never"),
                entry("server.error.include-exception", "false"),
                entry("server.error.whitelabel.enabled", "false"),
                entry("server.max-http-request-header-size", "16KB"),
                entry("server.tomcat.max-http-form-post-size", "1MB"),
                entry("server.tomcat.max-swallow-size", "1MB"),
                entry("spring.jpa.open-in-view", "false"),
                entry("spring.mvc.problemdetails.enabled", "false")
        ));
        app.run(args);
    }
}
