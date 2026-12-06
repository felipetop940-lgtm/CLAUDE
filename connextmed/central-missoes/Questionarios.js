/* ==================== QUESTIONÁRIOS (sorteios, parceiros, consentimento) ==================== */

const ABA_QUEST = 'Questionários';

/**
 * Aba "Questionários": para cada pergunta de escolha (múltipla escolha, lista, caixas de seleção)
 * de cada semana já vinculada:
 *  - à esquerda (A:E): contagem e % por opção;
 *  - à direita (G:N): uma linha por resposta, com nome e WhatsApp do cadastro, e um filtro
 *    pronto (ex.: filtrar Resposta = "Sim" para contato individual).
 * As respostas NÃO contam para o % da missão; o que conta é a entrega da semana.
 * O carimbo de data/hora fica junto, como prova de consentimento (LGPD).
 */
function montarQuestionarios() {
  const ss = SpreadsheetApp.getActive();
  const porEmail = {};
  orgs_().forEach(o => o.emails.forEach(e => porEmail[e] = o));

  const resumo = [['Semana', 'Pergunta', 'Opção', 'Respostas', '%']];
  const lista = [['Semana', 'Pergunta', 'Resposta', 'Nome', 'WhatsApp', 'E-mail', 'Faculdade', 'Data/hora']];

  missoes_().forEach(m => {
    const sh = ss.getSheetByName(m.semana);
    if (!sh || sh.getLastRow() < 2 || !m.link) return;
    let est;
    try { est = estruturaMissao_(m); } catch (e) { resumo.push([m.semana, 'Erro ao ler o formulário: ' + e.message, '', '', '']); return; }
    const perguntas = est.itens.filter(i => ['MULTIPLE_CHOICE', 'LIST', 'CHECKBOX'].indexOf(i.tipo) >= 0);
    if (!perguntas.length) return;

    const dados = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues();
    const head = dados.shift().map(normalizar_);
    const iE = colunaEmail_(head);
    const iT = head.findIndex(h => h.includes('carimbo') || h === 'timestamp');
    const iNome = head.findIndex(h => padraoDe_(h) === 'nome');
    const iW = head.findIndex(h => padraoDe_(h) === 'whats');

    perguntas.forEach(q => {
      const c = head.indexOf(normalizar_(q.titulo));
      if (c < 0) return;
      const cont = {};
      (q.opcoes || []).forEach(o => cont[o] = 0);
      let total = 0;
      dados.forEach(r => {
        const bruto = String(r[c] || '').trim();
        if (!bruto) return;
        total++;
        const escolhas = q.tipo === 'CHECKBOX' ? separarEscolhas_(bruto, q.opcoes || []) : [bruto];
        escolhas.forEach(v => { cont[v] = (cont[v] || 0) + 1; });
        const email = iE >= 0 ? normalizar_(r[iE]) : '';
        const o = porEmail[email];
        lista.push([m.semana, q.titulo, bruto,
          o ? o.nome : (iNome >= 0 ? String(r[iNome]) : ''),
          o && o.whats ? o.whats : (iW >= 0 ? String(r[iW]).replace(/\D/g, '') : ''),
          email, o ? o.faculdade : '', iT >= 0 ? r[iT] : '']);
      });
      Object.keys(cont).forEach(op => resumo.push([m.semana, q.titulo, op, cont[op], total ? cont[op] / total : 0]));
    });
  });

  const sh = ss.getSheetByName(ABA_QUEST) || ss.insertSheet(ABA_QUEST);
  if (sh.getFilter()) sh.getFilter().remove();
  sh.clear();
  sh.getRange('A1').setValue('Questionários · resumo por opção').setFontWeight('bold').setFontSize(13).setFontColor('#013133');
  sh.getRange('G1').setValue('Respostas individuais · use o filtro da coluna "Resposta" (ex.: só "Sim")').setFontWeight('bold').setFontSize(13).setFontColor('#013133');
  sh.getRange(2, 1, resumo.length, 5).setValues(resumo);
  sh.getRange(2, 1, 1, 5).setFontWeight('bold').setBackground('#013133').setFontColor('#FFFFFF');
  if (resumo.length > 1) sh.getRange(3, 5, resumo.length - 1, 1).setNumberFormat('0%');
  if (sh.getMaxColumns() < 14) sh.insertColumnsAfter(sh.getMaxColumns(), 14 - sh.getMaxColumns());
  if (sh.getMaxRows() < lista.length + 2) sh.insertRowsAfter(sh.getMaxRows(), lista.length + 2 - sh.getMaxRows());
  sh.getRange(2, 7, lista.length, 8).setValues(lista);
  sh.getRange(2, 7, 1, 8).setFontWeight('bold').setBackground('#013133').setFontColor('#FFFFFF');
  if (lista.length > 1) {
    sh.getRange(3, 11, lista.length - 1, 1).setNumberFormat('@');
    sh.getRange(3, 14, lista.length - 1, 1).setNumberFormat('dd/MM/yyyy HH:mm:ss');
  }
  sh.getRange(2, 7, Math.max(2, lista.length), 8).createFilter();
  sh.setFrozenRows(2);
  sh.setColumnWidth(2, 320); sh.setColumnWidth(8, 320); sh.setColumnWidth(10, 240);
}

/** "A, B, C" de caixas de seleção, respeitando opções que têm vírgula no texto. */
function separarEscolhas_(bruto, opcoes) {
  const achadas = [];
  let resto = ', ' + bruto + ', ';
  opcoes.slice().sort((a, b) => b.length - a.length).forEach(o => {
    const k = ', ' + o + ', ';
    if (resto.indexOf(k) >= 0) { achadas.push(o); resto = resto.replace(k, ', '); }
  });
  resto.split(',').map(s => s.trim()).filter(String).forEach(s => achadas.push(s)); // "Outro"
  return achadas;
}
