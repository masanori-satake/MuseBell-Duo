"use strict";

// MuseBell-Duo service worker.
// Receives notify requests from content scripts and raises OS notifications.
// Clicking a notification focuses the Muse window/tab that sent it.

const notificationTabs = new Map();

// One toast per tab and kind: re-rings reuse the same notification
// id, so the new toast replaces the previous one instead of stacking
// close buttons on screen. Unknown kinds fall back to a shared id.
const NOTIFY_KINDS = ["approval", "question", "completion", "sidechat", "test"];

// Only plain strings of bounded length ever reach a notification, whatever
// the sender put in the message.
function cleanText(value, fallback, max) {
  if (typeof value !== "string") return fallback;
  return value.slice(0, max);
}

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (!msg || typeof msg !== "object" || msg.type !== "musebell-notify") return;
  // Messages are accepted only from this extension's own content scripts
  // running on muse.ai tabs.
  if (!sender.tab || typeof sender.tab.id !== "number") return;
  if (
    typeof sender.url !== "string" ||
    !sender.url.startsWith("https://muse.ai/")
  )
    return;
  const kind = NOTIFY_KINDS.includes(msg.kind) ? msg.kind : "notice";
  const id = `musebell-${sender.tab.id}-${kind}`;
  notificationTabs.set(id, {
    tabId: sender.tab.id,
    windowId: sender.tab.windowId,
  });
  chrome.notifications
    .create(id, {
      type: "basic",
      iconUrl: "icons/icon128.png",
      title: cleanText(msg.title, "MuseBell-Duo", 120),
      message: cleanText(msg.message, "", 240),
      priority: 2,
      requireInteraction: kind === "approval",
    })
    .catch(() => {});
});

// The toolbar icon mirrors the attention state per tab: the Duo badge is a
// hollow ring while idle and filled coral while the user is needed. (The
// slow pulse lives on the in-page floating button; a static icon cannot
// blink, and the PWA window has no toolbar anyway.)
const ICON_PATHS = {
  idle: {
    16: "icons/icon16.png",
    32: "icons/icon32.png",
    48: "icons/icon48.png",
    128: "icons/icon128.png",
  },
  alert: {
    16: "icons/icon-alert16.png",
    32: "icons/icon-alert32.png",
    48: "icons/icon-alert48.png",
    128: "icons/icon-alert128.png",
  },
};

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (!msg || typeof msg !== "object" || msg.type !== "musebell-attention")
    return;
  if (!sender.tab || typeof sender.tab.id !== "number") return;
  if (
    typeof sender.url !== "string" ||
    !sender.url.startsWith("https://muse.ai/")
  )
    return;
  chrome.action
    .setIcon({
      tabId: sender.tab.id,
      path: msg.active ? ICON_PATHS.alert : ICON_PATHS.idle,
    })
    .catch(() => {});
});

chrome.notifications.onClicked.addListener((id) => {
  const target = notificationTabs.get(id);
  chrome.notifications.clear(id);
  notificationTabs.delete(id);
  if (!target) return;
  if (typeof target.windowId === "number") {
    chrome.windows.update(target.windowId, { focused: true }).catch(() => {});
  }
  if (typeof target.tabId === "number") {
    chrome.tabs.update(target.tabId, { active: true }).catch(() => {});
  }
});

chrome.notifications.onClosed.addListener((id) => {
  notificationTabs.delete(id);
});
