// POST /api/inscricao → valida os dados, cria o Pix no Mercado Pago e devolve o QR Code
import crypto from "node:crypto";
import { EVENTO, CFG } from "./_lib/config.js";
import { criarPix, expiracao } from "./_lib/mp.js";

const so = (s) => String(s ?? "").replace(/\D/g, "");
const txt = (s, max = 120) => String(s ?? "").replace(/[\u0000-\u001f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, max);

function cpfOk(c) {
  if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
  for (let t = 9; t < 11; t++) {
    let s = 0;
    for (let i = 0; i < t; i++) s += +c[i] * (t + 1 - i);
    if (((s * 10) % 11) % 10 !== +c[t]) return false;
  }
  return true;
}

export function validar(b = {}) {
  const d = {
    nome: txt(b.nome), email: txt(b.email, 160).toLowerCase(), cpf: so(b.cpf), whatsapp: so(b.whatsapp).slice(0, 13),
    categoria: txt(b.categoria, 60), periodo: txt(b.periodo, 60), instituicao: txt(b.instituicao), cidade: txt(b.cidade, 80),
    uf: txt(b.uf, 2).toUpperCase(), origem: txt(b.origem, 60)
  };
  const erros = [];
  if (d.nome.split(" ").length < 2) erros.push("nome");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email)) erros.push("email");
  if (!cpfOk(d.cpf)) erros.push("cpf");
  if (d.whatsapp.length < 10) erros.push("whatsapp");
  ["categoria", "periodo", "instituicao", "cidade"].forEach((k) => { if (!d[k]) erros.push(k); });
  if (!/^[A-Z]{2}$/.test(d.uf)) erros.push("uf");
  return { d, erros };
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ erro: "Método não permitido" });
  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  const { d, erros } = validar(body);
  if (erros.length) return res.status(400).json({ erro: "Confira os dados: " + erros.join(", ") + ".", campos: erros });

  const referencia = `${EVENTO.prefixo}-${Date.now().toString(36)}-${crypto.randomBytes(3).toString("hex")}`.toUpperCase();
  const expiraEm = expiracao(CFG.expiraMin);
  try {
    const p = await criarPix({
      valor: EVENTO.valor,
      descricao: `Inscrição ${EVENTO.nome} · ${EVENTO.marca}`,
      referencia,
      pagador: d,
      metadata: { evento: EVENTO.prefixo, ...d },
      notificationUrl: CFG.siteUrl ? `${CFG.siteUrl}/api/webhook` : undefined,
      expiraEm
    });
    const t = p.point_of_interaction?.transaction_data || {};
    return res.status(200).json({
      id: String(p.id), referencia, valor: EVENTO.valor, expira_em: p.date_of_expiration || expiraEm,
      qr_code: t.qr_code, qr_code_base64: t.qr_code_base64, ticket_url: t.ticket_url
    });
  } catch (e) {
    console.error("Erro ao criar Pix:", e.message, JSON.stringify(e.detalhe || {}));
    return res.status(502).json({ erro: "Não conseguimos gerar o Pix agora. Tente novamente em instantes." });
  }
}
