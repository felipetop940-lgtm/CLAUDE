// GET /api/cupom?codigo=PUC10 → confere o cupom e devolve o valor com desconto
import { EVENTO, precoCom } from "./_lib/config.js";

export default function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const r = precoCom(req.query.codigo);
  if (!r || !r.cupom) return res.status(200).json({ valido: false, erro: "Cupom inválido ou expirado." });
  return res.status(200).json({ valido: true, codigo: r.cupom, pct: r.pct, valor: r.valor, valor_cheio: EVENTO.valor });
}
