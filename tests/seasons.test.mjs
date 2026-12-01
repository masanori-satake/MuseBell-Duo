// Date-logic tests for seasons.js: which season a given date belongs
// to, per UI language. Dependency-free (node:test + node:vm).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(
  new URL("../projects/app/seasons.js", import.meta.url),
  "utf8",
);
const sandbox = {};
vm.createContext(sandbox);
vm.runInContext(source, sandbox);
const { seasonFor, seasonById, easterSunday } = sandbox.MuseBellSeasons;

function id(y, m, d, lang) {
  const s = seasonFor(new Date(y, m - 1, d), lang);
  return s ? s.id : null;
}

test("christmas is Dec 24-25 in both languages", () => {
  assert.equal(id(2026, 12, 24, "ja"), "christmas");
  assert.equal(id(2026, 12, 25, "en"), "christmas");
  assert.equal(id(2026, 12, 23, "ja"), null);
  assert.equal(id(2026, 12, 26, "en"), null);
});

test("halloween runs Oct 16-31, not just the 31st", () => {
  assert.equal(id(2026, 10, 16, "ja"), "halloween");
  assert.equal(id(2026, 10, 31, "en"), "halloween");
  assert.equal(id(2026, 10, 15, "ja"), null);
});

test("valentine is shared, Feb 7-14", () => {
  assert.equal(id(2027, 2, 14, "ja"), "valentine");
  assert.equal(id(2027, 2, 7, "en"), "valentine");
  assert.equal(id(2027, 2, 6, "en"), null);
  assert.equal(id(2027, 2, 15, "en"), null);
});

test("japanese set: new year, hina, sakura, kodomo, tanabata, tsukimi", () => {
  assert.equal(id(2027, 1, 1, "ja"), "newyear-ja");
  assert.equal(id(2027, 1, 3, "ja"), "newyear-ja");
  assert.equal(id(2027, 1, 4, "ja"), null);
  assert.equal(id(2027, 3, 3, "ja"), "hina");
  assert.equal(id(2027, 2, 25, "ja"), "hina");
  assert.equal(id(2027, 4, 1, "ja"), "sakura");
  assert.equal(id(2027, 5, 5, "ja"), "kodomo");
  assert.equal(id(2027, 4, 30, "ja"), "kodomo");
  assert.equal(id(2027, 7, 7, "ja"), "tanabata");
  assert.equal(id(2027, 7, 3, "ja"), "tanabata");
  assert.equal(id(2026, 9, 18, "ja"), "tsukimi");
  // The same dates are not seasons in English.
  assert.equal(id(2027, 3, 3, "en"), null);
  assert.equal(id(2027, 7, 7, "en"), null);
});

test("english set: new year and easter", () => {
  assert.equal(id(2027, 1, 1, "en"), "newyear-en");
  assert.equal(id(2026, 12, 31, "en"), "newyear-en");
  assert.equal(id(2027, 1, 2, "en"), null);
  // Easter Sunday: 2025-04-20 and 2026-04-05 (known dates).
  assert.equal(easterSunday(2025).getMonth(), 3);
  assert.equal(easterSunday(2025).getDate(), 20);
  assert.equal(easterSunday(2026).getMonth(), 3);
  assert.equal(easterSunday(2026).getDate(), 5);
  assert.equal(id(2026, 4, 5, "en"), "easter");
  assert.equal(id(2026, 4, 4, "en"), "easter"); // Saturday before
  assert.equal(id(2026, 4, 6, "en"), "easter"); // Easter Monday
  assert.equal(id(2026, 4, 7, "en"), null);
  assert.equal(id(2026, 4, 5, "ja"), "sakura"); // JA follows its own set
});

test("anytime costumes are never auto-picked, but can be pinned", () => {
  for (const pin of ["birthday", "cat", "crown", "snow", "rainbow"]) {
    assert.equal(seasonById(pin).id, pin);
    // No date in the year resolves to a pin-only costume via Auto.
    for (let m = 1; m <= 12; m++) {
      const s = seasonFor(new Date(2026, m - 1, 15), "ja");
      assert.notEqual(s ? s.id : null, pin);
      const sEn = seasonFor(new Date(2026, m - 1, 15), "en");
      assert.notEqual(sEn ? sEn.id : null, pin);
    }
  }
});
