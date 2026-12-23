import assert from "node:assert/strict";
import { test } from "node:test";
import { formatarDia, hoje, somarDias, somarMes } from "./plano.ts";

const dia = (d) => d.toISOString().slice(0, 10);

test("hoje segue o fuso de São Paulo, não o UTC", () => {
  assert.equal(dia(hoje(new Date("2026-12-24T01:00:00Z"))), "2026-12-23");
  assert.equal(dia(hoje(new Date("2026-12-24T03:00:00Z"))), "2026-12-24");
});

test("somarMes respeita fim de mês e virada de ano", () => {
  assert.equal(dia(somarMes(new Date("2026-12-23"))), "2027-01-23");
  assert.equal(dia(somarMes(new Date("2027-01-31"))), "2027-02-28");
  assert.equal(dia(somarMes(new Date("2028-01-31"))), "2028-02-29");
  assert.equal(dia(somarMes(new Date("2027-11-30"))), "2027-12-30");
});

test("somarDias e formatarDia não escorregam um dia", () => {
  assert.equal(dia(somarDias(new Date("2026-12-28"), 7)), "2027-01-04");
  assert.equal(formatarDia("2026-12-28"), "28/12/2026");
});
