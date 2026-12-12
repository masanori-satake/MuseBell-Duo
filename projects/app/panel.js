"use strict";

// MuseBell-Duo floating settings panel (content script).
// The Muse app runs as an installed PWA window with no browser toolbar,
// so the extension popup is unreachable there. The only visible surface is
// this in-page floating button and its settings panel; watching and
// notifying happen invisibly in watcher.js / background.js.

(() => {
  const bell = window.MuseBell;
  if (!bell) return;

  const lang = (navigator.language || "en").toLowerCase().startsWith("ja")
    ? "ja"
    : "en";
  const L = {
    ja: {
      title: "MuseBell-Duo 設定",
      approval: "承認・入力が必要になったら知らせる",
      completion: "長い待機がおわったら知らせる",
      sidechat: "別のチャットに投稿が届いたら知らせる",
      threshold: "待機の閾値（1〜120）",
      minutes: "分以上",
      delivery: "通知方法",
      ringCount: "鳴動回数",
      ringOptions: ["1回", "2回", "3回"],
      reRing: "未承認時の再鳴動",
      reRingOptions: ["3分後", "5分後", "10分後", "オフ"],
      reRingCount: "再鳴動の回数",
      volume: "呼び鈴の音量",
      awayBoost: "離席中は音量を上げる",
      awayBoostNote:
        "タブが見えていない、またはウィンドウが非アクティブのとき、呼び鈴を少し大きく鳴らします。ウィスパーモード中はそちらが優先されます。",
      categoryTag: "通知カテゴリ付与",
      categoryTagNote:
        "通知本文の末尾に [musebell:approval] のようなカテゴリ文字列を付けます。表示言語に依らないので、OS通知を見張る自作ツールで種類を見分けるのに使えます。",
      sendKey: "送信キー",
      skOff: "Enter（通常）",
      skCtrl: "Ctrl+Enter",
      skAlt: "Alt+Enter",
      skMeta: "Meta+Enter（⌘/Win）",
      both: "音とメッセージ",
      sound: "音のみ",
      toast: "メッセージのみ",
      season: "呼び鈴の表示",
      seasonAuto: "季節のおまかせ（自動）",
      whisper: "ウィスパーモード",
      whisperNow: "今すぐ",
      bedtime: "おやすみ",
      focus: "集中",
      weekdays: ["月", "火", "水", "木", "金", "土", "日"],
      test: "通知テスト",
      note: "設定はこの端末にだけ保存されます。外部に送信される情報はありません。",
      open: "MuseBell-Duo の設定を開く",
    },
    en: {
      title: "MuseBell-Duo settings",
      approval: "Notify when approval / input is needed",
      completion: "Notify when a long wait ends",
      sidechat: "Notify when a post arrives in another chat",
      threshold: "Wait threshold (1–120)",
      minutes: "min or more",
      delivery: "Delivery",
      ringCount: "Rings",
      ringOptions: ["Once", "Twice", "3 times"],
      reRing: "Re-ring if unanswered",
      reRingOptions: ["After 3 min", "After 5 min", "After 10 min", "Off"],
      reRingCount: "Re-rings",
      volume: "Call bell volume",
      awayBoost: "Ring louder while away",
      awayBoostNote:
        "When the tab is hidden or the window is inactive, the bell rings a little louder. Whisper mode takes precedence.",
      categoryTag: "Notification category tag",
      categoryTagNote:
        "Appends a category string such as [musebell:approval] to the end of the notification body. It does not depend on the display language, so a tool of your own watching OS notifications can tell kinds apart.",
      sendKey: "Send key",
      skOff: "Enter (default)",
      skCtrl: "Ctrl+Enter",
      skAlt: "Alt+Enter",
      skMeta: "Meta+Enter (Cmd/Win)",
      both: "Sound and notification",
      sound: "Sound only",
      toast: "Notification only",
      season: "Call bell display",
      seasonAuto: "Follow the seasons",
      whisper: "Whisper mode",
      whisperNow: "Now",
      bedtime: "Bedtime",
      focus: "Focus",
      weekdays: ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"],
      test: "Test notification",
      note: "Settings are stored only on this device. Nothing is sent anywhere.",
      open: "Open MuseBell-Duo settings",
    },
  }[lang];

  const MOON_SVG_SM =
    '<svg viewBox="0 0 24 24" width="12" height="12"><path d="M20 13.2A8.5 8.5 0 1 1 10.8 4 6.8 6.8 0 0 0 20 13.2Z" fill="#1E4A7A"/></svg>';
  const MOON_SVG =
    '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M20 13.2A8.5 8.5 0 1 1 10.8 4 6.8 6.8 0 0 0 20 13.2Z" fill="#F2C14E"/></svg>';
  const host = document.createElement("div");
  host.id = "musebell-duo-root";
  const shadow = host.attachShadow({ mode: "closed" });

  const style = document.createElement("style");
  style.textContent = `
    :host { all: initial; }
    * { box-sizing: border-box; }
    .wrap {
      position: fixed; right: 16px; bottom: 16px; z-index: 2147483647;
      font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
      color: #1f1f1f;
    }
    .fab {
      width: 46px; height: 46px; border-radius: 50%; border: none; cursor: pointer;
      background: #1E4A7A; box-shadow: 0 4px 14px rgba(0,0,0,.35);
      display: flex; align-items: center; justify-content: center; padding: 0;
    }
    .fab:hover { background: #26598f; }
    .fab svg { width: 24px; height: 24px; }
    .fab .dot {
      position: absolute; top: 2px; right: 2px; width: 10px; height: 10px;
      border-radius: 50%; background: transparent; border: 2px solid #fff;
      box-sizing: border-box;
    }
    .fab.armed .dot {
      background: #E8B33D; animation: mb-pulse 2.4s ease-in-out infinite;
    }
    .fab.attention .dot {
      background: #E86A4A; animation: mb-pulse 1.6s ease-in-out infinite;
    }
    @keyframes mb-pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.3; }
    }
    .fab .badge {
      position: absolute; pointer-events: none; line-height: 0;
    }
    .fab .heart {
      position: absolute; left: 50%; top: -4px; width: 16px; height: 16px;
      margin-left: -8px; opacity: 0; pointer-events: none; line-height: 0;
    }
    .fab .heart.go { animation: mb-heart-float 1.4s ease-out forwards; }
    @keyframes mb-heart-float {
      0% { opacity: 0; transform: translateY(0) scale(.6); }
      20% { opacity: 1; }
      100% { opacity: 0; transform: translateY(-34px) scale(1.15); }
    }
    .fabWrap { position: relative; margin-left: auto; width: 46px; }
    .panel {
      display: none; width: 340px; max-width: calc(100vw - 32px);
      margin-bottom: 10px; background: #fff;
      border-radius: 14px; box-shadow: 0 10px 34px rgba(0,0,0,.30);
      overflow: hidden; border: 1px solid rgba(0,0,0,.08);
      /* Never clip the top on short screens (Chromebook): the panel
         caps at the viewport height minus the button and margins,
         and the body scrolls inside it. */
      max-height: calc(100vh - 92px);
    }
    .panel.open { display: flex; flex-direction: column; }
    .head {
      background: #1E4A7A; color: #fff; padding: 10px 14px; flex: none;
      font-size: 14px; font-weight: 600; letter-spacing: .02em;
    }
    .body {
      padding: 12px 14px 14px; font-size: 13px; min-height: 0;
      overflow-y: auto; overflow-x: hidden;
      /* Reserve the scrollbar's space at all times, so the layout
         does not shift (and no horizontal scrollbar appears) when
         the vertical scrollbar shows on a short screen. The panel
         width already accounts for this reserved gutter. */
      scrollbar-gutter: stable;
    }
    .sub.disabled { color: #999; }
    select:disabled { color: #999; background: #f2f2f2; }
    .cols { display: flex; gap: 8px; }
    .cols > div { flex: 1; min-width: 0; }
    .row { display: flex; align-items: flex-start; gap: 8px; margin: 9px 0; }
    .row input[type="checkbox"] { margin-top: 2px; accent-color: #1E4A7A; }
    .row label { line-height: 1.45; cursor: pointer; }
    .sub { margin: 12px 0 4px; font-weight: 600; }
    .whisperRow { display: flex; align-items: center; gap: 6px; margin: 2px 0 4px; }
    .whisperRow input[type="time"] { flex: 1; min-width: 0; padding: 4px; border-radius: 6px; border: 1px solid #B9CCE0; background: transparent; color: inherit; font: inherit; }
    .whisperRow input[type="checkbox"] { accent-color: #1E4A7A; }
    .whisperRow label { cursor: pointer; }
    .slotName { flex: none; min-width: 52px; }
    .slotOff { opacity: .45; }
    .dayChips { display: flex; gap: 4px; margin: 0 0 8px 22px; }
    .dayChip { flex: 1; padding: 3px 0; font: inherit; font-size: 12px; cursor: pointer; border-radius: 999px; border: 1px solid #B9CCE0; background: #fff; color: #567; }
    .dayChip[aria-pressed="true"] { background: #1E4A7A; border-color: #1E4A7A; color: #fff; }
    .dayChip:disabled { cursor: default; }
    .glow { position: fixed; inset: 0; pointer-events: none; opacity: 0; box-shadow: inset 0 0 60px 18px rgba(232, 106, 74, 0.55); }
    .moon { position: absolute; top: -5px; left: -5px; width: 16px; height: 16px; pointer-events: none; }
    .wswitch { position: relative; width: 46px; height: 26px; flex: none; cursor: pointer; }
    .wswitch input { position: absolute; inset: 0; opacity: 0; margin: 0; cursor: pointer; }
    .wswitch .track { position: absolute; inset: 0; border-radius: 999px; background: #B9C2CC; transition: background .18s; pointer-events: none; }
    .wswitch .knob { position: absolute; top: 3px; left: 3px; width: 20px; height: 20px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0, 0, 0, .35); transition: left .18s; pointer-events: none; display: flex; align-items: center; justify-content: center; }
    .wswitch .knob svg { opacity: 0; transition: opacity .18s; }
    .wswitch input:checked ~ .track { background: #1E4A7A; }
    .wswitch input:checked ~ .knob { left: 23px; }
    .wswitch input:checked ~ .knob svg { opacity: 1; }
    .glow.go { animation: mbGlow 2.4s ease-in-out 3; }
    @keyframes mbGlow { 0%, 100% { opacity: 0; } 50% { opacity: 1; } }
    .inline { display: flex; align-items: center; gap: 6px; }
    input[type="number"] {
      width: 64px; padding: 5px 7px; font-size: 13px;
      border: 1px solid #c9c9c9; border-radius: 8px;
    }
    select {
      width: 100%; padding: 6px 7px; font-size: 13px;
      border: 1px solid #c9c9c9; border-radius: 8px; background: #fff;
    }
    .test {
      margin-top: 12px; width: 100%; padding: 8px 0; cursor: pointer;
      border: 1px solid #1E4A7A; color: #1E4A7A; background: #fff;
      border-radius: 9px; font-size: 13px; font-weight: 600;
    }
    .test:hover { background: #eef4fa; }
    .note { margin-top: 10px; font-size: 11px; color: #666; line-height: 1.5; }
    .volRow { display: flex; align-items: center; gap: 8px; }
    .volRow input[type="range"] { flex: 1; min-width: 0; accent-color: #1E4A7A; }
    .volVal { flex: none; min-width: 38px; text-align: right; font-variant-numeric: tabular-nums; }
    .awayNote { margin: 0 0 4px 26px; font-size: 11px; color: #666; line-height: 1.5; }
  `;

  const wrap = document.createElement("div");
  wrap.className = "wrap";

  const panel = document.createElement("div");
  panel.className = "panel";

  const head = document.createElement("div");
  head.className = "head";
  head.textContent = L.title;
  panel.appendChild(head);

  const body = document.createElement("div");
  body.className = "body";
  panel.appendChild(body);

  function checkboxRow(key, labelText) {
    const row = document.createElement("div");
    row.className = "row";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.id = `mb-${key}`;
    const label = document.createElement("label");
    label.htmlFor = input.id;
    label.textContent = labelText;
    row.appendChild(input);
    row.appendChild(label);
    return { row, input };
  }

  const evApproval = checkboxRow("approval", L.approval);
  const evCompletion = checkboxRow("completion", L.completion);
  const evSidechat = checkboxRow("sidechat", L.sidechat);
  body.appendChild(evApproval.row);
  body.appendChild(evCompletion.row);
  body.appendChild(evSidechat.row);

  const thSub = document.createElement("div");
  thSub.className = "sub";
  thSub.textContent = L.threshold;
  body.appendChild(thSub);
  const thRow = document.createElement("div");
  thRow.className = "inline";
  const thInput = document.createElement("input");
  thInput.type = "number";
  thInput.min = "1";
  thInput.max = "120";
  thInput.step = "1";
  const thUnit = document.createElement("span");
  thUnit.textContent = L.minutes;
  thRow.appendChild(thInput);
  thRow.appendChild(thUnit);
  body.appendChild(thRow);

  const dlRow = document.createElement("div");
  dlRow.className = "cols";
  const dlCol = document.createElement("div");
  const dlSub = document.createElement("div");
  dlSub.className = "sub";
  dlSub.textContent = L.delivery;
  const dlSelect = document.createElement("select");
  [
    ["both", L.both],
    ["sound", L.sound],
    ["toast", L.toast],
  ].forEach(([value, text]) => {
    const opt = document.createElement("option");
    opt.value = value;
    opt.textContent = text;
    dlSelect.appendChild(opt);
  });
  dlCol.append(dlSub, dlSelect);
  const rcCol = document.createElement("div");
  const rcSub = document.createElement("div");
  rcSub.className = "sub";
  rcSub.textContent = L.ringCount;
  const rcSelect = document.createElement("select");
  L.ringOptions.forEach((text, i) => {
    const opt = document.createElement("option");
    opt.value = String(i + 1);
    opt.textContent = text;
    rcSelect.appendChild(opt);
  });
  rcCol.append(rcSub, rcSelect);
  dlRow.append(dlCol, rcCol);
  body.appendChild(dlRow);

  const rrRow = document.createElement("div");
  rrRow.className = "cols";
  const rrCol = document.createElement("div");
  const rrSub = document.createElement("div");
  rrSub.className = "sub";
  rrSub.textContent = L.reRing;
  const rrSelect = document.createElement("select");
  [
    ["3", L.reRingOptions[0]],
    ["5", L.reRingOptions[1]],
    ["10", L.reRingOptions[2]],
    ["off", L.reRingOptions[3]],
  ].forEach(([value, text]) => {
    const opt = document.createElement("option");
    opt.value = value;
    opt.textContent = text;
    rrSelect.appendChild(opt);
  });
  rrCol.append(rrSub, rrSelect);
  const rrcCol = document.createElement("div");
  const rrcSub = document.createElement("div");
  rrcSub.className = "sub";
  rrcSub.textContent = L.reRingCount;
  const rrcSelect = document.createElement("select");
  L.ringOptions.forEach((text, i) => {
    const opt = document.createElement("option");
    opt.value = String(i + 1);
    opt.textContent = text;
    rrcSelect.appendChild(opt);
  });
  rrcCol.append(rrcSub, rrcSelect);
  rrRow.append(rrCol, rrcCol);
  body.appendChild(rrRow);

  // With re-ring off, its count is meaningless: grey it out. The
  // value itself is kept, so turning re-ring back on restores it.
  function updateReRingState() {
    const off = rrSelect.value === "off";
    rrcSelect.disabled = off;
    rrcSub.classList.toggle("disabled", off);
  }

  const volSub = document.createElement("div");
  volSub.className = "sub";
  volSub.textContent = L.volume;
  body.appendChild(volSub);
  const volRow = document.createElement("div");
  volRow.className = "volRow";
  const volInput = document.createElement("input");
  volInput.type = "range";
  volInput.min = "0";
  volInput.max = "100";
  volInput.step = "5";
  volInput.setAttribute("aria-label", L.volume);
  const volVal = document.createElement("span");
  volVal.className = "volVal";
  volRow.append(volInput, volVal);
  body.appendChild(volRow);
  volInput.addEventListener("input", () => {
    volVal.textContent = `${volInput.value}%`;
  });

  const evAway = checkboxRow("awayBoost", L.awayBoost);
  body.appendChild(evAway.row);
  const awayNote = document.createElement("div");
  awayNote.className = "awayNote";
  awayNote.textContent = L.awayBoostNote;
  body.appendChild(awayNote);

  const evCategory = checkboxRow("categoryTag", L.categoryTag);
  body.appendChild(evCategory.row);
  const categoryNote = document.createElement("div");
  categoryNote.className = "awayNote";
  categoryNote.textContent = L.categoryTagNote;
  body.appendChild(categoryNote);

  const skSub = document.createElement("div");
  skSub.className = "sub";
  skSub.textContent = L.sendKey;
  body.appendChild(skSub);
  const skSelect = document.createElement("select");
  [
    ["off", L.skOff],
    ["ctrl", L.skCtrl],
    ["alt", L.skAlt],
    ["meta", L.skMeta],
  ].forEach(([value, text]) => {
    const opt = document.createElement("option");
    opt.value = value;
    opt.textContent = text;
    skSelect.appendChild(opt);
  });
  body.appendChild(skSelect);

  const snSub = document.createElement("div");
  snSub.className = "sub";
  snSub.textContent = L.season;
  body.appendChild(snSub);
  const snSelect = document.createElement("select");
  const autoOpt = document.createElement("option");
  autoOpt.value = "auto";
  autoOpt.textContent = L.seasonAuto;
  snSelect.appendChild(autoOpt);
  if (bell.seasons) {
    // Japanese UI offers every season (English-locale ones keep
    // their （英語） suffix); English UI offers only the seasons
    // whose locales include English (Western events + the shared
    // anytime set), not the Japanese calendar.
    bell.seasons.SEASONS.forEach((season) => {
      if (lang !== "ja" && !season.locales.includes(lang)) return;
      const opt = document.createElement("option");
      opt.value = season.id;
      opt.textContent = season.name[lang];
      snSelect.appendChild(opt);
    });
  }
  body.appendChild(snSelect);

  const wpSub = document.createElement("div");
  wpSub.className = "sub";
  wpSub.textContent = L.whisper;
  body.appendChild(wpSub);
  // The switch is the current state; the two named windows
  // (bedtime / focus) are settings, each with its own checkbox.
  // Someone who uses only one window checks only that one.
  const wpNowRow = document.createElement("div");
  wpNowRow.className = "whisperRow";
  const wpNowLabel = document.createElement("span");
  wpNowLabel.className = "slotName";
  wpNowLabel.textContent = L.whisperNow;
  const wpSwitchWrap = document.createElement("label");
  wpSwitchWrap.className = "wswitch";
  const wpSwitch = document.createElement("input");
  wpSwitch.type = "checkbox";
  const wpTrack = document.createElement("span");
  wpTrack.className = "track";
  const wpKnob = document.createElement("span");
  wpKnob.className = "knob";
  wpKnob.innerHTML = MOON_SVG_SM;
  wpSwitchWrap.append(wpSwitch, wpTrack, wpKnob);
  wpNowRow.append(wpNowLabel, wpSwitchWrap);
  body.appendChild(wpNowRow);

  // Weekday chips run Monday-first; values are Date.getDay()
  // numbers (0 = Sunday).
  const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
  function whisperSlot(name, id) {
    const row = document.createElement("div");
    row.className = "whisperRow";
    const check = document.createElement("input");
    check.type = "checkbox";
    check.id = `mb-whisper-${id}`;
    const label = document.createElement("label");
    label.className = "slotName";
    label.htmlFor = check.id;
    label.textContent = name;
    const start = document.createElement("input");
    start.type = "time";
    const sep = document.createElement("span");
    sep.textContent = "\u2013";
    const end = document.createElement("input");
    end.type = "time";
    row.append(check, label, start, sep, end);
    const chips = document.createElement("div");
    chips.className = "dayChips";
    const dayBtns = DAY_ORDER.map((day, i) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "dayChip";
      btn.textContent = L.weekdays[i];
      btn.dataset.day = String(day);
      btn.setAttribute("aria-pressed", "false");
      btn.addEventListener("click", () => {
        btn.setAttribute(
          "aria-pressed",
          btn.getAttribute("aria-pressed") === "true" ? "false" : "true",
        );
        save();
      });
      chips.appendChild(btn);
      return btn;
    });
    body.append(row, chips);
    // A window whose checkbox is off is visibly out of play: its
    // times and weekdays are dimmed and cannot be edited. The
    // checkbox and its label stay at full strength — they are how
    // the window is turned on, and dimming them reads as "cannot
    // be selected" (real-machine feedback, 2026-12-12).
    function refresh() {
      const off = !check.checked;
      start.classList.toggle("slotOff", off);
      sep.classList.toggle("slotOff", off);
      end.classList.toggle("slotOff", off);
      chips.classList.toggle("slotOff", off);
      start.disabled = off;
      end.disabled = off;
      dayBtns.forEach((btn) => (btn.disabled = off));
    }
    check.addEventListener("change", refresh);
    return {
      check,
      start,
      end,
      dayBtns,
      refresh,
      render(slot) {
        check.checked = !!slot.enabled;
        start.value = slot.start;
        end.value = slot.end;
        dayBtns.forEach((btn) =>
          btn.setAttribute(
            "aria-pressed",
            slot.days.includes(Number(btn.dataset.day)) ? "true" : "false",
          ),
        );
        refresh();
      },
      value(base) {
        return {
          enabled: check.checked,
          start: start.value || base.start,
          end: end.value || base.end,
          days: dayBtns
            .filter((btn) => btn.getAttribute("aria-pressed") === "true")
            .map((btn) => Number(btn.dataset.day)),
        };
      },
    };
  }
  const wpBedtime = whisperSlot(L.bedtime, "bedtime");
  const wpFocus = whisperSlot(L.focus, "focus");

  const testBtn = document.createElement("button");
  testBtn.className = "test";
  testBtn.type = "button";
  testBtn.textContent = L.test;
  body.appendChild(testBtn);

  const note = document.createElement("div");
  note.className = "note";
  note.textContent = L.note;
  body.appendChild(note);

  const fabWrap = document.createElement("div");
  fabWrap.className = "fabWrap";
  const fab = document.createElement("button");
  fab.className = "fab";
  fab.type = "button";
  fab.title = L.open;
  fab.setAttribute("aria-label", L.open);
  fabWrap.appendChild(fab);

  const BELL_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="STROKE" stroke-width="1.8" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M6 9a6 6 0 1 1 12 0c0 5 2 6 2 6H4s2-1 2-6"/>' +
    '<path d="M10 20a2.2 2.2 0 0 0 4 0"/></svg>';

  let whisperOn = false;

  // Dress the button for a season: background colour, an optional badge
  // (Santa hat, carp streamer, rabbit ears...), or a pumpkin face in
  // place of the bell glyph. The state dot is rebuilt each time; its
  // look comes from the fab's armed/attention classes, which survive.
  let currentSeasonDef = null;
  function applySeason(id) {
    const season = id && bell.seasons ? bell.seasons.seasonById(id) : null;
    currentSeasonDef = season;
    fab.style.background = season ? season.bg : "";
    let html = "";
    if (season && season.face) {
      html +=
        '<span class="badge" style="top:12px;left:50%;margin-left:-15px;">' +
        season.face +
        "</span>";
    } else {
      html += BELL_SVG.replace(
        "STROKE",
        season && season.bellStroke ? season.bellStroke : "#fff",
      );
    }
    html += '<span class="dot"></span>';
    if (season && season.badge) {
      html +=
        '<span class="badge" style="' +
        season.badgeStyle +
        '">' +
        season.badge +
        "</span>";
    }
    if (season && season.heart && bell.seasons) {
      html += '<span class="heart">' + bell.seasons.heartSvg + "</span>";
    }
    if (whisperOn) html += '<span class="moon">' + MOON_SVG + "</span>";
    fab.innerHTML = html;
  }
  window.addEventListener("musebell:season", (e) => applySeason(e.detail.id));
  window.addEventListener("musebell:whisper", (e) => {
    whisperOn = !!(e.detail && e.detail.on);
    applySeason(currentSeasonDef ? currentSeasonDef.id : null);
  });
  window.addEventListener("musebell:rang", (e) => {
    if (e.detail && e.detail.whisper) {
      glow.classList.remove("go");
      void glow.offsetWidth;
      glow.classList.add("go");
    }
    if (!currentSeasonDef || !currentSeasonDef.heart) return;
    const heart = fab.querySelector(".heart");
    if (!heart) return;
    heart.classList.remove("go");
    void heart.offsetWidth;
    heart.classList.add("go");
  });

  const glow = document.createElement("div");
  glow.className = "glow";

  wrap.appendChild(panel);
  wrap.appendChild(fabWrap);
  wrap.appendChild(glow);
  shadow.appendChild(style);
  shadow.appendChild(wrap);
  document.documentElement.appendChild(host);

  function render(s) {
    evApproval.input.checked = !!s.events.approval;
    evCompletion.input.checked = !!s.events.completion;
    evSidechat.input.checked = !!s.events.sidechat;
    thInput.value = String(s.thresholdMinutes);
    dlSelect.value = s.delivery;
    rcSelect.value = String(s.ringCount || 1);
    rrSelect.value = ["off", "3", "5", "10"].includes(s.reRing)
      ? s.reRing
      : "5";
    rrcSelect.value = String(s.reRingCount || 1);
    updateReRingState();
    volInput.value = String(Number.isFinite(s.volume) ? s.volume : 100);
    volVal.textContent = `${volInput.value}%`;
    evAway.input.checked = s.awayBoost !== false;
    evCategory.input.checked = s.categoryTag === true;
    skSelect.value = ["off", "ctrl", "alt", "meta"].includes(s.enterGuard)
      ? s.enterGuard
      : "off";
    // A stored season hidden by the language filter (picked under
    // the other UI language) stays selected and working: add its
    // one option back rather than silently resetting to auto.
    if (
      s.seasonPreview &&
      s.seasonPreview !== "auto" &&
      bell.seasons &&
      ![...snSelect.options].some((o) => o.value === s.seasonPreview)
    ) {
      const season = bell.seasons.seasonById(s.seasonPreview);
      if (season) {
        const opt = document.createElement("option");
        opt.value = season.id;
        opt.textContent = season.name[lang];
        snSelect.appendChild(opt);
      }
    }
    snSelect.value = s.seasonPreview || "auto";
    wpSwitch.checked = !!(s.whisper && s.whisper.on);
    wpBedtime.render(s.whisper.bedtime);
    wpFocus.render(s.whisper.focus);
  }

  function currentFromUi() {
    const base = bell.getSettings();
    const minutes = parseInt(thInput.value, 10);
    return {
      events: {
        approval: evApproval.input.checked,
        completion: evCompletion.input.checked,
        sidechat: evSidechat.input.checked,
      },
      thresholdMinutes:
        Number.isFinite(minutes) && minutes > 0
          ? minutes
          : base.thresholdMinutes,
      delivery: dlSelect.value,
      ringCount: Number(rcSelect.value) || 1,
      reRing: rrSelect.value,
      reRingCount: Number(rrcSelect.value) || 1,
      volume: Number(volInput.value),
      awayBoost: evAway.input.checked,
      categoryTag: evCategory.input.checked,
      enterGuard: skSelect.value,
      seasonPreview: snSelect.value,
      whisper: {
        on: wpSwitch.checked,
        // A manual flip of the switch clears the schedule's claim;
        // leaving the switch alone preserves it.
        auto:
          wpSwitch.checked === !!(base.whisper && base.whisper.on)
            ? !!(base.whisper && base.whisper.auto)
            : false,
        bedtime: wpBedtime.value(base.whisper.bedtime),
        focus: wpFocus.value(base.whisper.focus),
      },
    };
  }

  function save() {
    const next = currentFromUi();
    try {
      chrome.storage.local.set({ [bell.storageKey]: next });
    } catch {
      // Orphaned panel after an extension reload/update: stay quiet.
    }
  }

  [
    evApproval.input,
    evCompletion.input,
    evSidechat.input,
    thInput,
    dlSelect,
    rcSelect,
    rrSelect,
    rrcSelect,
    volInput,
    evAway.input,
    evCategory.input,
    skSelect,
    snSelect,
    wpSwitch,
    wpBedtime.check,
    wpBedtime.start,
    wpBedtime.end,
    wpFocus.check,
    wpFocus.start,
    wpFocus.end,
  ].forEach((el) => {
    el.addEventListener("change", save);
  });
  rrSelect.addEventListener("change", updateReRingState);
  testBtn.addEventListener("click", () => bell.testNotify());
  fab.addEventListener("click", () => {
    panel.classList.toggle("open");
    if (panel.classList.contains("open")) render(bell.getSettings());
  });

  // Light dismiss: clicking anywhere outside the extension's own
  // surface closes the panel. Clicks inside the (closed) shadow
  // tree retarget to the host element, so they count as inside.
  document.addEventListener(
    "pointerdown",
    (e) => {
      if (!panel.classList.contains("open")) return;
      if (e.target === host) return;
      panel.classList.remove("open");
    },
    true,
  );
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") panel.classList.remove("open");
  });

  function applyAttention(active) {
    fab.classList.toggle("attention", !!active);
  }
  window.addEventListener("musebell:attention", (e) =>
    applyAttention(e.detail.active),
  );
  applyAttention(bell.isAttention());

  function applyArmed(active) {
    fab.classList.toggle("armed", !!active);
  }
  window.addEventListener("musebell:armed", (e) => applyArmed(e.detail.active));
  applyArmed(bell.isArmed());

  bell.ready.then(() => {
    render(bell.getSettings());
    applySeason(bell.getSeasonId());
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes[bell.storageKey])
      render(bell.getSettings());
  });
})();
