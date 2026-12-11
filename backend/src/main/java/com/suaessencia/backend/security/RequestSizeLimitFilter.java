package com.suaessencia.backend.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/**
 * Rejeita corpos de requisição grandes demais (proteção contra DoS por payload).
 * Um produto completo ocupa poucos KB; 64 KB é folga mais que suficiente.
 * A única exceção é o upload de imagens, que aceita até 5 MB
 * (o admin já reduz a foto no navegador antes de enviar).
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class RequestSizeLimitFilter extends OncePerRequestFilter {

    private static final long MAX_BYTES = 64 * 1024;
    public static final long MAX_BYTES_IMAGEM = 5L * 1024 * 1024;
    public static final String ROTA_UPLOAD_IMAGEM = "/api/produtos/admin/imagens";

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        long len = request.getContentLengthLong();
        boolean temCorpo = len > 0 || request.getHeader("Transfer-Encoding") != null;
        boolean upload = "POST".equals(request.getMethod())
                && ROTA_UPLOAD_IMAGEM.equals(request.getRequestURI());
        long limite = upload ? MAX_BYTES_IMAGEM : MAX_BYTES;

        if (len > limite || (temCorpo && len < 0)) {
            // len < 0 com corpo = envio "chunked" sem tamanho declarado → recusamos
            response.setStatus(413);
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            response.setCharacterEncoding("UTF-8");
            response.getWriter().write("{\"status\":413,\"message\":\"Requisição grande demais\"}");
            return;
        }
        chain.doFilter(request, response);
    }
}
