"use strict";

// MuseBell-Duo seasons (content script, loaded before watcher.js).
// A small delight layer: on certain calendar days the floating button
// changes costume and the ring becomes a short melody. The triggers are
// the calendar and the bell's own ringing only — never the content of
// any conversation, so nobody has to wonder whether the extension reads
// their chats (it cannot; it has no access to message text for this).
// The set follows the UI language: Japanese gets the Japanese calendar,
// English gets Western events. Sounds are WebAudio-synthesised note
// sequences (a few hundred bytes each); there are no audio files.

(() => {
  const HAT =
    '<svg width="30" height="24" viewBox="0 0 30 24"><path d="M7 15 L17 3 Q19 1 21 4 L23 8 L26 6 Q27 12 24 15 Q15 19 7 15 Z" fill="#C93A3A"/><ellipse cx="24.5" cy="5" rx="3.4" ry="3.4" fill="#fff"/><path d="M5 15 Q15 20 26 14 L26 18 Q15 23 5 18 Z" fill="#fff"/></svg>';
  const STEM =
    '<svg width="14" height="12" viewBox="0 0 14 12"><path d="M7 11 Q6 5 10 2 L12 4 Q8 6 8.4 11 Z" fill="#3E7A3E"/></svg>';
  const FACE =
    '<svg width="30" height="26" viewBox="0 0 30 26"><path d="M6 8 L11 15 L1 15 Z" fill="#3A2410" transform="translate(2,0)"/><path d="M24 8 L29 15 L19 15 Z" fill="#3A2410" transform="translate(-2,0)"/><path d="M4 19 Q8 16 11 19 Q14 22 17 19 Q20 16 26 19 Q23 25 15 25 Q7 25 4 19 Z" fill="#3A2410"/></svg>';
  const DAIDAI =
    '<svg width="16" height="16" viewBox="0 0 16 16"><circle cx="8" cy="8" r="7" fill="#F08A1D"/><path d="M8 1 Q9 -1 11 -1" stroke="#3E7A3E" stroke-width="1.6" fill="none"/></svg>';
  const HEART_BADGE =
    '<svg width="24" height="24" viewBox="0 0 24 24"><path d="M12 20.5s-6.8-4.4-8.9-8.3C1.7 9.3 3.5 6 6.6 6c1.8 0 3.1 1 3.9 2.1h3c.8-1.1 2.1-2.1 3.9-2.1 3.1 0 4.9 3.3 3.5 6.2-2.1 3.9-8.9 8.3-8.9 8.3z" fill="#fff"/><path d="M12 18.6s-5.4-3.5-7-6.5C3.9 9.9 5.3 7.4 7.7 7.4c1.4 0 2.4.8 3 1.6h2.6c.6-.8 1.6-1.6 3-1.6 2.4 0 3.8 2.5 2.7 4.7-1.6 3-7 6.5-7 6.5z" fill="#E86A8A"/></svg>';
  const FLOWER =
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="#F6C6D8"><circle cx="12" cy="6" r="4"/><circle cx="18" cy="12" r="4"/><circle cx="12" cy="18" r="4"/><circle cx="6" cy="12" r="4"/><circle cx="12" cy="12" r="3" fill="#F2B33D"/></svg>';
  const PETAL =
    '<svg width="16" height="16" viewBox="0 0 24 24"><path d="M12 2 Q20 8 18 15 Q16 22 9 21 Q3 20 4 12 Q5 5 12 2 Z" fill="#F7D3DE"/></svg>';
  const CARP =
    '<svg width="52" height="30" viewBox="0 0 52 30"><line x1="3" y1="4" x2="3" y2="29" stroke="#8A6D3B" stroke-width="1.6"/><circle cx="3" cy="3" r="2.2" fill="#F2C14E"/><path d="M4 6 Q10 4.5 16 6 L16 8.4 Q10 7 4 8.4 Z" fill="#C93A3A"/><path d="M4 9.4 Q10 8 15 9.4 L15 11.6 Q10 10.2 4 11.6 Z" fill="#7FB2E0"/><path d="M8 15 Q26 11 40 13 L48 9 L45 19 L48 29 L40 25 Q26 27 8 23 Q5.5 19 8 15 Z" fill="#3E6FB4"/><ellipse cx="8.6" cy="19" rx="2.2" ry="4" fill="none" stroke="#2C4E7E" stroke-width="1.6"/><path d="M15 15.5 q3.4 3.6 6.8 0 M22 14.6 q3.4 3.6 6.8 0 M29 14.6 q3.4 3.6 6.8 0 M18.5 20 q3.4 3.6 6.8 0 M25.5 19.6 q3.4 3.6 6.8 0" stroke="#BFD6F2" stroke-width="1.3" fill="none"/><circle cx="13.5" cy="18" r="2.6" fill="#fff"/><circle cx="14" cy="18" r="1.3" fill="#22303F"/></svg>';
  const STAR =
    '<svg width="18" height="18" viewBox="0 0 24 24"><path d="M12 2 L14.6 9.2 L22 9.6 L16.2 14.2 L17.8 21.5 L12 17.6 L6.2 21.5 L7.8 14.2 L2 9.6 L9.4 9.2 Z" fill="#F2C14E"/></svg>';
  const EARS =
    '<svg width="30" height="20" viewBox="0 0 30 20"><ellipse cx="9" cy="10" rx="4.2" ry="9.4" fill="#F5EFE2"/><ellipse cx="21" cy="10" rx="4.2" ry="9.4" fill="#F5EFE2"/><ellipse cx="9" cy="10" rx="2" ry="6" fill="#EFA8B8"/><ellipse cx="21" cy="10" rx="2" ry="6" fill="#EFA8B8"/></svg>';
  const EGG =
    '<svg width="24" height="30" viewBox="0 0 16 20"><ellipse cx="8" cy="10" rx="7" ry="9" fill="#B9A7E0"/><path d="M1.5 8 Q8 4.5 14.5 8" stroke="#fff" stroke-width="2" fill="none"/><path d="M1.5 13 Q8 9.5 14.5 13" stroke="#F6C6D8" stroke-width="2" fill="none"/></svg>';
  const CONFETTI =
    '<svg width="20" height="16" viewBox="0 0 20 16"><circle cx="3" cy="4" r="1.6" fill="#F2C14E"/><circle cx="10" cy="2" r="1.6" fill="#E86A8A"/><circle cx="17" cy="5" r="1.6" fill="#7FB2E0"/><path d="M5 10 q2 2 4 0" stroke="#F2C14E" stroke-width="1.6" fill="none"/><path d="M13 12 q2 2 4 0" stroke="#7FB2E0" stroke-width="1.6" fill="none"/></svg>';
  const HORNS =
    '<svg width="30" height="14" viewBox="0 0 30 14"><path d="M4 13 L6 3 Q10 1 11 6 L10 13 Z" fill="#C93A3A"/><path d="M26 13 L24 3 Q20 1 19 6 L20 13 Z" fill="#C93A3A"/></svg>';
  const WHITE_HEART =
    '<svg width="24" height="24" viewBox="0 0 24 24"><path d="M12 20.5s-6.8-4.4-8.9-8.3C1.7 9.3 3.5 6 6.6 6c1.8 0 3.1 1 3.9 2.1h3c.8-1.1 2.1-2.1 3.9-2.1 3.1 0 4.9 3.3 3.5 6.2-2.1 3.9-8.9 8.3-8.9 8.3z" fill="#fff"/><path d="M12 18.6s-5.4-3.5-7-6.5C3.9 9.9 5.3 7.4 7.7 7.4c1.4 0 2.4.8 3 1.6h2.6c.6-.8 1.6-1.6 3-1.6 2.4 0 3.8 2.5 2.7 4.7-1.6 3-7 6.5-7 6.5z" fill="#B9CCE0"/></svg>';
  const SHAMROCK =
    '<svg width="20" height="20" viewBox="0 0 24 24"><g fill="#7CC48F"><circle cx="8" cy="9" r="5"/><circle cx="16" cy="9" r="5"/><circle cx="12" cy="15" r="5"/></g><path d="M12 17 Q12 21 9 23" stroke="#7CC48F" stroke-width="2" fill="none"/></svg>';
  const HYDRANGEA =
    '<svg width="20" height="20" viewBox="0 0 24 24"><circle cx="8" cy="9" r="4.4" fill="#B7A6E8"/><circle cx="16" cy="9" r="4.4" fill="#93B8E8"/><circle cx="12" cy="15" r="4.4" fill="#C9BDF2"/><circle cx="17" cy="15" r="3.4" fill="#A8C6EC"/></svg>';
  const FIREWORK =
    '<svg width="22" height="22" viewBox="0 0 24 24"><g stroke="#F2C14E" stroke-width="1.8" stroke-linecap="round"><path d="M12 3v5M12 16v5M3 12h5M16 12h5M5.6 5.6l3.5 3.5M14.9 14.9l3.5 3.5M18.4 5.6l-3.5 3.5M9.1 14.9l-3.5 3.5"/></g><circle cx="12" cy="12" r="2.2" fill="#E86A4A"/></svg>';
  const LANTERN =
    '<svg width="18" height="22" viewBox="0 0 18 22"><rect x="2" y="3" width="14" height="16" rx="7" fill="#E8862E"/><path d="M4.5 8h9M4.5 14h9" stroke="#B85E14" stroke-width="1.4"/><rect x="6" y="0.8" width="6" height="2.4" rx="1" fill="#8A5A33"/><rect x="6" y="18.8" width="6" height="2.4" rx="1" fill="#8A5A33"/></svg>';
  const CHITOSE =
    '<svg width="14" height="26" viewBox="0 0 14 26"><rect x="4" y="1" width="6" height="24" rx="3" fill="#fff"/><rect x="4" y="7" width="6" height="3.4" fill="#C93A3A"/><rect x="4" y="15" width="6" height="3.4" fill="#C93A3A"/></svg>';
  const LEAF =
    '<svg width="22" height="22" viewBox="0 0 24 24"><path d="M12 2l2.4 4.8 5.2-1.7-2.1 4.7 3.7 3.7-5.4.4-1.1 5.2L12 14.9l-2.7 4.2-1.1-5.2-5.4-.4 3.7-3.7L4.4 5.1l5.2 1.7z" fill="#E8862E"/><path d="M12 15v6" stroke="#B85E14" stroke-width="1.6"/></svg>';
  const TEMPLE_BELL =
    '<svg width="20" height="22" viewBox="0 0 20 22"><rect x="8" y="0.6" width="4" height="3" rx="1" fill="#A87F2D"/><path d="M4 8 Q4 3.6 10 3.6 Q16 3.6 16 8 L16 15 L17.6 18.4 L2.4 18.4 L4 15 Z" fill="#A87F2D"/><circle cx="7" cy="15.6" r="0.9" fill="#8A6520"/><circle cx="13" cy="15.6" r="0.9" fill="#8A6520"/></svg>';
  const HEART_FLOAT =
    '<svg viewBox="0 0 24 24" fill="#E86A8A"><path d="M12 21s-7.5-4.9-9.8-9.2C.6 8.6 2.6 5 6.1 5c2 0 3.4 1.1 4.2 2.3h3.4C14.5 6.1 15.9 5 17.9 5c3.5 0 5.5 3.6 3.9 6.8C19.5 16.1 12 21 12 21z" transform="scale(0.92) translate(1,0)"/></svg>';

  // range: [startMonth, startDay, endMonth, endDay] (may cross the year),
  // or the string "easter" (Easter Sunday +/- 1 day, by computus).
  // melody: { tempo (seconds per beat), bell (add the bell partial),
  // pluck (shorter decay), notes: [midiNote, beats][] }.
  const SEASONS = [
    {
      id: "newyear-ja",
      name: { ja: "正月", en: "New Year (Japan)" },
      locales: ["ja"],
      range: [1, 1, 1, 3],
      bg: "#F5EFE2",
      bellStroke: "#1E4A7A",
      badge: DAIDAI,
      badgeStyle: "top:-7px;left:50%;margin-left:-8px;",
      melody: {
        tempo: 0.3,
        pluck: true,
        notes: [
          [74, 0.5],
          [77, 0.5],
          [76, 0.5],
          [72, 0.5],
          [74, 1.4],
        ],
      },
    },
    {
      id: "setsubun",
      name: { ja: "節分", en: "Setsubun" },
      locales: ["ja"],
      range: [2, 2, 2, 3],
      bg: "#F3E5CF",
      bellStroke: "#1E4A7A",
      badge: HORNS,
      badgeStyle: "top:-8px;left:50%;margin-left:-15px;",
      melody: {
        tempo: 0.24,
        pluck: true,
        notes: [
          [55, 1],
          [64, 0.7],
          [67, 0.7],
          [64, 1.2],
        ],
      },
    },
    {
      id: "newyear-en",
      name: { ja: "New Year（英語）", en: "New Year" },
      locales: ["en"],
      range: [12, 31, 1, 1],
      bg: "#1E4A7A",
      badge: CONFETTI,
      badgeStyle: "top:-8px;right:-7px;",
      melody: {
        tempo: 0.36,
        notes: [
          [72, 0.5],
          [77, 0.5],
          [77, 0.5],
          [77, 0.5],
          [81, 0.5],
          [79, 1.3],
        ],
      },
    },
    {
      id: "valentine",
      name: { ja: "バレンタイン", en: "Valentine's Day" },
      locales: ["ja", "en"],
      range: [2, 7, 2, 14],
      bg: "#C24E6D",
      badge: HEART_BADGE,
      badgeStyle: "bottom:-6px;right:-7px;",
      heart: true,
      melody: {
        tempo: 0.4,
        notes: [
          [76, 0.7],
          [80, 1.5],
        ],
      },
    },
    {
      id: "whiteday",
      name: { ja: "ホワイトデー", en: "White Day" },
      locales: ["ja"],
      range: [3, 12, 3, 14],
      bg: "#DCE9F5",
      bellStroke: "#1E4A7A",
      badge: WHITE_HEART,
      badgeStyle: "bottom:-6px;right:-7px;",
      melody: {
        tempo: 0.36,
        notes: [
          [72, 0.8],
          [76, 0.8],
          [79, 1.4],
        ],
      },
    },
    {
      id: "hina",
      name: { ja: "ひな祭り", en: "Hinamatsuri" },
      locales: ["ja"],
      range: [2, 21, 3, 3],
      bg: "#D9819B",
      badge: FLOWER,
      badgeStyle: "top:-7px;right:-6px;",
      melody: {
        tempo: 0.32,
        notes: [
          [84, 0.5],
          [81, 0.5],
          [79, 0.5],
          [81, 1.3],
        ],
      },
    },
    {
      id: "stpatricks",
      name: { ja: "セントパトリックスデー（英語）", en: "St. Patrick's Day" },
      locales: ["en"],
      range: [3, 16, 3, 17],
      bg: "#2E7D4F",
      badge: SHAMROCK,
      badgeStyle: "top:-7px;right:-6px;",
      melody: {
        tempo: 0.22,
        notes: [
          [67, 0.5],
          [69, 0.5],
          [71, 0.5],
          [72, 0.5],
          [71, 0.5],
          [69, 1],
        ],
      },
    },
    {
      id: "sakura",
      name: { ja: "桜", en: "Cherry blossom" },
      locales: ["ja"],
      range: [3, 25, 4, 10],
      bg: "#DFA5B8",
      badge: PETAL,
      badgeStyle: "top:-5px;right:-4px;transform:rotate(20deg);",
      melody: {
        tempo: 0.3,
        notes: [
          [72, 0.4],
          [76, 0.4],
          [79, 0.4],
          [76, 0.4],
          [81, 0.4],
          [79, 1.2],
        ],
      },
    },
    {
      id: "easter",
      name: { ja: "イースター（英語）", en: "Easter" },
      locales: ["en"],
      range: "easter",
      bg: "#7A6FB0",
      badge: EGG,
      badgeStyle: "top:-13px;right:-7px;",
      melody: {
        tempo: 0.3,
        bell: true,
        notes: [
          [72, 0.4],
          [76, 0.4],
          [79, 0.4],
          [84, 1.2],
        ],
      },
    },
    {
      id: "kodomo",
      name: { ja: "こどもの日", en: "Children's Day" },
      locales: ["ja"],
      range: [4, 29, 5, 5],
      bg: "#4E7FC4",
      badge: CARP,
      badgeStyle: "top:-21px;left:50%;margin-left:-26px;",
      melody: {
        tempo: 0.3,
        bell: true,
        notes: [
          [72, 0.4],
          [74, 0.4],
          [76, 0.4],
          [79, 1.2],
        ],
      },
    },
    {
      id: "tsuyu",
      name: { ja: "梅雨", en: "Tsuyu (rainy season)" },
      locales: ["ja"],
      range: [6, 1, 6, 30],
      bg: "#7E93A8",
      badge: HYDRANGEA,
      badgeStyle: "top:-6px;right:-5px;",
      melody: {
        tempo: 0.3,
        pluck: true,
        notes: [
          [76, 0.6],
          [72, 0.5],
          [69, 0.5],
          [67, 1.1],
        ],
      },
    },
    {
      id: "tanabata",
      name: { ja: "七夕", en: "Tanabata" },
      locales: ["ja"],
      range: [7, 1, 7, 7],
      bg: "#14264C",
      badge: STAR,
      badgeStyle: "top:-7px;right:-6px;",
      melody: {
        tempo: 0.34,
        bell: true,
        notes: [
          [72, 0.5],
          [72, 0.5],
          [79, 0.5],
          [79, 0.5],
          [81, 0.5],
          [81, 0.5],
          [79, 1.4],
        ],
      },
    },
    {
      id: "july4",
      name: { ja: "独立記念日（英語）", en: "Independence Day" },
      locales: ["en"],
      range: [7, 3, 7, 4],
      bg: "#1E4A7A",
      badge: FIREWORK,
      badgeStyle: "top:-8px;right:-7px;",
      melody: {
        tempo: 0.26,
        bell: true,
        notes: [
          [72, 0.5],
          [76, 0.5],
          [79, 0.5],
          [84, 1.3],
        ],
      },
    },
    {
      id: "obon",
      name: { ja: "お盆", en: "Obon" },
      locales: ["ja"],
      range: [8, 13, 8, 16],
      bg: "#2E3A5C",
      badge: LANTERN,
      badgeStyle: "bottom:-7px;right:-5px;",
      melody: {
        tempo: 0.4,
        notes: [
          [62, 1],
          [65, 1],
          [69, 1],
          [65, 1.5],
        ],
      },
    },
    {
      id: "tsukimi",
      name: { ja: "お月見", en: "Tsukimi (moon viewing)" },
      locales: ["ja"],
      range: [9, 15, 9, 21],
      bg: "#D9A92C",
      badge: EARS,
      badgeStyle: "top:-15px;left:50%;margin-left:-15px;",
      melody: {
        tempo: 0.55,
        notes: [
          [69, 1],
          [76, 1.6],
        ],
      },
    },
    {
      id: "halloween",
      name: { ja: "ハロウィン", en: "Halloween" },
      locales: ["ja", "en"],
      range: [10, 16, 10, 31],
      bg: "#E07B2A",
      badge: STEM,
      badgeStyle: "top:-8px;left:50%;margin-left:-7px;",
      face: FACE,
      melody: {
        tempo: 0.42,
        notes: [
          [69, 0.6],
          [72, 0.6],
          [70, 0.6],
          [69, 1.4],
          [64, 1.6],
        ],
      },
    },
    {
      id: "shichigosan",
      name: { ja: "七五三", en: "Shichi-Go-San" },
      locales: ["ja"],
      range: [11, 13, 11, 17],
      bg: "#C73E2C",
      badge: CHITOSE,
      badgeStyle: "bottom:-8px;right:-4px;transform:rotate(18deg);",
      melody: {
        tempo: 0.26,
        bell: true,
        notes: [
          [72, 0.5],
          [74, 0.5],
          [76, 0.5],
          [79, 1.2],
        ],
      },
    },
    {
      id: "thanksgiving",
      name: { ja: "感謝祭（英語）", en: "Thanksgiving" },
      locales: ["en"],
      range: "thanksgiving",
      bg: "#8A5A33",
      badge: LEAF,
      badgeStyle: "bottom:-6px;right:-6px;",
      melody: {
        tempo: 0.36,
        notes: [
          [65, 0.8],
          [69, 0.8],
          [72, 0.8],
          [69, 1.4],
        ],
      },
    },
    {
      id: "christmas",
      name: { ja: "クリスマス", en: "Christmas" },
      locales: ["ja", "en"],
      range: [12, 24, 12, 25],
      bg: "#1E4A7A",
      badge: HAT,
      badgeStyle: "top:-11px;right:-9px;transform:rotate(14deg);",
      melody: {
        tempo: 0.34,
        bell: true,
        notes: [
          [76, 0.5],
          [76, 0.5],
          [76, 1],
          [76, 0.5],
          [76, 0.5],
          [76, 1],
          [76, 0.5],
          [79, 0.5],
          [72, 0.75],
          [74, 0.25],
          [76, 1.6],
        ],
      },
    },
    {
      id: "joyanokane",
      name: { ja: "除夜の鐘", en: "New Year's Eve temple bell" },
      locales: ["ja"],
      range: [12, 31, 12, 31],
      bg: "#33393F",
      bellStroke: "#C9A227",
      badge: TEMPLE_BELL,
      badgeStyle: "bottom:-7px;right:-6px;",
      melody: {
        tempo: 1.0,
        temple: true,
        notes: [
          [55, 1.6],
          [55, 2.4],
        ],
      },
    },
    // Anytime costumes: no calendar date (range: null), so Auto never
    // picks them — they exist to be chosen and kept, which is half the
    // fun. Available in both languages, so the catalogue feels just as
    // rich either way.
    {
      id: "birthday",
      name: { ja: "誕生日", en: "Birthday" },
      locales: ["ja", "en"],
      range: null,
      bg: "#D9718F",
      badge:
        '<svg width="22" height="24" viewBox="0 0 22 24"><path d="M11 3 L18 20 Q11 23 4 20 Z" fill="#E86A8A"/><path d="M7.5 12 L16 10.5 L17 14 L8.5 15.5 Z" fill="#F2C14E"/><circle cx="11" cy="3" r="3" fill="#7FB2E0"/></svg>',
      badgeStyle: "top:-12px;right:-6px;transform:rotate(10deg);",
      melody: {
        tempo: 0.32,
        notes: [
          [67, 0.75],
          [67, 0.25],
          [69, 1],
          [67, 1],
          [72, 1],
          [71, 1.6],
        ],
      },
    },
    {
      id: "cat",
      name: { ja: "ねこ", en: "Cat" },
      locales: ["ja", "en"],
      range: null,
      bg: "#6E6E82",
      badge:
        '<svg width="30" height="14" viewBox="0 0 30 14"><path d="M2 13 L4 2 L12 8 L13 13 Z" fill="#55556A"/><path d="M28 13 L26 2 L18 8 L17 13 Z" fill="#55556A"/><path d="M5 10 L6 5 L9.5 8 Z" fill="#EFA8B8"/><path d="M25 10 L24 5 L20.5 8 Z" fill="#EFA8B8"/></svg>',
      badgeStyle: "top:-8px;left:50%;margin-left:-15px;",
      melody: {
        tempo: 0.3,
        notes: [
          [76, 0.35],
          [72, 0.6],
          [76, 0.35],
          [79, 0.9],
        ],
      },
    },
    {
      id: "crown",
      name: { ja: "王冠", en: "Crown" },
      locales: ["ja", "en"],
      range: null,
      bg: "#5B4A8A",
      badge:
        '<svg width="26" height="18" viewBox="0 0 26 18"><path d="M2 15 L3 5 L8.5 10 L13 3 L17.5 10 L23 5 L24 15 Z" fill="#F2C14E"/><circle cx="13" cy="12.5" r="1.8" fill="#C24E6D"/><circle cx="5.5" cy="12.5" r="1.3" fill="#4E7FC4"/><circle cx="20.5" cy="12.5" r="1.3" fill="#4E7FC4"/></svg>',
      badgeStyle: "top:-11px;left:50%;margin-left:-13px;",
      melody: {
        tempo: 0.28,
        bell: true,
        notes: [
          [72, 0.3],
          [76, 0.3],
          [79, 0.3],
          [84, 1.2],
        ],
      },
    },
    {
      id: "snow",
      name: { ja: "雪", en: "Snow" },
      locales: ["ja", "en"],
      range: null,
      bg: "#7FA8D0",
      badge:
        '<svg width="20" height="20" viewBox="0 0 24 24" stroke="#fff" stroke-width="2" stroke-linecap="round" fill="none"><path d="M12 2 V22 M4 6 L20 18 M20 6 L4 18 M12 2 l-2.5 2.5 M12 2 l2.5 2.5 M12 22 l-2.5 -2.5 M12 22 l2.5 -2.5"/></svg>',
      badgeStyle: "top:-7px;right:-6px;",
      melody: {
        tempo: 0.34,
        bell: true,
        notes: [
          [88, 0.4],
          [84, 0.4],
          [81, 0.4],
          [79, 1.2],
        ],
      },
    },
    {
      id: "rainbow",
      name: { ja: "虹", en: "Rainbow" },
      locales: ["ja", "en"],
      range: null,
      bg: "#4E7FC4",
      badge:
        '<svg width="26" height="16" viewBox="0 0 26 16"><path d="M3 15 A10 10 0 0 1 23 15" fill="none" stroke="#E86A6A" stroke-width="3"/><path d="M6.5 15 A6.5 6.5 0 0 1 19.5 15" fill="none" stroke="#F2C14E" stroke-width="3"/><path d="M10 15 A3 3 0 0 1 16 15" fill="none" stroke="#5FA86A" stroke-width="3"/></svg>',
      badgeStyle: "top:-9px;left:50%;margin-left:-13px;",
      melody: {
        tempo: 0.26,
        bell: true,
        notes: [
          [72, 0.25],
          [74, 0.25],
          [76, 0.25],
          [77, 0.25],
          [79, 0.25],
          [81, 0.25],
          [83, 0.25],
          [84, 1],
        ],
      },
    },
  ];

  // Easter Sunday by the Gregorian computus.
  function easterSunday(year) {
    const a = year % 19;
    const b = Math.floor(year / 100);
    const c = year % 100;
    const d = Math.floor(b / 4);
    const e = b % 4;
    const f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4);
    const k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31); // 3=March, 4=April
    const day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(year, month - 1, day);
  }

  // Thanksgiving: the fourth Thursday of November (US).
  function thanksgivingDay(year) {
    const first = new Date(year, 10, 1);
    const offset = (4 - first.getDay() + 7) % 7; // days to first Thursday
    return new Date(year, 10, 1 + offset + 21);
  }

  function matches(season, date) {
    if (!season.range) return false; // Anytime costume: never auto-picked.
    if (season.range === "easter") {
      const sunday = easterSunday(date.getFullYear());
      const diffDays = Math.round(
        (new Date(date.getFullYear(), date.getMonth(), date.getDate()) -
          sunday) /
          86400000,
      );
      return diffDays >= -1 && diffDays <= 1;
    }
    if (season.range === "thanksgiving") {
      const day = thanksgivingDay(date.getFullYear());
      const diffDays = Math.round(
        (new Date(date.getFullYear(), date.getMonth(), date.getDate()) - day) /
          86400000,
      );
      return diffDays >= 0 && diffDays <= 1;
    }
    const [sm, sd, em, ed] = season.range;
    const m = date.getMonth() + 1;
    const d = date.getDate();
    const afterStart = m > sm || (m === sm && d >= sd);
    const beforeEnd = m < em || (m === em && d <= ed);
    // A range can cross the year boundary (Dec 31 -> Jan 1).
    if (sm > em || (sm === em && sd > ed)) return afterStart || beforeEnd;
    return afterStart && beforeEnd;
  }

  function seasonFor(date, lang) {
    for (const season of SEASONS) {
      if (!season.locales.includes(lang)) continue;
      if (matches(season, date)) return season;
    }
    return null;
  }

  function seasonById(id) {
    return SEASONS.find((s) => s.id === id) || null;
  }

  globalThis.MuseBellSeasons = {
    SEASONS,
    seasonFor,
    seasonById,
    thanksgivingDay,
    easterSunday,
    heartSvg: HEART_FLOAT,
  };
})();
