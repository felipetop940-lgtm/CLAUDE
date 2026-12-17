/* Aura Med · comportamentos comuns (landing e inscrição) */
(function () {
  var C = window.AURA || {};
  var brl = function (v) { return "R$ " + Number(v).toLocaleString("pt-BR", { minimumFractionDigits: v % 1 ? 2 : 0 }); };
  var waUrl = C.whatsapp ? "https://wa.me/" + C.whatsapp + "?text=" + encodeURIComponent("Olá! Tenho uma dúvida sobre o " + C.evento + ".") : "#";
  var vals = Object.assign({}, C, {
    valorTexto: brl(C.valor),
    valorNumero: Number(C.valor).toLocaleString("pt-BR"),
    proximoLoteTexto: C.proximoLote ? brl(C.proximoLote) : "",
    whatsappUrl: waUrl,
    emailUrl: C.emailContato ? "mailto:" + C.emailContato : "#"
  });
  // Pixel da Meta (só carrega se houver ID no config.js)
  var track = function () {};
  if (/^\d{6,20}$/.test(String(C.metaPixel || ""))) {
    !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
      if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v;
      s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
    window.fbq("init", String(C.metaPixel));
    window.fbq("track", "PageView");
    track = function (ev, params, id) { try { window.fbq("track", ev, params || {}, id ? { eventID: id } : undefined); } catch (e) {} };
  }
  window.AURA_FMT = { brl: brl, waUrl: waUrl, track: track };

  // Sem próximo lote configurado, some o aviso
  if (!C.proximoLote) document.querySelectorAll("[data-lote-next]").forEach(function (el) { el.hidden = true; });

  // Inscrições encerradas: botões de inscrição viram aviso
  if (C.inscricoesAbertas === false) {
    document.querySelectorAll('a[href="inscricao.html"], a[href="#inscricao"]').forEach(function (a) {
      a.removeAttribute("href"); a.classList.add("off"); a.setAttribute("aria-disabled", "true");
      a.textContent = "Inscrições encerradas";
    });
  }

  // Preenche textos e links a partir do config.js; marcadores [..] ficam destacados
  document.querySelectorAll("[data-cfg]").forEach(function (el) {
    var v = vals[el.getAttribute("data-cfg")];
    if (v === undefined || v === "") return;
    el.textContent = v;
    if (/^\[.*\]$/.test(String(v))) el.classList.add("mark");
  });
  document.querySelectorAll("[data-cfg-href]").forEach(function (el) {
    var v = vals[el.getAttribute("data-cfg-href")];
    if (v && v !== "#") el.setAttribute("href", v);
    else el.hidden = true; // sem o dado (ex.: WhatsApp), o link some em vez de ficar quebrado
  });
  var ano = document.getElementById("ano");
  if (ano) ano.textContent = new Date().getFullYear();

  // Topo fica sólido ao rolar; CTA fixo no celular depois do hero
  var nav = document.getElementById("nav");
  var sticky = document.getElementById("stickyCta");
  var onScroll = function () {
    var y = window.scrollY;
    if (nav) nav.classList.toggle("solid", y > 30);
    if (sticky) {
      var nearEnd = window.innerHeight + y > document.body.scrollHeight - 420;
      sticky.classList.toggle("show", y > window.innerHeight * 0.8 && !nearEnd);
    }
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // Entrada suave dos blocos
  var els = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    els.forEach(function (el, i) { el.style.transitionDelay = (i % 3) * 80 + "ms"; io.observe(el); });
  } else {
    els.forEach(function (el) { el.classList.add("in"); });
  }
})();
