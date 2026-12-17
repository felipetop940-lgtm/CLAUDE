// E-mails de confirmação (Resend). Idempotente: o mesmo pagamento nunca gera dois e-mails,
// mesmo que o webhook e a tela de pagamento confirmem ao mesmo tempo.
import { EVENTO, CFG } from "./config.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const brl = (v) => "R$ " + Number(v).toFixed(2).replace(".", ",");
const cpfFmt = (c) => String(c || "").replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4");
const foneFmt = (f) => String(f || "").replace(/^(\d{2})(\d{4,5})(\d{4})$/, "($1) $2-$3");

// Normaliza os dados guardados no pagamento do Mercado Pago
export function dadosDoPagamento(p) {
  const m = p.metadata || {};
  return {
    id: String(p.id),
    referencia: p.external_reference,
    valor: p.transaction_amount,
    pagoEm: p.date_approved,
    nome: m.nome, email: m.email, cpf: m.cpf, whatsapp: m.whatsapp,
    categoria: m.categoria, periodo: m.periodo, instituicao: m.instituicao,
    cidade: m.cidade, uf: m.uf, origem: m.origem,
    cupom: m.cupom || "", descontoPct: Number(m.desconto_pct) || 0
  };
}

const linha = (k, v) => `<tr><td style="padding:9px 0;color:#6b7280;font-size:14px;width:42%">${esc(k)}</td><td style="padding:9px 0;color:#14142a;font-size:14px;font-weight:600">${esc(v)}</td></tr>`;

