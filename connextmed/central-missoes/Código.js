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
    .addItem('6. Atualizar dashboard e questionários', 'atualizarRelatorios')
    .addSeparator()
    .addItem('7. Importar organizadores da Even3', 'importarEven3')
    .addItem('8. Padronizar faculdades', 'padronizarFaculdades')
    .addItem('9. Ligar automações (rodar uma vez)', 'ativarAutomacoes')
    .addItem('10. Aprovar cadastros pendentes', 'aprovarCadastros')
    .addItem('11. Atualizar missões no site (depois de editar um formulário)', 'atualizarMissoesNoSite')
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

/**
 * Reconstrói a aba Painel com VALORES calculados pelo script (antes eram fórmulas).
 * Motivo: com 2.000 organizadores × 20 semanas a fórmula ficava pesada e não enxergava
 * o "E-mail alternativo". Agora Painel, site e Dashboard usam a mesma conta (Dados.js).
 * Roda pelo menu, a cada 10 min (ativarAutomacoes) e ao vincular formulários.
 */
function montarPainel() {
  const ss = SpreadsheetApp.getActive();
  const lock = LockService.getDocumentLock() || LockService.getScriptLock();
  if (!lock.tryLock(1000)) return; // outro processo já está montando
  try {
    try { vincular_(); } catch (e) { console.warn('vincular: ' + e.message); }
    invalidarOrgs_();
    cacheApagar_('MISSOES');
    const os = orgs_();
    const ms = missoes_();
    ms.forEach(m => invalidarSemana_(m.semana));
    const ent = entregas_(ms.map(m => m.semana));
    const agora = new Date();
    const lib = ms.filter(m => m.abertura <= agora).length;

    const head = [['ID', 'Nome', '% concluído', 'Certificado'].concat(ms.map(m => m.semana))];
    const sub = [['', '', '', ''].concat(ms.map(m => 'até ' + Utilities.formatDate(m.prazo, TZ, 'dd/MM')))];
    const linhas = os.map(o => {
      let feitas = 0;
      const sts = ms.map(m => {
        const ok = entregou_(o, ent[m.semana]);
        if (ok && m.abertura <= agora) feitas++;
        return ok ? '✅' : agora < m.abertura ? '🔒' : agora >= m.prazo ? '❌' : '⏳';
      });
      const pct = lib ? feitas / lib : 0;
      return [o.idBruto, o.nome, pct, pct >= 0.75 ? 'APTO' : 'Abaixo de 75%'].concat(sts);
    });

    const p = ss.getSheetByName(ABA_PAINEL) || ss.insertSheet(ABA_PAINEL, 0);
    const larg = head[0].length;
    const tudo = head.concat(sub, linhas);
    if (p.getMaxColumns() < larg) p.insertColumnsAfter(p.getMaxColumns(), larg - p.getMaxColumns());
    if (p.getMaxRows() < tudo.length) p.insertRowsAfter(p.getMaxRows(), tudo.length - p.getMaxRows());
    // limpa só o que sobrar (sem apagar a aba inteira, para não piscar)
    if (p.getLastRow() > tudo.length) p.getRange(tudo.length + 1, 1, p.getLastRow() - tudo.length, p.getMaxColumns()).clearContent();
    if (p.getLastColumn() > larg) p.getRange(1, larg + 1, p.getMaxRows(), p.getLastColumn() - larg).clearContent();
    p.getRange(1, 1, tudo.length, larg).setValues(tudo);
    p.getRange('C:C').setNumberFormat('0%');
    p.getRange('1:2').setFontWeight('bold');
    p.getRange(1, 3, tudo.length, Math.max(2, larg - 2)).setHorizontalAlignment('center');
    p.setFrozenRows(2);
    p.setFrozenColumns(2);
    p.getRange('A2').setValue('Atualizado ' + Utilities.formatDate(agora, TZ, 'dd/MM HH:mm')).setFontWeight('normal').setFontColor('#5B7473');
    // deixa pronto o que a página inicial usa, para nenhum visitante pegar o cache vazio
    try { cacheApagar_('REGIOES'); getRegioes(); const a = missaoAberta_(ms, agora); if (a) estruturaMissao_(a); } catch (e) { console.warn('aquecer cache: ' + e.message); }
  } finally {
    lock.releaseLock();
  }
}

function vincularFormularios() {
  vincular_();
  montarPainel();
}

/**
 * Acha a aba de respostas da missão. Se ela não se chama "S02" mas está ligada ao formulário
 * da missão (ex.: "Respostas ao formulário 3"), renomeia para "S02". Devolve null se não achar.
 */
function idForm_(link) { const m = String(link || '').match(/\/forms\/d\/([\w-]{20,})/); return m ? m[1] : String(link || '').trim(); }

/** Semanas cujo link aponta para o mesmo formulário de outra semana anterior: { S02: 'S01' }. */
function formsRepetidos_(linhas) {
  const dono = {}, rep = {};
  linhas.forEach(r => { const sem = String(r[0] || '').trim(), id = idForm_(r[4]); if (!sem || !r[4]) return; if (dono[id]) rep[sem] = dono[id]; else dono[id] = sem; });
  return rep;
}

