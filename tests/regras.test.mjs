// Regras de negócio do app, rodando o index.html de verdade num navegador sem login.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { iniciar } from "./servidor.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
let srv, nav, pag, erros = [];

before(async () => {
  srv = await iniciar();
  nav = await chromium.launch();
  pag = await nav.newPage();
  pag.on("pageerror", (e) => erros.push(e.message));
  await pag.goto(srv.url + "/");
  await pag.waitForFunction(() => typeof calc === "function");
});
after(async () => { await nav?.close(); srv?.fechar() });

// projeto base coerente; cada teste muda só o que interessa
const base = () => pag.evaluate(() => {
  P = { ...BLANK, nome: "FULANO DE TESTE", doc: "529.982.247-25", uc: "123456", end: "RUA 1", cidade: "INHUMAS",
    mP: 620, mQ: 20, iP: 10, iQ: 1, iFases: "Monofásico 220 V", ligacao: "Monofásico", disj: 63, iReg: "001234/2024", _conferido: true };
  artArq = null; trtInfo = null;
});
const conf = () => pag.evaluate(() => conferenciaCruzada(calc()));
const tem = (lista, sev, re) => lista.some(([s, t]) => s === sev && re.test(t));

test("o app abre sem erro de JavaScript", () => assert.deepEqual(erros, []));

test("inversor trifásico leva a UC para trifásica 380/220 V", async () => {
  await base();
  const r = await pag.evaluate(() => { P.iFases = "Trifásico 380/220 V"; const m = ajustaLigacao(); return [m, P.ligacao, P.tensao] });
  assert.deepEqual(r, [true, "Trifásico", "380/220 V"]);
});

test("UC monofásica com inversor trifásico bloqueia o Gerar todos", async () => {
  await base();
  await pag.evaluate(() => { P.iFases = "Trifásico 380/220 V"; P._ligManual = true });
  assert.ok(tem(await conf(), "bad", /Inversor trifásico/));
});

test("disjuntor de entrada nunca abaixo de 40 A", async () => {
  const r = await pag.evaluate(() => [disjPadrao(25), disjPadrao(32), disjPadrao(40), disjPadrao(45), Math.min(...BRK_UC)]);
  assert.deepEqual(r, [40, 40, 40, 50, 40]);
});

test("disjuntor vazio e dados do titular faltando bloqueiam", async () => {
  await base();
  await pag.evaluate(() => { P.disj = ""; P.uc = "" });
  const c = await conf();
  assert.ok(tem(c, "bad", /Disjuntor de entrada vazio/));
  assert.ok(tem(c, "bad", /UC \/ conta contrato/));
});

test("TRT com a potência dos módulos é recusada; com a do inversor passa", async () => {
  await base();
  const modulos = await pag.evaluate(() => { artArq = { nome: "trt.pdf" }; trtInfo = { ok: true, texto: "x", dig: "52998224725", kws: [12.4] }; return conferenciaCruzada(calc()) });
  assert.ok(tem(modulos, "bad", /não bate com a potência de geração/));
  const inversor = await pag.evaluate(() => { trtInfo.kws = [10]; return conferenciaCruzada(calc()) });
  assert.ok(tem(inversor, "ok", /igual à potência de geração/));
  assert.ok(!inversor.some(([s]) => s === "bad"));
});

test("TRT de outro CPF é recusada", async () => {
  await base();
  const r = await pag.evaluate(() => { artArq = { nome: "trt.pdf" }; trtInfo = { ok: true, texto: "x", dig: "11111111111", kws: [10] }; return conferenciaCruzada(calc()) });
  assert.ok(tem(r, "bad", /não tem o CPF/));
});

test("dados lidos e não conferidos geram aviso", async () => {
  await base();
  await pag.evaluate(() => { P._conferido = false });
  assert.ok(tem(await conf(), "warn", /ainda não conferidos/));
});

test("contrato nunca entra como procuração", async () => {
  const r = await pag.evaluate(() => {
    P = { ...BLANK, _anexos: { proc: "Contrato Solarcity.pdf" } }; const a = ajustaAnexos(); const sem = !("proc" in P._anexos);
    P = { ...BLANK, _anexos: { proc: "Procuracao assinada.pdf" } }; const b = ajustaAnexos();
    return [a, sem, b, ehContrato("CONTRATO.pdf"), ehContrato("procuração.pdf")];
  });
  assert.deepEqual(r, [true, true, false, true, false]);
});

test("potência usada no formulário é a do inversor (pca), não a dos módulos", async () => {
  await base();
  const c = await pag.evaluate(() => { const c = calc(); return [c.pcc, c.pca, c.pinst] });
  assert.deepEqual(c, [12.4, 10, 10]);
});