export function htmlConfirmacao(d) {
  const quando = d.pagoEm ? new Date(d.pagoEm).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "";
  const wa = EVENTO.whatsapp ? `https://wa.me/${EVENTO.whatsapp}` : "";
  const acesso = EVENTO.linkAcesso
    ? `<tr><td style="padding:8px 32px 0"><a href="${esc(EVENTO.linkAcesso)}" style="display:block;text-align:center;background:#14142a;color:#9b87ff;text-decoration:none;font-weight:700;padding:16px;border-radius:999px;font-size:15px">Acessar o grupo do evento</a></td></tr>`
    : "";
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Inscrição confirmada</title></head>
<body style="margin:0;background:#eef1f5;font-family:Segoe UI,Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef1f5;padding:28px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:20px;overflow:hidden">
  <tr><td style="background:#0c0c15;padding:34px 32px 30px;background-image:radial-gradient(circle at 100% 0%,rgba(92,82,213,.55),transparent 55%)">
    <div style="color:#9b87ff;font-size:12px;letter-spacing:2px;text-transform:uppercase;font-weight:700">${esc(EVENTO.marca)}</div>
    <div style="color:#ffffff;font-family:'Arial Narrow',Arial,sans-serif;font-weight:800;text-transform:uppercase;font-size:34px;line-height:1.05;margin-top:10px">Inscrição <span style="color:#9b87ff">confirmada!</span></div>
    <div style="color:#c9d2df;font-size:15px;margin-top:10px">${esc(EVENTO.nome)} · ${esc(EVENTO.chamada)}</div>
  </td></tr>
  <tr><td style="padding:28px 32px 6px;color:#14142a;font-size:16px;line-height:1.6">
    Olá, <b>${esc(String(d.nome || "").split(" ")[0])}</b>! Recebemos seu pagamento e <b>sua vaga está garantida</b>. Guarde este e-mail: ele é o comprovante da sua inscrição.
  </td></tr>
  <tr><td style="padding:14px 32px 0"><div style="font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:#5c52d5;font-weight:700;margin-bottom:4px">O evento</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #e5e7eb">
      ${linha("Evento", EVENTO.nome)}${linha("Data", EVENTO.data)}${linha("Formato", EVENTO.formato)}${linha("Local", EVENTO.local)}
    </table></td></tr>
  ${acesso}
  <tr><td style="padding:22px 32px 0"><div style="font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:#5c52d5;font-weight:700;margin-bottom:4px">Sua inscrição</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #e5e7eb">
      ${linha("Participante", d.nome)}${linha("CPF", cpfFmt(d.cpf))}${linha("E-mail", d.email)}${linha("WhatsApp", foneFmt(d.whatsapp))}
      ${linha("Inscrição nº", d.id)}${linha("Valor pago", brl(d.valor) + " · Pix" + (d.cupom ? ` (cupom ${d.cupom})` : ""))}${quando ? linha("Pago em", quando) : ""}
    </table></td></tr>
  <tr><td style="padding:24px 32px 30px;color:#374151;font-size:14px;line-height:1.6">
    ${EVENTO.instrucoes ? esc(EVENTO.instrucoes) + "<br><br>" : ""}
    ${wa ? `Alguma dúvida? <a href="${wa}" style="color:#5c52d5;font-weight:700">Fale com a equipe no WhatsApp</a>.` : ""}
  </td></tr>
  <tr><td style="background:#f6f7f9;padding:18px 32px;color:#9ca3af;font-size:12px">${esc(EVENTO.marca)} · Educação médica na prática · ${esc(EVENTO.instagram)}</td></tr>
</table></td></tr></table></body></html>`;
}

export function textoConfirmacao(d) {
  return [
    `Inscrição confirmada! ${EVENTO.nome} (${EVENTO.marca})`, "",
    `Olá, ${String(d.nome || "").split(" ")[0]}! Recebemos seu pagamento e sua vaga está garantida.`, "",
    `Data: ${EVENTO.data}`, `Formato: ${EVENTO.formato}`, `Local: ${EVENTO.local}`,
    EVENTO.linkAcesso ? `Acesso: ${EVENTO.linkAcesso}` : "", "",
    `Participante: ${d.nome}`, `Inscrição nº: ${d.id}`, `Valor pago: ${brl(d.valor)} (Pix)${d.cupom ? ` · cupom ${d.cupom}` : ""}`
  ].filter((l) => l !== null).join("\n");
}

function htmlOrganizador(d) {
  const campos = [["Nome", d.nome], ["E-mail", d.email], ["CPF", cpfFmt(d.cpf)], ["WhatsApp", foneFmt(d.whatsapp)], ["Categoria", d.categoria],
    ["Período/ano", d.periodo], ["Instituição", d.instituicao], ["Cidade", `${d.cidade}/${d.uf}`], ["Como conheceu", d.origem || "-"],
    ["Cupom", d.cupom ? `${d.cupom} (-${d.descontoPct}%)` : "sem cupom"],
    ["Pagamento MP", d.id], ["Referência", d.referencia], ["Valor", brl(d.valor)]];
  return `<div style="font-family:Arial,sans-serif;font-size:14px"><h2 style="margin:0 0 12px">Nova inscrição paga · ${esc(EVENTO.nome)}</h2>
    <table cellpadding="6" style="border-collapse:collapse">${campos.map(([k, v]) => `<tr><td style="color:#6b7280">${esc(k)}</td><td><b>${esc(v)}</b></td></tr>`).join("")}</table></div>`;
}

async function enviar({ to, subject, html, text, chave }) {
  if (!CFG.resendKey) { console.warn("RESEND_API_KEY ausente: e-mail não enviado", subject); return { pulado: true }; }
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${CFG.resendKey}`, "Content-Type": "application/json", "Idempotency-Key": chave },
    body: JSON.stringify({ from: CFG.emailFrom, to, subject, html, text, ...(CFG.emailReplyTo ? { reply_to: CFG.emailReplyTo } : {}) })
  });
  // 409 = mesma chave já em processamento/enviada: tratado como sucesso
  if (!r.ok && r.status !== 409) throw new Error(`Resend ${r.status}: ${await r.text()}`);
  return { ok: true };
}

export async function enviarConfirmacoes(pagamento) {
  const d = dadosDoPagamento(pagamento);
  const tarefas = [];
  if (d.email) {
    tarefas.push(enviar({
      to: [d.email], chave: `psm-confirmacao-${d.id}`,
      subject: `Inscrição confirmada · ${EVENTO.nome}`, html: htmlConfirmacao(d), text: textoConfirmacao(d)
    }));
  }
  if (CFG.emailOrganizador) {
    tarefas.push(enviar({
      to: CFG.emailOrganizador.split(",").map((s) => s.trim()).filter(Boolean), chave: `psm-organizador-${d.id}`,
      subject: `Nova inscrição paga: ${d.nome}${d.cupom ? ` · cupom ${d.cupom}` : ""}`, html: htmlOrganizador(d), text: JSON.stringify(d, null, 2)
    }));
  }
  const r = await Promise.allSettled(tarefas);
  r.filter((x) => x.status === "rejected").forEach((x) => console.error("Falha no e-mail:", x.reason));
  return r;
}
