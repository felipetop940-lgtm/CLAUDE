/**
 * Central de Missões ConnextMED
 * Planilha central que se atualiza sozinha a partir dos formulários semanais.
 *
 * Abas:
 *  - Organizadores: ID | Nome | E-mail
 *  - Missões: Semana | Missão | Abertura | Prazo | Link de edição do formulário | Status do vínculo
 *  - Painel: o que vai para o site (ID, nome, %, certificado, status por semana) — sem e-mail
 *  - S01, S02...: respostas de cada formulário (criadas automaticamente pelo Google Forms)
 */

const ABA_ORG = 'Organizadores';
const ABA_MIS = 'Missões';
const ABA_PAINEL = 'Painel';

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('ConnextMED')
    .addItem('1. Configurar central', 'configurar')
    .addItem('2. Vincular formulários da aba Missões', 'vincularFormularios')
    .addItem('3. Atualizar painel', 'montarPainel')
    .addItem('4. Adicionar perguntas padrão aos formulários', 'adicionarPerguntasPadrao')
    .addItem('5. Gerar IDs e regiões faltantes', 'gerarIdsFaltantes')
    .addItem('6. Atualizar dashboard', 'montarDashboard')
    .addToUi();
}

function configurar() {
  const ss = SpreadsheetApp.getActive();

  let org = ss.getSheetByName(ABA_ORG) || ss.insertSheet(ABA_ORG);
  if (org.getLastRow() === 0) {
    org.appendRow(['ID', 'Nome', 'E-mail']);
    org.appendRow(['ORG-0001', 'Teste (você)', Session.getActiveUser().getEmail()]);
    org.setFrozenRows(1);
    org.getRange('1:1').setFontWeight('bold');
  }

  let mis = ss.getSheetByName(ABA_MIS) || ss.insertSheet(ABA_MIS);
  if (mis.getLastRow() === 0) {
    mis.appendRow(['Semana', 'Missão', 'Abertura', 'Prazo', 'Link de edição do formulário', 'Status do vínculo']);
    const agora = new Date();
    const prazo = new Date(agora.getTime() + 7 * 864e5);
    mis.appendRow(['S01', 'Missão teste: seguir @connextmed e mandar print', agora, prazo, '', '']);
    mis.getRange('C:D').setNumberFormat('dd/MM/yyyy HH:mm');
    mis.setFrozenRows(1);
    mis.getRange('1:1').setFontWeight('bold');
  }

  ss.setRecalculationInterval(SpreadsheetApp.RecalculationInterval.HOUR);
  montarPainel();

  ['Página1', 'Sheet1'].forEach(n => {
    const s = ss.getSheetByName(n);
    if (s && ss.getSheets().length > 1) ss.deleteSheet(s);
  });
}

/** Grava a fórmula no idioma da planilha (pt-BR usa ; como separador e vírgula decimal). */
function setF(range, f) {
  const locale = SpreadsheetApp.getActive().getSpreadsheetLocale();
  if (/^(pt|es|fr|de|it|nl|ru|tr|id|pl)/.test(locale)) {
    let out = '', q = false;
    for (let i = 0; i < f.length; i++) {
      const c = f[i];
      if (c === '"') q = !q;
      if (!q && c === ',') out += ';';
      else if (!q && c === '.' && /\d/.test(f[i - 1] || '') && /\d/.test(f[i + 1] || '')) out += ',';
      else out += c;
    }
    f = out;
  }
  range.setFormula(f);
}

