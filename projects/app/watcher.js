"use strict";

// MuseBell-Duo watcher (content script).
// Watches the Muse page (muse.ai, including its installed PWA window) for:
//   1. moments that need the user: approval / input dialogs appearing
//   2. a long-running reply finishing (busy time >= the configured threshold)
//   3. unread activity appearing in the chat list (background chats)
// and rings a bell: a sound and/or an OS notification, per the settings.
// Everything runs locally; nothing is sent anywhere.

(() => {
  const STORAGE_KEY = "musebell.settings.v1";

  const DEFAULT_SETTINGS = {
    events: { approval: true, completion: true, sidechat: true },
    thresholdMinutes: 3,
    delivery: "both", // 'sound' | 'toast' | 'both'
  };

  const STRINGS = {
    ja: {
      approvalTitle: "Muse が入力を待っています",
      approvalMessage: "承認や確認が必要な表示が出ています。",
      completionTitle: "Muse の応答が完了しました",
      completionMessage: "長い処理が終わり、次のコメントが出ました。",
      sidechatTitle: "別のチャットに動きがあります",
      sidechatMessage: "別のチャットに新しい結果が届いています。",
      testTitle: "MuseBell-Duo 通知テスト",
      testMessage: "通知はこのように届きます。",
    },
    en: {
      approvalTitle: "Muse is waiting for your input",
      approvalMessage: "An approval or confirmation prompt is showing.",
      completionTitle: "Muse finished replying",
      completionMessage: "A long-running reply has completed.",
      sidechatTitle: "Activity in a background chat",
      sidechatMessage: "A new result arrived in another chat.",
      testTitle: "MuseBell-Duo test",
      testMessage: "This is how a notification looks.",
    },
  };
  const lang = (navigator.language || "en").toLowerCase().startsWith("ja")
    ? "ja"
    : "en";
  const t = STRINGS[lang];

  let settings = structuredClone(DEFAULT_SETTINGS);

  function mergeSettings(raw) {
    if (!raw || typeof raw !== "object")
      return structuredClone(DEFAULT_SETTINGS);
    return {
      events: { ...DEFAULT_SETTINGS.events, ...(raw.events || {}) },
      thresholdMinutes:
        Number.isFinite(raw.thresholdMinutes) && raw.thresholdMinutes > 0
          ? raw.thresholdMinutes
          : DEFAULT_SETTINGS.thresholdMinutes,
      delivery: ["sound", "toast", "both"].includes(raw.delivery)
        ? raw.delivery
        : DEFAULT_SETTINGS.delivery,
    };
  }

  const settingsReady = new Promise((resolve) => {
    chrome.storage.local.get(STORAGE_KEY, (items) => {
      settings = mergeSettings(items ? items[STORAGE_KEY] : undefined);
      resolve(settings);
    });
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes[STORAGE_KEY]) {
      settings = mergeSettings(changes[STORAGE_KEY].newValue);
    }
  });

  // ---- Sound (a small generated bell; no audio files) ----
  let audioCtx = null;
  function ensureAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === "suspended")
      audioCtx.resume().catch(() => {});
    return audioCtx;
  }
  window.addEventListener("pointerdown", ensureAudio, { passive: true });
  window.addEventListener("keydown", ensureAudio);

  function ring() {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Two strikes of a small bell: fundamental + a higher partial, quick decay.
    [
      [1318.5, 0.22],
      [1975.5, 0.1],
    ].forEach(([freq, gain], i) => {
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const start = now + i * 0.001;
      amp.gain.setValueAtTime(0.0001, start);
      amp.gain.exponentialRampToValueAtTime(gain, start + 0.012);
      amp.gain.exponentialRampToValueAtTime(0.0001, start + 0.9);
      osc.connect(amp).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 1);
    });
    // A second, softer strike a moment later, like a call bell pressed twice.
    setTimeout(() => {
      if (!audioCtx) return;
      const ctx2 = audioCtx;
      const start2 = ctx2.currentTime;
      const osc = ctx2.createOscillator();
      const amp = ctx2.createGain();
      osc.type = "sine";
      osc.frequency.value = 1318.5;
      amp.gain.setValueAtTime(0.0001, start2);
      amp.gain.exponentialRampToValueAtTime(0.12, start2 + 0.012);
      amp.gain.exponentialRampToValueAtTime(0.0001, start2 + 0.7);
      osc.connect(amp).connect(ctx2.destination);
      osc.start(start2);
      osc.stop(start2 + 0.8);
    }, 180);
  }

  // ---- Notify ----
  function notify(kind, title, message) {
    if (settings.delivery === "sound" || settings.delivery === "both") ring();
    if (settings.delivery === "toast" || settings.delivery === "both") {
      chrome.runtime
        .sendMessage({ type: "musebell-notify", kind, title, message })
        .catch(() => {});
    }
  }

  // Attention state: the ball is on the user's side (an approval/input
  // dialog is showing). The Duo badge dot carries this state: hollow ring
  // while idle, filled and slowly pulsing while attention is needed, so a
  // permanently lit dot never cries wolf.
  let attention = false;
  function setAttention(active) {
    if (attention === active) return;
    attention = active;
    window.dispatchEvent(
      new CustomEvent("musebell:attention", { detail: { active } }),
    );
    chrome.runtime
      .sendMessage({ type: "musebell-attention", active })
      .catch(() => {});
  }

  // Shared handle for panel.js
  window.MuseBell = {
    isAttention: () => attention,
    ready: settingsReady,
    getSettings: () => settings,
    storageKey: STORAGE_KEY,
    defaults: DEFAULT_SETTINGS,
    strings: t,
    testNotify: () => notify("test", t.testTitle, t.testMessage),
  };

  // ---- Detection helpers ----
  const BUSY_SELECTORS = [
    'button[aria-label*="Stop" i]',
    'button[aria-label*="停止"]',
    '[aria-busy="true"]',
    '[data-testid*="spinner" i]',
    '[data-testid*="stop" i]',
    ".animate-spin",
  ];
  const APPROVE_WORDS = [
    "allow",
    "approve",
    "accept",
    "confirm",
    "yes",
    "許可",
    "承認",
    "確認",
    "はい",
    "実行",
  ];
  const DENY_WORDS = [
    "deny",
    "reject",
    "cancel",
    "no",
    "拒否",
    "キャンセル",
    "いいえ",
    "中止",
  ];

  function isVisible(el) {
    if (!el || !(el instanceof Element)) return false;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return false;
    const style = getComputedStyle(el);
    return style.display !== "none" && style.visibility !== "hidden";
  }

  function isBusy() {
    for (const sel of BUSY_SELECTORS) {
      const els = document.querySelectorAll(sel);
      for (const el of els) {
        if (isVisible(el)) return true;
      }
    }
    return false;
  }

  function buttonLabel(btn) {
    return (btn.textContent || "").trim().toLowerCase();
  }

  function looksLikeApprovalDialog(el) {
    const buttons = el.querySelectorAll("button");
    if (buttons.length < 1) return false;
    let hasApprove = false;
    let hasDeny = false;
    buttons.forEach((b) => {
      const label = buttonLabel(b);
      if (APPROVE_WORDS.some((w) => label === w || label.startsWith(w)))
        hasApprove = true;
      if (DENY_WORDS.some((w) => label === w || label.startsWith(w)))
        hasDeny = true;
    });
    // A modal that pairs an affirmative action with a way out is treated as
    // "needs the user". A lone affirmative button in a dialog counts too:
    // on Muse, input prompts (codes, confirmations) can be single-action.
    const role = el.getAttribute("role");
    if (hasApprove && hasDeny) return true;
    if (
      hasApprove &&
      (role === "alertdialog" || el.getAttribute("aria-modal") === "true")
    )
      return true;
    return false;
  }

  function findApprovalDialogs() {
    const found = [];
    const candidates = document.querySelectorAll(
      '[role="alertdialog"], [role="dialog"], [aria-modal="true"]',
    );
    candidates.forEach((el) => {
      if (isVisible(el) && looksLikeApprovalDialog(el)) found.push(el);
    });
    return found;
  }

  function unreadCount() {
    let total = 0;
    const labelled = document.querySelectorAll(
      '[aria-label*="unread" i], [aria-label*="未読"]',
    );
    labelled.forEach((el) => {
      if (!isVisible(el)) return;
      const m = (el.getAttribute("aria-label") || "").match(/(\d+)/);
      total += m ? parseInt(m[1], 10) : 1;
    });
    return total;
  }

  // ---- Watch loop ----
  let busySince = null;
  let lastUnread = null;
  const seenDialogs = new Map(); // fingerprint -> element

  function fingerprint(el) {
    const text = (el.textContent || "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 200);
    return text;
  }

  function sweep() {
    // Completion: busy -> idle after at least the threshold.
    const busy = isBusy();
    const now = Date.now();
    if (busy) {
      if (busySince === null) busySince = now;
    } else if (busySince !== null) {
      const elapsedMin = (now - busySince) / 60000;
      busySince = null;
      if (
        settings.events.completion &&
        elapsedMin >= settings.thresholdMinutes
      ) {
        notify("completion", t.completionTitle, t.completionMessage);
      }
    }

    // Approval / input dialogs.
    const dialogs = findApprovalDialogs();
    setAttention(dialogs.length > 0);
    const currentKeys = new Set();
    dialogs.forEach((el) => {
      const key = fingerprint(el);
      currentKeys.add(key);
      if (!seenDialogs.has(key)) {
        seenDialogs.set(key, el);
        if (settings.events.approval) {
          notify("approval", t.approvalTitle, t.approvalMessage);
        }
      }
    });
    for (const key of [...seenDialogs.keys()]) {
      if (!currentKeys.has(key)) seenDialogs.delete(key);
    }

    // Background chat unread activity. The first sweep only sets a baseline.
    const unread = unreadCount();
    if (lastUnread === null) {
      lastUnread = unread;
    } else if (unread > lastUnread) {
      if (settings.events.sidechat) {
        notify("sidechat", t.sidechatTitle, t.sidechatMessage);
      }
      lastUnread = unread;
    } else if (unread < lastUnread) {
      lastUnread = unread;
    }
  }

  let sweepTimer = null;
  function scheduleSweep() {
    if (sweepTimer !== null) return;
    sweepTimer = window.setTimeout(() => {
      sweepTimer = null;
      sweep();
    }, 300);
  }

  settingsReady.then(() => {
    sweep();
    const observer = new MutationObserver(scheduleSweep);
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["aria-busy", "aria-label", "class", "role"],
    });
    window.setInterval(sweep, 2000);
  });
})();
