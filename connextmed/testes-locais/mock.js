// Ambiente falso do Apps Script para testar a lógica no Node (sem tocar na planilha real).
const vm = require('vm'), fs = require('fs'), path = require('path');

function chain(obj) {
  return new Proxy(obj, { get(t, k) { if (k in t) return t[k]; if (typeof k === 'symbol') return undefined; return () => chain(t); } });
}
function colNum(s) { let n = 0; for (const c of s) n = n * 26 + c.charCodeAt(0) - 64; return n; }

class Sheet {
  constructor(ss, name, rows) { this.ss = ss; this.name = name; this.data = rows || []; this.id = Math.floor(Math.random() * 1e9); this.formUrl = null; this.filter = null; this.maxRows = Math.max(1000, this.data.length); this.maxCols = 26; }
  getName() { return this.name; } setName(n) { this.name = n; return this; } getSheetId() { return this.id; } getFormUrl() { return this.formUrl; }
  lastRow() { for (let i = this.data.length - 1; i >= 0; i--) if ((this.data[i] || []).some(v => v !== '' && v != null)) return i + 1; return 0; }
  getLastRow() { return this.lastRow(); }
  getLastColumn() { let m = 0; this.data.forEach(r => { for (let j = (r || []).length - 1; j >= 0; j--) if (r[j] !== '' && r[j] != null) { m = Math.max(m, j + 1); break; } }); return m; }
  getMaxRows() { return Math.max(this.maxRows, this.data.length); } getMaxColumns() { return Math.max(this.maxCols, this.getLastColumn()); }
  insertRowsAfter(a, n) { this.maxRows += n; } insertColumnsAfter(a, n) { this.maxCols += n; }
  get(r, c) { return ((this.data[r - 1] || [])[c - 1]) ?? ''; }
  set(r, c, v) { while (this.data.length < r) this.data.push([]); const row = this.data[r - 1]; while (row.length < c) row.push(''); row[c - 1] = v; }
  getRange(a, b, c, d) {
    if (typeof a === 'string') {
      let m;
      if ((m = a.match(/^([A-Z]+):([A-Z]+)$/))) return new Range(this, 1, colNum(m[1]), this.getMaxRows(), colNum(m[2]) - colNum(m[1]) + 1);
      if ((m = a.match(/^(\d+):(\d+)$/))) return new Range(this, +m[1], 1, +m[2] - +m[1] + 1, this.getMaxColumns());
      if ((m = a.match(/^([A-Z]+)(\d+)(?::([A-Z]+)(\d+)?)?$/))) { const r1 = +m[2], c1 = colNum(m[1]); if (!m[3]) return new Range(this, r1, c1, 1, 1); const r2 = m[4] ? +m[4] : this.getMaxRows(); return new Range(this, r1, c1, r2 - r1 + 1, colNum(m[3]) - c1 + 1); }
      throw new Error('A1 ' + a);
    }
    if (a < 1 || b < 1 || (c != null && c < 1) || (d != null && d < 1)) throw new Error(`Range inválido ${a},${b},${c},${d} em ${this.name}`);
    return new Range(this, a, b, c || 1, d || 1);
  }
  getDataRange() { return this.getRange(1, 1, Math.max(1, this.lastRow()), Math.max(1, this.getLastColumn())); }
  appendRow(v) { const r = this.lastRow() + 1; v.forEach((x, j) => this.set(r, j + 1, x)); return this; }
  clear() { this.data = []; return this; } clearContents() { return this.clear(); }
  deleteRow(r) { this.data.splice(r - 1, 1); }
  getFilter() { return this.filter; } getCharts() { return []; } removeChart() {} insertChart() {} newChart() { return chain({}); }
  setFrozenRows() { return this; } setFrozenColumns() { return this; } setHiddenGridlines() { return this; } setColumnWidth() { return this; }
}
class Range {
  constructor(sh, r, c, nr, nc) { Object.assign(this, { sh, r, c, nr, nc }); return chain(this); }
  getValues() { const o = []; for (let i = 0; i < this.nr; i++) { const row = []; for (let j = 0; j < this.nc; j++) row.push(this.sh.get(this.r + i, this.c + j)); o.push(row); } return o; }
  getValue() { return this.sh.get(this.r, this.c); }
  setValues(v) { if (v.length !== this.nr || v.some(r => r.length !== this.nc)) throw new Error(`setValues: dimensões ${v.length}x${v[0] && v[0].length} ≠ ${this.nr}x${this.nc} em ${this.sh.name}`); v.forEach((row, i) => row.forEach((x, j) => this.sh.set(this.r + i, this.c + j, x))); return this; }
  setValue(x) { this.sh.set(this.r, this.c, x); return this; }
  clearContent() { for (let i = 0; i < this.nr; i++) for (let j = 0; j < this.nc; j++) if (this.sh.data[this.r + i - 1]) this.sh.data[this.r + i - 1][this.c + j - 1] = ''; return this; }
  setFormula(f) { this.sh.set(this.r, this.c, '=' + f.replace(/^=/, '')); return this; }
  createFilter() { this.sh.filter = { remove: () => { this.sh.filter = null; } }; return this.sh.filter; }
}
class Spreadsheet {
  constructor(id) { this.id = id; this.sheets = []; }
  getId() { return this.id; } getSheets() { return this.sheets; }
  getSheetByName(n) { return this.sheets.find(s => s.name === n) || null; }
  insertSheet(n, idx) { const s = new Sheet(this, n); if (idx === 0) this.sheets.unshift(s); else this.sheets.push(s); return s; }
  deleteSheet(s) { this.sheets = this.sheets.filter(x => x !== s); }
  getSpreadsheetLocale() { return 'pt_BR'; } setRecalculationInterval() {}
  add(n, rows) { const s = new Sheet(this, n, rows); this.sheets.push(s); return s; }
}

