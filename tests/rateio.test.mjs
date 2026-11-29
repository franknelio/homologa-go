// Rateio: tabela de UCs e % no app (entrada rápida e formulário) e Guia 2 assinada no formulário de solicitação.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { iniciar } from "./servidor.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
let srv, nav;
before(async () => { srv = await iniciar(); nav = await chromium.launch() });
after(async () => { await nav?.close(); srv?.fechar() });

test("rateio: geradora fora (consome no local), receptoras dividem 100%; Guia 2 assinada no formulário", async () => {
  const p = await nav.newPage({ viewport: { width: 390, height: 844 } }), erros = [];
  p.on("pageerror", (e) => erros.push(e.message));
  await p.goto(srv.url + "/"); await p.waitForFunction(() => typeof ratEditor === "function");
  // entrada rápida: uma receptora sem % = 100%, e a geradora não tem campo de %
  await p.click('#qMod [data-qmod="Autoconsumo remoto"]');
  const rapida = await p.evaluate(() => ({ vis: !document.querySelector("#qRatBox").hidden, ger: !!document.querySelector("#qRatTab .ratGer"), pcGer: !!document.querySelector("#qRatTab [data-rg]"), linhas: document.querySelectorAll("#qRatTab input[data-rc='0']").length }));
  assert.deepEqual(rapida, { vis: true, ger: true, pcGer: false, linhas: 1 });
  await p.fill("#qRatTab input[data-rc='0']", "1234567");
  assert.match(await p.textContent("#qRatTab .ratSoma"), /100,00%/);
  // formulário: duas receptoras
  const r = await p.evaluate(async () => {
    const c = document.createElement("canvas"); c.width = 300; c.height = 100; const g = c.getContext("2d"); g.lineWidth = 4; g.beginPath(); g.moveTo(10, 80); g.lineTo(290, 20); g.stroke();
    assinRT = c.toDataURL("image/png");
    P = { ...EXAMPLE, modalidade: "Autoconsumo remoto", benef: "" }; syncForm();
    const tab = document.querySelector("#ratTab");
    tab.querySelector("[data-radd]").click(); tab.querySelector("[data-radd]").click();
    const set = (i, c, v) => { const el = tab.querySelectorAll(`input[data-rc="${c}"]`)[i]; el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })) };
    set(0, 0, "9876543"); set(0, 1, "JOÃO DA SILVA"); set(0, 3, "60"); set(1, 0, "5555555"); set(1, 3, "40");
    const html = BUILD.form(calc()).join("");
    const guia = html.slice(html.indexOf("Guia 2"));
    return { benef: P.benef.split("\n").length, soma: tab.querySelector(".ratSoma").textContent, guia: /Guia 2/.test(html), ger: guia.includes(P.uc) && /consome no local/.test(guia), receptoras: /9876543/.test(guia) && /60,00 %/.test(guia) && /40,00 %/.test(guia), total: /Total do excedente[^]*100,00 %/.test(guia), assin: guia.includes(assinRT) };
  });
  assert.deepEqual(r, { benef: 2, soma: "Soma: 100,00%", guia: true, ger: true, receptoras: true, total: true, assin: true });
  // projeto antigo com a geradora no rateio (59,11% + 40,89%): a geradora sai e a receptora fica com 100%
  const antigo = await p.evaluate(() => { P = { ...EXAMPLE, _id: "v", modalidade: "Autoconsumo remoto", benef: `${EXAMPLE.uc} ; X ; ; 59,11 ; 227\n1.101.368.012-61 ; ; ; 40,89 ; 157` }; afterLoad(); return [P.benef.split("\n").length, linhasRateio()[0][0], linhasRateio()[0][3], calc().benef.length] });
  assert.deepEqual(antigo, [1, "1.101.368.012-61", "100", 1]);
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
  assert.deepEqual(erros, []);
});

test("rateio na entrada rápida: anexar as contas já preenche UC e titular; só falta a %", async () => {
  const p = await nav.newPage(), erros = [];
  p.on("pageerror", (e) => erros.push(e.message));
  await p.goto(srv.url + "/"); await p.waitForFunction(() => typeof ratEditor === "function");
  await p.evaluate(() => { sessao = { user: { id: "u1" }, access_token: "x" }; fileToImages = async () => [new Blob(["x"], { type: "image/jpeg" })];
    let k = 0; sample.json = async () => [{ uc: "3.262.319.012-52", nome: "JOÃO DA SILVA", end: "Rua 1", cidade: "Pontalina", consumo: "300 320" }, { uc: "1.111.222.333-44", nome: "MARIA SOUZA", consumo: "200" }][k++] });
  await p.click('#qMod [data-qmod="Autoconsumo remoto"]');
  await p.setInputFiles("#q_rat", [{ name: "a.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF a") }, { name: "b.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF b") }]);
  await p.waitForFunction(() => /2 de 2 conta/.test(document.querySelector("#q_rat_n").textContent), null, { timeout: 10000 });
  const r = await p.$$eval("#qRatTab tbody tr", (trs) => trs.map((tr) => [...tr.querySelectorAll("input")].map((i) => i.value)));
  assert.deepEqual(r, [[], ["3.262.319.012-52", "JOÃO DA SILVA", ""], ["1.111.222.333-44", "MARIA SOUZA", ""]]);
  assert.deepEqual(erros, []);
});

test("rateio digitado depois de gerar: botão coloca no projeto aberto e a Guia 2 aparece", async () => {
  const p = await nav.newPage(), erros = [];
  p.on("pageerror", (e) => erros.push(e.message));
  await p.goto(srv.url + "/"); await p.waitForFunction(() => typeof aplicarRatQ === "function");
  await p.evaluate(() => { P = { ...EXAMPLE, _id: "x1", modalidade: "Autoconsumo local", benef: "" }; delete P._exemplo; syncForm() });
  await p.click('#qMod [data-qmod="Autoconsumo remoto"]');
  assert.equal(await p.isVisible("#qRatAplicar"), false);
  await p.fill("#qRatTab input[data-rc='0']", "000109852701288"); await p.fill("#qRatTab input[data-rc='3']", "100");
  assert.match(await p.textContent("#qRatAplicar"), /projeto aberto/);
  await p.setInputFiles("#q_rat", { name: "000110136801261.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF r") });
  await p.click("#qRatAplicar");
  const r = await p.evaluate(() => { const h = BUILD.form(calc()).join(""); return [P.modalidade, /Guia 2/.test(h), /000109852701288/.test(h), /100,00 %/.test(h), document.querySelector("#qRatBox").hidden] });
  assert.deepEqual(r, ["Autoconsumo remoto", true, true, true, true]);
  await p.waitForFunction(async () => (await anexosDoProjeto()).some(([k, a]) => k === "rat1" && a.nome === "000110136801261.pdf"), null, { timeout: 5000 });
  assert.deepEqual(erros, []);
});
