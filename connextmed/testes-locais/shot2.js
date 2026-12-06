const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const c = await b.newContext(devices['iPhone 13']); const p = await c.newPage();
  const erros = []; p.on('pageerror', e => erros.push(e.message));
  await p.goto('file://' + __dirname + '/previa.html'); await p.waitForTimeout(600);
  await p.click('#bNovo'); await p.waitForTimeout(500);
  await (await p.$('#cadastro')).screenshot({ path: 'shot-cadastro.png' });
  console.log('erros', erros); await b.close();
})();
