const { criarAmbiente, formFalso } = require('./mock');
const assert0 = require('assert');
const J = x => JSON.parse(JSON.stringify(x));
const assert = Object.assign((...a) => assert0(...a), assert0, { deepStrictEqual: (a, b, m) => assert0.deepStrictEqual(J(a), J(b), m) });
let ok = 0, falhas = 0;
function t(nome, fn) { try { fn(); ok++; console.log('✔ ' + nome); } catch (e) { falhas++; console.log('✘ ' + nome + '\n   ' + (e.stack || e).split('\n').slice(0, 3).join('\n   ')); } }
function erroDe(fn) { try { fn(); } catch (e) { return e.message; } return null; }

const agora = Date.now(), dia = 864e5;
const LINK1 = 'https://docs.google.com/forms/d/S01/edit', LINK2 = 'https://docs.google.com/forms/d/S02/edit';
const form1 = formFalso('Missão S01', [
  { tipo: 'FILE_UPLOAD', titulo: 'Print mostrando que você segue o @connextmed' },
  { tipo: 'TEXT', titulo: 'Nome completo', req: true }, { tipo: 'TEXT', titulo: 'Faculdade', req: true }, { tipo: 'TEXT', titulo: 'WhatsApp (com DDD)', req: true }]);
const form2 = formFalso('Missão S02', [
  { tipo: 'FILE_UPLOAD', titulo: 'Print do follow' },
  { tipo: 'FILE_UPLOAD', titulo: 'Print do story com a marcação' },
  { tipo: 'TEXT', titulo: 'Nome completo', req: true }, { tipo: 'TEXT', titulo: 'Faculdade', req: true }, { tipo: 'TEXT', titulo: 'WhatsApp (com DDD)', req: true },
  { tipo: 'SECTION_HEADER', titulo: 'Sorteio' },
  { tipo: 'MULTIPLE_CHOICE', titulo: 'Você gostaria de participar do sorteio de um estetoscópio?', opcoes: ['Sim', 'Não'], req: true },
  { tipo: 'CHECKBOX', titulo: 'Em quais redes você divulgou?', opcoes: ['Instagram', 'WhatsApp, grupos', 'TikTok'], outro: true },
  { tipo: 'PARAGRAPH_TEXT', titulo: 'Conte em uma frase' },
  { tipo: 'SCALE', titulo: 'Nota', min: 1, max: 5, rotMin: 'ruim', rotMax: 'ótimo' },
  { tipo: 'PAGE_BREAK', titulo: 'quebra' }], 'Siga e reposte.\nDepois mande os prints.');

function montar(extraOrgs) {
  const A = criarAmbiente({ forms: { [LINK1]: form1, [LINK2]: form2 } });
  const head = ['ID', 'Nome', 'E-mail', 'WhatsApp', 'Faculdade', 'UF', 'Região', '% concluído', 'E-mail alternativo', 'ID Even3'];
  const orgs = [head,
    ['ORG-0001', 'Teste (você)', 'felipe@x.com', '', '', '', '', '', '', ''],
    ['FELIPE01 ', 'FELIPE AUGUSTO', 'felipe2@x.com', '', '', '', '', '', '', ''],
    ['ORG-0002', 'Maria Silva', 'maria@x.com', '62900000001', 'Unirv', 'GO', 'Centro-Oeste', '', 'maria.alt@x.com, maria3@x.com', ''],
    ['ORG-0003', 'Maria Silva Souza', 'mariass@x.com', '11900000002', 'UniRV Goiânia', 'SP', 'Sudeste', '', '', ''],
    ['ORG-0004', 'João Pereira', 'joao@x.com', '71900000003', 'UFBA', '', '', '', '', ''],
  ].concat(extraOrgs || []);
  A.ss.add('Organizadores', orgs);
  A.ss.add('Missões', [['Semana', 'Missão', 'Abertura', 'Prazo', 'Link', 'Status'],
    ['S01', 'Seguir @connextmed', new Date(agora - 14 * dia), new Date(agora - 7 * dia), LINK1, 'OK'],
    ['S02', 'Repostar nos stories', new Date(agora - dia), new Date(agora + 6 * dia), LINK2, 'OK'],
    ['S03', 'Futura', new Date(agora + 6 * dia), new Date(agora + 13 * dia), '', '']]);
  A.ss.add('S01', [['Carimbo de data/hora', 'Endereço de e-mail', 'Print mostrando que você segue o @connextmed', 'Nome completo', 'Faculdade', 'WhatsApp (com DDD)'],
    [new Date(), 'felipe@x.com', 'link', '', '', ''], [new Date(), 'MARIA.ALT@x.com ', 'link', '', '', '']]);
  A.ss.add('S02', [['Carimbo de data/hora', 'Endereço de e-mail', 'Print do follow', 'Print do story com a marcação', 'Nome completo', 'Faculdade', 'WhatsApp (com DDD)', 'Você gostaria de participar do sorteio de um estetoscópio?', 'Em quais redes você divulgou?', 'Conte em uma frase']]);
  return A;
}
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

