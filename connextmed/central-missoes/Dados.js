/**
 * Camada de dados com cache: organizadores, missões e entregas por semana.
 * Site, Painel e Dashboard leem daqui, então os três contam a entrega do mesmo jeito
 * (e-mail principal OU qualquer e-mail alternativo do organizador).
 */

const TTL_ORGS = 1800;     // 30 min (onEdit, importação e aprovação invalidam antes; o Painel recarrega a cada 10 min)
const TTL_MISSOES = 60;    // 1 min
const TTL_ENTREGAS = 1200; // 20 min (envio pelo site atualiza, resposta do Forms invalida, o Painel recarrega a cada 10 min)
const TTL_FORM = 600;      // 10 min (estrutura do formulário da semana)
const TTL_REGIOES = 600;   // 10 min (mapa)
const PEDACO = 30000;      // caracteres por chave de cache (limite do Google: 100 KB por valor)

const DDD_UF = {
  11:'SP',12:'SP',13:'SP',14:'SP',15:'SP',16:'SP',17:'SP',18:'SP',19:'SP',21:'RJ',22:'RJ',24:'RJ',27:'ES',28:'ES',
  31:'MG',32:'MG',33:'MG',34:'MG',35:'MG',37:'MG',38:'MG',41:'PR',42:'PR',43:'PR',44:'PR',45:'PR',46:'PR',
  47:'SC',48:'SC',49:'SC',51:'RS',53:'RS',54:'RS',55:'RS',61:'DF',62:'GO',64:'GO',63:'TO',65:'MT',66:'MT',67:'MS',
  68:'AC',69:'RO',71:'BA',73:'BA',74:'BA',75:'BA',77:'BA',79:'SE',81:'PE',87:'PE',82:'AL',83:'PB',84:'RN',
  85:'CE',88:'CE',86:'PI',89:'PI',91:'PA',93:'PA',94:'PA',92:'AM',97:'AM',95:'RR',96:'AP',98:'MA',99:'MA'
};

/* ---------- cache em pedaços ---------- */

function cacheLerVarios_(chaves) {
  const c = CacheService.getScriptCache();
  const ns = c.getAll(chaves.map(k => k + '#n'));
  const partes = [];
  chaves.forEach(k => { const n = +ns[k + '#n'] || 0; for (let i = 0; i < n; i++) partes.push(k + '#' + i); });
  const vals = partes.length ? c.getAll(partes) : {};
  const out = {};
  chaves.forEach(k => {
    const n = +ns[k + '#n'] || 0;
    if (!n) return;
    let s = '';
    for (let i = 0; i < n; i++) { const v = vals[k + '#' + i]; if (v == null) return; s += v; }
    try { out[k] = JSON.parse(s); } catch (e) {}
  });
  return out;
}

function cacheLer_(chave) { return cacheLerVarios_([chave])[chave]; }

function cacheGravar_(chave, obj, ttl) {
  const s = JSON.stringify(obj);
  const m = {};
  let n = 0;
  for (let i = 0; i < s.length || n === 0; i += PEDACO) m[chave + '#' + (n++)] = s.slice(i, i + PEDACO);
  try {
    const c = CacheService.getScriptCache();
    c.putAll(m, ttl);
    c.put(chave + '#n', String(n), ttl);
  } catch (e) { console.warn('cache ' + chave + ': ' + e.message); }
}

function cacheApagar_(chave) { try { CacheService.getScriptCache().remove(chave + '#n'); } catch (e) {} }

/* ---------- organizadores ---------- */

function ufPorWhats_(w) {
  let d = String(w || '').replace(/\D/g, '');
  if (d.length >= 12 && d.startsWith('55')) d = d.slice(2);
  if (d.startsWith('0')) d = d.slice(1);
  return d.length >= 10 ? (DDD_UF[+d.slice(0, 2)] || '') : '';
}

