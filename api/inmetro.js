// Consulta o registro INMETRO de um equipamento fotovoltaico (módulo ou inversor)
// na consulta pública registro.inmetro.gov.br, pela marca e modelo.
// GET /api/inmetro?fab=Growatt&modelo=MIN%206000TL-XH  (exige login no app)

const BASE = "https://registro.inmetro.gov.br/consulta/";
const UA = { "user-agent": "Mozilla/5.0 (HomologaGO)" };
const cache = new Map(); // marca → { t, regs }, reaproveitado enquanto a função estiver quente

async function usuarioLogado(authorization) {
  const { SUPABASE_URL, SUPABASE_ANON_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !authorization?.startsWith("Bearer ")) return false;
  const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: SUPABASE_ANON_KEY, authorization },
  }).catch(() => null);
  return !!r?.ok;
}

const norm = (s) => String(s || "").toUpperCase().normalize("NFD").replace(/[^A-Z0-9]/g, "");
const texto = (s) => s.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

function urlPesquisa(marca, pag) {
  const p = "ctl00$MainContent$ControlPesquisa1$";
  return BASE + "Default.aspx?" + new URLSearchParams({
    pag: String(pag), acao: "pesquisar", NumeroRegistro: "", [p + "Situacao"]: "", ObjetoProduto: "",
    [p + "SelectPacs"]: "181", MarcaModelo: marca, CodigodeBarra: "", Atestado: "",
    [p + "SelectModeloAvaliacaoConformidade"]: "", Fornecedor: "", CNPJ: "", [p + "SelectUF"]: "", Municipio: "",
  });
}

// o INMETRO bloqueia por alguns minutos quem faz muitas consultas seguidas (página LimiteExcedido.aspx)
async function pagina(url, ms = 20000) {
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw new Error("INMETRO respondeu " + r.status);
  const h = await r.text();
  if (/LimiteExcedido/i.test(r.url) || /Limite de Acessos Excedido/i.test(h)) throw Object.assign(new Error("o INMETRO limitou as consultas, tente em alguns minutos"), { limite: true });
  return h;
}

