/* Aura Med · fluxo de inscrição: dados → Pix → confirmação */
(function () {
  var C = window.AURA;
  var $ = function (id) { return document.getElementById(id); };
  var KEY = "aura-psm-inscricao";
  var poll = null, tick = null;
  var FMT = window.AURA_FMT;
  var cupom = null; // { codigo, pct, valor } depois de aplicado

  // ---------- Estados ----------
  var UFS = "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ");
  UFS.forEach(function (u) { var o = document.createElement("option"); o.textContent = u; $("uf").appendChild(o); });

  // ---------- Máscaras ----------
  var digits = function (s) { return String(s).replace(/\D/g, ""); };
  $("cpf").addEventListener("input", function (e) {
    var d = digits(e.target.value).slice(0, 11);
    e.target.value = d.replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2");
  });
  $("whatsapp").addEventListener("input", function (e) {
    var d = digits(e.target.value).slice(0, 11);
    e.target.value = d.length > 10 ? d.replace(/(\d{2})(\d{5})(\d{0,4})/, "($1) $2-$3")
      : d.replace(/(\d{2})(\d{0,4})(\d{0,4})/, function (_, a, b, c) { return "(" + a + (b ? ") " + b : "") + (c ? "-" + c : ""); });
  });

  // ---------- Validação ----------
  function cpfOk(c) {
    c = digits(c);
    if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
    for (var t = 9; t < 11; t++) {
      var s = 0;
      for (var i = 0; i < t; i++) s += +c[i] * (t + 1 - i);
      if (((s * 10) % 11) % 10 !== +c[t]) return false;
    }
    return true;
  }
  var rules = {
    nome: function (v) { return v.trim().split(/\s+/).length >= 2 && v.trim().length >= 5; },
    email: function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()); },
    email2: function (v) { return v.trim().toLowerCase() === $("email").value.trim().toLowerCase() && v.trim() !== ""; },
    cpf: cpfOk,
    whatsapp: function (v) { return digits(v).length >= 10; },
    categoria: function (v) { return !!v; },
    periodo: function (v) { return v.trim().length >= 1; },
    instituicao: function (v) { return v.trim().length >= 2; },
    cidade: function (v) { return v.trim().length >= 2; },
    uf: function (v) { return !!v; }
  };
  function validate() {
    var first = null;
    Object.keys(rules).forEach(function (k) {
      var el = $(k), ok = rules[k](el.value);
      el.closest(".field").classList.toggle("err", !ok);
      if (!ok && !first) first = el;
    });
    var aceite = $("aceite").checked;
    $("fAceite").classList.toggle("err", !aceite);
    if (!aceite && !first) first = $("aceite");
    if (first) first.focus();
    return !first;
  }
  Object.keys(rules).forEach(function (k) {
    $(k).addEventListener("blur", function () { if (this.value) this.closest(".field").classList.toggle("err", !rules[k](this.value)); });
    $(k).addEventListener("input", function () { this.closest(".field").classList.remove("err"); });
  });

  function data() {
    return {
      nome: $("nome").value.trim().replace(/\s+/g, " "),
      email: $("email").value.trim().toLowerCase(),
      cpf: digits($("cpf").value),
      whatsapp: digits($("whatsapp").value),
      categoria: $("categoria").value,
      periodo: $("periodo").value.trim(),
      instituicao: $("instituicao").value.trim(),
      cidade: $("cidade").value.trim(),
      uf: $("uf").value,
      origem: $("origem").value,
      cupom: cupom ? cupom.codigo : ""
    };
  }

  // ---------- Cupom de desconto ----------
  var normCupom = function (c) { return String(c || "").toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 24); };
  function setTotal(valor, cheio) {
    document.querySelectorAll(".js-valor").forEach(function (el) { el.textContent = FMT.brl(valor); });
    var de = $("totDe");
    de.hidden = !(cheio && cheio > valor);
    de.textContent = cheio ? FMT.brl(cheio) : "";
  }
  function showCupom(c) {
    cupom = c;
    $("fCupom").classList.remove("err");
    $("cupomOk").hidden = !c;
    if (c) $("cupomOk").innerHTML = "Cupom <b>" + c.codigo + "</b> aplicado: " + c.pct + "% de desconto";
    setTotal(c ? c.valor : C.valor, c ? C.valor : 0);
  }
  // Confere o cupom (no servidor quando é Mercado Pago; no config.js nos outros modos)
  function checarCupom(codigo) {
    if (C.pagamento === "mercadopago") {
      return fetch(C.api + "/cupom?codigo=" + encodeURIComponent(codigo), { cache: "no-store" })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) { return j && j.valido ? { codigo: j.codigo, pct: j.pct, valor: j.valor } : null; });
    }
    var pct = (C.cupons || {})[codigo];
    return Promise.resolve(pct ? { codigo: codigo, pct: pct, valor: Math.round(C.valor * (100 - pct)) / 100 } : null);
  }
  function aplicarCupom() {
    var codigo = normCupom($("cupom").value);
    $("cupom").value = codigo;
    if (!codigo) { showCupom(null); return Promise.resolve(true); }
    if (cupom && cupom.codigo === codigo) return Promise.resolve(true);
    var b = $("btnCupom"); b.disabled = true; b.textContent = "...";
    return checarCupom(codigo).catch(function () { return null; }).then(function (c) {
      b.disabled = false; b.textContent = "Aplicar";
      showCupom(c);
      if (!c) $("fCupom").classList.add("err");
      return !!c;
    });
  }
  $("btnCupom").addEventListener("click", aplicarCupom);
  $("cupom").addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); aplicarCupom(); } });
  $("cupom").addEventListener("input", function () {
    $("fCupom").classList.remove("err");
    if (cupom && normCupom(this.value) !== cupom.codigo) showCupom(null);
  });
  // Link com cupom: inscricao.html?cupom=PUC10 já chega aplicado (bom para embaixadores)
  var qCupom = normCupom(new URLSearchParams(location.search).get("cupom") || (location.hash.split("cupom=")[1] || ""));
  if (qCupom && !(load() || {}).qr_code) { $("cupom").value = qCupom; aplicarCupom(); }

  // ---------- Etapas ----------
  function go(n) {
    [1, 2, 3].forEach(function (i) { $("step" + i).hidden = i !== n; });
    document.querySelectorAll("#stepper .s").forEach(function (s) {
      var i = +s.dataset.step;
      s.classList.toggle("on", i === n);
      s.classList.toggle("done", i < n);
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function alertMsg(id, msg) { var a = $(id); a.innerHTML = msg || ""; a.classList.toggle("show", !!msg); }
  var contato = function () { return C.whatsapp ? ' Se precisar, <a href="' + window.AURA_FMT.waUrl + '" target="_blank" rel="noopener" style="text-decoration:underline">fale com a equipe no WhatsApp</a>.' : ""; };

  function save(s) { try { sessionStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  function load() { try { return JSON.parse(sessionStorage.getItem(KEY) || "null"); } catch (e) { return null; } }
  function clear() { try { sessionStorage.removeItem(KEY); } catch (e) {} }

  function drawQR(code, img64) {
    var box = $("qr");
    box.classList.remove("expired");
    if (img64) { box.innerHTML = '<img alt="QR Code Pix" src="data:image/png;base64,' + img64 + '">'; return; }
    var q = qrcode(0, "M"); q.addData(code); q.make();
    box.innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  }

  function showPix(s) {
    $("pixCode").value = s.qr_code;
    $("pixValor").textContent = FMT.brl(s.valor || C.valor);
    drawQR(s.qr_code, s.qr_code_base64);
    var manual = s.modo === "pix_manual", demo = s.modo === "demo";
    $("waitAuto").hidden = manual || demo;
    $("waitManual").hidden = !manual;
    $("waitDemo").hidden = !demo;
    if (demo) {
      $("pixIntro").textContent = "Pré-visualização do site: aqui aparece o Pix gerado na hora pelo Mercado Pago.";
      $("btnSimular").onclick = function () { showDone(s); };
      go(2);
      return;
    }
    $("pixIntro").textContent = manual
      ? "Pague o Pix abaixo e envie o comprovante no WhatsApp. A equipe confirma sua inscrição e manda os detalhes no seu e-mail."
      : "Sua vaga fica reservada enquanto o código estiver válido. Assim que o pagamento cair, esta tela muda sozinha.";
    if (manual) {
      var d = s.dados;
      var msg = "Olá! Fiz minha inscrição no " + C.evento + " e segue o comprovante do Pix (" + FMT.brl(s.valor || C.valor) + (d.cupom ? ", cupom " + d.cupom : "") + ").\n\n" +
        "Inscrição: " + s.id + "\nNome: " + d.nome + "\nE-mail: " + d.email + "\nCPF: " + d.cpf + "\nWhatsApp: " + d.whatsapp +
        "\n" + d.categoria + " · " + d.periodo + "\n" + d.instituicao + " · " + d.cidade + "/" + d.uf;
      $("btnComprovante").href = C.whatsapp ? "https://wa.me/" + C.whatsapp + "?text=" + encodeURIComponent(msg) : "#";
      $("btnComprovante").onclick = function () {
        setTimeout(function () { showDone(s, true); }, 600);
      };
    } else {
      startPolling(s);
    }
    go(2);
  }

  function showDone(s, manual) {
    stopPolling();
    $("doneEmail").textContent = s.dados.email;
    $("tNome").textContent = s.dados.nome;
    $("tId").textContent = s.id;
    if (!manual && s.modo === "mercadopago") FMT.track("Purchase", { value: s.valor, currency: "BRL", content_name: C.evento }, s.id);
    if (manual) {
      $("doneTitle").textContent = "Inscrição recebida!";
      $("doneText").innerHTML = "Assim que a equipe conferir o comprovante, você recebe a confirmação em <b>" + s.dados.email + "</b>.";
    }
    clear();
    go(3);
  }

  // ---------- Mercado Pago: acompanha o pagamento ----------
  function stopPolling() { clearInterval(poll); clearInterval(tick); poll = tick = null; }
  function startPolling(s) {
    stopPolling();
    var end = new Date(s.expira_em).getTime();
    var render = function () {
      var left = Math.max(0, end - Date.now());
      $("timer").textContent = String(Math.floor(left / 60000)).padStart(2, "0") + ":" + String(Math.floor(left / 1000) % 60).padStart(2, "0");
      if (!left) {
        stopPolling();
        $("qr").classList.add("expired");
        $("waitAuto").hidden = true;
        alertMsg("alert2", 'O código expirou. <a href="#" id="novoPix" style="text-decoration:underline">Gerar um novo Pix</a>.');
        $("novoPix").onclick = function (e) { e.preventDefault(); alertMsg("alert2"); criar(s.dados); };
      }
    };
    render();
    tick = setInterval(render, 1000);
    var check = function () {
      fetch(C.api + "/status?id=" + encodeURIComponent(s.id), { cache: "no-store" })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (r) {
          if (!r) return;
          if (r.status === "approved") showDone(s);
          else if (r.status === "rejected" || r.status === "cancelled") {
            stopPolling();
            alertMsg("alert2", "Este pagamento foi cancelado. Volte e gere um novo Pix." + contato());
          }
        })
        .catch(function () {});
    };
    poll = setInterval(check, 4000);
    document.addEventListener("visibilitychange", function () { if (!document.hidden && poll) check(); });
  }

  function criar(d) {
    var btn = $("btnPagar");
    btn.disabled = true;
    var label = btn.innerHTML;
    btn.textContent = "Gerando seu Pix...";
    alertMsg("alert1");

    if (C.pagamento === "demo") {
      var sd = { modo: "demo", valor: cupom ? cupom.valor : C.valor, id: "DEMO-" + Date.now().toString(36).toUpperCase().slice(-5), dados: d, qr_code: "DEMONSTRACAO AURA MED - NAO E UM PIX - NAO PAGUE" };
      showPix(sd);
      btn.disabled = false; btn.innerHTML = label;
      return;
    }

    if (C.pagamento === "pix_manual") {
      if (!C.pixManual || !C.pixManual.chave || !C.whatsapp) {
        alertMsg("alert1", "Pagamento ainda não configurado. Tente novamente em breve." + contato());
        btn.disabled = false; btn.innerHTML = label; return;
      }
      var id = "PSM" + Date.now().toString(36).toUpperCase().slice(-6);
      var s = {
        modo: "pix_manual", id: id, dados: d, valor: cupom ? cupom.valor : C.valor,
        qr_code: window.PixBR.payload({ chave: C.pixManual.chave, nome: C.pixManual.nome, cidade: C.pixManual.cidade, valor: cupom ? cupom.valor : C.valor, txid: id })
      };
      save(s); showPix(s);
      FMT.track("InitiateCheckout", { value: s.valor, currency: "BRL", content_name: C.evento }, s.id);
      btn.disabled = false; btn.innerHTML = label;
      return;
    }

    fetch(C.api + "/inscricao", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        if (!res.ok || !res.j.qr_code) {
          if ((res.j.campos || []).indexOf("cupom") >= 0) { showCupom(null); $("fCupom").classList.add("err"); }
          throw new Error(res.j.erro || "");
        }
        var s = Object.assign({ modo: "mercadopago", dados: d }, res.j);
        save(s); showPix(s);
        FMT.track("InitiateCheckout", { value: s.valor, currency: "BRL", content_name: C.evento }, s.id);
      })
      .catch(function (e) {
        go(1);
        alertMsg("alert1", (e.message || "Não conseguimos gerar o Pix agora. Tente novamente em instantes.") + contato());
      })
      .finally(function () { btn.disabled = false; btn.innerHTML = label; });
  }

  // ---------- Ações ----------
  $("form").addEventListener("submit", function (e) {
    e.preventDefault();
    if (!validate()) { alertMsg("alert1", "Confira os campos destacados."); return; }
    aplicarCupom().then(function (ok) {
      if (!ok) { alertMsg("alert1", "Esse cupom não vale. Confira o código ou apague o campo para seguir sem cupom."); $("cupom").focus(); return; }
      criar(data());
    });
  });
  $("btnCopy").addEventListener("click", function () {
    var inp = $("pixCode"), b = this;
    var done = function () { b.textContent = "Copiado!"; setTimeout(function () { b.textContent = "Copiar código"; }, 2200); };
    if (navigator.clipboard) navigator.clipboard.writeText(inp.value).then(done, function () { inp.select(); document.execCommand("copy"); done(); });
    else { inp.select(); document.execCommand("copy"); done(); }
  });
  $("btnVoltar").addEventListener("click", function () { stopPolling(); alertMsg("alert2"); go(1); });

  // Volta para o Pix pendente se a pessoa recarregar a página
  var pend = load();
  if (C.inscricoesAbertas === false && !(pend && pend.qr_code)) {
    $("step1").innerHTML = '<h1 class="serif">Inscrições <em>encerradas</em></h1><p class="intro">As vagas desta turma acabaram. Acompanhe o ' +
      '<a href="' + C.instagramUrl + '" target="_blank" rel="noopener" style="text-decoration:underline">' + C.instagram + '</a> para saber da próxima.</p>';
    return;
  }
  if (pend && pend.qr_code) {
    Object.keys(pend.dados || {}).forEach(function (k) { if ($(k)) $(k).value = pend.dados[k]; });
    if ($("email2")) $("email2").value = pend.dados.email;
    if (pend.dados.cupom && pend.valor) showCupom({ codigo: pend.dados.cupom, pct: Math.round((1 - pend.valor / C.valor) * 100), valor: pend.valor });
    if (pend.modo !== "mercadopago" || new Date(pend.expira_em).getTime() > Date.now()) showPix(pend);
    else clear();
  }
})();
