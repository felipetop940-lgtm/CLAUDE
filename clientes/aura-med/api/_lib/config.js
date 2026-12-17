// Dados do evento usados no servidor (valor cobrado e e-mails).
// Os textos podem vir de variáveis de ambiente na Vercel; os padrões abaixo são marcadores.
const env = (k, d = "") => (process.env[k] ?? d).toString().trim();

export const normCupom = (c) => String(c ?? "").toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 24);
function lerCupons(txt) {
  const out = {};
  txt.split(/[,;\n]/).forEach((par) => {
    const [cod, pct] = par.split(/[=:]/).map((x) => (x || "").trim());
    const c = normCupom(cod), n = Number(pct);
    if (c && n > 0 && n < 100) out[c] = n;
  });
  return out;
}

// Aplica um cupom ao valor do lote. Devolve null se o cupom não existe.
export function precoCom(cupom) {
  const c = normCupom(cupom);
  if (!c) return { cupom: "", pct: 0, valor: EVENTO.valor };
  const pct = EVENTO.cupons[c];
  if (!pct) return null;
  return { cupom: c, pct, valor: Math.round(EVENTO.valor * (100 - pct)) / 100 };
}

export const EVENTO = {
  marca: "Aura Med",
  nome: "Plantão sem Medo",
  chamada: "Tudo que você precisa para o seu primeiro plantão médico.",
  data: env("EVENTO_DATA", "Sábado, 30 de janeiro de 2027"),
  formato: env("EVENTO_FORMATO", "Imersão presencial · 1 dia"),
  local: env("EVENTO_LOCAL", "Goiânia-GO"),          // quando fechar o auditório: "Auditório X · Rua Y, nº, Setor Z, Goiânia-GO"
  valor: Number(env("INSCRICAO_VALOR", "459")),      // valor COBRADO no lote atual (o front só exibe)
  abertas: !/^(1|true|sim)$/i.test(env("INSCRICOES_ENCERRADAS")), // INSCRICOES_ENCERRADAS=1 fecha as vendas
  cupons: lerCupons(env("CUPONS")),                  // CUPONS="PUC10=10,UFG-MARIA=10" (% de desconto)
  linkAcesso: env("EVENTO_LINK_ACESSO"),             // link do grupo/sala, vai no e-mail se existir
  instrucoes: env("EVENTO_INSTRUCOES"),              // texto livre no e-mail (ex.: "Chegue 30 min antes com documento")
  whatsapp: env("CONTATO_WHATSAPP"),                 // só números, ex.: 5562999999999
  instagram: env("CONTATO_INSTAGRAM", "@auramed.br"),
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
