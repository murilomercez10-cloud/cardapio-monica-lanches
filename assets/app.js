/* Cardápio Mônica Lanches — lê os preços da planilha do Google e monta a página
   no visual do cardápio v2 (painéis creme e lilás + faixa roxa de bebidas). */
(function () {
  "use strict";
  var CFG = window.CARDAPIO_CONFIG;

  // Seções que vão para o painel da esquerda (creme). As demais vão para o da direita (lilás).
  var ESQUERDA = ["tapiocas", "panquecas", "mistos"];
  // Seções que vão para a faixa roxa de BEBIDAS.
  var FAIXA = ["cafe e suco", "cafe e sucos", "bebidas", "sucos", "refrigerantes", "refris"];

  /* Cópia de segurança: usada só se a planilha não responder e não houver
     nenhuma versão guardada no aparelho do cliente.
     Formato: [seção, item, detalhe, sabores, preço, disponível] */
  var RESERVA_ITENS = [
    ["Tapiocas","Presunto e queijo","","",null,"SIM"],["Tapiocas","Queijo","","",null,"SIM"],
    ["Tapiocas","Calabresa","","",null,"SIM"],["Tapiocas","Frango","","",null,"SIM"],
    ["Tapiocas","Carne seca","","",null,"SIM"],["Tapiocas","Ovo","","",null,"SIM"],
    ["Tapiocas","","Calabresa, frango e carne seca já vão com queijo. A de ovo vai sem queijo (só se pedir).","",null,"SIM"],
    ["Panquecas","Panqueca","","Frango, Presunto e queijo, Carne moída, Queijo",15,"SIM"],
    ["Panquecas","Panqueca de carne seca","","",17,"SIM"],
    ["Mistos","","Simples: presunto e queijo. Completo: presunto, queijo, ovo e tomate.","",null,"SIM"],
    ["Mistos","Simples no pão francês","","",10,"SIM"],["Mistos","Simples no pão de forma","","",8,"SIM"],
    ["Mistos","Completo","","",10,"SIM"],
    ["Cuscuz","Cuscuz recheado","","Carne seca, Frango, Queijo, Calabresa, Bacon, Ovo",10,"SIM"],
    ["Mini pizzas","Mini pizza","","Frango, Presunto e queijo, Queijo, Calabresa, Bacon",10,"SIM"],
    ["Omelete","Omelete","Presunto, queijo, tomate e cebola. Tire ou acrescente o que quiser","",12,"SIM"],
    ["Lanchinhos","Pão de queijo","","",2,"SIM"],["Lanchinhos","Biscoito de queijo","","",3,"SIM"],
    ["Lanchinhos","Bolinho de tapioca","","",2,"SIM"],
    ["Sobremesas","Pudim (pedaço)","","",5,"SIM"],["Sobremesas","Salada de frutas","Pote de 250 ml","",6,"SIM"],
    ["Café e suco","Café","Com ou sem açúcar","",3,"SIM"],["Café e suco","Café com leite (200 ml)","","",4,"SIM"],
    ["Café e suco","Suco de laranja","","",null,"SIM"],["Café e suco","Suco em lata","","",null,"SIM"],
    ["Refrigerantes","Pitula","","",null,"SIM"],["Refrigerantes","Lata","","",null,"SIM"],
    ["Refrigerantes","600 ml","","",null,"SIM"]
  ];
  var RESERVA_INFO = {
    "Adicional": "ADICIONAL em qualquer lanche R$ 2,00 cada",
    "Frase abaixo do nome": "TAPIOCAS • PANQUECAS • CUSCUZ • MISTOS • MINI PIZZAS"
  };

  var CHAVE_LOCAL = "monica-lanches-cardapio-v2";

  /* ---------- leitura da planilha (JSONP do Google, sem servidor) ---------- */
  function lerAba(gid) {
    return new Promise(function (ok, falha) {
      var nome = "__cb_" + gid + "_" + Date.now();
      var s = document.createElement("script");
      var timer = setTimeout(function () { limpar(); falha(new Error("tempo esgotado")); }, 9000);
      function limpar() { clearTimeout(timer); try { delete window[nome]; } catch (e) { window[nome] = undefined; } s.remove(); }
      window[nome] = function (resp) {
        limpar();
        if (!resp || resp.status === "error" || !resp.table) return falha(new Error("planilha indisponível"));
        ok(resp.table);
      };
      s.onerror = function () { limpar(); falha(new Error("falha de rede")); };
      s.src = "https://docs.google.com/spreadsheets/d/" + CFG.planilhaId +
        "/gviz/tq?gid=" + gid + "&headers=1&tqx=out:json;responseHandler:" + nome +
        "&_=" + Date.now();
      document.head.appendChild(s);
    });
  }

  function valor(cel) { return (!cel || cel.v === null || cel.v === undefined) ? null : cel.v; }
  function texto(cel) { var v = valor(cel); return v === null ? "" : String(v).trim(); }

  function tabelaParaItens(t) {
    return t.rows.map(function (r) {
      var c = r.c || [];
      var preco = valor(c[4]);
      if (typeof preco === "string") preco = parseFloat(preco.replace(/[^\d,.-]/g, "").replace(",", "."));
      if (typeof preco !== "number" || isNaN(preco)) preco = null;
      return [texto(c[0]), texto(c[1]), texto(c[2]), texto(c[3]), preco, texto(c[5]) || "SIM"];
    }).filter(function (i) { return i[0] && (i[1] || i[2]); });
  }
  function tabelaParaInfo(t) {
    var info = {};
    t.rows.forEach(function (r) {
      var c = r.c || [], k = texto(c[0]);
      if (k) info[k] = texto(c[1]);
    });
    return info;
  }

  /* ---------- montagem ---------- */
  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt !== undefined && txt !== null) e.textContent = txt;
    return e;
  }
  function chave(s) { return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim(); }
  function dinheiro(n) { return "R$ " + n.toFixed(2).replace(".", ","); }
  function disponivel(v) { var s = chave(String(v || "")); return s !== "nao" && s !== "n"; }

  function montarItem(i) {
    var frag = document.createDocumentFragment();
    if (!i[1]) { frag.appendChild(el("div", "recado", i[2])); return frag; }
    var box = el("div", "item");
    var linha = el("div", "linha");
    linha.appendChild(el("span", "nome", i[1]));
    linha.appendChild(el("span", "pontos"));
    linha.appendChild(i[4] === null ? el("span", "preco consulte", "Consulte") : el("span", "preco", dinheiro(i[4])));
    box.appendChild(linha);
    if (i[2]) box.appendChild(el("div", "det", i[2]));
    frag.appendChild(box);
    if (i[3]) {
      var selos = el("div", "selos");
      i[3].split(/[,;]/).map(function (s) { return s.trim(); }).filter(Boolean)
        .forEach(function (s) { selos.appendChild(el("span", null, s)); });
      frag.appendChild(selos);
    }
    return frag;
  }

  function montar(itens, info) {
    var ordem = [], grupos = {};
    itens.forEach(function (i) {
      if (!disponivel(i[5])) return;
      if (!grupos[i[0]]) { grupos[i[0]] = []; ordem.push(i[0]); }
      grupos[i[0]].push(i);
    });

    var esq = document.getElementById("painel-esq");
    var dir = document.getElementById("painel-dir");
    var col = document.getElementById("faixa-colunas");
    esq.textContent = ""; dir.textContent = ""; col.textContent = "";

    ordem.forEach(function (sec) {
      var lista = grupos[sec];
      if (!lista.some(function (i) { return i[1]; })) return; // só recado, sem itens
      var k = chave(sec);
      var wrap = el("div", "secao");
      if (FAIXA.indexOf(k) >= 0) {
        wrap.appendChild(el("h3", null, sec));
        lista.forEach(function (i) { wrap.appendChild(montarItem(i)); });
        col.appendChild(wrap);
        return;
      }
      var h = el("h2");
      h.appendChild(el("span", "losango")); h.lastChild.setAttribute("aria-hidden", "true");
      h.appendChild(document.createTextNode(sec));
      h.appendChild(el("span", "losango")); h.lastChild.setAttribute("aria-hidden", "true");
      wrap.appendChild(h);
      lista.forEach(function (i) { wrap.appendChild(montarItem(i)); });
      (ESQUERDA.indexOf(k) >= 0 ? esq : dir).appendChild(wrap);
    });
    // se um painel ficar vazio, o outro ocupa a largura toda
    document.getElementById("faixa").hidden = !col.children.length;

    document.getElementById("frase").textContent = info["Frase abaixo do nome"] || "";

    var aviso = document.getElementById("aviso");
    aviso.textContent = info["Aviso do dia"] || "";
    aviso.hidden = !info["Aviso do dia"];

    var ad = info["Adicional"] || "", adEl = document.getElementById("adicional");
    adEl.textContent = "";
    var pos = ad.search(/R\$/);
    if (pos > 0) { adEl.appendChild(el("span", null, ad.slice(0, pos).trim())); adEl.appendChild(el("b", null, ad.slice(pos).trim())); }
    else adEl.textContent = ad;
    document.getElementById("adicional-wrap").hidden = !ad;

    var zap = (info["WhatsApp"] || "").replace(/\D/g, ""), bz = document.getElementById("bt-zap");
    if (zap.length >= 10) {
      var local = zap.length > 11 ? zap.slice(-11) : zap;
      document.getElementById("tx-zap").textContent =
        "(" + local.slice(0, 2) + ") " + local.slice(2, -4) + "-" + local.slice(-4);
      bz.href = "https://wa.me/" + (zap.length <= 11 ? "55" + zap : zap);
      bz.hidden = false;
    } else bz.hidden = true;

    var insta = (info["Instagram"] || "").replace(/^@/, "").replace(/[^\w.]/g, ""), bi = document.getElementById("bt-insta");
    if (insta) {
      document.getElementById("tx-insta").textContent = "@" + insta;
      bi.href = "https://instagram.com/" + insta;
      bi.hidden = false;
    } else bi.hidden = true;

    var extra = document.getElementById("extra");
    extra.textContent = "";
    if (info["Horário"]) extra.appendChild(el("p", null, info["Horário"]));
    if (info["Endereço"]) extra.appendChild(el("p", null, info["Endereço"]));
  }

  /* ---------- fluxo: mostra o guardado na hora, depois atualiza ---------- */
  var guardado = null;
  try { guardado = JSON.parse(localStorage.getItem(CHAVE_LOCAL)); } catch (e) {}
  if (guardado && guardado.itens) montar(guardado.itens, guardado.info || {});

  Promise.all([lerAba(CFG.abaCardapio), lerAba(CFG.abaInformacoes).catch(function () { return null; })])
    .then(function (res) {
      var itens = tabelaParaItens(res[0]);
      if (!itens.length) throw new Error("planilha vazia");
      var info = res[1] ? tabelaParaInfo(res[1]) : (guardado && guardado.info) || RESERVA_INFO;
      montar(itens, info);
      try { localStorage.setItem(CHAVE_LOCAL, JSON.stringify({ itens: itens, info: info, em: Date.now() })); } catch (e) {}
    })
    .catch(function () { if (!guardado) montar(RESERVA_ITENS, RESERVA_INFO); });
})();
