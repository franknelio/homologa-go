// arranjo automático: quando não dá para dividir igual respeitando a corrente por MPPT, usa strings diferentes por MPPT
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const src = fs.readFileSync(new URL("../public/js/06-leitura.js", import.meta.url), "utf8");
const a = src.indexOf("function autoStrings"), b = src.indexOf("\n}\n", a) + 3;
const ctx = { P: {} };
const auto = new Function("ctx", "const n=x=>+String(x??\"\").replace(\",\",\".\")||0;let P;" + src.slice(a, b) + "return (p)=>{P=p;autoStrings();return P}")(ctx);
test("22 módulos num inversor de 550 V e 2 MPPT: 8 num MPPT e 7+7 no outro", () => {
  const P = auto({ mQ: 22, mVoc: 52.2, mVmp: 43.6, mBeta: -0.28, mIsc: 15.04, iVmax: 550, iMin: 70, iNmppt: 2, iQ: 1, iIsc: 37.5 });
  assert.deepEqual([P.nStr, P.mPorStr, P.strDet], [3, 7, "8; 7+7"]);
});
test("divisão igual continua quando cabe", () => {
  const P = auto({ mQ: 20, mVoc: 49, mVmp: 41, mBeta: -0.28, mIsc: 14, iVmax: 1100, iMin: 180, iNmppt: 2, iQ: 1, iIsc: 40 });
  assert.deepEqual([P.nStr, P.mPorStr, P.strDet], [1, 20, ""]);
});
