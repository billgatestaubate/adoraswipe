import test from "node:test";
import assert from "node:assert/strict";
import { TEMAS, contraste, cores, corValida, temaDe, varsDaCor } from "../src/lib/temas.ts";
test("todo tema dá para ler", () => {
  for (const t of TEMAS) { const c = cores(t); for (const [a, b, min] of [["tinta", "fundo", 7], ["tinta2", "fundo", 4.5], ["tinta3", "mesa", 4.5], ["sobre-pedra", "pedra", 4.5], ["sobre-pedra", "pedra-forte", 4.5], ["tinta", "pedra-fundo", 4.5], ["sobe", "mesa", 4.5], ["cai", "mesa", 4.5], ["destaque", "fundo", 3], ["pedra", "fundo", 3]] as const) assert.ok(contraste(c[a], c[b]) >= min, `${t.id}: ${a} em ${b} = ${contraste(c[a], c[b]).toFixed(2)}`); }
});
test("ids únicos, padrão grafite e cor inválida recusada", () => {
  assert.equal(new Set(TEMAS.map((t) => t.id)).size, TEMAS.length); assert.equal(temaDe("x").id, "grafite"); assert.equal(corValida("red;}"), ""); assert.equal(varsDaCor("#ffee00")["--sobre-pedra"], "#111111"); assert.equal(varsDaCor("#102080")["--sobre-pedra"], "#ffffff");
});
