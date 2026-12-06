/* ==================== TESTES ==================== */

const ID_PLANILHA_OFICIAL = '1vMybx-Dwmk-309bZdYyAXAITKPKxHok6JzqMDHAcUN4';
const SEMANA_TESTE = 'TESTE';
const NOME_FORM_TESTE = 'Missão TESTE — ConnextMED (apagar depois)';

/**
 * Rode esta pelo editor (Executar) para conceder a permissão do Google Drive.
 * A tela de autorização precisa mostrar a caixa do Google Drive: marque-a.
 */
function autorizarDrive() {
  const pasta = pastaPrints_();
  Logger.log('Drive OK. Pasta dos prints: ' + pasta.getName() + ' · ' + pasta.getUrl());
  return pasta.getUrl();
}

/* ---------- testes de funcionamento no site real (/dev) ---------- */

/**
 * Cria, na planilha oficial, o material de teste do roteiro (apague depois com removerDadosTeste):
 *  - 3 organizadores com "TESTE" no nome (2 com nome parecido, para testar a lista da busca);
 *  - a missão "TESTE" aberta por 7 dias, com formulário próprio: 2 uploads, 1 Sim/Não, 1 caixa de seleção,
 *    1 texto e 1 autorização de contato (cópia do formulário da S01, para herdar o upload).
 */
function criarDadosTeste() {
  const ss = SpreadsheetApp.getActive();
  const props = PropertiesService.getScriptProperties();

  // organizadores
  const org = ss.getSheetByName(ABA_ORG);
  const nomes = orgs_().map(o => o.nome);
  const pessoas = [
    ['TESTE Maria Silva', 'teste.maria@connextmed.invalid', '62900000001', 'Faculdade Teste A', 'GO'],
    ['TESTE Maria Silva Souza', 'teste.mariasouza@connextmed.invalid', '11900000002', 'Faculdade Teste B', 'SP'],
    ['TESTE João Pereira', 'teste.joao@connextmed.invalid', '71900000003', 'Faculdade Teste C', 'BA']
  ].filter(p => nomes.indexOf(p[0]) < 0);
  if (pessoas.length) {
    const ini = ultimaLinhaOrg_(org) + 1;
    org.getRange(ini, 4, pessoas.length, 1).setNumberFormat('@');
    org.getRange(ini, 2, pessoas.length, 6).setValues(pessoas.map(p => [p[0], p[1], p[2], p[3], p[4], UF_REGIAO[p[4]]]));
    gerarIdsFaltantes();
  }
  invalidarOrgs_();

  // formulário de teste (cópia do da S01, que já tem a pergunta de upload)
  const ms = missoes_();
  if (ms.some(m => m.semana === SEMANA_TESTE)) { Logger.log('A missão TESTE já existe.'); return; }
  const s01 = ms.find(m => m.link);
  if (!s01) throw new Error('Preciso de uma missão com formulário (ex.: S01) para copiar o upload.');
  // apaga cópias que sobraram de uma tentativa anterior que deu erro no meio
  const sobras = DriveApp.getFilesByName(NOME_FORM_TESTE);
  while (sobras.hasNext()) sobras.next().setTrashed(true);
  const copia = DriveApp.getFileById(FormApp.openByUrl(s01.link).getId()).makeCopy(NOME_FORM_TESTE);
  const form = FormApp.openById(copia.getId());
  form.setTitle('Missão TESTE — ConnextMED').setDescription('Missão de teste do site. Siga o @connextmed, reposte o post nos stories com a marcação e mande os dois prints.');
  // O Apps Script não consegue criar nem duplicar pergunta de upload: a 2ª é adicionada à mão (ver o registro).
  form.addMultipleChoiceItem().setTitle('Você gostaria de participar do sorteio de um estetoscópio?').setChoiceValues(['Sim', 'Não']).setRequired(true);
  form.addCheckboxItem().setTitle('Em quais redes você divulgou?').setChoiceValues(['Instagram', 'WhatsApp', 'TikTok']).showOtherOption(true);
  form.addParagraphTextItem().setTitle('Conte em uma frase como foi a missão').setRequired(false);
  form.addMultipleChoiceItem().setTitle('Autorizo o ConnextMED a me enviar pelo WhatsApp a oportunidade de participar do sorteio do parceiro (teste).').setChoiceValues(['Sim, autorizo', 'Não autorizo']).setRequired(true);
  props.setProperty('FORM_TESTE', form.getId());

  const mis = ss.getSheetByName(ABA_MIS);
  const agora = new Date();
  mis.appendRow([SEMANA_TESTE, 'Missão de teste do site (apagar depois)', new Date(agora.getTime() - 60000), new Date(agora.getTime() + 7 * 864e5), form.getEditUrl(), '']);
  mis.getRange(mis.getLastRow(), 3, 1, 2).setNumberFormat('dd/MM/yyyy HH:mm');
  cacheApagar_('MISSOES');
  vincularFormularios();
  Logger.log('Pronto. WhatsApp dos testes: 62900000001 (Maria Silva), 11900000002 (Maria Silva Souza), 71900000003 (João Pereira).');
  Logger.log('Falta 1 coisa à mão: abra o formulário e duplique a pergunta de upload (ícone de copiar), renomeando para "Print do story com a marcação @connextmed". Depois rode atualizarMissoesNoSite. Formulário: ' + form.getEditUrl());
}

