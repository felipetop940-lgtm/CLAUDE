const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const url = 'file://' + __dirname + '/previa.html';
  for (const [nome, ctxOpts] of [['desktop', { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 }], ['celular', devices['iPhone 13']]]) {
    const c = await b.newContext(ctxOpts); const p = await c.newPage();
    const erros = []; p.on('pageerror', e => erros.push(e.message)); p.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
    await p.goto(url); await p.waitForTimeout(800);
    await p.fill('#q', 'maria eduarda silva'); await p.click('#bBusca'); await p.waitForTimeout(500);
    await p.click('.match >> nth=0'); await p.waitForTimeout(900);
    await p.screenshot({ path: `shot-${nome}.png`, fullPage: true });
    console.log(nome, 'erros:', erros);
  }
  await b.close();
})();
