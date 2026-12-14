/* =========================================================
   Dados editáveis do site da Dra. Débora Ribeiro.
   Troque aqui e o site inteiro atualiza. Campos vazios ("") ficam ocultos.
   ========================================================= */
window.SITE = {
  nome: "Dra. Débora Ribeiro",

  // WhatsApp com DDI + DDD, só números. Ex.: "5562999999999"
  whatsapp: "", // [WHATSAPP DE AGENDAMENTO]
  // Ou cole aqui o link pronto (wa.me, link de agenda…). Se preenchido, tem prioridade.
  whatsappLink: "",

  instagram: "", // sem @  [INSTAGRAM — confirmar o arroba]
  email: "",     // [E-MAIL]
  telefone: "",  // Ex.: "(62) 3000-0000"  [TELEFONE FIXO DO CONSULTÓRIO, se houver]

  // Foto de jaleco do topo. Enquanto vazio, aparece o monograma DR no lugar.
  // Quando chegar: salvar em assets/img/debora-jaleco.webp e preencher abaixo.
  fotoJaleco: "", // Ex.: "assets/img/debora-jaleco.webp"

  endereco: {
    local: "",  // [NOME DA CLÍNICA / CONSULTÓRIO]
    rua: "",    // [RUA, NÚMERO, SALA]
    cidade: "", // [CIDADE · UF]
    mapa: ""    // [LINK DO GOOGLE MAPS]
  },

  horario: "",  // Ex.: "Segunda a sexta, 8h às 18h"  [HORÁRIO]
  convenios: "", // Ex.: "Particular e Unimed"  [CONVÊNIOS ATENDIDOS]

  // Registros profissionais (obrigatórios na publicidade médica — CFM)
  registros: "", // Ex.: "CRM-GO 00000 · RQE 0000"  [CRM E RQE]

  // Formação (aparece na seção Sobre). Vazio = bloco oculto.
  // Ex.: { ano: "2015", titulo: "Medicina", local: "Universidade X" }
  formacao: [],

  // Mensagens automáticas do WhatsApp
  mensagens: {
    padrao: "Olá, Dra. Débora! Vim pelo site e gostaria de agendar uma consulta.",
    rotina: "Olá, Dra. Débora! Vim pelo site e gostaria de agendar uma consulta ginecológica de rotina.",
    preventivo: "Olá, Dra. Débora! Vim pelo site e gostaria de agendar meu exame preventivo.",
    contracepcao: "Olá, Dra. Débora! Vim pelo site e gostaria de conversar sobre métodos contraceptivos.",
    hormonal: "Olá, Dra. Débora! Vim pelo site e gostaria de uma consulta sobre ciclo menstrual e saúde hormonal.",
    menopausa: "Olá, Dra. Débora! Vim pelo site e gostaria de uma consulta sobre climatério e menopausa.",
    convenio: "Olá, Dra. Débora! Vim pelo site e gostaria de saber sobre valores e convênios."
  },

  // Depoimentos reais de pacientes (com autorização). Vazio = seção oculta.
  // Ex.: { texto: "…", nome: "Maria S." }
  depoimentos: []
};
