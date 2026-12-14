/* =========================================================
   Dados editáveis do site da Dra. Débora Ribeiro.
   Troque aqui e o site inteiro atualiza. Campos vazios ("") ficam ocultos.
   ========================================================= */
window.SITE = {
  nome: "Dra. Débora Ribeiro",

  // WhatsApp com DDI + DDD, só números. Ex.: "5562999999999"
  whatsapp: "5564992899555", // link de agendamentos da bio do Instagram
  // Ou cole aqui o link pronto (wa.me, link de agenda…). Se preenchido, tem prioridade.
  whatsappLink: "",

  instagram: "dra.debora_ribeiro", // sem @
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
  registros: "CRM-GO 34718", // se tiver RQE, acrescentar: "CRM-GO 34718 · RQE 0000"

  // Formação (aparece na seção Sobre). Vazio = bloco oculto.
  // Ex.: { ano: "2015", titulo: "Medicina", local: "Universidade X" }
  formacao: [],

  // Mensagens automáticas do WhatsApp
  mensagens: {
    padrao: "Olá, Dra. Débora! Vim pelo site e gostaria de agendar uma consulta.",
    implanon: "Olá, Dra. Débora! Vim pelo site e gostaria de agendar uma avaliação para o Implanon.",
    diu: "Olá, Dra. Débora! Vim pelo site e gostaria de agendar uma avaliação para colocar DIU.",
    reposicao: "Olá, Dra. Débora! Vim pelo site e gostaria de agendar uma avaliação para reposição hormonal.",
    rotina: "Olá, Dra. Débora! Vim pelo site e gostaria de agendar uma consulta ginecológica de rotina.",
    preventivo: "Olá, Dra. Débora! Vim pelo site e gostaria de agendar meu exame preventivo.",
    convenio: "Olá, Dra. Débora! Vim pelo site e gostaria de saber sobre valores e convênios."
  },


  // Depoimentos reais de pacientes (com autorização). Vazio = seção oculta.
  // Ex.: { texto: "…", nome: "Maria S." }
  depoimentos: []
};
