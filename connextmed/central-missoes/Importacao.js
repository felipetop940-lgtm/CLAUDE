/* ==================== IMPORTAÇÃO DA EVEN3 E FACULDADES ==================== */

const EMAILS_EQUIPE = ['connextmed@gmail.com'];
const NOMES_EQUIPE = ['equipe connextmed', 'connext med', 'connextmed'];
const PARTICULAS = ['da', 'de', 'do', 'das', 'dos', 'e'];
const ESTADOS = {
  'acre':'AC','alagoas':'AL','amapa':'AP','amazonas':'AM','bahia':'BA','ceara':'CE','distrito federal':'DF','espirito santo':'ES',
  'goias':'GO','maranhao':'MA','mato grosso do sul':'MS','mato grosso':'MT','minas gerais':'MG','para':'PA','paraiba':'PB',
  'parana':'PR','pernambuco':'PE','piaui':'PI','rio de janeiro':'RJ','rio grande do norte':'RN','rio grande do sul':'RS',
  'rondonia':'RO','roraima':'RR','santa catarina':'SC','sao paulo':'SP','sergipe':'SE','tocantins':'TO'
};

/** "maria DA silva-souza" -> "Maria da Silva-Souza" */
function nomeProprio_(s) {
  return String(s || '').trim().replace(/\s+/g, ' ').toLowerCase().split(' ').map((p, i) =>
    i > 0 && PARTICULAS.indexOf(p) >= 0 ? p : p.split('-').map(x => x.charAt(0).toUpperCase() + x.slice(1)).join('-')
  ).join(' ');
}

/** WhatsApp só com dígitos, com DDD, sem o 55 e sem o 0 da frente. */
function whatsLimpo_(w) {
  let d = String(w || '').replace(/\D/g, '');
  if (d.length >= 12 && d.startsWith('55')) d = d.slice(2);
  if (d.startsWith('0')) d = d.slice(1);
  return d;
}

/** UF tirada do texto "FACULDADE + ESTADO" (sigla ou nome do estado). Vazio se não achar. */
function ufDoTexto_(txt) {
  const bruto = String(txt || '');
  const tokens = bruto.split(/[^A-Za-zÀ-ÿ]+/).filter(String);
  // sigla em MAIÚSCULAS em qualquer lugar ("UNIRV - GO"), ou sigla em qualquer caixa no fim ("Ceuma Ma")
  for (let i = tokens.length - 1; i >= 0; i--) {
    const t = tokens[i];
    if (t.length === 2 && UF_REGIAO[t.toUpperCase()] && (t === t.toUpperCase() || i === tokens.length - 1) && !(t === t.toUpperCase() && ['DE', 'DA', 'DO', 'E'].indexOf(t) >= 0)) return t.toUpperCase();
  }
  const n = ' ' + normalizar_(bruto).replace(/[^a-z]+/g, ' ') + ' ';
  const nomes = Object.keys(ESTADOS).sort((a, b) => b.length - a.length);
  for (const e of nomes) {
    if (e === 'para') { if (/ para $/.test(n)) return 'PA'; continue; } // "para" só no fim (é palavra comum)
    if (n.indexOf(' ' + e + ' ') >= 0) return ESTADOS[e];
  }
  return '';
}

function abrirPlanilhaImportacao_(ref) {
  const m = String(ref || '').match(/[-\w]{25,}/);
  if (!m) throw new Error('Não achei o ID do arquivo no link.');
  const id = m[0];
  const f = DriveApp.getFileById(id);
  if (f.getMimeType() === MimeType.GOOGLE_SHEETS) return SpreadsheetApp.openById(id);
  // Excel: converte para Planilhas Google (precisa do serviço avançado Drive, já ligado no appsscript.json)
  const conv = Drive.Files.create({ name: f.getName() + ' (convertido)', mimeType: MimeType.GOOGLE_SHEETS }, f.getBlob());
  return SpreadsheetApp.openById(conv.id);
}

/**
 * Menu 7. Pede o link do arquivo da Even3 (Excel no Drive ou Planilha Google),
 * limpa os dados e acrescenta só quem é novo. Nunca altera nem apaga quem já está na aba.
 * Mesma pessoa com outro e-mail (mesmo WhatsApp) vira "E-mail alternativo".
 */
