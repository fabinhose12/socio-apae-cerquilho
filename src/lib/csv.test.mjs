import assert from "node:assert/strict";
import { test } from "node:test";
import { paraCsv } from "./csv.ts";

test("paraCsv protege aspas, separador e fórmulas", () => {
  assert.equal(
    paraCsv([["Nome"], ['Ana "Nina"; Silva'], ["=1+1"]]),
    '\uFEFF"Nome"\r\n"Ana ""Nina""; Silva"\r\n"\'=1+1"',
  );
});
