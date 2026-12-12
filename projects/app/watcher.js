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
    ringCount: 1, // times the sound rings (the toast is sent once)
    volume: 100, // ring volume 0-100; 100 is the original loudness
    // While the tab is hidden or the window inactive, ring louder
    // (capped) so the call carries to wherever the user went.
    // Whisper mode overrides this: quiet intent wins.
    awayBoost: true,
    // Append a language-independent category tag (e.g.
    // "[musebell:approval]") to the notification body, so a tool
    // the user runs themselves can tell notifications apart by
    // kind without depending on the display language or wording.
    // Off by default; the extension itself sends nothing anywhere.
    categoryTag: false,
    reRing: "5", // re-ring while approval unanswered: 'off' | '3' | '5' | '10' (minutes)
    reRingCount: 1, // how many re-rings at most
    enterGuard: "off", // send key: 'off' | 'ctrl' | 'alt' | 'meta'
    seasonPreview: "auto", // 'auto' (calendar) or a season id, to try one anytime
    // Whisper mode: while on, the ring is softer and the panel
    // answers with light (an edge glow) instead. `on` is the state
    // (a switch the user flips anytime); the schedules only nudge
    // the switch at the window boundaries, and `auto` remembers
    // that a schedule was the one who did it. Two named windows,
    // each with its own weekdays (0 = Sunday): bedtime （おやすみ）
    // and focus （集中）. Either window being active counts.
    whisper: {
      on: false,
      auto: false,
      bedtime: {
        enabled: false,
        start: "22:00",
        end: "07:00",
        days: [0, 1, 2, 3, 4, 5, 6],
      },
      focus: {
        enabled: false,
        start: "09:00",
        end: "17:00",
        days: [1, 2, 3, 4, 5],
      },
    },
  };

  const STRINGS = {
    ja: {
      approvalTitle: "Muse が入力を待っています",
      approvalMessage: "承認や確認が必要になっています。",
      questionTitle: "Muse が質問しています",
      questionMessage: "選択肢への回答を待っています。",
      completionTitle: "Museからの投稿がありました",
      completionMessage: "長い待機が終わりました。",
      sidechatTitle: "別のチャットに動きがあります",
      sidechatMessage: "別のチャットに新しい投稿が届いています。",
      testTitle: "MuseBell-Duo 通知テスト",
      testMessage: "通知はこのように届きます。",
    },
    en: {
      approvalTitle: "Muse is waiting for your input",
      approvalMessage: "An approval or confirmation prompt is showing.",
      questionTitle: "Muse has a question",
      questionMessage: "It is waiting for you to pick an option.",
      completionTitle: "New post from Claude",
      completionMessage: "A long-running reply has completed.",
      sidechatTitle: "Activity in a background chat",
      sidechatMessage: "A new post arrived in another chat.",
      testTitle: "MuseBell-Duo test",
      testMessage: "This is how a notification looks.",
    },
  };
  const lang = (navigator.language || "en").toLowerCase().startsWith("ja")
    ? "ja"
    : "en";
  const t = STRINGS[lang];

  let settings = structuredClone(DEFAULT_SETTINGS);

  function mergeWhisperSlot(raw, def) {
    if (!raw || typeof raw !== "object") return { ...def, days: [...def.days] };
    const ok = (v) => {
      const m = /^(\d{2}):(\d{2})$/.exec(v || "");
      return m && Number(m[1]) <= 23 && Number(m[2]) <= 59 ? v : null;
    };
    const days = Array.isArray(raw.days)
      ? [
          ...new Set(
            raw.days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6),
          ),
        ]
      : [...def.days];
    return {
      enabled: !!raw.enabled,
      start: ok(raw.start) || def.start,
      end: ok(raw.end) || def.end,
      days,
    };
  }

  function mergeWhisper(raw) {
    const d = DEFAULT_SETTINGS.whisper;
    if (!raw || typeof raw !== "object") return structuredClone(d);
    // Settings from before the two windows carried a single
    // schedule (enabled + start/end) at the top level; that was
    // the night window, so it becomes bedtime, every day.
    const legacy =
      !raw.bedtime && ("enabled" in raw || "start" in raw || "end" in raw)
        ? {
            enabled: raw.enabled,
            start: raw.start,
            end: raw.end,
            days: d.bedtime.days,
          }
        : raw.bedtime;
    return {
      on: !!raw.on,
      auto: !!raw.auto,
      bedtime: mergeWhisperSlot(legacy, d.bedtime),
      focus: mergeWhisperSlot(raw.focus, d.focus),
    };
  }

  // One schedule window (22:00 -> 07:00 may cross midnight). The
  // weekday belongs to the day the window starts: a Friday-night
  // window still covers Saturday morning.
  function inWhisperSlot(slot, date) {
    if (!slot || !slot.enabled) return false;
    const toMin = (s) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
    const now = date.getHours() * 60 + date.getMinutes();
    const start = toMin(slot.start);
    const end = toMin(slot.end);
    if (start === end) return false;
    const day = date.getDay();
    if (start < end)
      return slot.days.includes(day) && now >= start && now < end;
    if (now >= start) return slot.days.includes(day);
    if (now < end) return slot.days.includes((day + 6) % 7);
    return false;
  }

  function inWhisperWindow(date = new Date()) {
    const w = settings.whisper;
    if (!w) return false;
    return inWhisperSlot(w.bedtime, date) || inWhisperSlot(w.focus, date);
  }

  // The state machine the user settled: the switch is the state, and
  // the schedule nudges it only at the window boundaries. Entering
  // the window turns an OFF switch ON (marked auto); leaving turns it
  // back OFF only if the schedule was the one who turned it on. A
  // manual flip in between clears the mark, so the user's will wins
  // for the rest of the window. Returns the next { on, auto } or null.
  function whisperStep(state, wasIn, isIn) {
    if (wasIn === null || wasIn !== isIn) {
      if (isIn && !state.on) return { on: true, auto: true };
      if (!isIn && state.on && state.auto) return { on: false, auto: false };
    }
    return null;
  }

  let whisperWasIn = null;
  let whisperAnnounced = null;
  function refreshWhisper() {
    if (!settingsLoaded) return;
    const isIn = inWhisperWindow();
    const step = whisperStep(settings.whisper, whisperWasIn, isIn);
    whisperWasIn = isIn;
    if (step) {
      settings = { ...settings, whisper: { ...settings.whisper, ...step } };
      try {
        chrome.storage.local.set({ [STORAGE_KEY]: settings });
      } catch {
        // Orphaned watcher after an extension reload: stay quiet.
      }
    }
    const on = !!settings.whisper.on;
    if (whisperAnnounced !== on) {
      whisperAnnounced = on;
      window.dispatchEvent(
        new CustomEvent("musebell:whisper", { detail: { on } }),
      );
    }
  }

  function isWhisperActive() {
    return !!(settings.whisper && settings.whisper.on);
  }

  function mergeSettings(raw) {
    if (!raw || typeof raw !== "object")
      return structuredClone(DEFAULT_SETTINGS);
    const rawEvents =
      raw.events && typeof raw.events === "object" ? raw.events : {};
    const eventOn = (name) =>
      typeof rawEvents[name] === "boolean"
        ? rawEvents[name]
        : DEFAULT_SETTINGS.events[name];
    return {
      events: {
        approval: eventOn("approval"),
        completion: eventOn("completion"),
        sidechat: eventOn("sidechat"),
      },
      // Whole minutes, 1-120: a stray extra digit (30000) must not
      // be able to disable completion alerts silently, and a stray
      // fraction must not make every reply "long".
      thresholdMinutes:
        Number.isFinite(raw.thresholdMinutes) && raw.thresholdMinutes > 0
          ? Math.min(120, Math.max(1, Math.round(raw.thresholdMinutes)))
          : DEFAULT_SETTINGS.thresholdMinutes,
      delivery: ["sound", "toast", "both"].includes(raw.delivery)
        ? raw.delivery
        : DEFAULT_SETTINGS.delivery,
      ringCount: [1, 2, 3].includes(raw.ringCount)
        ? raw.ringCount
        : DEFAULT_SETTINGS.ringCount,
      volume: Number.isFinite(raw.volume)
        ? Math.min(100, Math.max(0, Math.round(raw.volume)))
        : DEFAULT_SETTINGS.volume,
      awayBoost:
        typeof raw.awayBoost === "boolean"
          ? raw.awayBoost
          : DEFAULT_SETTINGS.awayBoost,
      categoryTag:
        typeof raw.categoryTag === "boolean"
          ? raw.categoryTag
          : DEFAULT_SETTINGS.categoryTag,
      reRing: ["off", "3", "5", "10"].includes(raw.reRing)
        ? raw.reRing
        : DEFAULT_SETTINGS.reRing,
      reRingCount: [1, 2, 3].includes(raw.reRingCount)
        ? raw.reRingCount
        : DEFAULT_SETTINGS.reRingCount,
      enterGuard: ["ctrl", "alt", "meta"].includes(raw.enterGuard)
        ? raw.enterGuard
        : "off",
      seasonPreview:
        raw.seasonPreview === "auto" ||
        (globalThis.MuseBellSeasons &&
          globalThis.MuseBellSeasons.seasonById(raw.seasonPreview))
          ? raw.seasonPreview
          : "auto",
      whisper: mergeWhisper(raw.whisper),
    };
  }

  let settingsLoaded = false;
  const settingsReady = new Promise((resolve) => {
    chrome.storage.local.get(STORAGE_KEY, (items) => {
      settings = mergeSettings(items ? items[STORAGE_KEY] : undefined);
      settingsLoaded = true;
      resolve(settings);
    });
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes[STORAGE_KEY]) {
      const prev = settings;
      settings = mergeSettings(changes[STORAGE_KEY].newValue);
      refreshSeason();
      refreshWhisper();
      // Pending re-rings must never fire under a superseded setting:
      // if the re-ring terms changed, drop them and restart the
      // schedule for dialogs still waiting, under the new terms.
      // Unrelated saves (whisper flips and the like) leave them be.
      if (
        prev.reRing !== settings.reRing ||
        prev.reRingCount !== settings.reRingCount ||
        prev.events.approval !== settings.events.approval
      ) {
        cancelAllReRings();
        for (const [key, entry] of dialogState)
          if (entry.attention > 0) scheduleReRings(key);
      }
    }
  });

  // ---- Sound (a small generated bell; no audio files) ----
  let gainScale = 1; // < 1 while whisper mode softens a ring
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

  // ---- Seasons (costume + melody; data in seasons.js) ----
  // The panel dresses the floating button for the active season; the
  // season follows the calendar, or the preview picked in the settings
  // panel so any season can be tried without touching the clock.
  function currentSeason() {
    const seasons = globalThis.MuseBellSeasons;
    if (!seasons) return null;
    if (settings.seasonPreview !== "auto")
      return seasons.seasonById(settings.seasonPreview);
    return seasons.seasonFor(new Date(), lang);
  }

  let seasonId = null;
  let seasonKnown = false;
  function refreshSeason() {
    const season = currentSeason();
    const id = season ? season.id : null;
    if (seasonKnown && id === seasonId) return;
    seasonKnown = true;
    seasonId = id;
    window.dispatchEvent(
      new CustomEvent("musebell:season", { detail: { id } }),
    );
  }

  function playTone(ctx, freq, start, dur, gain, partial) {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    // Volume 0 must stay silent without breaking the ramp (an
    // exponential ramp cannot target 0).
    const g = Math.max(0.0002, gain * gainScale);
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(g, start + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.05);
    if (partial) {
      const osc2 = ctx.createOscillator();
      const amp2 = ctx.createGain();
      osc2.type = "sine";
      osc2.frequency.value = freq * 1.498;
      amp2.gain.setValueAtTime(0.0001, start);
      amp2.gain.exponentialRampToValueAtTime(g * 0.45, start + 0.012);
      amp2.gain.exponentialRampToValueAtTime(0.0001, start + dur * 0.8);
      osc2.connect(amp2).connect(ctx.destination);
      osc2.start(start);
      osc2.stop(start + dur);
    }
  }

  // A temple-bell voice: a low fundamental alone is inaudible on small
  // laptop speakers (verified on a Chromebook), so the toll carries the
  // bright inharmonic partials of a real bell strike — those are what
  // the ear actually notices.
  const TEMPLE_PARTIALS = [
    [1, 1, 1],
    [2.02, 0.57, 0.71],
    [2.74, 0.43, 0.48],
    [3.76, 0.3, 0.31],
    [5.4, 0.18, 0.19],
  ];
  function playTempleTone(ctx, freq, start, dur, gain) {
    for (const [ratio, g, d] of TEMPLE_PARTIALS) {
      playTone(ctx, freq * ratio, start, dur * d, gain * g, false);
    }
  }

  // Ring patterns per event kind. The season melody keeps its timbre;
  // only the shape changes, so the ear can tell what happened without
  // looking: approval rings the melody as written, a question plays
  // it slower and ends on a rising tail (it asks you to think), a
  // completion is short, and background-chat activity is one soft
  // note. Unknown kinds ring as approval, never quieter by accident.
  function patternFor(kind, melody) {
    const notes = melody && Array.isArray(melody.notes) ? melody.notes : [];
    switch (kind) {
      case "question": {
        const last = notes.length ? notes[notes.length - 1][0] : 72;
        return {
          notes: [...notes, [last + 4, 0.5], [last + 7, 1]],
          tempoScale: 1.25,
          gainScale: 1,
        };
      }
      case "completion":
        return {
          notes: notes.slice(0, Math.max(2, Math.ceil(notes.length / 2))),
          tempoScale: 0.9,
          gainScale: 1,
        };
      case "sidechat":
        return { notes: notes.slice(0, 1), tempoScale: 1, gainScale: 0.6 };
      default:
        return { notes: [...notes], tempoScale: 1, gainScale: 1 };
    }
  }

  // The default (non-season) bell, shaped the same way: approval is
  // the familiar double strike, a question rises through three
  // strikes, completion is one strike, background activity one soft.
  function strikesFor(kind) {
    switch (kind) {
      case "question":
        return [
          [1318.5, 0.2, 0],
          [1567.98, 0.2, 220],
          [1975.5, 0.22, 440],
        ];
      case "completion":
        return [[1567.98, 0.2, 0]];
      case "sidechat":
        return [[1318.5, 0.1, 0]];
      default:
        return [
          [1318.5, 0.22, 0],
          [1318.5, 0.12, 180],
        ];
    }
  }

  // How loud this ring is, as a scale on the original loudness.
  // The volume setting is the base; away boost multiplies it while
  // the user is not looking, capped so it cannot blast; whisper
  // mode wins over both, because quiet was the user's intent.
  const AWAY_BOOST_FACTOR = 1.6;
  const MAX_GAIN_SCALE = 1.5;
  function gainScaleFor({ volume, awayBoost, whisper, away }) {
    const base = Math.min(100, Math.max(0, volume)) / 100;
    if (whisper) return base * 0.25;
    if (awayBoost && away)
      return Math.min(MAX_GAIN_SCALE, base * AWAY_BOOST_FACTOR);
    return base;
  }

  function isAway() {
    if (document.visibilityState === "hidden") return true;
    return typeof document.hasFocus === "function" && !document.hasFocus();
  }

  function playMelody(ctx, melody, pattern) {
    const tempo = melody.tempo * pattern.tempoScale;
    const startAt = ctx.currentTime + 0.03;
    let at = startAt;
    let lastDur = 0;
    for (const [midi, beats] of pattern.notes) {
      const freq = 440 * Math.pow(2, (midi - 69) / 12);
      const dur = Math.max(0.5, beats * tempo * 2.2);
      const gain =
        (melody.temple ? 0.3 : melody.pluck ? 0.16 : 0.19) * pattern.gainScale;
      if (melody.temple) playTempleTone(ctx, freq, at, dur, gain);
      else playTone(ctx, freq, at, dur, gain, !!melody.bell);
      at += beats * tempo;
      lastDur = dur;
    }
    return at - startAt + lastDur;
  }

  function playRingSound(kind) {
    // Whisper mode: the ring is softer (the strike partials stay, so
    // it remains noticeable) and the panel answers with light.
    const whisper = isWhisperActive();
    gainScale = gainScaleFor({
      volume: settings.volume,
      awayBoost: settings.awayBoost,
      whisper,
      away: isAway(),
    });
    // The panel floats a small heart on ring in heart seasons, and
    // glows at the edges in whisper mode.
    window.dispatchEvent(
      new CustomEvent("musebell:rang", { detail: { whisper, kind } }),
    );
    const ctx = ensureAudio();
    if (!ctx) return;
    const season = currentSeason();
    if (season && season.melody) {
      return playMelody(ctx, season.melody, patternFor(kind, season.melody));
    }
    const scale = gainScale;
    let lastEnd = 0;
    for (const [freq, gain, delayMs] of strikesFor(kind)) {
      const strike = () => {
        if (!audioCtx) return;
        const start = audioCtx.currentTime;
        // Fundamental + a higher partial, quick decay.
        [
          [freq, gain],
          [freq * 1.5, gain * 0.45],
        ].forEach(([f, g]) => {
          const osc = audioCtx.createOscillator();
          const amp = audioCtx.createGain();
          osc.type = "sine";
          osc.frequency.value = f;
          amp.gain.setValueAtTime(0.0001, start);
          amp.gain.exponentialRampToValueAtTime(
            Math.max(0.0002, g * scale),
            start + 0.012,
          );
          amp.gain.exponentialRampToValueAtTime(0.0001, start + 0.9);
          osc.connect(amp).connect(audioCtx.destination);
          osc.start(start);
          osc.stop(start + 1);
        });
      };
      if (delayMs === 0) strike();
      else setTimeout(strike, delayMs);
      lastEnd = Math.max(lastEnd, delayMs / 1000 + 0.9);
    }
    return lastEnd;
  }

  // Ring count: a single ring is easy to miss, so the sound (never
  // the toast) may repeat a few seconds apart. The repeats stop as
  // soon as the user is back: any key or click in the window, the
  // attention state clearing, or a newer ring replacing this one.
  const RING_GAP_MS = 900;
  let repeatTimers = [];
  let ringGeneration = 0;
  function cancelRingRepeats() {
    ringGeneration += 1;
    for (const id of repeatTimers) window.clearTimeout(id);
    repeatTimers = [];
  }
  function ring(kind) {
    cancelRingRepeats();
    const count = settings.ringCount;
    let left = Number.isFinite(count) ? count - 1 : 0;
    const gen = ringGeneration;
    const step = () => {
      // Repeats wait until the previous ring has actually finished
      // (a temple bell tolls for seconds) plus a breath of silence.
      const durSec = playRingSound(kind) || 1;
      if (left <= 0) return;
      left -= 1;
      const id = window.setTimeout(
        () => {
          if (gen !== ringGeneration) return;
          step();
        },
        durSec * 1000 + RING_GAP_MS,
      );
      repeatTimers.push(id);
    };
    step();
  }
  document.addEventListener("pointerdown", cancelRingRepeats, true);
  document.addEventListener("keydown", cancelRingRepeats, true);

  // After the extension is reloaded or updated, content scripts still
  // running in an open page are orphaned: chrome.* calls then throw
  // synchronously ("Extension context invalidated") instead of returning
  // a rejected promise, and a throw mid-sweep would abort the rest of
  // that sweep. Route every runtime message through this guard so an
  // orphaned watcher degrades quietly until the page is reloaded.
  function safeSend(message) {
    try {
      chrome.runtime.sendMessage(message).catch(() => {});
    } catch {
      // Orphaned script: stay quiet.
    }
  }

  // ---- Notify ----
  // Reserved category tags, appended to the notification body when
  // the categoryTag setting is on. These strings are a public
  // promise (documented in the README): tools watching OS
  // notifications match on them, so they never change with the
  // display language or wording. New kinds, if any, are added in
  // the same shape; a re-ring appends ":again" before the bracket.
  function categoryTagFor(kind, again) {
    return `[musebell:${kind}${again ? ":again" : ""}]`;
  }

  function notify(kind, title, message, again = false) {
    // Sound and toast are independent: an audio failure (a broken
    // AudioContext, a bad season melody) must not swallow the toast.
    if (settings.delivery === "sound" || settings.delivery === "both") {
      try {
        ring(kind);
      } catch {
        // The toast below still goes out.
      }
    }
    if (settings.delivery === "toast" || settings.delivery === "both") {
      const body = settings.categoryTag
        ? `${message} ${categoryTagFor(kind, again)}`
        : message;
      safeSend({ type: "musebell-notify", kind, title, message: body });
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
    if (!active) cancelRingRepeats();
    window.dispatchEvent(
      new CustomEvent("musebell:attention", { detail: { active } }),
    );
    safeSend({ type: "musebell-attention", active });
  }

  // Armed state: a busy period has passed the threshold, so a ring is now
  // promised when it ends. The floating button's dot shows this as a
  // slowly blinking amber fill inside its white ring: "I am standing
  // guard — you can look away, I will call you when this finishes."
  let armed = false;
  function setArmed(active) {
    if (armed === active) return;
    armed = active;
    window.dispatchEvent(
      new CustomEvent("musebell:armed", { detail: { active } }),
    );
  }

  // Shared handle for panel.js
  window.MuseBell = {
    isAttention: () => attention,
    isArmed: () => armed,
    ready: settingsReady,
    getSettings: () => settings,
    getSeasonId: () => {
      const season = currentSeason();
      return season ? season.id : null;
    },
    seasons: globalThis.MuseBellSeasons || null,
    isWhisperActive: () => isWhisperActive(),
    inWhisperWindow: (d) => inWhisperWindow(d),
    whisperStep: (s, wasIn, isIn) => whisperStep(s, wasIn, isIn),
    patternFor: (kind, melody) => patternFor(kind, melody),
    strikesFor: (kind) => strikesFor(kind),
    gainScaleFor: (state) => gainScaleFor(state),
    classifyPrompt: (el) => classifyPrompt(el),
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
    "not now",
    "don't allow",
    "拒否",
    "却下",
    "許可しない",
    "許可しません",
    "承認しない",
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

  // A label matches a word when it equals the word or starts with it —
  // with one refinement for Latin words: the character after the match
  // must not be a letter, so "no" does not claim "Notifications" and
  // "allow" does not claim "Allowance". Japanese has no word boundaries
  // to check, so its words keep plain prefix matching (「許可する」).
  function labelMatches(label, word) {
    if (label === word) return true;
    if (!label.startsWith(word)) return false;
    if (/^[\x00-\x7F]+$/.test(word)) {
      const next = label.charAt(word.length);
      return next === "" || !/[a-z]/.test(next);
    }
    return true;
  }

  // Deny is tested before approve: the real Muse approval card pairs
  // 「許可する」 with 「許可しない」, and the deny label also starts with
  // the approve word 「許可」 — an approve-first check misreads it.
  function classifyButton(btn) {
    const label = buttonLabel(btn);
    if (!label) return null;
    if (DENY_WORDS.some((w) => labelMatches(label, w))) return "deny";
    if (APPROVE_WORDS.some((w) => labelMatches(label, w))) return "approve";
    return null;
  }

  function looksLikeApprovalDialog(el) {
    const buttons = el.querySelectorAll("button");
    if (buttons.length < 1) return false;
    let hasApprove = false;
    let hasDeny = false;
    buttons.forEach((b) => {
      const kind = classifyButton(b);
      if (kind === "approve") hasApprove = true;
      if (kind === "deny") hasDeny = true;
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

  // A prompt asks for a decision, not typing. If the candidate — or a
  // same-sized ancestor around it, such as the <form> wrapping an
  // inline edit — holds a text field, it is an edit form the user
  // opened themselves (rename, edit-in-place), not a prompt. The real
  // approval card holds no field. The field can sit beside the button
  // row rather than inside it, and contenteditable comes in more
  // forms than just "true" (both points raised in review, PR #9).
  const FIELD_SELECTOR =
    'input, textarea, select, [contenteditable=""], ' +
    '[contenteditable="true"], [contenteditable="plaintext-only"]';
  function isEditForm(candidate) {
    let el = candidate;
    for (let depth = 0; depth < 4 && el; depth++) {
      if (
        el.querySelectorAll("button").length > 6 ||
        (el.textContent || "").length > 1500
      )
        break;
      if (el.querySelector(FIELD_SELECTOR) !== null) return true;
      el = el.parentElement;
    }
    return false;
  }

  // Muse's approval prompt is not a modal: it is an inline card in the
  // chat stream (verified on the real machine, 2026-11-30). Find those
  // too: from each visible deny button, walk up to the smallest ancestor
  // that also holds an approve button, and treat that as the prompt —
  // bounded by button count and text size so ordinary page sections
  // with a stray pair of buttons do not qualify.
  function findInlinePrompts() {
    const found = [];
    const buttons = document.querySelectorAll("button");
    buttons.forEach((btn) => {
      if (!isVisible(btn) || classifyButton(btn) !== "deny") return;
      let el = btn.parentElement;
      for (let depth = 0; depth < 8 && el; depth++) {
        const inner = el.querySelectorAll("button");
        let hasApprove = false;
        inner.forEach((b) => {
          if (classifyButton(b) === "approve") hasApprove = true;
        });
        if (hasApprove) {
          if (
            inner.length <= 6 &&
            (el.textContent || "").length <= 1500 &&
            !isEditForm(el) &&
            !found.includes(el)
          )
            found.push(el);
          break;
        }
        el = el.parentElement;
      }
    });
    return found;
  }

  // Question cards: Muse sometimes asks the user to pick from
  // options instead of approving an action. That deserves its own
  // sound (it asks for thought, not a tap), but only when the card
  // is recognisable with confidence — anything ambiguous keeps the
  // approval sound, so an approval can never be misread as a mere
  // question.
  //
  // Real DOM (console probe on the real machine, 2026-12-12): the
  // options are plain <button> elements (no role/testid/label),
  // sharing a parent that holds nothing but those buttons. Above
  // that row sit a few wrapper divs, then the message bubble, whose
  // body text carries the question mark — the mark is NOT inside
  // the button row, so detection has to climb from the row to the
  // bubble. Answered cards stay in the stream; the chosen button
  // gains an extra child (a check mark) the others do not have.
  //
  // An option label that merely starts with an approval word is
  // still an option (「承認の音でした」 was a real one, and the
  // prefix match in classifyButton rejected the whole card, so it
  // never rang). Only labels that ARE an approve/deny action —
  // 「許可する」, "Allow", 「はい」 and the like — disqualify a row.
  function isActionLabel(label) {
    if (
      /^(許可|承認|確認|実行)(する|します|してください|しない|しません)?$/.test(
        label,
      )
    )
      return true;
    if (/^(拒否|却下|キャンセル|中止)(する|します|してください)?$/.test(label))
      return true;
    if (label === "はい" || label === "いいえ") return true;
    if (/^(allow|approve|accept|confirm|deny|reject|cancel)( .*)?$/.test(label))
      return true;
    return (
      label === "yes" ||
      label === "no" ||
      label === "not now" ||
      label === "don't allow"
    );
  }

  // An answered card must not ring (or hold the attention dot):
  // the chosen option is marked, or the row is disabled. The mark
  // is read structurally — a pressed/selected state, a check icon,
  // or one button carrying an extra child the others lack — never
  // from class names.
  function isAnsweredRow(buttons) {
    const marked = buttons.some(
      (b) =>
        b.disabled ||
        b.getAttribute("disabled") !== null ||
        b.getAttribute("aria-pressed") === "true" ||
        b.getAttribute("aria-selected") === "true" ||
        b.querySelector("svg") !== null,
    );
    if (marked) return true;
    const childCounts = buttons.map((b) => b.children.length);
    const withExtra = childCounts.filter((n) => n >= 2).length;
    return withExtra === 1 && childCounts.some((n) => n <= 1);
  }

  // The option row itself: a parent holding nothing but 2-6 visible
  // option buttons with short, non-action labels. With wantAnswered,
  // only rows that already carry an answer mark qualify (used to
  // tell an answered card apart from one that merely dropped out
  // of detection).
  function optionRowButtons(row, wantAnswered = false) {
    const children = [...row.children];
    if (children.length < 2 || children.length > 6) return null;
    if (!children.every((c) => c.tagName === "BUTTON")) return null;
    const buttons = children.filter(isVisible);
    if (buttons.length !== children.length) return null;
    const labels = buttons.map(buttonLabel);
    if (labels.some((label) => !label || label.length > 40)) return null;
    if (labels.some(isActionLabel)) return null;
    if (isAnsweredRow(buttons) !== wantAnswered) return null;
    return buttons;
  }

  // Climb from the option row to the message bubble: the first
  // ancestor (bounded, like the approval detection) whose text
  // outside the row carries a question mark, holding no buttons
  // beyond the row's and no text field. `limit` caps the climb for
  // classifyPrompt, which judges one element in isolation.
  function questionBubbleForRow(row, buttons, limit) {
    let el = row.parentElement;
    for (let depth = 0; depth < 7 && el; depth++) {
      if (el.querySelectorAll("button").length > buttons.length) break;
      const text = el.textContent || "";
      if (text.length > 1500) break;
      const outside = text.replace(row.textContent || "", "");
      if (
        /[？?]/.test(outside) &&
        el.querySelector(FIELD_SELECTOR) === null &&
        !isEditForm(el)
      )
        return el;
      if (el === limit) break;
      el = el.parentElement;
    }
    return null;
  }

  function looksLikeQuestionCard(el) {
    const rows = new Set();
    el.querySelectorAll("button").forEach((b) => {
      if (b.parentElement) rows.add(b.parentElement);
    });
    for (const row of rows) {
      const buttons = optionRowButtons(row);
      if (buttons && questionBubbleForRow(row, buttons, el)) return true;
    }
    return false;
  }

  function findQuestionCards(wantAnswered = false) {
    const found = [];
    const rows = new Set();
    document.querySelectorAll("button").forEach((b) => {
      if (b.parentElement) rows.add(b.parentElement);
    });
    rows.forEach((row) => {
      const buttons = optionRowButtons(row, wantAnswered);
      if (!buttons) return;
      const bubble = questionBubbleForRow(row, buttons, null);
      if (bubble && !found.includes(bubble)) found.push(bubble);
    });
    return found;
  }

  // Which sound a detected prompt gets. Approval wins every tie:
  // a dialog, or an approve/deny pair, is approval even when a
  // question mark is present; only a confident question card
  // (above) rings as a question. A lone button whose label merely
  // starts with an approval word does not force the approval
  // sound when the card structure says question.
  function classifyPrompt(el) {
    if (looksLikeApprovalDialog(el)) return "approval";
    const buttons = el.querySelectorAll("button");
    let hasApprove = false;
    let hasDeny = false;
    buttons.forEach((b) => {
      const kind = classifyButton(b);
      if (kind === "approve") hasApprove = true;
      if (kind === "deny") hasDeny = true;
    });
    if (hasApprove && hasDeny) return "approval";
    return looksLikeQuestionCard(el) ? "question" : "approval";
  }

  // Sidebar signal: the chat nav item carries a blue-dot badge and a
  // notification count in its aria-label (real-machine probe on the Feed
  // view, 2026-12-09: data-testid="hatch-nav-chat",
  // aria-label="チャット、お知らせ1件", badge span
  // data-testid="hatch-dock-chat-notification-badge"). The chat list is
  // not rendered on non-chat views (Feed etc.), so this is the only
  // unread signal there. The English label wording is unobserved, so do
  // not depend on it: with the badge showing, take the label's first
  // integer (or 1 when there is none); without the badge, trust the
  // label only when it carries an explicit count phrase, so a plain
  // 「チャット」 / "Chat" label never reads as unread.
  function navUnreadCount() {
    const badge = document.querySelectorAll(
      '[data-testid="hatch-dock-chat-notification-badge"]',
    )[0];
    const nav = document.querySelectorAll('[data-testid="hatch-nav-chat"]')[0];
    const label = nav ? nav.getAttribute("aria-label") || "" : "";
    const m = label.match(/(\d+)/);
    if (badge && isVisible(badge)) return m ? parseInt(m[1], 10) : 1;
    if (m && /(お知らせ|notifications?|unread)/i.test(label))
      return parseInt(m[1], 10);
    return 0;
  }

  function unreadCount() {
    // Chat-list signal: the unread dots. Each dot is a span with a
    // stable data-testid and aria-hidden="true" — it carries no label,
    // which is why the original label-based count read 0 forever once the
    // UI settled on this markup (real-machine check, 2026-12-02). One dot
    // means one chat with unread activity, so counting dots is the count.
    // When no dots are rendered (older markup, or a numeric badge UI),
    // fall back to labelled badges. Either way, take the max with the
    // sidebar signal: on non-chat views the list is absent entirely, and
    // max() keeps the count stable across view transitions, so moving
    // Feed -> Chat -> Feed does not false-ring.
    //
    // The chat list rows carry their own dot
    // (data-testid="hatch-side-chat-unread-indicator", real-machine
    // probe 2026-12-12): while the list is visible that row dot is the
    // ONLY unread signal — the nav label stays plain 「チャット」, the
    // dock badge is absent, and no switcher dots render. Count those
    // rows too. Switcher dots and row dots describe the same unread
    // chats when both render, so take the max of the two rather than
    // the sum, for the same no-double-count reason as the sidebar max.
    const countVisible = (selector) => {
      let n = 0;
      document.querySelectorAll(selector).forEach((el) => {
        if (isVisible(el)) n += 1;
      });
      return n;
    };
    const switcherDots = countVisible(
      '[data-testid="hatch-chat-switcher-unread-indicator"]',
    );
    const rowDots = countVisible(
      '[data-testid="hatch-side-chat-unread-indicator"]',
    );
    let listCount = Math.max(switcherDots, rowDots);
    if (listCount === 0) {
      const labelled = document.querySelectorAll(
        '[aria-label*="unread" i], [aria-label*="未読"]',
      );
      labelled.forEach((el) => {
        if (!isVisible(el)) return;
        // Count leaf-most labels only: a badge inside a labelled ancestor
        // would otherwise count the same unread twice.
        if (el.querySelector('[aria-label*="unread" i], [aria-label*="未読"]'))
          return;
        const m = (el.getAttribute("aria-label") || "").match(/(\d+)/);
        listCount += m ? parseInt(m[1], 10) : 1;
      });
    }
    return Math.max(listCount, navUnreadCount());
  }

  // ---- Enter guard (opt-in) ----
  // For Japanese IME users, Enter both confirms a kanji conversion and
  // sends the message, so a conversion Enter can send a half-written
  // message by accident. When enabled, plain Enter in the chat composer
  // inserts a newline instead of sending, and the chosen send key
  // (Ctrl+Enter, Alt+Enter, or Meta+Enter) sends, so the combo can
  // match other apps. The IME
  // composition itself is never intercepted: a composing Enter always
  // passes through untouched, so conversion keeps working as usual.
  let sendingSyntheticEnter = false;
  function isComposer(el) {
    if (!el || !(el instanceof Element)) return false;
    if (el instanceof HTMLTextAreaElement) return true;
    return el.isContentEditable === true;
  }
  function findSendButton() {
    const buttons = document.querySelectorAll("button");
    for (const b of buttons) {
      const label = (b.getAttribute("aria-label") || "").trim().toLowerCase();
      if (
        (label.startsWith("send") || label.startsWith("送信")) &&
        isVisible(b) &&
        !b.disabled
      )
        return b;
    }
    return null;
  }
  document.addEventListener(
    "keydown",
    (e) => {
      if (settings.enterGuard === "off" || sendingSyntheticEnter) return;
      if (e.key !== "Enter") return;
      if (e.isComposing || e.keyCode === 229) return;
      const target = e.target;
      if (!isComposer(target)) return;
      // A text field inside a dialog is not the composer: modals keep
      // their normal Enter behaviour.
      if (
        target.closest(
          '[role="dialog"], [role="alertdialog"], [aria-modal="true"]',
        )
      )
        return;
      // Ctrl keeps accepting Meta too (the Mac habit); choosing Meta
      // explicitly narrows the send key to Meta alone.
      const mods = {
        ctrl: e.ctrlKey || e.metaKey,
        alt: e.altKey,
        meta: e.metaKey,
      };
      const sendCombo = mods[settings.enterGuard];
      const otherCombo = Object.entries(mods).some(
        ([name, down]) => name !== settings.enterGuard && down,
      );
      if (otherCombo && !sendCombo) return; // Not our key: leave it alone.
      if (sendCombo) {
        // A deliberate send: prefer the app's own send button. If there is
        // none to click, hand the app a plain Enter of our own (its send).
        const btn = findSendButton();
        e.preventDefault();
        e.stopPropagation();
        if (btn) {
          btn.click();
        } else {
          sendingSyntheticEnter = true;
          target.dispatchEvent(
            new KeyboardEvent("keydown", {
              key: "Enter",
              bubbles: true,
              cancelable: true,
            }),
          );
          sendingSyntheticEnter = false;
        }
        return;
      }
      if (e.shiftKey) return; // Shift+Enter already inserts a newline.
      e.preventDefault();
      e.stopPropagation();
      if (target instanceof HTMLTextAreaElement) {
        const start = target.selectionStart ?? target.value.length;
        const end = target.selectionEnd ?? target.value.length;
        target.setRangeText("\n", start, end, "end");
        target.dispatchEvent(new Event("input", { bubbles: true }));
      } else {
        document.execCommand("insertText", false, "\n");
      }
    },
    true,
  );

  // ---- Watch loop ----
  let busySince = null;
  let lastUnread = null;
  // A background-chat ring waits out a short grace period before it
  // sounds (see the unread block in sweep): { timer } while pending.
  let pendingSidechat = null;
  const SIDECHAT_GRACE_MS = 4000;
  function cancelPendingSidechat() {
    if (!pendingSidechat) return;
    window.clearTimeout(pendingSidechat.timer);
    pendingSidechat = null;
  }
  // One settle window after load covers every signal that the
  // page renders in stages: the chat list with its unread dots,
  // and the history with leftover approval/question cards. Right
  // after a reload the first sweep can read zero unread and no
  // cards, and each late batch then looks brand-new (observed
  // 2026-12-12: reload toasted as another chat; restarting with
  // seven unanswered questions toasted seven times). During the
  // window, unread and cards alike are recorded as the silent
  // baseline — no ring, no attention dot. While the card count
  // keeps growing the window stretches a little, capped so a
  // busy stream cannot postpone real prompts for long. A genuine
  // prompt or unread arriving inside the window is absorbed
  // into the baseline; that is the accepted trade-off.
  //
  // The same window is re-armed on in-page navigation (chat to
  // chat, feed/space to chat): the destination's history renders
  // its leftover unanswered cards in stages just like a reload
  // does, and without this they ring as brand-new prompts
  // (observed 2026-12-12: opening a side chat toasted its leftover
  // approval card; a shorter navigation window still let a stage
  // arriving after it ring). One window, one mechanism, one set
  // of constants — load and navigation differ only in what arms
  // it. The cap is re-armed with the window so extension cannot
  // shrink it.
  const SETTLE_MS = 6000;
  const SETTLE_EXTEND_MS = 3000;
  const SETTLE_CAP_MS = 20000;
  let settleUntil = null;
  let settleCap = null;
  let lastDialogTotal = 0;
  // Pathname only: a query/hash change inside the same chat must
  // not open a settle window and swallow a real prompt.
  let lastPathname = null;

  // Card state, one entry per fingerprint:
  //   count       identical cards currently seen. Counting (not
  //               mere presence) lets a second card with exactly
  //               the same wording ring again, while a re-render
  //               of the same card stays quiet.
  //   attention   how many of those arrived after the settle
  //               window and rang. The attention dot follows
  //               these only, so a leftover card holds no dot.
  //   suppress    how many arrived after the settle window,
  //               rang or not. While one is up, a badge increase
  //               is that prompt surfacing in the sidebar, so
  //               background-chat rings are suppressed — even
  //               with approval alerts off, when the card itself
  //               holds no dot (real-machine, 2026-12-12: the
  //               card's own badge toasted as another chat).
  //               A leftover absorbed during the settle window
  //               never suppresses.
  //   isQuestion  question cards get the memory below, and their
  //               re-rings ring as questions, not approvals.
  //   reRingLeft  re-rings still owed for this card, or null until
  //               first scheduled. Kept here so rescheduling (a
  //               settings change, an identical second card) does
  //               not refill the count.
  //   memoryCount / memoryUntil
  //               a question that dropped out of detection
  //               without being answered (the virtualised stream
  //               unmounts it while an approval comes and goes)
  //               is remembered for a while, so the same card
  //               remounting stays quiet instead of toasting as
  //               a new question right after approving. An
  //               answered card still in the stream clears the
  //               entry, so asking the identical question again
  //               rings as before.
  const dialogState = new Map();
  const QUESTION_MEMORY_MS = 10 * 60 * 1000;
  // Two readings of the same card state: the dot follows cards
  // that rang (attention); unread suppression follows cards that
  // arrived after the settle window (suppress), rang or not.
  const attentionActive = () => {
    for (const entry of dialogState.values())
      if (entry.attention > 0) return true;
    return false;
  };
  const promptActive = () => {
    for (const entry of dialogState.values())
      if (entry.suppress > 0) return true;
    return false;
  };

  function fingerprint(el) {
    // The detected element can be just the button row, whose text
    // (「許可する許可しない」) is identical for every card — that
    // would make a replacement card look like the same dialog, so
    // it would neither ring itself nor get its own re-ring
    // schedule. Widen to the surrounding card (bounded like the
    // prompt detection) so the description distinguishes cards.
    let node = el;
    const ownButtons = el.querySelectorAll("button").length;
    for (let depth = 0; depth < 3; depth++) {
      const parent = node.parentElement;
      if (!parent) break;
      // Stop at a parent holding other cards' buttons: widening
      // into the whole stream would make two identical cards
      // share one fingerprint of the combined text, and the
      // second card would ring for both.
      if (
        parent.querySelectorAll("button").length !== ownButtons ||
        (parent.textContent || "").length > 1500
      )
        break;
      node = parent;
    }
    const text = (node.textContent || "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 200);
    return text;
  }

  // Every approval/input prompt currently on screen: modal dialogs
  // plus inline cards, deduplicated (one prompt can be found twice —
  // as a dialog and as the button row inside it).
  function detectApprovals() {
    const dialogs = findApprovalDialogs();
    const add = (el) => {
      const duplicate = dialogs.some(
        (d) => d === el || d.contains(el) || el.contains(d),
      );
      if (!duplicate) dialogs.push(el);
    };
    findInlinePrompts().forEach(add);
    return dialogs;
  }

  // Question cards, minus anything already counted as an approval
  // prompt (approval wins every tie).
  function detectQuestions(approvals) {
    return findQuestionCards().filter(
      (el) =>
        !approvals.some((d) => d === el || d.contains(el) || el.contains(d)),
    );
  }

  function detectDialogs() {
    const approvals = detectApprovals();
    return [...approvals, ...detectQuestions(approvals)];
  }

  // Re-ring while unanswered: if an approval or question prompt is
  // still waiting after the chosen interval, ring again (up to the
  // chosen count, in the same kind it first rang as), so one missed
  // ring while away is not the end of it. The schedule
  // belongs to the specific dialog: it is cancelled when that dialog
  // disappears (approved/denied) or is replaced by another, and at
  // fire time detection runs again and only the same dialog still
  // being present lets it ring — never after approval, and a
  // detection flicker fails quiet instead of ringing spuriously.
  const reRingTimers = new Map(); // fingerprint -> { timer, cancelled }
  function cancelReRings(key) {
    const entry = reRingTimers.get(key);
    if (!entry) return;
    entry.cancelled = true;
    if (entry.timer !== null) window.clearTimeout(entry.timer);
    reRingTimers.delete(key);
  }
  function cancelAllReRings() {
    for (const key of [...reRingTimers.keys()]) cancelReRings(key);
  }
  function scheduleReRings(key) {
    cancelReRings(key);
    if (!settings.events.approval || settings.reRing === "off") return;
    const intervalMs = Number(settings.reRing) * 60000;
    if (!Number.isFinite(intervalMs) || intervalMs <= 0) return;
    const card = dialogState.get(key);
    if (!card) return;
    // The remaining count lives on the card, so rescheduling under
    // new terms (or for an identical second card) carries it over
    // instead of refilling it; lowering the cap trims it.
    card.reRingLeft = Math.min(
      card.reRingLeft ?? settings.reRingCount,
      settings.reRingCount,
    );
    if (card.reRingLeft <= 0) return;
    const entry = { timer: null, cancelled: false };
    reRingTimers.set(key, entry);
    const step = () => {
      entry.timer = window.setTimeout(() => {
        entry.timer = null;
        if (entry.cancelled) return;
        // A fingerprint collision can leave an approval card and a
        // question card sharing one entry. If the kind that rang
        // last is gone but the other kind remains under the same
        // fingerprint, follow the remaining card's kind instead of
        // re-ringing as a card that is no longer there.
        const approvalsNow = detectApprovals();
        const hasApproval = approvalsNow.some((el) => fingerprint(el) === key);
        const hasQuestion = detectQuestions(approvalsNow).some(
          (el) => fingerprint(el) === key,
        );
        if (!hasApproval && !hasQuestion) {
          reRingTimers.delete(key);
          return;
        }
        if (card.isQuestion && !hasQuestion) card.isQuestion = false;
        else if (!card.isQuestion && !hasApproval) card.isQuestion = true;
        if (card.isQuestion)
          notify("question", t.questionTitle, t.questionMessage, true);
        else notify("approval", t.approvalTitle, t.approvalMessage, true);
        card.reRingLeft -= 1;
        if (card.reRingLeft > 0 && !entry.cancelled) step();
        else reRingTimers.delete(key);
      }, intervalMs);
      // In the browser this is a number; under Node tests it is a
      // Timeout that must not hold the process open for minutes.
      if (entry.timer && typeof entry.timer.unref === "function")
        entry.timer.unref();
    };
    step();
  }

  function sweepOnce() {
    refreshSeason();
    refreshWhisper();
    // Completion: busy -> idle after at least the threshold.
    const busy = isBusy();
    const now = Date.now();
    if (busy) {
      if (busySince === null) busySince = now;
      const elapsedMin = (now - busySince) / 60000;
      setArmed(
        settings.events.completion && elapsedMin >= settings.thresholdMinutes,
      );
    } else {
      setArmed(false);
      if (busySince !== null) {
        const elapsedMin = (now - busySince) / 60000;
        busySince = null;
        if (
          settings.events.completion &&
          elapsedMin >= settings.thresholdMinutes
        ) {
          notify("completion", t.completionTitle, t.completionMessage);
        }
      }
    }

    // Approval / input prompts: modal dialogs and inline cards.
    // A card rings only when its count grows past what is already
    // recorded, and never during the load settle window.
    const approvals = detectApprovals();
    const questions = detectQuestions(approvals);
    const dialogTotal = approvals.length + questions.length;
    // In-page navigation: re-arm the settle window (see above).
    // Checked every sweep against the previous pathname, so no
    // extra listeners are needed; the 2s interval bounds how late
    // the window can start, and the mutation observer usually
    // sweeps far sooner.
    const pathname =
      window.location && typeof window.location.pathname === "string"
        ? window.location.pathname
        : null;
    if (
      pathname !== null &&
      lastPathname !== null &&
      pathname !== lastPathname &&
      settleUntil !== null
    ) {
      settleUntil = Math.max(settleUntil, now + SETTLE_MS);
      settleCap = Math.max(settleCap, now + SETTLE_CAP_MS);
    }
    if (pathname !== null) lastPathname = pathname;
    if (settleUntil === null) {
      settleUntil = now + SETTLE_MS;
      settleCap = now + SETTLE_CAP_MS;
    } else if (now < settleUntil && dialogTotal > lastDialogTotal) {
      // History still rendering in stages: give it a little
      // longer, but never past the cap.
      settleUntil = Math.min(
        settleCap,
        Math.max(settleUntil, now + SETTLE_EXTEND_MS),
      );
    }
    lastDialogTotal = dialogTotal;
    const settling = now < settleUntil;

    const currentCounts = new Map();
    const noteCard = (el, kind) => {
      const key = fingerprint(el);
      let entry = dialogState.get(key);
      if (!entry) {
        entry = {
          count: 0,
          attention: 0,
          suppress: 0,
          isQuestion: kind === "question",
          reRingLeft: null,
          memoryCount: 0,
          memoryUntil: 0,
        };
        dialogState.set(key, entry);
      }
      const occurrence = currentCounts.get(key) || 0;
      currentCounts.set(key, occurrence + 1);
      const alreadySeen = Math.max(
        entry.count,
        entry.memoryUntil > now ? entry.memoryCount : 0,
      );
      if (occurrence < alreadySeen) {
        // Already counted, or remembered from before it dropped
        // out of detection: adopt it as seen so it stays quiet
        // for as long as it remains on screen.
        entry.count = Math.max(entry.count, occurrence + 1);
        return;
      }
      entry.count = occurrence + 1;
      // A card absorbed during the settle window is a leftover:
      // no dot, and it must not suppress background-chat rings.
      if (settling) return;
      // Past the settle window the card is live, so its own badge
      // increase must not ring as another chat — even when
      // approval alerts are off and it holds no dot.
      entry.suppress += 1;
      if (!settings.events.approval) return;
      entry.attention += 1;
      // The fingerprint keeps only the first 200 characters, so a
      // long shared preamble can make an approval card and a
      // question card share one entry. The re-ring follows the
      // kind that rang last, so refresh it here rather than
      // trusting the kind the entry was created with
      // (real-machine, 2026-12-12: a question re-rang as an
      // approval).
      entry.isQuestion = kind === "question";
      notify(
        kind,
        kind === "question" ? t.questionTitle : t.approvalTitle,
        kind === "question" ? t.questionMessage : t.approvalMessage,
      );
      scheduleReRings(key);
    };
    approvals.forEach((el) => noteCard(el, "approval"));
    questions.forEach((el) => noteCard(el, "question"));

    // Answered question cards still in the stream, by fingerprint:
    // their disappearance from detection means "answered", not
    // "virtualised away", so no memory is kept for them.
    const answeredKeys = new Set(
      findQuestionCards(true).map((el) => fingerprint(el)),
    );
    for (const [key, entry] of [...dialogState]) {
      const current = currentCounts.get(key) || 0;
      if (current === 0) {
        // Answered (or replaced by a new prompt, which rings and
        // schedules on its own): this dialog's re-rings are done.
        cancelReRings(key);
        if (entry.isQuestion && entry.count > 0 && !answeredKeys.has(key)) {
          entry.memoryCount = entry.count;
          entry.memoryUntil = now + QUESTION_MEMORY_MS;
          entry.reRingLeft = null;
          entry.count = 0;
          entry.attention = 0;
          entry.suppress = 0;
        } else {
          dialogState.delete(key);
        }
      } else if (current < entry.count) {
        if (entry.isQuestion && !answeredKeys.has(key)) {
          entry.memoryCount = entry.count;
          entry.memoryUntil = now + QUESTION_MEMORY_MS;
          // Cards of this wording still remain, so the re-ring
          // allowance stays owed to them; only a full disappearance
          // (above) resets it.
        }
        entry.count = current;
        entry.attention = Math.min(entry.attention, current);
        entry.suppress = Math.min(entry.suppress, current);
      }
      if (entry.count === 0 && entry.memoryUntil <= now)
        dialogState.delete(key);
    }
    setAttention(attentionActive());

    // Background chat unread activity. During the load settle
    // window the baseline simply follows the count (see above).
    // While a prompt that arrived on this page is still up, a badge
    // increase is that same prompt surfacing in the sidebar, not
    // another chat: update the baseline silently so it does not
    // ring as "activity in a background chat" (observed
    // 2026-12-12: approving in the open side chat toasted as
    // another chat). A leftover card absorbed into the baseline
    // does not suppress real background-chat rings.
    //
    // The badge can also grow a beat BEFORE the card is detected, so
    // a background-chat ring waits out a short grace period: if an
    // approval/question card appears meanwhile, the pending ring is
    // cancelled and only the baseline moves. Further increases
    // during the wait fold into the same single ring, and if the
    // unread count falls back to the baseline the ring is dropped.
    // A real background chat still rings, a few seconds later.
    const unread = unreadCount();
    if (lastUnread === null || settling) {
      // Still settling after load: follow the count silently.
      cancelPendingSidechat();
      lastUnread = unread;
    } else if (promptActive()) {
      cancelPendingSidechat();
      lastUnread = unread;
    } else if (unread > lastUnread) {
      if (!settings.events.sidechat) {
        cancelPendingSidechat();
        lastUnread = unread;
      } else if (!pendingSidechat) {
        const timer = window.setTimeout(() => {
          pendingSidechat = null;
          // Re-check at fire time: a card may have appeared without
          // a sweep in between, and the unread may have been read.
          const nowUnread = unreadCount();
          if (promptActive()) {
            lastUnread = nowUnread;
            return;
          }
          if (nowUnread > lastUnread && settings.events.sidechat) {
            notify("sidechat", t.sidechatTitle, t.sidechatMessage);
          }
          lastUnread = nowUnread;
        }, SIDECHAT_GRACE_MS);
        // In the browser this is a number; under Node tests it is a
        // Timeout that must not hold the process open.
        if (timer && typeof timer.unref === "function") timer.unref();
        pendingSidechat = { timer };
      }
      // While pending, lastUnread stays at the old baseline so the
      // fire-time comparison still sees the increase.
    } else {
      // Back at (or below) the baseline: nothing left to announce.
      cancelPendingSidechat();
      lastUnread = unread;
    }
  }

  // One bad sweep (an unexpected DOM shape) must not kill the
  // watcher: swallow it and let the next sweep try again.
  function sweep() {
    try {
      sweepOnce();
    } catch {
      // Stay quiet; the interval below keeps watching.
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
    // Install the observer and interval before the first sweep, so
    // even a throwing first sweep cannot leave the bell unwatched.
    const observer = new MutationObserver(scheduleSweep);
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["aria-busy", "aria-label", "class", "role"],
    });
    window.setInterval(sweep, 2000);
    sweep();
  });
})();