function importarEven3(link) {
  let ui = null;
  try { ui = SpreadsheetApp.getUi(); } catch (e) {}
  if (typeof link !== 'string') link = '';
  if (!link && ui) {
    const r = ui.prompt('Importar organizadores da Even3', 'Suba o Excel da Even3 no Google Drive e cole aqui o link do arquivo:', ui.ButtonSet.OK_CANCEL);
    if (r.getSelectedButton() !== ui.Button.OK) return;
    link = r.getResponseText();
  }
  const fonte = abrirPlanilhaImportacao_(link).getSheets()[0];
  const dados = fonte.getDataRange().getValues();
  const head = dados.shift().map(normalizar_);
  const c = f => head.findIndex(f);
  const iId = c(h => h === 'id'), iNome = c(h => h === 'nome' || h === 'nome completo'), iEmail = c(h => h === 'e-mail' || h === 'email'),
        iTel = c(h => h.includes('telefone primario') || h === 'telefone' || h.includes('whats')), iFac = c(h => h.includes('faculdade'));
  if (iNome < 0 || iEmail < 0) throw new Error('O arquivo precisa das colunas "Nome" e "E-mail".');

  const sh = SpreadsheetApp.getActive().getSheetByName(ABA_ORG);
  prepararOrganizadores();
  const ult = ultimaLinhaOrg_(sh);
  const larg = COLS_ORG.length;
  const atuais = ult >= 2 ? sh.getRange(2, 1, ult - 1, larg).getValues() : [];
  const porEmail = {}, porWhats = {};
  let maxId = 0;
  atuais.forEach((r, i) => {
    [r[2]].concat(String(r[8] || '').split(/[,;\s]+/)).map(normalizar_).filter(String).forEach(e => porEmail[e] = i);
    const w = whatsLimpo_(r[3]); if (w.length >= 10) porWhats[w.slice(-9)] = i;
    const m = String(r[0]).match(/ORG-(\d+)/); if (m) maxId = Math.max(maxId, +m[1]);
  });

  const novos = [], altsMudados = {};
  const rel = { lidos: dados.length, novos: 0, jaExistiam: 0, alternativos: 0, equipe: 0, semEmail: 0, semUF: 0 };
  dados.forEach(r => {
    const email = normalizar_(r[iEmail]);
    const nomeN = normalizar_(r[iNome]);
    if (!email) { rel.semEmail++; return; }
    if (EMAILS_EQUIPE.indexOf(email) >= 0 || NOMES_EQUIPE.some(n => nomeN === n || nomeN.indexOf(n) === 0)) { rel.equipe++; return; }
    if (porEmail[email] != null) { rel.jaExistiam++; return; }
    const whats = iTel >= 0 ? whatsLimpo_(r[iTel]) : '';
    const kW = whats.length >= 10 ? whats.slice(-9) : '';
    if (kW && porWhats[kW] != null) {
      const idx = porWhats[kW];
      if (typeof idx === 'number') {           // já estava na aba: acrescenta o e-mail alternativo
        const alts = String(atuais[idx][8] || '').split(/[,;\s]+/).filter(String);
        alts.push(email); atuais[idx][8] = alts.join(', '); altsMudados[idx] = 1;
      } else {                                 // apareceu duas vezes no próprio arquivo
        const alts = String(idx[8] || '').split(/[,;\s]+/).filter(String);
        alts.push(email); idx[8] = alts.join(', ');
      }
      porEmail[email] = idx; rel.alternativos++; return;
    }
    const facTxt = iFac >= 0 ? String(r[iFac] || '').trim() : '';
    let uf = ufDoTexto_(facTxt) || ufPorWhats_(whats);
    if (!uf) rel.semUF++;
    const linha = ['ORG-' + String(++maxId).padStart(4, '0'), nomeProprio_(r[iNome]), email, whats, facTxt, uf, UF_REGIAO[uf] || '', '', '', iId >= 0 ? String(r[iId]) : '', ''];
    novos.push(linha);
    porEmail[email] = linha; if (kW) porWhats[kW] = linha;
    rel.novos++;
  });

  // e-mails alternativos de quem já existia (só a coluna I dessas linhas)
  Object.keys(altsMudados).forEach(i => sh.getRange(+i + 2, 9).setValue(atuais[i][8]));
  if (novos.length) {
    const ini = ult + 1;
    if (sh.getMaxRows() < ini + novos.length) sh.insertRowsAfter(sh.getMaxRows(), ini + novos.length - sh.getMaxRows());
    sh.getRange(ini, 4, novos.length, 1).setNumberFormat('@');
    sh.getRange(ini, 1, novos.length, 7).setValues(novos.map(l => l.slice(0, 7)));   // A:G (H é fórmula, não mexe)
    sh.getRange(ini, 9, novos.length, 2).setValues(novos.map(l => l.slice(8, 10))); // I:J
  }
  invalidarOrgs_();
  padronizarFaculdades(true);
  montarPainel();
  const msg = 'Linhas no arquivo: ' + rel.lidos + '\nNovos organizadores: ' + rel.novos + '\nJá estavam na aba: ' + rel.jaExistiam +
    '\nE-mails alternativos (mesmo WhatsApp): ' + rel.alternativos + '\nContas da equipe ignoradas: ' + rel.equipe +
    '\nSem e-mail (ignorados): ' + rel.semEmail + '\nSem UF nem DDD reconhecido: ' + rel.semUF;
  if (ui) ui.alert('Importação concluída', msg, ui.ButtonSet.OK);
  return rel;
}

