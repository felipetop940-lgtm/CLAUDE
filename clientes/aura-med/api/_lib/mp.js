// Mercado Pago: criação e consulta de pagamentos Pix
import crypto from "node:crypto";
import { CFG } from "./config.js";

const API = "https://api.mercadopago.com/v1/payments";

async function mp(url, opts = {}) {
  if (!CFG.mpToken) throw Object.assign(new Error("MP_ACCESS_TOKEN não configurado"), { status: 503 });
  const r = await fetch(url, {
    ...opts,
    headers: { Authorization: `Bearer ${CFG.mpToken}`, "Content-Type": "application/json", ...(opts.headers || {}) }
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.message || `Mercado Pago ${r.status}`), { status: r.status, detalhe: j });
  return j;
}

// Data no formato aceito pelo MP, no fuso de Brasília
export function expiracao(min, agora = Date.now()) {
  return new Date(agora + min * 60000 - 3 * 3600000).toISOString().replace("Z", "-03:00");
}

export function criarPix({ valor, descricao, referencia, pagador, metadata, notificationUrl, expiraEm }) {
  const [first, ...rest] = pagador.nome.split(" ");
  const body = {
    transaction_amount: valor,
    description: descricao,
    payment_method_id: "pix",
    external_reference: referencia,
    date_of_expiration: expiraEm,
    payer: {
      email: pagador.email,
      first_name: first,
      last_name: rest.join(" "),
      identification: { type: "CPF", number: pagador.cpf }
    },
    metadata
  };
  if (notificationUrl) body.notification_url = notificationUrl;
  return mp(API, { method: "POST", body: JSON.stringify(body), headers: { "X-Idempotency-Key": referencia } });
}

export function buscarPagamento(id) {
  if (!/^\d{1,20}$/.test(String(id))) throw Object.assign(new Error("id inválido"), { status: 400 });
  return mp(`${API}/${id}`);
}

// Confere a assinatura x-signature das notificações (quando MP_WEBHOOK_SECRET existe)
export function assinaturaValida({ xSignature, xRequestId, dataId }) {
  if (!CFG.mpWebhookSecret) return true;
  if (!xSignature) return false;
  const partes = Object.fromEntries(xSignature.split(",").map((p) => p.trim().split("=")));
  if (!partes.ts || !partes.v1) return false;
  let manifesto = "";
  if (dataId) manifesto += `id:${/^[a-z0-9]+$/i.test(dataId) ? String(dataId).toLowerCase() : dataId};`;
  if (xRequestId) manifesto += `request-id:${xRequestId};`;
  manifesto += `ts:${partes.ts};`;
  const esperado = crypto.createHmac("sha256", CFG.mpWebhookSecret).update(manifesto).digest("hex");
  const a = Buffer.from(esperado), b = Buffer.from(partes.v1);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
