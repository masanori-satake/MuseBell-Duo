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

test("re-ring row, labels, and grey-out are wired", () => {
  for (const s of [
    "未承認時の再鳴動",
    "再鳴動の回数",
    "Re-ring if unanswered",
    "Re-rings",
    "rrcSelect.disabled",
    "updateReRingState",
  ]) {
    assert.ok(source.includes(s), `panel.js includes ${s}`);
  }
  // The bell is 呼び鈴 in Japanese UI, never ベル.
  assert.ok(!source.includes("ベル"), "no ベル in panel.js");
});

test("season label renamed and options filtered by language", () => {
  assert.ok(source.includes("呼び鈴の表示"));
  assert.ok(source.includes("Call bell display"));
  assert.ok(!source.includes("季節プレビュー"));
  assert.ok(!source.includes("Season preview"));
  assert.ok(
    source.includes("season.locales.includes(lang)"),
    "English UI filters seasons by locale",
  );
});

test("whisper windows are bedtime and focus with weekday chips", () => {
  for (const s of [
    "今すぐ",
    "おやすみ",
    "集中",
    "Bedtime",
    "Focus",
    "wpBedtime",
    "wpFocus",
    "dayChips",
    "aria-pressed",
  ]) {
    assert.ok(source.includes(s), `panel.js includes ${s}`);
  }
});

test("whisper slot checkbox and label are never dimmed", () => {
  // Only the subordinate settings (times, separator, weekday
  // chips) grey out while a window is off; dimming the checkbox
  // and its label reads as "cannot be selected".
  assert.ok(!source.includes('row.classList.toggle("slotOff"'));
  for (const s of [
    'start.classList.toggle("slotOff", off)',
    'sep.classList.toggle("slotOff", off)',
    'end.classList.toggle("slotOff", off)',
    'chips.classList.toggle("slotOff", off)',
  ]) {
    assert.ok(source.includes(s), `panel.js includes ${s}`);
  }
});

test("panel scrolls internally with a reserved scrollbar gutter", () => {
  assert.ok(source.includes("scrollbar-gutter: stable"));
  assert.ok(source.includes("overflow-y: auto"));
  assert.ok(source.includes("overflow-x: hidden"));
  assert.ok(source.includes("max-height: calc(100vh - 92px)"));
  assert.ok(source.includes("box-sizing: border-box"));
});

test("volume slider and away boost are wired, bell is 呼び鈴", () => {
  for (const s of [
    "呼び鈴の音量",
    "離席中は音量を上げる",
    "Call bell volume",
    "Ring louder while away",
    "volInput",
    "evAway",
    "awayBoost",
  ]) {
    assert.ok(source.includes(s), `panel.js includes ${s}`);
  }
  assert.ok(!source.includes("ベル"), "no ベル in panel.js");
});

test("notification category tag toggle is wired, default off", () => {
  for (const s of [
    "通知カテゴリ付与",
    "Notification category tag",
    "evCategory",
    "categoryTag",
    "s.categoryTag === true",
  ]) {
    assert.ok(source.includes(s), `panel.js includes ${s}`);
  }
});
