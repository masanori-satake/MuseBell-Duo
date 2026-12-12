// Behavioural tests for watcher.js, run against a minimal DOM stub.
// No dependencies: node:test + node:vm only. The stub implements just
// the DOM surface the watcher touches (a small selector subset,
// textContent, parent chains, visibility via a fixed rect/style).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const watcherSource = readFileSync(
  new URL("../projects/app/watcher.js", import.meta.url),
  "utf8",
);

class ElementStub {}
class HTMLTextAreaElementStub extends ElementStub {}

function parseAttr(inner) {
  const m = inner.match(/^([\w-]+)\s*(?:(\*?=)\s*"([^"]*)"\s*(i)?)?$/);
  if (!m) throw new Error("unsupported attribute selector: " + inner);
  return { name: m[1], op: m[2] || null, value: m[3] ?? null, ci: !!m[4] };
}

function parseCompound(part) {
  let rest = part.trim();
  const compound = { tag: null, classes: [], attrs: [] };
  const tagMatch = rest.match(/^[a-zA-Z][\w-]*/);
  if (tagMatch) {
    compound.tag = tagMatch[0].toUpperCase();
    rest = rest.slice(tagMatch[0].length);
  }
  while (rest.length > 0) {
    if (rest.startsWith(".")) {
      const m = rest.match(/^\.([\w-]+)/);
      compound.classes.push(m[1]);
      rest = rest.slice(m[0].length);
    } else if (rest.startsWith("[")) {
      const end = rest.indexOf("]");
      compound.attrs.push(parseAttr(rest.slice(1, end)));
      rest = rest.slice(end + 1);
    } else {
      throw new Error("unsupported selector part: " + part);
    }
  }
  return compound;
}