function abaDaMissao_(ss, semana, link) {
  semana = String(semana).trim();
  const sh = ss.getSheetByName(semana);
  if (sh) return sh;
  // aba com espaço sobrando no nome ("S02 "): corrige o nome
  const quase = ss.getSheets().find(s => s.getName().trim().toUpperCase() === semana.toUpperCase());
  if (quase) { quase.setName(semana); invalidarSemana_(semana); CacheService.getScriptCache().remove('COLE_' + semana); return quase; }
  if (!link) return null;
  try {
    const mis = ss.getSheetByName(ABA_MIS);
    const linhas = mis.getLastRow() < 2 ? [] : mis.getRange(2, 1, mis.getLastRow() - 1, 5).getValues();
    if (formsRepetidos_(linhas)[semana]) return null; // formulário de outra semana: nunca pega a aba dela
    const outras = {}; linhas.forEach(r => { const x = String(r[0] || '').trim(); if (x && x !== semana) outras[x] = 1; });
    const fid = FormApp.openByUrl(String(link).trim()).getId();
    const achada = ss.getSheets().find(s => { if (outras[s.getName()]) return false; try { return s.getFormUrl() && FormApp.openByUrl(s.getFormUrl()).getId() === fid; } catch (e) { return false; } });
    if (achada) { achada.setName(semana); invalidarSemana_(semana); CacheService.getScriptCache().remove('COLE_' + semana); return achada; }
  } catch (e) { console.warn('abaDaMissao_ ' + semana + ': ' + e.message); }
  return null;
}

/**
 * Liga os formulários novos da aba Missões. Roda pelo menu 2 e sozinho a cada 10 min (dentro do montarPainel),
 * então basta colar o link do formulário na aba Missões.
 */
function vincular_() {
  const ss = SpreadsheetApp.getActive();
  const mis = ss.getSheetByName(ABA_MIS);
  if (mis.getLastRow() < 2) return;
  const dados = mis.getRange(2, 1, mis.getLastRow() - 1, 6).getValues();
  let mudou = false;
  const rep = formsRepetidos_(dados);

  dados.forEach((r, i) => {
    const [semana, , abertura, prazo, link, status] = r;
    if (!semana || !link) return;
    if (rep[String(semana).trim()]) {
      const msg = 'Erro: este é o formulário da ' + rep[String(semana).trim()] + '. Cada missão precisa de um formulário próprio.';
      if (status !== msg) { mis.getRange(i + 2, 6).setValue(msg); mudou = true; }
      return;
    }
    if (String(status).startsWith('OK')) {
      // já vinculado: só confere se a aba de respostas tem o nome da semana
      if (!ss.getSheetByName(String(semana).trim()) && abaDaMissao_(ss, semana, link)) { mis.getRange(i + 2, 6).setValue('OK'); mudou = true; }
      return;
    }
    mudou = true;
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

  if (!mudou) return;
  cacheApagar_('MISSOES');
  dados.forEach(r => { if (r[0]) cacheApagar_('FORM_' + String(r[0]).trim()); });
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

/* ==================== CADASTRO DE ORGANIZADORES ==================== */

const COLS_ORG = ['ID', 'Nome', 'E-mail', 'WhatsApp', 'Faculdade', 'UF', 'Região', '% concluído', 'E-mail alternativo', 'ID Even3', 'Faculdade (padronizada)'];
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
  if (!e || !e.range) return;
  const nome = e.range.getSheet().getName();
  if (nome === ABA_ORG && e.range.getRow() > 1) { gerarIdsFaltantes(); invalidarOrgs_(); }
  if (nome === ABA_MIS) cacheApagar_('MISSOES');
}



/* ==================== DASHBOARD (Felipe e Lucas) ==================== */

const ABA_DASH = 'Dashboard';

/** Recalcula a aba Dashboard. Roda pelo menu e sozinho a cada 30 min. */
function montarDashboard() {
  const ss = SpreadsheetApp.getActive();
  invalidarOrgs_();
  const orgs = orgs_().map(o => ({ id: o.id, nome: o.nome, emails: o.emails, whats: o.whats, fac: o.facPad, reg: o.regiao || 'Sem região' }));
  if (!orgs.length) return;

  const agora = new Date();
  const lib = missoes_().filter(m => m.abertura <= agora);
  const ent = entregas_(lib.map(m => m.semana));
  orgs.forEach(o => {
    o.flags = lib.map(m => o.emails.some(e => ent[m.semana][e]));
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
function ativarDashboardAutomatico() { ativarAutomacoes(); }

/**
 * Liga (ou religa) todas as automações. Rode uma vez pelo menu.
 *  - Painel a cada 10 min · Dashboard e Questionários a cada 30 min
 *  - resposta nova pelo Google Forms derruba o cache da semana na hora (o site mostra ✅ sem esperar)
 */
function ativarAutomacoes() {
  const ss = SpreadsheetApp.getActive();
  const nomes = ['montarDashboard', 'montarPainel', 'atualizarRelatorios', 'aoEnviarFormulario'];
  ScriptApp.getProjectTriggers().filter(t => nomes.indexOf(t.getHandlerFunction()) >= 0).forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('montarPainel').timeBased().everyMinutes(10).create();
  ScriptApp.newTrigger('atualizarRelatorios').timeBased().everyMinutes(30).create();
  ScriptApp.newTrigger('aoEnviarFormulario').forSpreadsheet(ss).onFormSubmit().create();
  montarPainel();
  atualizarRelatorios();
}

/** Dashboard + Questionários (gatilho de 30 min). */
function atualizarRelatorios() {
  montarDashboard();
  montarQuestionarios();
}
