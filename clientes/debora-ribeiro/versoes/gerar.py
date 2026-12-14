#!/usr/bin/env python3
"""VERSÃO 2 (teste): site com abertura animada (tela que se abre).
Não faz parte do site oficial. Gera versoes/versao-2-abertura.html a partir de ../preview-debora.html.
Uso: python3 gerar.py
"""
import re
from pathlib import Path

HERE = Path(__file__).parent
src = (HERE.parent / "preview-debora.html").read_text()

INTRO = '''<div class="op" id="op" role="presentation" aria-hidden="true">
  <div class="op__half op__half--l"></div>
  <div class="op__half op__half--r"></div>
  <span class="op__seam"></span>
  <div class="op__dust"></div>
  <div class="op__center">
    <span class="op__halo"></span>
    <svg class="op__mark" viewBox="0 0 836 572">
      <use class="op__stroke" href="#logo-mark"/>
      <use class="op__fill" href="#logo-mark" fill="url(#gold)"/>
    </svg>
    <svg class="op__nome" viewBox="0 0 4256 352"><use href="#logo-nome"/></svg>
    <span class="op__line"></span>
    <svg class="op__gineco" viewBox="0 0 1928 140"><use href="#logo-gineco"/></svg>
  </div>
  <span class="op__skip">toque para entrar</span>
</div>'''

CSS = '''<style>
/* ===== TESTE · abertura animada ===== */
.intro { display: none !important; }
html.op-wait { overflow: hidden; }
.op { position: fixed; inset: 0; z-index: 300; display: grid; place-items: center; cursor: pointer; }
.op__half { position: absolute; top: 0; bottom: 0; width: 50.5%; transition: transform 1.25s cubic-bezier(.76,0,.24,1); }
.op__half--l { left: 0; background: radial-gradient(120% 70% at 100% 50%, #5A1838, #2A0818 70%, #1C0510); }
.op__half--r { right: 0; background: radial-gradient(120% 70% at 0% 50%, #5A1838, #2A0818 70%, #1C0510); }
.op__half::after { content: ""; position: absolute; inset: 0; opacity: .35; background: repeating-linear-gradient(90deg, transparent 0 89px, rgba(233,203,137,.06) 89px 90px); }
.op__seam { position: absolute; left: 50%; top: 0; bottom: 0; width: 1px; margin-left: -.5px; background: linear-gradient(180deg, transparent, #E9CB89 30%, #FFF4D2 50%, #E9CB89 70%, transparent); transform: scaleY(0); opacity: .0; transition: opacity .6s, transform .9s cubic-bezier(.16,1,.3,1); }
.op__center { position: relative; display: flex; flex-direction: column; align-items: center; gap: 18px; transition: opacity .7s cubic-bezier(.16,1,.3,1), transform .9s cubic-bezier(.16,1,.3,1), filter .7s; }
.op__halo { position: absolute; left: 50%; top: 36%; width: 420px; height: 420px; margin: -210px 0 0 -210px; border-radius: 50%; background: radial-gradient(closest-side, rgba(233,203,137,.22), transparent 70%); opacity: 0; transform: scale(.6); animation: op-halo 2.4s cubic-bezier(.16,1,.3,1) .5s forwards; }
.op__mark { width: min(46vw, 210px); height: auto; overflow: visible; }
.op__stroke { fill: transparent; stroke: #E9CB89; stroke-width: 3.2; stroke-dasharray: 5200; stroke-dashoffset: 5200; animation: op-draw 1.7s cubic-bezier(.65,0,.35,1) .25s forwards, op-fadeout .6s ease 1.9s forwards; }
.op__fill { opacity: 0; animation: op-in .9s ease 1.35s forwards; }
.op__mark { -webkit-mask-image: linear-gradient(100deg, #000 40%, rgba(0,0,0,.55) 50%, #000 60%); -webkit-mask-size: 300% 100%; -webkit-mask-position: 100% 0; mask-image: linear-gradient(100deg, #000 40%, rgba(0,0,0,.55) 50%, #000 60%); mask-size: 300% 100%; mask-position: 100% 0; animation: op-sheen 1.1s ease 2.2s forwards; }
.op__nome { width: min(78vw, 400px); height: auto; fill: #F7ECD8; clip-path: inset(0 50% 0 50%); opacity: 0; animation: op-open-x 1.1s cubic-bezier(.16,1,.3,1) 1.6s forwards; }
.op__line { width: 0; height: 1px; background: linear-gradient(90deg, transparent, #E9CB89, transparent); animation: op-line 1s cubic-bezier(.16,1,.3,1) 1.9s forwards; }
.op__gineco { width: min(38vw, 180px); height: auto; fill: #E6C988; opacity: 0; letter-spacing: 0; transform: translateY(8px); animation: op-up .9s cubic-bezier(.16,1,.3,1) 2.15s forwards; }
.op__skip { position: absolute; bottom: max(28px, env(safe-area-inset-bottom)); font: 600 .62rem/1 Montserrat, system-ui, sans-serif; letter-spacing: .3em; text-transform: uppercase; color: rgba(233,203,137,.45); opacity: 0; animation: op-in .8s ease 1.2s forwards; transition: opacity .4s; }
.op__dust i { position: absolute; width: 3px; height: 3px; border-radius: 50%; background: #F4E0A9; box-shadow: 0 0 8px rgba(244,224,169,.8); opacity: 0; animation: op-dust var(--t) ease-in-out var(--d) infinite; }
/* saída: conteúdo sobe e some, a costura acende e as metades se abrem */
.op.is-out .op__center { opacity: 0; transform: translateY(-14px) scale(1.04); filter: blur(4px); }
.op.is-out .op__skip { animation: none; opacity: 0; }
.op.is-out .op__dust { opacity: 0; transition: opacity .4s; }
.op.is-out .op__seam { opacity: 1; transform: scaleY(1); }
.op.is-open .op__half--l { transform: translateX(-101%); }
.op.is-open .op__half--r { transform: translateX(101%); }
.op.is-open .op__seam { opacity: 0; transition: opacity .35s; }
.op.is-gone { display: none; }
@keyframes op-draw { to { stroke-dashoffset: 0; } }
@keyframes op-fadeout { to { opacity: 0; } }
@keyframes op-in { to { opacity: 1; } }
@keyframes op-halo { to { opacity: 1; transform: none; } }
@keyframes op-sheen { to { -webkit-mask-position: 0 0; mask-position: 0 0; } }
@keyframes op-open-x { 0% { opacity: 1; } to { opacity: 1; clip-path: inset(0 0 0 0); } }
@keyframes op-line { to { width: min(60vw, 300px); } }
@keyframes op-up { to { opacity: 1; transform: none; } }
@keyframes op-dust { 0% { opacity: 0; transform: translateY(0); } 30% { opacity: .7; } 100% { opacity: 0; transform: translateY(-80px); } }
/* o site por trás: topo espera a abertura e entra com leve aproximação */
.op-wait .hero .reveal { opacity: 0 !important; transform: translateY(26px) !important; }
.op-wait .w > span { transform: translateY(105%) !important; }
.w > span { transition-delay: calc(.35s + var(--d) * 60ms) !important; }
.op-reveal .hero__grid { animation: op-zoom 1.6s cubic-bezier(.16,1,.3,1) both; }
.op-reveal .hero .reveal { transition-delay: .5s !important; }
@keyframes op-zoom { from { transform: scale(1.06); opacity: .4; } to { transform: none; opacity: 1; } }
.op-wait .wa-bar { transform: translateY(120px) !important; }
@media (prefers-reduced-motion: reduce) { .op { display: none; } }
</style>
'''

