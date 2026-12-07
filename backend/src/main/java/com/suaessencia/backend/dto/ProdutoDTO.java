package com.suaessencia.backend.dto;

import jakarta.validation.constraints.*;
import lombok.*;

import java.math.BigDecimal;

/**
 * DTO usado tanto para criação quanto para edição de produto.
 * Separa a camada de transporte da entidade JPA e valida toda a entrada.
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ProdutoDTO {

    /** Só aceita URLs https, sem espaços, aspas ou sinais de tag (evita XSS e "javascript:"). */
    private static final String URL_SEGURA = "^$|^https://[^\\s\"'<>`\\\\]+$";

    @NotBlank(message = "Nome é obrigatório")
    @Size(max = 150, message = "Nome deve ter no máximo 150 caracteres")
    private String nome;

    @NotBlank(message = "Categoria é obrigatória")
    @Pattern(regexp = "^(Árabe|Importados|Body Splash|Maquiagem|Miniaturas)$", message = "Categoria inválida")
    private String categoria;

    @Pattern(regexp = "^$|^(Feminino|Masculino|Unissex)$", message = "Gênero inválido")
    private String genero;

    @NotNull(message = "Preço é obrigatório")
    @DecimalMin(value = "0.01", message = "Preço deve ser maior que zero")
    @DecimalMax(value = "99999999.99", message = "Preço muito alto")
    @Digits(integer = 8, fraction = 2, message = "Preço inválido")
    private BigDecimal preco;

    @DecimalMin(value = "0.00", message = "Preço antigo não pode ser negativo")
    @DecimalMax(value = "99999999.99", message = "Preço antigo muito alto")
    @Digits(integer = 8, fraction = 2, message = "Preço antigo inválido")
    private BigDecimal precoAnt;

    @Size(max = 1000, message = "Descrição deve ter no máximo 1000 caracteres")
    private String descricao;

    @Size(max = 500, message = "URL muito longa")
    @Pattern(regexp = URL_SEGURA, message = "A imagem deve ser uma URL https válida")
    private String imagemUrl;

    @Size(max = 500, message = "URL muito longa")
    @Pattern(regexp = URL_SEGURA, message = "A imagem 2 deve ser uma URL https válida")
    private String imagemUrl2;

    @Size(max = 500, message = "URL muito longa")
    @Pattern(regexp = URL_SEGURA, message = "A imagem 3 deve ser uma URL https válida")
    private String imagemUrl3;

    @Builder.Default
    private Boolean destaque = false;

    @Builder.Default
    private Boolean promocao = false;

    @Builder.Default
    private Boolean disponivel = true;
}
