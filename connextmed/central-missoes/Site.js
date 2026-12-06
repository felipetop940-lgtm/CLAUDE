/* ==================== SITE (app da web) ==================== */

const TZ = 'America/Sao_Paulo';
const MAX_BYTES_ARQUIVO = 1024 * 1024;   // 1 MB por arquivo (depois da compressão feita no navegador)
const MAX_ARQUIVOS_ITEM = 5;
const MAX_TEXTO = 3000;
const TIPOS_ARQUIVO = /^(image\/|application\/pdf$)/;
const MIN_REGIAO = 5;                    // região com menos que isso mostra "dados insuficientes"

function doGet() {
  const t = HtmlService.createTemplateFromFile('Index');
  t.boot = dadosIniciais_();
  return t.evaluate()
    .setTitle('Central de Missões · ConnextMED')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * Topo, mapa e missão da semana já vão dentro da página (tudo do cache).
 * Assim cada visita gasta 1 execução em vez de 4, o que alivia o limite de execuções simultâneas.
 */
function dadosIniciais_() {
  const b = {};
  try { b.meta = getMeta(); } catch (e) { console.warn('boot meta: ' + e.message); }
  try { b.regioes = getRegioes(); } catch (e) { console.warn('boot regioes: ' + e.message); }
  try { if (b.meta && b.meta.atual) b.missao = getMissao(b.meta.atual.semana); } catch (e) { console.warn('boot missao: ' + e.message); }
  return JSON.stringify(b).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}

function include(nome) {
  return HtmlService.createHtmlOutputFromFile(nome).getContent();
}

function normalizar_(s) {
  return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

function dia_(d) { return Utilities.formatDate(d, TZ, 'dd/MM'); }
function diaHora_(d) { return Utilities.formatDate(d, TZ, "dd/MM 'às' HH'h'mm"); }

/** Compatibilidade com o código antigo (Dashboard etc.). */
function lerMissoes_() { return missoes_(); }

/* ---------- topo do site ---------- */

function getMeta() {
  const ms = missoes_();
  const agora = new Date();
  const atual = missaoAberta_(ms, agora);
  return {
    total: ms.length,
    liberadas: ms.filter(m => m.abertura <= agora).length,
    atual: atual ? { semana: atual.semana, missao: atual.missao, prazo: diaHora_(atual.prazo), prazoCurto: dia_(atual.prazo) } : null,
    proximas: ms.filter(m => m.abertura > agora).slice(0, 4).map(m => ({ semana: m.semana, abre: dia_(m.abertura), prazo: diaHora_(m.prazo) }))
  };
}

/* ---------- busca e painel ---------- */

/** Busca por nome: mínimo 3 letras, sem acento, todas as palavras em qualquer ordem. Aceita o ID exato. */
function buscar(q) {
  const n = normalizar_(q).replace(/\s+/g, ' ');
  if (n.length < 3) return [];
  const partes = n.split(' ');
  return orgs_()
    .filter(o => { const nm = normalizar_(o.nome); return normalizar_(o.id) === n || partes.every(p => nm.includes(p)); })
    .slice(0, 10)
    .map(o => ({ id: o.id, nome: o.nome, faculdade: o.faculdade }));
}

function orgPorId_(id) {
  const org = orgs_().find(o => o.id === String(id || '').trim());
  if (!org) throw new Error('Cadastro não encontrado. Busque seu nome de novo.');
  return org;
}

function getPainel(id) {
  const org = orgPorId_(id);
  const ms = missoes_();
  const ent = entregas_(ms.map(m => m.semana));
  const agora = new Date();
  let feitas = 0, liberadas = 0, atual = null;
  const semanas = ms.map(m => {
    const entregue = entregou_(org, ent[m.semana]);
    const liberada = agora >= m.abertura;
    if (liberada) liberadas++;
    if (entregue && liberada) feitas++;
    let status, quando;
    if (entregue) { status = 'entregue'; quando = 'Prazo ' + dia_(m.prazo); }
    else if (!liberada) { status = 'embreve'; quando = 'Libera ' + dia_(m.abertura); }
    else if (agora < m.prazo) { status = 'aberta'; quando = 'Fecha ' + dia_(m.prazo); }
    else { status = 'perdida'; quando = 'Fechou ' + dia_(m.prazo); }
    if (liberada && agora < m.prazo) atual = { semana: m.semana, missao: m.missao, prazo: diaHora_(m.prazo), entregue: entregue };
    return { semana: m.semana, missao: liberada ? m.missao : 'Missão liberada em ' + dia_(m.abertura), status: status, quando: quando };
  });
  const pct = liberadas ? Math.round(feitas / liberadas * 100) : 0;
  const restantes = ms.length - liberadas;
  const maxFinal = ms.length ? Math.round((feitas + (atual && !atual.entregue ? 1 : 0) + restantes) / ms.length * 100) : 0;
  return { id: org.id, nome: org.nome, faculdade: org.faculdade, regiao: org.regiao, pct: pct, feitas: feitas, liberadas: liberadas, total: ms.length, maxFinal: maxFinal, semanas: semanas, atual: atual };
}

/* ---------- missão dinâmica (lida do Google Forms) ---------- */

/** Identifica as 3 perguntas padrão pelo título. */
function padraoDe_(titulo) {
  const t = normalizar_(titulo);
  if (t === 'nome completo' || t === 'nome') return 'nome';
  if (t.startsWith('faculdade')) return 'faculdade';
  if (t.startsWith('whatsapp') || t.startsWith('seu whatsapp') || t === 'telefone' || t === 'celular') return 'whats'; // "Autorizo ... WhatsApp" NÃO é o campo
  return '';
}

/** Missão sem formulário (aba criada à mão): só nome, faculdade, WhatsApp e 1 print. */
function estruturaPadrao_(m) {
  return {
    semana: m.semana, titulo: m.missao, descricao: '', linkForm: '', semForm: true,
    itens: [
      { id: 'p_nome', tipo: 'TEXT', titulo: 'Nome completo', obrigatorio: true, padrao: 'nome' },
      { id: 'p_fac', tipo: 'TEXT', titulo: 'Faculdade', obrigatorio: true, padrao: 'faculdade' },
      { id: 'p_whats', tipo: 'TEXT', titulo: 'WhatsApp (com DDD)', obrigatorio: true, padrao: 'whats' },
      { id: 'p_print', tipo: 'FILE_UPLOAD', titulo: 'Print da missão', obrigatorio: true }
    ]
  };
}

function lerFormulario_(m) {
  if (!m.link) return estruturaPadrao_(m);
  const form = FormApp.openByUrl(m.link);
  const T = FormApp.ItemType;
  const itens = [];
  form.getItems().forEach(it => {
    const tipo = String(it.getType());
    const base = { id: String(it.getId()), tipo: tipo, titulo: it.getTitle() || '', ajuda: it.getHelpText() || '', obrigatorio: false };
    let x = null;
    switch (it.getType()) {
      case T.TEXT: x = it.asTextItem(); break;
      case T.PARAGRAPH_TEXT: x = it.asParagraphTextItem(); break;
      case T.MULTIPLE_CHOICE: x = it.asMultipleChoiceItem(); base.opcoes = x.getChoices().map(c => c.getValue()); base.outro = x.hasOtherOption(); break;
      case T.CHECKBOX: x = it.asCheckboxItem(); base.opcoes = x.getChoices().map(c => c.getValue()); base.outro = x.hasOtherOption(); break;
      case T.LIST: x = it.asListItem(); base.opcoes = x.getChoices().map(c => c.getValue()); break;
      case T.SCALE: x = it.asScaleItem(); base.min = x.getLowerBound(); base.max = x.getUpperBound(); base.rotMin = x.getLeftLabel(); base.rotMax = x.getRightLabel(); break;
      case T.DATE: x = it.asDateItem(); break;
      case T.TIME: x = it.asTimeItem(); break;
      case T.FILE_UPLOAD: base.obrigatorio = true; break; // o FormApp não expõe "obrigatório" do upload: tratamos como obrigatório (é a prova)
      case T.SECTION_HEADER: base.tipo = 'SECTION_HEADER'; break;
      case T.PAGE_BREAK: return;
      case T.IMAGE: case T.VIDEO: return;
      default: base.tipo = 'OUTRO'; // grade etc.: vira campo de texto no site
    }
    if (x && x.isRequired) base.obrigatorio = x.isRequired();
    base.padrao = padraoDe_(base.titulo);
    itens.push(base);
  });
  let link = '';
  try { link = form.getPublishedUrl(); } catch (e) {}
  return { semana: m.semana, titulo: form.getTitle() || m.missao, missao: m.missao, descricao: form.getDescription() || '', linkForm: link, itens: itens };
}

function estruturaMissao_(m) {
  const k = 'FORM_' + m.semana;
  let e = cacheLer_(k);
  if (!e) { e = lerFormulario_(m); cacheGravar_(k, e, TTL_FORM); }
  return e;
}

/**
 * Menu 11. Depois de editar um formulário já vinculado, faz o site ler as perguntas de novo na hora
 * (sem isso, a mudança aparece sozinha em até 10 min).
 */
function atualizarMissoesNoSite() {
  cacheApagar_('MISSOES');
  missoes_().forEach(m => cacheApagar_('FORM_' + m.semana));
  try { SpreadsheetApp.getActive().toast('O site já mostra as perguntas novas.', 'Missões atualizadas'); } catch (e) {}
}

/** Estrutura da missão aberta (para o site montar a tela). */
function getMissao(semana) {
  const m = missaoAberta_();
  if (!m || (semana && m.semana !== semana)) return null;
  const e = estruturaMissao_(m);
  return Object.assign({}, e, { missao: m.missao, prazo: diaHora_(m.prazo), limites: { bytes: MAX_BYTES_ARQUIVO, arquivos: MAX_ARQUIVOS_ITEM } });
}

/* ---------- envio ---------- */

function conferirIdentidade_(id, whats) {
  const org = orgPorId_(id);
  const w = String(whats || '').replace(/\D/g, '');
  if (w.length < 10) throw new Error('Informe seu WhatsApp com DDD.');
  if (org.whats && w.slice(-8) !== org.whats.slice(-8)) throw new Error('O WhatsApp não confere com o seu cadastro. Use o mesmo número que você informou na inscrição.');
  return org;
}

function missaoParaEnvio_(semana) {
  const m = missaoAberta_();
  if (!m) throw new Error('O prazo desta missão foi encerrado.');
  if (semana && m.semana !== semana) throw new Error('A missão mudou enquanto você preenchia. Recarregue a página.');
  return m;
}

function pastaPrints_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('PASTA_PRINTS');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  const pasta = DriveApp.createFolder('ConnextMED · Prints das missões (site)');
  props.setProperty('PASTA_PRINTS', pasta.getId());
  return pasta;
}

function pastaSemana_(semana) {
  const props = PropertiesService.getScriptProperties();
  const k = 'PASTA_' + semana;
  const id = props.getProperty(k);
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  const mae = pastaPrints_();
  const it = mae.getFoldersByName(semana);
  const p = it.hasNext() ? it.next() : mae.createFolder(semana);
  props.setProperty(k, p.getId());
  return p;
}

function limparNome_(s) { return normalizar_(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'arquivo'; }

function salvarArquivo_(m, org, item, arq, n) {
  if (!arq || !arq.b64) throw new Error('Arquivo vazio em "' + item.titulo + '".');
  const mime = String(arq.mime || '');
  if (!TIPOS_ARQUIVO.test(mime)) throw new Error('Em "' + item.titulo + '", envie imagem (print) ou PDF.');
  const bytes = Utilities.base64Decode(arq.b64);
  if (bytes.length > MAX_BYTES_ARQUIVO) throw new Error('Um arquivo de "' + item.titulo + '" passa de 1 MB. Envie uma imagem menor.');
  const ext = mime === 'application/pdf' ? 'pdf' : (mime.split('/')[1] || 'jpg').replace('jpeg', 'jpg');
  const nome = m.semana + '_' + org.id + '_' + limparNome_(item.titulo) + '_' + n + '_' + Date.now() + '.' + ext;
  const blob = Utilities.newBlob(bytes, mime, nome);
  const props = PropertiesService.getScriptProperties();
  let pid = props.getProperty('PASTA_' + m.semana);
  if (typeof Drive !== 'undefined' && pid) {
    try { return Drive.Files.create({ name: nome, parents: [pid], mimeType: mime }, blob, { fields: 'id' }).id; }
    catch (e) { props.deleteProperty('PASTA_' + m.semana); } // pasta apagada: recria abaixo
  }
  return pastaSemana_(m.semana).createFile(blob).getId();
}

/** Envio grande: o site manda os arquivos um a um antes de gravar a resposta. */
function enviarArquivo(p) {
  const org = conferirIdentidade_(p.id, p.whats);
  const m = missaoParaEnvio_(p.semana);
  const item = estruturaMissao_(m).itens.find(i => i.id === String(p.itemId) && i.tipo === 'FILE_UPLOAD');
  if (!item) throw new Error('Pergunta de arquivo não encontrada. Recarregue a página.');
  if (entregou_(org, entregas_([m.semana])[m.semana])) throw new Error('Você já entregou a missão desta semana.');
  return { fileId: salvarArquivo_(m, org, item, p.arquivo, p.n || 1) };
}

function linkDrive_(id) { return 'https://drive.google.com/open?id=' + id; }

/** Confere um arquivo enviado antes (enviarArquivo): precisa estar na pasta da semana e ser desta pessoa. */
function conferirArquivoPrevio_(m, org, fileId) {
  const f = DriveApp.getFileById(String(fileId));
  if (!f.getName().startsWith(m.semana + '_' + org.id + '_')) throw new Error('Arquivo inválido. Envie de novo.');
  return f.getId();
}

/**
 * Envio pelo site.
 * p = { id, semana, whats, respostas: {itemId: valor}, arquivos: {itemId: [{mime, b64, nome} | {fileId}]} }
 */
function enviarMissao(p) {
  p = p || {};
  const org = conferirIdentidade_(p.id, p.whats);
  const m = missaoParaEnvio_(p.semana);
  if (entregou_(org, entregas_([m.semana])[m.semana])) throw new Error('Você já entregou a missão desta semana.');
  const est = estruturaMissao_(m);
  const resp = p.respostas || {}, arqs = p.arquivos || {};
  const valores = {}; // título -> valor a gravar

  // 1. valida tudo antes de salvar qualquer arquivo
  const vazio = v => v == null || (Array.isArray(v) ? v.length === 0 : String(v).trim() === '');
  est.itens.forEach(it => {
    if (it.tipo === 'SECTION_HEADER') return;
    if (it.tipo === 'FILE_UPLOAD') {
      const lista = arqs[it.id] || [];
      if (!Array.isArray(lista)) throw new Error('Arquivos inválidos em "' + it.titulo + '".');
      if (it.obrigatorio && !lista.length) throw new Error('Anexe o arquivo de "' + it.titulo + '".');
      if (lista.length > MAX_ARQUIVOS_ITEM) throw new Error('Em "' + it.titulo + '", envie no máximo ' + MAX_ARQUIVOS_ITEM + ' arquivos.');
      lista.forEach(a => {
        if (a && a.b64 && Math.floor(a.b64.length * 3 / 4) > MAX_BYTES_ARQUIVO + 3) throw new Error('Um arquivo de "' + it.titulo + '" passa de 1 MB. Envie uma imagem menor.');
      });
      return;
    }
    let v = resp[it.id];
    if (it.padrao === 'whats') v = p.whats;
    if (it.obrigatorio && vazio(v)) throw new Error('Responda: "' + it.titulo + '".');
    if (vazio(v)) { valores[it.titulo] = ''; return; }
    if (it.tipo === 'CHECKBOX') {
      if (!Array.isArray(v)) v = [v];
      v = v.map(x => String(x).trim()).filter(String);
      if (v.length > 30) throw new Error('Resposta inválida em "' + it.titulo + '".');
      v.forEach(x => { if (it.opcoes.indexOf(x) < 0 && !(it.outro && x.length <= 300)) throw new Error('Opção inválida em "' + it.titulo + '".'); });
      valores[it.titulo] = v.join(', ');
    } else if (it.tipo === 'MULTIPLE_CHOICE' || it.tipo === 'LIST') {
      v = String(v).trim();
      if (it.opcoes.indexOf(v) < 0 && !(it.outro && v.length <= 300)) throw new Error('Opção inválida em "' + it.titulo + '".');
      valores[it.titulo] = v;
    } else if (it.tipo === 'SCALE') {
      const n = Number(v);
      if (!(n >= it.min && n <= it.max && Math.floor(n) === n)) throw new Error('Escolha um valor de ' + it.min + ' a ' + it.max + ' em "' + it.titulo + '".');
      valores[it.titulo] = n;
    } else {
      v = String(v).trim();
      if (v.length > MAX_TEXTO) throw new Error('Resposta muito longa em "' + it.titulo + '".');
      valores[it.titulo] = v;
    }
  });

  // confere a aba de respostas ANTES de subir os prints (assim não sobra arquivo solto no Drive)
  if (!abaDaMissao_(SpreadsheetApp.getActive(), m.semana, m.link)) throw new Error('A missão ' + m.semana + ' ainda não está ligada à central. Avise a equipe.');

  // 2. salva os arquivos FORA do lock (é a parte lenta)
  est.itens.filter(it => it.tipo === 'FILE_UPLOAD').forEach(it => {
    const ids = (arqs[it.id] || []).map((a, i) => a && a.fileId ? conferirArquivoPrevio_(m, org, a.fileId) : salvarArquivo_(m, org, it, a, i + 1));
    valores[it.titulo] = ids.map(linkDrive_).join(', ');
  });

  // 3. grava a linha DENTRO do lock (curto)
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) throw new Error('Muita gente enviando agora. Tente de novo em 1 minuto.');
  try {
    const sh = abaDaMissao_(SpreadsheetApp.getActive(), m.semana, m.link);
    if (!sh) throw new Error('A missão ' + m.semana + ' ainda não está ligada à central. Avise a equipe.');
    let head = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0].map(String);
    // confere de novo dentro do lock (dois cliques, duas abas abertas). O cache de entregas é atualizado
    // sempre dentro deste lock e derrubado a cada resposta do Forms, então está em dia.
    const iE = colunaEmail_(head);
    if (entregou_(org, entregas_([m.semana])[m.semana])) throw new Error('Você já entregou a missão desta semana.');
    // perguntas sem coluna (o formulário foi editado depois): cria a coluna no fim e registra aviso
    const hn = head.map(normalizar_);
    const faltando = Object.keys(valores).filter(t => hn.indexOf(normalizar_(t)) < 0);
    if (iE < 0) faltando.unshift('Endereço de e-mail');
    if (faltando.length) {
      sh.getRange(1, head.length + 1, 1, faltando.length).setValues([faltando]);
      registrarAviso_(m.semana, 'Coluna criada pelo site porque não existia: ' + faltando.join(' | '));
      head = head.concat(faltando);
    }
    const agora = new Date();
    const linha = head.map((h, i) => {
      const n = normalizar_(h);
      if (n.includes('carimbo') || n === 'timestamp') return agora;
      if (i === colunaEmail_(head)) return org.email;
      const t = Object.keys(valores).find(k => normalizar_(k) === n);
      return t != null ? valores[t] : '';
    });
    sh.appendRow(linha);
    SpreadsheetApp.flush();
    if (faltando.length) invalidarSemana_(m.semana);
    else registrarEntregaNoCache_(m.semana, org.email);
  } finally {
    lock.releaseLock();
  }
  return getPainel(org.id);
}