JS = '''<script>
(function () {
  var root = document.documentElement, op = document.getElementById('op');
  if (!op || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  root.classList.add('op-wait');
  // poeira dourada discreta
  var dust = op.querySelector('.op__dust');
  for (var i = 0; i < 14; i++) {
    var d = document.createElement('i');
    d.style.left = (20 + Math.random() * 60) + '%'; d.style.top = (35 + Math.random() * 40) + '%';
    d.style.setProperty('--t', (2.6 + Math.random() * 2) + 's'); d.style.setProperty('--d', (.6 + Math.random() * 1.6) + 's');
    dust.appendChild(d);
  }
  var timers = [], done = false;
  function open(fast) {
    if (done) return; done = true;
    timers.forEach(clearTimeout);
    op.classList.add('is-out');
    setTimeout(function () {
      op.classList.add('is-open');
      root.classList.remove('op-wait'); root.classList.add('op-reveal');
      window.scrollTo(0, 0);
    }, fast ? 150 : 380);
    setTimeout(function () { op.classList.add('is-gone'); }, fast ? 1500 : 1750);
  }
  timers.push(setTimeout(function () { open(false); }, 3300));
  op.addEventListener('click', function () { open(true); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') open(true); });
})();
</script>
'''

out = re.sub(r'<div class="intro" aria-hidden="true">.*?</div>', lambda m: INTRO, src, count=1, flags=re.S)
assert INTRO in out
out = out.replace("</head>", CSS + "</head>", 1)
# o script da abertura roda logo depois da marcação dela, antes do resto da página
out = out.replace(INTRO, INTRO + "\n" + JS, 1)
out = out.replace("<title>", "<title>V2 abertura · ", 1)
(HERE / "versao-2-abertura.html").write_text(out)
print("ok", len(out) // 1024, "KB")
