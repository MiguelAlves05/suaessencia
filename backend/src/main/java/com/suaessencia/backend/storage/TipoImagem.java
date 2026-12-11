package com.suaessencia.backend.storage;

import java.util.Optional;

/**
 * Formatos de imagem aceitos no upload.
 * O tipo é descoberto pelos primeiros bytes do arquivo ("assinatura"), e não pelo
 * Content-Type que o navegador declara: assim um arquivo disfarçado (SVG, HTML,
 * executável) não passa como imagem.
 */
public enum TipoImagem {

    JPEG("image/jpeg", "jpg"),
    PNG("image/png", "png"),
    WEBP("image/webp", "webp");

    private final String mimeType;
    private final String extensao;

    TipoImagem(String mimeType, String extensao) {
        this.mimeType = mimeType;
        this.extensao = extensao;
    }

    public String mimeType() { return mimeType; }
    public String extensao() { return extensao; }

    public static Optional<TipoImagem> detectar(byte[] b) {
        if (b == null || b.length < 12) return Optional.empty();

        // JPEG: FF D8 FF
        if ((b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8 && (b[2] & 0xFF) == 0xFF) {
            return Optional.of(JPEG);
        }
        // PNG: 89 50 4E 47 0D 0A 1A 0A
        if ((b[0] & 0xFF) == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G'
                && b[4] == 0x0D && b[5] == 0x0A && b[6] == 0x1A && b[7] == 0x0A) {
            return Optional.of(PNG);
        }
        // WebP: "RIFF" + 4 bytes de tamanho + "WEBP"
        if (b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F'
                && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P') {
            return Optional.of(WEBP);
        }
        return Optional.empty();
    }
}
