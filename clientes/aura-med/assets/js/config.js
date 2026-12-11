/* =========================================================
   Aura Med · Plantão sem Medo — dados do site
   Tudo que está entre [colchetes] é MARCADOR: trocar pelo dado real.
   O valor cobrado de verdade é definido no servidor (api/_lib/config.js);
   o daqui é só o que aparece na tela. Mantenha os dois iguais.
   ========================================================= */
window.AURA = {
  marca: "Aura Med",
  evento: "Plantão sem Medo",
  chamada: "Tudo que você precisa para o seu primeiro plantão médico.",

  data: "[DATA DO EVENTO]",          // ex.: "14 de março de 2027 · 8h às 18h"
  formato: "[ONLINE OU PRESENCIAL]", // ex.: "Presencial"
  local: "[LOCAL / CIDADE]",          // ex.: "Goiânia-GO" ou "Ao vivo pelo Zoom"

  valor: 160,                         // R$ por inscrição (só exibição)

  instagram: "[@instagram]",          // ex.: "@auramed"
  instagramUrl: "#",                  // ex.: "https://instagram.com/auramed"
  whatsapp: "",                       // só números com DDI+DDD, ex.: "5562999999999"
  emailContato: "[email@auramed.com.br]",

  /* Pagamento
     "mercadopago" → Pix gerado na hora + confirmação automática + e-mail automático
                     (precisa do backend publicado na Vercel; ver README.md)
     "pix_manual"  → QR Code da chave Pix do organizador; a pessoa paga e manda o
                     comprovante no WhatsApp; confirmação e e-mail feitos à mão.  */
  pagamento: "mercadopago",
  pixManual: {
    chave: "",                        // chave Pix (CPF, CNPJ, e-mail, telefone +55..., ou aleatória)
    nome: "AURA MED",                 // nome do recebedor (até 25 letras, sem acento)
    cidade: "GOIANIA"                 // cidade do recebedor (até 15 letras, sem acento)
  },
  api: "/api"                         // onde estão as funções do backend
};
