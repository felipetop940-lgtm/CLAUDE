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
  telefone: "(64) 99289-9555",

  // Foto do fundo do topo (celular: tronco em cima e título embaixo; computador: ela à direita).
  // Hoje: foto de blazer tratada. Quando chegar a de jaleco: tratar com ferramentas/tratar_foto.py,
  // salvar em assets/img/ e trocar o caminho abaixo.
  fotoTopo: "assets/img/debora-topo.webp",
  // Ajuste fino do enquadramento (horizontal vertical). Ex.: "60% 15%".
  fotoTopoPosicao: "",

  endereco: {
    local: "Consultório em Firminópolis",
    rua: "Av. Rui Barbosa", // [NÚMERO / SALA — o Google não mostra]
    cidade: "Firminópolis · GO",
    cep: "76105-000",
    mapa: "https://www.google.com/maps/search/?api=1&query=Dra+D%C3%A9bora+Ribeiro+Ginecologista+Av.+Rui+Barbosa+Firmin%C3%B3polis+GO"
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
