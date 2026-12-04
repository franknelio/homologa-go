// Reprova da Equatorial (30/11/2026, Manoel): "Não identificamos a assinatura do responsável técnico nos diagramas".
// A assinatura guardada era um PNG de paleta (4 bits) e o gerador de PDF vetorial a descartava sem erro.
// Trava: todo documento da Equatorial é conferido no PDF; sem a assinatura não grava nem vai ao portal.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { iniciar } from "./servidor.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const PALETA = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAANwAAABlBAMAAADUsZAPAAAAMFBMVEX///8KCjwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADGbvo9AAAAEHRSTlMA/wAAAAAAAAAAAAAAAAAAAnrWUQAAAu5JREFUeJztmV2S4zAIhFFOwN7/kOEGmgdbDogfgSqbJ1E1mRlb7Y/GrWzWA3Dq1KlTp079j8IWnn59l9Ya4g9xABDa+zIO76/f4NrzsoXDsFVrPfTQXohr7V8cNKOIorMhDiG+E3M1gA49muZX7x1O32u45Y03igAo0EQ4ZK+ZagAd4rAEuAYAVLE3IIG9AIcAvadZT3uhPR93qamUzbs7316YzP5wM4W3uciej7vUHbL2eFeuPRd3x2w0nKrOfsAabizv2Wkib42cRR7uiRlHRyV78t7JPByymKXsIZvlOJDHAY9ZMiwkfjZ7dHCN9Ur2El8A4IbFwSGjpMKirm3bs3FqpbqaUSR+s+3ZOBSjobW9eZbg2DNxYhfoC9n9zWXa85IpELSa5tTfUGl7Jg61eBkWPQLLnoVTN2K59dDcLsYhC6evbAh5OdaNdzIDZ9yI9dZz4oRrHNriWSlPkXVch8VOphJTZM89o8OiccaOXYQF3VkqexqH2ZQlTit7CuemzJ2ZOY6nDalSOPTFWDoMANrejDPfjgAWYTEV9xmhMpJpm3PnFc1S2Ztx6LZKztjMg0Lm4+JWrWm6079LvpNNOIx03unVv4dMJXFhq/YJXO1JERaJw6hVc+utPzSJsKhkUqhF49hqltyewMVBMbcerj+HcnsCt9AaYUn9b4XZ47ilVveCmc9pzB7HLbVmWHQPxpIhY7jVhn16EpLMw4KPvdd8PCya7KG9zNIpHKZC5l4p1rUZlxoMCUfJWQLAkL2m39fFppmVfMLy4HJBEVsvJxk6FDjMDWa6fHqWt72XOLQuvvWw8NSlX50NXP2uF590Xg+NBw6znRLnFB4IXktvXL7TT1iw9gSL4zDf6UCUn8F/cIVIP2HB0iwFDopSvL7RJg4rUgJotShPuJr0Wop11sAVpXQraBP3Lkvb3izve/cuSfOPHFVt7Z6GAADvDeXWn5z68/ITHABsBWUXt4Xax/VeC9epU6dOnTo11R8ZLsXgRE422AAAAABJRU5ErkJggg==";
let srv, nav;
before(async () => { srv = await iniciar(); nav = await chromium.launch() });
after(async () => { await nav?.close(); srv?.fechar() });

test("assinatura em PNG de paleta: diagramas saem assinados e conferidos; sem assinatura a trava barra", async () => {
  const p = await nav.newPage(), erros = [];
  p.on("pageerror", (e) => erros.push(e.message));
  await p.goto(srv.url + "/"); await p.waitForFunction(() => typeof docPdfBlob === "function");
  const r = await p.evaluate(async (pal) => {
    P = { ...EXAMPLE, modalidade: "Autoconsumo remoto", benef: "UC 1;123;Rua;x;50\nUC 2;456;Rua;y;50" };
    const o = {}, txt = async (b) => pdfLatin(await b.arrayBuffer());
    // como o gerador lia antes: o PNG de paleta não entra no PDF
    try { new jspdf.jsPDF().addImage(pal, "PNG", 0, 0, 10, 5); o.paletaLida = true } catch (e) { o.paletaLida = false }
    assinRT = pal;
    for (const id of DOCS_ASSIN) { const t = await txt(await docPdfBlob(id, calc())); o[id] = t.includes(MARCA_ASSIN) }
    const tb = await txt(await docPdfBlob("blocos", calc()));
    o.imagemNoBlocos = tb.includes("/Width 220\n") && tb.includes("/Height 101\n");
    o.assinaturaConvertida = assinRT !== pal && assinRT.startsWith("data:image/png");
    // arquivo antigo da pasta (sem a marca) é pego pela trava
    const velho = { nome: "04_Diagrama_de_Blocos.pdf", buf: await new jspdf.jsPDF().output("blob").arrayBuffer() };
    const novo = { nome: "03_Diagrama_Unifilar.pdf", buf: await (await docPdfBlob("unif", calc())).arrayBuffer() };
    o.trava = semAssinatura([velho, novo, { nome: "08_INMETRO_inversor_1.pdf", buf: velho.buf }]).map((x) => x.nome);
    // PDF feito antes de mudar o módulo (ex. 620 → 600 W) é "desatualizado" e a trava gera de novo
    const antes = await (await docPdfBlob("unif", calc())).arrayBuffer(); const mP0 = P.mP; P.mP = 620;
    o.desatualizado = [pdfAtual(antes), semAssinatura([{ nome: "03_Diagrama_Unifilar.pdf", buf: antes }]).length]; P.mP = mP0;
    // conferência final: projeto de exemplo sem procuração, datasheets e CNH do RT é barrado
    o.bloqueios = conferenciaFinal(["01_Formulario_Solicitacao.pdf"]).length > 5;
    // sem assinatura cadastrada: nenhum documento passa
    assinRT = ""; o.semAssin = pdfConferido(await (await docPdfBlob("blocos", calc())).arrayBuffer());
    return o;
  }, PALETA);
  assert.deepEqual(r, { paletaLida: false, form: true, memo: true, unif: true, blocos: true, planta: true, placa: true, benef: true,
    imagemNoBlocos: true, assinaturaConvertida: true, trava: ["04_Diagrama_de_Blocos.pdf"], desatualizado: [false, 1], bloqueios: true, semAssin: false });
  assert.deepEqual(erros, []);
});