let A = montar(); let G = A.ctx;

t('busca: nome completo, parcial, sem acento, ordem trocada', () => {
  assert.deepStrictEqual(G.buscar('maria silva').map(o => o.id), ['ORG-0002', 'ORG-0003']);
  assert.strictEqual(G.buscar('joao').length, 1);
  assert.strictEqual(G.buscar('pereira joão')[0].id, 'ORG-0004');
  assert.strictEqual(G.buscar('souza')[0].nome, 'Maria Silva Souza');
  assert.strictEqual(G.buscar('ma').length, 0);
  assert.strictEqual(G.buscar('zzzzz').length, 0);
  assert.strictEqual(G.buscar('felipe01')[0].id, 'FELIPE01');
});

t('painel: e-mail alternativo conta, % sobre liberadas', () => {
  const p = G.getPainel('ORG-0002');
  assert.strictEqual(p.feitas, 1); assert.strictEqual(p.liberadas, 2); assert.strictEqual(p.pct, 50);
  assert.deepStrictEqual(p.semanas.map(s => s.status), ['entregue', 'aberta', 'embreve']);
  assert.strictEqual(p.atual.semana, 'S02'); assert.strictEqual(p.regiao, 'Centro-Oeste');
  assert.strictEqual(G.getPainel('FELIPE01').nome, 'FELIPE AUGUSTO');
});

t('região por DDD quando falta UF', () => { assert.strictEqual(G.orgs_().find(o => o.id === 'ORG-0004').regiao, 'Nordeste'); });

t('getMissao lê o formulário (tipos, padrões, ignora quebra de página)', () => {
  const m = G.getMissao('S02');
  const tipos = m.itens.map(i => i.tipo);
  assert.ok(!tipos.includes('PAGE_BREAK'));
  assert.strictEqual(m.itens.filter(i => i.tipo === 'FILE_UPLOAD').length, 2);
  assert.deepStrictEqual(m.itens.filter(i => i.padrao).map(i => i.padrao), ['nome', 'faculdade', 'whats']);
  assert.strictEqual(m.descricao, 'Siga e reposte.\nDepois mande os prints.');
  assert.strictEqual(G.getMissao('S01'), null);
});

function payload(id, whats, extra) {
  const m = G.getMissao('S02'), r = {}, a = {};
  m.itens.forEach(i => {
    if (i.padrao === 'nome') r[i.id] = 'Maria Silva'; if (i.padrao === 'faculdade') r[i.id] = 'Unirv';
    if (i.tipo === 'MULTIPLE_CHOICE') r[i.id] = 'Sim';
    if (i.tipo === 'CHECKBOX') r[i.id] = ['Instagram', 'WhatsApp, grupos', 'Kwai'];
    if (i.tipo === 'PARAGRAPH_TEXT') r[i.id] = 'Foi fácil';
    if (i.tipo === 'SCALE') r[i.id] = 5;
    if (i.tipo === 'FILE_UPLOAD') a[i.id] = [{ nome: 'a.png', mime: 'image/png', b64: PNG }, { nome: 'b.png', mime: 'image/png', b64: PNG }];
  });
  return Object.assign({ id, semana: 'S02', whats, respostas: r, arquivos: a }, extra || {});
}
const itemId = titulo => G.getMissao('S02').itens.find(i => i.titulo === titulo).id;

