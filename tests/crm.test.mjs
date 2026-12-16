// CRM → HomologaGO: arquivos do grupo de WhatsApp em formatos diferentes, papel pelo nome ou pela IA, e arquivos que chegam depois.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { iniciar } from "./servidor.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
let srv, nav, ctx, crm, app, base;
before(async () => {
  srv = await iniciar(); base = srv.url.replace("127.0.0.1", "localhost");
  nav = await chromium.launch(); ctx = await nav.newContext();
  await ctx.route("**/api/ler-documentos", (r) => {
    const tipo = JSON.parse(r.request().postData() || "{}").tipo;
    r.fulfill({ contentType: "application/json", body: JSON.stringify({ dados: tipo === "classificar" ? { tipo: "rg_cnh" } : {} }) });
  });
  crm = await ctx.newPage();
  await crm.goto(base + "/app/view/sight/main.php?form=CRM");
  const [popup] = await Promise.all([ctx.waitForEvent("page"), crm.evaluate((u) => { window.__app = window.open(u + "/?crm=1") }, base)]);
  app = popup; await app.waitForFunction(() => typeof achaArquivos === "undefined" && typeof calc === "function");
  await app.evaluate(() => { sessao = { user: { id: "u1" }, access_token: "x" } });
});
after(async () => { await nav?.close(); srv?.fechar() });

test("RG sem papel (IA classifica), conta por nome em data URL e equipamentos", async () => {
  await app.evaluate(() => { window.__go = 0; window.__trava = (e) => { window.__go++; e.stopImmediatePropagation(); e.preventDefault() }; document.querySelector("#qGo").addEventListener("click", window.__trava, true) });
  await crm.evaluate(async (base) => {
    const cv = document.createElement("canvas"); cv.width = 60; cv.height = 40; cv.getContext("2d").fillRect(0, 0, 30, 20);
    const jpg = cv.toDataURL("image/jpeg");
    window.__app.postMessage({ tipo: "hgo-crm-dados", dados: { cliente: "LETICIA TESTE", iP: 6, mP: 620, mQ: 12 },
      midias: [{ fileName: "WhatsApp Image 2026-11-23.jpeg", mimetype: "image/jpeg", base64: jpg.split(",")[1] },
               { name: "conta_luz.pdf", dataUrl: "data:application/pdf;base64," + btoa("%PDF-1.4 teste") }] }, base);
  }, base);
  await app.waitForFunction(() => /RG\/CNH 1, conta 1/.test(document.querySelector("#crmAviso")?.textContent || ""), null, { timeout: 15000 });
  const r = await app.evaluate(() => [document.querySelector("#q_docTit").files[0]?.name, qFiles.map((f) => f.name), document.querySelector("#q_iP").value]);
  assert.deepEqual(r, ["WhatsApp Image 2026-11-23.jpeg", ["conta_luz.pdf"], "6"]);
  // CRM sem modalidade (Breno, 14/12): sem conta de rateio vira Autoconsumo local e gera sozinho, em vez de parar em "Gerando o projeto…"
  await app.waitForFunction(() => window.__go > 0, null, { timeout: 5000 });
  assert.equal(await app.evaluate(() => { document.querySelector("#qGo").removeEventListener("click", window.__trava, true); return qModSel }), "Autoconsumo local");
});

test("arquivo que chega depois entra; contrato nunca vira procuração", async () => {
  await crm.evaluate((base) => {
    window.__app.postMessage({ tipo: "hgo-crm-arquivos", arquivos: [{ nome: "CONTRATO SOLARCITY.pdf", papel: "proc", b64: btoa("%PDF-1.4 c") }, { nome: "fatura2.pdf", b64: btoa("%PDF-1.4 f") }] }, base);
  }, base);
  await app.waitForFunction(() => /conta 2/.test(document.querySelector("#crmAviso")?.textContent || ""), null, { timeout: 15000 });
  const r = await app.evaluate(() => [document.querySelector("#q_proc").files.length, qFiles.length]);
  assert.deepEqual(r, [0, 2]);
});