function lerLista(h) {
  return [...h.matchAll(/NumeroRegistro=(\d{6}\/\d{4})"[\s\S]*?<abbr title="([^"]+)"/g)].map((m) => ({ reg: m[1], sit: m[2].trim() }));
}

function lerDetalhe(h) {
  const tds = (bloco) => [...bloco.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => texto(m[1]));
  const i = h.indexOf("<th>Nome de Família</th>");
  const cab = i > 0 ? tds(h.slice(i, h.indexOf("</table>", i))) : [];
  const j = h.indexOf("Histórico de alterações");
  const linhas = j > 0 ? h.slice(j, h.indexOf("</table>", j)).split(/<tr>/).slice(2) : [];
  const modelos = linhas.map(tds).filter((c) => c.length >= 5).map((c) => ({ acao: c[1], marca: c[2], modelo: c[3], desc: c[4] }));
  return { situacao: cab[0], empresa: cab[1], concessao: cab[2], familia: cab[6], modelos };
}

const detalhes = new Map(); // registro → detalhe, reaproveitado entre consultas enquanto a função estiver quente
const ordem = (r) => (r.sit === "Ativo" ? 1e7 : 0) + Number(r.reg.slice(7)) * 1e3 + Number(r.reg.slice(0, 6)) / 1e3;

// lista os registros da marca e lê os detalhes (modelos) um a um, do mais novo ao mais antigo, ativos primeiro.
// para quando "achou" diz que já encontrou o modelo, quando o tempo acaba ou quando o INMETRO limita as consultas.
async function registrosDaMarca(marca, limite, achou = () => false) {
  let regs, info = { limitado: false };
  const c = cache.get(marca);
  if (c && Date.now() - c.t < 12 * 3600e3) regs = c.regs;
  else {
    const h1 = await pagina(urlPesquisa(marca, 1));
    const total = Math.min(Number(h1.match(/<b>(\d+)<\/b> página/)?.[1] || 1), 40);
    let falhou = false;
    const resto = await Promise.all(Array.from({ length: total - 1 }, (_, k) => pagina(urlPesquisa(marca, k + 2)).catch((e) => { falhou = true; if (e.limite) info.limitado = true; return "" })));
    const vistos = new Set();
    regs = [h1, ...resto].flatMap(lerLista).filter((r) => !vistos.has(r.reg) && vistos.add(r.reg));
    regs.sort((a, b) => ordem(b) - ordem(a));
    if (!falhou) cache.set(marca, { t: Date.now(), regs });
  }
  for (const r of regs) if (detalhes.has(r.reg)) Object.assign(r, detalhes.get(r.reg));
  if (regs.some(achou)) return Object.assign(regs, info);
  let k = 0, fim = false;
  const trab = async () => {
    while (!fim && k < regs.length && Date.now() < limite) {
      const r = regs[k++];
      if (r.modelos) continue;
      try {
        const d = lerDetalhe(await pagina(BASE + "detalhe.aspx?pag=1&NumeroRegistro=" + r.reg, 15000));
        if (!d.modelos.length && !d.situacao) throw new Error("página sem dados");
        detalhes.set(r.reg, d); Object.assign(r, d);
        if (achou(r)) fim = true;
      } catch (e) { if (e.limite) { info.limitado = true; fim = true } }
    }
  };
  await Promise.all(Array.from({ length: 6 }, trab));
  return Object.assign(regs, info);
}

export default async function handler(req, res) {
  if (!(await usuarioLogado(req.headers.authorization))) return res.status(401).json({ error: "entre na sua conta para consultar o INMETRO" });
  if (req.query.pdf) {
    const reg = String(req.query.pdf).match(/^\d{6}\/\d{4}$/)?.[0];
    if (!reg) return res.status(400).json({ error: "registro inválido" });
    try {
      const pdf = await pdfRegistro(reg);
      res.setHeader("content-type", "application/pdf");
      res.setHeader("cache-control", "private, max-age=86400");
      return res.status(200).send(pdf);
    } catch (e) { return res.status(502).json({ error: "não consegui baixar o registro no INMETRO (" + (e.message || e) + ")" }) }
  }
  const fab = String(req.query.fab || "").trim(), modelo = String(req.query.modelo || "").trim();
  if (!fab || (!modelo && !(Number(req.query.pot) > 0))) return res.status(400).json({ error: "informe fabricante e modelo (ou a potência)" });
  try {
    res.status(200).json(await consultar(fab, modelo, Number(req.query.pot) || 0));
  } catch (e) {
    console.error("INMETRO", e.message, e.cause?.code || "", e.cause?.message || "");
    res.status(502).json({ error: "não consegui consultar o INMETRO agora (" + (e.message || e) + (e.cause?.code ? " " + e.cause.code : "") + ")" });
  }
}

// PDF oficial "Detalhes do Registro" (botão Exportar PDF da consulta pública do INMETRO)
// o INMETRO às vezes falha numa tentativa e funciona na seguinte
export async function pdfRegistro(reg) {
  let erro;
  for (let i = 0; i < 3; i++) { try { return await pdfRegistro1(reg) } catch (e) { erro = e; await new Promise((r) => setTimeout(r, 1500)) } }
  throw erro;
}
async function pdfRegistro1(reg) {
  const u = BASE + "detalhe.aspx?pag=1&NumeroRegistro=" + encodeURIComponent(reg);
  const r1 = await fetch(u, { headers: UA, signal: AbortSignal.timeout(20000) });
  if (!r1.ok) throw new Error("INMETRO respondeu " + r1.status);
  const cookie = (r1.headers.getSetCookie?.() || []).map((c) => c.split(";")[0]).join("; ");
  const h = await r1.text();
  const ent = (v) => v.replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">");
  const form = new URLSearchParams();
  for (const m of h.matchAll(/<input[^>]*type="hidden"[^>]*>/gi)) {
    const nome = m[0].match(/name="([^"]+)"/)?.[1];
    if (nome) form.set(nome, ent(m[0].match(/value="([^"]*)"/)?.[1] ?? ""));
  }
  form.set("__EVENTTARGET", "ctl00$MainContent$btnExportarPdf");
  form.set("__EVENTARGUMENT", "");
  const r = await fetch(u, { method: "POST", body: form, signal: AbortSignal.timeout(30000), headers: { ...UA, "content-type": "application/x-www-form-urlencoded", cookie, referer: u } });
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.subarray(0, 4).toString() !== "%PDF") {
    const txt = buf.toString("latin1").replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    console.log("INMETRO-PDF", reg, r.status, r.headers.get("content-type"), "GET", r1.status, h.length, "campos", [...form.keys()].join(","), "|", txt.slice(0, 1500));
    throw new Error("o INMETRO não devolveu o PDF (" + r.status + " " + (r.headers.get("content-type") || "") + ": " + txt.slice(0, 160) + ")");
  }
  return buf;
}