function criarAmbiente(opts) {
  opts = opts || {};
  const ss = new Spreadsheet(opts.id || 'COPIA_TESTE');
  const cacheStore = new Map();
  const files = new Map(); let fileSeq = 0;
  const folders = new Map();
  const forms = opts.forms || {};
  const logs = [];
  const contador = { batchGet: 0, driveCreate: 0 };
  const mkFolder = (name, parent) => { const id = 'fold' + (++fileSeq); const f = { id, name, parent, children: [], getId: () => id, getName: () => name, getUrl: () => 'https://drive/' + id,
    createFolder: n => { const c = mkFolder(n, id); f.children.push(c); return c; },
    getFoldersByName: n => { const l = f.children.filter(c => c.name === n); let i = 0; return { hasNext: () => i < l.length, next: () => l[i++] }; },
    createFile: blob => { const fid = 'file' + (++fileSeq); const o = { id: fid, name: blob.name, folder: id, bytes: blob.bytes, mime: blob.mime, getId: () => fid, getName: () => o.name, setTrashed() {} }; files.set(fid, o); return o; },
    setTrashed() {} }; folders.set(id, f); return f; };
  const props = new Map();
  const ctx = {
    console: { log: (...a) => logs.push(a.join(' ')), warn: (...a) => logs.push('WARN ' + a.join(' ')) },
    Logger: { log: x => logs.push(String(x)) },
    SpreadsheetApp: { newDataValidation: () => chain({}), getActive: () => ss, openById: id => (opts.outras || {})[id] || ss, flush() {}, getUi() { throw new Error('sem UI'); }, RecalculationInterval: { HOUR: 1 } },
    CacheService: { getScriptCache: () => ({
      get: k => cacheStore.has(k) ? cacheStore.get(k) : null,
      getAll: ks => { const o = {}; ks.forEach(k => { if (cacheStore.has(k)) o[k] = cacheStore.get(k); }); return o; },
      put: (k, v) => { if (Buffer.byteLength(v) > 100 * 1024) throw new Error('valor > 100KB: ' + k); cacheStore.set(k, v); },
      putAll: m => Object.keys(m).forEach(k => { if (Buffer.byteLength(m[k]) > 100 * 1024) throw new Error('valor > 100KB: ' + k); cacheStore.set(k, m[k]); }),
      remove: k => cacheStore.delete(k), removeAll: ks => ks.forEach(k => cacheStore.delete(k)) }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, tryLock: () => true, releaseLock() {} }), getDocumentLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props.get(k) || null, setProperty: (k, v) => props.set(k, v), deleteProperty: k => props.delete(k) }) },
    DriveApp: { getFolderById: id => { if (!folders.has(id)) throw new Error('no folder'); return folders.get(id); }, createFolder: n => mkFolder(n, 'root'),
      getFileById: id => { if (!files.has(id)) throw new Error('Arquivo não existe'); return files.get(id); }, getRootFolder: () => mkFolder('root') },
    Utilities: { base64Decode: s => Array.from(Buffer.from(s, 'base64')), newBlob: (bytes, mime, name) => ({ bytes, mime, name }), sleep() {},
      formatDate: (d, tz, f) => { const z = new Date(d.getTime() - 3 * 3600e3); const p = n => String(n).padStart(2, '0');
        return f.replace("'às'", 'às').replace("'h'", 'h').replace('dd', p(z.getUTCDate())).replace('MM', p(z.getUTCMonth() + 1)).replace('yyyy', z.getUTCFullYear()).replace('HH', p(z.getUTCHours())).replace('mm', p(z.getUTCMinutes())).replace('ss', p(z.getUTCSeconds())); } },
    FormApp: { ItemType: Object.fromEntries(['TEXT','PARAGRAPH_TEXT','MULTIPLE_CHOICE','CHECKBOX','LIST','SCALE','FILE_UPLOAD','SECTION_HEADER','PAGE_BREAK','IMAGE','VIDEO','DATE','TIME','GRID'].map(k => [k, k])),
      openByUrl: u => { if (!forms[u]) throw new Error('form não encontrado ' + u); return forms[u]; }, EmailCollectionType: { VERIFIED: 1 }, DestinationType: { SPREADSHEET: 1 } },
    HtmlService: { createTemplateFromFile: () => chain({}), createHtmlOutputFromFile: () => ({ getContent: () => '' }), XFrameOptionsMode: { ALLOWALL: 1 } },
    ScriptApp: { getProjectTriggers: () => [], newTrigger: () => chain({}), deleteTrigger() {} },
    MimeType: { GOOGLE_SHEETS: 'application/vnd.google-apps.spreadsheet' },
    Sheets: { Spreadsheets: { Values: { batchGet: (id, o) => { contador.batchGet++; return { valueRanges: o.ranges.map(r => {
      const h = r.match(/^'(.+)'!1:1$/); if (h) { const sh1 = ss.getSheetByName(h[1].replace(/''/g, "'")); const lc = sh1.lastCol ? sh1.lastCol() : sh1.getLastColumn(); const v = []; for (let j = 1; j <= lc; j++) v.push(String(sh1.get(1, j) ?? '')); return v.length ? { values: [v] } : {}; }
      const m = r.match(/^'(.+)'!([A-Z]+)2:([A-Z]+)$/); const sh = ss.getSheetByName(m[1].replace(/''/g, "'")); let c = 0; for (const ch of m[2]) c = c * 26 + ch.charCodeAt(0) - 64;
      const vals = []; for (let i = 2; i <= sh.lastRow(); i++) vals.push(sh.get(i, c));
      while (vals.length && (vals[vals.length - 1] === '' || vals[vals.length - 1] == null)) vals.pop();
      return vals.length ? { values: [vals.map(String)] } : {}; }) }; } } } },
    Drive: { Files: { create: (meta, blob) => { contador.driveCreate++; const f = folders.get(meta.parents[0]); if (!f) throw new Error('pasta não existe'); return { id: f.createFile(Object.assign({}, blob, { name: meta.name })).getId() }; } } },
  };
  vm.createContext(ctx);
  const dir = path.join(__dirname, '..', 'central-missoes');
  fs.readdirSync(dir).filter(f => f.endsWith('.js')).sort().forEach(f => vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f }));
  return { ctx, ss, cacheStore, files, folders, logs, props, contador };
}

// formulário falso no formato do FormApp
function formFalso(titulo, itens, desc) {
  let id = 100;
  const mk = it => { const iid = ++id; const req = !!it.req;
    const typed = { isRequired: () => req, getChoices: () => (it.opcoes || []).map(v => ({ getValue: () => v })), hasOtherOption: () => !!it.outro,
      getLowerBound: () => it.min, getUpperBound: () => it.max, getLeftLabel: () => it.rotMin || '', getRightLabel: () => it.rotMax || '' };
    return { getId: () => iid, getType: () => it.tipo, getTitle: () => it.titulo, getHelpText: () => it.ajuda || '',
      asTextItem: () => typed, asParagraphTextItem: () => typed, asMultipleChoiceItem: () => typed, asCheckboxItem: () => typed, asListItem: () => typed, asScaleItem: () => typed, asDateItem: () => typed, asTimeItem: () => typed }; };
  const objs = itens.map(mk);
  return { getId: () => 'F_' + titulo, getItems: () => objs, getTitle: () => titulo, getDescription: () => desc || '', getPublishedUrl: () => 'https://forms/' + titulo };
}

module.exports = { criarAmbiente, formFalso, Sheet };
