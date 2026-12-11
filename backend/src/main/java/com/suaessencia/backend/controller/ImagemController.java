package com.suaessencia.backend.controller;

import com.suaessencia.backend.storage.ImagemStorageService;
import com.suaessencia.backend.storage.TipoImagem;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * Upload de imagens de produto (somente admin: a rota fica sob /api/produtos/admin/**).
 *
 * O corpo da requisição é o próprio arquivo, com Content-Type image/jpeg, image/png ou image/webp.
 * O limite de tamanho é aplicado antes, no RequestSizeLimitFilter.
 */
@RestController
@RequestMapping("/api/produtos/admin/imagens")
@RequiredArgsConstructor
public class ImagemController {

    private final ImagemStorageService storage;

    @PostMapping(consumes = {"image/jpeg", "image/png", "image/webp"})
    public ResponseEntity<Map<String, String>> enviar(@RequestBody byte[] dados) {
        TipoImagem tipo = TipoImagem.detectar(dados).orElse(null);
        if (tipo == null) {
            return ResponseEntity.badRequest().body(Map.of(
                    "message", "Arquivo inválido. Envie uma imagem JPG, PNG ou WebP."));
        }
        String url = storage.enviar(dados, tipo);
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("url", url));
    }
}