/* ---------- faculdades padronizadas ---------- */

const ABA_FAC = 'Faculdades';
const PALAVRAS_FAC = ['faculdade', 'faculdades', 'universidade', 'universitario', 'centro', 'campus', 'de', 'da', 'do', 'das', 'dos', 'e', 'medicina', 'federal', 'estadual'];

/** Chave para agrupar grafias parecidas: "UniRV - Goiás" e "unirv" viram "unirv". */
function chaveFaculdade_(s) {
  let n = ' ' + normalizar_(s).replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9]+/g, ' ') + ' ';
  Object.keys(ESTADOS).forEach(e => { n = n.split(' ' + e + ' ').join(' '); });
  return n.split(' ').filter(w => w && PALAVRAS_FAC.indexOf(w) < 0 && !(w.length === 2 && UF_REGIAO[w.toUpperCase()])).join(' ');
}

/**
 * Menu 8. Mantém a aba "Faculdades" (Como foi escrito | Nome padronizado | Organizadores) e
 * preenche a coluna "Faculdade (padronizada)" da aba Organizadores. A coluna Faculdade original não muda.
 * A sugestão agrupa grafias parecidas; a equipe corrige a coluna B da aba Faculdades e roda de novo.
 */
function padronizarFaculdades(silencioso) {
  const ss = SpreadsheetApp.getActive();
  const org = ss.getSheetByName(ABA_ORG);
  const ult = ultimaLinhaOrg_(org);
  if (ult < 2) return;
  if (org.getRange(1, 11).getValue() !== 'Faculdade (padronizada)') org.getRange(1, 11).setValue('Faculdade (padronizada)').setFontWeight('bold');
  const facs = org.getRange(2, 5, ult - 1, 1).getValues().map(r => String(r[0] || '').trim());

  const tab = ss.getSheetByName(ABA_FAC) || ss.insertSheet(ABA_FAC);
  if (tab.getLastRow() === 0) {
    tab.getRange(1, 1, 1, 3).setValues([['Como foi escrito', 'Nome padronizado (pode editar)', 'Organizadores']]).setFontWeight('bold').setBackground('#013133').setFontColor('#FFFFFF');
    tab.setFrozenRows(1); tab.setColumnWidth(1, 360); tab.setColumnWidth(2, 360);
  }
  const existentes = tab.getLastRow() > 1 ? tab.getRange(2, 1, tab.getLastRow() - 1, 2).getValues() : [];
  const mapa = {}, porChave = {};
  existentes.forEach(r => { const a = String(r[0]).trim(); if (a) { mapa[a] = String(r[1] || a).trim(); porChave[chaveFaculdade_(a)] = porChave[chaveFaculdade_(a)] || mapa[a]; } });

  const cont = {};
  facs.forEach(f => { if (f) cont[f] = (cont[f] || 0) + 1; });
  // grafias novas: sugere o padrão do grupo (ou a grafia mais comum do grupo)
  const grupos = {};
  Object.keys(cont).forEach(f => { const k = chaveFaculdade_(f); (grupos[k] = grupos[k] || []).push(f); });
  Object.keys(cont).filter(f => !(f in mapa)).forEach(f => {
    const k = chaveFaculdade_(f);
    mapa[f] = porChave[k] || (k ? grupos[k].slice().sort((a, b) => cont[b] - cont[a] || b.length - a.length)[0] : f);
    porChave[k] = porChave[k] || mapa[f];
  });

  const linhas = Object.keys(mapa).sort((a, b) => mapa[a].localeCompare(mapa[b]) || a.localeCompare(b)).map(a => [a, mapa[a], cont[a] || 0]);
  if (tab.getLastRow() > 1) tab.getRange(2, 1, tab.getLastRow() - 1, 3).clearContent();
  if (linhas.length) tab.getRange(2, 1, linhas.length, 3).setValues(linhas);
  org.getRange(2, 11, ult - 1, 1).setValues(facs.map(f => [f ? mapa[f] : '']));
  invalidarOrgs_();
  if (silencioso !== true) { try { SpreadsheetApp.getUi().alert('Faculdades padronizadas: ' + Object.keys(cont).length + ' grafias em ' + new Set(Object.values(mapa)).size + ' nomes. Corrija a coluna B da aba "Faculdades" e rode de novo se precisar.'); } catch (e) {} }
}
