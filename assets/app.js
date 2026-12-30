// Portfólio JuanIan7: liga as opções da abertura ao formulário, transforma fala em texto,
// mostra perguntas rápidas conforme o pedido e envia tudo.
(function () {
  "use strict";
  var cfg = window.PORTFOLIO || {};
  var form = document.getElementById("form-pedido");
  if (!form) return;
  var aviso = document.getElementById("aviso");
  var botao = document.getElementById("enviar");
  var previa = document.getElementById("previa");
  var descricao = document.getElementById("descricao");
  var abertoEm = Date.now();

  if (!cfg.endpoint && previa) previa.classList.add("mostra");

  // Tocar numa opção da abertura já marca a mesma opção no formulário.
  document.querySelectorAll("[data-opcao]").forEach(function (a) {
    a.addEventListener("click", function () {
      var alvo = form.querySelector('input[name="opcao"][value="' + a.getAttribute("data-opcao") + '"]');
      if (alvo) { alvo.checked = true; montarGuia(); }
      setTimeout(function () { descricao.focus({ preventScroll: true }); }, 500);
    });
  });

  function limpar(texto, max) {
    // Tira caracteres de controle e corta no tamanho máximo. O servidor valida de novo.
    return String(texto || "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, max);
  }

  function mostrar(tipo, html) {
    aviso.className = "aviso-form " + tipo;
    aviso.innerHTML = html;
    aviso.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  function escapar(s) {
    return s.replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
  }

  // ---------------------------------------------------------------------------
  // Falar em vez de digitar. Quem transforma a fala em texto é o próprio navegador;
  // o áudio não é gravado nem enviado por este site.
  // ---------------------------------------------------------------------------
  var caixaFalar = document.getElementById("falar");
  var microfone = document.getElementById("microfone");
  var rotMicrofone = document.getElementById("microfone-rot");
  var ouvindo = document.getElementById("ouvindo");
  var dicaFalar = document.getElementById("falar-dica");
  var semFalar = document.getElementById("falar-sem");
  var DICA = "Toque, fale e toque de novo para parar. A fala vira texto para você conferir.";
  var fala = { ativo: false, rec: null, acumulado: "", sessao: "", parcial: "", erro: "" };

  function Reconhecedor() { return window.SpeechRecognition || window.webkitSpeechRecognition; }

  function juntar(a, b) {
    a = (a || "").trim(); b = (b || "").trim();
    return a && b ? a + " " + b : a || b;
  }

  function pintarFala() {
    if (!ouvindo) return;
    var certo = juntar(fala.acumulado, fala.sessao);
    ouvindo.textContent = "";
    if (!certo && !fala.parcial) { ouvindo.textContent = "Ouvindo..."; return; }
    ouvindo.appendChild(document.createTextNode(certo + (certo && fala.parcial ? " " : "")));
    if (fala.parcial) {
      var s = document.createElement("span");
      s.className = "parcial";
      s.textContent = fala.parcial.trim();
      ouvindo.appendChild(s);
    }
  }

  function novaSessao() {
    var R = Reconhecedor();
    var rec = new R();
    fala.rec = rec;
    fala.sessao = ""; fala.parcial = "";
    rec.lang = "pt-BR";
    rec.interimResults = true;
    rec.continuous = false;   // uma frase por vez, religando enquanto o botão está apertado (evita texto repetido no Android)
    rec.maxAlternatives = 1;
    rec.onresult = function (ev) {
      var certo = "", parcial = "";
      for (var i = 0; i < ev.results.length; i++) {
        var r = ev.results[i];
        if (r.isFinal) certo += r[0].transcript + " "; else parcial += r[0].transcript;
      }
      fala.sessao = certo; fala.parcial = parcial;
      pintarFala();
    };
    rec.onerror = function (ev) { if (ev.error !== "no-speech" && ev.error !== "aborted") fala.erro = ev.error; };
    rec.onend = function () {
      fala.acumulado = juntar(fala.acumulado, fala.sessao || fala.parcial);
      fala.sessao = ""; fala.parcial = "";
      if (fala.ativo && !fala.erro) {
        try { novaSessao(); return; } catch (e) { fala.erro = "falha"; }
      }
      concluirFala();
    };
    rec.start();
  }

  function comecarFala() {
    if (fala.ativo) return;
    fala.ativo = true; fala.acumulado = ""; fala.erro = "";
    microfone.setAttribute("aria-pressed", "true");
    rotMicrofone.textContent = "Toque para terminar";
    ouvindo.hidden = false;
    dicaFalar.textContent = DICA;
    pintarFala();
    try { novaSessao(); } catch (e) { fala.erro = "falha"; fala.ativo = false; concluirFala(); }
  }

  function pararFala() {
    if (!fala.ativo) return;
    fala.ativo = false;
    rotMicrofone.textContent = "Passando para texto...";
    try { fala.rec.stop(); } catch (e) { concluirFala(); }
  }

  function concluirFala() {
    fala.ativo = false;
    microfone.setAttribute("aria-pressed", "false");
    rotMicrofone.textContent = "Toque para falar";
    ouvindo.hidden = true;
    var texto = limpar(fala.acumulado, 2000);
    fala.acumulado = "";
    var erros = {
      "not-allowed": "O navegador bloqueou o microfone. Libere o microfone para este site e tente de novo.",
      "service-not-allowed": "O navegador bloqueou o microfone. Libere o microfone para este site e tente de novo.",
      "audio-capture": "Não achei um microfone neste aparelho.",
      "network": "Sem internet para passar a fala para texto. O que você já escreveu continua na caixa."
    };
    if (fala.erro) dicaFalar.textContent = erros[fala.erro] || "Não consegui passar a fala para texto. Tente de novo ou escreva na caixa.";
    else if (!texto) dicaFalar.textContent = "Não ouvi nada. Chegue mais perto do microfone e tente de novo.";
    else dicaFalar.textContent = "Pronto, virou texto. Confira na caixa e mude o que quiser antes de enviar.";
    if (texto) {
      var antes = descricao.value.replace(/\s+$/, "");
      descricao.value = (antes ? antes + " " : "") + texto.charAt(0).toUpperCase() + texto.slice(1);
      if (descricao.value.length > 2000) descricao.value = descricao.value.slice(0, 2000);
      descricao.focus({ preventScroll: true });
      descricao.setSelectionRange(descricao.value.length, descricao.value.length);
      montarGuia(); guardarRascunho(); conferirFaltas();
    }
  }

  if (microfone && caixaFalar) {
    if (Reconhecedor()) {
      caixaFalar.hidden = false;
      dicaFalar.textContent = DICA;
      // Um toque liga, outro desliga (segurar o botão no celular abria a seleção de texto).
      microfone.addEventListener("click", function () { if (fala.ativo) pararFala(); else comecarFala(); });
    } else if (semFalar) {
      semFalar.hidden = false;
    }
  }

  // ---------------------------------------------------------------------------
  // Perguntas rápidas: mudam conforme a opção marcada e as palavras da descrição.
  // Tudo acontece no aparelho de quem preenche; nada sai antes do "Enviar pedido".
  // ---------------------------------------------------------------------------
  var guia = document.getElementById("guia");
  var guiaLista = document.getElementById("guia-lista");
  var respostas = {};      // id da pergunta -> resposta (fica guardada se a pergunta sumir e voltar)
  var guiaAtual = "";
  var MAX_PERGUNTAS = 6;
  var PERGUNTAS_DO_FORMULARIO = ["Para quando? (prazo)", "Já tem site ou endereço (domínio)?", "Quanto pensa em investir?", "Em que cidade?", "Qual celular usa?", "Usa serviços do Google?", "Tem assinatura ativa?"];
  var perguntasIA = [];    // perguntas sugeridas pela IA para este pedido (entram depois das fixas)

  var BANCO = {
    "Um site": [
      { id: "site_para", p: "O site é para quê?", tipo: "varias", ops: ["Apresentar o negócio", "Vender produtos", "Marcar horários", "Receber contatos"] },
      { id: "site_material", p: "Já tem logo, fotos e textos?", tipo: "uma", ops: ["Tenho tudo", "Tenho uma parte", "Ainda não tenho"] },
      { id: "site_paginas", p: "Quantas páginas você imagina?", tipo: "uma", ops: ["Uma só", "Até 5", "Até 8", "Mais de 8", "Não sei"] },
      { id: "site_referencia", p: "Tem algum site que você acha bonito?", tipo: "texto", dica: "Pode ser o nome ou o endereço" }
    ],
    "Um aplicativo ou sistema": [
      { id: "app_quem", p: "Quem vai usar?", tipo: "uma", ops: ["Só eu", "Minha equipe", "Meus clientes", "Equipe e clientes"] },
      { id: "app_quantos", p: "Quantas pessoas, mais ou menos?", tipo: "uma", ops: ["Até 5", "6 a 20", "21 a 100", "Mais de 100"] },
      { id: "app_onde", p: "Onde vai ser mais usado?", tipo: "uma", ops: ["No celular", "No computador", "Nos dois"] },
      { id: "app_hoje", p: "Como isso é feito hoje?", tipo: "uma", ops: ["No papel", "Em planilha", "Em outro sistema", "Não é feito"] }
    ],
    "Uma planilha inteligente": [
      { id: "plan_ja", p: "Você já usa uma planilha para isso?", tipo: "uma", ops: ["Sim, quero melhorar a minha", "Não, começar do zero"] },
      { id: "plan_calc", p: "O que ela precisa calcular ou avisar?", tipo: "texto", dica: "Ex.: somar as vendas do mês e avisar conta vencendo" },
      { id: "plan_quantos", p: "Quantas pessoas vão preencher?", tipo: "uma", ops: ["Só eu", "2 a 5", "Mais de 5"] },
      { id: "plan_onde", p: "Onde prefere usar?", tipo: "uma", ops: ["Google Planilhas", "Excel", "Tanto faz"] }
    ],
    "Controle mensal do meu negócio": [
      { id: "ctrl_oque", p: "O que você quer acompanhar?", tipo: "varias", ops: ["Caixa", "Estoque", "Agenda", "Clientes", "Lucro"] },
      { id: "ctrl_hoje", p: "Como você controla hoje?", tipo: "uma", ops: ["No caderno", "Em planilha", "Em um aplicativo", "Não controlo"] },
      { id: "ctrl_equipe", p: "Quantas pessoas trabalham com você?", tipo: "uma", ops: ["Só eu", "2 a 5", "Mais de 5"] },
      { id: "ctrl_ramo", p: "Qual é o ramo do negócio?", tipo: "texto", dica: "Ex.: salão, clínica, loja de roupas" }
    ],
    "Acompanhar boletins ou publicações com o meu nome": [
      { id: "bol_onde", p: "Onde quer procurar?", tipo: "varias", ops: ["Diário Oficial do Estado", "Diário Oficial da União", "Boletim interno do meu órgão", "Outro lugar"] },
      { id: "bol_quem", p: "É para você ou para mais gente?", tipo: "uma", ops: ["Só para mim", "Para uma equipe"] },
      { id: "bol_freq", p: "De quanto em quanto tempo quer conferir?", tipo: "uma", ops: ["Todo dia", "Toda semana", "De vez em quando"] }
    ],
    "Mudar algo em um projeto que já tenho com você": [
      { id: "mud_qual", p: "Qual é o projeto?", tipo: "texto", dica: "Ex.: o site do consultório" },
      { id: "mud_oque", p: "O que você quer mudar?", tipo: "varias", ops: ["Texto", "Fotos", "Cores ou visual", "Uma página nova", "Uma função nova", "Corrigir um erro"] },
      { id: "mud_onde", p: "Em qual página ou parte?", tipo: "texto", dica: "Ex.: a parte de preços, na página inicial" },
      { id: "mud_material", p: "Já tem o material novo (textos, fotos)?", tipo: "uma", ops: ["Tenho", "Tenho uma parte", "Ainda não", "Não precisa de material"] },
      { id: "mud_pressa", p: "É urgente?", tipo: "uma", ops: ["Sim, está atrapalhando", "Pode ser nos próximos dias", "Sem pressa"] }
    ],
    "Outra coisa": [
      { id: "out_quem", p: "Para quem é?", tipo: "uma", ops: ["Para mim", "Para o meu negócio", "Para uma equipe"] },
      { id: "out_hoje", p: "Como isso é feito hoje?", tipo: "texto", dica: "Conte em uma frase" },
      { id: "out_bom", p: "O que seria um bom resultado para você?", tipo: "texto", dica: "Ex.: parar de anotar tudo no caderno" }
    ]
  };

  // Perguntas que só aparecem quando a descrição toca no assunto.
  var EXTRAS = [
    { re: /agend|marca[rç]|hor[aá]rio|reserva/i, q: { id: "x_agenda", p: "Hoje os clientes marcam horário como?", tipo: "uma", ops: ["Pelo WhatsApp", "Por telefone", "Por um aplicativo", "Pessoalmente"] } },
    { re: /vend|loja|produto|pagamento|pix|cart[aã]o|carrinho/i, q: { id: "x_pagar", p: "Quer receber pagamento por ali?", tipo: "uma", ops: ["Sim, com Pix ou cartão", "Não, só mostrar os produtos", "Ainda não sei"] } },
    { re: /estoque|mercadoria|insumo/i, q: { id: "x_estoque", p: "Quantos itens diferentes tem no estoque?", tipo: "uma", ops: ["Até 50", "51 a 300", "Mais de 300"] } },
    { re: /funcion[aá]ri|equipe|colaborador|escala|plant[aã]o/i, q: { id: "x_login", p: "Cada pessoa precisa entrar com o próprio login?", tipo: "uma", ops: ["Sim", "Não", "Não sei"] } },
    { re: /relat[oó]rio|gr[aá]fico|indicador|pdf/i, q: { id: "x_relatorio", p: "Precisa gerar relatório ou PDF?", tipo: "uma", ops: ["Sim, em PDF", "Sim, só na tela", "Não precisa"] } },
    { re: /inaugura|evento|data marcada|at[eé] o dia|urgente|urg[eê]ncia/i, q: { id: "x_data", p: "Qual é a data que não pode passar?", tipo: "texto", dica: "Ex.: 15 de dezembro" } },
    { re: /instagram|facebook|rede social|redes sociais|tiktok/i, q: { id: "x_redes", p: "Quer ligar isso às suas redes sociais?", tipo: "uma", ops: ["Sim", "Não", "Não sei"] } }
  ];

  function opcaoMarcada() {
    var m = form.querySelector('input[name="opcao"]:checked');
    return m ? m.value : "";
  }

  function perguntasDaVez() {
    var base = BANCO[opcaoMarcada()];
    if (!base) return [];
    var lista = base.slice();
    if (perguntasIA.length) return lista.concat(perguntasIA);   // a IA já olhou a descrição: dispensa as extras por palavra
    var texto = descricao.value;
    for (var i = 0; i < EXTRAS.length && lista.length < MAX_PERGUNTAS; i++) {
      if (EXTRAS[i].re.test(texto)) lista.push(EXTRAS[i].q);
    }
    return lista.slice(0, MAX_PERGUNTAS);
  }

  function desenharPergunta(q) {
    var bloco;
    if (q.tipo === "texto") {
      bloco = document.createElement("div");
      bloco.className = "campo";
      var rot = document.createElement("label");
      rot.className = "rot"; rot.htmlFor = "g_" + q.id; rot.textContent = q.p;
      var campo = document.createElement("input");
      campo.type = "text"; campo.id = "g_" + q.id; campo.maxLength = 200; campo.autocomplete = "off";
      if (q.dica) campo.placeholder = q.dica;
      campo.value = respostas[q.id] || "";
      campo.addEventListener("input", function () { respostas[q.id] = campo.value; });
      bloco.appendChild(rot); bloco.appendChild(campo);
      return bloco;
    }
    bloco = document.createElement("fieldset");
    var leg = document.createElement("legend");
    leg.textContent = q.p;
    if (q.tipo === "varias") {
      var peq = document.createElement("small");
      peq.textContent = " (pode marcar mais de uma)";
      leg.appendChild(peq);
    }
    var ops = document.createElement("div");
    ops.className = "opcoes";
    var marcadas = String(respostas[q.id] || "").split(", ");
    q.ops.forEach(function (texto) {
      var lab = document.createElement("label");
      lab.className = "escolha";
      var inp = document.createElement("input");
      inp.type = q.tipo === "varias" ? "checkbox" : "radio";
      inp.name = "g_" + q.id; inp.value = texto;
      inp.checked = marcadas.indexOf(texto) !== -1;
      inp.addEventListener("change", function () {
        var sel = [];
        ops.querySelectorAll("input:checked").forEach(function (c) { sel.push(c.value); });
        respostas[q.id] = sel.join(", ");
      });
      lab.appendChild(inp); lab.appendChild(document.createTextNode(texto));
      ops.appendChild(lab);
    });
    bloco.appendChild(leg); bloco.appendChild(ops);
    return bloco;
  }

  function montarGuia() {
    if (!guia || !guiaLista) return;
    var lista = perguntasDaVez();
    var chave = lista.map(function (q) { return q.id; }).join("|");
    if (chave === guiaAtual) return;       // nada mudou: não redesenha, para não tirar o foco de quem está digitando
    guiaAtual = chave;
    guiaLista.textContent = "";
    guia.hidden = lista.length === 0;
    var marcouIA = false;
    lista.forEach(function (q) {
      if (q.ia && !marcouIA) {
        marcouIA = true;
        var div = document.createElement("p");
        div.className = "guia-ia-rot"; div.id = "guia-ia-rot";
        div.textContent = "Perguntas para o seu caso ";
        var selo = document.createElement("span");
        selo.textContent = cfg.endpoint ? "sugeridas por IA" : "exemplo: a IA ainda não está ligada";
        div.appendChild(selo);
        guiaLista.appendChild(div);
      }
      guiaLista.appendChild(desenharPergunta(q));
    });
    if (caixaIA) caixaIA.hidden = !cfg.ia || lista.length === 0;
  }

  // --- IA: lê o tipo de pedido e a descrição e sugere as perguntas que faltam --------------
  var caixaIA = document.getElementById("guia-ia");
  var botaoIA = document.getElementById("pedir-ia");
  var notaIA = document.getElementById("guia-ia-nota");
  var NOTA_IA = notaIA ? notaIA.textContent : "";
  var usosIA = 0, MAX_USOS_IA = 3;

  function validarPerguntasIA(lista) {
    if (!Array.isArray(lista)) return [];
    var boas = [];
    lista.slice(0, 4).forEach(function (q, i) {
      if (!q || typeof q.p !== "string") return;
      var p = limpar(q.p, 160);
      if (p.length < 8) return;
      var ops = Array.isArray(q.ops) ? q.ops.map(function (o) { return limpar(o, 48); }).filter(Boolean).slice(0, 5) : [];
      boas.push({ id: "ia_" + usosIA + "_" + i, p: p, tipo: q.tipo === "uma" && ops.length >= 2 ? "uma" : "texto", ops: ops, ia: true });
    });
    return boas;
  }

  function exemploIA() {
    // Só na prévia local (sem endereço de envio): mostra como a tela fica, com perguntas de exemplo.
    return new Promise(function (ok) {
      setTimeout(function () {
        ok({ ok: true, perguntas: [
          { p: "Quantos clientes você atende por dia, mais ou menos?", tipo: "uma", ops: ["Até 10", "11 a 30", "Mais de 30"] },
          { p: "O cliente precisa receber um lembrete antes do horário?", tipo: "uma", ops: ["Sim, pelo WhatsApp", "Não precisa", "Não sei"] },
          { p: "Tem algo que hoje dá mais dor de cabeça nesse processo?", tipo: "texto", ops: [] }
        ] });
      }, 900);
    });
  }

  function pedirIA() {
    var opcao = opcaoMarcada();
    var texto = limpar(descricao.value, 1200);
    if (!opcao || texto.length < 20) {
      notaIA.textContent = "Antes, conte um pouco mais na caixa \"Conte com as suas palavras\" (escrevendo ou falando).";
      descricao.focus();
      return;
    }
    if (usosIA >= MAX_USOS_IA) { notaIA.textContent = "As perguntas já foram atualizadas algumas vezes. Pode enviar o pedido assim."; return; }
    usosIA++;
    botaoIA.disabled = true;
    botaoIA.textContent = "Pensando nas perguntas...";
    var corpo = {
      acao: "perguntas", opcao: opcao, descricao: texto,
      // Tudo o que o formulário já pergunta, para a IA não repetir (prazo, domínio, investimento etc.).
      ja: (BANCO[opcao] || []).map(function (q) { return q.p; }).concat(PERGUNTAS_DO_FORMULARIO).slice(0, 8),
      site_da_empresa: limpar(new FormData(form).get("conferencia_x9"), 100),
      segundos: Math.round((Date.now() - abertoEm) / 1000)
    };
    var chamada = cfg.endpoint
      ? fetch(cfg.endpoint, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(corpo) }).then(function (r) { return r.json(); })
      : exemploIA();
    chamada.then(function (r) {
      var novas = r && r.ok ? validarPerguntasIA(r.perguntas) : [];
      if (!novas.length) throw new Error("sem perguntas");
      perguntasIA = novas;
      montarGuia();
      notaIA.textContent = NOTA_IA;
      var rot = document.getElementById("guia-ia-rot");
      if (rot) rot.scrollIntoView({ block: "center", behavior: "smooth" });
    }).catch(function () {
      notaIA.textContent = "Não consegui pensar em perguntas agora. Pode enviar o pedido assim mesmo; eu pergunto o resto depois.";
    }).then(function () {
      botaoIA.disabled = false;
      botaoIA.textContent = perguntasIA.length ? "Atualizar as perguntas" : "Ver perguntas para o meu caso";
    });
  }
  if (botaoIA) botaoIA.addEventListener("click", pedirIA);

  // Celular, Google e assinaturas viajam como a primeira "pergunta rápida", que já vai para a planilha e para o e-mail.
  function perfilDeUso() {
    var d = new FormData(form);
    var assin = d.getAll("assinatura").map(function (v) { return limpar(v, 40); }).filter(Boolean);
    if (assin.indexOf("Nenhuma") !== -1) assin = ["Nenhuma"];
    assin = assin.map(function (v) {
      if (v === "IA") {
        var ias = d.getAll("assinatura_ia").map(function (x) { return limpar(x, 20); }).filter(Boolean).map(function (x) {
          return x === "Outra IA" ? "outra: " + (limpar(d.get("ia_outra"), 60) || "não disse qual") : x;
        });
        return "IA (" + (ias.length ? ias.join(", ") : "não disse qual") + ")";
      }
      if (v === "Outra") return "Outra (" + (limpar(d.get("assin_outra"), 60) || "não disse qual") + ")";
      return v;
    });
    return {
      p: "O que já usa:",
      r: limpar("Celular: " + (limpar(d.get("celular"), 30) || "não informou") + "; Google: " + (limpar(d.get("google"), 30) || "não informou") +
        "; Assinaturas: " + (assin.length ? assin.join(", ") : "não informou"), 300)
    };
  }

  // Caixas que abrem conforme a assinatura marcada: qual IA e qual outra assinatura.
  function atualizarSubAssinaturas() {
    function marcado(nome, valor) { return !!form.querySelector('input[name="' + nome + '"][value="' + valor + '"]:checked'); }
    var nenhuma = marcado("assinatura", "Nenhuma");
    var ia = marcado("assinatura", "IA") && !nenhuma;
    var subIa = document.getElementById("sub-ia"), subOutra = document.getElementById("sub-outra"), iaOutra = document.getElementById("sub-ia-outra");
    if (subIa) subIa.hidden = !ia;
    if (subOutra) subOutra.hidden = !(marcado("assinatura", "Outra") && !nenhuma);
    if (iaOutra) iaOutra.hidden = !(ia && marcado("assinatura_ia", "Outra IA"));
  }
  form.querySelectorAll('input[name="assinatura"], input[name="assinatura_ia"]').forEach(function (c) {
    c.addEventListener("change", atualizarSubAssinaturas);
  });
  form.addEventListener("reset", function () { setTimeout(atualizarSubAssinaturas, 0); });

  function respostasDadas() {
    var saida = [perfilDeUso()];
    perguntasDaVez().forEach(function (q) {
      var r = limpar(respostas[q.id], 300);
      if (r) saida.push({ p: limpar(q.p, 160), r: r });
    });
    return saida.slice(0, 10);
  }

  form.querySelectorAll('input[name="opcao"]').forEach(function (r) {
    r.addEventListener("change", function () {
      perguntasIA = [];      // as perguntas da IA eram para o outro tipo de pedido
      if (botaoIA) botaoIA.textContent = "Ver perguntas para o meu caso";
      montarGuia();
    });
  });
  if (descricao) {
    descricao.addEventListener("blur", montarGuia);
    var espera;
    descricao.addEventListener("input", function () { clearTimeout(espera); espera = setTimeout(montarGuia, 900); });
  }
  form.addEventListener("reset", function () { respostas = {}; perguntasIA = []; guiaAtual = ""; setTimeout(montarGuia, 0); });

  // ---------------------------------------------------------------------------
  // Rascunho: o que a pessoa escreve fica neste aparelho até o pedido ser enviado.
  // ---------------------------------------------------------------------------
  var RASCUNHO = "pedido-rascunho";
  var TEXTOS = ["descricao", "nome", "whatsapp", "cidade", "prazo", "ia_outra", "assin_outra"];
  var ESCOLHAS = ["opcao", "ja_tem", "investimento", "atendimento", "celular", "google", "assinatura", "assinatura_ia"];

  function aplicar(v) {
    if (!v || typeof v !== "object") return;
    TEXTOS.forEach(function (n) {
      var c = form.elements[n];
      if (!c || typeof v[n] !== "string" || !v[n]) return;
      if (c.tagName === "SELECT" && !Array.prototype.some.call(c.options, function (o) { return o.value === v[n]; })) return;
      c.value = c.tagName === "TEXTAREA" ? limpar(v[n], 2000) : limpar(v[n], 120);
    });
    ESCOLHAS.forEach(function (n) {
      var quer = [].concat(v[n] || []);
      if (!quer.length) return;
      form.querySelectorAll('input[name="' + n + '"]').forEach(function (i) { i.checked = quer.indexOf(i.value) !== -1; });
    });
    if (v.respostas && typeof v.respostas === "object") Object.keys(v.respostas).forEach(function (k) {
      if (/^[a-z_]{3,30}$/.test(k) && typeof v.respostas[k] === "string") respostas[k] = limpar(v.respostas[k], 300);
    });
    guiaAtual = "";
    atualizarSubAssinaturas();
  }
  function guardarRascunho() {
    var d = new FormData(form), v = { respostas: respostas };
    TEXTOS.forEach(function (n) { v[n] = String(d.get(n) || ""); });
    ESCOLHAS.forEach(function (n) { v[n] = d.getAll(n); });
    try { localStorage.setItem(RASCUNHO, JSON.stringify(v)); } catch (e) { /* sem espaço ou navegação privada */ }
  }
  function apagarRascunho() { try { localStorage.removeItem(RASCUNHO); } catch (e) {} }

  // Link com o pedido já preenchido: https://juanian7.systems/#pedido=<dados em base64>.
  // O que vem depois do # não sai do aparelho de quem abre.
  function lerLink() {
    var m = location.hash.match(/^#pedido=([A-Za-z0-9_-]{8,6000})$/);
    if (!m) return null;
    try {
      var bin = atob(m[1].replace(/-/g, "+").replace(/_/g, "/"));
      return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, function (c) { return c.charCodeAt(0); })));
    } catch (e) { return null; }
  }
  var doLink = lerLink();
  if (doLink) {
    aplicar(doLink);
    history.replaceState(null, "", location.pathname + location.search + "#pedido");
    var pronto = document.getElementById("ja-pronto");
    pronto.textContent = "Já preenchi com o que você me respondeu. Confira, complete o WhatsApp e quanto pensa em investir, e envie.";
    pronto.hidden = false;
    document.getElementById("pedido-sub").textContent = "falta pouco, leva 1 minuto";
    var irAoPedido = function () { document.getElementById("pedido").scrollIntoView(); };
    irAoPedido(); window.addEventListener("load", irAoPedido);
  } else {
    try { aplicar(JSON.parse(localStorage.getItem(RASCUNHO))); } catch (e) { /* rascunho ilegível: começa em branco */ }
  }
  form.addEventListener("input", function () { guardarRascunho(); conferirFaltas(); });
  form.addEventListener("change", function () { guardarRascunho(); conferirFaltas(); });
  montarGuia();

  // Cada falta aparece no próprio campo, e a tela vai até a primeira.
  var REGRAS = [
    ["opcao", function (d) { return !!d.get("opcao"); }, "Escolha uma das opções acima."],
    ["descricao", function (d) { return limpar(d.get("descricao"), 2000).length >= 10; }, "Conte em uma frase o que você precisa."],
    ["nome", function (d) { return limpar(d.get("nome"), 120).length >= 2; }, "Escreva o seu nome."],
    ["whatsapp", function (d) { return String(d.get("whatsapp") || "").replace(/\D/g, "").length >= 10; }, "Escreva o número com DDD. Ex.: 21 99999-9999."],
    ["aceite", function (d) { return !!d.get("aceite"); }, "Marque esta caixa para eu poder responder."]
  ];
  var jaTentou = false;
  function conferirFaltas() {
    if (!jaTentou) return [];
    var d = new FormData(form), faltam = [];
    REGRAS.forEach(function (r) {
      var campo = form.querySelector('[name="' + r[0] + '"]'), caixa = campo.closest("fieldset, .campo, .aceite");
      var id = "falta-" + r[0], nota = document.getElementById(id), certo = r[1](d);
      if (!certo) faltam.push(campo);
      if (!certo && !nota) {
        nota = document.createElement("p"); nota.className = "falta"; nota.id = id; nota.textContent = r[2];
        if (r[0] === "aceite") caixa.after(nota); else caixa.appendChild(nota);
        campo.setAttribute("aria-describedby", id);
      } else if (certo && nota) { nota.remove(); campo.removeAttribute("aria-describedby"); }
      caixa.classList.toggle("com-falta", !certo);
      campo.setAttribute("aria-invalid", certo ? "false" : "true");
    });
    if (!faltam.length && aviso.classList.contains("erro")) { aviso.className = "aviso-form"; aviso.textContent = ""; }
    return faltam;
  }

  // ---------------------------------------------------------------------------
  // Envio
  // ---------------------------------------------------------------------------
  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var d = new FormData(form);
    var pedido = {
      opcao: limpar(d.get("opcao"), 80),
      descricao: limpar(d.get("descricao"), 2000),
      nome: limpar(d.get("nome"), 120),
      whatsapp: limpar(d.get("whatsapp"), 20),
      cidade: limpar(d.get("cidade"), 80),
      prazo: limpar(d.get("prazo"), 40),
      ja_tem: limpar(d.get("ja_tem"), 40),
      investimento: limpar(d.get("investimento"), 40),
      atendimento: limpar(d.get("atendimento"), 40),
      respostas: respostasDadas(),
      site_da_empresa: limpar(d.get("conferencia_x9"), 100),   // campo-isca: gente não vê, robô preenche
      segundos: Math.round((Date.now() - abertoEm) / 1000)
    };

    jaTentou = true;
    var faltam = conferirFaltas();
    if (faltam.length) {
      mostrar("erro", faltam.length === 1 ? "Falta 1 campo. Está marcado em vermelho." : "Faltam " + faltam.length + " campos. Estão marcados em vermelho.");
      faltam[0].focus({ preventScroll: true });
      faltam[0].closest("fieldset, .campo, .aceite").scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }

    var linhas = [
      "Pedido: " + pedido.opcao,
      "Descrição: " + pedido.descricao
    ];
    pedido.respostas.forEach(function (x) { linhas.push("  " + x.p + " " + x.r); });
    linhas.push(
      "Nome: " + pedido.nome,
      "WhatsApp: " + pedido.whatsapp,
      "Cidade: " + (pedido.cidade || "não informada"),
      "Prazo: " + pedido.prazo,
      "Site ou domínio: " + pedido.ja_tem,
      "Investimento: " + pedido.investimento,
      "Responder por: " + pedido.atendimento
    );
    var resumo = linhas.join("\n");

    if (!cfg.endpoint) {
      mostrar("ok", "<h3>Prévia: nada foi enviado</h3>É assim que o pedido vai chegar ao Juan quando o envio for ligado.<pre>" + escapar(resumo) + "</pre>");
      return;
    }

    botao.disabled = true;
    botao.textContent = "Enviando pedido...";
    // O servidor descarta, sem avisar, o que chega em menos de 5 segundos (trava contra robô). Quem abre o link já preenchido pode ser rápido: espera completar 6.
    var espera = Math.max(0, 6000 - (Date.now() - abertoEm));
    var corta = new AbortController(), relogio;
    new Promise(function (ok) { setTimeout(ok, espera); })
      .then(function () {
        pedido.segundos = Math.round((Date.now() - abertoEm) / 1000);
        relogio = setTimeout(function () { corta.abort(); }, 40000);
        // text/plain evita a consulta prévia (preflight) que o Apps Script não responde.
        return fetch(cfg.endpoint, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(pedido), signal: corta.signal });
      })
      .then(function (r) { return r.json(); })
      .then(function (r) {
        if (!r || !r.ok) { var e = new Error("recusado"); e.motivo = r && r.erro; throw e; }
        jaTentou = false;
        form.reset(); apagarRascunho();
        document.getElementById("ja-pronto").hidden = true;
        aviso.className = "aviso-form"; aviso.textContent = "";
        var ok = document.getElementById("enviado");
        ok.innerHTML = "<h3>Pedido enviado</h3><p>Chegou aqui, " + escapar(pedido.nome.split(" ")[0]) + ". Eu respondo por " + escapar(({ "Ligação": "ligação", "Chamada de vídeo": "chamada de vídeo" })[pedido.atendimento] || "mensagem no WhatsApp") + ", no número " + escapar(pedido.whatsapp) + ".</p><p>Não precisa enviar de novo.</p>";
        var outro = document.createElement("button");
        outro.type = "button"; outro.textContent = "Fazer outro pedido";
        outro.addEventListener("click", function () { ok.hidden = true; form.hidden = false; abertoEm = Date.now(); });
        ok.appendChild(outro);
        form.hidden = true; ok.hidden = false;
        document.getElementById("pedido-sub").textContent = "";
        ok.focus({ preventScroll: true });
        document.getElementById("pedido").scrollIntoView({ behavior: "smooth" });
      })
      .catch(function (e) {
        mostrar("erro", /muitos pedidos/.test(e.motivo || "")
          ? "Chegaram muitos pedidos agora. Tente de novo daqui a uma hora: o que você escreveu fica guardado neste aparelho."
          : "O pedido ainda não foi enviado. Confira a internet e toque em \"Enviar pedido\" de novo. O que você escreveu está guardado neste aparelho.");
      })
      .then(function () {
        clearTimeout(relogio);
        botao.disabled = false;
        botao.textContent = "Enviar pedido";
      });
  });
})();