/** Lista de organizadores (com cache). Região vem da coluna Região; sem ela, da UF; sem UF, do DDD. */
function orgs_() {
  const c = cacheLer_('ORGS');
  if (c) return c;
  const sh = SpreadsheetApp.getActive().getSheetByName(ABA_ORG);
  const ult = ultimaLinhaOrg_(sh);
  if (ult < 2) return [];
  const larg = sh.getLastColumn();
  const head = sh.getRange(1, 1, 1, larg).getValues()[0].map(normalizar_);
  const col = f => head.findIndex(f);
  const iW = col(h => h.includes('whats')), iF = col(h => h === 'faculdade'), iUF = col(h => h === 'uf'),
        iR = col(h => h === 'regiao'), iAlt = col(h => h.includes('alternativo')), iFP = col(h => h.includes('padronizada'));
  const lista = [];
  sh.getRange(2, 1, ult - 1, larg).getValues().forEach((r, i) => {
    if (!String(r[0]).trim()) return;
    const email = normalizar_(r[2]);
    const alts = iAlt >= 0 ? String(r[iAlt] || '').split(/[,;\s]+/).map(normalizar_).filter(String) : [];
    const whats = iW >= 0 ? String(r[iW] || '').replace(/\D/g, '') : '';
    const uf = iUF >= 0 ? String(r[iUF] || '').trim().toUpperCase() : '';
    let regiao = iR >= 0 ? String(r[iR] || '').trim() : '';
    let regiaoPorDDD = false;
    if (!regiao && UF_REGIAO[uf]) regiao = UF_REGIAO[uf];
    if (!regiao && UF_REGIAO[ufPorWhats_(whats)]) { regiao = UF_REGIAO[ufPorWhats_(whats)]; regiaoPorDDD = true; }
    const fac = iF >= 0 ? String(r[iF] || '').trim() : '';
    lista.push({
      linha: i + 2, idBruto: String(r[0]), id: String(r[0]).trim(), nome: String(r[1] || '').trim(),
      email: email, emails: [email].concat(alts).filter(String), whats: whats, faculdade: fac,
      facPad: (iFP >= 0 && String(r[iFP] || '').trim()) || fac, uf: uf, regiao: regiao, regiaoPorDDD: regiaoPorDDD
    });
  });
  cacheGravar_('ORGS', lista, TTL_ORGS);
  return lista;
}

function invalidarOrgs_() { cacheApagar_('ORGS'); cacheApagar_('REGIOES'); }

/* ---------- missões ---------- */

function missoes_() {
  const c = cacheLer_('MISSOES');
  if (c) return c.map(m => Object.assign(m, { abertura: new Date(m.abertura), prazo: new Date(m.prazo) }));
  const mis = SpreadsheetApp.getActive().getSheetByName(ABA_MIS);
  const lista = mis.getLastRow() < 2 ? [] : mis.getRange(2, 1, mis.getLastRow() - 1, 6).getValues()
    .filter(r => String(r[0]).trim() && r[2] && r[3])
    .map(r => ({ semana: String(r[0]).trim(), missao: String(r[1] || ''), abertura: new Date(r[2]), prazo: new Date(r[3]), link: String(r[4] || '').trim() }));
  cacheGravar_('MISSOES', lista, TTL_MISSOES);
  return lista;
}

/** Missão aberta agora (abertura <= agora < prazo), ou null. */
function missaoAberta_(ms, agora) {
  agora = agora || new Date();
  return (ms || missoes_()).find(m => agora >= m.abertura && agora < m.prazo) || null;
}

/* ---------- entregas ---------- */

function colunaEmail_(head) {
  const h = head.map(normalizar_);
  let i = h.findIndex(x => x === 'endereco de e-mail' || x === 'email address' || x === 'e-mail' || x === 'email');
  if (i < 0) i = h.findIndex(x => x.includes('mail'));
  return i;
}

function lerEmailsSemana_(semana) { return lerEmailsVarias_([semana])[semana] || []; }