t('envio: WhatsApp errado é recusado', () => { assert.match(erroDe(() => G.enviarMissao(payload('ORG-0002', '(62) 9 1111-1111'))), /WhatsApp não confere/); });
t('envio: obrigatória em branco é recusada', () => { const p = payload('ORG-0002', '62900000001'); delete p.respostas[itemId('Você gostaria de participar do sorteio de um estetoscópio?')]; assert.match(erroDe(() => G.enviarMissao(p)), /Responda/); });
t('envio: upload faltando é recusado', () => { const p = payload('ORG-0002', '62900000001'); p.arquivos[itemId('Print do follow')] = []; assert.match(erroDe(() => G.enviarMissao(p)), /Anexe/); });
t('envio: opção inexistente é recusada', () => { const p = payload('ORG-0002', '62900000001'); p.respostas[itemId('Você gostaria de participar do sorteio de um estetoscópio?')] = 'Talvez'; assert.match(erroDe(() => G.enviarMissao(p)), /Opção inválida/); });
t('envio: arquivo > 1 MB recusado com mensagem clara', () => { const p = payload('ORG-0002', '62900000001'); p.arquivos[itemId('Print do follow')] = [{ nome: 'g.jpg', mime: 'image/jpeg', b64: Buffer.alloc(1100000).toString('base64') }]; assert.match(erroDe(() => G.enviarMissao(p)), /passa de 1 MB/); });
t('envio: 6 arquivos numa pergunta recusado', () => { const p = payload('ORG-0002', '62900000001'); p.arquivos[itemId('Print do follow')] = Array(6).fill({ nome: 'a.png', mime: 'image/png', b64: PNG }); assert.match(erroDe(() => G.enviarMissao(p)), /no máximo 5/); });
t('envio: tipo de arquivo errado recusado', () => { const p = payload('ORG-0002', '62900000001'); p.arquivos[itemId('Print do follow')] = [{ nome: 'x.exe', mime: 'application/x-msdownload', b64: PNG }]; assert.match(erroDe(() => G.enviarMissao(p)), /imagem \(print\) ou PDF/); });
t('envio: semana diferente da aberta recusada', () => { assert.match(erroDe(() => G.enviarMissao(payload('ORG-0002', '62900000001', { semana: 'S01' }))), /missão mudou/); });
t('nada foi gravado nem salvo nos envios recusados', () => { assert.strictEqual(A.ss.getSheetByName('S02').getLastRow(), 1); assert.strictEqual(A.files.size, 0); });

t('envio completo: linha certa, prints na subpasta, % sobe na hora', () => {
  const antes = G.getPainel('ORG-0002').pct;
  const d = G.enviarMissao(payload('ORG-0002', '+55 (62) 90000-0001'));
  assert.strictEqual(antes, 50); assert.strictEqual(d.pct, 100); assert.strictEqual(d.atual.entregue, true);
  const sh = A.ss.getSheetByName('S02'); const h = sh.data[0], l = sh.data[1];
  const v = t => l[h.indexOf(t)];
  assert.strictEqual(v('Endereço de e-mail'), 'maria@x.com');
  assert.match(v('Print do follow'), /^https:\/\/drive.google.com\/open\?id=file\d+, https:\/\/drive.google.com\/open\?id=file\d+$/);
  assert.strictEqual(v('Você gostaria de participar do sorteio de um estetoscópio?'), 'Sim');
  assert.strictEqual(v('Em quais redes você divulgou?'), 'Instagram, WhatsApp, grupos, Kwai');
  assert.strictEqual(v('WhatsApp (com DDD)'), '+55 (62) 90000-0001');
  assert.strictEqual(Object.prototype.toString.call(v('Carimbo de data/hora')), '[object Date]');
  assert.strictEqual(h[h.length - 1], 'Nota'); assert.strictEqual(l[h.length - 1], 5); // coluna criada
  assert.ok(A.ss.getSheetByName('Avisos'), 'aviso registrado');
  const pastaS02 = [...A.folders.values()].find(f => f.name === 'S02');
  assert.strictEqual([...A.files.values()].filter(f => f.folder === pastaS02.id).length, 4);
  assert.ok([...A.files.values()].every(f => /^S02_ORG-0002_/.test(f.name)));
});
t('envio repetido é recusado (inclusive por e-mail alternativo)', () => { assert.match(erroDe(() => G.enviarMissao(payload('ORG-0002', '62900000001'))), /já entregou/); });
t('envio grande em partes: enviarArquivo + fileId', () => {
  const p = payload('ORG-0003', '11900000002');
  const ids = {};
  Object.keys(p.arquivos).forEach(k => { ids[k] = p.arquivos[k].map((a, i) => ({ fileId: G.enviarArquivo({ id: 'ORG-0003', whats: '11900000002', semana: 'S02', itemId: k, n: i + 1, arquivo: a }).fileId })); });
  p.arquivos = ids;
  assert.strictEqual(G.enviarMissao(p).atual.entregue, true);
});
t('fileId de outra pessoa é recusado', () => {
  const p = payload('ORG-0004', '71900000003');
  const alheio = [...A.files.values()].find(f => /ORG-0002/.test(f.name)).id;
  p.arquivos[itemId('Print do follow')] = [{ fileId: alheio }];
  assert.match(erroDe(() => G.enviarMissao(p)), /Arquivo inválido/);
});
t('resposta pelo Google Forms (linha direta na aba) conta depois do gatilho', () => {
  const sh = A.ss.getSheetByName('S02'); sh.appendRow([new Date(), 'joao@x.com', 'l', 'l']);
  G.aoEnviarFormulario({ range: { getSheet: () => sh } });
  assert.strictEqual(G.getPainel('ORG-0004').atual.entregue, true);
});

