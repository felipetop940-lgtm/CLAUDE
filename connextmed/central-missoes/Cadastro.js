/* ==================== CADASTRO PELO SITE (entra como PENDENTE) ==================== */

const ABA_PEND = 'Cadastros pendentes';
const COLS_PEND = ['Data', 'Nome', 'E-mail', 'WhatsApp', 'Faculdade', 'UF', 'Status', 'Observação'];

function abaPendentes_() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(ABA_PEND);
  if (!sh) {
    sh = ss.insertSheet(ABA_PEND);
    sh.getRange(1, 1, 1, COLS_PEND.length).setValues([COLS_PEND]).setFontWeight('bold').setBackground('#013133').setFontColor('#FFFFFF');
    sh.setFrozenRows(1);
    sh.getRange('D:D').setNumberFormat('@');
    sh.getRange('G2:G').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['Pendente', 'Aprovado', 'Recusado', 'Incluído'], true).build());
  }
  return sh;
}

/**
 * Site: "Ainda não tenho cadastro". Grava em "Cadastros pendentes" com Status = Pendente.
 * Bloqueia duplicado por e-mail ou WhatsApp (no cadastro oficial e nos pendentes).
 * A pessoa só aparece na busca e envia missão depois que a equipe aprovar.
 */
function cadastrar(p) {
  p = p || {};
  const nome = nomeProprio_(p.nome);
  const email = normalizar_(p.email);
  const whats = whatsLimpo_(p.whats);
  const fac = String(p.faculdade || '').trim().slice(0, 150);
  const uf = String(p.uf || '').trim().toUpperCase();
  if (nome.split(' ').length < 2 || nome.length > 120) throw new Error('Informe seu nome completo.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 120) throw new Error('Informe um e-mail válido.');
  if (whats.length < 10 || whats.length > 11) throw new Error('Informe seu WhatsApp com DDD.');
  if (fac.length < 2) throw new Error('Informe sua faculdade.');
  if (!UF_REGIAO[uf]) throw new Error('Escolha o estado da sua faculdade.');
  if (!p.aceite) throw new Error('Marque a autorização de uso dos dados para participar.');

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw new Error('Muita gente enviando agora. Tente de novo em 1 minuto.');
  try {
    const k9 = whats.slice(-9);
    const ja = orgs_().find(o => o.emails.indexOf(email) >= 0 || (o.whats && whatsLimpo_(o.whats).slice(-9) === k9));
    if (ja) throw new Error('Você já tem cadastro. Busque seu nome completo acima (use o nome da inscrição).');
    const sh = abaPendentes_();
    if (sh.getLastRow() >= 2) {
      const pend = sh.getRange(2, 1, sh.getLastRow() - 1, 7).getValues();
      if (pend.some(r => String(r[6]) !== 'Recusado' && (normalizar_(r[2]) === email || whatsLimpo_(r[3]).slice(-9) === k9)))
        throw new Error('Seu cadastro já foi recebido e está aguardando aprovação da equipe.');
    }
    sh.appendRow([new Date(), nome, email, whats, fac, uf, 'Pendente', 'Cadastro pelo site · aceitou o uso dos dados']);
  } finally {
    lock.releaseLock();
  }
  return { ok: true, nome: nome };
}

/**
 * Menu 10. Passa para a aba Organizadores quem a equipe marcou como "Aprovado".
 * Gera ID e região, e muda o Status para "Incluído" (com o ID na Observação). Nunca mexe em quem já está em Organizadores.
 */
function aprovarCadastros() {
  const sh = abaPendentes_();
  const org = SpreadsheetApp.getActive().getSheetByName(ABA_ORG);
  let n = 0, dup = 0;
  if (sh.getLastRow() >= 2) {
    const dados = sh.getRange(2, 1, sh.getLastRow() - 1, 7).getValues();
    invalidarOrgs_();
    const os = orgs_();
    let maxId = 0;
    os.forEach(o => { const m = o.id.match(/ORG-(\d+)/); if (m) maxId = Math.max(maxId, +m[1]); });
    dados.forEach((r, i) => {
      if (String(r[6]).trim() !== 'Aprovado') return;
      const email = normalizar_(r[2]), k9 = whatsLimpo_(r[3]).slice(-9);
      if (os.some(o => o.emails.indexOf(email) >= 0 || (o.whats && whatsLimpo_(o.whats).slice(-9) === k9))) {
        sh.getRange(i + 2, 7, 1, 2).setValues([['Recusado', 'Já existia em Organizadores']]); dup++; return;
      }
      const id = 'ORG-' + String(++maxId).padStart(4, '0');
      const ini = ultimaLinhaOrg_(org) + 1;
      org.getRange(ini, 4).setNumberFormat('@');
      org.getRange(ini, 1, 1, 7).setValues([[id, r[1], email, whatsLimpo_(r[3]), r[4], r[5], UF_REGIAO[r[5]] || '']]);
      sh.getRange(i + 2, 7, 1, 2).setValues([['Incluído', 'Incluído como ' + id + ' em ' + Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy')]]);
      os.push({ id: id, emails: [email], whats: whatsLimpo_(r[3]) });
      n++;
    });
  }
  invalidarOrgs_();
  if (n) { padronizarFaculdades(true); montarPainel(); }
  try { SpreadsheetApp.getUi().alert('Cadastros aprovados e passados para Organizadores: ' + n + (dup ? '\nJá existiam (marcados como Recusado): ' + dup : '')); } catch (e) {}
  return n;
}
