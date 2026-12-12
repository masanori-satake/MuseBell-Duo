// Toast identity: one notification per tab and kind, so a re-ring
// replaces the previous toast instead of stacking a new one.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(
  new URL("../projects/app/background.js", import.meta.url),
  "utf8",
);

function loadBackground() {
  const created = [];
  const messageListeners = [];
  const chrome = {
    runtime: {
      onMessage: { addListener: (fn) => messageListeners.push(fn) },
    },
    notifications: {
      create: (id, options) => {
        created.push({ id, options });
        return Promise.resolve(id);
      },
      clear: () => Promise.resolve(true),
      onClicked: { addListener: () => {} },
      onClosed: { addListener: () => {} },
    },
    action: { setIcon: () => Promise.resolve() },
    windows: { update: () => Promise.resolve() },
    tabs: { update: () => Promise.resolve() },
  };
  vm.runInNewContext(source, { chrome });
  const notify = (kind, tabId) => {
    const msg = {
      type: "musebell-notify",
      kind,
      title: "t",
      message: "m",
    };
    const sender = {
      tab: { id: tabId, windowId: 1 },
      url: "https://muse.ai/thread/x",
    };
    for (const fn of messageListeners) fn(msg, sender);
  };
  return { created, notify };
}

test("same tab and kind reuse the notification id", () => {
  const { created, notify } = loadBackground();
  notify("approval", 7);
  notify("approval", 7);
  assert.equal(created.length, 2);
  assert.equal(created[0].id, created[1].id);
  assert.equal(created[0].options.requireInteraction, true);
});

test("different kind or tab gets a different id", () => {
  const { created, notify } = loadBackground();
  notify("approval", 7);
  notify("question", 7);
  notify("approval", 8);
  const ids = created.map((c) => c.id);
  assert.equal(new Set(ids).size, 3);
});

test("unknown kind falls back to a shared id", () => {
  const { created, notify } = loadBackground();
  notify("bogus", 7);
  notify(undefined, 7);
  assert.equal(created.length, 2);
  assert.equal(created[0].id, created[1].id);
  assert.equal(created[0].options.requireInteraction, false);
});