t('leitura em lote: 1 chamada para todas as semanas; arquivos pelo Drive direto', () => {
  const B = montar(); B.ctx.getPainel('ORG-0002');
  assert.strictEqual(B.contador.batchGet, 2, 'frio: 1 chamada pros cabeçalhos + 1 pros e-mails, para todas as semanas');
  B.ctx.getPainel('ORG-0003'); assert.strictEqual(B.contador.batchGet, 2, 'segunda vez vem do cache');
  B.ctx.enviarMissao(payload('ORG-0002', '62900000001')); // cria a coluna "Nota" → relê uma vez
  const antes = B.contador.batchGet;
  const d = B.ctx.enviarMissao(payload('ORG-0003', '11900000002'));
  assert.strictEqual(d.atual.entregue, true);
  assert.ok(B.contador.driveCreate >= 3, 'a partir do 2º arquivo, grava direto na pasta');
  assert.strictEqual(B.contador.batchGet, antes, 'envio comum não relê a aba');
  assert.match(erroDe(() => B.ctx.enviarMissao(payload('ORG-0003', '11900000002'))), /já entregou/);
});

t('Painel por script (alternativo conta, IDs com espaço preservados)', () => {
  G.montarPainel();
  const p = A.ss.getSheetByName('Painel').data;
  assert.deepStrictEqual(p[0].slice(0, 7), ['ID', 'Nome', '% concluído', 'Certificado', 'S01', 'S02', 'S03']);
  const linha = id => p.find(r => r[0] === id);
  assert.deepStrictEqual(linha('ORG-0002').slice(2), [1, 'APTO', '✅', '✅', '🔒']);
  assert.deepStrictEqual(linha('ORG-0003').slice(2), [0.5, 'Abaixo de 75%', '❌', '✅', '🔒']);
  assert.ok(linha('FELIPE01 '));
});

t('mapa: agregados e "dados insuficientes" abaixo de 5', () => {
  const r = G.getRegioes();
  assert.strictEqual(r.semana, 'S02'); assert.strictEqual(r.aberta, true);
  assert.strictEqual(r.regioes['Centro-Oeste'].insuficiente, true);
  assert.strictEqual(r.semRegiao, 2); assert.strictEqual(r.porDDD, 1);
  assert.ok(!JSON.stringify(r).includes('Maria'));
});