function registrarAviso_(semana, txt) {
  try {
    const ss = SpreadsheetApp.getActive();
    const sh = ss.getSheetByName('Avisos') || ss.insertSheet('Avisos');
    if (sh.getLastRow() === 0) sh.appendRow(['Quando', 'Semana', 'Aviso']);
    sh.appendRow([new Date(), semana, txt]);
  } catch (e) { console.warn(txt); }
}

/* ---------- mapa por região (só números agregados) ---------- */

const REGIOES = ['Norte', 'Nordeste', 'Centro-Oeste', 'Sudeste', 'Sul'];

function calcularRegioes_() {
  const os = orgs_();
  const ms = missoes_();
  const agora = new Date();
  const lib = ms.filter(m => m.abertura <= agora);
  const ent = entregas_(lib.map(m => m.semana));
  const aberta = missaoAberta_(ms, agora);
  const fechadas = lib.filter(m => m.prazo <= agora).sort((a, b) => a.prazo - b.prazo);
  const ref = aberta || fechadas[fechadas.length - 1] || null;
  const out = { semana: ref ? ref.semana : null, aberta: !!aberta, total: os.length, semRegiao: 0, porDDD: 0, regioes: {} };
  REGIOES.forEach(r => out.regioes[r] = { n: 0, part: 0, soma: 0, aptos: 0 });
  os.forEach(o => {
    const g = out.regioes[o.regiao];
    if (!g) { out.semRegiao++; return; }
    if (o.regiaoPorDDD) out.porDDD++;
    const feitas = lib.filter(m => entregou_(o, ent[m.semana])).length;
    const pct = lib.length ? feitas / lib.length : 0;
    g.n++; g.soma += pct;
    if (pct >= 0.75) g.aptos++;
    if (ref && entregou_(o, ent[ref.semana])) g.part++;
  });
  REGIOES.forEach(r => {
    const g = out.regioes[r];
    out.regioes[r] = g.n < MIN_REGIAO ? { n: g.n, insuficiente: true }
      : { n: g.n, participacao: Math.round(g.part / g.n * 100), media: Math.round(g.soma / g.n * 100), aptos: Math.round(g.aptos / g.n * 100) };
  });
  out.atualizado = Utilities.formatDate(agora, TZ, "dd/MM 'às' HH'h'mm");
  return out;
}

/** Números do mapa, com cache de 10 min. */
function getRegioes() {
  let r = cacheLer_('REGIOES');
  if (!r) { r = calcularRegioes_(); cacheGravar_('REGIOES', r, TTL_REGIOES); }
  return r;
}