function colLetra(n) {
  let s = '';
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function montarPainel() {
  const ss = SpreadsheetApp.getActive();
  const mis = ss.getSheetByName(ABA_MIS);
  const semanas = mis.getLastRow() > 1
    ? mis.getRange(2, 1, mis.getLastRow() - 1, 1).getValues().map(r => String(r[0]).trim()).filter(String)
    : [];
  const M = "'" + ABA_MIS + "'";

  const p = ss.getSheetByName(ABA_PAINEL) || ss.insertSheet(ABA_PAINEL, 0);
  p.clear();
  p.getRange(1, 1, 1, 4).setValues([['ID', 'Nome', '% concluído', 'Certificado']]);
  setF(p.getRange('A3'), '=IFERROR(FILTER(Organizadores!A2:B, Organizadores!A2:A<>""),"")');

  semanas.forEach((s, i) => {
    const c = 5 + i;
    p.getRange(1, c).setValue(s);
    setF(p.getRange(2, c), `="até "&TEXT(VLOOKUP("${s}",${M}!A:D,4,0),"dd/mm")`);
    setF(p.getRange(3, c), 
      `=ARRAYFORMULA(IF($A3:$A="","",` +
      `IF(IFERROR(COUNTIF(INDIRECT("'${s}'!B:B"),IFERROR(VLOOKUP($A3:$A,Organizadores!$A:$C,3,0),"-"))>0,FALSE),"✅",` +
      `IF(NOW()<VLOOKUP("${s}",${M}!A:D,3,0),"🔒",` +
      `IF(NOW()>VLOOKUP("${s}",${M}!A:D,4,0),"❌","⏳")))))`
    );
  });

  if (semanas.length) {
    const fim = colLetra(4 + semanas.length);
    setF(p.getRange('C3'), 
      `=ARRAYFORMULA(IF($A3:$A="","",IFERROR(MMULT(--(E3:${fim}="✅"),SEQUENCE(${semanas.length},1,1,0))` +
      `/COUNTIFS(${M}!C2:C,"<="&NOW(),${M}!A2:A,"<>"),0)))`
    );
  } else {
    setF(p.getRange('C3'), '=ARRAYFORMULA(IF($A3:$A="","",0))');
  }
  setF(p.getRange('D3'), '=ARRAYFORMULA(IF($A3:$A="","",IF(C3:C>=0.75,"APTO","Abaixo de 75%")))');

  p.getRange('C:C').setNumberFormat('0%');
  p.getRange('1:2').setFontWeight('bold');
  p.getRange(1, 3, p.getMaxRows(), Math.max(2, semanas.length + 2)).setHorizontalAlignment('center');
  p.setFrozenRows(2);
  p.setFrozenColumns(2);
}

function vincularFormularios() {
  const ss = SpreadsheetApp.getActive();
  const mis = ss.getSheetByName(ABA_MIS);
  if (mis.getLastRow() < 2) return;
  const dados = mis.getRange(2, 1, mis.getLastRow() - 1, 6).getValues();

  dados.forEach((r, i) => {
    const [semana, , abertura, prazo, link, status] = r;
    if (!semana || !link || String(status).startsWith('OK')) return;
    let passo = 'abrir formulário';
    try {
      const form = FormApp.openByUrl(String(link).trim());
      // Forms com upload já exigem login e coletam e-mail verificado; se o Google recusar, segue.
      try { form.setEmailCollectionType(FormApp.EmailCollectionType.VERIFIED); } catch (e) {}
      try { form.setCustomClosedFormMessage('O prazo desta missão foi encerrado.'); } catch (e) {}

      passo = 'vincular à planilha';
      let jaVinculado = false;
      try { jaVinculado = form.getDestinationId() === ss.getId(); } catch (e) {}
      let nova = null;
      if (jaVinculado) {
        nova = ss.getSheets().find(s => s.getFormUrl() && FormApp.openByUrl(s.getFormUrl()).getId() === form.getId()) || null;
      } else {
        const antes = ss.getSheets().map(s => s.getSheetId());
        form.setDestination(FormApp.DestinationType.SPREADSHEET, ss.getId());
        SpreadsheetApp.flush();
        Utilities.sleep(2000);
        nova = SpreadsheetApp.openById(ss.getId()).getSheets()
          .find(s => !antes.includes(s.getSheetId()) && s.getFormUrl()) || null;
      }

      passo = 'publicar formulário';
      try { if (!form.isPublished()) form.setPublished(true); } catch (e) {}
      if (nova) {
        const velha = ss.getSheetByName(String(semana));
        if (velha && velha.getSheetId() !== nova.getSheetId()) velha.setName(semana + '_antiga');
        nova.setName(String(semana));
      }

      passo = 'abrir/fechar respostas';
      form.setAcceptingResponses(estaAberto(abertura, prazo));
      passo = 'agendar prazo';
      criarGatilhos(abertura, prazo);
      mis.getRange(i + 2, 6).setValue(nova ? 'OK' : 'OK (renomeie a aba de respostas para ' + semana + ')');
    } catch (e) {
      mis.getRange(i + 2, 6).setValue('Erro em ' + passo + ': ' + e.message);
    }
  });

  montarPainel();
}

function estaAberto(abertura, prazo) {
  const agora = new Date();
  return (!abertura || agora >= new Date(abertura)) && (!prazo || agora < new Date(prazo));
}

function criarGatilhos(abertura, prazo) {
  [abertura, prazo].forEach(d => {
    if (d && new Date(d) > new Date()) {
      ScriptApp.newTrigger('controlarPrazos').timeBased().at(new Date(d)).create();
    }
  });
}

/** Abre e fecha cada formulário conforme Abertura/Prazo da aba Missões. */
function controlarPrazos() {
  const mis = SpreadsheetApp.getActive().getSheetByName(ABA_MIS);
  if (mis.getLastRow() < 2) return;
  mis.getRange(2, 1, mis.getLastRow() - 1, 5).getValues().forEach(r => {
    const [, , abertura, prazo, link] = r;
    if (!link) return;
    try {
      FormApp.openByUrl(String(link).trim()).setAcceptingResponses(estaAberto(abertura, prazo));
    } catch (e) {}
  });
}



/** Perguntas obrigatórias que todo formulário semanal deve ter, no topo. */
const PERGUNTAS_PADRAO = ['Nome completo', 'Faculdade', 'WhatsApp (com DDD)'];

function adicionarPerguntasPadrao() {
  const mis = SpreadsheetApp.getActive().getSheetByName(ABA_MIS);
  if (mis.getLastRow() < 2) return;
  mis.getRange(2, 1, mis.getLastRow() - 1, 5).getValues().forEach(r => {
    const link = r[4];
    if (!link) return;
    const form = FormApp.openByUrl(String(link).trim());
    const existentes = form.getItems().map(it => it.getTitle());
    PERGUNTAS_PADRAO.forEach((titulo, i) => {
      if (existentes.includes(titulo)) return;
      const item = form.addTextItem().setTitle(titulo).setRequired(true);
      form.moveItem(item.getIndex(), i);
    });
  });
}

/* ==================== SITE (landing page) ==================== */

const TZ = 'America/Sao_Paulo';

function doGet() {
  return HtmlService.createTemplateFromFile('Index').evaluate()
    .setTitle('Central de Missões · ConnextMED')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function include(nome) {
  return HtmlService.createHtmlOutputFromFile(nome).getContent();
}

function normalizar_(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

function lerMissoes_() {
  const mis = SpreadsheetApp.getActive().getSheetByName(ABA_MIS);
  if (mis.getLastRow() < 2) return [];
  return mis.getRange(2, 1, mis.getLastRow() - 1, 4).getValues()
    .filter(r => r[0] && r[2] && r[3])
    .map(r => ({ semana: String(r[0]).trim(), missao: String(r[1] || ''), abertura: new Date(r[2]), prazo: new Date(r[3]) }));
}

function lerOrganizadores_() {
  const org = SpreadsheetApp.getActive().getSheetByName(ABA_ORG);
  if (org.getLastRow() < 2) return [];
  const head = org.getRange(1, 1, 1, org.getLastColumn()).getValues()[0].map(normalizar_);
  const iW = head.findIndex(h => h.includes('whats'));
  const iF = head.findIndex(h => h.includes('faculdade'));
  return org.getRange(2, 1, org.getLastRow() - 1, org.getLastColumn()).getValues()
    .filter(r => r[0])
    .map(r => ({ id: String(r[0]).trim(), nome: String(r[1] || ''), email: normalizar_(r[2]), whats: iW >= 0 ? String(r[iW] || '').replace(/\D/g, '') : '', faculdade: iF >= 0 ? String(r[iF] || '') : '' }));
}

function emailsDaSemana_(semana) {
  const sh = SpreadsheetApp.getActive().getSheetByName(semana);
  const set = new Set();
  if (!sh || sh.getLastRow() < 2) return set;
  const head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(normalizar_);
  const iE = head.findIndex(h => h.includes('mail'));
  if (iE < 0) return set;
  sh.getRange(2, iE + 1, sh.getLastRow() - 1, 1).getValues().forEach(r => { if (r[0]) set.add(normalizar_(r[0])); });
  return set;
}

function dia_(d) { return Utilities.formatDate(d, TZ, 'dd/MM'); }
function diaHora_(d) { return Utilities.formatDate(d, TZ, "dd/MM 'às' HH'h'mm"); }

function getMeta() {
  const ms = lerMissoes_();
  const agora = new Date();
  const atual = ms.find(m => agora >= m.abertura && agora < m.prazo);
  return {
    total: ms.length,
    liberadas: ms.filter(m => m.abertura <= agora).length,
    atual: atual ? { semana: atual.semana, missao: atual.missao, prazo: diaHora_(atual.prazo), prazoCurto: dia_(atual.prazo) } : null,
    proximas: ms.filter(m => m.abertura > agora).slice(0, 4).map(m => ({ semana: m.semana, abre: dia_(m.abertura), prazo: diaHora_(m.prazo) }))
  };
}

function buscar(q) {
  const n = normalizar_(q);
  if (n.length < 3) return [];
  const partes = n.split(/\s+/);
  return lerOrganizadores_()
    .filter(o => { const nm = normalizar_(o.nome); return normalizar_(o.id) === n || partes.every(p => nm.includes(p)); })
    .slice(0, 10)
    .map(o => ({ id: o.id, nome: o.nome, faculdade: o.faculdade }));
}

function getPainel(id) {
  const org = lerOrganizadores_().find(o => o.id === id);
  if (!org) throw new Error('ID não encontrado.');
  const ms = lerMissoes_();
  const agora = new Date();
  let feitas = 0, liberadas = 0, atual = null;
  const semanas = ms.map(m => {
    const entregue = emailsDaSemana_(m.semana).has(org.email);
    const liberada = agora >= m.abertura;
    if (liberada) liberadas++;
    if (entregue) feitas++;
    let status, quando;
    if (entregue) { status = 'entregue'; quando = 'Prazo ' + dia_(m.prazo); }
    else if (!liberada) { status = 'embreve'; quando = 'Libera ' + dia_(m.abertura); }
    else if (agora < m.prazo) { status = 'aberta'; quando = 'Fecha ' + dia_(m.prazo); }
    else { status = 'perdida'; quando = 'Fechou ' + dia_(m.prazo); }
    if (agora >= m.abertura && agora < m.prazo) atual = { semana: m.semana, missao: m.missao, prazo: diaHora_(m.prazo), entregue: entregue };
    return { semana: m.semana, missao: liberada ? m.missao : 'Missão liberada em ' + dia_(m.abertura), status: status, quando: quando };
  });
  const pct = liberadas ? Math.round(feitas / liberadas * 100) : 0;
  const restantes = ms.length - liberadas;
  const maxFinal = ms.length ? Math.round((feitas + (atual && !atual.entregue ? 1 : 0) + restantes) / ms.length * 100) : 0;
  return { id: org.id, nome: org.nome, faculdade: org.faculdade, pct: pct, feitas: feitas, liberadas: liberadas, total: ms.length, maxFinal: maxFinal, semanas: semanas, atual: atual };
}

function pastaPrints_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('PASTA_PRINTS');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  const pasta = DriveApp.createFolder('ConnextMED · Prints das missões (site)');
  props.setProperty('PASTA_PRINTS', pasta.getId());
  return pasta;
}

function enviarMissao(p) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const org = lerOrganizadores_().find(o => o.id === p.id);
    if (!org) throw new Error('ID não encontrado.');
    const whats = String(p.whats || '').replace(/\D/g, '');
    if (org.whats && whats.slice(-8) !== org.whats.slice(-8)) throw new Error('O WhatsApp não confere com o cadastro deste ID.');
    if (!p.nome || !p.faculdade || !whats) throw new Error('Preencha nome, faculdade e WhatsApp.');
    if (!p.b64) throw new Error('Anexe o print da missão.');
    if (p.b64.length > 1400000) throw new Error('O print passa de 1 MB. Envie uma imagem menor.');

    const agora = new Date();
    const m = lerMissoes_().find(x => agora >= x.abertura && agora < x.prazo);
    if (!m) throw new Error('Nenhuma missão aberta agora.');
    if (emailsDaSemana_(m.semana).has(org.email)) throw new Error('Você já entregou a missão desta semana.');

    const sh = SpreadsheetApp.getActive().getSheetByName(m.semana);
    if (!sh) throw new Error('A semana ' + m.semana + ' ainda não está vinculada à central.');

    const ext = (String(p.mime || '').split('/')[1] || 'png').replace('jpeg', 'jpg');
    const blob = Utilities.newBlob(Utilities.base64Decode(p.b64), p.mime || 'image/png', m.semana + '_' + org.id + '.' + ext);
    const arquivo = pastaPrints_().createFile(blob);

    const head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
    const linha = head.map(h => {
      const n = normalizar_(h);
      if (n.includes('carimbo') || n.includes('timestamp')) return agora;
      if (n.includes('mail')) return org.email;
      if (n.includes('nome')) return p.nome;
      if (n.includes('faculdade')) return p.faculdade;
      if (n.includes('whats')) return p.whats;
      return '';
    });
    const iPrint = head.findIndex(h => { const n = normalizar_(h); return n.includes('print') || n.includes('arquivo'); });
    if (iPrint >= 0) linha[iPrint] = arquivo.getUrl();
    sh.appendRow(linha);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
  return getPainel(p.id);
}


/* ==================== CADASTRO DE ORGANIZADORES ==================== */

const COLS_ORG = ['ID', 'Nome', 'E-mail', 'WhatsApp', 'Faculdade', 'UF', 'Região', '% concluído', 'E-mail alternativo', 'ID Even3'];
const UF_REGIAO = { AC:'Norte', AP:'Norte', AM:'Norte', PA:'Norte', RO:'Norte', RR:'Norte', TO:'Norte', AL:'Nordeste', BA:'Nordeste', CE:'Nordeste', MA:'Nordeste', PB:'Nordeste', PE:'Nordeste', PI:'Nordeste', RN:'Nordeste', SE:'Nordeste', DF:'Centro-Oeste', GO:'Centro-Oeste', MT:'Centro-Oeste', MS:'Centro-Oeste', ES:'Sudeste', MG:'Sudeste', RJ:'Sudeste', SP:'Sudeste', PR:'Sul', RS:'Sul', SC:'Sul' };

/** Última linha com ID ou Nome preenchido na aba Organizadores (ignora a coluna de fórmula). */
function ultimaLinhaOrg_(org) {
  const v = org.getRange(1, 1, org.getMaxRows(), 2).getValues();
  for (let i = v.length - 1; i >= 0; i--) if (v[i][0] !== '' || v[i][1] !== '') return i + 1;
  return 1;
}

/** Garante o cabeçalho da aba Organizadores e a fórmula do % concluído. */
function prepararOrganizadores() {
  const org = SpreadsheetApp.getActive().getSheetByName(ABA_ORG);
  org.getRange(1, 1, 1, COLS_ORG.length).setValues([COLS_ORG]).setFontWeight('bold');
  org.setFrozenRows(1);
  org.getRange('D:D').setNumberFormat('@');
  setF(org.getRange('H2'), '=ARRAYFORMULA(IF(A2:A="","",IFERROR(VLOOKUP(A2:A,Painel!A3:C,3,0),"")))');
  org.getRange('H:H').setNumberFormat('0%');
}

/** Preenche ID e Região que estiverem faltando (roda sozinho quando alguém edita a aba). */
function gerarIdsFaltantes() {
  const org = SpreadsheetApp.getActive().getSheetByName(ABA_ORG);
  const n = ultimaLinhaOrg_(org) - 1;
  if (n < 1) return;
  const dados = org.getRange(2, 1, n, 7).getValues();
  let max = 0;
  dados.forEach(r => { const m = String(r[0]).match(/ORG-(\d+)/); if (m) max = Math.max(max, +m[1]); });
  let mudou = false;
  dados.forEach(r => {
    if (!r[0] && r[1]) { max++; r[0] = 'ORG-' + String(max).padStart(4, '0'); mudou = true; }
    const uf = String(r[5] || '').trim().toUpperCase();
    if (uf && !r[6] && UF_REGIAO[uf]) { r[5] = uf; r[6] = UF_REGIAO[uf]; mudou = true; }
  });
  if (mudou) {
    org.getRange(2, 1, n, 1).setValues(dados.map(r => [r[0]]));
    org.getRange(2, 6, n, 2).setValues(dados.map(r => [r[5], r[6]]));
  }
}

function onEdit(e) {
  if (e && e.range && e.range.getSheet().getName() === ABA_ORG && e.range.getRow() > 1) gerarIdsFaltantes();
}



/* ==================== DASHBOARD (Felipe e Lucas) ==================== */

const ABA_DASH = 'Dashboard';

/** Recalcula a aba Dashboard. Roda pelo menu e sozinho a cada 30 min. */
function montarDashboard() {
  const ss = SpreadsheetApp.getActive();
  const orgSh = ss.getSheetByName(ABA_ORG);
  const ult = ultimaLinhaOrg_(orgSh);
  if (ult < 2) return;
  const head = orgSh.getRange(1, 1, 1, orgSh.getLastColumn()).getValues()[0].map(normalizar_);
  const col = nome => head.findIndex(h => h.includes(nome));
  const iW = col('whats'), iF = col('faculdade'), iR = head.findIndex(h => h === 'regiao'), iAlt = col('alternativo');
  const orgs = orgSh.getRange(2, 1, ult - 1, orgSh.getLastColumn()).getValues().filter(r => r[0]).map(r => ({
    id: String(r[0]), nome: String(r[1]), emails: [normalizar_(r[2])].concat(iAlt >= 0 ? String(r[iAlt]).split(',').map(normalizar_).filter(String) : []),
    whats: iW >= 0 ? String(r[iW]) : '', fac: iF >= 0 ? String(r[iF]).trim() : '', reg: iR >= 0 && r[iR] ? String(r[iR]) : 'Sem região'
  }));

  const agora = new Date();
  const lib = lerMissoes_().filter(m => m.abertura <= agora);
  const sets = lib.map(m => emailsDaSemana_(m.semana));
  orgs.forEach(o => {
    o.flags = sets.map(s => o.emails.some(e => s.has(e)));
    o.feitas = o.flags.filter(Boolean).length;
    o.pct = lib.length ? o.feitas / lib.length : 0;
    o.ultima = lib.length ? o.flags[lib.length - 1] : false;
  });

  const media = a => a.length ? a.reduce((s, o) => s + o.pct, 0) / a.length : 0;
  const frac = (a, f) => a.length ? a.filter(f).length / a.length : 0;
  const ultimaSemana = lib.length ? lib[lib.length - 1].semana : '–';

  const sh = ss.getSheetByName(ABA_DASH) || ss.insertSheet(ABA_DASH, 0);
  sh.getCharts().forEach(c => sh.removeChart(c));
  sh.clear();
  sh.setHiddenGridlines(true);
  const titulo = (cel, txt) => sh.getRange(cel).setValue(txt).setFontWeight('bold').setFontSize(13).setFontColor('#013133');

  sh.getRange('A1').setValue('Dashboard · Central de Missões ConnextMED').setFontSize(18).setFontWeight('bold').setFontColor('#013133');
  sh.getRange('A2').setValue('Atualizado em ' + Utilities.formatDate(agora, TZ, "dd/MM/yyyy 'às' HH:mm") + ' · missões liberadas: ' + lib.length + ' · última: ' + ultimaSemana).setFontColor('#5B7473');

  const kpis = [
    ['Organizadores', orgs.length, '0'],
    ['Entregaram a ' + ultimaSemana, frac(orgs, o => o.ultima), '0%'],
    ['Aproveitamento médio', media(orgs), '0%'],
    ['Aptos (≥ 75%)', frac(orgs, o => o.pct >= 0.75), '0%'],
    ['Abaixo de 75%', orgs.filter(o => o.pct < 0.75).length, '0']
  ];
  kpis.forEach((k, i) => {
    const c = 1 + i * 2;
    sh.getRange(4, c).setValue(k[0]).setFontColor('#5B7473').setFontSize(10);
    sh.getRange(5, c).setValue(k[1]).setNumberFormat(k[2]).setFontSize(22).setFontWeight('bold').setFontColor('#013133');
  });

  titulo('A7', 'Por região');
  const regs = ['Norte', 'Nordeste', 'Centro-Oeste', 'Sudeste', 'Sul', 'Sem região'];
  const tabReg = [['Região', 'Organizadores', 'Entregaram a ' + ultimaSemana, 'Aproveitamento médio', 'Aptos (≥ 75%)']].concat(
    regs.map(r => { const g = orgs.filter(o => o.reg === r); return [r, g.length, frac(g, o => o.ultima), media(g), frac(g, o => o.pct >= 0.75)]; }).filter(r => r[1] > 0));
  sh.getRange(8, 1, tabReg.length, 5).setValues(tabReg);
  sh.getRange(8, 1, 1, 5).setFontWeight('bold').setBackground('#013133').setFontColor('#FFFFFF');
  sh.getRange(9, 3, tabReg.length - 1, 3).setNumberFormat('0%');

  const r0 = 8 + tabReg.length + 2;
  titulo('A' + r0, 'Entrega por semana');
  const tabSem = [['Semana', '% que entregou', 'Entregas']].concat(lib.map((m, i) => [m.semana, frac(orgs, o => o.flags[i]), orgs.filter(o => o.flags[i]).length]));
  sh.getRange(r0 + 1, 1, tabSem.length, 3).setValues(tabSem);
  sh.getRange(r0 + 1, 1, 1, 3).setFontWeight('bold').setBackground('#013133').setFontColor('#FFFFFF');
  if (tabSem.length > 1) sh.getRange(r0 + 2, 2, tabSem.length - 1, 1).setNumberFormat('0%');

  const r1 = r0 + tabSem.length + 3;
  titulo('A' + r1, 'Faculdades com mais organizadores (top 20)');
  const porFac = {};
  orgs.forEach(o => { const k = o.fac || '(não informada)'; (porFac[k] = porFac[k] || []).push(o); });
  const tabFac = [['Faculdade', 'Organizadores', 'Aproveitamento médio', 'Aptos (≥ 75%)']].concat(
    Object.keys(porFac).map(k => [k, porFac[k].length, media(porFac[k]), frac(porFac[k], o => o.pct >= 0.75)]).sort((a, b) => b[1] - a[1]).slice(0, 20));
  sh.getRange(r1 + 1, 1, tabFac.length, 4).setValues(tabFac);
  sh.getRange(r1 + 1, 1, 1, 4).setFontWeight('bold').setBackground('#013133').setFontColor('#FFFFFF');
  sh.getRange(r1 + 2, 3, tabFac.length - 1, 2).setNumberFormat('0%');

  const r2 = r1 + tabFac.length + 3;
  titulo('A' + r2, 'Abaixo de 75% (para a equipe acompanhar)');
  const baixo = orgs.filter(o => o.pct < 0.75).sort((a, b) => a.pct - b.pct || a.nome.localeCompare(b.nome));
  const tabBaixo = [['Nome', 'Região', 'Faculdade', 'WhatsApp', '% concluído', 'Entregou a ' + ultimaSemana]].concat(
    baixo.map(o => [o.nome, o.reg, o.fac, o.whats, o.pct, o.ultima ? 'Sim' : 'Não']));
  sh.getRange(r2 + 1, 1, tabBaixo.length, 6).setValues(tabBaixo);
  sh.getRange(r2 + 1, 1, 1, 6).setFontWeight('bold').setBackground('#013133').setFontColor('#FFFFFF');
  if (tabBaixo.length > 1) { sh.getRange(r2 + 2, 4, tabBaixo.length - 1, 1).setNumberFormat('@'); sh.getRange(r2 + 2, 5, tabBaixo.length - 1, 1).setNumberFormat('0%'); }

  sh.setColumnWidth(1, 260); [2, 3, 4, 5, 6].forEach(c => sh.setColumnWidth(c, 150));

  const cor = '#3C8B2E';
  sh.insertChart(sh.newChart().asColumnChart()
    .addRange(sh.getRange(8, 1, tabReg.length, 1)).addRange(sh.getRange(8, 3, tabReg.length, 3))
    .setNumHeaders(1).setPosition(7, 8, 0, 0).setOption('title', 'Por região').setOption('colors', ['#013133', cor, '#E0B45C'])
    .setOption('vAxis', { format: 'percent', viewWindow: { min: 0, max: 1 } }).setOption('legend', { position: 'bottom' })
    .setOption('width', 620).setOption('height', 300).build());
  if (tabSem.length > 1) sh.insertChart(sh.newChart().asLineChart()
    .addRange(sh.getRange(r0 + 1, 1, tabSem.length, 2))
    .setNumHeaders(1).setPosition(Math.max(r0, 25), 8, 0, 0).setOption('title', '% que entregou, semana a semana').setOption('colors', [cor])
    .setOption('vAxis', { format: 'percent', viewWindow: { min: 0, max: 1 } }).setOption('legend', { position: 'none' }).setOption('pointSize', 6)
    .setOption('width', 620).setOption('height', 280).build());
}

/** Liga a atualização automática do Dashboard a cada 30 min (roda uma vez). */
function ativarDashboardAutomatico() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'montarDashboard').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('montarDashboard').timeBased().everyMinutes(30).create();
  montarDashboard();
}