t('mapa: números batem com a conta à mão (5 pessoas no Sul)', () => {
  const B = montar([['ORG-0010', 'Sul A', 'sa@x.com', '51900000010', '', 'RS', 'Sul', '', '', ''], ['ORG-0011', 'Sul B', 'sb@x.com', '', '', 'RS', 'Sul', '', '', ''],
    ['ORG-0012', 'Sul C', 'sc@x.com', '', '', 'SC', '', '', '', ''], ['ORG-0013', 'Sul D', 'sd@x.com', '', '', 'PR', 'Sul', '', '', ''], ['ORG-0014', 'Sul E', 'se@x.com', '48900000014', '', '', '', '', '', '']]);
  const s1 = B.ss.getSheetByName('S01'), s2 = B.ss.getSheetByName('S02');
  ['sa', 'sb', 'sc'].forEach(x => s1.appendRow([new Date(), x + '@x.com'])); ['sa', 'sd'].forEach(x => s2.appendRow([new Date(), x + '@x.com']));
  const g = B.ctx.calcularRegioes_().regioes.Sul;
  // sa 2/2=100%, sb 1/2, sc 1/2, sd 1/2, se 0 → média 50%, aptos 1/5=20%, participação S02 2/5=40%
  assert.deepStrictEqual(g, { n: 5, participacao: 40, media: 50, aptos: 20 });
});

t('dashboard e questionários rodam e contam certo', () => {
  G.montarDashboard();
  assert.strictEqual(A.ss.getSheetByName('Dashboard').data[4][0], 5);
  G.montarQuestionarios();
  const q = A.ss.getSheetByName('Questionários').data;
  const resumo = q.slice(2).filter(r => r[0] === 'S02' && r[1] === 'Você gostaria de participar do sorteio de um estetoscópio?');
  assert.deepStrictEqual(resumo.map(r => [r[2], r[3]]), [['Sim', 2], ['Não', 0]]);
  const redes = q.slice(2).filter(r => r[1] === 'Em quais redes você divulgou?');
  assert.deepStrictEqual(redes.map(r => [r[2], r[3]]), [['Instagram', 2], ['WhatsApp, grupos', 2], ['TikTok', 0], ['Kwai', 2]]);
  const ind = q.slice(2).filter(r => r[8] === 'Sim');
  assert.strictEqual(ind.length, 2); assert.strictEqual(ind[0][9], 'Maria Silva'); assert.strictEqual(ind[0][10], '62900000001');
});

t('cache grande em pedaços (2.000 nomes) não estoura 100 KB', () => {
  const muitos = []; for (let i = 0; i < 2500; i++) muitos.push({ id: 'ORG-' + i, nome: 'Ãéíõú Nome Bem Comprido de Teste Número ' + i, email: 'pessoa.comprida' + i + '@gmail.com' });
  G.cacheGravar_('X', muitos, 60);
  assert.strictEqual(G.cacheLer_('X').length, 2500);
});

t('missão fechada recusa envio', () => {
  const B = montar(); const m = B.ss.getSheetByName('Missões'); m.data[2][3] = new Date(agora - 1000);
  assert.match(erroDe(() => B.ctx.enviarMissao({ id: 'ORG-0002', semana: 'S02', whats: '62900000001' })), /prazo desta missão foi encerrado/);
});

