import assert from "node:assert/strict";
import { test } from "node:test";
import { especie } from "./especies.ts";

test("começa na margarida e nunca renasce como a mesma flor", () => {
  assert.equal(especie(0).nome, "margarida");
  for (let n = 0; n < 12; n++) {
    assert.notEqual(especie(n).nome, especie(n + 1).nome);
  }
});