/** Apaga tudo que criarDadosTeste criou: organizadores "TESTE …", missão TESTE, aba TESTE, formulário e prints de teste. */
function removerDadosTeste() {
  const ss = SpreadsheetApp.getActive();
  const props = PropertiesService.getScriptProperties();
  const org = ss.getSheetByName(ABA_ORG);
  const ult = ultimaLinhaOrg_(org);
  if (ult >= 2) {
    const nomes = org.getRange(2, 2, ult - 1, 1).getValues();
    for (let i = nomes.length - 1; i >= 0; i--) if (/^TESTE /.test(String(nomes[i][0]))) org.deleteRow(i + 2);
  }
  const mis = ss.getSheetByName(ABA_MIS);
  if (mis.getLastRow() >= 2) {
    const sem = mis.getRange(2, 1, mis.getLastRow() - 1, 1).getValues();
    for (let i = sem.length - 1; i >= 0; i--) if (String(sem[i][0]).trim() === SEMANA_TESTE) mis.deleteRow(i + 2);
  }
  const fid = props.getProperty('FORM_TESTE');
  if (fid) {
    try { const f = FormApp.openById(fid); f.removeDestination(); DriveApp.getFileById(fid).setTrashed(true); } catch (e) {}
    props.deleteProperty('FORM_TESTE');
  }
  const aba = ss.getSheetByName(SEMANA_TESTE);
  if (aba) ss.deleteSheet(aba);
  const pasta = props.getProperty('PASTA_' + SEMANA_TESTE);
  if (pasta) { try { DriveApp.getFolderById(pasta).setTrashed(true); } catch (e) {} props.deleteProperty('PASTA_' + SEMANA_TESTE); }
  invalidarOrgs_(); cacheApagar_('MISSOES'); invalidarSemana_(SEMANA_TESTE); cacheApagar_('FORM_' + SEMANA_TESTE);
  montarPainel();
  Logger.log('Dados de teste removidos.');
}

/* ---------- teste de carga (SÓ numa cópia da planilha) ---------- */

/**
 * Faça uma cópia da planilha (Arquivo › Fazer uma cópia) e rode esta função NA CÓPIA.
 * Ela substitui os organizadores da cópia por 2.000 fictícios, cria 10 semanas de respostas
 * fictícias (C01…C10, a última aberta) e mede o tempo de buscar, getPainel, getRegioes e enviarMissao.
 * Resultado na aba "Teste de carga".
 */
