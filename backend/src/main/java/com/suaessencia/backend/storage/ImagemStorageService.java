package com.suaessencia.backend.storage;

import com.suaessencia.backend.exception.ArmazenamentoException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.YearMonth;
import java.util.UUID;

/**
 * Envia imagens de produtos para o Supabase Storage e devolve o link público.
 *
 * Configuração (variáveis de ambiente no Render):
 *   SUPABASE_URL          https://<projeto>.supabase.co
 *   SUPABASE_SERVICE_KEY  chave secreta (secret / service_role), nunca vai para o navegador
 *   SUPABASE_BUCKET       nome do bucket público (padrão: produtos)
 *
 * Sem SUPABASE_URL/SUPABASE_SERVICE_KEY o app sobe normalmente e só o upload fica indisponível.
 */
@Slf4j
@Service
public class ImagemStorageService {

    private final String baseUrl;
    private final String chave;
    private final String bucket;
    private final HttpClient http = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .followRedirects(HttpClient.Redirect.NEVER)
            .build();

    public ImagemStorageService(@Value("${supabase.url:}") String url,
                                @Value("${supabase.service-key:}") String chave,
                                @Value("${supabase.bucket:produtos}") String bucket) {
        this.baseUrl = url == null ? "" : url.trim().replaceAll("/+$", "");
        this.chave = chave == null ? "" : chave.trim();
        this.bucket = bucket == null || bucket.isBlank() ? "produtos" : bucket.trim();

        if (!this.baseUrl.isEmpty() && !this.baseUrl.startsWith("https://")) {
            throw new IllegalStateException("SUPABASE_URL precisa começar com https://");
        }
        if (!this.bucket.matches("[a-z0-9][a-z0-9_-]{0,62}")) {
            throw new IllegalStateException("SUPABASE_BUCKET inválido");
        }
        if (!configurado()) {
            log.warn("Upload de imagens desativado: defina SUPABASE_URL e SUPABASE_SERVICE_KEY");
        }
    }

    public boolean configurado() {
        return !baseUrl.isEmpty() && !chave.isEmpty();
    }

    /** Envia a imagem e devolve a URL pública dela. */
    public String enviar(byte[] dados, TipoImagem tipo) {
        if (!configurado()) {
            throw new ArmazenamentoException(true, "Upload de imagens não configurado no servidor");
        }

        // Nome aleatório: não dá para adivinhar nem sobrescrever arquivos existentes
        YearMonth mes = YearMonth.now();
        String caminho = String.format("%d/%02d/%s.%s",
                mes.getYear(), mes.getMonthValue(), UUID.randomUUID(), tipo.extensao());

        HttpRequest.Builder req = HttpRequest.newBuilder()
                .uri(URI.create(baseUrl + "/storage/v1/object/" + bucket + "/" + caminho))
                .timeout(Duration.ofSeconds(30))
                .header("apikey", chave)
                .header("Content-Type", tipo.mimeType())
                // O nome nunca se repete, então o navegador pode guardar a imagem por 1 ano
                .header("Cache-Control", "max-age=31536000")
                .header("x-upsert", "false")
                .POST(HttpRequest.BodyPublishers.ofByteArray(dados));

        // Chaves antigas (service_role) são JWT e vão também no Authorization.
        // As novas (sb_secret_...) vão só no header apikey.
        if (chave.startsWith("eyJ")) {
            req.header("Authorization", "Bearer " + chave);
        }

        HttpResponse<String> res;
        try {
            res = http.send(req.build(), HttpResponse.BodyHandlers.ofString());
        } catch (IOException e) {
            log.error("Falha de rede ao enviar imagem ao Supabase", e);
            throw new ArmazenamentoException(false, "Não foi possível enviar a imagem");
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new ArmazenamentoException(false, "Não foi possível enviar a imagem");
        }

        if (res.statusCode() / 100 != 2) {
            String corpo = res.body() == null ? "" : res.body();
            log.error("Supabase Storage recusou o upload: HTTP {} {}",
                    res.statusCode(), corpo.length() > 300 ? corpo.substring(0, 300) : corpo);
            throw new ArmazenamentoException(false, "Não foi possível enviar a imagem");
        }

        return baseUrl + "/storage/v1/object/public/" + bucket + "/" + caminho;
    }
}