test("conta marcada 'Receptora' no grupo vai para o rateio; a 'Geradora' fica como conta principal", async () => {
  await app.evaluate(() => { qFiles = []; qGerFile = null; renderChips(); document.querySelector("#q_rat").value = ""; qModSel = ""; desenharQMod();
    fileToImages = async () => [new Blob(["x"], { type: "image/jpeg" })]; const orig = sample.json; sample.json = async (p, o) => (o && o.tipo === "classificar" ? { tipo: "fatura" } : orig(p, o)) });
  await crm.evaluate((base) => {
    window.__app.postMessage({ tipo: "hgo-crm-arquivos",
      arquivos: [{ nome: "000109843401215.pdf", b64: btoa("%PDF-1.4 g") }, { nome: "000110136801261.pdf", b64: btoa("%PDF-1.4 r") }],
      mensagens: [{ autor: "Julia", arquivo: "000109843401215.pdf" }, { autor: "Julia", citado: "000109843401215.pdf", texto: "Geradora" },
                  { autor: "Julia", arquivo: "000110136801261.pdf" }, { autor: "Julia", citado: "000110136801261.pdf", texto: "Receptora" }] }, base);
  }, base);
  await app.waitForFunction(() => document.querySelector("#q_rat").files.length === 1, null, { timeout: 15000 });
  const r = await app.evaluate(() => [qFiles.map((f) => f.name), qGerFile?.name, [...document.querySelector("#q_rat").files].map((f) => f.name), qModSel]);
  assert.deepEqual(r, [["000109843401215.pdf"], "000109843401215.pdf", ["000110136801261.pdf"], "Autoconsumo remoto"]);
});

test("duas contas sem rótulo: pergunta qual é a geradora e manda a outra para o rateio", async () => {
  await app.evaluate(() => { qGerFile = null; qFiles = [new File(["%PDF a"], "conta_A.pdf", { type: "application/pdf" }), new File(["%PDF b"], "conta_B.pdf", { type: "application/pdf" })]; renderChips();
    document.querySelector("#q_rat").value = ""; qModSel = "Autoconsumo local"; desenharQMod(); window.__r = separaContas() });
  await app.waitForSelector("#gerEsc [data-ger='1']");
  await app.click("#gerEsc [data-ger='1']");
  const r = await app.evaluate(async () => [await window.__r, qFiles.map((f) => f.name), [...document.querySelector("#q_rat").files].map((f) => f.name), qModSel]);
  assert.deepEqual(r, [true, ["conta_B.pdf"], ["conta_A.pdf"], "Autoconsumo remoto"]);
});

test("cliente que já tem projeto (Manoel): o que o CRM não mandou vem do projeto existente", async () => {
  const [app2] = await Promise.all([ctx.waitForEvent("page"), crm.evaluate((u) => { window.__app2 = window.open(u + "/?crm=1") }, base)]);
  await app2.waitForFunction(() => typeof achaArquivos === "undefined" && typeof calc === "function");
  await app2.evaluate(() => { sessao = { user: { id: "u1" }, access_token: "x" };
    const a = projects(); a["00000000-0000-0000-0000-0000000000aa"] = { ...EXAMPLE, _id: "00000000-0000-0000-0000-0000000000aa", nome: "MANOEL ISIDORO DE CAMPOS", doc: "520.716.931-91", uc: "4.304.947.012-30",
      iFab: "Growatt", iMod: "MID 20KTL3-X2", iP: 20, iQ: 1, mFab: "ERA SOLAR", mMod: "ERA-RA72HC", mP: 610, mQ: 32, modalidade: "Autoconsumo local", lat: -16.36, lon: -49.51, _saved: new Date().toISOString() };
    store("hgo_projects", a) });
  await crm.evaluate((base) => { window.__app2.postMessage({ tipo: "hgo-crm-dados", dados: { cliente: "Manoel Isidorio", iP: 20 }, arquivos: [] }, base) }, base);
  await app2.waitForFunction(() => /Projeto que já existe/.test(document.querySelector("#crmAviso")?.textContent || "") || /Falta/.test(document.querySelector("#crmAviso")?.textContent || ""), null, { timeout: 15000 });
  const r = await app2.evaluate(() => [$("#q_mP").value, $("#q_mQ").value, $("#q_mMod").value, $("#q_iMod").value, qModSel, !!$("#q_loc").value]);
  assert.deepEqual(r, ["610", "32", "ERA-RA72HC", "MID 20KTL3-X2", "Autoconsumo local", true]);
  await app2.close();
});

