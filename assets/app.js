/* Cardápio Mônica Lanches — lê os preços da planilha do Google e monta a página. */
(function () {
  "use strict";
  var CFG = window.CARDAPIO_CONFIG;

  /* Cópia de segurança: usada só se a planilha não responder e não houver
     nenhuma versão guardada no aparelho do cliente. */
  var RESERVA_ITENS = [
    ["Tapiocas","Presunto e queijo","",null,"SIM"],["Tapiocas","Queijo","",null,"SIM"],
    ["Tapiocas","Calabresa","já vem com queijo",null,"SIM"],["Tapiocas","Frango","já vem com queijo",null,"SIM"],
    ["Tapiocas","Carne seca","já vem com queijo",null,"SIM"],["Tapiocas","Ovo","sem queijo",null,"SIM"],
    ["Panquecas","Panqueca","frango, presunto e queijo, carne moída ou queijo",15,"SIM"],
    ["Panquecas","Panqueca de carne seca","",17,"SIM"],
    ["Mistos","Misto simples (pão francês)","presunto e queijo",10,"SIM"],
    ["Mistos","Misto simples (pão de forma)","presunto e queijo",8,"SIM"],
    ["Mistos","Misto completo","presunto, queijo e ovo",10,"SIM"],
    ["Cuscuz","Cuscuz recheado","carne seca, frango, queijo, calabresa, bacon ou ovo",10,"SIM"],
    ["Mini pizzas","Mini pizza","frango, presunto e queijo, queijo, calabresa ou bacon",10,"SIM"],
    ["Omelete","Omelete","",12,"SIM"],
    ["Lanchinhos","Pão de queijo","",2,"SIM"],["Lanchinhos","Biscoito de queijo","",3,"SIM"],
    ["Lanchinhos","Bolinho de tapioca","",2,"SIM"],
    ["Sobremesas","Pudim","",5,"SIM"],["Sobremesas","Salada de frutas","250 ml",6,"SIM"],
    ["Bebidas","Café","com ou sem açúcar",3,"SIM"],["Bebidas","Café com leite","200 ml",4,"SIM"],
    ["Bebidas","Suco de laranja","",null,"SIM"],["Bebidas","Suco em lata","",null,"SIM"],
    ["Refrigerantes","Pitula","",null,"SIM"],["Refrigerantes","Lata","350 ml",null,"SIM"],
    ["Refrigerantes","600 ml","",null,"SIM"]
  ];
  var RESERVA_INFO = { "Adicional": "Adicional R$ 2,00 cada" };

  var CHAVE_LOCAL = "monica-lanches-cardapio-v1";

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

  function valor(cel) {
    if (!cel || cel.v === null || cel.v === undefined) return null;
    return cel.v;
  }
  function texto(cel) {
    var v = valor(cel);
    return v === null ? "" : String(v).trim();
  }

  function tabelaParaItens(t) {
    return t.rows.map(function (r) {
      var c = r.c || [];
      var preco = valor(c[3]);
      if (typeof preco === "string") {
        preco = parseFloat(preco.replace(/[^\d,.-]/g, "").replace(",", "."));
      }
      if (typeof preco !== "number" || isNaN(preco)) preco = null;
      return [texto(c[0]), texto(c[1]), texto(c[2]), preco, texto(c[4]) || "SIM"];
    }).filter(function (i) { return i[0] && i[1]; });
  }
  function tabelaParaInfo(t) {
    var info = {};
    t.rows.forEach(function (r) {
      var c = r.c || [];
      var k = texto(c[0]); if (!k) return;
      info[k] = texto(c[1]);
    });
    return info;
  }

  /* ---------- montagem da página ---------- */
  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt !== undefined && txt !== null) e.textContent = txt;
    return e;
  }
  function dinheiro(n) {
    return "R$ " + n.toFixed(2).replace(".", ",");
  }
  function slug(s) {
    return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-");
  }
  function disponivel(v) {
    var s = String(v || "").trim().toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    return s !== "NAO" && s !== "N";
  }

  function montar(itens, info) {
    // agrupa por seção, mantendo a ordem da planilha
    var ordem = [], grupos = {};
    itens.forEach(function (i) {
      if (!disponivel(i[4])) return;
      if (!grupos[i[0]]) { grupos[i[0]] = []; ordem.push(i[0]); }
      grupos[i[0]].push(i);
    });

    var nav = document.getElementById("nav");
    var main = document.getElementById("secoes");
    nav.textContent = ""; main.textContent = "";

    ordem.forEach(function (sec, idx) {
      var id = "s-" + slug(sec);
      var a = el("a", "chip", sec); a.href = "#" + id; nav.appendChild(a);

      var box = el("section", "secao " + (idx % 2 ? "lilas" : "creme"));
      box.id = id;
      box.appendChild(el("h2", null, sec));
      var ul = el("ul", "itens");
      grupos[sec].forEach(function (i) {
        var li = el("li", "item");
        var info1 = el("div", "item-info");
        info1.appendChild(el("span", "item-nome", i[1]));
        if (i[2]) info1.appendChild(el("span", "item-det", i[2]));
        li.appendChild(info1);
        li.appendChild(el("span", "pontos"));
        li.appendChild(i[3] === null
          ? el("span", "preco consulte", "Consulte")
          : el("span", "preco", dinheiro(i[3])));
        ul.appendChild(li);
      });
      box.appendChild(ul);
      main.appendChild(box);
    });

    // aviso do dia
    var aviso = document.getElementById("aviso");
    if (info["Aviso do dia"]) { aviso.textContent = info["Aviso do dia"]; aviso.hidden = false; }
    else aviso.hidden = true;

    // selo do adicional
    var ad = document.getElementById("adicional");
    if (info["Adicional"]) { ad.textContent = info["Adicional"]; ad.hidden = false; }
    else ad.hidden = true;

    // contatos
    var cont = document.getElementById("contatos");
    cont.textContent = "";
    var zap = (info["WhatsApp"] || "").replace(/\D/g, "");
    if (zap) {
      if (zap.length <= 11) zap = "55" + zap;
      var bz = el("a", "botao", "Pedir pelo WhatsApp");
      bz.href = "https://wa.me/" + zap; bz.target = "_blank"; bz.rel = "noopener";
      cont.appendChild(bz);
    }
    var insta = (info["Instagram"] || "").replace(/^@/, "").replace(/[^\w.]/g, "");
    if (insta) {
      var bi = el("a", "botao claro", "@" + insta);
      bi.href = "https://instagram.com/" + insta; bi.target = "_blank"; bi.rel = "noopener";
      cont.appendChild(bi);
    }
    var extra = document.getElementById("extra");
    extra.textContent = "";
    if (info["Horário"]) extra.appendChild(el("p", null, info["Horário"]));
    if (info["Endereço"]) extra.appendChild(el("p", null, info["Endereço"]));

    document.body.classList.remove("carregando");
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
    .catch(function () {
      if (!guardado) montar(RESERVA_ITENS, RESERVA_INFO);
    });
})();
