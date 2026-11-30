// modelo tirado do nome do datasheet: marca colada, "xxx" de família e sufixo "datasheet..."
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const src = fs.readFileSync(new URL("../public/js/06-leitura.js", import.meta.url), "utf8");
const g = (a, b) => src.slice(src.indexOf(a), src.indexOf(b));
const f = new Function((g("const MARCAS=", "function marcaConhecida") + g("// datasheet de família", "// modelo que veio") + g("function modeloDoArquivo", "[\"I\",\"M\",\"A\"]")) + "return {modeloDoArquivo,modeloComPotencia}")();
test("datasheet de família com marca colada vira o modelo da potência do projeto", () => {
  assert.deepEqual(f.modeloDoArquivo("TSUNrioxxxw-120bif-2278-datasheeta580-600a.pdf", 620), { fab: "TSUN", mod: "RIO620W-120BIF-2278" });
  assert.deepEqual(f.modeloDoArquivo("Deye SUN-10.5K-G datasheet.pdf"), { fab: "Deye", mod: "SUN-10.5K-G" });
  assert.equal(f.modeloDoArquivo("ASW-3K-6K-S-G2-Series.pdf").mod, "");
  assert.equal(f.modeloComPotencia("RIOxxxW-120BIF-2278", "600"), "RIO600W-120BIF-2278");
});