test("CRM manda a fatura marcada como RG (Elmy): abre o projeto que já existe, completo, em vez de um em branco", async () => {
  const [app3] = await Promise.all([ctx.waitForEvent("page"), crm.evaluate((u) => { window.__app3 = window.open(u + "/?crm=1") }, base)]);
  await app3.waitForFunction(() => typeof achaArquivos === "undefined" && typeof calc === "function");
  await app3.evaluate(() => { sessao = { user: { id: "u1" }, access_token: "x" };
    const a = projects(); a["00000000-0000-0000-0000-0000000000bb"] = { ...EXAMPLE, _id: "00000000-0000-0000-0000-0000000000bb", nome: "ELMY ALVES PEREIRA", doc: "111.444.777-35", uc: "1.234.567.890-12",
      iFab: "Growatt", iMod: "MIN 5000TL-X", iP: 5, iQ: 1, mFab: "ERA SOLAR", mMod: "ERA-RA72HC", mP: 610, mQ: 10, modalidade: "Autoconsumo local", lat: -16.36, lon: -49.51, _saved: new Date().toISOString() };
    store("hgo_projects", a) });
  await crm.evaluate((base) => { window.__app3.postMessage({ tipo: "hgo-crm-dados", dados: { cliente: "ELMY ALVES PEREIRA" }, arquivos: [] }, base) }, base);
  await app3.waitForFunction(() => /Projeto que já existe|Falta|Aguardando/.test(document.querySelector("#crmAviso")?.textContent || ""), null, { timeout: 15000 });
  // ainda esperando os arquivos do grupo: não troca de projeto
  assert.notEqual(await app3.evaluate(() => P._id), "00000000-0000-0000-0000-0000000000bb");
  await crm.evaluate((base) => { window.__app3.postMessage({ tipo: "hgo-crm-arquivos", arquivos: [{ nome: "procuracao.pdf", papel: "procuracao", dataUrl: "data:application/pdf;base64,JVBERiBw" }] }, base) }, base);
  await app3.waitForFunction(() => /abri o projeto que já existe/.test(document.querySelector("#crmAviso")?.textContent || ""), null, { timeout: 15000 });
  const r = await app3.evaluate(() => [P._id, P.nome, P.doc, P.iMod, $("#form").querySelector("[name=nome],#f_nome")?.value || P.nome]);
  assert.deepEqual(r.slice(0, 4), ["00000000-0000-0000-0000-0000000000bb", "ELMY ALVES PEREIRA", "111.444.777-35", "MIN 5000TL-X"]);
  await app3.close();
});

test("robô marca a foto da fatura como RG (Josemar 16/12): a IA confere e ela vira conta; o RG de verdade fica no quadro 1", async () => {
  const [app4] = await Promise.all([ctx.waitForEvent("page"), crm.evaluate((u) => { window.__app4 = window.open(u + "/?crm=1") }, base)]);
  let n = 0;
  await app4.route("**/api/ler-documentos", (r) => { const tipo = JSON.parse(r.request().postData() || "{}").tipo;
    r.fulfill({ contentType: "application/json", body: JSON.stringify({ dados: tipo === "classificar" ? { tipo: n++ === 0 ? "fatura" : "rg_cnh" } : {} }) }) });
  await app4.waitForFunction(() => typeof achaArquivos === "undefined" && typeof calc === "function");
  await app4.evaluate(() => { sessao = { user: { id: "u1" }, access_token: "x" }; document.querySelector("#qGo").addEventListener("click", (e) => { e.stopImmediatePropagation(); e.preventDefault() }, true) });
  await crm.evaluate((base) => {
    const cv = document.createElement("canvas"); cv.width = 60; cv.height = 40; cv.getContext("2d").fillRect(0, 0, 30, 20);
    const jpg = cv.toDataURL("image/jpeg").split(",")[1];
    window.__app4.postMessage({ tipo: "hgo-crm-dados", dados: { cliente: "JOSEMAR TESTE", iP: 3, mP: 610, mQ: 6 },
      arquivos: [{ nome: "foto-2026-12-14.jpg", papel: "doc", mime: "image/jpeg", base64: jpg }, { nome: "rg.jpg", papel: "doc", mime: "image/jpeg", base64: jpg }] }, base);
  }, base);
  await app4.waitForFunction(() => /RG\/CNH 1, conta 1/.test(document.querySelector("#crmAviso")?.textContent || ""), null, { timeout: 15000 });
  const r = await app4.evaluate(() => [document.querySelector("#q_docTit").files[0]?.name, qFiles.map((f) => f.name)]);
  assert.deepEqual(r, ["rg.jpg", ["foto-2026-12-14.jpg"]]);
  await app4.close();
});