// pontua o quanto um modelo registrado corresponde ao modelo procurado
// 10 = igual (vale mesmo com potência diferente, pois o modelo foi escrito pelo usuário); 6 = mesma série com a mesma potência (ex. datasheet "HN19RN-72H600W-620" e registro "HN19RN-72H610W");
// 5 = um contém o outro; 1 = só o começo do nome parecido (sugestão)
export function pontos(registrado, procurado, pot) {
  const n = norm(registrado), alvo = norm(procurado);
  if (n === alvo) return 10;
  const serie = alvo.replace(/\d{3,4}W?(\d{3,4}W?)?$/, "").replace(/\d{3,4}W.*$/, "");
  if (pot && serie.length >= 4 && n.startsWith(serie)) {
    const faixa = String(registrado).match(/(\d{3,4})\s*[-~]\s*(\d{3,4})\s*W/i);
    if (faixa && pot >= +faixa[1] && pot <= +faixa[2]) return 6;
    if (n.slice(serie.length).includes(String(pot))) return 6;
  }
  // módulo com potência diferente da informada não serve (ex. registro de 610 W para módulo de 620 W)
  const potReg = String(registrado).match(/(\d{3,4})\s*W/i);
  if (pot >= 100 && potReg && +potReg[1] !== pot && !/(\d{3,4})\s*[-~]\s*(\d{3,4})\s*W/i.test(registrado)) return n.slice(0, 4) === alvo.slice(0, 4) ? 1 : 0;
  if (alvo.length >= 5 && (n.includes(alvo) || (alvo.includes(n) && n.length >= 5))) return 5;
  // mesmo modelo, só o sufixo de versão diferente (ex. "SUN-6K-G05P1-EU-CM2" e o registrado "SUN-6K-G05P1-EU-AM2");
  // não vale se a diferença corta um número (potência), como "JAM72S30-550" e "JAM72S30-545"
  const k = comum(n, alvo), ra = alvo.slice(k), rn = n.slice(k);
  if (k >= 8 && ra.length <= 3 && rn.length <= 3 && !/^\d/.test(ra + rn) && !/\d/.test(alvo[k - 1])) return 6;
  // parecido: quanto maior o começo em comum, mais acima na lista de sugestões
  return n.slice(0, 4) === alvo.slice(0, 4) ? 1 + k / 100 : 0;
}
const comum = (a, b) => { let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++; return i };

