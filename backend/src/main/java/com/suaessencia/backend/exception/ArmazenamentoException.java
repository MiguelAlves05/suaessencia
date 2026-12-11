package com.suaessencia.backend.exception;

/** Erro ao enviar arquivo para o armazenamento externo (Supabase Storage). */
public class ArmazenamentoException extends RuntimeException {

    /** true quando o upload nem está configurado no servidor (faltam variáveis de ambiente). */
    private final boolean naoConfigurado;

    public ArmazenamentoException(boolean naoConfigurado, String mensagem) {
        super(mensagem);
        this.naoConfigurado = naoConfigurado;
    }

    public boolean isNaoConfigurado() {
        return naoConfigurado;
    }
}
