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