test("unifilar, blocos e planta saem em PDF vetorial (texto de verdade, arquivo leve)", { timeout: 120000 }, async () => {
  const r = await pag.evaluate(async () => {
    const out = {};
    for (const id of ["unif", "blocos", "planta"]) { const t = await (await docPdfBlob(id, calc())).text(); out[id] = [t.length, /DIAGRAMA|PLANTA|BLOCOS/.test(t)] }
    return out;
  }).catch((e) => ({ erro: e.message }));
  for (const [id, [tam, temTexto]] of Object.entries(r)) { assert.ok(tam < 600000, `${id} com ${tam} bytes`); assert.ok(temTexto, `${id} sem texto`) }
});

test("coordenadas coladas em Localização corrigem lat/lon aproximadas e divergência bloqueia", async () => {
  const r = await pag.evaluate(() => {
    P = { ...BLANK, loc: "-17.425678308272293, -49.668111089530846", lat: "-16.40", lon: "-48.40", _coordAprox: true, mP: 610, mQ: 5, iP: 3, iQ: 1, disj: 40 };
    const antes = conferenciaCruzada(calc()).some(([s, t]) => s === "bad" && /Latitude\/longitude/.test(t));
    const mudou = ajustaCoord();
    return [antes, mudou, P.lat, P.lon, !!P._coordAprox, conferenciaCruzada(calc()).some(([, t]) => /Latitude\/longitude/.test(t))];
  });
  assert.deepEqual(r, [true, true, -17.425678, -49.668111, false, false]);
});

test("potência dos módulos sai igual (2 casas) em formulário, memorial e unifilar", async () => {
  const r = await pag.evaluate(() => {
    P = { ...BLANK, nome: "X", mP: 620, mQ: 28, iP: 15, iQ: 1, iFases: "Trifásico 380/220 V", ligacao: "Trifásico", disj: 40, nStr: 2, mPorStr: 14 };
    const c = calc(), txt = (id) => { const d = document.createElement("div"); d.innerHTML = BUILD[id](c).join(" "); return d.textContent };
    return ["form", "memo", "unif"].map((id) => [id, txt(id).includes("17,36"), /17,4\s?kWp/.test(txt(id))]);
  });
  for (const [id, tem, arred] of r) { assert.ok(tem, `${id} sem 17,36`); assert.ok(!arred, `${id} com 17,4 kWp`) }
});

test("reprova Manoel 07/12: inversor 20 kW e módulos 19,52 kWp → formulário, memorial e TRT usam a menor (19,52)", async () => {
  await base();
  const r = await pag.evaluate(() => { P.iP = 20; P.mP = 610; P.mQ = 32; P.iFases = "Trifásico 380/220 V"; const c = calc();
    const f = document.createElement("div"); f.innerHTML = docForm(c); const t = f.textContent.replace(/\s+/g, " ");
    artArq = { nome: "trt.pdf" }; trtInfo = { ok: true, texto: "x", dig: "52998224725", kws: [20] }; const v20 = conferenciaCruzada(c);
    trtInfo.kws = [19.52]; const v1952 = conferenciaCruzada(c);
    return { pinst: c.pger, orc: /Potência Geração do Orçamento\s*19,52/.test(t), pgt: /\(PGT\)\s*19,52/.test(t), trt: dadosTRT().kwp, ruim20: v20.some(([s, m]) => s === "bad" && /TRT/.test(m)), ok1952: !v1952.some(([s, m]) => s === "bad" && /TRT/.test(m)) } });
  assert.deepEqual(r, { pinst: 19.52, orc: true, pgt: true, trt: "19,520", ruim20: true, ok1952: true });
});

test("Idelsene 08/12: monofásico 10,5 kW com módulos 6,2 kWp continua com a potência do inversor (processado assim)", async () => {
  await base();
  const r = await pag.evaluate(() => { P.iP = 10.5; P.mP = 620; P.mQ = 10; const c = calc(); return [c.pger, dadosTRT().kwp] });
  assert.deepEqual(r, [10.5, "10,500"]);
});

test("monofásico com potência disponibilizada acima de 12 kW é bloqueado (Elmy 16/12)", async () => {
  await base();
  const r = await pag.evaluate(() => { P.iP = 10.5; P.disj = 63; const a = checks(calc()).some(([s, m]) => s === "bad" && /limitado a 12 kW/.test(m)); P.disj = 50; const b = checks(calc()).some(([s, m]) => /limitado a 12 kW/.test(m)); return [a, b] });
  assert.deepEqual(r, [true, false]);
});

test("Elmy: monofásico 10,5 kW com disjuntor calculado fica em 50 A e PD 11 kW (FP 1), sem bloqueio", async () => {
  await base();
  const r = await pag.evaluate(() => { P.iP = 10.5; P.iIout = 52.5; P.disj = 63; P._disjPadrao = true; render(); const c = calc();
    return [P.disj, +c.pdisp.toFixed(2), checks(c).some(([s, m]) => s === "bad" && /12 kW|excede/.test(m))] });
  assert.deepEqual(r, [50, 11, false]);
});