// sem modelo: casa pela potência no nome do modelo ("7.3K", "7K3", "7300") ou na descrição ("7300W")
export function pontosPot(m, pot) {
  if (!(pot > 0)) return 0;
  const kw = pot < 100 ? pot : pot / 1000, w = Math.round(kw * 1000), nm = String(m.modelo || "").toUpperCase(), d = String(m.desc || m.descricao || "").toUpperCase().replace(/\s/g, "");
  const kTxt = String(kw).replace(",", "."), toks = [kTxt + "K", kTxt.replace(".", "K") + (kTxt.includes(".") ? "" : "K"), kTxt + "KTL", String(w)];
  const re = (t) => new RegExp("(^|[^0-9.])" + t.replace(/\./g, "\\.") + "([^0-9]|$)");
  if (toks.some((t) => re(t).test(nm))) return 6;
  if (new RegExp("(^|[^0-9])" + w + "W").test(d)) return 5;
  return 0;
}
export async function consultar(fab, modelo, pot = 0) {
  const t0 = Date.now();
  if (!modelo) {
    const marcas = [...new Set([fab.toUpperCase(), fab.toUpperCase().split(/\s+/)[0]])];
    let regs = [];
    for (const m of marcas) { regs = await registrosDaMarca(m, t0 + 50000, () => false); if (regs.length) break }
    const achados = [];
    for (const r of regs) for (const m of r.modelos || []) {
      if (/exclu/i.test(m.acao)) continue;
      const p = pontosPot(m, pot); if (!p) continue;
      achados.push({ exato: false, forte: true, pts: p + ((r.situacao || r.sit) === "Ativo" ? 2 : 0), registro: r.reg, situacao: r.situacao || r.sit || "", empresa: r.empresa || "", familia: r.familia || "", concessao: r.concessao || "", marca: m.marca || "", modelo: m.modelo, descricao: m.desc || "" });
    }
    achados.sort((a, b) => b.pts - a.pts);
    const vistos = new Set(), lista = achados.filter((a) => !vistos.has(a.modelo) && vistos.add(a.modelo)).slice(0, 8);
    const ativos = lista.filter((a) => /ativo/i.test(a.situacao) && a.pts >= 8);
    return { ok: true, porPotencia: true, encontrado: ativos.length === 1 ? (({ pts, ...a }) => a)(ativos[0]) : null, opcoes: lista.map(({ pts, ...a }) => a),
      consultados: regs.filter((r) => r.modelos).length, total: regs.length, limitado: !!regs.limitado, ms: Date.now() - t0 };
  }
  // a busca do INMETRO casa pela marca; tenta o nome completo e depois só a primeira palavra
  const marcas = [...new Set([fab.toUpperCase(), fab.toUpperCase().split(/\s+/)[0]])];
  const achou = (r) => (r.modelos || []).some((m) => !/exclu/i.test(m.acao) && pontos(m.modelo, modelo, pot) >= 6);
  let regs = [];
  for (const m of marcas) { regs = await registrosDaMarca(m, t0 + 50000, achou); if (regs.length) break }
  const achados = [];
  for (const r of regs) for (const m of r.modelos || []) {
    if (/exclu/i.test(m.acao)) continue;
    const p = pontos(m.modelo, modelo, pot);
    if (p) achados.push({ exato: p === 10, pts: p + ((r.situacao || r.sit) === "Ativo" ? 2 : 0) + (norm(r.empresa).includes(norm(fab.split(/\s+/)[0])) ? 1 : 0), forte: p >= 5, registro: r.reg, situacao: r.situacao || r.sit, empresa: r.empresa, familia: r.familia, concessao: r.concessao, marca: m.marca, modelo: m.modelo, descricao: m.desc });
  }
  achados.sort((a, b) => b.pts - a.pts);
  const vistos = new Set();
  const lista = achados.filter((a) => !vistos.has(a.registro + a.modelo) && vistos.add(a.registro + a.modelo)).slice(0, 8).map(({ pts, ...a }) => a);
  return {
    ok: true, encontrado: lista[0]?.forte ? lista[0] : null, opcoes: lista,
    consultados: regs.filter((r) => r.modelos).length, total: regs.length, limitado: !!regs.limitado, ms: Date.now() - t0,
  };
}
