// HomologaGO \u2192 Equatorial Goi\u00e1s (Or\u00e7amento de Conex\u00e3o GD): preenche o pedido de micro/minigera\u00e7\u00e3o e anexa os PDFs.
// Carregado pelo favorito "Preencher Equatorial". Os dados e os arquivos v\u00eam de uma janelinha do HomologaGO
// (homologa-go.vercel.app/?ponte=1), que l\u00ea a pasta do cliente aberto no app.
// N\u00e3o marca o "N\u00e3o sou um rob\u00f4" nem clica em Enviar no final: isso fica com o profissional.
(async () => {
  if (window.__hgoEq) return;
  window.__hgoEq = true;
  const APP = "https://homologa-go.vercel.app";
  const SOLICITANTES_ALT = ["00494710152", "12116879612"]; // regra do usu\u00e1rio: se o CPF do cliente for recusado (d\u00e9bito em aberto), usar este
  const dorme = (ms) => new Promise((r) => setTimeout(r, ms));
  const espera = async (fn, ms = 10000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const v = fn(); if (v) return v; await dorme(200) } return null };
  const norm = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  const vis = (el) => el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden";
  const avisos = [];

  const painel = document.createElement("div");
  painel.style.cssText = "position:fixed;right:16px;bottom:90px;z-index:2147483647;width:370px;max-height:70vh;overflow:auto;background:#fff;border:3px solid #FF6A00;border-radius:12px;box-shadow:0 8px 30px rgba(0,0,0,.3);font:13px/1.4 Arial,sans-serif;color:#222;padding:12px 14px";
  painel.innerHTML = '<b style="color:#FF2D87;font-size:15px">HomologaGO \u00b7 Preencher Equatorial</b><div id="hgoEqLog" style="margin-top:6px"></div>';
  document.body.appendChild(painel);

  // um painel s\u00f3 (clicar no favorito de novo troca o painel), bot\u00e3o de fechar e some sozinho no fim
  { const velho = document.getElementById("hgoPainelEq"); if (velho) velho.remove() }
  painel.id = "hgoPainelEq";
  const xis = document.createElement("button"); xis.textContent = "\u00d7"; xis.title = "Fechar";
  xis.style.cssText = "position:absolute;top:4px;right:8px;border:0;background:none;font-size:22px;line-height:1;cursor:pointer;color:#888";
  xis.onclick = () => painel.remove(); painel.appendChild(xis);
  let someT = null; const agendaSumir = (ms) => { clearTimeout(someT); someT = setTimeout(() => { if (!painel.matches(":hover")) painel.remove(); else agendaSumir(5000) }, ms) };
  painel.addEventListener("mouseenter", () => clearTimeout(someT));
  painel.addEventListener("mouseleave", () => { if (!window.__hgoEq) agendaSumir(8000) });
  const log = (t, cor) => { const d = document.createElement("div"); d.textContent = t; if (cor) d.style.color = cor; painel.querySelector("#hgoEqLog").appendChild(d); painel.scrollTop = 1e6 };

  // confirma\u00e7\u00e3o dentro do painel (o confirm() do navegador \u00e9 cancelado sozinho quando a janelinha do app est\u00e1 em foco)
  const pergunta = (txt) => new Promise(ok => {
    const box = document.createElement("div");
    box.style.cssText = "margin:8px 0;padding:8px;border:2px solid #FF2D87;border-radius:8px;background:#fff5fa";
    const p = document.createElement("div"); p.textContent = txt; p.style.cssText = "font-weight:bold;font-size:14px;margin-bottom:6px"; box.appendChild(p);
    const bt = (t, bg, v) => { const b = document.createElement("button"); b.textContent = t; b.style.cssText = "margin-right:8px;padding:6px 14px;border:0;border-radius:6px;color:#fff;font-weight:bold;cursor:pointer;background:" + bg; b.onclick = () => { box.remove(); ok(v) }; box.appendChild(b) };
    bt("Sim, preencher", "#16a34a", true); bt("N\u00e3o", "#c00", false);
    painel.appendChild(box); painel.scrollTop = 1e6; try { window.focus() } catch (e) {}
  });
  const fim = () => { const x = document.createElement("button"); x.textContent = "Fechar"; x.style.cssText = "margin-top:8px;padding:4px 12px;border:0;border-radius:6px;background:#FF6A00;color:#fff;cursor:pointer"; x.onclick = () => painel.remove(); painel.appendChild(x); window.__hgoEq = false; if (typeof agendaSumir === "function") agendaSumir(20000) };

  // valor em campos de site com React/m\u00e1scara: usa o setter nativo e dispara os eventos
  const poe = (el, v) => {
    if (!el || v == null) return false;
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    el.focus();
    Object.getOwnPropertyDescriptor(proto, "value").set.call(el, String(v));
    for (const t of ["input", "change", "keyup", "blur"]) el.dispatchEvent(new Event(t, { bubbles: true }));
    return true;
  };
  // texto do r\u00f3tulo de um campo
  const rotulo = (el) => {
    if (el.labels && el.labels[0]) return el.labels[0].textContent;
    let n = el;
    for (let i = 0; i < 5 && n; i++) {
      n = n.parentElement; if (!n) break;
      const t = [...n.childNodes].filter((c) => !(c.contains && c.contains(el))).map((c) => c.textContent || "").join(" ").trim();
      if (t && t.length < 300) return t;
      let p = n.previousElementSibling; if (p && (p.textContent || "").trim() && (p.textContent || "").trim().length < 300 && !p.querySelector("input,select,textarea")) return p.textContent;
    }
    return el.getAttribute("aria-label") || el.placeholder || el.name || "";
  };
  const botao = (re) => [...document.querySelectorAll("button,a,input[type=button],input[type=submit],[role=button]")].filter(vis).find((b) => re.test(norm(b.textContent || b.value)));
  const temTexto = (re) => [...document.querySelectorAll("h1,h2,h3,h4,h5,p,strong,b,span,div,label")].some((e) => vis(e) && e.children.length < 4 && re.test(norm(e.textContent)));

  try {
    if (!/equatorialenergia\.com\.br$/.test(location.hostname)) { window.open("https://go.equatorialenergia.com.br/sua-conta/geracao-distribuida/parecer-de-acesso/", "_blank"); log("Abri o site da Equatorial numa aba nova. V\u00e1 para essa aba e clique no favorito l\u00e1 (n\u00e3o aqui no HomologaGO).", "#c00"); return fim() }
    if (!/parecer-de-acesso/.test(location.pathname)) { log("Abrindo a p\u00e1gina do Or\u00e7amento de Conex\u00e3o GD\u2026 Quando ela carregar, clique no favorito de novo.", "#b45309"); setTimeout(() => { location.href = "https://go.equatorialenergia.com.br/sua-conta/geracao-distribuida/parecer-de-acesso/" }, 1200); return fim() }
    // 1. pega dados e arquivos na janelinha do app
    log("Abrindo o HomologaGO para pegar os dados e os PDFs do cliente\u2026");
    const w = window.open(APP + "/?ponte=1", "hgoPonte", "width=560,height=380");
    if (!w) { log("O navegador bloqueou a janelinha do HomologaGO. Clique no \u00edcone de pop-up bloqueado na barra de endere\u00e7o, escolha \"Sempre permitir\" e clique no favorito de novo.", "#c00"); return fim() }
    const D = await new Promise((ok) => {
      const iv = setInterval(() => { try { w.postMessage({ tipo: "hgo-pronto" }, APP) } catch (e) {} }, 700);
      const fn = (e) => { if (e.origin === APP && e.data && e.data.tipo === "hgo-dados") { clearInterval(iv); removeEventListener("message", fn); ok(e.data) } };
      addEventListener("message", fn);
      setTimeout(() => { clearInterval(iv); ok(null) }, 180000);
      // a janelinha pode estar esperando o clique para liberar a pasta (o Edge pede de novo depois de reiniciar)
      const dica = setTimeout(() => { log("Se a janelinha do HomologaGO mostrar o bot\u00e3o \"Liberar a pasta\", clique nele e em Permitir.", "#b45309"); try { w.focus() } catch (e) {} }, 5000);
      addEventListener("message", (e) => { if (e.origin === APP && e.data && e.data.tipo === "hgo-dados") clearTimeout(dica) });
    });
    if (!D) { log("N\u00e3o recebi os dados do HomologaGO. Abra o projeto do cliente no app e tente de novo (se a janelinha pedir, clique em \"Liberar a pasta\").", "#c00"); return fim() }
    log("\u2713 " + D.nome + " \u00b7 " + D.arquivos.length + " arquivos da pasta do cliente");
    if (!(await pergunta("Preencher o pedido da Equatorial do cliente " + D.nome + "?"))) { log("Cancelado: abra o projeto certo no HomologaGO e clique no favorito de novo.", "#c00"); return fim() }

    // 2. CPF/CNPJ do solicitante (verifica\u00e7\u00e3o de d\u00e9bitos)
    const ehPasso1 = () => !temTexto(/^dados do titular da unidade$/) && [...document.querySelectorAll("input")].filter(vis).find((i) => /cpf|cnpj/.test(norm(rotulo(i))) || /^0{6,}$/.test(i.placeholder || ""));
    const pedidoVisivel = () => botao(/^microgeracao distribuida$/) || temTexto(/^selecione seu pedido/);
    // aviso "Verificamos que voc\u00ea possui contrato na Equatorial \u2026 ENTRAR": esse CPF j\u00e1 tem conta e o ENTRAR leva para o
    // login da Ag\u00eancia Web (sua-conta). N\u00c3O clicar em ENTRAR: fecha o aviso e tenta o pr\u00f3ximo CPF da lista.
    const modalContrato = () => temTexto(/possui contrato/) && botao(/^entrar$/);
    const fechaContrato = async () => {
      const b = modalContrato(); if (!b) return false;
      let el = b; while (el && el !== document.body) { const cs = getComputedStyle(el); if (cs.position === "fixed" && el.offsetWidth >= innerWidth * 0.5) break; el = el.parentElement }
      const alvos = [...document.querySelectorAll(".swal2-container,.modal-backdrop,.modal.show,.modal.in")];
      if (el && el !== document.body) alvos.push(el); else { let m = b; for (let k = 0; k < 6 && m.parentElement && m.parentElement !== document.body; k++) m = m.parentElement; alvos.push(m) }
      alvos.forEach((x) => x.remove());
      [document.body, document.documentElement].forEach((x) => { x.classList.remove("swal2-shown", "swal2-height-auto", "modal-open"); x.style.overflow = "" });
      await dorme(400); return true;
    };
    if (await fechaContrato()) log("Fechei o aviso \"possui contrato\" (n\u00e3o cliquei em ENTRAR, que leva para o login).", "#b45309");
    const campoCpf = ehPasso1();
    if (campoCpf && !pedidoVisivel()) {
      // avisos da p\u00e1gina (alert) s\u00e3o capturados para o script decidir sozinho
      let ultimoAlerta = ""; const alertaOrig = window.alert; window.alert = (m) => { ultimoAlerta = String(m || ""); log("Equatorial: " + ultimoAlerta, "#b45309") };
      // termos LGPD ("Li e entendi o Aviso de Privacidade") precisam estar aceitos
      const aceitaTermos = async () => {
        const cb = [...document.querySelectorAll("input[type=checkbox]")].find((c) => /aviso de privacidade|li e entendi|termos/.test(norm((c.parentElement || {}).textContent)) || /aviso de privacidade|li e entendi|termos/.test(norm(rotulo(c))));
        if (!cb) return false;
        if (!cb.checked) cb.click();
        let box = cb.parentElement; for (let i = 0; i < 5 && box && !box.querySelector("button,input[type=button],input[type=submit],a.btn"); i++) box = box.parentElement;
        const b = box && [...box.querySelectorAll("button,input[type=button],input[type=submit],a")].find((x) => /enviar|aceitar|ok|concordo/.test(norm(x.textContent || x.value)));
        if (b && vis(b)) b.click();
        await dorme(800); log("\u2713 Termos de privacidade aceitos"); return true;
      };
      await aceitaTermos();
      // bot\u00e3o Enviar logo depois do campo de CPF (n\u00e3o o do aviso de privacidade)
      const enviarCpf = () => [...document.querySelectorAll("button,a,input[type=button],input[type=submit]")].filter((b) => vis(b) && /^enviar$/.test(norm(b.textContent || b.value)) && (campoCpf.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING))[0];
      const tenta = async (cpf) => {
        ultimoAlerta = "";
        poe(campoCpf, cpf); await dorme(300);
        const env = enviarCpf() || botao(/^enviar$/); if (env) env.click();
        // o portal as vezes demora bem mais que 12 s para responder: espera ate 45 s (ou a mensagem de recusa na pagina)
        const erroPagina = () => [...document.querySelectorAll(".swal2-html-container,.swal2-title,.jconfirm-content,.alert,.alert-danger,.invalid-feedback,.text-danger,.error,.msg-erro")].filter(vis).map((e) => e.textContent.trim()).find((t) => t && t.length < 300 && /debito|pendenc|inval|nao foi possivel|erro|recus|bloque|tente/i.test(norm(t))) || "";
        let ok = await espera(() => pedidoVisivel() || ultimoAlerta || modalContrato() || erroPagina(), 45000);
        if (!ultimoAlerta && erroPagina()) ultimoAlerta = erroPagina();
        if (modalContrato()) { await fechaContrato(); ultimoAlerta = "este CPF tem contrato na Equatorial e o portal pede login"; return null }
        if (ok && /termos/i.test(ultimoAlerta) && !pedidoVisivel()) { await aceitaTermos(); ultimoAlerta = ""; const e2 = enviarCpf() || botao(/^enviar$/); if (e2) e2.click(); ok = await espera(pedidoVisivel, 45000) }
        if (!pedidoVisivel() && !ultimoAlerta) ultimoAlerta = "o portal n\u00e3o respondeu em 45 s";
        return pedidoVisivel() ? true : null;
      };
      const ok1 = await tenta(D.doc);
      if (ok1) log("\u2713 CPF/CNPJ do cliente aceito");
      else {
        log("CPF/CNPJ do cliente recusado" + (ultimoAlerta ? " (" + ultimoAlerta.slice(0, 120) + ")" : " (prov\u00e1vel d\u00e9bito em aberto)") + ". Usando o CPF alternativo\u2026", "#b45309");
        let alt = null;
        for (const c of SOLICITANTES_ALT) { if (await tenta(c)) { alt = c; break } log("CPF alternativo " + c.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4") + " recusado" + (ultimoAlerta ? " (" + ultimoAlerta.slice(0, 120) + ")" : "") + ", tentando o pr\u00f3ximo\u2026", "#b45309") }
        if (alt) log("\u2713 CPF alternativo aceito (" + alt.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4") + ")");
        else { log("A Equatorial n\u00e3o aceitou nenhum dos CPFs (cliente e alternativos). Veja a mensagem na p\u00e1gina.", "#c00"); window.alert = alertaOrig; return fim() }
      }
      window.alert = alertaOrig;
    }
    // 3. Micro ou mini, e pessoa f\u00edsica ou jur\u00eddica
    if (pedidoVisivel()) { const b = botao(D.mini ? /^minigeracao distribuida$/ : /^microgeracao distribuida$/); if (b) { b.click(); log("\u2713 " + (D.mini ? "Minigera\u00e7\u00e3o" : "Microgera\u00e7\u00e3o") + " distribu\u00edda") } await dorme(1200) }
    const bPessoa = await espera(() => temTexto(/^dados do titular da unidade$/) ? "ok" : botao(D.pj ? /^pessoa juridica$/ : /^pessoa fisica$/), 8000);
    if (bPessoa && bPessoa !== "ok") { bPessoa.click(); log("\u2713 Pessoa " + (D.pj ? "Jur\u00eddica" : "F\u00edsica")); }
    if (!(await espera(() => temTexto(/^dados do titular da unidade$/), 10000))) { log("O formul\u00e1rio n\u00e3o abriu. Abra at\u00e9 a tela \"Dados do titular da unidade\" e clique no favorito de novo.", "#c00"); return fim() }
    await dorme(600);

    // 4. campos de texto, por se\u00e7\u00e3o
    const secoes = [["tit", /^dados do titular da unidade$/], ["rt", /^responsavel tecnico$/], ["tec", /^dados tecnicos:?$/], ["docs", /^envie abaixo a copia dos documentos/]]
      .map(([k, re]) => [k, [...document.querySelectorAll("h1,h2,h3,h4,h5,h6,p,strong,b,span,div,label,legend")].find((e) => vis(e) && e.children.length < 3 && re.test(norm(e.textContent)))]).filter((x) => x[1]);
    const secaoDe = (el) => { let s = ""; for (const [k, h] of secoes) if (h.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) s = k; return s };
    const campos = [...document.querySelectorAll("input,select,textarea")].filter((i) => vis(i) && !/^(hidden|file|checkbox|radio|submit|button)$/.test(i.type || ""));
    const regras = {
      tit: [[/nome/, D.nome], [/cpf|cnpj/, D.doc], [/^telefone/, D.tel], [/celular/, D.cel]],
      rt: [[/nome/, D.rtNome], [/crea|crt|cft/, D.rtReg], [/cpf/, D.rtCpf], [/e-?mail/, D.rtEmail], [/^telefone/, D.rtTel], [/celular/, D.rtTel]],
      tec: [[/disjuntor/, D.disj]],
      docs: [[/confirme/, D.email], [/e-?mail/, D.email]],
    };
    let n = 0;
    for (const el of campos) {
      const sec = secaoDe(el), r = norm(rotulo(el)).replace(/\*/g, "").trim();
      const regra = (regras[sec] || []).find(([re]) => re.test(r));
      if (!regra) continue;
      if (!regra[1]) { avisos.push("Sem dado para \"" + r + "\" (" + ({ tit: "titular", rt: "respons\u00e1vel t\u00e9cnico", tec: "dados t\u00e9cnicos", docs: "e-mail" })[sec] + "). Complete no HomologaGO."); continue }
      if (poe(el, regra[1])) n++;
    }
    log("\u2713 " + n + " campos preenchidos (titular, respons\u00e1vel t\u00e9cnico, disjuntor " + D.disj + " A, e-mail)");

    // 5. anexos
    const arq = D.arquivos.map((a) => ({ ...a, n: norm(a.nome) }));
    const ultimo = (re) => arq.filter((a) => re.test(a.n)).sort((a, b) => b.data - a.data)[0];
    // documento do titular: entre os documentos do cliente guardados pelo app, prefere RG/CNH e evita a conta de energia
    const nota = (a) => (/^09_documento_titular/.test(a.n) ? 10 : 0) + (/(rg|cnh|habilita|ident|carteira|cpf)/.test(a.n) ? 2 : 0) - (/(conta|fatura|equatorial|energia|boleto|comprovante)/.test(a.n) ? 3 : 0);
    const docCli = () => arq.filter((a) => /^09_documento_(cliente|titular)/.test(a.n)).sort((a, b) => nota(b) - nota(a))[0];
    const mapa = [
      [/identificacao do titular/, () => [docCli()]],
      [/^procuracao/, () => [ultimo(/^10_procuracao/) || ultimo(/procura/)]],
      [/identificacao do procurador/, () => [ultimo(/^11_documento_procurador/)]],
      [/formulario de solicitacao/, () => [ultimo(/^01_/)]],
      [/memorial tecnico/, () => [ultimo(/^02_/)]],
      [/art\/trt|art \/ trt/, () => [ultimo(/^00_art_trt_assinada/) || ultimo(/(art|trt).*\.pdf$/)]],
      [/diagrama unifilar/, () => [ultimo(/^03_/)]],
      [/diagrama de blocos/, () => [ultimo(/^04_/)]],
      [/relatorio de ensaio/, () => [ultimo(/^08_inmetro_inversor/)]],
      // lista do rateio + contas das UCs receptoras (07_Fatura_rateio_*); se o campo aceita 1 arquivo so, as contas vao em "Documentos adicionais"
      [/lista de unidades consumidoras/, (multi) => (D.modalidade && !/local/i.test(D.modalidade) ? [ultimo(/^07_lista/) || ultimo(/^07_(?!fatura)/), ...(multi ? faturasRat() : [])] : [])],
      [/documentos adicionais/, (multi) => (multi ? [ultimo(/^05_/), ultimo(/^06_/), ultimo(/^08_inmetro_modulo/), ultimo(/^12_datasheet_modulo/), ultimo(/^12_datasheet_inversor/), ...(listaMulti() ? [] : faturasRat())] : [ultimo(/^05_/)])],
    ];
    const faturasRat = () => (D.modalidade && !/local/i.test(D.modalidade) ? arq.filter((a) => /^07_fatura_rateio/.test(a.n)) : []);
    const listaMulti = () => [...document.querySelectorAll("input[type=file]")].some((i) => i.multiple && /lista de unidades consumidoras/.test(norm(rotulo(i))));
    const anexados = [], falhou = [], campoFalho = [];
    // confirmacao do portal: inputs escondidos image-* com o endereco do arquivo que ele guardou
    const uploads = () => [...document.querySelectorAll("input[type=hidden][name^=image-]")].map((i) => i.name + "=" + i.value).join("|");
    // avisos do portal durante o envio (alert ou janela de erro) sao capturados, sem travar a pagina
    let ultimoAviso = ""; const alertaOrig2 = window.alert; window.alert = (m) => { ultimoAviso = String(m || "upload recusado") };
    const avisoErro = () => [...document.querySelectorAll(".jconfirm-content,.swal2-html-container")].filter(vis).map((e) => e.textContent.trim()).find((t) => /upload|arquivo|tente|erro/i.test(t)) || "";
    const fechaAvisoPortal = () => { const b = [...document.querySelectorAll(".jconfirm-buttons button,.swal2-confirm")].filter(vis)[0]; if (b) b.click() };
    const vigia = setInterval(() => { const t = avisoErro(); if (t) ultimoAviso = t }, 400);
    for (const inp of [...document.querySelectorAll("input[type=file]")].filter((i) => vis(i) || vis(i.parentElement))) {
      const r = norm(rotulo(inp)), m = mapa.find(([re]) => re.test(r));
      if (!m) continue;
      const lista = m[1](inp.multiple).filter(Boolean);
      if (!lista.length) { if (/\*/.test(rotulo(inp)) && !/identificacao do titular/.test(r)) avisos.push("N\u00e3o achei na pasta o arquivo para \"" + rotulo(inp).replace(/\s+/g, " ").trim().slice(0, 70) + "\""); continue }
      // o portal sobe cada arquivo na hora (ajax) e so vale o que voltou como input escondido "image-...":
      // anexa um por vez, espera a confirmacao do portal e tenta de novo se falhar
      const nomes = lista.map((a) => a.nome).join(" + "), rot = rotulo(inp).replace(/\s+/g, " ").replace(/\*/g, "").trim().slice(0, 60);
      let ok = false, msgPortal = "";
      for (let tentativa = 1; tentativa <= 3 && !ok; tentativa++) {
        try {
          const antes = uploads();
          const dt = new DataTransfer();
          // 2a tentativa: nome so com letras/numeros/_ ; 3a: nome curto (o portal pode recusar nomes com hifen ou longos)
          const nomeTent = (a, i) => { const ext = ((a.nome.match(/\.[a-z0-9]{2,4}$/i) || [".pdf"])[0]).toLowerCase(); return tentativa === 1 ? a.nome : tentativa === 2 ? a.nome.slice(0, -ext.length).replace(/[^A-Za-z0-9_]+/g, "_") + ext : "anexo" + (i + 1) + ext };
          lista.forEach((a, i) => dt.items.add(new File([a.buf], nomeTent(a, i), { type: a.tipo || (/\.pdf$/i.test(a.nome) ? "application/pdf" : "") })));
          ultimoAviso = ""; inp.files = dt.files;
          inp.dispatchEvent(new Event("input", { bubbles: true })); inp.dispatchEvent(new Event("change", { bubbles: true }));
          log("\u23f3 Enviando ao portal: " + nomes + (tentativa > 1 ? " (tentativa " + tentativa + ")" : "") + "\u2026");
          const res = await espera(() => (uploads() !== antes ? "ok" : ultimoAviso || !inp.value ? "erro" : ""), 90000);
          ok = res === "ok";
          if (!ok) { log("\u21bb Tentativa " + tentativa + " falhou: " + (ultimoAviso || (res ? "o portal limpou o campo" : "sem resposta do portal")), "#b60"); msgPortal = ultimoAviso || (res ? "o portal recusou o arquivo" : "o portal n\u00e3o confirmou o envio em 90 s"); fechaAvisoPortal(); await dorme(1500) }
        } catch (e) { msgPortal = e.message }
      }
      if (ok) anexados.push(nomes); else { falhou.push(rot + ": " + nomes + " (" + msgPortal + ")"); campoFalho.push(inp); }
    }
    window.alert = alertaOrig2; clearInterval(vigia);
    for (const a of anexados) log("\u2705 Anexado e confirmado pelo portal: " + a);
    for (const x of falhou) log("\u274c N\u00c3O SUBIU: " + x, "#c00");
    if (!docCli()) avisos.push("Documento do titular (RG/CNH) n\u00e3o est\u00e1 na pasta do cliente: no HomologaGO, anexe em \"RG/CNH do titular\" com o projeto aberto e clique no favorito de novo.");

    for (const a of avisos) log("\u26a0 " + a, "#b45309");
    // campo obrigatorio sem arquivo tambem impede o envio
    const faltando = avisos.filter((t) => /^N\u00e3o achei na pasta o arquivo/.test(t));
    for (const t of faltando) falhou.push(t.replace(/^N\u00e3o achei na pasta o arquivo para /, "sem arquivo para "));
    for (const t of D.falhas || []) log("\u26a0 HomologaGO: " + t, "#c00");
    // trava da assinatura: documento sem assinatura do RT conferida nao foi mandado e impede o envio
    // conferencia final do HomologaGO: tudo que comeca com o sinal de bloqueio impede o envio
    for (const t of D.falhas || []) if (/^\u26d4|SEM a assinatura/.test(t)) falhou.push(t.replace(/^\u26d4\s*/, "") + " (corrija no HomologaGO e clique em Gerar todos)");
    if (falhou.length) {
      // destaca na pagina o(s) campo(s) que nao subiram e mostra uma faixa vermelha fixa no topo
      for (const i of campoFalho) { const box = i.closest("div") || i; box.style.outline = "3px solid #c00"; box.style.background = "#fee" }
      const fx = document.createElement("div"); fx.id = "hgoFaixa";
      fx.style.cssText = "position:fixed;top:0;left:0;right:0;z-index:2147483647;background:#c00;color:#fff;font:bold 15px Arial;padding:10px 14px;text-align:center";
      fx.textContent = "HomologaGO: N\u00c3O ENVIE AINDA. N\u00e3o subiu: " + falhou.join(" | ") + ". Anexe \u00e0 m\u00e3o no campo marcado em vermelho.";
      fx.onclick = () => fx.remove(); document.body.appendChild(fx);
      try { campoFalho[0].scrollIntoView({ block: "center" }) } catch (e) {}
    }
    if (falhou.length) log("N\u00c3O ENVIE AINDA: " + falhou.length + " arquivo(s) n\u00e3o subiram para o portal (veja acima). Clique no favorito de novo para tentar, ou anexe esse(s) arquivo(s) \u00e0 m\u00e3o no campo indicado.", "#c00");
    else log("\u2705 Todos os " + anexados.length + " anexos confirmados pelo portal. Confira a p\u00e1gina, marque \"N\u00e3o sou um rob\u00f4\" e clique em Enviar.", "#FF2D87");
    const env = [...document.querySelectorAll("button,input[type=submit]")].filter(vis).pop(); if (env) env.scrollIntoView({ block: "center" });
  } catch (e) {
    log("Erro: " + (e && e.message || e) + ". Me mande um print deste quadro.", "#c00");
  }
  fim();
})();
