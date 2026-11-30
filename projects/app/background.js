'use strict';

// MuseBell-Duo service worker.
// Receives notify requests from content scripts and raises OS notifications.
// Clicking a notification focuses the Muse window/tab that sent it.

const notificationTabs = new Map();

// Only plain strings of bounded length ever reach a notification, whatever
// the sender put in the message.
function cleanText(value, fallback, max) {
  if (typeof value !== 'string') return fallback;
  return value.slice(0, max);
}

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (!msg || typeof msg !== 'object' || msg.type !== 'musebell-notify') return;
  // Messages are accepted only from this extension's own content scripts
  // running on muse.ai tabs.
  if (!sender.tab || typeof sender.tab.id !== 'number') return;
  if (typeof sender.url !== 'string' || !sender.url.startsWith('https://muse.ai/')) return;
  const id = `musebell-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  notificationTabs.set(id, { tabId: sender.tab.id, windowId: sender.tab.windowId });
  chrome.notifications.create(id, {
    type: 'basic',
    iconUrl: 'icons/icon128.png',
    title: cleanText(msg.title, 'MuseBell-Duo', 120),
    message: cleanText(msg.message, '', 240),
    priority: 2,
    requireInteraction: msg.kind === 'approval',
  });
});

chrome.notifications.onClicked.addListener((id) => {
  const target = notificationTabs.get(id);
  chrome.notifications.clear(id);
  notificationTabs.delete(id);
  if (!target) return;
  if (typeof target.windowId === 'number') {
    chrome.windows.update(target.windowId, { focused: true }).catch(() => {});
  }
  if (typeof target.tabId === 'number') {
    chrome.tabs.update(target.tabId, { active: true }).catch(() => {});
  }
});

chrome.notifications.onClosed.addListener((id) => {
  notificationTabs.delete(id);
});
