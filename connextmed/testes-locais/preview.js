// Gera previa.html: o site com respostas reais da lógica (ambiente falso) para ver no navegador.
const fs = require('fs'), path = require('path');
const { criarAmbiente, formFalso } = require('./mock');
const agora = Date.now(), dia = 864e5;
const L = n => 'https://docs.google.com/forms/d/' + n + '/edit';
const forms = {};
forms[L('S03')] = formFalso('Missão S03', [
  { tipo: 'FILE_UPLOAD', titulo: 'Print do follow no @connextmed' }, { tipo: 'FILE_UPLOAD', titulo: 'Print do story com a marcação' },
  { tipo: 'TEXT', titulo: 'Nome completo', req: true }, { tipo: 'TEXT', titulo: 'Faculdade', req: true }, { tipo: 'TEXT', titulo: 'WhatsApp (com DDD)', req: true },
  { tipo: 'SECTION_HEADER', titulo: 'Sorteio do parceiro', ajuda: 'Responder não muda sua porcentagem.' },
  { tipo: 'MULTIPLE_CHOICE', titulo: 'Você gostaria de participar do sorteio de um estetoscópio?', opcoes: ['Sim', 'Não'], req: true },
  { tipo: 'CHECKBOX', titulo: 'Em quais redes você divulgou?', opcoes: ['Instagram', 'WhatsApp', 'TikTok'], outro: true },
  { tipo: 'SCALE', titulo: 'De 1 a 5, quão fácil foi a missão?', min: 1, max: 5, rotMin: 'difícil', rotMax: 'fácil' },
  { tipo: 'PARAGRAPH_TEXT', titulo: 'Conte em uma frase como foi', ajuda: 'Opcional.' },
  { tipo: 'MULTIPLE_CHOICE', titulo: 'Autorizo o ConnextMED a me enviar pelo WhatsApp a oportunidade de participar do sorteio do parceiro.', opcoes: ['Sim, autorizo', 'Não autorizo'], req: true }],
  'Siga o @connextmed e reposte o post fixado nos seus stories, marcando o perfil.\nDepois mande os dois prints aqui.');
const A = criarAmbiente({ forms });
const ufs = ['AM','PA','TO','RO','BA','CE','PE','MA','GO','DF','MT','MS','SP','MG','RJ','ES','PR','RS','SC'];
const pesos = [3,3,1,1,3,2,2,2,6,2,2,1,6,5,3,1,1,1,1];
const head = ['ID','Nome','E-mail','WhatsApp','Faculdade','UF','Região','% concluído','E-mail alternativo','ID Even3'];
const UFR = require('vm').runInContext('UF_REGIAO', A.ctx); const rows = [head]; let k = 0;
ufs.forEach((uf, i) => { for (let j = 0; j < pesos[i] * 9; j++) { k++; rows.push(['ORG-' + String(k).padStart(4, '0'), 'Pessoa ' + k, 'p' + k + '@x.com', '6290000' + String(k).padStart(4, '0'), 'Faculdade ' + (k % 30), uf, UFR[uf], '', '', '']); } });
rows.push(['ORG-9001', 'Maria Eduarda Silva', 'me@x.com', '62900009001', 'UniRV Goiânia', 'GO', 'Centro-Oeste', '', '', '']);
rows.push(['ORG-9002', 'Maria Eduarda Silva Souza', 'mes@x.com', '62900009002', 'Universidade Federal de Goiás', 'GO', 'Centro-Oeste', '', '', '']);
A.ss.add('Organizadores', rows);
A.ss.add('Missões', [['Semana','Missão','Abertura','Prazo','Link','Status'],
  ['S01', 'Seguir o @connextmed no Instagram', new Date(agora - 15 * dia), new Date(agora - 8 * dia), '', 'OK'],
  ['S02', 'Mandar a mensagem oficial no grupo da turma', new Date(agora - 8 * dia), new Date(agora - dia), '', 'OK'],
  ['S03', 'Repostar o post fixado nos stories', new Date(agora - dia), new Date(agora + 6 * dia), L('S03'), 'OK'],
  ['S04', '', new Date(agora + 6 * dia), new Date(agora + 13 * dia), '', ''], ['S05', '', new Date(agora + 13 * dia), new Date(agora + 20 * dia), '', '']]);
const taxa = { Norte: .55, Nordeste: .7, 'Centro-Oeste': .85, Sudeste: .62, Sul: .4 };
['S01', 'S02', 'S03'].forEach((s, si) => {
  const sh = A.ss.add(s, [['Carimbo de data/hora', 'Endereço de e-mail', 'Print', 'Nome completo', 'Faculdade', 'WhatsApp (com DDD)']]);
  rows.slice(1).forEach((r, i) => { const h = ((i * 7919 + si * 104729) % 1000) / 1000; if (h < taxa[r[6]] * (si === 2 ? .6 : 1)) sh.appendRow([new Date(), r[2]]); });
});
A.ss.getSheetByName('S01').appendRow([new Date(), 'me@x.com']);
const G = A.ctx;
const dados = { meta: G.getMeta(), busca: G.buscar('maria eduarda silva'), busca1: G.buscar('pessoa 12'), painel: G.getPainel('ORG-9001'), missao: G.getMissao('S03'), regioes: G.getRegioes() };
const entregue = JSON.parse(JSON.stringify(dados.painel)); entregue.atual.entregue = true; entregue.feitas++; entregue.pct = Math.round(entregue.feitas / entregue.liberadas * 100);
entregue.semanas.forEach(s => { if (s.status === 'aberta') s.status = 'entregue'; }); dados.entregue = entregue;

const dir = path.join(__dirname, '..', 'central-missoes');
const inc = n => fs.readFileSync(path.join(dir, n + '.html'), 'utf8');
let html = inc('Index').replace(/<\?!= include\('(\w+)'\) \?>/g, (_, n) => inc(n));
html = html.replace('<?!= boot ?>', G.dadosIniciais_());
const mockJs = `<script>
var DADOS = ${JSON.stringify(dados)};
var google = { script: { get run() { var ok = function () {}, fail = function () {}; var r = {
  withSuccessHandler: function (f) { ok = f; return r; }, withFailureHandler: function (f) { fail = f; return r; },
  getMeta: function () { setTimeout(function () { ok(DADOS.meta); }, 150); }, getRegioes: function () { setTimeout(function () { ok(DADOS.regioes); }, 250); },
  buscar: function (q) { setTimeout(function () { ok(/pessoa/i.test(q) ? DADOS.busca1 : DADOS.busca); }, 200); }, getPainel: function () { setTimeout(function () { ok(DADOS.painel); }, 200); },
  getMissao: function () { setTimeout(function () { ok(DADOS.missao); }, 200); },
  enviarMissao: function (p) { window.ULTIMO_ENVIO = p; setTimeout(function () { if (window.FALHAR) fail(new Error(window.FALHAR)); else ok(DADOS.entregue); }, 600); },
  enviarArquivo: function (p) { setTimeout(function () { ok({ fileId: 'f' + Math.random() }); }, 200); } }; return r; } } };
</script>`;
html = html.replace('<head>', '<head><meta name="viewport" content="width=device-width, initial-scale=1">').replace('<script>', mockJs + '\n<script>');
fs.writeFileSync(path.join(__dirname, 'previa.html'), html);
console.log('ok', JSON.stringify(dados.regioes));
