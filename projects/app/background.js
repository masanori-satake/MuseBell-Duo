'use strict';

// MuseBell-Duo service worker.
// Receives notify requests from content scripts and raises OS notifications.
// Clicking a notification focuses the Muse window/tab that sent it.

const notificationTabs = new Map();

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (!msg || msg.type !== 'musebell-notify') return;
  const id = `musebell-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  if (sender.tab) {
    notificationTabs.set(id, { tabId: sender.tab.id, windowId: sender.tab.windowId });
  }
  chrome.notifications.create(id, {
    type: 'basic',
    iconUrl: 'icons/icon128.png',
    title: msg.title || 'MuseBell-Duo',
    message: msg.message || '',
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