function testeDeCarga() {
  const ss = SpreadsheetApp.getActive();
  if (ss.getId() === ID_PLANILHA_OFICIAL) throw new Error('Não rode o teste de carga na planilha oficial. Faça uma cópia e rode nela.');
  const N = 2000, SEM = 10;
  const ufs = Object.keys(UF_REGIAO);
  const nomes = ['Ana', 'Bruno', 'Carla', 'Diego', 'Eduarda', 'Felipe', 'Gabriela', 'Heitor', 'Isabela', 'João', 'Larissa', 'Mateus', 'Natália', 'Otávio', 'Paula', 'Rafael', 'Sofia', 'Thiago', 'Vitória', 'Yasmin'];
  const sobren = ['Silva', 'Souza', 'Oliveira', 'Santos', 'Pereira', 'Lima', 'Costa', 'Ribeiro', 'Almeida', 'Carvalho', 'Gomes', 'Martins', 'Rocha', 'Barbosa', 'Freitas'];

  // organizadores
  const org = ss.getSheetByName(ABA_ORG);
  if (org.getMaxRows() > 1) org.getRange(2, 1, org.getMaxRows() - 1, org.getMaxColumns()).clearContent();
  if (org.getMaxRows() < N + 1) org.insertRowsAfter(org.getMaxRows(), N + 1 - org.getMaxRows());
  const linhas = [];
  for (let i = 1; i <= N; i++) {
    const uf = ufs[i % ufs.length];
    linhas.push(['ORG-' + String(i).padStart(4, '0'), nomes[i % 20] + ' ' + sobren[(i * 7) % 15] + ' ' + sobren[(i * 3) % 15] + ' ' + i,
      'carga' + i + '@teste.invalid', '629' + String(10000000 + i), 'Faculdade ' + (i % 120), uf, UF_REGIAO[uf]]);
  }
  org.getRange(2, 4, N, 1).setNumberFormat('@');
  org.getRange(2, 1, N, 7).setValues(linhas);
  prepararOrganizadores();

  // missões e respostas
  const mis = ss.getSheetByName(ABA_MIS);
  if (mis.getLastRow() > 1) mis.getRange(2, 1, mis.getLastRow() - 1, mis.getLastColumn()).clearContent();
  const agora = Date.now(), dia = 864e5;
  const cab = ['Carimbo de data/hora', 'Endereço de e-mail', 'Print da missão', 'Nome completo', 'Faculdade', 'WhatsApp (com DDD)'];
  for (let s = 1; s <= SEM; s++) {
    const nome = 'C' + String(s).padStart(2, '0');
    const ab = new Date(agora - (SEM - s + 1) * 7 * dia + dia), pz = new Date(ab.getTime() + 7 * dia);
    mis.getRange(s + 1, 1, 1, 6).setValues([[nome, 'Missão de carga ' + s, ab, pz, '', 'OK']]);
    const sh = ss.getSheetByName(nome) || ss.insertSheet(nome);
    sh.clear();
    const resp = [cab];
    linhas.forEach((l, i) => { if (s < SEM && (i * 13 + s * 7) % 10 < 7) resp.push([ab, l[2], 'https://drive.google.com/open?id=x', l[1], l[4], l[3]]); });
    if (sh.getMaxRows() < resp.length) sh.insertRowsAfter(sh.getMaxRows(), resp.length - sh.getMaxRows());
    sh.getRange(1, 1, resp.length, cab.length).setValues(resp);
  }
  SpreadsheetApp.flush();
  CacheService.getScriptCache().removeAll(['ORGS#n', 'MISSOES#n', 'REGIOES#n'].concat(Array.from({ length: SEM }, (_, s) => 'ENT_C' + String(s + 1).padStart(2, '0') + '#n')));

  // prints de teste numa pasta separada, para não misturar com a pasta oficial
  const pastaCarga = DriveApp.createFolder('ConnextMED · TESTE DE CARGA (pode apagar)');
  PropertiesService.getScriptProperties().setProperty('PASTA_PRINTS', pastaCarga.getId());
  PropertiesService.getScriptProperties().deleteProperty('PASTA_C' + String(SEM).padStart(2, '0'));

  const res = [['Função', 'Cache', 'Tempo (ms)', 'Observação']];
  const medir = (nome, cache, fn, obs) => { const t = Date.now(); let o = obs || ''; try { const r = fn(); if (!obs && Array.isArray(r)) o = r.length + ' resultados'; } catch (e) { o = 'ERRO: ' + e.message; } res.push([nome, cache, Date.now() - t, o]); };

  medir('buscar("ana silva")', 'frio', () => buscar('ana silva'));
  medir('buscar("ana silva")', 'quente', () => buscar('ana silva'));
  medir('getPainel(ORG-1234)', 'quente (orgs)', () => getPainel('ORG-1234'), 'entregas lidas do zero');
  medir('getPainel(ORG-1500)', 'quente', () => getPainel('ORG-1500'));
  medir('getRegioes()', 'frio', () => getRegioes());
  medir('getRegioes()', 'quente', () => getRegioes());
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
  [1, 2, 3, 4, 5].forEach(k => {
    const l = linhas[k * 37];
    const est = estruturaMissao_(missaoAberta_());
    const arq = {}; est.itens.filter(i => i.tipo === 'FILE_UPLOAD').forEach(i => arq[i.id] = [{ nome: 'p.png', mime: 'image/png', b64: png }]);
    const respostas = {}; est.itens.forEach(i => { if (i.padrao === 'nome') respostas[i.id] = l[1]; if (i.padrao === 'faculdade') respostas[i.id] = l[4]; });
    medir('enviarMissao #' + k, 'quente', () => enviarMissao({ id: l[0], semana: 'C' + SEM, whats: l[3], respostas: respostas, arquivos: arq }), '1 print, grava + devolve painel');
  });
  medir('montarPainel()', '-', () => montarPainel(), N + ' × ' + SEM + ' semanas');
  medir('montarDashboard()', '-', () => montarDashboard());

  const out = ss.getSheetByName('Teste de carga') || ss.insertSheet('Teste de carga');
  out.clear();
  out.getRange(1, 1, res.length, 4).setValues(res);
  out.getRange(1, 1, 1, 4).setFontWeight('bold');
  out.appendRow(['Rodado em ' + Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm') + ' · ' + N + ' organizadores · ' + SEM + ' semanas']);
  Logger.log(res.map(r => r.join(' | ')).join('\n'));
}
