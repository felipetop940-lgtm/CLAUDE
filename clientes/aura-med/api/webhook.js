// POST /api/webhook → notificação do Mercado Pago. Confere a assinatura, consulta o pagamento
// direto na API (nunca confia no corpo da notificação) e, se aprovado, envia os e-mails.
import { EVENTO } from "./_lib/config.js";
import { buscarPagamento, assinaturaValida } from "./_lib/mp.js";
import { enviarConfirmacoes } from "./_lib/email.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(200).send("ok");
  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  const tipo = body.type || req.query.type || req.query.topic;
  const id = String(req.query["data.id"] || body.data?.id || req.query.id || "");
  if (tipo !== "payment" || !id) return res.status(200).send("ignorado");

  if (!assinaturaValida({ xSignature: req.headers["x-signature"], xRequestId: req.headers["x-request-id"], dataId: id })) {
    return res.status(401).send("assinatura inválida");
  }
  try {
    const p = await buscarPagamento(id);
    if (p.metadata?.evento === EVENTO.prefixo && p.status === "approved") await enviarConfirmacoes(p);
    return res.status(200).send("ok");
  } catch (e) {
    console.error("Webhook:", e.message);
    return res.status(500).send("erro"); // MP tenta de novo depois
  }
}
