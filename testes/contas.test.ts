import test from "node:test";
import assert from "node:assert/strict";
import { calcular, somaDias } from "../src/lib/metricas.ts";
import { triagem } from "../src/lib/risco.ts";
import { escreverCSV, lerCSV } from "../src/lib/csv.ts";

const H = "2026-12-29";
const serie = (v: number[]) => v.map((ads, i) => ({ dia: somaDias(H, i - v.length + 1), ads }));

test("variação e linha pequena apontam para o mesmo lado", () => {
  for (const v of [[100, 90, 80, 70, 60, 50, 40, 200], [200, 210, 220, 230, 240, 250, 260, 100], [5, 9, 3, 8, 2, 9, 1, 6]]) {
    const m = calcular(serie(v), "2026-10-01", H);
    assert.equal(Math.sign(m.var7!), Math.sign(m.spark.at(-1)! - m.spark[0]));
  }
});
test("oferta minúscula não passa na frente de oferta grande no ranking", () => {
  const mini = calcular(serie([1, 1, 1, 1, 1, 1, 1, 60]), "2026-12-01", H), grande = calcular(serie([1000, 1200, 1400, 1700, 2000, 2500, 3000, 3600]), "2026-12-01", H);
  assert.ok(mini.var7! > grande.var7!); assert.ok(grande.tracao > mini.tracao);
});
test("sem 7 dias de dados não inventa variação", () => { const m = calcular(serie([10, 20]), "2026-12-28", H); assert.equal(m.var7, null); assert.equal(m.status, "teste"); });
test("teor é a soma das partes e fica entre 0 e 100", () => {
  for (const v of [[0], [1], [5000, 9000, 20000, 20000, 20000, 20000, 20000, 99999], Array(60).fill(700)]) { const m = calcular(serie(v), "2025-01-01", H); assert.equal(m.teor, Object.values(m.partes).reduce((a, b) => a + b, 0)); assert.ok(m.teor >= 0 && m.teor <= 100); }
  assert.equal(calcular([], H, H).status, "pausada");
});
test("triagem de risco", () => { assert.equal(triagem("Cure a dor em 7 dias, garantido").nivel, "alto"); assert.equal(triagem("Aprenda violão com calma").nivel, "baixo"); assert.equal(triagem("Ganhe R$ 5.000 por mês").sinais[0].id, "ganho"); });
test("CSV lê aspas, quebra de linha e os dois separadores", () => {
  assert.deepEqual(lerCSV('nome;copy\r\n"A;b";"linha 1\nlinha ""2"""\r\n'), [{ nome: "A;b", copy: 'linha 1\nlinha "2"' }]);
  assert.deepEqual(lerCSV("\uFEFFNome,ads\nX,10"), [{ nome: "X", ads: "10" }]);
});
test("CSV exportado neutraliza fórmula e preserva número negativo", () => { const s = escreverCSV(["a", "b"], [["=1+1", -3]]); assert.ok(s.endsWith("'=1+1;-3")); });
