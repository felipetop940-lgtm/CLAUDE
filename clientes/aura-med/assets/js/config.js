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

  data: "Sábado, 30 de janeiro de 2027",
  formato: "Imersão presencial · 1 dia",
  local: "Goiânia-GO",
  endereco: "[Auditório e endereço]", // aparece no FAQ e no e-mail quando fechar o local

  valor: 459,                         // R$ do lote atual (só exibição: o cobrado está no servidor)
  lote: "1º lote",                    // nome do lote atual
  proximoLote: 599,                   // valor do próximo lote (0 = não mostrar)
  inscricoesAbertas: true,            // false = botões viram "Inscrições encerradas"

  /* Cupons de desconto (% sobre o valor). Só valem aqui nos modos "pix_manual" e "demo".
     No modo "mercadopago" quem decide é o servidor (variável CUPONS na Vercel).
     Dica: um cupom por embaixador (ex.: "PUC-MARIA") mostra quem vendeu cada inscrição. */
  cupons: {},                         // ex.: { "PUC10": 10, "UFG10": 10 }

  metaPixel: "",                      // ID do pixel da Meta (só números). Vazio = sem pixel

  instagram: "@auramed.br",
  instagramUrl: "https://www.instagram.com/auramed.br/",
  whatsapp: "",                       // só números com DDI+DDD, ex.: "5562999999999"
  emailContato: "auramed.educacional@gmail.com",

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
