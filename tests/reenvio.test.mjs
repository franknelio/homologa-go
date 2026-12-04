// Reenvio pelo CRM (Elmy, 04/12/2026): o robô pôs a foto da fatura no quadro do RG/CNH.
// O app não acha nome/CPF, mas a mesma UC já tem projeto: usa nome/CPF/RG dele, não guarda a fatura como RG e não para na conferência.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { iniciar } from "./servidor.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
let srv, nav;
before(async () => { srv = await iniciar(); nav = await chromium.launch() });
after(async () => { await nav?.close(); srv?.fechar() });

test("fatura no lugar do RG/CNH: nome e CPF vêm do projeto existente da mesma UC", async () => {
  const p = await nav.newPage(), erros = [];
  p.on("pageerror", (e) => erros.push(e.message));
  await p.route("**/api/ler-documentos", (r) => {
    const t = JSON.parse(r.request().postData() || "{}").tipo;
    const dados = t === "identidade" ? {} : t === "fatura" ? { uc: "1.668.610.012-47", end: "RUA 14, Q. 14, L. 7, S/N, CASA 1", bairro: "JARDIM FELIZ", cidade: "Edealina", ligacao: "Monofásico", classe: "Residencial" } : {};
    r.fulfill({ contentType: "application/json", body: JSON.stringify({ dados }) });
  });
  await p.goto(srv.url + "/"); await p.waitForFunction(() => typeof calc === "function" && typeof sample !== "undefined");
  const r = await p.evaluate(async () => {
    sessao = { user: { id: "u1" }, access_token: "x" };
    const a = projects(); a["00000000-0000-0000-0000-0000000e1e1e"] = { ...EXAMPLE, _id: "00000000-0000-0000-0000-0000000e1e1e", nome: "ELMY ALVES PEREIRA", doc: "529.982.247-25", rg: "123 SSP GO", uc: "1.668.610.012-47", _saved: new Date().toISOString() }; store("hgo_projects", a);
    fileToImages = async () => [new Blob(["x"], { type: "image/jpeg" })];
    const foto = () => new File(["x"], "foto-fatura.jpg", { type: "image/jpeg" });
    const dt = new DataTransfer(); dt.items.add(foto()); $("#q_docTit").files = dt.files;
    addFiles([foto()]);
    $("#q_iP").value = "10.5"; $("#q_mP").value = "600"; $("#q_mQ").value = "20"; qModSel = "Autoconsumo local";
    $("#qGo").click();
    for (let i = 0; i < 100 && !(P && P.uc === "1.668.610.012-47"); i++) await new Promise((s) => setTimeout(s, 100));
    await new Promise((s) => setTimeout(s, 500));
    return { nome: P.nome, doc: P.doc, id: P._id, conf: !!document.querySelector("#confBox"), docTit: !!(P._anexos && P._anexos.docTit) };
  });
  assert.deepEqual(r, { nome: "ELMY ALVES PEREIRA", doc: "529.982.247-25", id: "00000000-0000-0000-0000-0000000e1e1e", conf: false, docTit: false });
  assert.deepEqual(erros, []);
});

test("reenvio do Sebastião pelo CRM: TRT, nº da TRT e anexos do projeto existente continuam; ART de outro cliente não vaza", async () => {
  const p = await nav.newPage(), erros = [];
  p.on("pageerror", (e) => erros.push(e.message));
  await p.route("**/api/ler-documentos", (r) => {
    const t = JSON.parse(r.request().postData() || "{}").tipo;
    const dados = t === "identidade" ? { nome: "SEBASTIAO DO CARMO E SOUZA", doc: "529.982.247-25" } : t === "fatura" ? { uc: "2.222.333.444-55", end: "RUA 1, S/N", bairro: "CENTRO", cidade: "Edealina", ligacao: "Monofásico", classe: "Residencial" } : {};
    r.fulfill({ contentType: "application/json", body: JSON.stringify({ dados }) });
  });
  await p.goto(srv.url + "/"); await p.waitForFunction(() => typeof calc === "function" && typeof sample !== "undefined");
  const r = await p.evaluate(async () => {
    sessao = { user: { id: "u1" }, access_token: "x" };
    const id = "00000000-0000-0000-0000-00000005eba5";
    const a = projects(); a[id] = { ...EXAMPLE, _id: id, nome: "SEBASTIAO DO CARMO E SOUZA", doc: "529.982.247-25", uc: "2.222.333.444-55", rtArt: "GO20261234567", _anexos: { docTit: "rg.jpg" }, _saved: new Date().toISOString() }; store("hgo_projects", a);
    await kv("put", "art:" + id, { nome: "TRT_sebastiao.pdf", tipo: "application/pdf", buf: new ArrayBuffer(4) });
    artArq = { nome: "TRT_outro_cliente.pdf", tipo: "application/pdf", buf: new ArrayBuffer(4) };
    fileToImages = async () => [new Blob(["x"], { type: "image/jpeg" })];
    const dt = new DataTransfer(); dt.items.add(new File(["x"], "rg.jpg", { type: "image/jpeg" })); $("#q_docTit").files = dt.files;
    addFiles([new File(["x"], "fatura.jpg", { type: "image/jpeg" })]);
    $("#q_iP").value = "5"; $("#q_mP").value = "600"; $("#q_mQ").value = "10"; qModSel = "Autoconsumo local";
    $("#qGo").click();
    for (let i = 0; i < 100 && !(P && P.uc === "2.222.333.444-55"); i++) await new Promise((s) => setTimeout(s, 100));
    for (let i = 0; i < 30 && !(document.querySelector("#confBox")); i++) await new Promise((s) => setTimeout(s, 100));
    document.querySelector("#confBox [data-ok], #confOk, #confBox button.primary")?.click();
    for (let i = 0; i < 100 && P._id !== id; i++) await new Promise((s) => setTimeout(s, 100));
    await new Promise((s) => setTimeout(s, 800));
    return { id: P._id, rtArt: P.rtArt, docTit: !!(P._anexos && P._anexos.docTit), art: artArq && artArq.nome };
  });
  assert.deepEqual(r, { id: "00000000-0000-0000-0000-00000005eba5", rtArt: "GO20261234567", docTit: true, art: "TRT_sebastiao.pdf" });
  assert.deepEqual(erros, []);
});
