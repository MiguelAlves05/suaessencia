/* =============================================
   CONTATO.JS — Formulário → WhatsApp
   ============================================= */
document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('contatoForm');
  if (!form) return;
  const erro = document.getElementById('cErro');
  form.addEventListener('submit', e => {
    e.preventDefault();
    const nome = document.getElementById('cNome').value.trim().slice(0, 100);
    const assunto = document.getElementById('cAssunto').value.slice(0, 100);
    const msg = document.getElementById('cMsg').value.trim().slice(0, 1000);
    erro.classList.remove('erro');
    if (!nome) { erro.textContent = 'Digite seu nome.'; erro.classList.add('erro'); document.getElementById('cNome').focus(); return; }
    if (!msg)  { erro.textContent = 'Escreva sua mensagem.'; erro.classList.add('erro'); document.getElementById('cMsg').focus(); return; }
    erro.textContent = 'Abrindo o WhatsApp com a sua mensagem.';
    const texto = `Olá! Meu nome é *${nome}*.\n*Assunto:* ${assunto || 'Contato geral'}\n\n${msg}`;
    window.open(linkWhats(texto), '_blank', 'noopener,noreferrer');
  });
});
