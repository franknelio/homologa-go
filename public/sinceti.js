// HomologaGO \u2192 SINCETI: preenche o formul\u00e1rio "Preencher Termo de Responsabilidade T\u00e9cnica" (COD101)
// com os dados copiados no app (bot\u00e3o "Copiar dados da TRT"). Carregado pelo favorito "Preencher TRT".
// N\u00e3o digita o c\u00f3digo de valida\u00e7\u00e3o nem clica em "Cadastrar": isso fica com o profissional.
(async () => {
  if (window.__hgoTrt) return;
  window.__hgoTrt = true;
  const fim = () => { window.__hgoTrt = false; if (typeof agendaSumir === "function") agendaSumir(15000) };
  const $ = window.jQuery;
  const q = (s) => document.querySelector(s);
  const dorme = (ms) => new Promise((r) => setTimeout(r, ms));
  const espera = async (fn, ms = 8000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const v = fn(); if (v) return v; await dorme(150) } return null };
  const avisos = [], feitos = [];

  // painel de progresso
  const painel = document.createElement("div");
  painel.style.cssText = "position:fixed;right:16px;bottom:16px;z-index:999999;width:360px;max-height:70vh;overflow:auto;background:#fff;border:3px solid #FF6A00;border-radius:12px;box-shadow:0 8px 30px rgba(0,0,0,.3);font:13px/1.4 Arial,sans-serif;color:#222;padding:12px 14px";
  painel.innerHTML = '<b style="color:#FF2D87;font-size:15px">HomologaGO \u00b7 Preencher TRT</b><div id="hgoLog" style="margin-top:6px"></div>';
  document.body.appendChild(painel);

  // um painel s\u00f3 (clicar no favorito de novo troca o painel), bot\u00e3o de fechar e some sozinho no fim
  { const velho = document.getElementById("hgoPainelTrt"); if (velho) velho.remove() }
  painel.id = "hgoPainelTrt";
  const xis = document.createElement("button"); xis.textContent = "\u00d7"; xis.title = "Fechar";
  xis.style.cssText = "position:absolute;top:4px;right:8px;border:0;background:none;font-size:22px;line-height:1;cursor:pointer;color:#888";
  xis.onclick = () => painel.remove(); painel.style.position = "fixed"; painel.appendChild(xis);
  let someT = null; const agendaSumir = (ms) => { clearTimeout(someT); someT = setTimeout(() => { if (!painel.matches(":hover")) painel.remove(); else agendaSumir(5000) }, ms) };
  painel.addEventListener("mouseenter", () => clearTimeout(someT));
  painel.addEventListener("mouseleave", () => { if (!window.__hgoTrt) agendaSumir(8000) });
  const log = (t, cor) => { const d = document.createElement("div"); d.textContent = t; if (cor) d.style.color = cor; q("#hgoLog").appendChild(d); painel.scrollTop = 1e6 };

  // confirma\u00e7\u00e3o dentro do painel (o confirm() do navegador \u00e9 cancelado sozinho quando a janelinha do app est\u00e1 em foco)
  const pergunta = (txt) => new Promise(ok => {
    const box = document.createElement("div");
    box.style.cssText = "margin:8px 0;padding:8px;border:2px solid #FF2D87;border-radius:8px;background:#fff5fa";
    const p = document.createElement("div"); p.textContent = txt; p.style.cssText = "font-weight:bold;font-size:14px;margin-bottom:6px"; box.appendChild(p);
    const bt = (t, bg, v) => { const b = document.createElement("button"); b.textContent = t; b.style.cssText = "margin-right:8px;padding:6px 14px;border:0;border-radius:6px;color:#fff;font-weight:bold;cursor:pointer;background:" + bg; b.onclick = () => { box.remove(); ok(v) }; box.appendChild(b) };
    bt("Sim, preencher", "#16a34a", true); bt("N\u00e3o", "#c00", false);
    painel.appendChild(box); painel.scrollTop = 1e6; try { window.focus() } catch (e) {}
  });


  // cadastra o contratante novo: a janela do SINCETI abre como popup; aqui ela abre num quadro dentro
  // da pr\u00f3pria p\u00e1gina (mesmo site), o que deixa o script preencher e clicar em Cadastrar.
  async function cadastraContratante(D, tipo) {
    window.__hgoErroCad = "";
    let alvo = null; const wo = window.open;
    let ifr = null;
    const abreQuadro = (url) => {
      ifr = document.createElement("iframe"); ifr.src = url;
      ifr.style.cssText = "position:fixed;left:2vw;top:4vh;width:60vw;height:88vh;z-index:999998;background:#fff;border:3px solid #FF6A00;border-radius:10px";
      document.body.appendChild(ifr); return ifr.contentWindow;
    };
    window.open = function (url) { alvo = url; return abreQuadro(url) };
    // bot\u00e3o verde "Contratante n\u00e3o encontrado. Clique aqui para cadastrar" (aparece ap\u00f3s pesquisar o CPF)
    const botao = await espera(() => [...document.querySelectorAll("a,button,input[type=button],div,span")].filter((x) => x.offsetParent && /n[\u00e3a]o encontrad[\s\S]*cadastr/i.test(x.textContent || x.value || "")).sort((a, b) => (a.textContent || "").length - (b.textContent || "").length)[0], 6000);
    try { if (botao) { (botao.closest("a,button") || botao).click(); await dorme(2500) } if (!ifr) abreQuadro("main.php?form=CadastrarContratante" + (tipo === "PJ" ? "PJ" : "PF")) } finally { setTimeout(() => { window.open = wo }, 5000) }
    await dorme(1500);
    // o formul\u00e1rio pode abrir num quadro (popup interceptado) ou na pr\u00f3pria p\u00e1gina
    const docDe = () => { try { const dd = ifr && ifr.contentDocument; if (dd && dd.readyState === "complete" && dd.body && [...dd.querySelectorAll("input")].some((i) => /nome|cpf|cnpj/i.test(i.name || i.id) && i.type !== "hidden")) return dd; if (!ifr) { const dlg = [...document.querySelectorAll(".ui-dialog,[role=dialog]")].find((x) => x.offsetParent && x.querySelector("input")); if (dlg) return document } } catch (e) {} return /Cadastrar Contratante/i.test(document.body.textContent) && [...document.querySelectorAll("input")].some((i) => i.offsetParent && /nome/i.test(i.name || i.id)) ? document : null };
    const dc = await espera(docDe, 15000);
    if (!dc) { window.__hgoErroCad = "a janela de cadastro n\u00e3o carregou"; return false }
    if (ifr) try { ifr.contentWindow.opener = window } catch (e) {}
    const W = dc.defaultView, J = W.jQuery;
    const vis = (el) => el && (el.offsetParent || el.getClientRects().length);
    const disp = (el, ...t) => { for (const x of t) { el.dispatchEvent(new W.Event(x, { bubbles: true })); if (J) try { J(el).trigger(x) } catch (e) {} } };
    // acha o campo pelo id/name ou pelo texto do r\u00f3tulo ao lado
    const campo = (re, tag = "input,select,textarea") => {
      const els = [...dc.querySelectorAll(tag)].filter(vis);
      const porNome = els.find((e) => re.test(e.id || "") || re.test(e.name || ""));
      if (porNome) return porNome;
      const rot = [...dc.querySelectorAll("label,td,th,span,div,b")].filter((e) => vis(e) && e.children.length < 3 && re.test((e.textContent || "").trim().replace(/[:*\s]+$/, "")) && (e.textContent || "").trim().length < 40);
      for (const r of rot) {
        const f = r.htmlFor && dc.getElementById(r.htmlFor); if (f) return f;
        let n = r; for (let i = 0; i < 6 && n; i++) { n = n.nextElementSibling || (n.parentElement && n.parentElement.nextElementSibling); const e = n && (n.matches && n.matches(tag) ? n : n.querySelector && n.querySelector(tag)); if (e && vis(e)) return e }
      }
      return null;
    };
    const poe = (el, v) => { if (!el || v == null || v === "") return; el.removeAttribute("readonly"); el.focus(); el.value = v; disp(el, "input", "change", "keyup", "blur") };
    const escolhe = (el, re) => { if (!el) return; const o = [...el.options].find((o) => re.test(o.text)); if (o) { el.value = o.value; disp(el, "change") } };
    // campos do formul\u00e1rio CadastrarContratantePF/PJ do SINCETI (ids conhecidos; r\u00f3tulo como reserva)
    const id = (x) => { const e = dc.getElementById(x); return e && vis(e) ? e : null };
    const vazio = (e) => e && !String(e.value || "").trim();
    const nac = dc.querySelector("input[name=TIPO_TIPO][value=" + (tipo === "PJ" ? "PJ" : "PF") + "]") || [...dc.querySelectorAll("input[type=radio]")].find((r) => /nacional/i.test((r.parentElement || {}).textContent || "") && !/estrang/i.test(r.value || "")); if (nac && !nac.checked) { nac.click(); await dorme(800) }
    const doc = id(tipo === "PJ" ? "CNPJ" : "CPF") || campo(tipo === "PJ" ? /cnpj/i : /^cpf$|cpf/i); if (doc && !doc.value.replace(/\D/g, "")) { poe(doc, D.doc); await dorme(1200) }
    const nome = id(tipo === "PJ" ? "RAZAOSOCIAL" : "NOME") || id("NOME") || campo(tipo === "PJ" ? /raz[\u00e3a]o|^nome/i : /^nome$/i); poe(nome, String(D.nome).toUpperCase());
    const sx = id("SEXO"); if (sx) { sx.value = D.sexo === "F" ? "F" : "M"; disp(sx, "change") } else escolhe(campo(/sexo/i, "select"), D.sexo === "F" ? /fem/i : /masc/i);
    const em = id("EMAIL") || campo(/e-?mail/i); if (em) em.value = "";
    const pais = id("ENDERECO_PAIS"); if (pais && !pais.value) { const o = [...pais.options].find((o) => /^bras/i.test(o.text)); if (o) { pais.value = o.value; disp(pais, "change") } }
    if (D.cep) {
      const cep = id("CEP") || id("ENDERECO_CEP") || [...dc.querySelectorAll("input")].find((i) => vis(i) && /cep/i.test(i.id + i.name)); poe(cep, D.cep);
      const bt = dc.getElementById("aproveitarCEP") || [...dc.querySelectorAll("button,input[type=button],a")].find((b) => /endere[\u00e7c]o a partir do cep/i.test(b.textContent || b.value || ""));
      if (bt) { bt.click(); await dorme(3500) }
    }
    const tl = id("TIPOLOGRADOURO"); if (tl && !tl.value) { const alvoT = String(D.tipoLog || "RUA").toUpperCase(); const o = [...tl.options].find((o) => o.value && o.value.toUpperCase() === alvoT) || [...tl.options].find((o) => o.value === "RUA"); if (o) { tl.value = o.value; disp(tl, "change") } }
    const lg = id("LOGRADOURO"); if (vazio(lg)) poe(lg, String(D.logradouro || "").toUpperCase());
    const nu = id("ENDERECO_NUMERO") || campo(/n[\u00fau]mero/i); if (vazio(nu)) poe(nu, D.numero || "S/N");
    const ba = id("BAIRRO"); if (vazio(ba)) poe(ba, String(D.bairro || "CENTRO").toUpperCase().slice(0, 30));
    const ufi = dc.getElementById("UF"); if (ufi && !String(ufi.value || "").trim()) poe(ufi, D.uf || "GO");
    const te = id("ENDERECO_TELEFONE"); if (vazio(te) && D.tel) poe(te, D.tel);
    // cidade costuma vir do CEP; se ficou vazia, escolhe pelo nome no select (select2)
    const ci = dc.getElementById("CIDADE") || dc.querySelector("select[id*=CIDADE],select[name*=CIDADE]");
    if (ci && !ci.value && D.cidade) { const alvo = D.cidade.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase(); const o = [...ci.options].find((o) => o.text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase() === alvo); if (o) { ci.value = o.value; disp(ci, "change") } }
    // select2 que busca a cidade digitando (sem op\u00e7\u00f5es prontas): abre, digita e escolhe
    if (ci && !ci.value && D.cidade && J && J.fn.select2) {
      const nz = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().trim();
      try {
        J(ci).select2("open");
        const inp = await espera(() => dc.querySelector(".select2-drop-active .select2-input") || dc.querySelector(".select2-search input"), 4000);
        if (inp) { inp.value = D.cidade; J(inp).trigger("keyup-change"); disp(inp, "input", "keyup") }
        const li = await espera(() => { const L = [...dc.querySelectorAll(".select2-results li.select2-result-selectable,.select2-results__option")]; return L.find((x) => nz(x.textContent) === nz(D.cidade) || nz(x.textContent).startsWith(nz(D.cidade) + " ") || nz(x.textContent).startsWith(nz(D.cidade) + "-") || nz(x.textContent).startsWith(nz(D.cidade) + "/")) || L.find((x) => nz(x.textContent).includes(nz(D.cidade))) }, 8000);
        if (li) { for (const t of ["mousedown", "mouseup", "click"]) li.dispatchEvent(new W.MouseEvent(t, { bubbles: true })) } else { J(ci).select2("close"); avisos.push("Cadastro do contratante: escolha a cidade " + D.cidade + " no campo Cidade") }
        await dorme(600);
      } catch (e) {}
    }
    await dorme(500);
    const cad = [...dc.querySelectorAll("button,input[type=button],input[type=submit],a")].filter(vis).find((b) => /^\s*cadastrar\s*$/i.test(b.textContent || b.value || ""));
    if (!cad) { window.__hgoErroCad = "n\u00e3o achei o bot\u00e3o Cadastrar da janela"; return false }
    let alerta = ""; const wa = W.alert; W.alert = (m) => { alerta = String(m) }; W.confirm = () => true;
    cad.click();
    const docAgora = () => { try { return ifr ? ifr.contentDocument : document } catch (e) { return null } };
    const okTxt = () => { const d = docAgora(); const t = alerta + " " + ((d && d.body && d.body.textContent) || ""); return /sucesso|cadastrado com|realizado com/i.test(t) };
    await espera(okTxt, 10000); W.alert = wa;
    const d2 = docAgora();
    const avisosForm = d2 ? [...d2.querySelectorAll(".formError,.formErrorContent,.erro,.error,.msgErro")].filter(vis).map((e) => (e.textContent || "").trim()).filter(Boolean) : [];
    if (!okTxt()) {
      window.__hgoErroCad = "o SINCETI n\u00e3o confirmou o cadastro" + (alerta ? ": " + alerta.slice(0, 120) : "") + (avisosForm.length ? " (" + avisosForm.slice(0, 3).join("; ") + ")" : "") + ". O quadro do cadastro ficou aberto: confira, corrija e clique em Cadastrar nele";
      return false;
    }
    if (ifr) setTimeout(() => ifr.remove(), 1500);
    log("\u2713 Contratante cadastrado" + (alerta ? " (" + alerta.slice(0, 80) + ")" : "") + " \u00b7 sexo " + (D.sexo === "F" ? "feminino" : "masculino") + " \u00b7 sem e-mail");
    return true;
  }
  try {
    if (/homologa-go\.vercel\.app$/.test(location.hostname)) {
      log("Este bot\u00e3o \u00e9 o favorito: arraste-o para a barra de favoritos e clique nele na p\u00e1gina do SINCETI (TRT \u2192 Preencher Termo de Responsabilidade T\u00e9cnica).", "#b45309");
      agendaSumir(8000); window.__hgoTrt = false; return;
    }
    if (!q("#FORMADEREGISTRO")) {
      log("Abra antes: TRT \u2192 Preencher Termo de Responsabilidade T\u00e9cnica e clique em \"Li e Compreendi\". Depois clique no favorito de novo.", "#c00");
      return fim();
    }
    // dados copiados no app
    let txt = window.__HGO_DADOS ? "HGO-TRT:" + JSON.stringify(window.__HGO_DADOS) : "";
    // busca os dados direto no HomologaGO (projeto aberto), sem copiar e colar
    if (!txt) {
      const APP = "https://homologa-go.vercel.app";
      log("Pegando os dados do projeto aberto no HomologaGO\u2026");
      const w = window.open(APP + "/?ponte=1", "hgoPonte", "width=520,height=320");
      if (w) {
        const dd = await new Promise((ok) => {
          const iv = setInterval(() => { try { w.postMessage({ tipo: "hgo-pronto-trt" }, APP) } catch (e) {} }, 700);
          const fn = (e) => { if (e.origin === APP && e.data && e.data.tipo === "hgo-trt") { clearInterval(iv); removeEventListener("message", fn); ok(e.data.dados) } };
          addEventListener("message", fn); setTimeout(() => { clearInterval(iv); ok(null) }, 60000);
        });
        if (dd) txt = "HGO-TRT:" + JSON.stringify(dd);
        else log("N\u00e3o recebi os dados do HomologaGO (o projeto do cliente est\u00e1 aberto no app?).", "#b45309");
      } else log("O Chrome bloqueou a janelinha do HomologaGO: permita pop-ups deste site e clique no favorito de novo.", "#b45309");
    }
    if (!txt) try { txt = await navigator.clipboard.readText() } catch (e) {}
    if (!/HGO-TRT:/.test(txt)) txt = prompt("Cole aqui (Ctrl+V) os dados copiados no HomologaGO e clique em OK:") || "";
    const m = txt.match(/HGO-TRT:(\{[\s\S]*\})/);
    if (!m) { log("N\u00e3o achei os dados. No app, clique em \"Copiar dados da TRT\" e tente de novo.", "#c00"); return fim() }
    const D = JSON.parse(m[1]);
    if (!(await pergunta("Preencher a TRT do cliente " + D.nome + "?"))) { log("Cancelado: abra o projeto certo no HomologaGO e clique no favorito de novo.", "#c00"); return fim() }
    log("Cliente: " + D.nome);
    // sem CEP no projeto (a conta nem sempre traz): procura no ViaCEP pela cidade + rua e escolhe o do bairro
    if (!String(D.cep || "").replace(/\D/g, "") && D.cidade) {
      const sa = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/^(SETOR|ST|BAIRRO|JARDIM|JD|VILA|VL|PARQUE|PQ|RESIDENCIAL|RES)\.?\s+/, "").replace(/\bCENTRAL\b/, "CENTRO").trim();
      const rua = String(D.logradouro || "").split(",")[0].replace(/\b(Q|QD|QUADRA|L|LT|LOTE|N|NO)\b\.?\s*\d*/gi, " ").replace(/^(S|STA|STO)\.?\s+/i, (m) => ({ S: "SAO ", STA: "SANTA ", STO: "SANTO " })[m.replace(/[.\s]/g, "").toUpperCase()]).replace(/\s+/g, " ").trim();
      const termos = [rua, ...rua.split(" ").filter((p) => p.length >= 4).sort((a, b) => b.length - a.length)].filter((t, i, a) => t.length >= 3 && a.indexOf(t) === i);
      for (const t of termos) {
        try {
          const r = await fetch("https://viacep.com.br/ws/" + encodeURIComponent(D.uf || "GO") + "/" + encodeURIComponent(D.cidade) + "/" + encodeURIComponent(t) + "/json/");
          const L = r.ok ? await r.json() : [];
          if (Array.isArray(L) && L.length) { const e = L.find((x) => sa(x.bairro) === sa(D.bairro)) || L.find((x) => sa(x.bairro).includes(sa(D.bairro)) || sa(D.bairro).includes(sa(x.bairro))) || L[0]; D.cep = e.cep; log("\u2713 CEP " + e.cep + " achado pelo endere\u00e7o (" + e.logradouro + ", " + e.bairro + "). Confira."); break }
        } catch (e) {}
      }
      if (!D.cep) avisos.push("O projeto est\u00e1 sem CEP e n\u00e3o achei pelo endere\u00e7o: digite o CEP do cliente no campo CEP.");
    }

    const dispara = (el, ...tipos) => { for (const t of tipos) { el.dispatchEvent(new Event(t, { bubbles: true })); if ($) try { $(el).trigger(t) } catch (e) {} } };
    const sel = (id, v) => { const el = q("#" + id); if (!el) return false; el.value = v; dispara(el, "change"); return el.value == v };
    const txtSet = (id, v) => { const el = q("#" + id); if (!el) return false; el.removeAttribute("readonly"); el.value = v; dispara(el, "input", "change", "blur"); return true };
    const digita = (el, v) => { el.focus(); el.value = v; for (const t of ["keydown", "keypress", "input", "keyup"]) { const ev = new KeyboardEvent(t, { bubbles: true, key: String(v).slice(-1) }); el.dispatchEvent(ev) } if ($) try { $(el).trigger("keyup") } catch (e) {} };
    const clica = (el) => { if (!el) return false; el.click(); return true };

    // 1. dados gerais
    // o resto do formul\u00e1rio s\u00f3 carrega depois de escolher a forma de registro
    if (q("#FORMADEREGISTRO").value != "5" || !q("#PARTICIPACAOTECNICA")) { sel("FORMADEREGISTRO", "5"); await espera(() => q("#PARTICIPACAOTECNICA") && q("#NOVO_ATIVIDADE"), 15000); await dorme(800) }
    if (!q("#PARTICIPACAOTECNICA")) { log("O formul\u00e1rio n\u00e3o carregou depois da forma de registro. Escolha INICIAL e clique no favorito de novo.", "#c00"); return fim() }
    sel("PARTICIPACAOTECNICA", "11"); sel("FINALIDADE", D.finalidade || "29");
    sel("ACAOINSTITUCIONAL", "17"); if (q("#ENTIDADEDECLASSE")) sel("ENTIDADEDECLASSE", "1");
    txtSet("OBSERVACAO", D.obs);
    log("\u2713 Forma de registro, participa\u00e7\u00e3o, finalidade, a\u00e7\u00e3o institucional e observa\u00e7\u00e3o");

    // 2. atividade
    if (!q("#NIVEL0")) { clica(q("#NOVO_ATIVIDADE")); await espera(() => q("#NIVEL0")) }
    if (q("#NIVEL0")) {
      if (q("#NIVEL0").value != "1004") { sel("NIVEL0", "1004"); await dorme(800) }
      if (q("#ATIVIDADEPROFISSIONAL0").value != "4059") { sel("ATIVIDADEPROFISSIONAL0", "4059"); await dorme(1000) }
      const campo = await espera(() => { const c = q("#LABELATUACAO0"); return c && !c.disabled && c });
      const escolhidas = () => (q("#listaAtividadeEscolhidoATUACAO0") || {}).textContent || "";
      for (const cod of D.atividades) {
        if (new RegExp("\\b" + cod + " - ").test(escolhidas())) continue;
        if (!campo) { avisos.push("Atividade " + cod + ": escolha na lista"); continue }
        digita(campo, cod);
        const li = await espera(() => [...document.querySelectorAll("#listaAtividadeEscolherATUACAO0 li, #listaAtividadeEscolherATUACAO0 a")].find((x) => new RegExp("^\\s*" + cod + "\\b").test(x.textContent)), 6000);
        if (li) { clica(li); await espera(() => new RegExp("\\b" + cod + " - ").test(escolhidas()), 3000) }
        else avisos.push("Atividade " + cod + ": digite " + cod + " no campo de atividades e clique nela");
      }
      sel("UNIDADE0", "18923187"); txtSet("QUANTIDADE0", D.kwp);
      log("\u2713 Atividade: 13 - PROJETO \u00b7 50 - PROJETO E EXECU\u00c7\u00c3O \u00b7 " + D.atividades.join(", ") + " \u00b7 " + D.kwp + " kWp");
    } else avisos.push("N\u00e3o abriu a parte de Atividade: clique em \"Adicionar Atividade\" e rode de novo");

    // 3. contrato
    if (!q("#CONTRATO_VALOR0")) { clica(q("#NOVO_CONTRATO")); await espera(() => q("#CONTRATO_VALOR0")) }
    if (q("#CONTRATO_VALOR0")) {
      const pj = String(D.doc).length > 11, tipo = pj ? "PJ" : "PF";
      const res = () => (q("#contratante0_ResultPesquisa") || {}).textContent || "";
      const normC = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/\s+/g, " ").trim();
      const selecionado = () => /Nome:/i.test(res());
      // marca o tipo de contratante, digita o CPF/CNPJ (ou o nome) e escolhe a sugest\u00e3o; devolve true se ficou selecionado
      const selContratante = async (modo) => {
        const suf = tipo + (modo === "nome" ? "Nome" : "");
        const rad = await espera(() => q("#contratante0_Contratante" + suf), 20000);
        if (!rad) { window.__hgoDiag0 = "op\u00e7\u00e3o do contratante n\u00e3o apareceu"; return false }
        clica(rad); await dorme(500);
        if (!rad.checked) { rad.checked = true; dispara(rad, "click", "change"); await dorme(500) }
        const c = await espera(() => { const x = q("#contratante0_CampoContratante" + suf); return x && x.offsetParent ? x : null }, 5000);
        if (!c) { window.__hgoDiag0 = "campo de pesquisa do contratante n\u00e3o apareceu"; return false }
        const termo = modo === "nome" ? String(D.nome).toUpperCase() : String(D.doc);
        // digita em duas etapas: a lista de sugest\u00f5es guarda a busca anterior e n\u00e3o refaz a mesma
        digita(c, ""); await dorme(200); digita(c, termo.slice(0, -1)); await dorme(500); digita(c, termo);
        const lista = () => [...document.querySelectorAll("#as_" + c.id + " li a")].filter((x) => x.offsetParent);
        const op = await espera(() => { if (selecionado()) return "ok"; const l = lista(); if (!l.length) return null; return modo === "nome" ? (l.find((x) => normC(x.textContent).includes(normC(D.nome))) || l[0]) : l[0] }, 10000);
        if (op && op !== "ok") { op.dispatchEvent(new MouseEvent("mouseover", { bubbles: true })); op.onmouseover && op.onmouseover(); clica(op); await dorme(1500) }
        const ok = !!(await espera(() => selecionado() ? 1 : null, 6000));
        if (!ok) { const ul = q("#as_" + c.id); window.__hgoDiag0 = "pesquisa por " + (modo === "nome" ? "nome" : "CPF/CNPJ") + " sem resultado (" + (ul ? normC(ul.textContent).slice(0, 80) || "lista vazia" : "sem lista") + ")" }
        return ok;
      };
      const aproveita = async () => { const p = await espera(() => q("#proprietario0_AproveitaDados"), 5000); if (p && !p.checked) { clica(p); await dorme(800) } log("\u2713 Propriet\u00e1rio: aproveita dados do contratante") };
      let ok = selecionado() || await selContratante("doc");
      if (ok) log("\u2713 Contratante encontrado");
      else {
        log("Contratante n\u00e3o cadastrado: cadastrando " + D.nome + "\u2026");
        if (await cadastraContratante(D, tipo)) {
          await dorme(1500);
          ok = selecionado() || await selContratante("doc") || await selContratante("nome") || await selContratante("doc");
          if (ok) log("\u2713 Contratante cadastrado e selecionado");
          else avisos.push("Contratante cadastrado, mas n\u00e3o ficou selecionado (" + (window.__hgoDiag0 || "") + "): marque \"Contratante Pessoa F\u00edsica\", digite o CPF " + D.doc + " e clique no nome");
        } else avisos.push("N\u00e3o consegui cadastrar o contratante " + D.doc + " sozinho (" + (window.__hgoErroCad || "janela n\u00e3o abriu") + ")");
      }
      if (ok) await aproveita();
      txtSet("CONTRATO_DATAINICIO0", D.inicio); txtSet("CONTRATO_DATAFIM0", D.fim); txtSet("CONTRATO_VALOR0", D.valor);
      log("\u2713 In\u00edcio " + D.inicio + " \u00b7 t\u00e9rmino " + D.fim + " \u00b7 valor R$ " + D.valor);

      // 4. endere\u00e7o da obra
      clica(q("input[name='escolha_endereco'][value='outro']")); await dorme(600);
      sel("CONTRATO_ENDERECO_PAIS0", q("#CONTRATO_ENDERECO_PAIS0 option[value='BRA']") ? "BRA" : q("#CONTRATO_ENDERECO_PAIS0").value);
      txtSet("CONTRATO_ENDERECO_CEP0", D.cep); await dorme(2500);
      if (D.tipoLog) sel("CONTRATO_ENDERECO_TIPOLOGRADOURO0", D.tipoLog);
      if (D.logradouro) txtSet("CONTRATO_ENDERECO_LOGRADOURO0", D.logradouro);
      txtSet("CONTRATO_ENDERECO_NUMERO0", D.numero || "S/N");
      if (D.complemento) txtSet("CONTRATO_ENDERECO_COMPLEMENTO0", D.complemento);
      if (D.bairro) txtSet("CONTRATO_ENDERECO_BAIRRO0", D.bairro);
      if (D.tel) txtSet("CONTRATO_ENDERECO_TELEFONE0", D.tel);
      // cidade (select2)
      const cid = q("#CONTRATO_ENDERECO_CIDADE0");
      const nomeCid = () => (document.querySelector("#s2id_CONTRATO_ENDERECO_CIDADE0 .select2-chosen") || {}).textContent || "";
      const norm = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().trim();
      if (cid && $ && $.fn.select2 && !norm(nomeCid()).includes(norm(D.cidade))) {
        try {
          $(cid).select2("open");
          const inp = await espera(() => q(".select2-drop-active .select2-input") || q(".select2-input:not(.select2-offscreen)"));
          if (inp) { inp.value = D.cidade; $(inp).trigger("keyup-change"); dispara(inp, "input", "keyup") }
          const r = await espera(() => [...document.querySelectorAll(".select2-results li.select2-result-selectable")].find((x) => norm(x.textContent).includes(norm(D.cidade)) && (!D.uf || norm(x.textContent).includes(D.uf))) || [...document.querySelectorAll(".select2-results li.select2-result-selectable")].find((x) => norm(x.textContent).startsWith(norm(D.cidade))), 8000);
          if (r) { r.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })); r.dispatchEvent(new MouseEvent("mouseup", { bubbles: true })); clica(r) }
          else { $(cid).select2("close"); avisos.push("Cidade: pesquise " + D.cidade + " no campo Cidade e escolha") }
          await dorme(800);
        } catch (e) { avisos.push("Cidade: pesquise " + D.cidade + " no campo Cidade e escolha") }
      }
      log("\u2713 Endere\u00e7o da obra: " + [D.tipoLog, D.logradouro, D.numero || "S/N", D.bairro, D.cidade + "/" + D.uf, D.cep].filter(Boolean).join(", "));

      // 5. coordenadas (o SINCETI coloca Bras\u00edlia sozinho)
      if (D.lat && D.lon) {
        sel("CONTRATO_ENDERECO_TIPO_CORDENADA0", "dd");
        const man = q("#COORDENADASMANUAL0"); if (man && !man.checked) { clica(man); await dorme(300) }
        txtSet("CONTRATO_ENDERECO_LATITUDE0", D.lat); txtSet("CONTRATO_ENDERECO_LONGITUDE0", D.lon);
        log("\u2713 Coordenadas " + D.lat + ", " + D.lon);
      } else avisos.push("Coordenadas: o projeto n\u00e3o tem latitude/longitude. Preencha \u00e0 m\u00e3o (N\u00c3O deixe as de Bras\u00edlia -15.77/-47.92)");
    } else avisos.push("N\u00e3o abriu a parte de Contrato: clique em \"Adicionar Contrato\" e rode de novo");

    // confer\u00eancia final
    const lat = (q("#CONTRATO_ENDERECO_LATITUDE0") || {}).value || "";
    if (/^-?15\.77/.test(lat)) avisos.push("ATEN\u00c7\u00c3O: as coordenadas est\u00e3o em Bras\u00edlia. Corrija antes de cadastrar.");
    for (const a of avisos) log("\u26a0 " + a, "#b45309");
    log(avisos.length ? "Resolva os itens \u26a0 acima." : "Tudo preenchido.", avisos.length ? "#b45309" : "#15803d");
    log("Agora confira a p\u00e1gina, digite o c\u00f3digo de valida\u00e7\u00e3o e clique em Cadastrar.", "#FF2D87");
    const code = q("#code"); if (code) { code.scrollIntoView({ block: "center" }); code.focus() }
  } catch (e) {
    log("Erro: " + (e && e.message || e) + ". Termine \u00e0 m\u00e3o ou me mande um print.", "#c00");
  }
  const x = document.createElement("button"); x.textContent = "Fechar"; x.style.cssText = "margin-top:8px;padding:4px 12px;border:0;border-radius:6px;background:#FF6A00;color:#fff;cursor:pointer";
  x.onclick = () => painel.remove(); painel.appendChild(x);
  fim();
})();