/* importação Even3 */
t('importação Even3: limpeza, dedupe, alternativo, equipe, UF', () => {
  const B = montar(); const H = B.ctx;
  const { Sheet } = require('./mock');
  const fonte = { getSheets: () => [new Sheet(null, 'x', [
    ['ID', 'Nome', 'E-mail', 'Data Inscrição', 'Número de Inscrição', 'Categoria', 'Valor da categoria', 'Inscrição', 'Complementos', 'Telefone Primário', 'FACULDADE + ESTADO'],
    [1, 'ANA DOS SANTOS e lima', 'Ana@Y.com', '', '', '', '', '', '', '+55 (62) 98888-7777', 'UniRV - GO'],
    [2, 'maria silva', 'maria.nova@x.com', '', '', '', '', '', '', '(62) 90000-0001', 'Unirv'],
    [3, 'Pedro Al-afiune', 'maria@x.com', '', '', '', '', '', '', '', ''],
    [4, 'Equipe Connextmed', 'outra@x.com', '', '', '', '', '', '', '', ''],
    [5, 'Carla', 'connextmed@gmail.com', '', '', '', '', '', '', '', ''],
    [6, 'Bia Paraíso', 'bia@x.com', '', '', '', '', '', '', '81 99999 0000', 'Faculdade Ceuma Ma'],
    [7, 'Bia Paraíso', 'bia2@x.com', '', '', '', '', '', '', '81999990000', 'Faculdade Ceuma Ma'],
    [8, 'José', 'jose@x.com', '', '', '', '', '', '', '11 98888 0000', 'Universidade Federal de Minas Gerais'],
    [9, 'Lu', 'lu@x.com', '', '', '', '', '', '', '', 'Uniceplac Distrito Federal'],
  ])] };
  B.ctx.abrirPlanilhaImportacao_ = () => fonte;
  const rel = H.importarEven3('https://drive.google.com/file/d/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/view');
  assert.deepStrictEqual({ n: rel.novos, j: rel.jaExistiam, a: rel.alternativos, e: rel.equipe }, { n: 4, j: 1, a: 2, e: 2 });
  const o = B.ss.getSheetByName('Organizadores').data;
  const ana = o.find(r => r[2] === 'ana@y.com');
  assert.deepStrictEqual(ana.slice(0, 7), ['ORG-0005', 'Ana dos Santos e Lima', 'ana@y.com', '62988887777', 'UniRV - GO', 'GO', 'Centro-Oeste']);
  assert.strictEqual(o.find(r => r[0] === 'ORG-0002')[8], 'maria.alt@x.com, maria3@x.com, maria.nova@x.com');
  assert.strictEqual(o.find(r => r[2] === 'bia@x.com')[8], 'bia2@x.com');
  assert.strictEqual(o.find(r => r[2] === 'bia@x.com')[5], 'MA');
  assert.strictEqual(o.find(r => r[2] === 'jose@x.com')[5], 'MG');
  assert.strictEqual(o.find(r => r[2] === 'lu@x.com')[5], 'DF');
  assert.strictEqual(o.find(r => r[2] === 'ana@y.com')[7], '', 'coluna H (fórmula) intocada');
  const rel2 = H.importarEven3('https://drive.google.com/file/d/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/view');
  assert.strictEqual(rel2.novos, 0, 'reimportar não duplica');
  assert.strictEqual(o.find(r => r[2] === 'ana@y.com')[10], 'UniRV - GO');
  const fac = B.ss.getSheetByName('Faculdades').data;
  assert.strictEqual(fac.find(r => r[0] === 'Unirv')[1], fac.find(r => r[0] === 'UniRV - GO')[1], 'Unirv e UniRV - GO no mesmo grupo');
});

t('UF do texto', () => {
  const f = G.ufDoTexto_;
  assert.strictEqual(f('Ceuma MA São Luís'), 'MA'); assert.strictEqual(f('Goiás- UniEvangélica'), 'GO');
  assert.strictEqual(f('Faculdade de Medicina'), ''); assert.strictEqual(f('UFPA Pará'), 'PA'); assert.strictEqual(f('Universidade para todos'), '');
  assert.strictEqual(f('Unifenas BH'), ''); assert.strictEqual(f('Estácio IDOMED RP'), '');
  assert.strictEqual(f('Faculdade Santa Teresa - AM'), 'AM'); assert.strictEqual(f('Universidade Federal do Espírito Santo'), 'ES');
});

t('estrutura padrão para missão sem formulário', () => {
  const B = montar(); const m = B.ss.getSheetByName('Missões'); m.data[2][4] = '';
  B.ss.getSheetByName('S02').data[0] = ['Carimbo de data/hora', 'Endereço de e-mail', 'Print da missão', 'Nome completo', 'Faculdade', 'WhatsApp (com DDD)'];
  const est = B.ctx.getMissao('S02'); const up = est.itens.find(i => i.tipo === 'FILE_UPLOAD');
  const r = {}; est.itens.forEach(i => { if (i.padrao === 'nome') r[i.id] = 'X'; if (i.padrao === 'faculdade') r[i.id] = 'Y'; });
  B.ctx.enviarMissao({ id: 'ORG-0004', semana: 'S02', whats: '71900000003', respostas: r, arquivos: { [up.id]: [{ nome: 'a', mime: 'image/png', b64: PNG }] } });
  assert.strictEqual(B.ss.getSheetByName('S02').data[1][1], 'joao@x.com');
});


