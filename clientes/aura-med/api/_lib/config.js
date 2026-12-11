// Dados do evento usados no servidor (valor cobrado e e-mails).
// Os textos podem vir de variáveis de ambiente na Vercel; os padrões abaixo são marcadores.
const env = (k, d = "") => (process.env[k] ?? d).toString().trim();

export const EVENTO = {
  marca: "Aura Med",
  nome: "Plantão sem Medo",
  chamada: "Tudo que você precisa para o seu primeiro plantão médico.",
  data: env("EVENTO_DATA", "[DATA DO EVENTO]"),
  formato: env("EVENTO_FORMATO", "[ONLINE OU PRESENCIAL]"),
  local: env("EVENTO_LOCAL", "[LOCAL / CIDADE]"),
  valor: Number(env("INSCRICAO_VALOR", "160")),      // valor COBRADO (o front só exibe)
  linkAcesso: env("EVENTO_LINK_ACESSO"),             // link do grupo/sala, vai no e-mail se existir
  instrucoes: env("EVENTO_INSTRUCOES"),              // texto livre no e-mail (ex.: "Chegue 30 min antes com documento")
  whatsapp: env("CONTATO_WHATSAPP"),                 // só números, ex.: 5562999999999
  instagram: env("CONTATO_INSTAGRAM", "[@instagram]"),
  prefixo: "PSM"                                     // prefixo das inscrições (external_reference)
};

export const CFG = {
  mpToken: env("MP_ACCESS_TOKEN"),
  mpWebhookSecret: env("MP_WEBHOOK_SECRET"),
  resendKey: env("RESEND_API_KEY"),
  emailFrom: env("EMAIL_FROM", "Aura Med <inscricoes@SEU-DOMINIO.com.br>"),
  emailReplyTo: env("EMAIL_REPLY_TO"),
  emailOrganizador: env("EMAIL_ORGANIZADOR"),        // recebe cópia de cada inscrição paga (vírgula para vários)
  siteUrl: env("SITE_URL").replace(/\/$/, ""),       // ex.: https://plantaosemmedo.com.br
  expiraMin: Number(env("PIX_EXPIRA_MIN", "30"))
};
