// GET /api/status?id=123 → status do pagamento. Se aprovado, garante o envio do e-mail
// (reserva caso o webhook atrase ou não esteja configurado; o envio é idempotente).
import { EVENTO } from "./_lib/config.js";
import { buscarPagamento } from "./_lib/mp.js";
import { enviarConfirmacoes } from "./_lib/email.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  try {
    const p = await buscarPagamento(req.query.id);
    if (p.metadata?.evento !== EVENTO.prefixo) return res.status(404).json({ erro: "Inscrição não encontrada" });
    if (p.status === "approved") await enviarConfirmacoes(p);
    return res.status(200).json({ status: p.status });
  } catch (e) {
    return res.status(e.status === 400 || e.status === 404 ? e.status : 502).json({ erro: "Não foi possível consultar" });
  }
}