function splitSelectorList(selector) {
  const parts = [];
  let depth = 0;
  let current = "";
  for (const ch of selector) {
    if (ch === "[") depth++;
    if (ch === "]") depth--;
    if (ch === "," && depth === 0) {
      parts.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current);
  return parts.map(parseCompound);
}

class El extends ElementStub {
  constructor(tag, attrs = {}, text = "") {
    super();
    this.tagName = tag.toUpperCase();
    this.attributes = new Map(Object.entries(attrs));
    this.children = [];
    this.parentElement = null;
    this.ownText = text;
    this.classSet = new Set((attrs.class || "").split(/\s+/).filter(Boolean));
  }
  get classList() {
    return { contains: (c) => this.classSet.has(c) };
  }
  getAttribute(name) {
    return this.attributes.has(name) ? this.attributes.get(name) : null;
  }
  setAttribute(name, value) {
    this.attributes.set(name, String(value));
  }
  appendChild(child) {
    child.parentElement = this;
    this.children.push(child);
    return child;
  }
  remove() {
    if (this.parentElement) {
      const i = this.parentElement.children.indexOf(this);
      if (i >= 0) this.parentElement.children.splice(i, 1);
      this.parentElement = null;
    }
  }
  contains(other) {
    let n = other;
    while (n) {
      if (n === this) return true;
      n = n.parentElement;
    }
    return false;
  }
  get textContent() {
    return this.ownText + this.children.map((c) => c.textContent).join("");
  }
  getBoundingClientRect() {
    return { width: 12, height: 12 };
  }
  matchesCompound(c) {
    if (c.tag && this.tagName !== c.tag) return false;
    for (const cl of c.classes) if (!this.classSet.has(cl)) return false;
    for (const a of c.attrs) {
      const v = this.getAttribute(a.name);
      if (v === null) return false;
      if (a.op === "=") {
        const ok = a.ci
          ? v.toLowerCase() === a.value.toLowerCase()
          : v === a.value;
        if (!ok) return false;
      } else if (a.op === "*=") {
        const ok = a.ci
          ? v.toLowerCase().includes(a.value.toLowerCase())
          : v.includes(a.value);
        if (!ok) return false;
      }
    }
    return true;
  }
  querySelectorAll(selector) {
    const compounds = splitSelectorList(selector);
    const out = [];
    const walk = (el) => {
      for (const child of el.children) {
        if (compounds.some((c) => child.matchesCompound(c))) out.push(child);
        walk(child);
      }
    };
    walk(this);
    return out;
  }
  querySelector(selector) {
    return this.querySelectorAll(selector)[0] ?? null;
  }
}

function loadWatcher({ settings, timers, audioPeaks, audioThrows } = {}) {
  const root = new El("html");
  const body = root.appendChild(new El("body"));
  const messages = [];
  const events = [];
  let intervalCallback = null;

  const documentStub = {
    documentElement: root,
    querySelectorAll: (s) => root.querySelectorAll(s),
    addEventListener: () => {},
  };
  const windowStub = {
    location: { pathname: "/thread/aaa" },
    addEventListener: () => {},
    dispatchEvent: (e) => {
      events.push(e);
      return true;
    },
    setTimeout: (fn, ms) => {
      if (timers) {
        timers.push({ fn, ms });
        return timers.length;
      }
      return setTimeout(fn, ms);
    },
    clearTimeout: (id) => {
      if (timers && timers[id - 1]) timers[id - 1].fn = () => {};
    },
    setInterval: (fn) => {
      intervalCallback = fn;
      return 1;
    },
  };
  if (audioThrows) {
    windowStub.AudioContext = class {
      constructor() {
        throw new Error("audio unavailable");
      }
    };
  }
  if (audioPeaks) {
    windowStub.AudioContext = class {
      constructor() {
        this.state = "running";
        this.currentTime = 0;
        this.destination = {};
      }
      resume() {
        return Promise.resolve();
      }
      createOscillator() {
        return {
          type: "",
          frequency: { value: 0 },
          connect: (n) => n,
          start() {},
          stop() {},
        };
      }
      createGain() {
        return {
          gain: {
            value: 0,
            setValueAtTime() {},
            exponentialRampToValueAtTime(v) {
              audioPeaks.push(v);
            },
          },
          connect: (n) => n,
        };
      }
    };
  }
  let storageListener = null;
  const chromeStub = {
    storage: {
      local: {
        get: (key, cb) => cb(settings ? { [key]: settings } : {}),
        set: () => {},
      },
      onChanged: {
        addListener: (fn) => {
          storageListener = fn;
        },
      },
    },
    runtime: {
      sendMessage: (msg) => {
        messages.push(msg);
        return Promise.resolve();
      },
    },
  };
  class CustomEventStub {
    constructor(type, init) {
      this.type = type;
      this.detail = init && init.detail;
    }
  }
  class MutationObserverStub {
    observe() {}
    disconnect() {}
  }

  // Fake clock for Date.now(): the watcher settles its unread
  // baseline for a few seconds after the first sweep, and each
  // tick() below is one interval sweep past the post-load settle
  // window, so tick advances time by 10s.
  // The Date constructor itself stays real (season/whisper math).
  let fakeNow = 1700000000000;
  class FakeDate extends Date {
    static now() {
      return fakeNow;
    }
  }
  const context = vm.createContext({
    window: windowStub,
    document: documentStub,
    Date: FakeDate,
    navigator: { language: "ja-JP" },
    chrome: chromeStub,
    Element: ElementStub,
    HTMLTextAreaElement: HTMLTextAreaElementStub,
    CustomEvent: CustomEventStub,
    MutationObserver: MutationObserverStub,
    getComputedStyle: () => ({ display: "block", visibility: "visible" }),
    structuredClone: (v) => JSON.parse(JSON.stringify(v)),
    setTimeout: windowStub.setTimeout,
    clearTimeout: windowStub.clearTimeout,
    console,
  });
  vm.runInContext(watcherSource, context);
  return {
    root,
    body,
    messages,
    events,
    tick: () => {
      fakeNow += 10000;
      if (intervalCallback) intervalCallback();
    },
    // Move the fake clock without sweeping (e.g. past the unread
    // settle window that follows the first sweep).
    advance: (ms) => {
      fakeNow += ms;
    },
    // One sweep 2s later, still inside the post-load settle window.
    tickSmall: () => {
      fakeNow += 2000;
      if (intervalCallback) intervalCallback();
    },
    // In-page navigation: the next sweep sees a new pathname.
    navigate: (pathname) => {
      windowStub.location.pathname = pathname;
    },
    fireStorageChange: (next) =>
      storageListener &&
      storageListener({ "musebell.settings.v1": { newValue: next } }, "local"),
    bell: windowStub.MuseBell,
    notifyMessages: () => messages.filter((m) => m.type === "musebell-notify"),
  };
}

const flush = () => new Promise((r) => setTimeout(r, 0));

// Background-chat rings wait out a 4s grace period (so a badge bump
// that precedes an approval/question card on this page can be
// cancelled). Fire the pending grace timer(s) to let them sound.
function fireSidechatGrace(timers) {
  timers.filter((t) => t.ms === 4000).forEach((t) => t.fn());
}

function el(tag, attrs, text, children = []) {
  const node = new El(tag, attrs, text);
  for (const c of children) node.appendChild(c);
  return node;
}
function button(label) {
  return el("button", {}, label);
}
function approvalCard() {
  return el("div", {}, "", [
    el(
      "div",
      {},
      "モフモフにGitHubアカウントでこのアクションを実行を許可しますか？",
    ),
    el("div", {}, "内容の説明テキスト"),
    el("div", {}, "", [button("許可する"), button("許可しない")]),
  ]);
}

test("inline approval card (許可する/許可しない) notifies once", async () => {
  const w = loadWatcher();
  await flush();
  await flush();
  w.advance(10000); // past the post-load settle window
  w.body.appendChild(approvalCard());
  w.tick();
  assert.equal(w.notifyMessages().length, 1);
  assert.equal(w.notifyMessages()[0].kind, "approval");
  w.tick();
  assert.equal(w.notifyMessages().length, 1);
});

test("a new card rings again after the previous one disappears", async () => {
  const w = loadWatcher();
  const card = approvalCard();
  await flush();
  await flush();
  w.advance(10000);
  w.body.appendChild(card);
  w.tick();
  assert.equal(w.notifyMessages().length, 1);
  card.remove();
  w.tick();
  w.body.appendChild(approvalCard());
  w.tick();
  assert.equal(w.notifyMessages().length, 2);
});

test("'Notifications' is not a deny button (Latin word boundary)", async () => {
  const w = loadWatcher();
  w.body.appendChild(
    el("div", {}, "", [button("Notifications"), button("Allow")]),
  );
  await flush();
  await flush();
  assert.equal(w.notifyMessages().length, 0);
});

test("an inline edit form (input + Confirm/Cancel) does not ring", async () => {
  const w = loadWatcher();
  const form = el("div", {}, "", [
    el("input", { type: "text" }),
    button("Confirm"),
    button("Cancel"),
  ]);
  w.body.appendChild(form);
  await flush();
  await flush();
  assert.equal(w.notifyMessages().length, 0);
});

test("a modal alertdialog rings once, not twice", async () => {
  const w = loadWatcher();
  const dlg = el("div", { role: "alertdialog" }, "", [
    el("div", {}, "実行しますか？"),
    el("div", {}, "", [button("許可する"), button("許可しない")]),
  ]);
  await flush();
  await flush();
  w.advance(10000);
  w.body.appendChild(dlg);
  w.tick();
  assert.equal(
    w.notifyMessages().filter((m) => m.kind === "approval").length,
    1,
  );
});

test("an English 'Not now' / 'Allow' pair rings", async () => {
  const w = loadWatcher();
  await flush();
  await flush();
  w.advance(10000);
  w.body.appendChild(el("div", {}, "", [button("Allow"), button("Not now")]));
  w.tick();
  assert.equal(w.notifyMessages().length, 1);
  assert.equal(w.notifyMessages()[0].kind, "approval");
});

test("completion rings after a busy period past the threshold", async () => {
  // The threshold is whole minutes (1-120) since 1.3.8, so this
  // runs a full busy minute on the fake clock (10s per tick).
  const w = loadWatcher({ settings: { thresholdMinutes: 1 } });
  const spinner = el("div", { class: "animate-spin" });
  w.body.appendChild(spinner);
  await flush();
  await flush();
  for (let i = 0; i < 6; i++) w.tick();
  assert.ok(
    w.events.some((e) => e.type === "musebell:armed" && e.detail.active),
  );
  spinner.remove();
  w.tick();
  assert.deepEqual(
    w.notifyMessages().map((m) => m.kind),
    ["completion"],
  );
});

test("an unread-count increase rings the background-chat bell", async () => {
  const timers = [];
  const w = loadWatcher({ timers });
  const badge = el("span", { "aria-label": "3 unread chats" });
  w.body.appendChild(badge);
  await flush();
  await flush();
  w.advance(10000); // past the post-load unread settle window
  badge.setAttribute("aria-label", "5 unread chats");
  w.tick();
  // Grace period first: nothing yet, then the ring sounds.
  assert.equal(w.notifyMessages().length, 0);
  fireSidechatGrace(timers);
  assert.deepEqual(
    w.notifyMessages().map((m) => m.kind),
    ["sidechat"],
  );
});

test("unread increase during an approval card does not ring as another chat", async () => {
  const timers = [];
  const w = loadWatcher({ timers });
  const badge = el("span", { "aria-label": "3 unread chats" });
  w.body.appendChild(badge);
  await flush();
  await flush();
  // Approval card appears in the open chat and the sidebar badge
  // grows for that same prompt: only the approval rings.
  const card = el("div", {}, "", [button("許可する"), button("許可しない")]);
  w.body.appendChild(card);
  badge.setAttribute("aria-label", "4 unread chats");
  w.tick();
  assert.deepEqual(
    w.notifyMessages().map((m) => m.kind),
    ["approval"],
  );
  // Still up: a further increase stays silent (baseline only).
  badge.setAttribute("aria-label", "5 unread chats");
  w.tick();
  assert.deepEqual(
    w.notifyMessages().map((m) => m.kind),
    ["approval"],
  );
  // Card answered and gone: a later increase is a real background
  // chat again and rings as before.
  card.remove();
  w.tick();
  badge.setAttribute("aria-label", "6 unread chats");
  w.tick();
  fireSidechatGrace(timers);
  assert.deepEqual(
    w.notifyMessages().map((m) => m.kind),
    ["approval", "sidechat"],
  );
});

test("unread increase during a question card does not ring as another chat", async () => {
  const w = loadWatcher();
  const badge = el("span", { "aria-label": "1 unread chats" });
  w.body.appendChild(badge);
  await flush();
  await flush();
  w.advance(10000); // past the post-load unread settle window
  const bubble = el("div", { class: "hatch-chat-groupable-bubble" }, "", [
    el("div", {}, "どちらにしますか？"),
    el("div", {}, "", [
      el("div", {}, "", [button("案Aで進める"), button("案Bで進める")]),
    ]),
  ]);
  w.body.appendChild(bubble);
  badge.setAttribute("aria-label", "2 unread chats");
  w.tick();
  assert.deepEqual(
    w.notifyMessages().map((m) => m.kind),
    ["question"],
  );
});

test("badge bump just before an approval card does not toast as another chat", async () => {
  const timers = [];
  const w = loadWatcher({ timers });
  const badge = el("span", { "aria-label": "3 unread chats" });
  w.body.appendChild(badge);
  await flush();
  await flush();
  w.advance(10000); // past the post-load unread settle window
  // The badge grows first (the 2026-12-12 real-device order): the
  // background-chat ring is only pending, not yet sounded.
  badge.setAttribute("aria-label", "4 unread chats");
  w.tick();
  assert.equal(w.notifyMessages().length, 0);
  // Then the approval card is detected on this page: the pending
  // ring is cancelled and only the approval sounds.
  const card = el("div", {}, "", [button("許可する"), button("許可しない")]);
  w.body.appendChild(card);
  w.tick();
  fireSidechatGrace(timers);
  assert.deepEqual(
    w.notifyMessages().map((m) => m.kind),
    ["approval"],
  );
});

test("further unread increases during the grace period fold into one ring", async () => {
  const timers = [];
  const w = loadWatcher({ timers });
  const badge = el("span", { "aria-label": "1 unread chats" });
  w.body.appendChild(badge);
  await flush();
  await flush();
  w.advance(10000); // past the post-load unread settle window
  badge.setAttribute("aria-label", "2 unread chats");
  w.tick();
  badge.setAttribute("aria-label", "4 unread chats");
  w.tick();
  fireSidechatGrace(timers);
  assert.deepEqual(
    w.notifyMessages().map((m) => m.kind),
    ["sidechat"],
  );
});

test("unread read during the grace period does not ring", async () => {
  const timers = [];
  const w = loadWatcher({ timers });
  const badge = el("span", { "aria-label": "1 unread chats" });
  w.body.appendChild(badge);
  await flush();
  await flush();
  w.advance(10000); // past the post-load unread settle window
  badge.setAttribute("aria-label", "2 unread chats");
  w.tick();
  // Read before the grace period ends: back to the baseline.
  badge.setAttribute("aria-label", "1 unread chats");
  w.tick();
  fireSidechatGrace(timers);
  assert.equal(w.notifyMessages().length, 0);
});

test("unread dots (data-testid, no label) ring the background-chat bell", async () => {
  const timers = [];
  const w = loadWatcher({ timers });
  const dot = () =>
    el("span", { "data-testid": "hatch-chat-switcher-unread-indicator" });
  w.body.appendChild(dot());
  await flush();
  await flush();
  w.advance(10000); // past the post-load unread settle window
  w.body.appendChild(dot());
  w.tick();
  fireSidechatGrace(timers);
  assert.deepEqual(
    w.notifyMessages().map((m) => m.kind),
    ["sidechat"],
  );
});

test("chat-list row dots ring the background-chat bell", async () => {
  const timers = [];
  const w = loadWatcher({ timers });
  // Chat view with the list visible (2026-12-12 probe): the row dot is
  // the only signal — nav label plain, no dock badge, no switcher dots.
  const nav = el("a", {
    "data-testid": "hatch-nav-chat",
    "aria-label": "チャット",
  });
  w.body.appendChild(nav);
  await flush();
  await flush();
  w.advance(10000); // past the post-load unread settle window
  const row = el("div", { "data-testid": "hatch-thread-row" }, "", [
    el("span", { "data-testid": "hatch-side-chat-unread-indicator" }),
  ]);
  w.body.appendChild(row);
  w.tick();
  fireSidechatGrace(timers);
  assert.deepEqual(
    w.notifyMessages().map((m) => m.kind),
    ["sidechat"],
  );
});

test("row dots and switcher dots do not double-count the same unread", async () => {
  const timers = [];
  const w = loadWatcher({ timers });
  w.body.appendChild(
    el("span", { "data-testid": "hatch-chat-switcher-unread-indicator" }),
  );
  await flush();
  await flush();
  w.advance(10000); // past the post-load unread settle window
  // The same unread also renders as a list-row dot: still one, no ring.
  w.body.appendChild(
    el("span", { "data-testid": "hatch-side-chat-unread-indicator" }),
  );
  w.tickSmall();
  fireSidechatGrace(timers);
  assert.equal(w.notifyMessages().length, 0);
  // A second unread chat appears in both renderings: rings exactly once.
  w.body.appendChild(
    el("span", { "data-testid": "hatch-chat-switcher-unread-indicator" }),
  );
  w.body.appendChild(
    el("span", { "data-testid": "hatch-side-chat-unread-indicator" }),
  );
  w.tick();
  fireSidechatGrace(timers);
  assert.deepEqual(
    w.notifyMessages().map((m) => m.kind),
    ["sidechat"],
  );
});

test("list view and feed view transitions do not false-ring (row dots)", async () => {
  const timers = [];
  const w = loadWatcher({ timers });
  // Feed view: nav badge says one unread, no list rendered.
  const nav = el("a", {
    "data-testid": "hatch-nav-chat",
    "aria-label": "チャット、お知らせ1件",
  });
  const badge = el("span", {
    "data-testid": "hatch-dock-chat-notification-badge",
  });
  nav.appendChild(badge);
  w.body.appendChild(nav);
  await flush();
  await flush();
  // Move to Chat: badge clears, the same unread is one row dot — no ring.
  badge.remove();
  nav.setAttribute("aria-label", "チャット");
  const rowDot = el("span", {
    "data-testid": "hatch-side-chat-unread-indicator",
  });
  w.body.appendChild(rowDot);
  w.tick();
  fireSidechatGrace(timers);
  assert.equal(w.notifyMessages().length, 0);
  // Back on Feed with the same unread: nav signal returns — still no ring.
  rowDot.remove();
  nav.appendChild(badge);
  nav.setAttribute("aria-label", "チャット、お知らせ1件");
  w.tick();
  fireSidechatGrace(timers);
  assert.equal(w.notifyMessages().length, 0);
  // A new unread on the list view rings exactly once.
  badge.remove();
  nav.setAttribute("aria-label", "チャット");
  w.body.appendChild(rowDot);
  w.body.appendChild(
    el("span", { "data-testid": "hatch-side-chat-unread-indicator" }),
  );
  w.tick();
  fireSidechatGrace(timers);
  assert.deepEqual(
    w.notifyMessages().map((m) => m.kind),
    ["sidechat"],
  );
});

test("unread dots take precedence over labelled badges", async () => {
  const w = loadWatcher();
  const dot = el("span", {
    "data-testid": "hatch-chat-switcher-unread-indicator",
  });
  w.body.appendChild(dot);
  w.body.appendChild(el("span", { "aria-label": "3 unread chats" }));
  await flush();
  await flush();
  // Raising only the label must not ring while dots are the live signal.
  const badge = w.body.querySelector('[aria-label*="unread"]');
  badge.setAttribute("aria-label", "9 unread chats");
  w.tick();
  assert.equal(w.notifyMessages().length, 0);
});

test("sidebar nav badge rings on non-chat views (no chat list)", async () => {
  const timers = [];
  const w = loadWatcher({ timers });
  // Feed view: no switcher dots rendered; the sidebar chat item carries
  // the blue-dot badge and the count in its aria-label (2026-12-09 probe).
  const nav = el("a", {
    "data-testid": "hatch-nav-chat",
    "aria-label": "チャット",
  });
  w.body.appendChild(nav);
  await flush();
  await flush();
  w.advance(10000); // past the post-load unread settle window
  const badge = el("span", {
    "data-testid": "hatch-dock-chat-notification-badge",
  });
  nav.appendChild(badge);
  nav.setAttribute("aria-label", "チャット、お知らせ1件");
  w.tick();
  fireSidechatGrace(timers);
  assert.deepEqual(
    w.notifyMessages().map((m) => m.kind),
    ["sidechat"],
  );
  // Count grows while staying on the Feed view: rings again.
  nav.setAttribute("aria-label", "チャット、お知らせ2件");
  w.tick();
  fireSidechatGrace(timers);
  assert.equal(w.notifyMessages().length, 2);
});

test("view transitions do not false-ring (nav and dots agree)", async () => {
  const timers = [];
  const w = loadWatcher({ timers });
  const nav = el("a", {
    "data-testid": "hatch-nav-chat",
    "aria-label": "チャット、お知らせ1件",
  });
  const badge = el("span", {
    "data-testid": "hatch-dock-chat-notification-badge",
  });
  nav.appendChild(badge);
  w.body.appendChild(nav);
  await flush();
  await flush();
  // Baseline on Feed (nav=1, dots absent). Move to Chat: the list renders
  // one dot for the same unread — no ring.
  const dot = el("span", {
    "data-testid": "hatch-chat-switcher-unread-indicator",
  });
  w.body.appendChild(dot);
  w.tick();
  assert.equal(w.notifyMessages().length, 0);
  // Read it: badge and dot both clear — re-baseline, no ring.
  badge.remove();
  nav.setAttribute("aria-label", "チャット");
  dot.remove();
  w.tick();
  assert.equal(w.notifyMessages().length, 0);
  // Back on Feed, a new unread arrives: rings exactly once.
  nav.appendChild(badge);
  nav.setAttribute("aria-label", "チャット、お知らせ1件");
  w.tick();
  w.tick();
  fireSidechatGrace(timers);
  assert.deepEqual(
    w.notifyMessages().map((m) => m.kind),
    ["sidechat"],
  );
});

test("plain nav label without badge or count phrase is not unread", async () => {
  const timers = [];
  const w = loadWatcher({ timers });
  const nav = el("a", {
    "data-testid": "hatch-nav-chat",
    "aria-label": "Chat",
  });
  w.body.appendChild(nav);
  await flush();
  await flush();
  w.advance(10000); // past the post-load unread settle window
  // A stray integer with no badge and no count phrase must not ring.
  nav.setAttribute("aria-label", "Chat 2");
  w.tick();
  assert.equal(w.notifyMessages().length, 0);
  // Badge alone (label carries no parseable count) counts as one.
  nav.appendChild(
    el("span", { "data-testid": "hatch-dock-chat-notification-badge" }),
  );
  nav.setAttribute("aria-label", "Chat");
  w.tick();
  fireSidechatGrace(timers);
  assert.deepEqual(
    w.notifyMessages().map((m) => m.kind),
    ["sidechat"],
  );
});

test("an edit form with the input beside the button row does not ring", async () => {
  const w = loadWatcher();
  const form = el("form", {}, "", [
    el("div", {}, "", [el("input", { type: "text" })]),
    el("div", {}, "", [button("Confirm"), button("Cancel")]),
  ]);
  w.body.appendChild(form);
  await flush();
  await flush();
  assert.equal(w.notifyMessages().length, 0);
});

test("a plaintext-only contenteditable counts as a field", async () => {
  const w = loadWatcher();
  const form = el("div", {}, "", [
    el("div", { contenteditable: "plaintext-only" }, "draft"),
    el("div", {}, "", [button("Allow"), button("Deny")]),
  ]);
  w.body.appendChild(form);
  await flush();
  await flush();
  assert.equal(w.notifyMessages().length, 0);
});

test("whisper window math may cross midnight (legacy settings migrate)", async () => {
  // Pre-1.2.0 settings carried one schedule at the top level;
  // it becomes the bedtime window, every day.
  const env = loadWatcher({
    settings: { whisper: { enabled: true, start: "22:00", end: "07:00" } },
  });
  await flush();
  const at = (h, m) => env.bell.inWhisperWindow(new Date(2026, 0, 1, h, m));
  assert.equal(at(21, 59), false);
  assert.equal(at(22, 0), true);
  assert.equal(at(0, 30), true);
  assert.equal(at(6, 59), true);
  assert.equal(at(7, 0), false);
  assert.equal(at(12, 0), false);
  const w = env.bell.getSettings().whisper;
  assert.equal(w.bedtime.enabled, true);
  assert.deepEqual([...w.bedtime.days], [0, 1, 2, 3, 4, 5, 6]);
  assert.equal(w.focus.enabled, false);
});

test("whisper windows honour their weekdays", async () => {
  const env = loadWatcher({
    settings: {
      whisper: {
        bedtime: { enabled: true, start: "22:00", end: "07:00", days: [5] },
        focus: {
          enabled: true,
          start: "09:00",
          end: "17:00",
          days: [1, 2, 3, 4, 5],
        },
      },
    },
  });
  await flush();
  // 2026-01-02 is a Friday, 01-03 Saturday, 01-04 Sunday, 01-05 Monday.
  const at = (d, h, m) => env.bell.inWhisperWindow(new Date(2026, 0, d, h, m));
  assert.equal(at(2, 23, 0), true); // Friday night: bedtime starts
  assert.equal(at(3, 6, 0), true); // Saturday morning: still Friday's window
  assert.equal(at(3, 23, 0), false); // Saturday night: not a bedtime day
  assert.equal(at(4, 6, 0), false); // Sunday morning: no window started
  assert.equal(at(5, 10, 0), true); // Monday: focus
  assert.equal(at(3, 10, 0), false); // Saturday: no focus
  assert.equal(at(5, 17, 0), false); // focus end is exclusive
});

test("whisper slot merging validates days and times", async () => {
  const env = loadWatcher({
    settings: {
      whisper: {
        bedtime: {
          enabled: true,
          start: "bad",
          end: "07:00",
          days: [1, 1, 9, "x"],
        },
        focus: { enabled: true, start: "09:00", end: "17:00", days: [] },
      },
    },
  });
  await flush();
  const w = env.bell.getSettings().whisper;
  assert.equal(w.bedtime.start, "22:00");
  assert.deepEqual([...w.bedtime.days], [1]);
  assert.deepEqual([...w.focus.days], []);
  // A window with no weekdays never fires.
  assert.equal(env.bell.inWhisperWindow(new Date(2026, 0, 5, 10, 0)), false);
});

test("whisper state machine: the schedule nudges, the user wins", async () => {
  const env = loadWatcher({ settings: {} });
  await flush();
  const step = env.bell.whisperStep;
  // Entering the window turns an OFF switch ON, marked auto.
  const entered = step({ on: false, auto: false }, false, true);
  assert.equal(entered.on, true);
  assert.equal(entered.auto, true);
  // Already ON by hand: untouched, stays manual.
  assert.equal(step({ on: true, auto: false }, false, true), null);
  // Leaving: an auto ON turns back OFF; a manual ON stays.
  const left = step({ on: true, auto: true }, true, false);
  assert.equal(left.on, false);
  assert.equal(left.auto, false);
  assert.equal(step({ on: true, auto: false }, true, false), null);
  // Turned OFF by hand inside the window: stays OFF, no re-ON.
  assert.equal(step({ on: false, auto: false }, true, true), null);
  // First look (page load) converges the same way.
  const boot1 = step({ on: false, auto: false }, null, true);
  assert.equal(boot1.on, true);
  assert.equal(boot1.auto, true);
  const boot2 = step({ on: true, auto: true }, null, false);
  assert.equal(boot2.on, false);
  assert.equal(boot2.auto, false);
});

test("whisper active state is the stored switch", async () => {
  const on = loadWatcher({ settings: { whisper: { on: true } } });
  await flush();
  assert.equal(on.bell.isWhisperActive(), true);
  const off = loadWatcher({ settings: {} });
  await flush();
  assert.equal(off.bell.isWhisperActive(), false);
});

test("ring count is merged from settings and defaults to 1", async () => {
  const three = loadWatcher({ settings: { ringCount: 3 } });
  await flush();
  assert.equal(three.bell.getSettings().ringCount, 3);
  const bad = loadWatcher({ settings: { ringCount: 9 } });
  await flush();
  assert.equal(bad.bell.getSettings().ringCount, 1);
});

test("the sound repeats per ring count; the toast goes once", async () => {
  const timers = [];
  const env = loadWatcher({ settings: { ringCount: 3 }, timers });
  await flush();
  env.bell.testNotify();
  const rang = () =>
    env.events.filter((e) => e.type === "musebell:rang").length;
  assert.equal(rang(), 1);
  assert.equal(env.notifyMessages().length, 1);
  // Repeats are chained: one timer at a time, scheduled after the
  // previous ring's length (fallback 1s without audio) plus a gap.
  assert.deepEqual(
    timers.map((t) => t.ms),
    [1900],
  );
  timers[0].fn();
  assert.equal(rang(), 2);
  assert.equal(timers.length, 2);
  timers[1].fn();
  assert.equal(rang(), 3);
  assert.equal(env.notifyMessages().length, 1);
});

test("a new ring replaces pending repeats", async () => {
  const timers = [];
  const env = loadWatcher({ settings: { ringCount: 3 }, timers });
  await flush();
  env.bell.testNotify();
  const first = timers.slice();
  env.bell.testNotify();
  first.forEach((t) => t.fn());
  const rang = env.events.filter((e) => e.type === "musebell:rang").length;
  assert.equal(rang, 2);
});

test("whisper mode scales the ring gain down", async () => {
  const loud = [];
  const env1 = loadWatcher({ settings: {}, audioPeaks: loud });
  await flush();
  env1.bell.testNotify();
  const soft = [];
  const env2 = loadWatcher({
    settings: { whisper: { on: true } },
    audioPeaks: soft,
  });
  await flush();
  env2.bell.testNotify();
  assert.ok(loud.length > 0 && soft.length > 0);
  assert.ok(
    soft[0] < loud[0] * 0.6,
    `whisper peak ${soft[0]} should be well below normal ${loud[0]}`,
  );
});

test("the wait threshold is capped at 120", async () => {
  const over = loadWatcher({ settings: { thresholdMinutes: 30000 } });
  await flush();
  assert.equal(over.bell.getSettings().thresholdMinutes, 120);
  const ok = loadWatcher({ settings: { thresholdMinutes: 45 } });
  await flush();
  assert.equal(ok.bell.getSettings().thresholdMinutes, 45);
  const bad = loadWatcher({ settings: { thresholdMinutes: 0 } });
  await flush();
  assert.equal(bad.bell.getSettings().thresholdMinutes, 3);
  // Fractions round to whole minutes, never below 1 (1.3.8).
  const tiny = loadWatcher({ settings: { thresholdMinutes: 0.5 } });
  await flush();
  assert.equal(tiny.bell.getSettings().thresholdMinutes, 1);
});

test("re-ring settings merge: defaults, carry-over, invalid values", async () => {
  const fresh = loadWatcher({ settings: {} });
  await flush();
  assert.equal(fresh.bell.getSettings().reRing, "5");
  assert.equal(fresh.bell.getSettings().reRingCount, 1);
  // Settings stored by an older version (no re-ring fields) keep
  // their values and gain the new defaults.
  const old = loadWatcher({
    settings: { delivery: "sound", ringCount: 2, thresholdMinutes: 7 },
  });
  await flush();
  assert.equal(old.bell.getSettings().delivery, "sound");
  assert.equal(old.bell.getSettings().ringCount, 2);
  assert.equal(old.bell.getSettings().reRing, "5");
  const set = loadWatcher({ settings: { reRing: "10", reRingCount: 3 } });
  await flush();
  assert.equal(set.bell.getSettings().reRing, "10");
  assert.equal(set.bell.getSettings().reRingCount, 3);
  const bad = loadWatcher({ settings: { reRing: "7", reRingCount: 9 } });
  await flush();
  assert.equal(bad.bell.getSettings().reRing, "5");
  assert.equal(bad.bell.getSettings().reRingCount, 1);
});

test("re-ring fires while the same card waits, up to the count", async () => {
  const timers = [];
  const w = loadWatcher({
    settings: { reRing: "3", reRingCount: 2 },
    timers,
  });
  await flush();
  await flush();
  w.advance(10000);
  w.body.appendChild(approvalCard());
  w.tick();
  assert.equal(w.notifyMessages().length, 1);
  const reRings = () => timers.filter((t) => t.ms === 3 * 60000);
  assert.equal(reRings().length, 1);
  reRings()[0].fn();
  assert.equal(w.notifyMessages().length, 2);
  assert.equal(w.notifyMessages()[1].kind, "approval");
  assert.equal(reRings().length, 2);
  reRings()[1].fn();
  assert.equal(w.notifyMessages().length, 3);
  // Count exhausted: no further schedule.
  assert.equal(reRings().length, 2);
});

test("re-ring never fires after the card is answered", async () => {
  const timers = [];
  const w = loadWatcher({
    settings: { reRing: "3", reRingCount: 3 },
    timers,
  });
  const card = approvalCard();
  await flush();
  await flush();
  w.advance(10000);
  w.body.appendChild(card);
  w.tick();
  assert.equal(w.notifyMessages().length, 1);
  card.remove();
  w.tick(); // sweep sees it gone and cancels the schedule
  timers.filter((t) => t.ms === 3 * 60000).forEach((t) => t.fn());
  assert.equal(w.notifyMessages().length, 1);
});

test("re-ring fire-time recheck fails quiet if the card vanished", async () => {
  const timers = [];
  const w = loadWatcher({
    settings: { reRing: "3", reRingCount: 3 },
    timers,
  });
  const card = approvalCard();
  await flush();
  await flush();
  w.advance(10000);
  w.body.appendChild(card);
  w.tick();
  assert.equal(w.notifyMessages().length, 1);
  // Card disappears but no sweep has run yet, so nothing cancelled
  // the timer: the fire-time re-detection must still stop the ring.
  card.remove();
  timers.filter((t) => t.ms === 3 * 60000).forEach((t) => t.fn());
  assert.equal(w.notifyMessages().length, 1);
});

test("a replacement card cancels the old schedule and starts its own", async () => {
  const timers = [];
  const w = loadWatcher({
    settings: { reRing: "3", reRingCount: 1 },
    timers,
  });
  const first = approvalCard();
  await flush();
  await flush();
  w.advance(10000);
  w.body.appendChild(first);
  w.tick();
  assert.equal(w.notifyMessages().length, 1);
  first.remove();
  const second = el("div", {}, "", [
    el("div", {}, "別のアクションを許可しますか？"),
    el("div", {}, "", [button("許可する"), button("許可しない")]),
  ]);
  w.body.appendChild(second);
  w.tick();
  assert.equal(w.notifyMessages().length, 2);
  // Both timers exist; the first card's was cancelled (neutralised
  // by clearTimeout), only the second card's may ring.
  timers.filter((t) => t.ms === 3 * 60000).forEach((t) => t.fn());
  assert.equal(w.notifyMessages().length, 3);
});

test("re-ring off schedules nothing; turning it off mid-wait cancels", async () => {
  const timers = [];
  const off = loadWatcher({
    settings: { reRing: "off", reRingCount: 3 },
    timers,
  });
  await flush();
  await flush();
  off.advance(10000);
  off.body.appendChild(approvalCard());
  off.tick();
  assert.equal(off.notifyMessages().length, 1);
  assert.equal(timers.filter((t) => t.ms >= 60000).length, 0);

  const timers2 = [];
  const w = loadWatcher({
    settings: { reRing: "3", reRingCount: 3 },
    timers: timers2,
  });
  await flush();
  await flush();
  w.advance(10000);
  w.body.appendChild(approvalCard());
  w.tick();
  assert.equal(w.notifyMessages().length, 1);
  w.fireStorageChange({ reRing: "off", reRingCount: 3 });
  timers2.filter((t) => t.ms === 3 * 60000).forEach((t) => t.fn());
  assert.equal(w.notifyMessages().length, 1);
});

test("enter guard send key accepts ctrl/alt/meta, defaults off", async () => {
  for (const value of ["ctrl", "alt", "meta"]) {
    const env = loadWatcher({ settings: { enterGuard: value } });
    await flush();
    assert.equal(env.bell.getSettings().enterGuard, value);
  }
  const fresh = loadWatcher({ settings: {} });
  await flush();
  assert.equal(fresh.bell.getSettings().enterGuard, "off");
  const bad = loadWatcher({ settings: { enterGuard: "win" } });
  await flush();
  assert.equal(bad.bell.getSettings().enterGuard, "off");
});

function questionCard() {
  return el("div", {}, "", [
    el("div", {}, "どちらで進めますか？"),
    el("div", {}, "", [button("案Aで進める"), button("案Bで進める")]),
  ]);
}

// The real question-card DOM (console probe, 2026-12-12): plain
// buttons sharing a parent that holds nothing else, wrapper divs
// above the row, and the question mark in the bubble body — not in
// the row. One label starts with an approval word without being an
// approval action. An answered card stays in the stream with an
// extra check-mark child on the chosen button.
function realQuestionCard({ answered = false } = {}) {
  const labels = ["質問の音が鳴りました", "承認の音でした", "鳴りませんでした"];
  const options = labels.map((label) =>
    el("button", { type: "button" }, "", [el("span", {}, label)]),
  );
  if (answered) options[2].appendChild(el("svg", {}, ""));
  const row = el("div", { class: "flex flex-col" }, "", options);
  return el("div", { class: "hatch-chat-groupable-bubble" }, "", [
    el("div", {}, "質問カードの音はどう聞こえましたか？"),
    el("div", { class: "mt-3" }, "", [
      el("div", { class: "flex flex-col" }, "", [
        el("div", { class: "relative" }, "", [row]),
      ]),
    ]),
  ]);
}

test("a confident question card rings as a question, once", async () => {
  const w = loadWatcher();
  await flush();
  await flush();
  w.body.appendChild(questionCard());
  w.tick();
  assert.deepEqual(
    w.notifyMessages().map((m) => m.kind),
    ["question"],
  );
  w.tick();
  assert.equal(w.notifyMessages().length, 1);
});

test("the real question-card DOM rings as a question", async () => {
  const w = loadWatcher();
  await flush();
  await flush();
  w.body.appendChild(realQuestionCard());
  w.tick();
  assert.deepEqual(
    w.notifyMessages().map((m) => m.kind),
    ["question"],
  );
  w.tick();
  assert.equal(w.notifyMessages().length, 1);
});

test("a question card already in the stream at load does not ring", async () => {
  const w = loadWatcher();
  w.body.appendChild(realQuestionCard());
  await flush();
  await flush();
  w.tick();
  assert.equal(w.notifyMessages().length, 0);
});

test("an unanswered question left over at load holds no attention", async () => {
  const w = loadWatcher();
  // Reload with an unanswered question still in the stream
  // (2026-12-12): no ring, and the attention dot stays off too.
  w.body.appendChild(realQuestionCard());
  await flush();
  await flush();
  w.tick();
  assert.equal(w.notifyMessages().length, 0);
  assert.equal(w.bell.isAttention(), false);
  // A genuinely new question rings and holds the dot...
  const card = questionCard();
  w.body.appendChild(card);
  w.tick();
  assert.deepEqual(
    w.notifyMessages().map((m) => m.kind),
    ["question"],
  );
  assert.equal(w.bell.isAttention(), true);
  // ...and answering it clears the dot even though the leftover
  // card is still sitting unanswered in the stream.
  card.remove();
  w.tick();
  assert.equal(w.bell.isAttention(), false);
});

test("unread rendered late after load does not toast; a later increase rings", async () => {
  const timers = [];
  const w = loadWatcher({ timers });
  await flush();
  await flush();
  // The chat list finishes rendering a beat after the first sweep:
  // a pre-existing unread dot appears, but it was already there
  // before the reload, so no background-chat toast.
  w.body.appendChild(
    el("span", { "data-testid": "hatch-side-chat-unread-indicator" }),
  );
  w.tickSmall();
  fireSidechatGrace(timers);
  assert.equal(w.notifyMessages().length, 0);
  // After the settle window, a further increase is a real new
  // unread in another chat and rings as before.
  w.advance(10000);
  w.body.appendChild(
    el("span", { "data-testid": "hatch-side-chat-unread-indicator" }),
  );
  w.tick();
  fireSidechatGrace(timers);
  assert.deepEqual(
    w.notifyMessages().map((m) => m.kind),
    ["sidechat"],
  );
});

test("leftover questions rendering in stages after load stay quiet", async () => {
  const w = loadWatcher();
  await flush();
  await flush();
  // Restarting with several unanswered questions in the history
  // (2026-12-12): the stream renders in stages, so leftover cards
  // appear sweep by sweep. None of them may ring or light the dot.
  w.body.appendChild(realQuestionCard());
  w.tickSmall();
  w.body.appendChild(questionCard());
  w.tickSmall();
  w.body.appendChild(realQuestionCard());
  w.tickSmall();
  assert.equal(w.notifyMessages().length, 0);
  assert.equal(w.bell.isAttention(), false);
  // Once rendering has settled, a genuinely new question rings.
  w.advance(30000);
  w.body.appendChild(
    el("div", {}, "", [
      el("div", {}, "新しい質問ですか？"),
      el("div", {}, "", [button("案Cで進める"), button("案Dで進める")]),
    ]),
  );
  w.tick();
  assert.deepEqual(
    w.notifyMessages().map((m) => m.kind),
    ["question"],
  );
  assert.equal(w.bell.isAttention(), true);
});

test("a leftover question does not suppress background-chat rings", async () => {
  const timers = [];
  const w = loadWatcher({ timers });
  // Unanswered question absorbed into the load baseline: it holds
  // no attention, so a later unread increase in another chat is
  // a real background-chat ring, not this page's own prompt.
  w.body.appendChild(realQuestionCard());
  await flush();
  await flush();
  w.advance(30000);
  w.body.appendChild(
    el("span", { "data-testid": "hatch-side-chat-unread-indicator" }),
  );
  w.tick();
  fireSidechatGrace(timers);
  assert.deepEqual(
    w.notifyMessages().map((m) => m.kind),
    ["sidechat"],
  );
});

test("leftover approval cards rendering in stages after load stay quiet", async () => {
  const w = loadWatcher();
  await flush();
  await flush();
  w.body.appendChild(approvalCard());
  w.tickSmall();
  w.body.appendChild(approvalCard());
  w.tickSmall();
  assert.equal(w.notifyMessages().length, 0);
  assert.equal(w.bell.isAttention(), false);
  // After the settle window a new approval card rings as before.
  w.advance(30000);
  w.body.appendChild(
    el("div", {}, "", [
      el("div", {}, "別のアクションを許可しますか？"),
      el("div", {}, "", [button("許可する"), button("許可しない")]),
    ]),
  );
  w.tick();
  assert.deepEqual(
    w.notifyMessages().map((m) => m.kind),
    ["approval"],
  );
});

test("an answered question card does not ring or hold attention", async () => {
  const w = loadWatcher();
  await flush();
  await flush();
  w.body.appendChild(realQuestionCard({ answered: true }));
  w.tick();
  assert.equal(w.notifyMessages().length, 0);
  assert.equal(w.bell.isAttention(), false);
});

test("after answering, an identical new question rings again", async () => {
  const w = loadWatcher();
  await flush();
  await flush();
  const card = realQuestionCard();
  w.body.appendChild(card);
  w.tick();
  assert.equal(w.notifyMessages().length, 1);
  assert.equal(w.bell.isAttention(), true);
  // Answering marks the chosen button; the card stays in place.
  const buttons = card.querySelectorAll("button");
  buttons[2].appendChild(el("svg", {}, ""));
  w.tick();
  assert.equal(w.notifyMessages().length, 1);
  assert.equal(w.bell.isAttention(), false);
  // The same question asked again is a new card and rings.
  w.body.appendChild(realQuestionCard());
  w.tick();
  assert.deepEqual(
    w.notifyMessages().map((m) => m.kind),
    ["question", "question"],
  );
});

test("a second identical question rings while the first is unanswered", async () => {
  const w = loadWatcher();
  await flush();
  await flush();
  w.body.appendChild(realQuestionCard());
  w.tick();
  assert.equal(w.notifyMessages().length, 1);
  // Same wording, same options, first card still unanswered: the
  // new card is a new prompt and rings again (2026-12-12).
  w.body.appendChild(realQuestionCard());
  w.tick();
  assert.deepEqual(
    w.notifyMessages().map((m) => m.kind),
    ["question", "question"],
  );
  w.tick();
  assert.equal(w.notifyMessages().length, 2);
});

test("re-rendering the same question card does not ring twice", async () => {
  const w = loadWatcher();
  await flush();
  await flush();
  const card = realQuestionCard();
  w.body.appendChild(card);
  w.tick();
  assert.equal(w.notifyMessages().length, 1);
  // A re-render replaces the element with an identical one; the
  // count is unchanged, so it stays quiet.
  card.remove();
  w.body.appendChild(realQuestionCard());
  w.tick();
  assert.equal(w.notifyMessages().length, 1);
});

test("a second identical approval card rings while the first waits", async () => {
  const w = loadWatcher();
  await flush();
  await flush();
  w.body.appendChild(approvalCard());
  w.tick();
  assert.equal(w.notifyMessages().length, 1);
  w.body.appendChild(approvalCard());
  w.tick();
  assert.deepEqual(
    w.notifyMessages().map((m) => m.kind),
    ["approval", "approval"],
  );
});

test("approving does not re-ring a leftover unanswered question", async () => {
  const w = loadWatcher();
  // An unanswered question is left in the stream (baseline, silent).
  const question = realQuestionCard();
  w.body.appendChild(question);
  await flush();
  await flush();
  w.tick();
  assert.equal(w.notifyMessages().length, 0);
  // An approval card arrives and rings; the stream re-renders and
  // the leftover question drops out of detection for a sweep
  // (virtualised list), then the user approves and it comes back.
  const approval = approvalCard();
  w.body.appendChild(approval);
  w.tick();
  assert.deepEqual(
    w.notifyMessages().map((m) => m.kind),
    ["approval"],
  );
  question.remove();
  w.tick();
  approval.remove();
  w.body.appendChild(realQuestionCard());
  w.tick();
  // The returning leftover is the same old question, not a new one:
  // no "question" toast after approving (observed 2026-12-12).
  assert.deepEqual(
    w.notifyMessages().map((m) => m.kind),
    ["approval"],
  );
});

test("an approval card never rings as a question", async () => {
  const w = loadWatcher();
  await flush();
  await flush();
  w.advance(10000);
  w.body.appendChild(approvalCard());
  w.tick();
  assert.deepEqual(
    w.notifyMessages().map((m) => m.kind),
    ["approval"],
  );
});

test("option buttons without a question mark do not ring", async () => {
  const w = loadWatcher();
  w.body.appendChild(
    el("div", {}, "", [
      el("div", {}, "進め方を選んでください"),
      el("div", {}, "", [button("案Aで進める"), button("案Bで進める")]),
    ]),
  );
  await flush();
  await flush();
  assert.equal(w.notifyMessages().length, 0);
});

test("a question card with a text field is an edit form, not a question", async () => {
  const w = loadWatcher();
  w.body.appendChild(
    el("div", {}, "", [
      el("div", {}, "名前を変えますか？"),
      el("input", { type: "text" }),
      el("div", {}, "", [button("変更する"), button("やめる")]),
    ]),
  );
  await flush();
  await flush();
  assert.equal(w.notifyMessages().length, 0);
});

test("classifyPrompt: approval wins every tie", async () => {
  const w = loadWatcher();
  await flush();
  assert.equal(w.bell.classifyPrompt(approvalCard()), "approval");
  assert.equal(w.bell.classifyPrompt(questionCard()), "question");
  // Approve/deny words anywhere in the card keep the approval sound.
  const mixed = el("div", {}, "", [
    el("div", {}, "許可しますか？"),
    el("div", {}, "", [button("許可する"), button("別の方法")]),
  ]);
  assert.equal(w.bell.classifyPrompt(mixed), "approval");
  // The real DOM, including a label that merely starts with an
  // approval word, is a question.
  assert.equal(w.bell.classifyPrompt(realQuestionCard()), "question");
});

test("ring patterns differ per event kind, timbre kept", async () => {
  const w = loadWatcher();
  await flush();
  const melody = {
    tempo: 0.3,
    notes: [
      [72, 0.5],
      [76, 0.5],
      [79, 0.5],
      [76, 1],
    ],
  };
  const approval = w.bell.patternFor("approval", melody);
  assert.equal(JSON.stringify(approval.notes), JSON.stringify(melody.notes));
  assert.equal(approval.tempoScale, 1);

  const question = w.bell.patternFor("question", melody);
  assert.ok(question.notes.length > melody.notes.length);
  assert.ok(question.tempoScale > 1);
  // Rising tail: the last two notes climb.
  const tail = question.notes.slice(-2);
  assert.ok(tail[1][0] > tail[0][0]);

  const completion = w.bell.patternFor("completion", melody);
  assert.ok(completion.notes.length < melody.notes.length);

  const sidechat = w.bell.patternFor("sidechat", melody);
  assert.equal(sidechat.notes.length, 1);
  assert.ok(sidechat.gainScale < 1);

  // Unknown kinds ring as approval, never quieter by accident.
  assert.equal(
    JSON.stringify(w.bell.patternFor("test", melody).notes),
    JSON.stringify(melody.notes),
  );
  assert.equal(w.bell.patternFor("whatever", melody).gainScale, 1);

  // The default bell shapes the same way.
  assert.equal(w.bell.strikesFor("approval").length, 2);
  assert.equal(w.bell.strikesFor("question").length, 3);
  assert.equal(w.bell.strikesFor("completion").length, 1);
  assert.ok(
    w.bell.strikesFor("sidechat")[0][1] < w.bell.strikesFor("approval")[0][1],
  );
});

test("gain: volume base, away boost capped, whisper wins", async () => {
  const w = loadWatcher();
  await flush();
  const g = (state) =>
    w.bell.gainScaleFor({
      volume: 100,
      awayBoost: true,
      whisper: false,
      away: false,
      ...state,
    });
  assert.equal(g({}), 1);
  assert.equal(g({ volume: 50 }), 0.5);
  assert.equal(g({ volume: 0 }), 0);
  assert.ok(g({ away: true }) > 1);
  assert.ok(g({ away: true }) <= 1.5);
  assert.equal(g({ away: true, awayBoost: false }), 1);
  assert.equal(g({ volume: 50, away: true }), 0.8);
  // Whisper overrides the away boost entirely.
  assert.equal(g({ away: true, whisper: true }), 0.25);
  assert.equal(g({ volume: 50, whisper: true }), 0.125);
});

test("volume and awayBoost merge: defaults, clamp, invalid values", async () => {
  const fresh = loadWatcher({ settings: {} });
  await flush();
  assert.equal(fresh.bell.getSettings().volume, 100);
  assert.equal(fresh.bell.getSettings().awayBoost, true);

  const set = loadWatcher({ settings: { volume: 40, awayBoost: false } });
  await flush();
  assert.equal(set.bell.getSettings().volume, 40);
  assert.equal(set.bell.getSettings().awayBoost, false);

  const clamped = loadWatcher({ settings: { volume: 250 } });
  await flush();
  assert.equal(clamped.bell.getSettings().volume, 100);
  const negative = loadWatcher({ settings: { volume: -5 } });
  await flush();
  assert.equal(negative.bell.getSettings().volume, 0);

  const bad = loadWatcher({ settings: { volume: "loud", awayBoost: "yes" } });
  await flush();
  assert.equal(bad.bell.getSettings().volume, 100);
  assert.equal(bad.bell.getSettings().awayBoost, true);
});

// ---- 1.3.8 audit fixes (PR-A) ----

test("a question card re-rings as a question, not an approval", async () => {
  const timers = [];
  const w = loadWatcher({
    settings: { reRing: "3", reRingCount: 1 },
    timers,
  });
  await flush();
  await flush();
  w.advance(10000);
  w.body.appendChild(questionCard());
  w.tick();
  assert.deepEqual(
    w.notifyMessages().map((m) => m.kind),
    ["question"],
  );
  const reRings = timers.filter((t) => t.ms === 3 * 60000);
  assert.equal(reRings.length, 1);
  reRings[0].fn();
  assert.equal(w.notifyMessages().length, 2);
  assert.equal(w.notifyMessages()[1].kind, "question");
  assert.equal(w.notifyMessages()[1].title, "Muse が質問しています");
});

test("approval alerts off: no dot, card's own badge stays quiet", async () => {
  const timers = [];
  const w = loadWatcher({
    settings: { events: { approval: false } },
    timers,
  });
  const badge = el("span", { "aria-label": "1 unread chats" });
  w.body.appendChild(badge);
  await flush();
  await flush();
  w.advance(10000);
  const card = approvalCard();
  w.body.appendChild(card);
  badge.setAttribute("aria-label", "2 unread chats");
  w.tick();
  assert.equal(w.notifyMessages().length, 0);
  assert.equal(w.bell.isAttention(), false);
  fireSidechatGrace(timers);
  // The badge increase is the card itself surfacing in the
  // sidebar, not another chat (real-machine, 2026-12-12).
  assert.equal(w.notifyMessages().length, 0);
  // Once the card is gone, a real background-chat increase rings.
  card.remove();
  w.tick();
  badge.setAttribute("aria-label", "3 unread chats");
  w.tick();
  fireSidechatGrace(timers);
  assert.deepEqual(
    w.notifyMessages().map((m) => m.kind),
    ["sidechat"],
  );
  assert.equal(w.bell.isAttention(), false);
});

test("a leftover card from the settle window does not suppress unread", async () => {
  const timers = [];
  const w = loadWatcher({
    settings: { events: { approval: false } },
    timers,
  });
  const badge = el("span", { "aria-label": "1 unread chats" });
  w.body.appendChild(badge);
  w.body.appendChild(approvalCard());
  await flush();
  await flush();
  w.advance(10000);
  w.tick();
  assert.equal(w.bell.isAttention(), false);
  badge.setAttribute("aria-label", "2 unread chats");
  w.tick();
  fireSidechatGrace(timers);
  assert.deepEqual(
    w.notifyMessages().map((m) => m.kind),
    ["sidechat"],
  );
});

test("broken stored settings are normalised in mergeSettings", async () => {
  const env = loadWatcher({
    settings: {
      events: { approval: "false", completion: 0, sidechat: null },
      thresholdMinutes: 2.6,
      whisper: {
        bedtime: { enabled: true, start: "99:99", end: "25:70" },
        focus: { enabled: true, start: "23:59", end: "17:00" },
      },
    },
  });
  await flush();
  const s = env.bell.getSettings();
  // Non-boolean event flags fall back to the defaults, so a stored
  // "false" string can never read as ON.
  assert.deepEqual(
    { ...s.events },
    { approval: true, completion: true, sidechat: true },
  );
  assert.equal(s.thresholdMinutes, 3);
  assert.equal(s.whisper.bedtime.start, "22:00");
  assert.equal(s.whisper.bedtime.end, "07:00");
  assert.equal(s.whisper.focus.start, "23:59");
  // A real boolean OFF is kept as OFF.
  const off = loadWatcher({ settings: { events: { approval: false } } });
  await flush();
  assert.equal(off.bell.getSettings().events.approval, false);
  assert.equal(off.bell.getSettings().events.sidechat, true);
});

test("a throwing first sweep does not kill the watcher", async () => {
  const w = loadWatcher();
  const bad = el("div", { class: "animate-spin" });
  bad.getBoundingClientRect = () => {
    throw new Error("unexpected DOM shape");
  };
  w.body.appendChild(bad);
  await flush();
  await flush();
  // The interval was installed before the first sweep, so once the
  // offending node is gone the watcher recovers on its own.
  bad.remove();
  w.tick(); // first successful sweep; the settle window starts here
  w.advance(30000);
  w.body.appendChild(approvalCard());
  w.tick();
  assert.deepEqual(
    w.notifyMessages().map((m) => m.kind),
    ["approval"],
  );
});

test("a sound failure does not swallow the toast", async () => {
  const env = loadWatcher({ settings: {}, audioThrows: true });
  await flush();
  env.bell.testNotify();
  assert.equal(env.notifyMessages().length, 1);
  assert.equal(env.notifyMessages()[0].kind, "test");
});

test("re-ring count carries over a settings change", async () => {
  const timers = [];
  const w = loadWatcher({
    settings: { reRing: "3", reRingCount: 2 },
    timers,
  });
  await flush();
  await flush();
  w.advance(10000);
  w.body.appendChild(approvalCard());
  w.tick();
  assert.equal(w.notifyMessages().length, 1);
  timers.filter((t) => t.ms === 3 * 60000)[0].fn();
  assert.equal(w.notifyMessages().length, 2);
  // Changing the interval reschedules under the new terms, but the
  // one re-ring already spent stays spent: one more, not two.
  w.fireStorageChange({ reRing: "5", reRingCount: 2 });
  const fiveMin = () => timers.filter((t) => t.ms === 5 * 60000);
  assert.equal(fiveMin().length, 1);
  fiveMin()[0].fn();
  assert.equal(w.notifyMessages().length, 3);
  assert.equal(fiveMin().length, 1);
});

test("an identical second card does not refill the re-ring count", async () => {
  const timers = [];
  const w = loadWatcher({
    settings: { reRing: "3", reRingCount: 1 },
    timers,
  });
  await flush();
  await flush();
  w.advance(10000);
  w.body.appendChild(approvalCard());
  w.tick();
  timers.filter((t) => t.ms === 3 * 60000)[0].fn();
  assert.equal(w.notifyMessages().length, 2);
  // The identical second card rings for itself, but the re-ring
  // allowance for this wording is already spent.
  w.body.appendChild(approvalCard());
  w.tick();
  assert.equal(w.notifyMessages().length, 3);
  assert.equal(timers.filter((t) => t.ms === 3 * 60000).length, 1);
});

test("a question sharing an approval card's fingerprint re-rings as a question", async () => {
  // The fingerprint keeps only the first 200 characters, so a long
  // shared preamble makes an approval card and a later question card
  // collide on one entry. The question rings as a question first
  // time; its re-ring must follow the kind that rang last, not the
  // kind the entry was created with (real-machine, 2026-12-12).
  const timers = [];
  const w = loadWatcher({
    settings: { reRing: "3", reRingCount: 1 },
    timers,
  });
  await flush();
  await flush();
  w.advance(10000);
  const preamble = "説明".repeat(150);
  w.body.appendChild(
    el("div", {}, "", [
      el("div", {}, preamble + "実行を許可しますか？"),
      el("div", {}, "", [button("許可する"), button("許可しない")]),
    ]),
  );
  w.tick();
  assert.deepEqual(
    w.notifyMessages().map((m) => m.kind),
    ["approval"],
  );
  w.body.appendChild(
    el("div", {}, "", [
      el("div", {}, preamble + "どちらで進めますか？"),
      el("div", {}, "", [button("案Aで進める"), button("案Bで進める")]),
    ]),
  );
  w.tick();
  assert.deepEqual(
    w.notifyMessages().map((m) => m.kind),
    ["approval", "question"],
  );
  const reRings = timers.filter((t) => t.ms === 3 * 60000);
  reRings[reRings.length - 1].fn();
  assert.equal(w.notifyMessages().length, 3);
  assert.equal(w.notifyMessages()[2].kind, "question");
});

test("losing one of two identical questions keeps the re-ring allowance", async () => {
  const timers = [];
  const w = loadWatcher({
    settings: { reRing: "3", reRingCount: 2 },
    timers,
  });
  await flush();
  await flush();
  w.advance(10000);
  const first = questionCard();
  w.body.appendChild(first);
  w.tick();
  w.body.appendChild(questionCard());
  w.tick();
  assert.equal(w.notifyMessages().length, 2);
  // One card drops out of detection; the other still waits, so both
  // re-rings remain owed.
  first.remove();
  w.tick();
  const reRings = () => timers.filter((t) => t.ms === 3 * 60000);
  reRings()[reRings().length - 1].fn();
  assert.equal(w.notifyMessages().length, 3);
  reRings()[reRings().length - 1].fn();
  assert.equal(w.notifyMessages().length, 4);
  assert.deepEqual(
    w.notifyMessages().map((m) => m.kind),
    ["question", "question", "question", "question"],
  );
});

test("leftover cards at the navigation destination stay quiet", async () => {
  const w = loadWatcher();
  await flush();
  await flush();
  w.advance(30000); // load settle long over
  w.tick();
  // Opening another chat renders its leftover unanswered cards
  // (approval and question alike, 2026-12-12): the navigation
  // settle window absorbs them — no ring, no attention dot.
  w.navigate("/thread/bbb");
  w.body.appendChild(approvalCard());
  w.body.appendChild(questionCard());
  w.tickSmall();
  assert.equal(w.notifyMessages().length, 0);
  assert.equal(w.bell.isAttention(), false);
  // A later stage of the same history rendering stays quiet too.
  w.body.appendChild(realQuestionCard());
  w.tickSmall();
  assert.equal(w.notifyMessages().length, 0);
  // Once the window has passed, a genuinely new card rings.
  w.advance(30000);
  w.body.appendChild(
    el("div", {}, "", [
      el("div", {}, "移動後に来た新しい質問ですか？"),
      el("div", {}, "", [button("案Eで進める"), button("案Fで進める")]),
    ]),
  );
  w.tick();
  assert.deepEqual(
    w.notifyMessages().map((m) => m.kind),
    ["question"],
  );
  assert.equal(w.bell.isAttention(), true);
});

test("a leftover stage five seconds after navigation stays quiet", async () => {
  const w = loadWatcher();
  await flush();
  await flush();
  w.advance(30000); // load settle long over
  w.tick();
  // The destination history can take over three seconds to render
  // its first leftover stage (observed 2026-12-12): the navigation
  // window is the same six seconds as after load, so a stage
  // arriving five seconds in is still absorbed.
  w.navigate("/thread/bbb");
  w.tickSmall(); // sweep two seconds after navigating, no cards yet
  w.advance(1000);
  w.body.appendChild(approvalCard());
  w.tickSmall(); // sweep five seconds after navigating
  assert.equal(w.notifyMessages().length, 0);
  assert.equal(w.bell.isAttention(), false);
});

test("no pathname change, no navigation settle window", async () => {
  const w = loadWatcher();
  await flush();
  await flush();
  w.advance(30000);
  w.tick();
  // Same pathname (a query/hash change inside the chat looks like
  // this): a new card rings immediately, nothing is absorbed.
  w.navigate("/thread/aaa");
  w.body.appendChild(approvalCard());
  w.tickSmall();
  assert.deepEqual(
    w.notifyMessages().map((m) => m.kind),
    ["approval"],
  );
});

test("re-ring follows the remaining kind after a fingerprint collision", async () => {
  const timers = [];
  const w = loadWatcher({
    settings: { reRing: "3", reRingCount: 1 },
    timers,
  });
  await flush();
  await flush();
  w.advance(10000);
  const preamble = "説明".repeat(150);
  w.body.appendChild(
    el("div", {}, "", [
      el("div", {}, preamble + "実行を許可しますか？"),
      el("div", {}, "", [button("許可する"), button("許可しない")]),
    ]),
  );
  w.tick();
  const question = el("div", {}, "", [
    el("div", {}, preamble + "どちらで進めますか？"),
    el("div", {}, "", [button("案Aで進める"), button("案Bで進める")]),
  ]);
  w.body.appendChild(question);
  w.tick();
  assert.deepEqual(
    w.notifyMessages().map((m) => m.kind),
    ["approval", "question"],
  );
  // The question goes away; only the approval card remains under
  // the shared fingerprint, so the re-ring is an approval again.
  question.remove();
  w.tick();
  const reRings = timers.filter((t) => t.ms === 3 * 60000);
  reRings[reRings.length - 1].fn();
  assert.deepEqual(
    w.notifyMessages().map((m) => m.kind),
    ["approval", "question", "approval"],
  );
});

// ---- 1.3.9 notification category tag ----

test("category tag is off by default and absent from the body", async () => {
  const w = loadWatcher();
  await flush();
  await flush();
  assert.equal(w.bell.getSettings().categoryTag, false);
  w.advance(10000);
  w.body.appendChild(approvalCard());
  w.tick();
  w.bell.testNotify();
  assert.deepEqual(
    w.notifyMessages().map((m) => m.message),
    ["承認や確認が必要になっています。", "通知はこのように届きます。"],
  );
});

test("category tag appends the reserved string for each kind", async () => {
  const timers = [];
  const w = loadWatcher({
    settings: { categoryTag: true, thresholdMinutes: 1 },
    timers,
  });
  const badge = el("span", { "aria-label": "3 unread chats" });
  w.body.appendChild(badge);
  await flush();
  await flush();
  w.advance(10000);
  w.body.appendChild(approvalCard());
  w.tick();
  w.body.appendChild(questionCard());
  w.tick();
  badge.setAttribute("aria-label", "5 unread chats");
  w.tick();
  // The approval/question cards suppress the unread ring while
  // they are up; remove them so the background chat can ring.
  for (const child of [...w.body.children]) {
    if (child !== badge) child.remove();
  }
  w.tick();
  badge.setAttribute("aria-label", "6 unread chats");
  w.tick();
  fireSidechatGrace(timers);
  const spinner = el("div", { class: "animate-spin" });
  w.body.appendChild(spinner);
  for (let i = 0; i < 6; i++) w.tick();
  spinner.remove();
  w.tick();
  w.bell.testNotify();
  assert.deepEqual(
    w.notifyMessages().map((m) => [m.kind, m.message]),
    [
      ["approval", "承認や確認が必要になっています。 [musebell:approval]"],
      ["question", "選択肢への回答を待っています。 [musebell:question]"],
      [
        "sidechat",
        "別のチャットに新しい投稿が届いています。 [musebell:sidechat]",
      ],
      ["completion", "長い待機が終わりました。 [musebell:completion]"],
      ["test", "通知はこのように届きます。 [musebell:test]"],
    ],
  );
});

test("category tag marks a re-ring with :again", async () => {
  const timers = [];
  const w = loadWatcher({
    settings: { categoryTag: true, reRing: "3", reRingCount: 1 },
    timers,
  });
  await flush();
  await flush();
  w.advance(10000);
  w.body.appendChild(approvalCard());
  w.tick();
  w.body.appendChild(questionCard());
  w.tick();
  const reRings = timers.filter((t) => t.ms === 3 * 60000);
  assert.equal(reRings.length, 2);
  reRings.forEach((t) => t.fn());
  assert.deepEqual(
    w.notifyMessages().map((m) => m.message),
    [
      "承認や確認が必要になっています。 [musebell:approval]",
      "選択肢への回答を待っています。 [musebell:question]",
      "承認や確認が必要になっています。 [musebell:approval:again]",
      "選択肢への回答を待っています。 [musebell:question:again]",
    ],
  );
});

test("a broken stored categoryTag value falls back to off", async () => {
  const bad = loadWatcher({ settings: { categoryTag: "yes" } });
  await flush();
  assert.equal(bad.bell.getSettings().categoryTag, false);
  const on = loadWatcher({ settings: { categoryTag: true } });
  await flush();
  assert.equal(on.bell.getSettings().categoryTag, true);
});