t('cadastro pelo site: pendente, bloqueia duplicado, aprovação inclui', () => {
  const B = montar(); const H = B.ctx;
  const base = { nome: 'ana CLARA de souza', email: 'Ana.Clara@x.com', whats: '(31) 98888-1111', faculdade: 'UFMG', uf: 'MG', aceite: true };
  assert.match(erroDe(() => H.cadastrar(Object.assign({}, base, { aceite: false }))), /autorização/);
  assert.match(erroDe(() => H.cadastrar(Object.assign({}, base, { email: 'maria.alt@x.com' }))), /já tem cadastro/);
  assert.match(erroDe(() => H.cadastrar(Object.assign({}, base, { whats: '62 90000-0001' }))), /já tem cadastro/);
  assert.match(erroDe(() => H.cadastrar(Object.assign({}, base, { uf: 'XX' }))), /estado/);
  assert.strictEqual(H.cadastrar(base).nome, 'Ana Clara de Souza');
  assert.match(erroDe(() => H.cadastrar(Object.assign({}, base, { email: 'outro@x.com' }))), /aguardando aprovação/);
  assert.strictEqual(H.buscar('ana clara').length, 0, 'pendente não aparece na busca');
  const pend = B.ss.getSheetByName('Cadastros pendentes');
  assert.strictEqual(pend.data[1][6], 'Pendente');
  assert.strictEqual(H.aprovarCadastros(), 0, 'pendente não entra');
  pend.data[1][6] = 'Aprovado';
  assert.strictEqual(H.aprovarCadastros(), 1);
  assert.strictEqual(pend.data[1][6], 'Incluído');
  assert.strictEqual(H.buscar('ana clara')[0].id, 'ORG-0005');
  assert.strictEqual(H.aprovarCadastros(), 0, 'não inclui duas vezes');
  const o = B.ss.getSheetByName('Organizadores').data.find(r => r[0] === 'ORG-0005');
  assert.deepStrictEqual(o.slice(0, 7), ['ORG-0005', 'Ana Clara de Souza', 'ana.clara@x.com', '31988881111', 'UFMG', 'MG', 'Sudeste']);
});

t('aba de respostas com outro nome é achada e renomeada (site e gatilho)', () => {
  const C = montar();
  const sh = C.ss.getSheetByName('S02'); sh.setName('Respostas ao formulário 2'); sh.formUrl = LINK2;
  const d = C.ctx.enviarMissao(payload('ORG-0004', '71900000003'));
  assert.strictEqual(d.atual.entregue, true);
  assert.ok(C.ss.getSheetByName('S02'), 'renomeou para S02');
  const D = montar(); const s2 = D.ss.getSheetByName('S02'); s2.setName('Respostas 2'); s2.formUrl = LINK2;
  D.ctx.montarPainel();
  assert.ok(D.ss.getSheetByName('S02'), 'gatilho de 10 min também conserta');
  const E = montar(); E.ss.deleteSheet(E.ss.getSheetByName('S02'));
  assert.match(erroDe(() => E.ctx.enviarMissao(payload('ORG-0004', '71900000003'))), /ainda não está ligada/);
});

t('missão com o MESMO formulário de outra semana não rouba a aba dela', () => {
  const C = montar();
  const mis = C.ss.getSheetByName('Missões');
  mis.data[2][4] = LINK1; // S02 com o link da S01 (o que aconteceu na planilha real)
  C.ss.deleteSheet(C.ss.getSheetByName('S02'));
  C.ss.getSheetByName('S01').formUrl = LINK1;
  C.ctx.montarPainel();
  assert.ok(C.ss.getSheetByName('S01'), 'S01 continua S01');
  assert.match(String(mis.data[2][5]), /formulário da S01/);
  assert.match(erroDe(() => C.ctx.vincularFormularios()) || '', /^$/);
  assert.ok(C.ss.getSheetByName('S01') && !C.ss.getSheetByName('S02'));
});

t('aba com espaço sobrando no nome é corrigida', () => {
  const C = montar(); C.ss.getSheetByName('S02').setName('S02 ');
  const d = C.ctx.enviarMissao(payload('ORG-0004', '71900000003'));
  assert.strictEqual(d.atual.entregue, true); assert.ok(C.ss.getSheetByName('S02'));
});

console.log(`\n${ok} passaram, ${falhas} falharam`); process.exit(falhas ? 1 : 0);
