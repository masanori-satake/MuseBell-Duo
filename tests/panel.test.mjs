// Static guard for panel.js: a const used during the initial build
// must be declared before that use (a later declaration is in the
// temporal dead zone and throws at runtime — the MOON_SVG_SM bug of
// 2026-12-02, which node --check cannot see).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(
  new URL("../projects/app/panel.js", import.meta.url),
  "utf8",
);

test("svg consts are declared before their first use", () => {
  for (const name of ["MOON_SVG_SM", "MOON_SVG", "BELL_SVG"]) {
    const declared = source.indexOf(`const ${name}`);
    assert.ok(declared >= 0, `${name} is declared`);
    const used = source.indexOf(name, declared + name.length + 6);
    assert.ok(used > declared, `${name} is used after its declaration`);
    const firstUse = source.indexOf(name);
    assert.equal(
      firstUse,
      declared + 6,
      `${name}: first mention is the declaration`,
    );
  }
});