/** Índice da coluna de e-mail de cada aba de semana (guardado 6 h; o e-mail do Forms fica sempre no mesmo lugar). */
function colunasEmail_(ss, semanas) {
  const c = CacheService.getScriptCache();
  const salvos = c.getAll(semanas.map(s => 'COLE_' + s));
  const out = {};
  const faltam = semanas.filter(s => { const v = salvos['COLE_' + s]; if (v != null) out[s] = +v; return v == null; });
  if (!faltam.length) return out;
  let cabs = null;
  if (typeof Sheets !== 'undefined') {
    try { // cabeçalhos de todas as abas que faltam numa chamada só
      const r = Sheets.Spreadsheets.Values.batchGet(ss.getId(), { ranges: faltam.map(s => "'" + s.replace(/'/g, "''") + "'!1:1"), majorDimension: 'ROWS' });
      cabs = (r.valueRanges || []).map(vr => (vr.values && vr.values[0]) || []);
    } catch (e) { console.warn('batchGet cabeçalho: ' + e.message); }
  }
  faltam.forEach((s, k) => {
    let head = cabs && cabs[k];
    if (!head) { const sh = ss.getSheetByName(s); const larg = sh.getLastColumn(); head = larg ? sh.getRange(1, 1, 1, larg).getValues()[0] : []; }
    const i = colunaEmail_(head);
    if (i >= 0) c.put('COLE_' + s, String(i), 21600);
    out[s] = i;
  });
  return out;
}

/**
 * Lê a coluna de e-mail de várias semanas numa ÚNICA chamada (API do Planilhas),
 * em vez de 4 ou 5 chamadas por aba. Sem o serviço, cai na leitura aba por aba.
 */
function lerEmailsVarias_(semanas) {
  const ss = SpreadsheetApp.getActive();
  const existe = {};
  ss.getSheets().forEach(sh => existe[sh.getName()] = 1);
  const out = {};
  semanas.forEach(s => out[s] = []);
  const validas = semanas.filter(s => existe[s]);
  if (!validas.length) return out;
  const cols = colunasEmail_(ss, validas);
  const lidas = validas.filter(s => cols[s] >= 0);
  const limpar = lista => { const v = {}; lista.forEach(x => { const e = normalizar_(x); if (e) v[e] = 1; }); return Object.keys(v); };
  if (typeof Sheets !== 'undefined' && lidas.length) {
    try {
      const L = s => colLetra(cols[s] + 1);
      const r = Sheets.Spreadsheets.Values.batchGet(ss.getId(), { ranges: lidas.map(s => "'" + s.replace(/'/g, "''") + "'!" + L(s) + '2:' + L(s)), majorDimension: 'COLUMNS' });
      (r.valueRanges || []).forEach((vr, i) => { out[lidas[i]] = limpar((vr.values && vr.values[0]) || []); });
      return out;
    } catch (e) { console.warn('batchGet falhou, lendo aba por aba: ' + e.message); }
  }
  lidas.forEach(s => {
    const sh = ss.getSheetByName(s);
    const n = sh.getLastRow() - 1;
    out[s] = n > 0 ? limpar(sh.getRange(2, cols[s] + 1, n, 1).getValues().map(r => r[0])) : [];
  });
  return out;
}

/** { semana: {email: 1} } para as semanas pedidas, lendo do cache o que der (as que faltam, numa leitura só). */
function entregas_(semanas) {
  const chaves = semanas.map(s => 'ENT_' + s);
  const c = cacheLerVarios_(chaves);
  const faltam = semanas.filter((s, i) => !c[chaves[i]]);
  if (faltam.length) {
    const lidas = lerEmailsVarias_(faltam);
    faltam.forEach(s => { c['ENT_' + s] = lidas[s]; cacheGravar_('ENT_' + s, lidas[s], TTL_ENTREGAS); });
  }
  const out = {};
  semanas.forEach((s, i) => { const set = {}; (c[chaves[i]] || []).forEach(e => set[e] = 1); out[s] = set; });
  return out;
}

/** Depois de um envio pelo site (dentro do lock): acrescenta o e-mail no cache, sem reler a aba. */
function registrarEntregaNoCache_(semana, email) {
  const k = 'ENT_' + semana;
  const lista = cacheLer_(k);
  if (!lista) return; // sem cache: a próxima leitura já pega da aba
  if (lista.indexOf(email) < 0) lista.push(email);
  cacheGravar_(k, lista, TTL_ENTREGAS);
}

function invalidarSemana_(semana) { cacheApagar_('ENT_' + semana); }

function entregou_(org, set) { return org.emails.some(e => set[e]); }

/** Gatilho instalável (ativarAutomacoes): resposta nova pelo Google Forms derruba o cache da semana. */
function aoEnviarFormulario(e) {
  try { invalidarSemana_(e.range.getSheet().getName()); } catch (err) {}
}
