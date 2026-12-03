// Favorito Preencher Equatorial: mesmo sem pasta escolhida, a janelinha gera os PDFs e manda para a Equatorial.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { iniciar } from "./servidor.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const PALETA = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAANwAAABlBAMAAADUsZAPAAAAMFBMVEX///8KCjwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADGbvo9AAAAEHRSTlMA/wAAAAAAAAAAAAAAAAAAAnrWUQAAAu5JREFUeJztmV2S4zAIhFFOwN7/kOEGmgdbDogfgSqbJ1E1mRlb7Y/GrWzWA3Dq1KlTp079j8IWnn59l9Ya4g9xABDa+zIO76/f4NrzsoXDsFVrPfTQXohr7V8cNKOIorMhDiG+E3M1gA49muZX7x1O32u45Y03igAo0EQ4ZK+ZagAd4rAEuAYAVLE3IIG9AIcAvadZT3uhPR93qamUzbs7316YzP5wM4W3uciej7vUHbL2eFeuPRd3x2w0nKrOfsAabizv2Wkib42cRR7uiRlHRyV78t7JPByymKXsIZvlOJDHAY9ZMiwkfjZ7dHCN9Ur2El8A4IbFwSGjpMKirm3bs3FqpbqaUSR+s+3ZOBSjobW9eZbg2DNxYhfoC9n9zWXa85IpELSa5tTfUGl7Jg61eBkWPQLLnoVTN2K59dDcLsYhC6evbAh5OdaNdzIDZ9yI9dZz4oRrHNriWSlPkXVch8VOphJTZM89o8OiccaOXYQF3VkqexqH2ZQlTit7CuemzJ2ZOY6nDalSOPTFWDoMANrejDPfjgAWYTEV9xmhMpJpm3PnFc1S2Ztx6LZKztjMg0Lm4+JWrWm6079LvpNNOIx03unVv4dMJXFhq/YJXO1JERaJw6hVc+utPzSJsKhkUqhF49hqltyewMVBMbcerj+HcnsCt9AaYUn9b4XZ47ilVveCmc9pzB7HLbVmWHQPxpIhY7jVhn16EpLMw4KPvdd8PCya7KG9zNIpHKZC5l4p1rUZlxoMCUfJWQLAkL2m39fFppmVfMLy4HJBEVsvJxk6FDjMDWa6fHqWt72XOLQuvvWw8NSlX50NXP2uF590Xg+NBw6znRLnFB4IXktvXL7TT1iw9gSL4zDf6UCUn8F/cIVIP2HB0iwFDopSvL7RJg4rUgJotShPuJr0Wop11sAVpXQraBP3Lkvb3izve/cuSfOPHFVt7Z6GAADvDeXWn5z68/ITHABsBWUXt4Xax/VeC9epU6dOnTo11R8ZLsXgRE422AAAAABJRU5ErkJggg==";
let srv, nav;
before(async () => { srv = await iniciar(); nav = await chromium.launch() });
after(async () => { await nav?.close(); srv?.fechar() });

async function ponte(assin) {
  const ctx = await nav.newContext(), p0 = await ctx.newPage();
  await p0.goto(srv.url + "/"); await p0.waitForFunction(() => typeof afterLoad === "function");
  await p0.evaluate((a) => { P = { ...EXAMPLE, iReg: "Registro INMETRO nº 000774/2026", mReg: "" }; store("hgo_current", P); if (a) store("hgo_assin", a); else localStorage.removeItem("hgo_assin") }, assin);
  const p = await ctx.newPage(), erros = [];
  p.on("pageerror", (e) => erros.push(e.message));
  await p.route("**/api/inmetro?pdf=*", (r) => r.fulfill({ contentType: "application/pdf", body: "%PDF-1.4 inmetro" }));
  await p.goto(srv.url + "/?ponte=1"); await p.waitForSelector("#pst");
  await p.evaluate(() => { sessao = { user: { id: "u1" }, access_token: "x" } });
  await p.evaluate(() => { const fr = document.createElement("iframe"); document.body.appendChild(fr); fr.contentWindow.postMessage = (d) => { window.__got = d }; window.dispatchEvent(new MessageEvent("message", { data: { tipo: "hgo-pronto" }, origin: "https://go.equatorialenergia.com.br", source: fr.contentWindow })) });
  await p.waitForFunction(() => window.__got, null, { timeout: 90000 });
  const r = await p.evaluate(() => ({ nomes: window.__got.arquivos.map((a) => a.nome), conferidos: window.__got.arquivos.filter((a) => docDoArquivo(a.nome)).every((a) => pdfConferido(a.buf)), falhas: window.__got.falhas }));
  await ctx.close();
  return { ...r, erros };
}

test("ponte sem pasta escolhida gera os documentos (assinados e conferidos) e envia", { timeout: 120000 }, async () => {
  const { nomes, conferidos, falhas, erros } = await ponte(PALETA);
  assert.ok(nomes.includes("01_Formulario_Solicitacao.pdf"), nomes.join(","));
  assert.ok(nomes.includes("03_Diagrama_Unifilar.pdf"));
  assert.ok(nomes.includes("04_Diagrama_de_Blocos.pdf"));
  assert.ok(nomes.includes("08_INMETRO_inversor_000774-2026.pdf"), nomes.join(","));
  assert.equal(conferidos, true);
  assert.ok(!falhas.some((f) => /assinatura/i.test(f)), falhas.join(" | "));
  assert.deepEqual(erros, []);
});

test("trava da assinatura: sem assinatura do RT nenhum documento vai ao portal e aparece a falha", { timeout: 120000 }, async () => {
  const { nomes, falhas, erros } = await ponte("");
  assert.ok(!nomes.some((n) => /^0[1-7]_/.test(n)), nomes.join(","));
  assert.ok(nomes.includes("08_INMETRO_inversor_000774-2026.pdf"), nomes.join(","));
  assert.ok(falhas.some((f) => /Blocos SEM a assinatura do RT/.test(f)), falhas.join(" | "));
  assert.deepEqual(erros, []);
});
