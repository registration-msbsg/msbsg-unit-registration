const SUPABASE_URL = "https://fcuenoxxcowbljhelrgv.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_lE60Uf_5BwBBzxjtUd0tpg_SvQqN-ag";

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const sessionState = {
  userId: null,
  username: "",
  fullName: "",
  role: "",
  districtName: null,
  officeTitleMr: "महाराष्ट्र राज्य भारत स्काऊटस् आणि गाईडस्",
  officeSubtitleMr: "राज्य मुख्यालय, मुंबई",
  get isStateLevel() {
    return ["developer", "state_admin", "state_viewer"].includes(this.role);
  },
  get canEditData() {
    return this.role === "district_admin" && Boolean(this.districtName);
  },
  get canEditRegistrations() {
    return this.role === "district_admin" && Boolean(this.districtName);
  },
  get canManageUsers() {
    return ["developer", "state_admin"].includes(this.role);
  }
};

function escapeHtml(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// =========================================================
// BUILT-IN MARATHI TYPING ENGINE (C-DAC ISM GODREJ1 + PHONETIC)
// =========================================================
let marathiInputMode = localStorage.getItem("bsg_marathi_mode") || "off";

function setMarathiTypingMode(mode) {
  marathiInputMode = mode || "off";
  localStorage.setItem("bsg_marathi_mode", marathiInputMode);
  const sel = document.getElementById("marathiTypingMode");
  if (sel) {
    sel.value = marathiInputMode;
    if (marathiInputMode === "off") {
      sel.style.background = "#fef3c7";
      sel.style.color = "#92400e";
      sel.style.borderColor = "#f59e0b";
    } else {
      sel.style.background = "#dcfce7";
      sel.style.color = "#14532d";
      sel.style.borderColor = "#16a34a";
    }
  }
}

// Exact C-DAC GIST Floating Keyboard (Godrej1 Layout)
const GODREJ1_MAP = {
  // Top row (0-9 unshifted remain standard English digits 0-9)
  "`": "़", "~": "र्",
  "!": "ङ", "@": "/", "#": ":", "$": "=", "%": "-",
  "^": "\"", "&": "(", "*": ")", "(": "त्र", ")": "ऋ",
  "-": ".", "_": "'", "=": ".", "+": "द्य",

  // QWERTY row
  "q": "ु", "w": "ू", "W": "\u0945",
  "e": "म", "E": "म्",
  "r": "त", "R": "त्",
  "t": "ज", "T": "ज्",
  "y": "ल", "Y": "ल्",
  "u": "न", "U": "न्",
  "i": "प", "I": "प्",
  "o": "व", "O": "व्",
  "p": "च", "P": "च्",
  "[": "ख्", "{": "क्ष्",
  "]": ",", "}": "द्व",
  "\\": "ृ", "|": "\u094D",

  // ASDF row
  "a": "ं", "A": "ा",
  "s": "े", "S": "ै",
  "d": "क", "D": "क्",
  "f": "\u093F", "F": "थ्",
  "g": "ह", "G": "ळ",
  "h": "ी", "H": "भ्",
  "j": "र", "J": "श्र",
  "k": "ा", "K": "ज्ञ",
  "l": "स", "L": "स्",
  ";": "य", ":": "य्",
  "'": "श्", "\"": "ष्",

  // ZXCV row
  "z": "्र", "Z": "र्",
  "x": "ग", "X": "ग्",
  "c": "ब", "C": "ब्",
  "v": "अ", "V": "ट",
  "b": "इ", "B": "ठ",
  "n": "द", "N": "छ",
  "m": "उ", "M": "ड",
  ",": "ए", "<": "ढ",
  ".": "ण्", ">": "झ",
  "/": "ध्", "?": "घ्"
};


// === GODREJ1_RAKAR_MATRA_FIX ===
function __msbsgFixRakarMatraOrder(text) {
  const CONS_RE = "[\u0915-\u0939\u0958-\u095F]";
  return String(text || "")
    .replace(new RegExp("(" + CONS_RE + ")\u093F\u094D\u0930", "g"), "$1\u094D\u0930\u093F")
    .replace(new RegExp("(" + CONS_RE + ")\uE001\u094D\u0930", "g"), "$1\u094D\u0930\u093F")
    .replace(new RegExp("(" + CONS_RE + ")\uE001\u0930\u094D", "g"), "$1\u094D\u0930\u093F")
    .replace(new RegExp("(" + CONS_RE + ")\u094D\u0930\uE001", "g"), "$1\u094D\u0930\u093F")
    .replace(new RegExp("(" + CONS_RE + ")\uE001(" + CONS_RE + "\u094D\u0930)", "g"), "$1$2\u093F");
}

function applyGodrej1Composition(beforeText, insertStr) {
  let left = beforeText;
  if (insertStr === "\u094D\u0930" || insertStr === "्र") {
    const m = left.match(/([\u0915-\u0939\u0958-\u095F])\uE001$/);
    if (m) return left.slice(0, -2) + m[1] + "\u094D\u0930\u093F";
  }

  // 1. 'ा' (k or A) after half-consonant (्) -> strip halant to form full consonant
  //    (श् + ा = श, ख् + ा = ख, ण् + ा = ण, ध् + ा = ध, क्ष् + ा = क्ष, य् + ा = य)
  if (insertStr === "ा") {
    if (/(?:द्य|क्ष|ज्ञ|श्र|त्र|द्व)$/.test(left)) {
      return left + "ा";
    }
    if (left.endsWith("\u094D")) {
      left = left.slice(0, -1);
      // If a pending short-i marker (\uE001) precedes this completed consonant, attach 'ि' right here
      return left.replace(/\uE001((?:[\u0915-\u0939\u0958-\u095F]\u094D)*[\u0915-\u0939\u0958-\u095F])$/, "$1\u093F");
    }
    if (left.endsWith("अ")) return left.slice(0, -1) + "आ";
    if (left.endsWith("ए")) return left.slice(0, -1) + "ऐ";
    if (left.endsWith("ओ")) return left.slice(0, -1) + "औ";
  }

  // 2. Vowel combinations: उ + ू = ऊ, इ + ी = ई, अ + े = ए, आ + े = ओ, आ + ै = औ, अ + ॉ = ऑ
  if (insertStr === "ू" && left.endsWith("उ")) return left.slice(0, -1) + "ऊ";
  if (insertStr === "ी" && left.endsWith("इ")) return left.slice(0, -1) + "ई";
  if (insertStr === "े" && left.endsWith("अ")) return left.slice(0, -1) + "ए";
  if (insertStr === "ै" && left.endsWith("अ")) return left.slice(0, -1) + "ऐ";
  if (insertStr === "े" && left.endsWith("आ")) return left.slice(0, -1) + "ओ";
  if (insertStr === "ै" && left.endsWith("आ")) return left.slice(0, -1) + "औ";
  if (insertStr === "ॉ" && left.endsWith("अ")) return left.slice(0, -1) + "ऑ";
  if (insertStr === "ॉ" && left.endsWith("अ")) return left.slice(0, -1) + "ऑ";

  // 2b. इ + र् (or र् after इ) -> ई
  if (insertStr === "र्" && left.endsWith("इ")) return left.slice(0, -1) + "ई";

  // 3. Reph 'र्' (Z / | / ~): shift 'र्' before the preceding consonant cluster + matras (पि + र् -> र्पि)
  if (insertStr === "र्") {
    const m = left.match(/((?:[\u0915-\u0939\u0958-\u095F]\u094D)*[\u0915-\u0939\u0958-\u095F][\u093E-\u094C\u0955-\u0957]*)$/);
    if (m) {
      const syllable = m[1];
      return left.slice(0, left.length - syllable.length) + "र्" + syllable;
    }
  }

  // 4. Short-i ('f'): use an internal marker \uE001 while waiting for the single consonant
  //    so 'ि' attaches ONLY to that immediate consonant (नि in युनिट, लि in लिडर) and never jumps further!
  if (insertStr === "\u093F") {
    if (/(?:[\u0915-\u0939\u0958-\u095F]\u094D)*[\u0915-\u0939\u0958-\u095F]\u094D\u0930$/.test(left)) {
      return left + "\u093F";
    }
    return left + "\uE001";
  }

  let combined = left + insertStr;
  if (insertStr === "\u094D" && left.endsWith("\u093F")) {
    const baseMatch = left.match(/^([\s\S]*?)([\u0915-\u0939\u0958-\u095F](?:\u094D\u0930)?)\u093F$/);
    if (baseMatch) {
      combined = baseMatch[1] + baseMatch[2] + "\u094D";
    }
  }

  if (!combined.endsWith("\u094D")) {
    return combined.replace(/\uE001((?:[\u0915-\u0939\u0958-\u095F]\u094D)*[\u0915-\u0939\u0958-\u095F])$/, "$1\u093F");
  }

  return __msbsgFixRakarMatraOrder(combined.replace(/इर्|र्इ/g, "ई"));
}

// Phonetic Marathi transliteration helper (for "phonetic" mode)
function phoneticWordToMarathi(word) {
  if (!word || !/[a-zA-Z]/.test(word)) return word;
  const presets = {
    shri: "श्री", "shri.": "श्री.", sri: "श्री", "sri.": "श्री.",
    smt: "सौ.", "smt.": "सौ.", sou: "सौ.", "sou.": "सौ.",
    ku: "कु.", "ku.": "कु.", dr: "डॉ.", "dr.": "डॉ.",
    sunil: "सुनिल", pande: "पांडे", mahatma: "महात्मा", phule: "फुले",
    vidyalaya: "विद्यालय", vidyalay: "विद्यालय", prathmik: "प्राथमिक",
    madhyamik: "माध्यमिक", uchcha: "उच्च", shala: "शाळा",
    zilla: "जिल्हा", parishad: "परिषद", scout: "स्काऊट", guide: "गाईड",
    cub: "कब", bulbul: "बुलबुल", rover: "रोव्हर", ranger: "रेंजर", bunny: "बनी",
    amravati: "अमरावती", achalpur: "अचलपूर", morshi: "मोर्शी", warud: "वरुड",
    daryapur: "दर्यापूर", anjangaon: "अंजनगांवसूर्जी", chandur: "चांदूर",
    chikhaldara: "चिखलदरा", dharni: "धारणी", tiwsa: "तिवसा", bhatkuli: "भातकुली"
  };
  const lw = word.toLowerCase();
  if (presets[lw]) return presets[lw];

  const cons = [
    ["ksh", "क्ष"], ["dny", "ज्ञ"], ["shr", "श्र"], ["tra", "त्र"], ["tr", "त्र्"],
    ["kh", "ख"], ["gh", "घ"], ["chh", "छ"], ["ch", "च"], ["jh", "झ"],
    ["th", "थ"], ["dh", "ध"], ["ph", "फ"], ["bh", "भ"], ["sh", "श"],
    ["k", "क"], ["g", "ग"], ["j", "ज"], ["t", "त"], ["d", "द"], ["n", "न"],
    ["p", "प"], ["f", "फ"], ["b", "ब"], ["m", "म"], ["y", "य"], ["r", "र"],
    ["l", "ल"], ["v", "व"], ["w", "व"], ["s", "स"], ["h", "ह"]
  ];
  const vowelsInit = [
    ["aa", "आ"], ["ai", "ऐ"], ["au", "औ"], ["ee", "ई"], ["oo", "ऊ"],
    ["a", "अ"], ["i", "इ"], ["u", "उ"], ["e", "ए"], ["o", "ओ"]
  ];
  const matras = [
    ["aa", "ा"], ["ai", "ै"], ["au", "ौ"], ["ee", "ी"], ["oo", "ू"],
    ["i", "ि"], ["u", "ु"], ["e", "े"], ["o", "ो"], ["a", ""]
  ];

  let out = "";
  let i = 0;
  const s = word;
  while (i < s.length) {
    const sub = s.slice(i).toLowerCase();
    let matchedCons = null;
    for (const [lat, dev] of cons) {
      if (sub.startsWith(lat)) {
        matchedCons = [lat, dev];
        break;
      }
    }
    if (matchedCons) {
      out += matchedCons[1];
      i += matchedCons[0].length;
      const vSub = s.slice(i).toLowerCase();
      let matchedMatra = null;
      for (const [vLat, vDev] of matras) {
        if (vSub.startsWith(vLat)) {
          matchedMatra = [vLat, vDev];
          break;
        }
      }
      if (matchedMatra) {
        if (out.endsWith("्")) out = out.slice(0, -1);
        out += matchedMatra[1];
        i += matchedMatra[0].length;
      } else if (i < s.length && /[a-zA-Z]/.test(s[i]) && !out.endsWith("्")) {
        out += "्";
      }
      continue;
    }

    let matchedVowel = null;
    for (const [vLat, vDev] of vowelsInit) {
      if (sub.startsWith(vLat)) {
        matchedVowel = [vLat, vDev];
        break;
      }
    }
    if (matchedVowel) {
      out += matchedVowel[1];
      i += matchedVowel[0].length;
      continue;
    }

    out += s[i];
    i++;
  }
  return out;
}

(function installMarathiKeyboardHandler() {
  const SKIP_IDS = new Set([
    "regReceiptNo", "regLeaderMobile", "regAsstMobile",
    "regLeaderWarrant", "regAsstWarrant", "mSchPin",
    "mSchUdise", "mSchBsg", "usernameInput"
  ]);

  document.addEventListener(
    "keydown",
    (e) => {
      if (e.altKey && (e.key === "m" || e.key === "M")) {
        e.preventDefault();
        const order = ["off", "remington", "phonetic"];
        const next = order[(order.indexOf(marathiInputMode) + 1) % order.length];
        setMarathiTypingMode(next);
        return;
      }

      const el = e.target;
      if (!el || el.tagName !== "INPUT" || el.readOnly || el.disabled || el.type !== "text") return;
      if (SKIP_IDS.has(el.id)) return;
      if (marathiInputMode === "off" || e.ctrlKey || e.altKey || e.metaKey) return;

      // MODE 1: C-DAC ISM GODREJ1 TYPEWRITER
      if (marathiInputMode === "remington") {
        if (e.key.length !== 1) return;
        // Clean up any dangling \uE001 marker if user presses Space
        if (e.key === " ") {
          if (el.value.includes("\uE001")) {
            el.value = __msbsgFixRakarMatraOrder(el.value.replace(/\uE001/g, "\u093F"));
          }
          return;
        }
        if (e.key >= "0" && e.key <= "9") return;

        if (e.shiftKey && (e.code === "KeyQ" || e.key === "Q" || e.key === "q")) {
          e.preventDefault();
          e.stopImmediatePropagation();
          const start = el.selectionStart ?? el.value.length;
          const end = el.selectionEnd ?? start;
          const rawLeft = el.value.slice(0, start);
          const right = el.value.slice(end);
          const left = rawLeft.replace(/\uE001+$/g, "");
          let nextLeft = null;
          if (left.endsWith("\u0909")) nextLeft = left.slice(0, -1) + "\u090A";          // उ -> ऊ
          else if (left.endsWith("\u092A")) nextLeft = left.slice(0, -1) + "\u092B";     // प -> फ
          else if (left.endsWith("\u0930")) nextLeft = left.slice(0, -1) + "\u0930\u0941"; // र -> रु
          if (nextLeft !== null) {
            el.value = __msbsgFixRakarMatraOrder(nextLeft + right);
            const caret = Math.min(el.value.length, nextLeft.length);
            try { el.setSelectionRange(caret, caret); } catch (_) {}
            el.dispatchEvent(new Event("input", { bubbles: true }));
          }
          return;
        }
        const mapped = GODREJ1_MAP[e.key];
        if (mapped === undefined) return;

        e.preventDefault();
        const start = el.selectionStart ?? el.value.length;
        const end = el.selectionEnd ?? start;
        const left = el.value.slice(0, start);
        const right = el.value.slice(end);

        const newLeft = applyGodrej1Composition(left, mapped);
        const fixedFull = __msbsgFixRakarMatraOrder(newLeft + right);
        el.value = fixedFull;
        const newPos = Math.min(fixedFull.length, newLeft.length + (fixedFull.length - (newLeft + right).length));
        try {
          el.setSelectionRange(newPos, newPos);
        } catch (_) {}
        el.dispatchEvent(new Event("input", { bubbles: true }));
        return;
      }

      // MODE 2: PHONETIC TRANSLITERATION (WITH GOOGLE IME-STYLE POPUP)
      if (marathiInputMode === "phonetic") {
        const MARATHI_NUMS = ["१", "२", "३", "४", "५", "६", "७", "८", "९"];
        const PHONETIC_HINTS = {
          skauts: ["स्काऊँट्स", "स्काउट्स", "स्काऊटस्"],
          scout: ["स्काऊट", "स्काउट"],
          guide: ["गाईड", "गाइड"],
          amravati: ["अमरावती", "अमरावतीचा"],
          akola: ["अकोला", "अकोल्याचा"],
          nagpur: ["नागपूर", "नागपूरचा"],
          rajura: ["राजुरा"],
          chandur: ["चांदूर", "चांदूररेल्वे"],
          maharashtra: ["महाराष्ट्र", "महाराष्ट्रातील"],
          bharat: ["भारत", "भारतीय"],
          shri: ["श्री", "श्री."],
          jilha: ["जिल्हा", "जिल्ह्याचे"],
          taluka: ["तालुका", "तालुक्याचा"]
        };

        if (!window.__msbsgPhoneticIme) {
          const cache = new Map();
          const state = {
            seq: 0,
            el: null,
            box: null,
            items: [],
            index: 0,
            page: 0,
            pageSize: 5,
            start: 0,
            end: 0,
            rawWord: "",
            skipInput: false
          };

          const esc = (s) =>
            String(s ?? "").replace(/[&<>"']/g, (c) => ({
              "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
            }[c]));

          const ensureBox = () => {
            if (state.box) return state.box;
            const box = document.createElement("div");
            box.id = "msbsgPhoneticPopup";
            box.style.cssText = [
              "position:fixed", "z-index:99999", "display:none",
              "min-width:155px", "max-width:260px", "background:#ffffff",
              "border:1px solid #94a3b8", "border-radius:2px",
              "box-shadow:0 4px 14px rgba(15,23,42,0.22)",
              "font-family:inherit", "font-size:14px", "line-height:1.35",
              "overflow:hidden"
            ].join(";");
            document.body.appendChild(box);
            state.box = box;
            return box;
          };

          const hideBox = () => {
            if (state.box) state.box.style.display = "none";
            state.el = null;
            state.items = [];
            state.index = 0;
            state.page = 0;
            state.rawWord = "";
          };

          const localCandidates = (rawWord) => {
            const out = [];
            const add = (v) => { if (v && !out.includes(v)) out.push(v); };
            const primary = phoneticWordToMarathi(rawWord);
            add(primary);
            const lower = rawWord.toLowerCase();
            if (PHONETIC_HINTS[lower]) PHONETIC_HINTS[lower].forEach(add);
            if (primary.endsWith("\u093F")) add(primary.slice(0, -1) + "\u0940");
            if (primary.endsWith("\u0940")) add(primary.slice(0, -1) + "\u093F");
            add(rawWord);
            return out;
          };

          const PREF_KEY = "bsg_phonetic_prefs_v1";
          const loadPrefs = () => {
            try { return JSON.parse(localStorage.getItem(PREF_KEY) || "{}"); } catch (_) { return {}; }
          };
          const savePref = (rawWord, choice) => {
            if (!rawWord || !choice || choice === rawWord) return;
            try {
              const prefs = loadPrefs();
              prefs[rawWord.toLowerCase()] = choice;
              localStorage.setItem(PREF_KEY, JSON.stringify(prefs));
            } catch (_) {}
          };
          const dedupList = (arr, rawWord) => {
            const seen = new Set();
            const out = [];
            const prefs = loadPrefs();
            const preferred = prefs[String(rawWord || "").toLowerCase()];
            const all = preferred ? [preferred, ...arr] : arr;
            for (const item of all) {
              const v = String(item || "").trim();
              if (!v) continue;
              const norm = v.normalize("NFC").replace(/\u200D|\u200C/g, "");
              if (seen.has(norm)) continue;
              seen.add(norm);
              out.push(v);
            }
            if (rawWord && !out.includes(rawWord)) out.push(rawWord);
            return out;
          };

          const fetchRemote = async (rawWord) => {
            const key = rawWord.toLowerCase();
            if (cache.has(key)) return dedupList(cache.get(key), rawWord);
            const fallback = localCandidates(rawWord);
            try {
              const url = `https://inputtools.google.com/request?text=${encodeURIComponent(rawWord)}&itc=mr-t-i0-und&num=8&cp=0&cs=1&ie=utf-8&oe=utf-8`;
              const resp = await fetch(url, { mode: "cors" });
              if (!resp.ok) throw new Error("HTTP " + resp.status);
              const data = await resp.json();
              const remote = Array.isArray(data) && data[0] === "SUCCESS" && Array.isArray(data[1]?.[0]?.[1])
                ? data[1][0][1] : [];
              const merged = [];
              const add = (v) => { if (v && !merged.includes(v)) merged.push(v); };
              remote.forEach(add);
              fallback.forEach(add);
              if (!merged.includes(rawWord)) merged.push(rawWord);
              const clean = dedupList(merged, rawWord);
              cache.set(key, clean);
              return clean;
            } catch (_) {
              cache.set(key, fallback);
              return fallback;
            }
          };

          const positionBox = () => {
            if (!state.box || !state.el) return;
            const rect = state.el.getBoundingClientRect();
            const h = Math.min(280, state.box.offsetHeight || 220);
            const top = (rect.bottom + h + 6 < window.innerHeight)
              ? rect.bottom + 3 : Math.max(6, rect.top - h - 3);
            const left = Math.max(6, Math.min(window.innerWidth - 220, rect.left + 6));
            state.box.style.top = `${Math.round(top)}px`;
            state.box.style.left = `${Math.round(left)}px`;
          };

          const applyCandidate = (candidate, appendSpace) => {
            if (!state.el) return;
            savePref(state.rawWord, candidate);
            const el = state.el;
            const inserted = candidate + (appendSpace ? " " : "");
            el.value = el.value.slice(0, state.start) + inserted + el.value.slice(state.end);
            const caret = state.start + inserted.length;
            try { el.setSelectionRange(caret, caret); } catch (_) {}
            state.skipInput = true;
            el.dispatchEvent(new Event("input", { bubbles: true }));
            hideBox();
          };

          const renderBox = () => {
            const box = ensureBox();
            if (!state.el || !state.items.length) return hideBox();
            const totalPages = Math.max(1, Math.ceil(state.items.length / state.pageSize));
            state.page = Math.max(0, Math.min(state.page, totalPages - 1));
            const sIdx = state.page * state.pageSize;
            const slice = state.items.slice(sIdx, sIdx + state.pageSize);
            if (state.index < sIdx || state.index >= sIdx + slice.length) state.index = sIdx;

            const rows = slice.map((item, i) => {
              const gIdx = sIdx + i;
              const active = gIdx === state.index;
              const num = MARATHI_NUMS[i] || String(i + 1);
              return `<div data-idx="${gIdx}" style="display:flex;gap:6px;align-items:center;padding:4px 8px;cursor:pointer;background:${active ? "#e2e8f0" : "#ffffff"};color:#0f172a;font-weight:${active ? "600" : "400"};"><span style="color:#64748b;font-size:12px;min-width:18px;">${num}.</span><span>${esc(item)}</span></div>`;
            }).join("");

            const pager = totalPages > 1
              ? `<div style="display:flex;border-top:1px solid #e2e8f0;background:#f8fafc;"><button type="button" data-p="prev" style="flex:1;border:none;background:transparent;cursor:pointer;padding:2px 0;font-size:11px;color:#334155;">▲</button><button type="button" data-p="next" style="flex:1;border:none;border-left:1px solid #e2e8f0;background:transparent;cursor:pointer;padding:2px 0;font-size:11px;color:#334155;">▼</button></div>`
              : "";

            box.innerHTML =
              `<div style="padding:4px 8px;border-bottom:1px solid #e2e8f0;background:#f8fafc;color:#1e293b;font-weight:600;">${esc(state.rawWord)}</div>` +
              rows + pager;

            box.querySelectorAll("[data-idx]").forEach((row) => {
              row.addEventListener("mousedown", (ev) => {
                ev.preventDefault();
                const idx = Number(row.getAttribute("data-idx"));
                if (!Number.isNaN(idx) && state.items[idx]) applyCandidate(state.items[idx], false);
              });
            });
            box.querySelectorAll("[data-p]").forEach((btn) => {
              btn.addEventListener("mousedown", (ev) => {
                ev.preventDefault();
                state.page = btn.getAttribute("data-p") === "prev"
                  ? (state.page - 1 + totalPages) % totalPages
                  : (state.page + 1) % totalPages;
                state.index = state.page * state.pageSize;
                renderBox();
              });
            });

            box.style.display = "block";
            positionBox();
          };

          document.addEventListener("input", (ev) => {
            if (state.skipInput) { state.skipInput = false; return; }
            const target = ev.target;
            if (marathiInputMode !== "phonetic") return hideBox();
            if (!target || target.tagName !== "INPUT" || target.readOnly || target.disabled || target.type !== "text") return;
            const pos = target.selectionStart ?? target.value.length;
            const left = target.value.slice(0, pos);
            const m = left.match(/([a-zA-Z.]+)$/);
            if (!m || m[1].length < 2) return hideBox();
            const rawWord = m[1];
            const seq = ++state.seq;
            state.el = target;
            state.start = pos - rawWord.length;
            state.end = pos;
            state.rawWord = rawWord;
            state.items = localCandidates(rawWord);
            state.index = 0;
            state.page = 0;
            renderBox();
            clearTimeout(state.debounceTimer);
            state.debounceTimer = setTimeout(() => {
              fetchRemote(rawWord).then((list) => {
                if (seq !== state.seq || state.el !== target || state.rawWord !== rawWord) return;
                state.items = list;
                state.index = 0;
                state.page = 0;
                renderBox();
              });
            }, 100);
          }, true);

          document.addEventListener("click", (ev) => {
            if (state.box && !state.box.contains(ev.target) && ev.target !== state.el) hideBox();
          });

          window.__msbsgPhoneticIme = { state, hideBox, applyCandidate, renderBox };
        }

        const ime = window.__msbsgPhoneticIme;
        const st = ime.state;
        const isOpen = st.box && st.box.style.display !== "none" && st.items.length > 0 && st.el === el;

        if (isOpen) {
          const totalPages = Math.max(1, Math.ceil(st.items.length / st.pageSize));
          const sIdx = st.page * st.pageSize;
          if (e.key === "ArrowDown") {
            e.preventDefault(); e.stopImmediatePropagation();
            st.index = (st.index + 1) % st.items.length;
            st.page = Math.floor(st.index / st.pageSize);
            ime.renderBox(); return;
          }
          if (e.key === "ArrowUp") {
            e.preventDefault(); e.stopImmediatePropagation();
            st.index = (st.index - 1 + st.items.length) % st.items.length;
            st.page = Math.floor(st.index / st.pageSize);
            ime.renderBox(); return;
          }
          if (e.key === " ") {
            e.preventDefault(); e.stopImmediatePropagation();
            ime.applyCandidate(st.items[st.index] || st.items[0], true); return;
          }
          if (e.key === "Enter" || e.key === "Tab") {
            e.preventDefault(); e.stopImmediatePropagation();
            ime.applyCandidate(st.items[st.index] || st.items[0], false); return;
          }
          if (e.key === "Escape") {
            e.preventDefault(); e.stopImmediatePropagation();
            ime.hideBox(); return;
          }
          if (/^[1-9]$/.test(e.key)) {
            const lIdx = Number(e.key) - 1;
            const gIdx = sIdx + lIdx;
            if (lIdx < st.pageSize && st.items[gIdx]) {
              e.preventDefault(); e.stopImmediatePropagation();
              ime.applyCandidate(st.items[gIdx], false); return;
            }
          }
          if (e.key === "PageDown") {
            e.preventDefault();
            st.page = (st.page + 1) % totalPages;
            st.index = st.page * st.pageSize;
            ime.renderBox(); return;
          }
          if (e.key === "PageUp") {
            e.preventDefault();
            st.page = (st.page - 1 + totalPages) % totalPages;
            st.index = st.page * st.pageSize;
            ime.renderBox(); return;
          }
        }

        if (e.key === " " || e.key === "Enter") {
          const pos = el.selectionStart ?? el.value.length;
          const left = el.value.slice(0, pos);
          const match = left.match(/([a-zA-Z.]+)$/);
          if (match) {
            const rawWord = match[1];
            const converted = phoneticWordToMarathi(rawWord);
            if (converted !== rawWord) {
              const prefix = left.slice(0, left.length - rawWord.length);
              const right = el.value.slice(pos);
              el.value = prefix + converted + right;
              const newPos = prefix.length + converted.length;
              try { el.setSelectionRange(newPos, newPos); } catch (_) {}
              el.dispatchEvent(new Event("input", { bubbles: true }));
            }
          }
          ime.hideBox();
        }
      }
    },
    true
  );

  document.addEventListener(
    "blur",
    (e) => {
      const el = e.target;
      if (!el || el.tagName !== "INPUT" || el.readOnly || el.type !== "text") return;
      if (el.value.includes("\uE001")) {
        el.value = __msbsgFixRakarMatraOrder(el.value.replace(/\uE001/g, "\u093F"));
      }
      if (marathiInputMode !== "phonetic") return;
      if (SKIP_IDS.has(el.id)) return;

      const updated = el.value.replace(/[a-zA-Z.]+/g, (w) => phoneticWordToMarathi(w));
      if (updated !== el.value) {
        el.value = updated;
        el.dispatchEvent(new Event("input", { bubbles: true }));
      }
    },
    true
  );
})();

// =========================================================
// SESSION EXPIRATION & INACTIVITY TIMER CONFIGURATION
// =========================================================
const SESSION_TOTAL_SECONDS = 60 * 60;      // 60 minutes total session window
const INACTIVITY_WARN_SECONDS = 30 * 60;    // Warn after 30 minutes of no user activity
const POPUP_GRACE_SECONDS = 60;             // 60 seconds to click "Stay Logged In"

let sessionRemainingSec = SESSION_TOTAL_SECONDS;
let lastActivityTs = Date.now();
let sessionIntervalId = null;
let warnPopupOpen = false;
let warnCountdownSec = POPUP_GRACE_SECONDS;
let lastTokenRefreshTs = 0;

function recordUserActivity() {
  if (!sessionState.userId || warnPopupOpen) return;
  lastActivityTs = Date.now();
}

["mousedown", "scroll", "touchstart", "click"].forEach((evt) => {
  window.addEventListener(evt, recordUserActivity, { passive: true });
});

function formatMMSS(totalSec) {
  const s = Math.max(0, Math.floor(totalSec));
  const mins = String(Math.floor(s / 60)).padStart(2, "0");
  const secs = String(s % 60).padStart(2, "0");
  return `${mins}:${secs}`;
}

function startSessionTimer() {
  stopSessionTimer();
  sessionRemainingSec = SESSION_TOTAL_SECONDS;
  lastActivityTs = Date.now();
  lastTokenRefreshTs = Date.now();
  warnPopupOpen = false;
  updateSessionBadgeUI();

  sessionIntervalId = setInterval(async () => {
    if (!sessionState.userId) return;

    const now = Date.now();
    const idleSec = Math.floor((now - lastActivityTs) / 1000);

    if (!warnPopupOpen && idleSec < INACTIVITY_WARN_SECONDS && now - lastTokenRefreshTs > 40 * 60 * 1000) {
      try {
        const { data } = await sb.auth.refreshSession();
        if (data?.session) {
          lastTokenRefreshTs = now;
          sessionRemainingSec = SESSION_TOTAL_SECONDS;
        }
      } catch (_) {}
    }

    if (!warnPopupOpen) {
      sessionRemainingSec = Math.max(0, sessionRemainingSec - 1);
      updateSessionBadgeUI();

      if (sessionRemainingSec <= POPUP_GRACE_SECONDS || idleSec >= INACTIVITY_WARN_SECONDS) {
        openSessionWarningPopup();
      }
    } else {
      warnCountdownSec = Math.max(0, warnCountdownSec - 1);
      sessionRemainingSec = warnCountdownSec;
      updateSessionBadgeUI();
      const el = document.getElementById("sessionWarnCountdown");
      if (el) el.textContent = String(warnCountdownSec);

      if (warnCountdownSec <= 0) {
        await signOutUser(true);
      }
    }
  }, 1000);
}

function stopSessionTimer() {
  if (sessionIntervalId) {
    clearInterval(sessionIntervalId);
    sessionIntervalId = null;
  }
}

function updateSessionBadgeUI() {
  const badge = document.getElementById("sessionTimerBadge");
  if (!badge) return;
  badge.textContent = `⏱ सत्र वेळ: ${formatMMSS(sessionRemainingSec)}`;
  if (sessionRemainingSec <= 120) {
    badge.style.background = "#991b1b";
    badge.style.color = "#fef2f2";
    badge.style.borderColor = "#f87171";
  } else if (sessionRemainingSec <= 300) {
    badge.style.background = "#92400e";
    badge.style.color = "#fef3c7";
    badge.style.borderColor = "#fbbf24";
  } else {
    badge.style.background = "#102642";
    badge.style.color = "#a7f3d0";
    badge.style.borderColor = "#4b7bb5";
  }
}

function openSessionWarningPopup() {
  warnPopupOpen = true;
  warnCountdownSec = POPUP_GRACE_SECONDS;
  const el = document.getElementById("sessionWarnCountdown");
  if (el) el.textContent = String(warnCountdownSec);
  document.getElementById("sessionTimeoutModal").classList.remove("hidden");
}

async function stayLoggedIn() {
  try {
    const { data, error } = await sb.auth.refreshSession();
    if (error || !data?.session) {
      alert("तुमचे सत्र कालबाह्य झाले आहे. कृपया पुन्हा लॉगिन करा.");
      await signOutUser(true);
      return;
    }
    lastTokenRefreshTs = Date.now();
    lastActivityTs = Date.now();
    sessionRemainingSec = SESSION_TOTAL_SECONDS;
    warnPopupOpen = false;
    document.getElementById("sessionTimeoutModal").classList.add("hidden");
    updateSessionBadgeUI();
  } catch (err) {
    alert("सत्र नूतनीकरण अयशस्वी: " + (err.message || err));
    await signOutUser(true);
  }
}

let allDistricts = [];
let smPage = 1;
const SM_PAGE_SIZE = 100;
let smCurrentRows = [];
let smSelectedSchool = null;
let smEditingId = null;
let smReturnToRegistration = false;

const MR_DIGITS = ["०", "१", "२", "३", "४", "५", "६", "७", "८", "९"];
function toEnglishDigits(val) {
  return String(val ?? "").replace(/[०-९]/g, (ch) => String(MR_DIGITS.indexOf(ch)));
}

function cleanVal(val) {
  if (val === null || val === undefined) return "";
  const s = String(val).replace(/\uE001/g, "\u093F").trim();
  if (s.endsWith(".0")) {
    const n = Number(s);
    if (Number.isInteger(n)) return String(Math.trunc(n));
  }
  return s;
}

function intVal(val) {
  if (val === null || val === undefined || val === "") return 0;
  const normalized = toEnglishDigits(val).replace(/,/g, "").trim();
  const n = Number(normalized);
  return Number.isFinite(n) ? Math.trunc(n) : 0;
}

function marathiNum(val) {
  return String(val ?? "").replace(/\d/g, (d) => MR_DIGITS[Number(d)]);
}

function formatFullAcademicYear(yearText) {
  const t = String(yearText || "").trim();
  if (t.length === 5 && t[2] === "-" && /^\d{2}$/.test(t.slice(0, 2))) {
    return `20${t}`;
  }
  return t;
}

// =========================================================
// AUTHENTICATION
// =========================================================

async function signInUser() {
  const rawUser = document.getElementById("usernameInput").value.trim().toLowerCase();
  const password = document.getElementById("passwordInput").value.trim();
  const statusEl = document.getElementById("loginStatusMsg");
  const btn = document.getElementById("loginSubmitBtn");

  if (!rawUser || !password) {
    statusEl.style.color = "#dc2626";
    statusEl.textContent = "कृपया युजरनेम आणि पासवर्ड दोन्ही प्रविष्ट करा.";
    return;
  }

  // === LOGIN_COOLDOWN_V1 ===
  const GUARD_KEY = "bsg_login_guard_v1";
  const MAX_FAILS = 5;
  const LOCK_MS = 60 * 1000;
  let guard = { fails: 0, lockedUntil: 0 };
  try {
    guard = JSON.parse(localStorage.getItem(GUARD_KEY) || '{"fails":0,"lockedUntil":0}') || guard;
  } catch (_) {}
  const nowTs = Date.now();
  if (guard.lockedUntil && nowTs < guard.lockedUntil) {
    const secsLeft = Math.ceil((guard.lockedUntil - nowTs) / 1000);
    statusEl.style.color = "#b91c1c";
    statusEl.textContent = `अनेक चुकीचे प्रयत्न झाले आहेत. कृपया ${secsLeft} सेकंदांनंतर पुन्हा प्रयत्न करा.`;
    return;
  }

  btn.disabled = true;
  btn.textContent = "लॉगिन होत आहे... कृपया प्रतीक्षा करा";
  statusEl.style.color = "#1e40af";
  statusEl.textContent = "Supabase Cloud शी जोडले जात आहे...";

  try {
    const email = rawUser.includes("@") ? rawUser : `${rawUser}@msbsg.org`;
    const { data: authData, error: authErr } = await sb.auth.signInWithPassword({
      email,
      password
    });

    if (authErr || !authData?.user) {
      const nextFails = (Number(guard.fails) || 0) + 1;
      const nextLock = nextFails >= MAX_FAILS ? Date.now() + LOCK_MS : 0;
      try {
        localStorage.setItem(GUARD_KEY, JSON.stringify({
          fails: nextLock ? 0 : nextFails,
          lockedUntil: nextLock
        }));
      } catch (_) {}
      if (nextLock) {
        throw new Error("सलग ५ वेळा लॉगिन अयशस्वी झाले. कृपया ६० सेकंदांनंतर पुन्हा प्रयत्न करा.");
      }
      throw new Error(authErr?.message || "लॉगिन अयशस्वी झाले. युजरनेम किंवा पासवर्ड तपासा.");
    }

    try { localStorage.removeItem(GUARD_KEY); } catch (_) {}

    const { data: profile, error: profErr } = await sb
      .from("user_profiles")
      .select("*")
      .eq("id", authData.user.id)
      .single();

    if (profErr || !profile) {
      await sb.auth.signOut();
      throw new Error("युजर प्रोफाइल आढळले नाही. प्रशासकाशी संपर्क साधा.");
    }

    if (profile.is_active === false) {
      await sb.auth.signOut();
      throw new Error("हे खाते निष्क्रिय (Inactive) केलेले आहे. राज्य कार्यालयाशी संपर्क साधा.");
    }

    sessionState.userId = authData.user.id;
    sessionState.username = profile.username || rawUser;
    sessionState.fullName = profile.full_name || sessionState.username;
    sessionState.role = profile.role || "";
    sessionState.districtName = profile.district_name || null;

    sb.from("user_profiles")
      .update({ last_login: new Date().toISOString() })
      .eq("id", sessionState.userId)
      .then(() => {});

    await enterWorkspace();
  } catch (err) {
    statusEl.style.color = "#dc2626";
    statusEl.textContent = "लॉगिन अयशस्वी: " + err.message;
  } finally {
    btn.disabled = false;
    btn.textContent = "लॉगिन करा (Sign In)";
  }
}

async function signOutUser(autoExpired = false) {
  if (!autoExpired) {
    if (!confirm("तुम्हाला लॉग आउट करायचे आहे का?")) return;
  }
  stopSessionTimer();
  try {
    await sb.auth.signOut();
  } catch (_) {}
  if (autoExpired) {
    alert("निष्क्रियतेमुळे किंवा सत्र वेळ संपल्यामुळे तुमचे खाते आपोआप लॉग आउट झाले आहे. कृपया पुन्हा लॉगिन करा.");
  }
  location.reload();
}

async function openChangePassword() {
  const newPw = prompt(`खात्याचा नवीन पासवर्ड टाका (${sessionState.username}) - किमान 8 अक्षरे:`);
  if (!newPw) return;
  const cleanPw = newPw.trim();
  if (cleanPw.length < 8) {
    alert("नवीन पासवर्ड किमान 8 अक्षरांचा असणे आवश्यक आहे.");
    return;
  }
  const { error } = await sb.auth.updateUser({ password: cleanPw });
  if (error) {
    alert("पासवर्ड बदलताना त्रुटी: " + error.message);
  } else {
    alert("तुमचा नवीन पासवर्ड यशस्वीरित्या जतन झाला आहे.");
  }
}

// =========================================================
// WORKSPACE INITIALIZATION & EXACT DESKTOP TAB BAR
// =========================================================

async function enterWorkspace() {
  document.getElementById("loginView").classList.add("hidden");
  document.getElementById("workspaceView").classList.remove("hidden");
  document.getElementById("headerUserBox").classList.remove("hidden");
  setMarathiTypingMode(marathiInputMode);

  const scopeText = sessionState.districtName || "राज्य मुख्यालय";
  document.getElementById("headerUserBadge").textContent =
    `युजर: ${sessionState.username} (${scopeText})`;

  if (sessionState.districtName) {
    sessionState.officeTitleMr = `${sessionState.districtName} भारत स्काऊटस् आणि गाईडस्`;
    sessionState.officeSubtitleMr = `जिल्हा कार्यालय, ${sessionState.districtName}`;
  } else {
    const roleLabels = {
      developer: "राज्य मुख्यालय (System Developer)",
      state_admin: "राज्य मुख्यालय प्रशासक (State Admin)",
      state_viewer: "राज्य मुख्यालय निरीक्षक (State Viewer - Read Only)"
    };
    sessionState.officeTitleMr = "महाराष्ट्र राज्य भारत स्काऊटस् आणि गाईडस्";
    sessionState.officeSubtitleMr = roleLabels[sessionState.role] || "राज्य मुख्यालय, मुंबई";
  }

  document.getElementById("officeTitle").textContent = sessionState.officeTitleMr;
  document.getElementById("officeSubtitle").textContent = sessionState.officeSubtitleMr;

  startSessionTimer();
  buildDesktopTabBar();
  configureRoleVisibility();
  await initDashboardFilters();
  await refreshDashboard();
}

function buildDesktopTabBar() {
  const tabs = [
    { key: "dashboard", label: "Dashboard" },
    { key: "school_master", label: "School Master" }
  ];

  if (sessionState.canEditRegistrations) {
    tabs.push({ key: "registration", label: "Registration" });
  }

  tabs.push(
    { key: "registration_records", label: "Registration Records" },
    { key: "reports", label: "Reports" },
    { key: "statistics", label: "Statistics" },
    { key: "shq_tables", label: "SHQ Tables" },
    { key: "zp_reports", label: "ZP Reports" }
  );

  if (sessionState.canManageUsers) {
    tabs.push({ key: "user_management", label: "युजर व्यवस्थापन" });
  }

  const bar = document.getElementById("mainTabBar");
  bar.innerHTML = tabs
    .map(
      (t, i) =>
        `<button class="tab-item ${i === 0 ? "active" : ""}" data-tab="${t.key}" onclick="activateTab('${t.key}')">${t.label}</button>`
    )
    .join("");
}

function activateTab(tabKey) {
  recordUserActivity();
  document.querySelectorAll(".tab-item").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === tabKey);
  });
  document.querySelectorAll(".tab-pane").forEach((pane) => {
    pane.classList.toggle("hidden", pane.id !== `pane-${tabKey}`);
  });

  if (tabKey === "dashboard") {
    refreshDashboard();
  } else if (tabKey === "school_master") {
    initSchoolMasterTab();
  } else if (tabKey === "registration") {
    initRegistrationTab();
  } else if (tabKey === "registration_records") {
    initRegistrationRecordsTab();
  } else if (tabKey === "reports") {
    initReportsTab();
  } else if (tabKey === "statistics") {
    initStatisticsTab();
  } else if (tabKey === "shq_tables") {
    initShqTablesTab();
  } else if (tabKey === "zp_reports") {
    initZpReportsTab();
  } else if (tabKey === "user_management") {
    loadUserManagementAll();
  }
}

function configureRoleVisibility() {
  const isState = !sessionState.districtName;
  const canEdit = sessionState.canEditData;

  document.getElementById("dashDistCell").classList.toggle("hidden", !isState);
  document.getElementById("smDistCell").classList.toggle("hidden", !isState);
  document.getElementById("smDistColHdr").classList.toggle("hidden", !isState);

  document.getElementById("smRoleSubtitle").textContent = canEdit
    ? `— ${sessionState.districtName} जिल्हा शाळा मास्टर`
    : "— राज्यस्तरीय शाळा निर्देशिका (State View Only)";

  document.getElementById("smAddBtn").classList.toggle("hidden", !canEdit);
  document.getElementById("smEditBtn").classList.toggle("hidden", !canEdit);
  document.getElementById("smDelBtn").classList.toggle("hidden", !canEdit);
}

// =========================================================
// PAGINATED CLOUD HELPER
// =========================================================

async function fetchAllBatched(tableName, columns, filterFn, orderCol = "id") {
  const rows = [];
  const step = 1000;
  let start = 0;

  while (true) {
    let q = sb.from(tableName).select(columns).order(orderCol).range(start, start + step - 1);
    if (filterFn) q = filterFn(q);
    const { data, error } = await q;
    if (error) {
      if (String(error.message || "").toLowerCase().includes("jwt expired")) {
        const { data: ref } = await sb.auth.refreshSession();
        if (ref?.session) continue;
        await signOutUser(true);
      }
      throw error;
    }
    const batch = data || [];
    rows.push(...batch);
    if (batch.length < step) break;
    start += step;
  }
  return rows;
}

// =========================================================
// DASHBOARD MODULE
// =========================================================

async function initDashboardFilters() {
  if (!sessionState.districtName) {
    const { data: dists } = await sb
      .from("districts")
      .select("district_name")
      .order("district_name");
    allDistricts = (dists || []).map((d) => d.district_name).filter(Boolean);
    document.getElementById("dashDistrict").innerHTML =
      `<option value="">सर्व जिल्हे (All Districts)</option>` +
      allDistricts.map((d) => `<option value="${d}">${d}</option>`).join("");
  }

  await reloadDashDependentFilters(true);
}

async function reloadDashDependentFilters(selectLatestYear = false) {
  const activeDist = sessionState.districtName || document.getElementById("dashDistrict").value;

  try {
    const [regMeta, schMeta, talMeta] = await Promise.all([
      fetchAllBatched("unit_registrations", "registration_year,taluka,school_type,medium", (q) =>
        activeDist ? q.eq("district_name", activeDist) : q
      ),
      fetchAllBatched("schools", "taluka,school_type,medium,school_level", (q) =>
        activeDist ? q.eq("district_name", activeDist) : q
      ),
      (async () => {
        let q = sb.from("district_talukas").select("taluka_name").order("taluka_name");
        if (activeDist) q = q.eq("district_name", activeDist);
        const { data } = await q;
        return data || [];
      })()
    ]);

    const years = [...new Set(regMeta.map((r) => r.registration_year).filter(Boolean))].sort().reverse();
    const talukas = [
      ...new Set([
        ...talMeta.map((r) => r.taluka_name),
        ...regMeta.map((r) => r.taluka),
        ...schMeta.map((r) => r.taluka)
      ].filter(Boolean))
    ].sort();
    const types = [
      ...new Set([...regMeta.map((r) => r.school_type), ...schMeta.map((r) => r.school_type)].filter(Boolean))
    ].sort();
    const mediums = [
      ...new Set([...regMeta.map((r) => r.medium), ...schMeta.map((r) => r.medium)].filter(Boolean))
    ].sort();
    const levels = [...new Set(schMeta.map((r) => r.school_level).filter(Boolean))].sort();

    const yearSel = document.getElementById("dashYear");
    const prevYear = yearSel.value;
    yearSel.innerHTML =
      `<option value="">सर्व वर्षे</option>` + years.map((y) => `<option value="${y}">${y}</option>`).join("");
    if (selectLatestYear && years.length) {
      yearSel.value = years[0];
    } else if (prevYear) {
      yearSel.value = prevYear;
    }

    document.getElementById("dashTaluka").innerHTML =
      `<option value="">सर्व तालुके</option>` + talukas.map((t) => `<option value="${t}">${t}</option>`).join("");
    document.getElementById("dashType").innerHTML =
      `<option value="">सर्व शाळा प्रकार</option>` + types.map((t) => `<option value="${t}">${t}</option>`).join("");
    document.getElementById("dashMedium").innerHTML =
      `<option value="">सर्व माध्यम</option>` + mediums.map((m) => `<option value="${m}">${m}</option>`).join("");
    document.getElementById("dashLevel").innerHTML =
      `<option value="">सर्व शाळा स्तर</option>` + levels.map((l) => `<option value="${l}">${l}</option>`).join("");
  } catch (err) {
    console.error("Filter load error:", err);
  }
}

async function onDashDistrictChanged() {
  await reloadDashDependentFilters(false);
  await refreshDashboard();
}

function clearDashFilters() {
  if (!sessionState.districtName) {
    document.getElementById("dashDistrict").value = "";
  }
  document.getElementById("dashTaluka").value = "";
  document.getElementById("dashType").value = "";
  document.getElementById("dashMedium").value = "";
  document.getElementById("dashLevel").value = "";
  reloadDashDependentFilters(true).then(refreshDashboard);
}

function normalizeSectionKey(rawVal) {
  const v = String(rawVal || "").trim().toLowerCase();
  const map = {
    squirrel: "Squirrel", sq: "Squirrel", "स्क्विरल": "Squirrel", "स्क्वीरल": "Squirrel",
    bunny: "Bunny", bn: "Bunny", bny: "Bunny", "बनी": "Bunny",
    cub: "Cub", c: "Cub", cu: "Cub", "कब": "Cub",
    bulbul: "Bulbul", b: "Bulbul", bul: "Bulbul", "बुलबुल": "Bulbul",
    scout: "Scout", sc: "Scout", sct: "Scout", s: "Scout", "स्काऊट": "Scout", "स्काउट": "Scout",
    guide: "Guide", g: "Guide", gu: "Guide", gd: "Guide", "गाईड": "Guide", "गाइड": "Guide",
    rover: "Rover", r: "Rover", ro: "Rover", rov: "Rover", "रोव्हर": "Rover", "रोवर": "Rover",
    ranger: "Ranger", rn: "Ranger", ra: "Ranger", ran: "Ranger", rg: "Ranger", rgr: "Ranger", "रेंजर": "Ranger"
  };
  return map[v] || String(rawVal || "").trim();
}

async function refreshDashboard() {
  const activeDist = sessionState.districtName || document.getElementById("dashDistrict").value;
  const selYear = document.getElementById("dashYear").value;
  const selTaluka = document.getElementById("dashTaluka").value;
  const selType = document.getElementById("dashType").value;
  const selMedium = document.getElementById("dashMedium").value;
  const selLevel = document.getElementById("dashLevel").value;

  try {
    const [schools, regs] = await Promise.all([
      fetchAllBatched(
        "schools",
        "id,district_name,udise_code,bsg_id,school_name,address,taluka,medium,school_type,school_level",
        (q) => (activeDist ? q.eq("district_name", activeDist) : q)
      ),
      fetchAllBatched(
        "unit_registrations",
        "*",
        (q) => {
          if (activeDist) q = q.eq("district_name", activeDist);
          if (selYear) q = q.eq("registration_year", selYear);
          return q;
        }
      )
    ]);

    const byId = new Map();
    const byUdise = new Map();
    const byName = new Map();
    let matchingSchoolsCount = 0;

    for (const s of schools) {
      if (s.id != null) byId.set(String(s.id), s);
      if (s.udise_code) byUdise.set(cleanVal(s.udise_code), s);
      if (s.school_name) byName.set(String(s.school_name).trim().toLowerCase(), s);

      if (selTaluka && (s.taluka || "").trim() !== selTaluka) continue;
      if (selType && (s.school_type || "").trim() !== selType) continue;
      if (selMedium && (s.medium || "").trim() !== selMedium) continue;
      if (selLevel && (s.school_level || "").trim() !== selLevel) continue;
      matchingSchoolsCount++;
    }

    let totalUnits = 0;
    let totalMembers = 0;
    let totalLeaders = 0;
    let grandTotal = 0;
    const regSchoolSet = new Set();

    const secUnits = { Cub: 0, Scout: 0, Rover: 0, Bulbul: 0, Guide: 0, Ranger: 0 };
    const secMembers = { Cub: 0, Scout: 0, Rover: 0, Bulbul: 0, Guide: 0, Ranger: 0 };
    const groupStats = new Map();

    for (const r of regs) {
      const master =
        byId.get(String(r.school_id)) ||
        byUdise.get(cleanVal(r.udise_code)) ||
        byName.get(String(r.school_name || "").trim().toLowerCase()) ||
        {};

      const taluka = (r.taluka || master.taluka || "").trim();
      const sType = (r.school_type || master.school_type || "").trim();
      const medium = (r.medium || master.medium || "").trim();
      const sLevel = (master.school_level || "").trim();
      const addr = (r.address || master.address || "").trim();
      const dist = (r.district_name || master.district_name || "").trim();

      if (selTaluka && taluka !== selTaluka) continue;
      if (selType && sType !== selType) continue;
      if (selMedium && medium !== selMedium) continue;
      if (selLevel && sLevel !== selLevel) continue;

      const m = Number(r.member_total || 0);
      const l = Number(r.leader_total || 0);
      const g = Number(r.grand_total || m + l);

      totalUnits++;
      totalMembers += m;
      totalLeaders += l;
      grandTotal += g;

      const uType = normalizeSectionKey(r.unit_type);
      if (secUnits[uType] !== undefined) {
        secUnits[uType]++;
        secMembers[uType] += m;
      }

      const schKey =
        r.school_id && String(r.school_id) !== "0"
          ? `id:${r.school_id}`
          : `${dist}|${(r.school_name || "").toLowerCase()}`;
      regSchoolSet.add(schKey);

      const bucket = activeDist ? taluka : dist;
      if (bucket) {
        if (!groupStats.has(bucket)) groupStats.set(bucket, new Map());
        const bMap = groupStats.get(bucket);
        if (!bMap.has(schKey)) {
          bMap.set(schKey, {
            name: r.school_name || "शाळेचे नाव उपलब्ध नाही",
            addr,
            taluka,
            units: 0,
            grand: 0
          });
        }
        const entry = bMap.get(schKey);
        entry.units++;
        entry.grand += g;
      }
    }

    document.getElementById("kpiTotalSchools").textContent = matchingSchoolsCount;
    document.getElementById("kpiRegSchools").textContent = regSchoolSet.size;
    document.getElementById("kpiUnits").textContent = totalUnits;
    document.getElementById("kpiMembers").textContent = totalMembers;
    document.getElementById("kpiLeaders").textContent = totalLeaders;
    document.getElementById("kpiGrand").textContent = grandTotal;

    const wingPairs = [
      ["Cub", "कब (Cub)", "Bulbul", "बुलबुल (Bulbul)"],
      ["Scout", "स्काऊट (Scout)", "Guide", "गाईड (Guide)"],
      ["Rover", "रोव्हर (Rover)", "Ranger", "रेंजर (Ranger)"]
    ];

    const boysU = secUnits.Cub + secUnits.Scout + secUnits.Rover;
    const boysM = secMembers.Cub + secMembers.Scout + secMembers.Rover;
    const girlsU = secUnits.Bulbul + secUnits.Guide + secUnits.Ranger;
    const girlsM = secMembers.Bulbul + secMembers.Guide + secMembers.Ranger;

    document.getElementById("dashWingBody").innerHTML =
      wingPairs
        .map(
          ([bk, bl, gk, gl]) => `
          <tr>
            <td class="tb" style="color:#17365d;">${bl}</td>
            <td class="tc tb">${secUnits[bk]}</td>
            <td class="tc tb" style="color:#0f766e;">${secMembers[bk]}</td>
            <td class="tb" style="color:#7c2d12;">${gl}</td>
            <td class="tc tb">${secUnits[gk]}</td>
            <td class="tc tb" style="color:#0f766e;">${secMembers[gk]}</td>
          </tr>`
        )
        .join("") +
      `<tr>
        <td class="tb" style="background:#e2e8f0;color:#17365d;">एकूण (मुले)</td>
        <td class="tc tb" style="background:#e2e8f0;color:#17365d;">${boysU}</td>
        <td class="tc tb" style="background:#e2e8f0;color:#17365d;">${boysM}</td>
        <td class="tb" style="background:#e2e8f0;color:#17365d;">एकूण (मुली)</td>
        <td class="tc tb" style="background:#e2e8f0;color:#17365d;">${girlsU}</td>
        <td class="tc tb" style="background:#e2e8f0;color:#17365d;">${girlsM}</td>
      </tr>`;

    if (!activeDist) {
      document.getElementById("dashRightTitle").textContent =
        "🏆 जिल्हानिहाय सर्वाधिक सभासद नोंदणी झालेल्या शाळेचे नाव व पथक व सभासद संख्या (All Districts)";
      document.getElementById("dashRightCol0").textContent = "जिल्हा";

      const distKeys = [...new Set([...allDistricts, ...groupStats.keys()])].sort();
      document.getElementById("dashTopSchoolsBody").innerHTML = distKeys
        .map((dName) => {
          const dMap = groupStats.get(dName);
          if (!dMap || dMap.size === 0) {
            return `<tr><td class="tb" style="color:#17365d;">${dName}</td><td class="tc" style="color:#94a3b8;">—</td><td class="tc" style="color:#94a3b8;">0</td><td class="tc" style="color:#94a3b8;">0</td></tr>`;
          }
          const best = [...dMap.values()].sort((a, b) => b.grand - a.grand || b.units - a.units)[0];
          const fullSchool = [best.name, best.addr, best.taluka ? `ता. ${best.taluka}` : ""]
            .filter(Boolean)
            .join(", ");
          return `<tr>
            <td class="tb" style="color:#17365d;">${dName}</td>
            <td>${fullSchool}</td>
            <td class="tc tb" style="color:#1e40af;">${best.units}</td>
            <td class="tc tb" style="color:#0f766e;">${best.grand}</td>
          </tr>`;
        })
        .join("");
    } else {
      document.getElementById("dashRightTitle").textContent =
        `🏆 तालुकानिहाय सर्वाधिक सभासद नोंदणी झालेल्या शाळेचे नाव व पथक व सभासद संख्या (${activeDist})`;
      document.getElementById("dashRightCol0").textContent = "तालुका";

      const talKeys = selTaluka ? [selTaluka] : [...groupStats.keys()].sort();
      document.getElementById("dashTopSchoolsBody").innerHTML =
        talKeys
          .map((tName) => {
            const tMap = groupStats.get(tName);
            if (!tMap || tMap.size === 0) {
              return `<tr><td class="tb" style="color:#17365d;">${tName}</td><td class="tc" style="color:#94a3b8;">—</td><td class="tc" style="color:#94a3b8;">0</td><td class="tc" style="color:#94a3b8;">0</td></tr>`;
            }
            const best = [...tMap.values()].sort((a, b) => b.grand - a.grand || b.units - a.units)[0];
            const fullSchool = best.addr ? `${best.name}, ${best.addr}` : best.name;
            return `<tr>
              <td class="tb" style="color:#17365d;">${tName}</td>
              <td>${fullSchool}</td>
              <td class="tc tb" style="color:#1e40af;">${best.units}</td>
              <td class="tc tb" style="color:#0f766e;">${best.grand}</td>
            </tr>`;
          })
          .join("") ||
        `<tr><td colspan="4" class="tc" style="color:#64748b;">माहिती उपलब्ध नाही</td></tr>`;
    }
  } catch (err) {
    console.error("Dashboard error:", err);
  }
}

// =========================================================
// SCHOOL MASTER MODULE (PAGINATED + ROLE-BASED)
// =========================================================

let smInitialized = false;

async function initSchoolMasterTab() {
  if (!smInitialized) {
    if (!sessionState.districtName) {
      const sel = document.getElementById("smDistrict");
      sel.innerHTML = "";
      const defaultOpt = document.createElement("option");
      defaultOpt.value = "";
      defaultOpt.textContent = "सर्व जिल्हे (All Districts)";
      sel.appendChild(defaultOpt);

      allDistricts.forEach((d) => {
        const opt = document.createElement("option");
        opt.value = d;
        opt.textContent = d;
        sel.appendChild(opt);
      });
    }
    await loadSmFilterDropdowns();
    smInitialized = true;
  }
  await loadSchoolMaster(1);
}

async function loadSmFilterDropdowns() {
  const dist = sessionState.districtName || document.getElementById("smDistrict").value;

  const [talRes, schMeta] = await Promise.all([
    (async () => {
      let q = sb.from("district_talukas").select("taluka_name").order("taluka_name");
      if (dist) q = q.eq("district_name", dist);
      const { data } = await q;
      return data || [];
    })(),
    fetchAllBatched("schools", "taluka,medium,school_type,school_level", (q) =>
      dist ? q.eq("district_name", dist) : q
    )
  ]);

  const tals = [
    ...new Set([...talRes.map((r) => r.taluka_name), ...schMeta.map((r) => r.taluka)].filter(Boolean))
  ].sort();
  const mediums = [...new Set(schMeta.map((r) => r.medium).filter(Boolean))].sort();
  const types = [...new Set(schMeta.map((r) => r.school_type).filter(Boolean))].sort();
  const levels = [...new Set(schMeta.map((r) => r.school_level).filter(Boolean))].sort();

  document.getElementById("smTaluka").innerHTML =
    `<option value="">सर्व तालुके</option>` + tals.map((t) => `<option value="${t}">${t}</option>`).join("");
  document.getElementById("smMedium").innerHTML =
    `<option value="">सर्व माध्यम</option>` + mediums.map((m) => `<option value="${m}">${m}</option>`).join("");
  document.getElementById("smType").innerHTML =
    `<option value="">सर्व शाळा प्रकार</option>` + types.map((t) => `<option value="${t}">${t}</option>`).join("");
  document.getElementById("smLevel").innerHTML =
    `<option value="">सर्व शाळा स्तर</option>` + levels.map((l) => `<option value="${l}">${l}</option>`).join("");
}

async function onSmDistrictChanged() {
  await loadSmFilterDropdowns();
  await loadSchoolMaster(1);
}

function clearSmFilters() {
  if (!sessionState.districtName) document.getElementById("smDistrict").value = "";
  document.getElementById("smTaluka").value = "";
  document.getElementById("smSearch").value = "";
  document.getElementById("smMedium").value = "";
  document.getElementById("smType").value = "";
  document.getElementById("smLevel").value = "";
  loadSmFilterDropdowns().then(() => loadSchoolMaster(1));
}

async function loadSchoolMaster(page = 1) {
  smPage = Math.max(1, page);
  smSelectedSchool = null;

  const dist = sessionState.districtName || document.getElementById("smDistrict").value;
  const tal = document.getElementById("smTaluka").value;
  const search = document.getElementById("smSearch").value.trim();
  const medium = document.getElementById("smMedium").value;
  const sType = document.getElementById("smType").value;
  const sLevel = document.getElementById("smLevel").value;

  const from = (smPage - 1) * SM_PAGE_SIZE;
  const to = from + SM_PAGE_SIZE - 1;

  let q = sb.from("schools").select("*", { count: "exact" }).order("id").range(from, to);
  if (dist) q = q.eq("district_name", dist);
  if (tal) q = q.eq("taluka", tal);
  if (medium) q = q.eq("medium", medium);
  if (sType) q = q.eq("school_type", sType);
  if (sLevel) q = q.eq("school_level", sLevel);
  if (search) {
    q = q.or(`school_name.ilike.%${search}%,udise_code.ilike.%${search}%,bsg_id.ilike.%${search}%,address.ilike.%${search}%`);
  }

  const { data, count } = await q;
  smCurrentRows = data || [];
  const total = count || 0;
  const totalPages = Math.max(1, Math.ceil(total / SM_PAGE_SIZE));

  document.getElementById("smCountPill").textContent = `एकूण शाळा: ${total}`;
  document.getElementById("smPageLbl").textContent = `पान ${smPage} / ${totalPages}`;
  document.getElementById("smPrevBtn").disabled = smPage <= 1;
  document.getElementById("smNextBtn").disabled = smPage >= totalPages;

  const hideDistCol = Boolean(sessionState.districtName);
  document.getElementById("smTableBody").innerHTML = smCurrentRows
    .map(
      (s, idx) => `
      <tr onclick="selectSchoolRow(${idx}, this)">
        <td class="tc">${cleanVal(s.id)}</td>
        <td class="${hideDistCol ? "hidden" : ""}">${cleanVal(s.district_name)}</td>
        <td class="tc">${cleanVal(s.udise_code)}</td>
        <td class="tc">${cleanVal(s.bsg_id)}</td>
        <td>${cleanVal(s.school_name)}${s.address && s.address !== s.school_name ? ", " + cleanVal(s.address) : ""}</td>
        <td>${cleanVal(s.taluka)}</td>
        <td class="tc">${cleanVal(s.medium)}</td>
        <td>${cleanVal(s.school_type)}</td>
        <td>${cleanVal(s.school_level)}</td>
      </tr>`
    )
    .join("");
}

function selectSchoolRow(idx, trEl) {
  document.querySelectorAll("#smTableBody tr").forEach((r) => r.classList.remove("selected"));
  trEl.classList.add("selected");
  smSelectedSchool = smCurrentRows[idx] || null;
}

// =========================================================
// ADD / EDIT / DELETE SCHOOL (DISTRICT ADMIN ONLY)
// =========================================================

async function openSchoolModal(schoolObj, returnToReg = false) {
  if (!sessionState.canEditData) return;
  smEditingId = schoolObj ? schoolObj.id : null;
  smReturnToRegistration = Boolean(returnToReg);

  document.getElementById("schoolModalTitle").textContent = schoolObj
    ? `शाळेची माहिती बदला (School ID: ${schoolObj.id})`
    : "नवीन शाळा नोंदवा (Add School)";

  const { data: tals } = await sb
    .from("district_talukas")
    .select("taluka_name")
    .eq("district_name", sessionState.districtName)
    .order("taluka_name");
  const talList = [...new Set((tals || []).map((t) => t.taluka_name).filter(Boolean))].sort();
  document.getElementById("mSchTaluka").innerHTML =
    `<option value="">-- तालुका निवडा --</option>` +
    talList.map((t) => `<option value="${t}">${t}</option>`).join("");

  document.getElementById("mSchName").value =
    cleanVal(schoolObj?.school_name) ||
    (returnToReg ? document.getElementById("regSchoolSearchInput").value.trim() : "");
  document.getElementById("mSchAddr").value = cleanVal(schoolObj?.address);
  document.getElementById("mSchTaluka").value = cleanVal(schoolObj?.taluka);
  document.getElementById("mSchPin").value = cleanVal(schoolObj?.pin_code);
  document.getElementById("mSchUdise").value = cleanVal(schoolObj?.udise_code);
  document.getElementById("mSchBsg").value = cleanVal(schoolObj?.bsg_id);
  if (schoolObj?.medium) document.getElementById("mSchMedium").value = cleanVal(schoolObj.medium);
  if (schoolObj?.school_type) document.getElementById("mSchType").value = cleanVal(schoolObj.school_type);
  if (schoolObj?.school_level) document.getElementById("mSchLevel").value = cleanVal(schoolObj.school_level);

  document.getElementById("schoolModal").classList.remove("hidden");
}

function closeSchoolModal() {
  document.getElementById("schoolModal").classList.add("hidden");
}

function editSelectedSchool() {
  if (!smSelectedSchool) {
    alert("कृपया संपादित करण्यासाठी यादीतून प्रथम एक शाळा निवडा.");
    return;
  }
  openSchoolModal(smSelectedSchool, false);
}

async function saveSchoolModal() {
  if (!sessionState.canEditData) return;
  const payload = {
    district_name: sessionState.districtName,
    school_name: document.getElementById("mSchName").value.trim(),
    address: document.getElementById("mSchAddr").value.trim(),
    taluka: document.getElementById("mSchTaluka").value.trim(),
    pin_code: toEnglishDigits(document.getElementById("mSchPin").value.trim()),
    udise_code: toEnglishDigits(document.getElementById("mSchUdise").value.trim()),
    bsg_id: toEnglishDigits(document.getElementById("mSchBsg").value.trim()),
    medium: document.getElementById("mSchMedium").value,
    school_type: document.getElementById("mSchType").value,
    school_level: document.getElementById("mSchLevel").value
  };

  if (!payload.school_name || !payload.taluka) {
    alert("कृपया शाळेचे नाव आणि तालुका निवडा.");
    return;
  }

  let savedRow = null;
  if (smEditingId) {
    const res = await sb
      .from("schools")
      .update(payload)
      .eq("id", smEditingId)
      .select()
      .single();
    if (res.error) {
      alert("त्रुटी: " + res.error.message);
      return;
    }
    savedRow = res.data;
  } else {
    const res = await sb.from("schools").insert(payload).select().single();
    if (res.error) {
      alert("त्रुटी: " + res.error.message);
      return;
    }
    savedRow = res.data;
  }

  closeSchoolModal();
  if (smReturnToRegistration && savedRow) {
    await populateRegSchool(savedRow);
  } else {
    await loadSchoolMaster(smPage);
  }
}

async function deleteSelectedSchool() {
  if (!sessionState.canEditData) return;
  if (!smSelectedSchool) {
    alert("कृपया हटवण्यासाठी यादीतून प्रथम एक शाळा निवडा.");
    return;
  }
  if (!confirm(`तुम्हाला School ID: ${smSelectedSchool.id} ही शाळा कायमची हटवायची आहे का?`)) return;

  const { error } = await sb.from("schools").delete().eq("id", smSelectedSchool.id);
  if (error) {
    alert("त्रुटी: " + error.message);
    return;
  }
  await loadSchoolMaster(smPage);
}

// =========================================================
// REGISTRATION MODULE
// =========================================================

const TALUKA_CODES = {
  "अचलपूर": "AC", "अमरावती": "AM", "अंजनगांवसूर्जी": "AN", "चांदूरबाजार": "CB",
  "चांदूररेल्वे": "CR", "चिखलदरा": "CD", "तिवसा": "TI", "दर्यापूर": "DY",
  "धामणगांवरेल्वे": "DR", "नांदगांव खंडेश्वर": "NK", "धारणी": "DH", "भातकुली": "BH",
  "मोर्शी": "MO", "वरुड": "WR"
};

const UNIT_SECTION_CODES = {
  Bunny: "BN", Cub: "C", Bulbul: "B", Scout: "S",
  Guide: "G", Rover: "R", Ranger: "RN", Squirrel: "SQ"
};

const UNIT_CLASSES = {
  Bunny: ["Nursery", "KG1", "KG2"],
  Cub: ["1 ली", "2 री", "3 री", "4 थी", "5 वी"],
  Bulbul: ["1 ली", "2 री", "3 री", "4 थी", "5 वी"],
  Scout: ["5 वी", "6 वी", "7 वी", "8 वी", "9 वी", "10 वी"],
  Guide: ["5 वी", "6 वी", "7 वी", "8 वी", "9 वी", "10 वी"],
  Rover: ["11 वी", "12 वी", "Senior College"],
  Ranger: ["11 वी", "12 वी", "Senior College"],
  Squirrel: ["Nursery", "KG1", "KG2"]
};

const CLASS_COL_MAP = {
  "Nursery": "nursery", "KG1": "kg1", "KG2": "kg2",
  "1 ली": "class_1", "2 री": "class_2", "3 री": "class_3", "4 थी": "class_4",
  "5 वी": "class_5", "6 वी": "class_6", "7 वी": "class_7", "8 वी": "class_8",
  "9 वी": "class_9", "10 वी": "class_10", "11 वी": "class_11", "12 वी": "class_12",
  "Senior College": "senior_college"
};

const LEADER_DESIGNATIONS = {
  Bunny: "Bunny Leader (बनी लीडर)", Cub: "Cub Master - CM (कब मास्टर)",
  Bulbul: "Flock Leader - FL (फ्लॉक लीडर)", Scout: "Scout Master - SM (स्काऊट मास्टर)",
  Guide: "Guide Captain - GC (गाईड कॅप्टन)", Rover: "Rover Scout Leader - RSL (रोव्हर लीडर)",
  Ranger: "Ranger Leader - RL (रेंजर लीडर)", Squirrel: "Squirrel Leader (स्क्विरल लीडर)"
};

const ASST_DESIGNATIONS = {
  Bunny: "Asst. Bunny Leader", Cub: "Assistant Cub Master - ACM",
  Bulbul: "Assistant Flock Leader - AFL", Scout: "Assistant Scout Master - ASM",
  Guide: "Assistant Guide Captain - AGC", Rover: "Assistant Rover Leader - ARSL",
  Ranger: "Assistant Ranger Leader - ARL", Squirrel: "Asst. Squirrel Leader"
};

let regSelectedSchool = null;
let regEditingId = null;
let sfRows = [];
let sfPicked = null;
let regInitialized = false;

function getCurrentFinancialYear() {
  const now = new Date();
  const y = now.getFullYear();
  const sy = now.getMonth() < 3 ? y - 1 : y;
  const ey = sy + 1;
  return `${String(sy).slice(-2)}-${String(ey).slice(-2)}`;
}

function makeTalukaCode(taluka) {
  const clean = (taluka || "").trim();
  if (TALUKA_CODES[clean]) return TALUKA_CODES[clean];
  const ascii = clean.toUpperCase().replace(/[^A-Z]/g, "");
  return ascii.length >= 2 ? ascii.slice(0, 2) : "GN";
}

function getDistrictPrefixCode(distName) {
  if ((distName || sessionState.districtName) === "अमरावती") return "Amt";
  return "Dist";
}

async function initRegistrationTab() {
  if (!sessionState.canEditRegistrations) return;
  if (!regInitialized) {
    regInitialized = true;
    await newRegistrationForm();
  }
}

async function newRegistrationForm() {
  regSelectedSchool = null;
  regEditingId = null;
  document.getElementById("regEditBanner").classList.add("hidden");
  document.getElementById("regSaveBtn").textContent = "💾 नोंदणी जतन करा";
  document.getElementById("regSaveBtn").style.background = "#17365d";
  document.getElementById("regExistingUnitsInfo").classList.add("hidden");

  const fy = getCurrentFinancialYear();
  document.getElementById("regFinYear").value = fy;
  document.getElementById("regAppNo").value = await fetchNextApplicationNo(fy);
  document.getElementById("regLot").value = "";

  [
    "regSchoolSearchInput", "regSchName", "regSchAddr", "regSchTaluka",
    "regSchMedium", "regSchType", "regSchUdise", "regSchBsg",
    "regReceiptNo", "regTalukaCode", "regUnitName",
    "regLeaderName", "regLeaderMobile", "regLeaderWarrant",
    "regAsstName", "regAsstMobile", "regAsstWarrant"
  ].forEach((id) => (document.getElementById(id).value = ""));

  document.getElementById("regLeaderTraining").value = "";
  document.getElementById("regAsstTraining").value = "";
  document.getElementById("regReceiptDate").value = new Date().toISOString().slice(0, 10);
  document.getElementById("regUnitType").value = "Bunny";
  document.getElementById("regCharterLabel").textContent = "शाळा निवडा";

  rebuildRegClassFields();
  updateRegPlaceholders();
  updateRegTotals();
}

async function fetchNextApplicationNo(fy) {
  const { data } = await sb
    .from("unit_registrations")
    .select("application_number")
    .eq("district_name", sessionState.districtName)
    .eq("registration_year", fy)
    .order("application_number", { ascending: false })
    .limit(1);
  return data && data[0]?.application_number != null ? Number(data[0].application_number) + 1 : 1;
}

async function fetchNextCharterSerial(fy, talukaCode, sectionCode) {
  const { data } = await sb
    .from("unit_registrations")
    .select("charter_serial")
    .eq("district_name", sessionState.districtName)
    .eq("registration_year", fy)
    .eq("taluka_code", talukaCode)
    .eq("unit_section", sectionCode)
    .order("charter_serial", { ascending: false })
    .limit(1);
  return data && data[0]?.charter_serial != null ? Number(data[0].charter_serial) + 1 : 1;
}

function rebuildRegClassFields() {
  const uType = document.getElementById("regUnitType").value;
  const classes = UNIT_CLASSES[uType] || [];
  document.getElementById("regClassGrid").innerHTML = classes
    .map(
      (cls) => `
      <div class="class-box">
        <label>${cls}</label>
        <input type="number" min="0" max="9999" value="0" data-class="${cls}" oninput="updateRegTotals()" />
      </div>`
    )
    .join("");
}

function updateRegPlaceholders() {
  const uType = document.getElementById("regUnitType").value;
  document.getElementById("regLeaderName").placeholder =
    `${LEADER_DESIGNATIONS[uType] || "युनिट लीडर"} नाव टाका`;
  document.getElementById("regAsstName").placeholder =
    `${ASST_DESIGNATIONS[uType] || "सहाय्यक युनिट लीडर"} नाव टाका`;
}

function updateRegTotals() {
  let members = 0;
  document.querySelectorAll("#regClassGrid input").forEach((inp) => {
    members += Math.max(0, intVal(inp.value));
  });
  let leaders = 0;
  if (document.getElementById("regLeaderName").value.trim()) leaders++;
  if (document.getElementById("regAsstName").value.trim()) leaders++;

  document.getElementById("regMemberTotalBox").textContent = members;
  document.getElementById("regLeaderTotalBox").textContent = leaders;
  document.getElementById("regGrandTotalBox").textContent = members + leaders;
}

async function onRegUnitTypeChanged() {
  rebuildRegClassFields();
  updateRegPlaceholders();
  updateRegTotals();
  await updateRegCharterLabel();
}

async function updateRegCharterLabel() {
  if (!regSelectedSchool) {
    document.getElementById("regCharterLabel").textContent = "शाळा निवडा";
    return;
  }
  const tCode = document.getElementById("regTalukaCode").value.trim();
  const uType = document.getElementById("regUnitType").value;
  const secCode = UNIT_SECTION_CODES[uType] || "";
  const fy = document.getElementById("regFinYear").value.trim();
  const prefix = getDistrictPrefixCode(sessionState.districtName);
  const serial = await fetchNextCharterSerial(fy, tCode, secCode);
  document.getElementById("regCharterLabel").textContent =
    `${prefix}-${tCode}-${secCode}-${String(serial).padStart(4, "0")}/${fy}`;
}

async function openRegSchoolFinder() {
  sfPicked = null;

  const distSel = document.getElementById("sfDistrict");
  if (sessionState.districtName) {
    distSel.innerHTML = `<option value="${sessionState.districtName}">${sessionState.districtName}</option>`;
    distSel.disabled = true;
    document.getElementById("sfDistColHdr").classList.add("hidden");
  } else {
    distSel.disabled = false;
    document.getElementById("sfDistColHdr").classList.remove("hidden");
    distSel.innerHTML =
      `<option value="">सर्व जिल्हे</option>` +
      allDistricts.map((d) => `<option value="${d}">${d}</option>`).join("");
  }

  document.getElementById("sfSchoolType").innerHTML =
    `<option value="">सर्व शाळा प्रकार</option>` +
    [
      "खाजगी अनुदानित",
      "खाजगी विनाअनुदानित",
      "जिल्हा परिषद",
      "नगर परिषद / मनपा",
      "शासकीय / आश्रमशाळा",
      "महाविद्यालय"
    ]
      .map((t) => `<option value="${t}">${t}</option>`)
      .join("");

  await loadSfTalukas();
  document.getElementById("sfQuery").value = document.getElementById("regSchoolSearchInput").value.trim();
  document.getElementById("regSchoolFinderModal").classList.remove("hidden");
  await searchRegSchools();
}

async function loadSfTalukas() {
  const dist = sessionState.districtName || document.getElementById("sfDistrict").value;
  let q = sb.from("district_talukas").select("taluka_name").order("taluka_name");
  if (dist) q = q.eq("district_name", dist);
  const { data } = await q;
  const talList = [...new Set((data || []).map((t) => t.taluka_name).filter(Boolean))].sort();
  document.getElementById("sfTaluka").innerHTML =
    `<option value="">सर्व तालुके</option>` + talList.map((t) => `<option value="${t}">${t}</option>`).join("");
}

async function onSfDistrictChanged() {
  await loadSfTalukas();
  await searchRegSchools();
}

async function clearRegSchoolFinder() {
  if (!sessionState.districtName) document.getElementById("sfDistrict").value = "";
  document.getElementById("sfTaluka").value = "";
  document.getElementById("sfSchoolType").value = "";
  document.getElementById("sfQuery").value = "";
  await searchRegSchools();
}

function closeRegSchoolFinder() {
  document.getElementById("regSchoolFinderModal").classList.add("hidden");
}

async function searchRegSchools() {
  const dist = sessionState.districtName || document.getElementById("sfDistrict").value;
  const tal = document.getElementById("sfTaluka").value;
  const sType = document.getElementById("sfSchoolType").value;
  const qText = document.getElementById("sfQuery").value.trim();

  let q = sb
    .from("schools")
    .select("*")
    .order("taluka")
    .order("school_name")
    .limit(300);
  if (dist) q = q.eq("district_name", dist);
  if (tal) q = q.eq("taluka", tal);
  if (sType) q = q.eq("school_type", sType);
  if (qText) {
    q = q.or(`school_name.ilike.%${qText}%,udise_code.ilike.%${qText}%,bsg_id.ilike.%${qText}%,address.ilike.%${qText}%`);
  }

  const { data } = await q;
  sfRows = data || [];
  document.getElementById("sfCountLabel").textContent = `${sfRows.length} शाळा सापडल्या`;

  const hideDist = Boolean(sessionState.districtName);
  document.getElementById("sfTableBody").innerHTML = sfRows
    .map(
      (s, i) => `
      <tr onclick="sfPicked = sfRows[${i}]; document.querySelectorAll('#sfTableBody tr').forEach(r=>r.classList.remove('selected')); this.classList.add('selected');"
          ondblclick="sfPicked = sfRows[${i}]; confirmRegSchoolChoice();">
        <td class="tc" style="background:#f1f5f9;font-weight:bold;">${i + 1}</td>
        <td class="tc">${cleanVal(s.id)}</td>
        <td class="${hideDist ? "hidden" : ""}">${cleanVal(s.district_name)}</td>
        <td class="tc">${cleanVal(s.udise_code)}</td>
        <td class="tc">${cleanVal(s.bsg_id)}</td>
        <td>${cleanVal(s.school_name)}${s.address && s.address !== s.school_name ? ", " + cleanVal(s.address) : ""}</td>
        <td>${cleanVal(s.taluka)}</td>
        <td class="tc">${cleanVal(s.medium)}</td>
        <td>${cleanVal(s.school_type)}</td>
      </tr>`
    )
    .join("");
}

async function confirmRegSchoolChoice() {
  const chosen = sfPicked || sfRows[0];
  if (!chosen) {
    alert("कृपया यादीतून शाळा निवडा.");
    return;
  }
  closeRegSchoolFinder();
  await populateRegSchool(chosen);
}

async function populateRegSchool(school) {
  regSelectedSchool = school;
  document.getElementById("regSchoolSearchInput").value = cleanVal(school.school_name);
  document.getElementById("regSchName").value = cleanVal(school.school_name);
  document.getElementById("regSchAddr").value = cleanVal(school.address);
  document.getElementById("regSchTaluka").value = cleanVal(school.taluka);
  document.getElementById("regSchMedium").value = cleanVal(school.medium);
  document.getElementById("regSchType").value = cleanVal(school.school_type);
  document.getElementById("regSchUdise").value = cleanVal(school.udise_code);
  document.getElementById("regSchBsg").value = cleanVal(school.bsg_id);
  document.getElementById("regTalukaCode").value = makeTalukaCode(school.taluka);

  if (!regEditingId) {
    const fy = document.getElementById("regFinYear").value.trim();
    document.getElementById("regAppNo").value = await fetchNextApplicationNo(fy);
  }
  await updateRegCharterLabel();

  const fy = document.getElementById("regFinYear").value.trim();
  const { data: existing } = await sb
    .from("unit_registrations")
    .select("unit_type, charter_number")
    .eq("school_id", school.id)
    .eq("registration_year", fy);
  const banner = document.getElementById("regExistingUnitsInfo");
  banner.classList.remove("hidden");
  if (existing && existing.length) {
    banner.textContent =
      `ℹ️ या शाळेची सन ${fy} मध्ये आधीच नोंदणीकृत पथके (${existing.length}): ` +
      existing.map((r) => `${r.unit_type} (${r.charter_number || "No Charter"})`).join(", ");
  } else {
    banner.textContent = `✓ या शाळेची सन ${fy} मध्ये अद्याप कोणतीही नोंदणी झालेली नाही.`;
  }
}

async function saveUnitRegistration() {
  if (!sessionState.canEditRegistrations) return;

  const lot = document.getElementById("regLot").value;
  if (!lot) { alert("कृपया लॉट निवडा (लॉट 1 / लॉट 2 / लॉट 3 / जिल्हा परिषद)."); return; }
  if (!regSelectedSchool) { alert("कृपया प्रथम School Master मधून शाळा निवडा."); return; }

  const receiptNo = toEnglishDigits(document.getElementById("regReceiptNo").value.trim());
  const unitName = cleanVal(document.getElementById("regUnitName").value);
  const leaderName = cleanVal(document.getElementById("regLeaderName").value);
  if (!receiptNo) { alert("कृपया पावती क्रमांक टाका."); return; }
  if (!unitName) { alert("कृपया पथकाचे नाव टाका."); return; }
  if (!leaderName) { alert("कृपया युनिट लीडरचे नाव टाका."); return; }

  const fy = document.getElementById("regFinYear").value.trim();
  const unitType = document.getElementById("regUnitType").value;
  const secCode = UNIT_SECTION_CODES[unitType];
  const tCode = document.getElementById("regTalukaCode").value.trim();
  const prefix = getDistrictPrefixCode(sessionState.districtName);

  let charterNumber = document.getElementById("regCharterLabel").textContent.trim();
  let charterSerial = 1;
  if (regEditingId) {
    const parts = charterNumber.split("-");
    charterSerial = parseInt((parts[parts.length - 1] || "1").split("/")[0], 10) || 1;
  } else {
    charterSerial = await fetchNextCharterSerial(fy, tCode, secCode);
    charterNumber = `${prefix}-${tCode}-${secCode}-${String(charterSerial).padStart(4, "0")}/${fy}`;
  }

  const classVals = {
    nursery: 0, kg1: 0, kg2: 0,
    class_1: 0, class_2: 0, class_3: 0, class_4: 0,
    class_5: 0, class_6: 0, class_7: 0, class_8: 0,
    class_9: 0, class_10: 0, class_11: 0, class_12: 0,
    senior_college: 0
  };
  document.querySelectorAll("#regClassGrid input").forEach((inp) => {
    const dbCol = CLASS_COL_MAP[inp.dataset.class];
    if (dbCol) classVals[dbCol] = Math.max(0, intVal(inp.value));
  });

  const memberTotal = Object.values(classVals).reduce((a, b) => a + b, 0);
  const asstName = cleanVal(document.getElementById("regAsstName").value);
  const leaderTotal = (leaderName ? 1 : 0) + (asstName ? 1 : 0);
  const grandTotal = memberTotal + leaderTotal;

  const payload = {
    district_name: sessionState.districtName,
    district_code: sessionState.districtName === "अमरावती" ? "AMT" : prefix.toUpperCase(),
    registration_year: fy,
    application_number: intVal(document.getElementById("regAppNo").value),
    lot,
    receipt_number: receiptNo,
    receipt_date: document.getElementById("regReceiptDate").value,
    school_id: regSelectedSchool.id,
    udise_code: cleanVal(regSelectedSchool.udise_code),
    bsg_id: cleanVal(regSelectedSchool.bsg_id),
    school_name: cleanVal(regSelectedSchool.school_name),
    address: cleanVal(regSelectedSchool.address),
    taluka: cleanVal(regSelectedSchool.taluka),
    taluka_code: tCode,
    medium: cleanVal(regSelectedSchool.medium),
    school_type: cleanVal(regSelectedSchool.school_type),
    unit_name: unitName,
    unit_type: unitType,
    unit_section: secCode,
    charter_serial: charterSerial,
    charter_number: charterNumber,
    unit_leader_name: leaderName,
    unit_leader_mobile: toEnglishDigits(document.getElementById("regLeaderMobile").value.trim()),
    unit_leader_training: document.getElementById("regLeaderTraining").value,
    unit_leader_warrant: toEnglishDigits(document.getElementById("regLeaderWarrant").value.trim()),
    assistant_leader_name: asstName,
    assistant_leader_mobile: toEnglishDigits(document.getElementById("regAsstMobile").value.trim()),
    assistant_leader_training: document.getElementById("regAsstTraining").value,
    assistant_leader_warrant: toEnglishDigits(document.getElementById("regAsstWarrant").value.trim()),
    ...classVals,
    member_total: memberTotal,
    leader_total: leaderTotal,
    grand_total: grandTotal,
    updated_by: sessionState.username,
    updated_at: new Date().toISOString()
  };

  let res;
  if (regEditingId) {
    res = await sb
      .from("unit_registrations")
      .update(payload)
      .eq("id", regEditingId)
      .eq("district_name", sessionState.districtName);
  } else {
    payload.created_by = sessionState.username;
    res = await sb.from("unit_registrations").insert(payload);
  }

  if (res.error) {
    alert("नोंदणी जतन करताना त्रुटी आली: " + res.error.message);
    return;
  }

  alert(
    `युनिट नोंदणी यशस्वीरित्या जतन झाली!\n\n` +
    `अर्ज क्रमांक : ${payload.application_number}\n` +
    `चार्टर क्रमांक : ${charterNumber}\n` +
    `सभासद : ${memberTotal} | लीडर : ${leaderTotal} | एकूण : ${grandTotal}`
  );
  await newRegistrationForm();
}

async function editRegistrationRecord(recordId) {
  if (!sessionState.canEditRegistrations) return;
  const { data: row, error } = await sb
    .from("unit_registrations")
    .select("*")
    .eq("id", recordId)
    .single();
  if (error || !row) {
    alert("नोंदणी सापडली नाही.");
    return;
  }

  activateTab("registration");
  regInitialized = true;
  regEditingId = recordId;
  document.getElementById("regEditBanner").classList.remove("hidden");
  document.getElementById("regEditBannerText").textContent =
    `⚠️ नोंदणी संपादन मोड — अर्ज क्र. ${row.application_number} (${row.school_name} - ${row.unit_type}) संपादन करत आहात.`;
  document.getElementById("regSaveBtn").textContent = "💾 बदल जतन करा (Update)";
  document.getElementById("regSaveBtn").style.background = "#d97706";

  document.getElementById("regFinYear").value = cleanVal(row.registration_year);
  document.getElementById("regAppNo").value = cleanVal(row.application_number);
  document.getElementById("regLot").value = cleanVal(row.lot);
  document.getElementById("regReceiptNo").value = cleanVal(row.receipt_number);
  if (row.receipt_date) document.getElementById("regReceiptDate").value = String(row.receipt_date).slice(0, 10);

  await populateRegSchool({
    id: row.school_id,
    district_name: row.district_name,
    school_name: row.school_name,
    address: row.address,
    taluka: row.taluka,
    medium: row.medium,
    school_type: row.school_type,
    udise_code: row.udise_code,
    bsg_id: row.bsg_id
  });

  document.getElementById("regUnitType").value = cleanVal(row.unit_type) || "Scout";
  rebuildRegClassFields();
  updateRegPlaceholders();

  document.getElementById("regUnitName").value = cleanVal(row.unit_name);
  document.getElementById("regCharterLabel").textContent = cleanVal(row.charter_number);
  document.getElementById("regLeaderName").value = cleanVal(row.unit_leader_name);
  document.getElementById("regLeaderMobile").value = cleanVal(row.unit_leader_mobile);
  document.getElementById("regLeaderTraining").value = cleanVal(row.unit_leader_training);
  document.getElementById("regLeaderWarrant").value = cleanVal(row.unit_leader_warrant);
  document.getElementById("regAsstName").value = cleanVal(row.assistant_leader_name);
  document.getElementById("regAsstMobile").value = cleanVal(row.assistant_leader_mobile);
  document.getElementById("regAsstTraining").value = cleanVal(row.assistant_leader_training);
  document.getElementById("regAsstWarrant").value = cleanVal(row.assistant_leader_warrant);

  document.querySelectorAll("#regClassGrid input").forEach((inp) => {
    const dbCol = CLASS_COL_MAP[inp.dataset.class];
    if (dbCol) inp.value = Number(row[dbCol] || 0);
  });
  updateRegTotals();
}

// =========================================================
// REGISTRATION RECORDS MODULE (SCHOOL-GROUPED TREE VIEW)
// =========================================================

let rrInitialized = false;
let rrGroupedList = [];

async function initRegistrationRecordsTab() {
  const isState = !sessionState.districtName;
  document.getElementById("rrDistCell").classList.toggle("hidden", !isState);

  if (!rrInitialized) {
    if (isState) {
      document.getElementById("rrDistrict").innerHTML =
        `<option value="">सर्व जिल्हे (All Districts)</option>` +
        allDistricts.map((d) => `<option value="${d}">${d}</option>`).join("");
    }
    await reloadRrFilters(true);
    rrInitialized = true;
  }
  await loadRegistrationRecords();
}

async function reloadRrFilters(selectCurrentYear = false) {
  const dist = sessionState.districtName || document.getElementById("rrDistrict").value;
  const rows = await fetchAllBatched("unit_registrations", "registration_year,taluka", (q) =>
    dist ? q.eq("district_name", dist) : q
  );
  const years = [...new Set(rows.map((r) => r.registration_year).filter(Boolean))].sort().reverse();
  const talukas = [...new Set(rows.map((r) => r.taluka).filter(Boolean))].sort();

  const ySel = document.getElementById("rrYear");
  ySel.innerHTML =
    `<option value="">सर्व आर्थिक वर्ष</option>` + years.map((y) => `<option value="${y}">${y}</option>`).join("");
  if (selectCurrentYear) {
    const curFy = getCurrentFinancialYear();
    if (years.includes(curFy)) ySel.value = curFy;
  }

  document.getElementById("rrTaluka").innerHTML =
    `<option value="">सर्व तालुके</option>` + talukas.map((t) => `<option value="${t}">${t}</option>`).join("");
}

async function onRrDistrictChanged() {
  await reloadRrFilters(false);
  await loadRegistrationRecords();
}

function clearRrFilters() {
  if (!sessionState.districtName) document.getElementById("rrDistrict").value = "";
  document.getElementById("rrTaluka").value = "";
  document.getElementById("rrUnitType").value = "";
  document.getElementById("rrSearch").value = "";
  reloadRrFilters(true).then(loadRegistrationRecords);
}

function toggleAllRrCards(expand) {
  document.querySelectorAll("#rrGroupsContainer .unit-sub-list").forEach((el) => {
    el.classList.toggle("hidden", !expand);
  });
}

async function loadRegistrationRecords() {
  const dist = sessionState.districtName || document.getElementById("rrDistrict").value;
  const yr = document.getElementById("rrYear").value;
  const tal = document.getElementById("rrTaluka").value;
  const uType = document.getElementById("rrUnitType").value;
  const search = document.getElementById("rrSearch").value.trim();

  const rows = await fetchAllBatched("unit_registrations", "*", (q) => {
    if (dist) q = q.eq("district_name", dist);
    if (yr) q = q.eq("registration_year", yr);
    if (tal) q = q.eq("taluka", tal);
    if (uType) q = q.eq("unit_type", uType);
    if (search) {
      q = q.or(
        `school_name.ilike.%${search}%,unit_name.ilike.%${search}%,unit_leader_name.ilike.%${search}%,charter_number.ilike.%${search}%,udise_code.ilike.%${search}%,bsg_id.ilike.%${search}%`
      );
    }
    return q;
  });

  const grouped = new Map();
  for (const r of rows) {
    const key = `${r.district_name}|${r.registration_year}|${r.school_id || r.school_name}|${r.taluka}`;
    if (!grouped.has(key)) {
      grouped.set(key, {
        district: cleanVal(r.district_name),
        school_name: cleanVal(r.school_name) || "शाळेचे नाव उपलब्ध नाही",
        taluka: cleanVal(r.taluka),
        year: cleanVal(r.registration_year),
        units: []
      });
    }
    grouped.get(key).units.push(r);
  }

  rrGroupedList = [...grouped.values()];
  document.getElementById("rrSchoolCount").textContent = rrGroupedList.length;
  document.getElementById("rrUnitCount").textContent = rows.length;

  const showDist = !sessionState.districtName;
  const container = document.getElementById("rrGroupsContainer");
  if (!rrGroupedList.length) {
    container.innerHTML = `<div class="panel-card tc" style="color:#64748b;">कोणतीही नोंदणी सापडली नाही.</div>`;
    return;
  }

  container.innerHTML = rrGroupedList
    .map(
      (grp, gIdx) => `
      <div class="sch-group-card">
        <div class="sch-group-hdr">
          <div style="cursor:pointer;" onclick="this.parentElement.nextElementSibling.classList.toggle('hidden')">
            <strong style="color:#17365d;font-size:15px;margin-right:10px;">🏫 ${grp.school_name}</strong>
            ${showDist ? `<span class="pill" style="background:#fef3c7;color:#92400e;">जिल्हा: ${grp.district}</span>` : ""}
            <span class="pill" style="background:#dbeafe;color:#1e3a8a;">तालुका: ${grp.taluka}</span>
            <span class="pill" style="background:#e0e7ff;color:#312e81;">वर्ष: ${grp.year}</span>
            <span class="pill" style="background:#dcfce7;color:#14532d;">${grp.units.length} युनिट</span>
          </div>
          <button class="btn btn-purple no-print" onclick="openRrDetailModal(${gIdx})">👁️ View</button>
        </div>
        <div class="unit-sub-list">
          ${grp.units
            .map(
              (u) => `
              <div class="unit-sub-row">
                <span class="pill" style="background:#eef2ff;color:#1e40af;">अर्ज क्र.: ${cleanVal(u.application_number)}</span>
                <span class="pill" style="background:#dcfce7;color:#166534;">पथक: ${cleanVal(u.unit_type)}</span>
                <span><strong>पथकाचे नाव:</strong> ${cleanVal(u.unit_name)} | <strong>युनिट लीडर:</strong> ${cleanVal(u.unit_leader_name)} | <strong>सभासद:</strong> ${cleanVal(u.member_total) || 0} | <strong>लीडर:</strong> ${cleanVal(u.leader_total) || 0}${u.charter_number ? ` | <strong>चार्टर क्र.:</strong> ${cleanVal(u.charter_number)}` : ""}</span>
              </div>`
            )
            .join("")}
        </div>
      </div>`
    )
    .join("");
}

function openRrDetailModal(groupIdx) {
  const grp = rrGroupedList[groupIdx];
  if (!grp) return;
  const first = grp.units[0];

  document.getElementById("rrDetailHeader").innerHTML = `
    <div style="background:#eaf2fb;border:1px solid #bfd3ea;border-radius:8px;padding:12px 14px;">
      <h3 style="margin:0 0 6px;color:#17365d;">🏫 ${grp.school_name} (${grp.year})</h3>
      <div style="font-size:13px;">
        <strong>जिल्हा:</strong> ${cleanVal(first.district_name)} |
        <strong>तालुका:</strong> ${grp.taluka} (${cleanVal(first.taluka_code)}) |
        <strong>UDISE:</strong> ${cleanVal(first.udise_code)} |
        <strong>BSG ID:</strong> ${cleanVal(first.bsg_id)} |
        <strong>माध्यम:</strong> ${cleanVal(first.medium)} |
        <strong>प्रकार:</strong> ${cleanVal(first.school_type)}<br>
        <strong>पत्ता:</strong> ${cleanVal(first.address)}
      </div>
    </div>`;

  let totM = 0, totL = 0, totG = 0;
  document.getElementById("rrDetailUnits").innerHTML = grp.units
    .map((r, i) => {
      totM += Number(r.member_total || 0);
      totL += Number(r.leader_total || 0);
      totG += Number(r.grand_total || 0);
      const canMod = sessionState.canEditRegistrations && r.district_name === sessionState.districtName;
      return `
        <div class="panel-card" style="margin-bottom:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <strong style="color:#17365d;">[${i + 1}] अर्ज क्र.: ${cleanVal(r.application_number)} | पथक: ${cleanVal(r.unit_type)} | ${cleanVal(r.unit_name)}</strong>
            ${
              canMod
                ? `<div style="display:flex;gap:6px;">
                     <button class="btn btn-amber" onclick="document.getElementById('rrDetailModal').classList.add('hidden'); editRegistrationRecord(${r.id});">✏️ Edit</button>
                     <button class="btn btn-red" onclick="deleteRegistrationRecord(${r.id})">🗑️ Delete</button>
                   </div>`
                : ""
            }
          </div>
          <div style="font-size:13px;line-height:1.5;">
            <strong>लॉट:</strong> ${cleanVal(r.lot)} | <strong>पावती क्र.:</strong> ${cleanVal(r.receipt_number)} (${cleanVal(r.receipt_date)}) | <strong>चार्टर:</strong> ${cleanVal(r.charter_number)}<br>
            <strong>युनिट लीडर:</strong> ${cleanVal(r.unit_leader_name)} (मो.: ${cleanVal(r.unit_leader_mobile)}) | <strong>प्रशिक्षण:</strong> ${cleanVal(r.unit_leader_training)}<br>
            ${r.assistant_leader_name ? `<strong>सहाय्यक लीडर:</strong> ${cleanVal(r.assistant_leader_name)} (मो.: ${cleanVal(r.assistant_leader_mobile)})<br>` : ""}
            <strong>सभासद:</strong> ${cleanVal(r.member_total) || 0} | <strong>लीडर:</strong> ${cleanVal(r.leader_total) || 0} | <strong>एकूण:</strong> ${cleanVal(r.grand_total) || 0}
          </div>
        </div>`;
    })
    .join("");

  document.getElementById("rrDetailTotals").innerHTML = `
    <div style="background:#eef7ee;border:1px solid #b7dfb9;border-radius:6px;padding:8px 12px;color:#1b5e20;font-weight:bold;">
      एकूण युनिट: ${grp.units.length} | एकूण सभासद: ${totM} | एकूण लीडर: ${totL} | एकूण संख्या: ${totG}
    </div>`;

  document.getElementById("rrDetailModal").classList.remove("hidden");
}

async function deleteRegistrationRecord(recordId) {
  if (!sessionState.canEditRegistrations) return;
  if (!confirm("तुम्हाला ही युनिट नोंदणी कायमची हटवायची आहे का?")) return;
  const { error } = await sb
    .from("unit_registrations")
    .delete()
    .eq("id", recordId)
    .eq("district_name", sessionState.districtName);
  if (error) {
    alert("त्रुटी: " + error.message);
    return;
  }
  document.getElementById("rrDetailModal").classList.add("hidden");
  await loadRegistrationRecords();
}

// =========================================================
// REPORTS MODULE (EXACT 35-COLUMN REPORT + EXCEL EXPORT)
// =========================================================

const REPORT_HEADERS = [
  "अ.क्र.",
  "अर्ज क्रमांक",
  "लॉट १/ २/ ३",
  "विभाग",
  "पावती दिनांक",
  "पावती क्रमांक",
  "युडायस / बीएसजी आयडी",
  "तालुका",
  "शाळा प्रकार",
  "शाळा माध्यम",
  "शाळेचे नाव व पत्ता",
  "पथकाचे नाव",
  "चार्टर क्रमांक",
  "युनिट लीडर नाव / सहाय्यक युनिट लीडर नाव",
  "प्रशिक्षण",
  "अधिकारपत्र क्रमांक",
  "Nursery",
  "KG1",
  "KG2",
  "१ ली",
  "२ री",
  "३ री",
  "४ थी",
  "५ वी",
  "६ वी",
  "७ वी",
  "८ वी",
  "९ वी",
  "१० वी",
  "११ वी",
  "१२ वी",
  "वरिष्ठ महाविद्यालय",
  "लीडर संख्या",
  "सभासद संख्या",
  "एकूण सभासद (युनिट लीडरसह) संख्या"
];

let repInitialized = false;
let repLastRecords = [];

async function initReportsTab() {
  const isState = !sessionState.districtName;
  document.getElementById("repDistCell").classList.toggle("hidden", !isState);

  if (!repInitialized) {
    document.getElementById("repTableHead").innerHTML =
      `<tr>` + REPORT_HEADERS.map((h) => `<th>${h}</th>`).join("") + `</tr>`;

    if (isState) {
      document.getElementById("repDistrict").innerHTML =
        `<option value="">सर्व जिल्हे (All Districts)</option>` +
        allDistricts.map((d) => `<option value="${d}">${d}</option>`).join("");
    }
    await loadReportFilterDropdowns(false);
    repInitialized = true;
  }
  await refreshReportTable();
}

async function loadReportFilterDropdowns(preserve = true) {
  const dist = sessionState.districtName || document.getElementById("repDistrict").value;
  const oldYr = preserve ? document.getElementById("repYear").value : "";
  const oldTal = preserve ? document.getElementById("repTaluka").value : "";
  const oldType = preserve ? document.getElementById("repUnitType").value : "";

  const rows = await fetchAllBatched("unit_registrations", "registration_year,taluka,unit_type", (q) =>
    dist ? q.eq("district_name", dist) : q
  );

  const years = [...new Set(rows.map((r) => cleanVal(r.registration_year)).filter(Boolean))].sort().reverse();
  const talukas = [...new Set(rows.map((r) => cleanVal(r.taluka)).filter(Boolean))].sort();
  const types = [...new Set(rows.map((r) => cleanVal(r.unit_type)).filter(Boolean))].sort();

  const ySel = document.getElementById("repYear");
  ySel.innerHTML = `<option value="">सर्व वर्षे</option>` + years.map((y) => `<option value="${y}">${y}</option>`).join("");
  if (oldYr && years.includes(oldYr)) ySel.value = oldYr;

  const tSel = document.getElementById("repTaluka");
  tSel.innerHTML = `<option value="">सर्व तालुके</option>` + talukas.map((t) => `<option value="${t}">${t}</option>`).join("");
  if (oldTal && talukas.includes(oldTal)) tSel.value = oldTal;

  const uSel = document.getElementById("repUnitType");
  uSel.innerHTML = `<option value="">सर्व युनिट प्रकार</option>` + types.map((u) => `<option value="${u}">${u}</option>`).join("");
  if (oldType && types.includes(oldType)) uSel.value = oldType;

  await loadReportSchoolDropdown(preserve);
}

async function loadReportSchoolDropdown(preserve = true) {
  const dist = sessionState.districtName || document.getElementById("repDistrict").value;
  const yr = document.getElementById("repYear").value;
  const tal = document.getElementById("repTaluka").value;
  const oldSch = preserve ? document.getElementById("repSchool").value : "";

  const rows = await fetchAllBatched("unit_registrations", "school_name,address", (q) => {
    if (dist) q = q.eq("district_name", dist);
    if (yr) q = q.eq("registration_year", yr);
    if (tal) q = q.eq("taluka", tal);
    return q;
  });

  const seen = new Set();
  const list = [];
  for (const r of rows) {
    const sn = cleanVal(r.school_name);
    const ad = cleanVal(r.address);
    const key = `${sn}|||${ad}`;
    if (sn && !seen.has(key)) {
      seen.add(key);
      list.push({ key, label: ad ? `${sn} — ${ad}` : sn });
    }
  }
  list.sort((a, b) => a.label.localeCompare(b.label));

  const sSel = document.getElementById("repSchool");
  sSel.innerHTML =
    `<option value="">सर्व नोंदणीकृत शाळा</option>` +
    list.map((s) => `<option value="${s.key.replace(/"/g, "&quot;")}">${s.label}</option>`).join("");
  if (oldSch && seen.has(oldSch)) sSel.value = oldSch;
}

async function onRepDistrictChanged() {
  await loadReportFilterDropdowns(true);
  await refreshReportTable();
}

async function onRepPrimaryChanged() {
  await loadReportSchoolDropdown(true);
  await refreshReportTable();
}

async function reloadAllReportFilters() {
  await loadReportFilterDropdowns(true);
  await refreshReportTable();
}

function clearReportFilters() {
  if (!sessionState.districtName) document.getElementById("repDistrict").value = "";
  document.getElementById("repYear").value = "";
  document.getElementById("repTaluka").value = "";
  document.getElementById("repUnitType").value = "";
  document.getElementById("repSchool").value = "";
  document.getElementById("repSearch").value = "";
  loadReportSchoolDropdown(false).then(refreshReportTable);
}

function buildReportRowValues(index, r) {
  const dept = cleanVal(r.unit_section) || cleanVal(r.unit_type);
  const udiseOrBsg = cleanVal(r.udise_code) || cleanVal(r.bsg_id);

  const schName = cleanVal(r.school_name);
  const addr = cleanVal(r.address);
  const tal = cleanVal(r.taluka);
  const dist = cleanVal(r.district_name) || sessionState.districtName || "अमरावती";
  const pin = cleanVal(r.pin_code);

  const schLines = [];
  if (schName) schLines.push(schName);
  if (addr) schLines.push(addr);
  let locLine = tal ? `ता.${tal}, जि.${dist}` : `जि.${dist}`;
  if (pin) locLine += ` ${pin}`;
  schLines.push(locLine);

  const lName = cleanVal(r.unit_leader_name);
  const aName = cleanVal(r.assistant_leader_name);
  const leaders = [lName, aName].filter(Boolean).join("\n");

  const lTrain = cleanVal(r.unit_leader_training);
  const aTrain = cleanVal(r.assistant_leader_training);
  const training = [lTrain, aTrain].filter(Boolean).join("\n");

  const lWar = cleanVal(r.unit_leader_warrant);
  const aWar = cleanVal(r.assistant_leader_warrant);
  const warrant = [lWar, aWar].filter(Boolean).join("\n");

  return [
    index,
    cleanVal(r.application_number),
    cleanVal(r.lot),
    dept,
    cleanVal(r.receipt_date),
    cleanVal(r.receipt_number),
    udiseOrBsg,
    tal,
    cleanVal(r.school_type),
    cleanVal(r.medium),
    schLines.join("\n"),
    cleanVal(r.unit_name),
    cleanVal(r.charter_number),
    leaders,
    training,
    warrant,
    intVal(r.nursery),
    intVal(r.kg1),
    intVal(r.kg2),
    intVal(r.class_1),
    intVal(r.class_2),
    intVal(r.class_3),
    intVal(r.class_4),
    intVal(r.class_5),
    intVal(r.class_6),
    intVal(r.class_7),
    intVal(r.class_8),
    intVal(r.class_9),
    intVal(r.class_10),
    intVal(r.class_11),
    intVal(r.class_12),
    intVal(r.senior_college),
    intVal(r.leader_total),
    intVal(r.member_total),
    intVal(r.grand_total)
  ];
}

async function fetchFilteredReportRecords(viewOnly = true) {
  const dist = sessionState.districtName || document.getElementById("repDistrict").value;
  const yr = document.getElementById("repYear").value;
  const tal = document.getElementById("repTaluka").value;
  const uType = document.getElementById("repUnitType").value;

  let records = await fetchAllBatched("unit_registrations", "*", (q) => {
    if (dist) q = q.eq("district_name", dist);
    if (yr) q = q.eq("registration_year", yr);
    if (tal) q = q.eq("taluka", tal);
    if (uType) q = q.eq("unit_type", uType);
    return q;
  });

  if (viewOnly) {
    const schKey = document.getElementById("repSchool").value;
    const search = document.getElementById("repSearch").value.trim().toLowerCase();

    if (schKey) {
      const [sn, ad] = schKey.split("|||");
      records = records.filter(
        (r) => cleanVal(r.school_name) === sn && (!ad || cleanVal(r.address) === ad)
      );
    }

    if (search) {
      records = records.filter((r) =>
        ["udise_code", "bsg_id", "school_name", "address", "unit_leader_name", "unit_name"]
          .some((k) => cleanVal(r[k]).toLowerCase().includes(search))
      );
    }
  }

  records.sort((a, b) => {
    const an = intVal(a.application_number) || 999999;
    const bn = intVal(b.application_number) || 999999;
    return an - bn || intVal(a.id) - intVal(b.id);
  });

  return records;
}

async function refreshReportTable() {
  const records = await fetchFilteredReportRecords(true);
  repLastRecords = records;

  let mTot = 0, lTot = 0, gTot = 0;
  records.forEach((r) => {
    mTot += intVal(r.member_total);
    lTot += intVal(r.leader_total);
    gTot += intVal(r.grand_total);
  });

  document.getElementById("repSumUnits").textContent = records.length;
  document.getElementById("repSumMembers").textContent = mTot;
  document.getElementById("repSumLeaders").textContent = lTot;
  document.getElementById("repSumGrand").textContent = gTot;

  const tbody = document.getElementById("repTableBody");
  if (!records.length) {
    tbody.innerHTML = `<tr><td colspan="35" class="tc" style="color:#64748b;padding:14px;">नोंदणी नोंदी उपलब्ध नाहीत.</td></tr>`;
    return;
  }

  tbody.innerHTML = records
    .map((r, idx) => {
      const vals = buildReportRowValues(idx + 1, r);
      return (
        `<tr>` +
        vals
          .map((v, cIdx) => {
            const esc = String(v ?? "").replace(/\n/g, "<br>");
            return cIdx === 10
              ? `<td style="text-align:left;min-width:210px;">${esc}</td>`
              : `<td class="tc">${esc}</td>`;
          })
          .join("") +
        `</tr>`
      );
    })
    .join("");
}

// === REGISTRATION_REPORT_EXPORT_STYLE_V1 ===
function applyRegistrationReportStyle(wb, sheetName) {
  if (!wb || !wb.Sheets || typeof XLSX === "undefined") return;
  const ws = wb.Sheets[sheetName] || wb.Sheets[wb.SheetNames[0]];
  if (!ws) return;

  const colCount = 35; // A to AI
  ws["!merges"] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: colCount - 1 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: colCount - 1 } }
  ];

  const colWidths = [
    5.0, 5.0, 6.0, 6.0, 11.0, 5.11, 15.78, 10.22, 8.11, 8.11,
    28.11, 20.44, 12.44, 32.11, 14.36, 10.22, 6.55,
    6.0, 6.0, 6.0, 6.0, 6.0, 6.0, 6.0, 6.0, 6.0, 6.0, 6.0, 6.0, 6.0, 6.0, 6.0,
    6.67, 6.67, 9.22
  ];
  ws["!cols"] = colWidths.map((wch) => ({ wch }));

  const range = XLSX.utils.decode_range(ws["!ref"] || "A1:AI5");
  const rowCount = Math.max(range.e.r + 1, 5);
  ws["!rows"] = [
    { hpt: 28 },
    { hpt: 28 },
    { hpt: 8 },
    { hpt: 65 },
    ...Array(Math.max(0, rowCount - 4)).fill({ hpt: 75 })
  ];

  const border = {
    top: { style: "thin", color: { rgb: "000000" } },
    bottom: { style: "thin", color: { rgb: "000000" } },
    left: { style: "thin", color: { rgb: "000000" } },
    right: { style: "thin", color: { rgb: "000000" } }
  };

  for (let r = range.s.r; r <= range.e.r; r++) {
    for (let c = 0; c < colCount; c++) {
      const addr = XLSX.utils.encode_cell({ r, c });
      const cell = ws[addr];
      if (!cell) continue;
      const isTitle = r === 0 || r === 1;
      const isHeader = r === 3;
      const isSpacer = r === 2;
      if (isSpacer) continue;

      cell.s = {
        font: {
          name: "Nirmala UI",
          sz: isTitle ? 18 : (isHeader ? 11 : 12),
          bold: isTitle || isHeader,
          color: { rgb: "000000" }
        },
        fill: isHeader
          ? { patternType: "solid", fgColor: { rgb: "A9D18E" } }
          : undefined,
        alignment: {
          horizontal: "center",
          vertical: "center",
          wrapText: true
        },
        border: isTitle ? undefined : border
      };
    }
  }

  ws["!freeze"] = { xSplit: 0, ySplit: 4 };
  ws["!autofilter"] = { ref: `A4:AI${Math.max(4, range.e.r + 1)}` };
  ws["!margins"] = { left: 0.25, right: 0.25, top: 0.35, bottom: 0.35, header: 0.15, footer: 0.15 };
  ws["!sheetPr"] = { pageSetUpPr: { fitToPage: true } };
  ws["!pageSetup"] = {
    orientation: "landscape",
    paperSize: 5,
    fitToWidth: 1,
    fitToHeight: 0
  };
}

// === REGISTRATION_REPORT_DYNAMIC_HEADING_V2 ===
function buildRegistrationReportSubHeading(fallbackYear = "") {
  const getVal = (ids) => {
    for (const id of ids) {
      const el = document.getElementById(id);
      if (!el) continue;
      const val = String(el.value || "").trim();
      const txt = (el.selectedOptions && el.selectedOptions[0])
        ? String(el.selectedOptions[0].textContent || "").trim()
        : "";
      const chosen = val || txt;
      if (!chosen) continue;
      if (/^(all|सर्व|select|निवडा|--)/i.test(chosen)) continue;
      return chosen;
    }
    return "";
  };

  const yr = getVal(["repYear", "reportYear", "filterYear"]) || String(fallbackYear || "").trim();
  const taluka = getVal(["repTaluka", "reportTaluka", "filterTaluka"]);
  const unitType = getVal(["repUnitType", "reportUnitType", "filterUnitType"]);

  const parts = [yr ? `नोंदणी माहिती सन ${yr}` : "नोंदणी माहिती"];
  if (taluka) parts.push(`तालुका: ${taluka}`);
  if (unitType) parts.push(`युनिट प्रकार: ${unitType}`);
  return parts.join("  |  ");
}

async function exportReportExcel() {
  const yr = document.getElementById("repYear").value;
  if (!yr) {
    alert("Excel निर्यात करण्यापूर्वी शैक्षणिक वर्ष निवडणे अनिवार्य आहे.\nकृपया शैक्षणिक वर्ष निवडून पुन्हा प्रयत्न करा.");
    return;
  }

  const records = await fetchFilteredReportRecords(false);
  if (!records.length) {
    alert("निर्यात करण्यासाठी नोंदणी नोंदी उपलब्ध नाहीत.");
    return;
  }

  if (typeof XLSX === "undefined") {
    alert("Excel लायब्ररी लोड झालेली नाही. कृपया इंटरनेट कनेक्शन तपासा.");
    return;
  }

  const dist = sessionState.districtName || document.getElementById("repDistrict").value;
  const tal = document.getElementById("repTaluka").value;
  const uType = document.getElementById("repUnitType").value;

  const orgHeading = dist
    ? `${dist} भारत स्काऊटस् आणि गाईडस्, जिल्हा कार्यालय, ${dist}`
    : `${sessionState.officeTitleMr}, ${sessionState.officeSubtitleMr}`;
  const subHeading =
    tal && uType
      ? `नोंदणी माहिती सन ${yr}  |  तालुका: ${tal}  |  युनिट प्रकार: ${uType}`
      : `नोंदणी माहिती सन ${yr}`;

  const sheetData = [
    [orgHeading],
    [subHeading],
    [],
    REPORT_HEADERS,
    ...records.map((r, idx) => buildReportRowValues(idx + 1, r))
  ];

  const __repSub = buildRegistrationReportSubHeading(yr);
  if (Array.isArray(sheetData) && sheetData[1]) sheetData[1] = [__repSub];
  const ws = XLSX.utils.aoa_to_sheet(sheetData);
  ws["!merges"] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 34 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 34 } }
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Registration Report");
  const repFilename = `Registration_Report_${yr}_${new Date().toISOString().slice(0, 10)}.xlsx`;
  applyRegistrationReportStyle(wb, "Registration Report");
  if (typeof patchXlsxPrintXml === "function") {
    const raw = XLSX.write(wb, { bookType: "xlsx", type: "array", compression: true });
    patchXlsxPrintXml(new Uint8Array(raw), "landscape").then((res) => {
      const patched = res && res.bytes ? res.bytes : raw;
      const blob = new Blob([patched], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = repFilename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    });
    return;
  }
  XLSX.writeFile(wb, repFilename);
}

function printReportTable() {
  const yr = document.getElementById("repYear").value;
  const tal = document.getElementById("repTaluka").value;
  const uType = document.getElementById("repUnitType").value;

  const missing = [];
  if (!yr) missing.push("शैक्षणिक वर्ष");
  if (!tal) missing.push("तालुका");
  if (!uType) missing.push("युनिट प्रकार");
  if (missing.length) {
    alert("Print करण्यापूर्वी खालील माहिती निवडणे अनिवार्य आहे:\n• " + missing.join("\n• "));
    return;
  }

  const dist = sessionState.districtName || document.getElementById("repDistrict").value;
  const orgHeading = dist
    ? `${dist} भारत स्काऊटस् आणि गाईडस्, जिल्हा कार्यालय, ${dist}`
    : `${sessionState.officeTitleMr}, ${sessionState.officeSubtitleMr}`;

  const hdr = document.getElementById("repPrintHeader");
  hdr.innerHTML = `<h3 style="margin:0;">${orgHeading}</h3><div>नोंदणी माहिती सन ${yr} | तालुका: ${tal} | युनिट प्रकार: ${uType}</div>`;
  hdr.classList.remove("hidden");
  window.print();
  hdr.classList.add("hidden");
}

// =========================================================
// STATISTICS MODULE (FORMATS 1, 2, 3 & TALUKA SCHOOL LISTS)
// =========================================================

const STAT_TALUKA_MASTER = [
  "अचलपूर", "अमरावती", "अंजनगांवसूर्जी", "चांदूरबाजार",
  "चांदूररेल्वे", "चिखलदरा", "तिवसा", "दर्यापूर",
  "धामणगांवरेल्वे", "नांदगांव खंडेश्वर", "धारणी", "भातकुली",
  "मोर्शी", "वरुड"
];

const STAT_TALUKA_ALIASES = {
  "अचलपुर": "अचलपूर",
  "अंजनगावसूर्जी": "अंजनगांवसूर्जी",
  "अंजनगाव सुर्जी": "अंजनगांवसूर्जी",
  "चांदूर बाजार": "चांदूरबाजार",
  "चांदूर रेल्वे": "चांदूररेल्वे",
  "दर्यापुर": "दर्यापूर",
  "धामणगावरेल्वे": "धामणगांवरेल्वे",
  "धामणगांव रेल्वे": "धामणगांवरेल्वे",
  "नांदगाव खंडेश्वर": "नांदगांव खंडेश्वर",
  "वरूड": "वरुड"
};

function normStatTaluka(val) {
  const t = cleanVal(val);
  return STAT_TALUKA_ALIASES[t] || t;
}

const STAT_SECTIONS = [
  { key: "Squirrel", mr: "स्क्विरल" },
  { key: "Bunny", mr: "बनी" },
  { key: "Cub", mr: "कब" },
  { key: "Bulbul", mr: "बुलबुल" },
  { key: "Scout", mr: "स्काऊट" },
  { key: "Guide", mr: "गाईड" },
  { key: "Rover", mr: "रोव्हर" },
  { key: "Ranger", mr: "रेंजर" }
];

const STAT_SECTION_MR = Object.fromEntries(STAT_SECTIONS.map((s) => [s.key, s.mr]));

const STAT_CLASS_KEYS = [
  "nursery", "kg1", "kg2",
  "class_1", "class_2", "class_3", "class_4", "class_5", "class_6",
  "class_7", "class_8", "class_9", "class_10", "class_11", "class_12",
  "senior_college"
];

const STAT_CLASS_HEADERS = [
  "Nursery", "KG1", "KG2",
  "१", "२", "३", "४", "५", "६", "७", "८", "९", "१०", "११", "१२",
  "वरिष्ठ महाविद्यालय"
];

let statInitialized = false;

function statSchoolKey(row) {
  const sid = cleanVal(row.school_id);
  if (sid && sid !== "0") return `id:${sid}`;
  return `name:${cleanVal(row.school_name).toLowerCase()}|addr:${cleanVal(row.address).toLowerCase()}`;
}

function statRowSection(row) {
  const s1 = normalizeSectionKey(row.unit_section);
  if (STAT_SECTION_MR[s1]) return s1;
  return normalizeSectionKey(row.unit_type);
}

function statOrgHeading(dist) {
  return dist
    ? `${dist} भारत स्काऊटस् आणि गाईडस् जिल्हा कार्यालय, ${dist}`
    : `${sessionState.officeTitleMr}, ${sessionState.officeSubtitleMr}`;
}

function setStatStatus(msg, isError = false) {
  const el = document.getElementById("statStatusBanner");
  el.textContent = msg;
  el.style.borderLeftColor = isError ? "#dc2626" : "#15803d";
  el.style.color = isError ? "#991b1b" : "#14532d";
}

function renderStatPreview(title, headRowsHtml, bodyRowsHtml) {
  document.getElementById("statPreviewTitle").textContent = title;
  document.getElementById("statPreviewTable").innerHTML = `<thead>${headRowsHtml}</thead><tbody>${bodyRowsHtml}</tbody>`;
  document.getElementById("statPreviewCard").classList.remove("hidden");
}


// === DESKTOP_STAT_EXPORT_STYLE_V10 ===
function applyDesktopStatExportStyle(wb, sheetName, merges = []) {
  if (!wb || !wb.Sheets || typeof XLSX === "undefined") return;
  const ws = wb.Sheets[sheetName] || wb.Sheets[wb.SheetNames[0]];
  if (!ws) return;

  const isFmt1 = sheetName === "Format 1";
  const isFmt2 = sheetName === "Format 2";
  const isFmt3 = sheetName === "Format 3";
  if (!isFmt1 && !isFmt2 && !isFmt3) return;

  const colCount = isFmt1 ? 24 : (isFmt2 ? 48 : 12);
  const lastCol = XLSX.utils.encode_col(colCount - 1);

  const toRange = (m) => (typeof m === "string" ? XLSX.utils.decode_range(m) : (m && m.s && m.e ? m : null));
  const mergeMap = new Map();
  const addMerge = (m) => {
    const r = toRange(m);
    if (r) mergeMap.set(`${r.s.r},${r.s.c}:${r.e.r},${r.e.c}`, r);
  };
  addMerge({ s: { r: 0, c: 0 }, e: { r: 0, c: colCount - 1 } });
  addMerge({ s: { r: 1, c: 0 }, e: { r: 1, c: colCount - 1 } });
  (Array.isArray(ws["!merges"]) ? ws["!merges"] : []).forEach(addMerge);
  (Array.isArray(merges) ? merges : []).forEach(addMerge);
  ws["!merges"] = Array.from(mergeMap.values());

  const range = XLSX.utils.decode_range(ws["!ref"] || `A1:${lastCol}6`);
  const rowCount = Math.max(range.e.r + 1, 6);

  if (isFmt1) {
    ws["!cols"] = [
      { wch: 8.5 }, { wch: 13 },
      ...Array(4).fill({ wch: 11.5 }),
      ...Array(16).fill({ wch: 10.5 }),
      { wch: 14 }, { wch: 16 }
    ];
    ws["!rows"] = [
      { hpt: 26 }, { hpt: 22 }, { hpt: 8 }, { hpt: 30 }, { hpt: 30 },
      ...Array(Math.max(0, rowCount - 5)).fill({ hpt: 34 })
    ];
  } else if (isFmt2) {
    ws["!cols"] = [
      { wch: 8.5 }, { wch: 22 }, { wch: 13 },
      ...Array(45).fill({ wch: 8.2 })
    ];
    const fmt2RowHeight = Math.max(34, 40);
    ws["!rows"] = [
      { hpt: 26 }, { hpt: 22 }, { hpt: 8 }, { hpt: 32 }, { hpt: 100 },
      ...Array(Math.max(0, rowCount - 5)).fill({ hpt: fmt2RowHeight })
    ];
  } else {
    ws["!cols"] = [
      { wch: 8.5 }, { wch: 12 }, { wch: 48 },
      ...Array(8).fill({ wch: 10.5 }), { wch: 13 }
    ];
    ws["!rows"] = [
      { hpt: 26 }, { hpt: 22 }, { hpt: 8 }, { hpt: 38 },
      ...Array(Math.max(0, rowCount - 4)).fill({ hpt: 73 })
    ];
  }

  const border = {
    top: { style: "thin", color: { rgb: "000000" } },
    bottom: { style: "thin", color: { rgb: "000000" } },
    left: { style: "thin", color: { rgb: "000000" } },
    right: { style: "thin", color: { rgb: "000000" } },
  };

  for (let r = range.s.r; r <= range.e.r; r++) {
    for (let c = 0; c < colCount; c++) {
      const cell = ws[XLSX.utils.encode_cell({ r, c })];
      if (!cell) continue;
      const isTitle = r === 0 || r === 1;
      const isHeader = isFmt3 ? (r === 3) : (r === 3 || r === 4);
      const isTotal = (isFmt2 && r === 5) || (r === range.e.r && /एकूण|शाळा/.test(String(cell.v || "")));
      const isRotated = isFmt2 && r === 4 && c >= 3;
      const isTalukaCol = isFmt2 && c === 1 && r >= 5;
      const isFmt3SchoolCol = isFmt3 && c === 2 && r >= 4;
      const isFmt3ReceiptCol = isFmt3 && c === 1 && r >= 4;
      const isSingleLineValue = !isTitle && !isHeader && !isFmt3SchoolCol && !isFmt3ReceiptCol;

      cell.s = {
        font: {
          name: "Nirmala UI",
          sz: r === 0 ? 16 : (r === 1 ? 12 : (isFmt3 ? 12 : 11)),
          bold: isTitle || isHeader || isTotal || ((isFmt1 || isFmt2) && c === 1 && r >= 5),
          color: { rgb: "000000" },
        },
        fill: isHeader
          ? { patternType: "solid", fgColor: { rgb: "A9D18E" } }
          : (isTotal ? { patternType: "solid", fgColor: { rgb: "E2F0D9" } } : undefined),
        alignment: {
          horizontal: isFmt3SchoolCol ? "left" : "center",
          vertical: "center",
          wrapText: !isSingleLineValue,
          ...(isRotated ? { textRotation: 90 } : {}),
          ...(isTalukaCol ? { shrinkToFit: false } : {}),
        },
        border: isTitle ? undefined : border,
      };
    }
  }

  ws["!freeze"] = isFmt1 ? { xSplit: 0, ySplit: 5 } : (isFmt2 ? { xSplit: 3, ySplit: 6 } : { xSplit: 0, ySplit: 4 });
  ws["!margins"] = { left: 0.25, right: 0.25, top: 0.35, bottom: 0.35, header: 0.15, footer: 0.15 };
  ws["!sheetPr"] = { pageSetUpPr: { fitToPage: true } };
  ws["!pageSetup"] = {
    orientation: isFmt1 || isFmt2 ? "landscape" : "portrait",
    paperSize: 5,
    fitToWidth: 1,
    fitToHeight: 0,
  };
}

function injectWorksheetPrintXml(xml, orientation) {
  const marginsTag = `<pageMargins left="0.25" right="0.25" top="0.35" bottom="0.35" header="0.15" footer="0.15"/>`;
  const pageSetupTag = `<pageSetup paperSize="5" orientation="${orientation}" fitToWidth="1" fitToHeight="0"/>`;

  if (/<sheetPr\b[^>]*>[\s\S]*?<\/sheetPr>/.test(xml)) {
    xml = xml.replace(/<sheetPr\b([^>]*)>([\s\S]*?)<\/sheetPr>/, (_, attrs, inner) => {
      if (/<pageSetUpPr\b/.test(inner)) {
        return `<sheetPr${attrs}>${inner.replace(/<pageSetUpPr\b[^>]*\/?>/, '<pageSetUpPr fitToPage="1"/>')}</sheetPr>`;
      }
      return `<sheetPr${attrs}>${inner}<pageSetUpPr fitToPage="1"/></sheetPr>`;
    });
  } else if (/<sheetPr\b[^>]*\/>/.test(xml)) {
    xml = xml.replace(/<sheetPr\b([^>]*)\/>/, '<sheetPr$1><pageSetUpPr fitToPage="1"/></sheetPr>');
  } else {
    xml = xml.replace(/(<worksheet\b[^>]*>)/, '$1<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>');
  }

  if (/<pageMargins\b[^>]*\/>/.test(xml)) {
    xml = xml.replace(/<pageMargins\b[^>]*\/>/, marginsTag);
  } else if (/<headerFooter\b/.test(xml)) {
    xml = xml.replace(/<headerFooter\b/, marginsTag + "<headerFooter");
  } else {
    xml = xml.replace(/<\/worksheet>/, marginsTag + "</worksheet>");
  }

  xml = xml.replace(/<pageSetup\b[^>]*\/>/g, "");
  if (xml.includes(marginsTag)) {
    xml = xml.replace(marginsTag, marginsTag + pageSetupTag);
  } else if (/<headerFooter\b/.test(xml)) {
    xml = xml.replace(/<headerFooter\b/, pageSetupTag + "<headerFooter");
  } else {
    xml = xml.replace(/<\/worksheet>/, pageSetupTag + "</worksheet>");
  }

  return xml;
}

async function patchXlsxPrintXml(u8, orientation) {
  if (typeof JSZip === "undefined") {
    console.warn("JSZip not loaded; skipping print XML patch");
    return { bytes: u8, patched: false };
  }
  const zip = await JSZip.loadAsync(u8);
  const sheetFiles = Object.keys(zip.files).filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(n));
  if (!sheetFiles.length) return { bytes: u8, patched: false };

  for (const name of sheetFiles) {
    const xml = await zip.file(name).async("string");
    zip.file(name, injectWorksheetPrintXml(xml, orientation));
  }
  const out = await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
  return { bytes: out, patched: true };
}

function downloadStatWorkbook(wb, sheetName, filename, merges = []) {
  if (typeof XLSX === "undefined") {
    alert("Excel लायब्ररी लोड झालेली नाही. कृपया इंटरनेट कनेक्शन तपासा.");
    return;
  }
  const ws = wb.Sheets[sheetName];
  if (merges.length) ws["!merges"] = merges;
  applyDesktopStatExportStyle(wb, sheetName, merges);
  if (sheetName === "Format 1" || sheetName === "Format 2" || sheetName === "Format 3") {
    const orient = sheetName === "Format 3" ? "portrait" : "landscape";
    const raw = XLSX.write(wb, { bookType: "xlsx", type: "array", compression: true });
    patchXlsxPrintXml(new Uint8Array(raw), orient).then((res) => {
      const patched = res && res.bytes ? res.bytes : raw;
      const blob = new Blob([patched], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    });
    return;
  }
  XLSX.writeFile(wb, filename);
}

async function initStatisticsTab() {
  const isState = !sessionState.districtName;
  document.getElementById("statCensusDistCell").classList.toggle("hidden", !isState);
  document.getElementById("statSlDistCell").classList.toggle("hidden", !isState);

  if (!statInitialized) {
    if (isState) {
      document.getElementById("statCensusDistrict").innerHTML =
        `<option value="">सर्व जिल्हे (All Districts)</option>` +
        allDistricts.map((d) => `<option value="${d}">${d}</option>`).join("");
      document.getElementById("statSlDistrict").innerHTML =
        allDistricts.map((d) => `<option value="${d}">${d}</option>`).join("");
    }
    await loadStatYears();
    await loadStatSchoolListFilters();
    statInitialized = true;
  }
}

async function loadStatYears() {
  const dist = sessionState.districtName || document.getElementById("statCensusDistrict").value;
  const rows = await fetchAllBatched("unit_registrations", "registration_year", (q) =>
    dist ? q.eq("district_name", dist) : q
  );
  const years = [...new Set(rows.map((r) => cleanVal(r.registration_year)).filter(Boolean))].sort().reverse();
  const curFy = getCurrentFinancialYear();
  if (!years.includes(curFy)) years.unshift(curFy);

  const optsHtml = years.map((y) => `<option value="${y}">${y}</option>`).join("");
  const cySel = document.getElementById("statCensusYear");
  const prevC = cySel.value;
  cySel.innerHTML = optsHtml;
  if (prevC && years.includes(prevC)) cySel.value = prevC;

  const sySel = document.getElementById("statSlYear");
  const prevS = sySel.value;
  sySel.innerHTML = optsHtml;
  if (prevS && years.includes(prevS)) sySel.value = prevS;
}

async function loadStatSchoolListFilters() {
  const dist = sessionState.districtName || document.getElementById("statSlDistrict").value;
  const prevTal = document.getElementById("statSlTaluka").value;
  const prevType = document.getElementById("statSlSchoolType").value;

  const [schRows, regRows] = await Promise.all([
    fetchAllBatched("schools", "taluka,school_type", (q) => (dist ? q.eq("district_name", dist) : q)),
    fetchAllBatched("unit_registrations", "taluka,school_type", (q) => (dist ? q.eq("district_name", dist) : q))
  ]);

  const talSet = new Set();
  const typeSet = new Set();
  [...schRows, ...regRows].forEach((r) => {
    const t = normStatTaluka(r.taluka);
    if (t) talSet.add(t);
    const st = cleanVal(r.school_type);
    if (st) typeSet.add(st);
  });

  let orderedTals = [];
  if (dist === "अमरावती") {
    orderedTals = [...STAT_TALUKA_MASTER];
    [...talSet].sort().forEach((t) => {
      if (!orderedTals.includes(t)) orderedTals.push(t);
    });
  } else {
    orderedTals = [...talSet].sort();
  }

  const tSel = document.getElementById("statSlTaluka");
  tSel.innerHTML =
    `<option value="">-- तालुका निवडा --</option>` +
    orderedTals.map((t) => `<option value="${t}">${t}</option>`).join("");
  if (prevTal && orderedTals.includes(prevTal)) tSel.value = prevTal;

  const stSel = document.getElementById("statSlSchoolType");
  stSel.innerHTML =
    `<option value="">सर्व शाळा प्रकार</option>` +
    [...typeSet].sort().map((st) => `<option value="${st}">${st}</option>`).join("");
  if (prevType && typeSet.has(prevType)) stSel.value = prevType;
}

async function fetchStatCensusRows(year) {
  const dist = sessionState.districtName || document.getElementById("statCensusDistrict").value;
  const rows = await fetchAllBatched("unit_registrations", "*", (q) => {
    if (dist) q = q.eq("district_name", dist);
    if (year) q = q.eq("registration_year", year);
    return q;
  });
  if (!rows.length) {
    throw new Error(`आर्थिक वर्ष ${year} साठी unit_registrations मध्ये कोणतीही नोंद उपलब्ध नाही.`);
  }
  return { dist, rows };
}

async function generateStatFormat1(doDownload = true) {
  const year = document.getElementById("statCensusYear").value;
  if (!year) { alert("कृपया आर्थिक वर्ष निवडा."); return; }

  try {
    const { dist, rows } = await fetchStatCensusRows(year);
    const data = {};
    STAT_SECTIONS.forEach(({ key }) => {
      data[key] = { units: 0, schools: new Set(), leaders: 0, assistants: 0, members: 0, grand: 0 };
      STAT_CLASS_KEYS.forEach((ck) => (data[key][ck] = 0));
    });

    for (const r of rows) {
      const sec = statRowSection(r);
      if (!data[sec]) continue;
      const item = data[sec];
      item.units += 1;
      item.schools.add(statSchoolKey(r));
      item.leaders += 1;
      if (cleanVal(r.assistant_leader_name)) item.assistants += 1;
      item.members += intVal(r.member_total);
      item.grand += intVal(r.grand_total);
      STAT_CLASS_KEYS.forEach((ck) => (item[ck] += intVal(r[ck])));
    }

    const grand = { units: 0, schools: new Set(), leaders: 0, assistants: 0, members: 0, grand: 0 };
    STAT_CLASS_KEYS.forEach((ck) => (grand[ck] = 0));

    const bodyMatrix = STAT_SECTIONS.map(({ key, mr }, idx) => {
      const it = data[key];
      grand.units += it.units;
      it.schools.forEach((s) => grand.schools.add(s));
      grand.leaders += it.leaders;
      grand.assistants += it.assistants;
      grand.members += it.members;
      grand.grand += it.grand;
      STAT_CLASS_KEYS.forEach((ck) => (grand[ck] += it[ck]));

      return [
        marathiNum(idx + 1),
        mr,
        marathiNum(it.schools.size),
        marathiNum(it.units),
        marathiNum(it.leaders),
        marathiNum(it.assistants),
        ...STAT_CLASS_KEYS.map((ck) => marathiNum(it[ck])),
        marathiNum(it.members),
        marathiNum(it.grand)
      ];
    });

    const totalRow = [
      "",
      "एकूण",
      marathiNum(grand.schools.size),
      marathiNum(grand.units),
      marathiNum(grand.leaders),
      marathiNum(grand.assistants),
      ...STAT_CLASS_KEYS.map((ck) => marathiNum(grand[ck])),
      marathiNum(grand.members),
      marathiNum(grand.grand)
    ];

    const hRow1 = [
      "अ.क्र.", "पथक", "शाळा", "युनिट", "युनिट लीडर", "सहाय्यक युनिट लीडर",
      "इयत्तानिहाय सभासद संख्या", ...Array(15).fill(""),
      "एकूण सभासद संख्या", "एकूण पथक सभासद (युनिट लीडरसह)"
    ];
    const hRow2 = ["", "", "", "", "", "", ...STAT_CLASS_HEADERS, "", ""];

    const headHtml =
      `<tr><th rowspan="2">अ.क्र.</th><th rowspan="2">पथक</th><th rowspan="2">शाळा</th><th rowspan="2">युनिट</th><th rowspan="2">युनिट लीडर</th><th rowspan="2">सहाय्यक युनिट लीडर</th><th colspan="16">इयत्तानिहाय सभासद संख्या</th><th rowspan="2">एकूण सभासद संख्या</th><th rowspan="2">एकूण पथक सभासद (युनिट लीडरसह)</th></tr>` +
      `<tr>` + STAT_CLASS_HEADERS.map((h) => `<th>${h}</th>`).join("") + `</tr>`;
    const bodyHtml =
      bodyMatrix.map((r) => `<tr>` + r.map((v, i) => `<td class="tc ${i === 1 ? "tb" : ""}">${v}</td>`).join("") + `</tr>`).join("") +
      `<tr style="background:#e2f0d9;font-weight:bold;">` + totalRow.map((v) => `<td class="tc tb">${v}</td>`).join("") + `</tr>`;
    renderStatPreview(`Format 1 - एकूण नोंदणी माहिती सन ${year}`, headHtml, bodyHtml);

    if (doDownload) {
      const sheetData = [[statOrgHeading(dist)], [`एकूण नोंदणी माहिती सन ${year}`], [], hRow1, hRow2, ...bodyMatrix, totalRow];
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet(sheetData);
      XLSX.utils.book_append_sheet(wb, ws, "Format 1");
      const merges = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: 23 } },
        { s: { r: 1, c: 0 }, e: { r: 1, c: 23 } },
        { s: { r: 3, c: 6 }, e: { r: 3, c: 21 } }
      ];
      [0, 1, 2, 3, 4, 5, 22, 23].forEach((c) => merges.push({ s: { r: 3, c }, e: { r: 4, c } }));
      downloadStatWorkbook(wb, "Format 1", `Format_1_Total_Statistics_${year.replace("-", "_")}.xlsx`, merges);
    }

    setStatStatus(`✓ Format 1 तयार झाला (सन ${year} | नोंदी: ${rows.length}).`);
  } catch (err) {
    setStatStatus("Format 1 Error: " + err.message, true);
    alert(err.message);
  }
}

async function generateStatFormat2(doDownload = true) {
  const year = document.getElementById("statCensusYear").value;
  if (!year) { alert("कृपया आर्थिक वर्ष निवडा."); return; }

  try {
    const { dist, rows } = await fetchStatCensusRows(year);
    let talukaList = [];
    if (dist === "अमरावती") {
      talukaList = [...STAT_TALUKA_MASTER];
    } else {
      const found = [...new Set(rows.map((r) => normStatTaluka(r.taluka)).filter(Boolean))].sort();
      talukaList = found.length ? found : [...STAT_TALUKA_MASTER];
    }

    const emptySec = () => ({ units: 0, members: 0, leaders: 0, assistants: 0, total: 0 });
    const data = {};
    talukaList.forEach((t) => {
      data[t] = { schools: new Set() };
      STAT_SECTIONS.forEach(({ key }) => (data[t][key] = emptySec()));
    });

    for (const r of rows) {
      const tal = normStatTaluka(r.taluka);
      if (!data[tal]) continue;
      const sec = statRowSection(r);
      if (!STAT_SECTION_MR[sec]) continue;

      data[tal].schools.add(statSchoolKey(r));
      const it = data[tal][sec];
      it.units += 1;
      it.members += intVal(r.member_total);
      it.leaders += 1;
      if (cleanVal(r.assistant_leader_name)) it.assistants += 1;
      it.total += intVal(r.grand_total);
    }

    const grand = { schools: new Set(), total: emptySec() };
    STAT_SECTIONS.forEach(({ key }) => (grand[key] = emptySec()));

    talukaList.forEach((t) => {
      data[t].schools.forEach((s) => grand.schools.add(s));
      STAT_SECTIONS.forEach(({ key }) => {
        const it = data[t][key];
        ["units", "members", "leaders", "assistants", "total"].forEach((k) => {
          grand[key][k] += it[k];
          grand.total[k] += it[k];
        });
      });
    });

    const subCols = ["पथक", "सभासद", "युनिट लीडर", "सहाय्यक युनिट लीडर", "पथक सभासद (लीडरसह)"];
    const hRow1 = ["अ. क्र.", "तालुका", "नोंदणी झालेल्या शाळा संख्या"];
    const hRow2 = ["", "", ""];
    [...STAT_SECTIONS.map((s) => s.mr), "एकूण"].forEach((grpTitle) => {
      hRow1.push(grpTitle, "", "", "", "");
      hRow2.push(...subCols);
    });

    const totalRow = ["", "एकूण", marathiNum(grand.schools.size)];
    [...STAT_SECTIONS.map((s) => grand[s.key]), grand.total].forEach((g) => {
      totalRow.push(
        marathiNum(g.units), marathiNum(g.members), marathiNum(g.leaders),
        marathiNum(g.assistants), marathiNum(g.total)
      );
    });

    const talukaRows = talukaList.map((t, idx) => {
      const td = data[t];
      const tTot = emptySec();
      const row = [marathiNum(idx + 1), t, marathiNum(td.schools.size)];
      STAT_SECTIONS.forEach(({ key }) => {
        const it = td[key];
        ["units", "members", "leaders", "assistants", "total"].forEach((k) => (tTot[k] += it[k]));
        row.push(
          marathiNum(it.units), marathiNum(it.members), marathiNum(it.leaders),
          marathiNum(it.assistants), marathiNum(it.total)
        );
      });
      row.push(
        marathiNum(tTot.units), marathiNum(tTot.members), marathiNum(tTot.leaders),
        marathiNum(tTot.assistants), marathiNum(tTot.total)
      );
      return row;
    });

    const headHtml =
      `<tr><th rowspan="2">अ. क्र.</th><th rowspan="2">तालुका</th><th rowspan="2">नोंदणी शाळा</th>` +
      [...STAT_SECTIONS.map((s) => s.mr), "एकूण"].map((g) => `<th colspan="5">${g}</th>`).join("") + `</tr>` +
      `<tr>` + Array(9).fill(subCols.map((c) => `<th>${c}</th>`).join("")).join("") + `</tr>`;
    const bodyHtml =
      `<tr style="background:#e2f0d9;font-weight:bold;">` + totalRow.map((v) => `<td class="tc tb">${v}</td>`).join("") + `</tr>` +
      talukaRows.map((r) => `<tr>` + r.map((v, i) => `<td class="tc ${i === 1 ? "tb" : ""}">${v}</td>`).join("") + `</tr>`).join("");
    renderStatPreview(`Format 2 - सन ${year} नोंदणी (तालुकानिहाय संख्या)`, headHtml, bodyHtml);

    if (doDownload) {
      const sheetData = [[statOrgHeading(dist)], [`सन ${year} नोंदणी (तालुकानिहाय संख्या)`], [], hRow1, hRow2, totalRow, ...talukaRows];
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet(sheetData);
      XLSX.utils.book_append_sheet(wb, ws, "Format 2");
      const merges = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: 47 } },
        { s: { r: 1, c: 0 }, e: { r: 1, c: 47 } },
        { s: { r: 3, c: 0 }, e: { r: 4, c: 0 } },
        { s: { r: 3, c: 1 }, e: { r: 4, c: 1 } },
        { s: { r: 3, c: 2 }, e: { r: 4, c: 2 } }
      ];
      for (let g = 0; g < 9; g++) {
        merges.push({ s: { r: 3, c: 3 + g * 5 }, e: { r: 3, c: 7 + g * 5 } });
      }
      downloadStatWorkbook(wb, "Format 2", `Format_2_Taluka_Wise_Statistics_${year.replace("-", "_")}.xlsx`, merges);
    }

    setStatStatus(`✓ Format 2 तयार झाला (सन ${year} | नोंदी: ${rows.length}).`);
  } catch (err) {
    setStatStatus("Format 2 Error: " + err.message, true);
    alert(err.message);
  }
}

async function generateStatFormat3(doDownload = true) {
  const year = document.getElementById("statCensusYear").value;
  if (!year) { alert("कृपया आर्थिक वर्ष निवडा."); return; }

  try {
    const { dist, rows } = await fetchStatCensusRows(year);
    const schoolMap = new Map();

    for (const r of rows) {
      const k = statSchoolKey(r);
      if (!schoolMap.has(k)) {
        const entry = {
          district_name: cleanVal(r.district_name) || "अमरावती",
          school_name: cleanVal(r.school_name),
          address: cleanVal(r.address),
          taluka: normStatTaluka(r.taluka),
          receipts: []
        };
        STAT_SECTIONS.forEach(({ key }) => (entry[key] = 0));
        schoolMap.set(k, entry);
      }
      const sch = schoolMap.get(k);
      const sec = statRowSection(r);
      if (STAT_SECTION_MR[sec]) sch[sec] += 1;
      const rec = cleanVal(r.receipt_number);
      if (rec && !sch.receipts.includes(rec)) sch.receipts.push(rec);
    }

    const schools = [...schoolMap.values()];
    const totalCounts = {};
    STAT_SECTIONS.forEach(({ key }) => (totalCounts[key] = 0));

    const headers = ["अ.क्र.", "पावती क्र.", "शाळा व शाळेतील एकूण पथक संख्या", ...STAT_SECTIONS.map((s) => s.mr), "एकूण"];
    const bodyMatrix = schools.map((sch, idx) => {
      let sTot = 0;
      const secVals = STAT_SECTIONS.map(({ key }) => {
        const c = sch[key];
        sTot += c;
        totalCounts[key] += c;
        return marathiNum(c);
      });
      const schText = `${sch.school_name}\n${sch.address}\nता.${sch.taluka}, जि.${sch.district_name}`;
      return [marathiNum(idx + 1), sch.receipts.join("\n"), schText, ...secVals, marathiNum(sTot)];
    });

    const grandTotal = Object.values(totalCounts).reduce((a, b) => a + b, 0);
    const totalRow = [
      "", "", `${marathiNum(schools.length)} शाळा`,
      ...STAT_SECTIONS.map(({ key }) => marathiNum(totalCounts[key])),
      marathiNum(grandTotal)
    ];

    const headHtml = `<tr>` + headers.map((h) => `<th>${h}</th>`).join("") + `</tr>`;
    const bodyHtml =
      bodyMatrix.map((r) =>
        `<tr>` + r.map((v, i) => i === 2
          ? `<td style="text-align:left;">${String(v).replace(/\n/g, "<br>")}</td>`
          : `<td class="tc">${String(v).replace(/\n/g, "<br>")}</td>`
        ).join("") + `</tr>`
      ).join("") +
      `<tr style="background:#e2f0d9;font-weight:bold;">` +
      totalRow.map((v, i) => i === 2 ? `<td style="text-align:left;">${v}</td>` : `<td class="tc tb">${v}</td>`).join("") +
      `</tr>`;
    renderStatPreview(`Format 3 - नोंदणी झालेल्या शाळांची यादी सन ${year}`, headHtml, bodyHtml);

    if (doDownload) {
      const sheetData = [[statOrgHeading(dist)], [`नोंदणी झालेल्या शाळांची यादी सन ${year}`], [], headers, ...bodyMatrix, totalRow];
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet(sheetData);
      XLSX.utils.book_append_sheet(wb, ws, "Format 3");
      const merges = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: 11 } },
        { s: { r: 1, c: 0 }, e: { r: 1, c: 11 } }
      ];
      downloadStatWorkbook(wb, "Format 3", `Format_3_School_Wise_Units_${year.replace("-", "_")}.xlsx`, merges);
    }

    setStatStatus(`✓ Format 3 तयार झाला (सन ${year} | शाळा: ${schools.length} | एकूण युनिट: ${grandTotal}).`);
  } catch (err) {
    setStatStatus("Format 3 Error: " + err.message, true);
    alert(err.message);
  }
}

async function generateAllStatFormats() {
  await generateStatFormat1(true);
  await generateStatFormat2(true);
  await generateStatFormat3(true);
}

async function fetchTalukaSchoolStatus(dist, year, taluka, schoolTypeFilter = "") {
  const targetTal = normStatTaluka(taluka);
  const targetType = schoolTypeFilter.trim().toLowerCase();

  const [regRows, allSchools] = await Promise.all([
    fetchAllBatched("unit_registrations", "*", (q) => q.eq("district_name", dist).eq("registration_year", year)),
    fetchAllBatched("schools", "*", (q) => q.eq("district_name", dist))
  ]);

  const talukaRegs = regRows.filter((r) => normStatTaluka(r.taluka) === targetTal);

  const byId = new Map();
  const byUdise = new Map();
  const byBsg = new Map();
  const byNameAddr = new Map();

  for (const r of talukaRegs) {
    const sid = cleanVal(r.school_id);
    const udise = cleanVal(r.udise_code);
    const bsg = cleanVal(r.bsg_id);
    const sn = cleanVal(r.school_name).toLowerCase();
    const ad = cleanVal(r.address).toLowerCase();

    if (sid && sid !== "0") {
      if (!byId.has(sid)) byId.set(sid, []);
      byId.get(sid).push(r);
    } else if (udise) {
      if (!byUdise.has(udise)) byUdise.set(udise, []);
      byUdise.get(udise).push(r);
    } else if (bsg) {
      if (!byBsg.has(bsg)) byBsg.set(bsg, []);
      byBsg.get(bsg).push(r);
    } else if (sn && ad) {
      const k = `${sn}|||${ad}`;
      if (!byNameAddr.has(k)) byNameAddr.set(k, []);
      byNameAddr.get(k).push(r);
    }
  }

  const formatUnitSummary = (recs) => {
    const counts = {};
    recs.forEach((r) => {
      const sec = statRowSection(r);
      const mr = STAT_SECTION_MR[sec] || sec;
      if (mr) counts[mr] = (counts[mr] || 0) + 1;
    });
    const ordered = STAT_SECTIONS.map((s) => s.mr).filter((mr) => counts[mr]);
    Object.keys(counts).forEach((k) => { if (!ordered.includes(k)) ordered.push(k); });
    return ordered.map((lbl) => `${lbl} - ${marathiNum(counts[lbl])}`).join("\n");
  };

  const registered = [];
  const unregistered = [];
  const matchedIds = new Set();

  for (const sch of allSchools) {
    if (normStatTaluka(sch.taluka) !== targetTal) continue;
    if (targetType && cleanVal(sch.school_type).toLowerCase() !== targetType) continue;

    const sid = cleanVal(sch.id);
    const udise = cleanVal(sch.udise_code);
    const bsg = cleanVal(sch.bsg_id);
    const sname = cleanVal(sch.school_name);
    const saddr = cleanVal(sch.address);
    let pin = cleanVal(sch.pin_code);

    const matched =
      byId.get(sid) ||
      byUdise.get(udise) ||
      byBsg.get(bsg) ||
      byNameAddr.get(`${sname.toLowerCase()}|||${saddr.toLowerCase()}`) ||
      [];

    if (matched.length) {
      matched.forEach((m) => matchedIds.add(m.id));
      if (!pin) {
        const foundPin = matched.map((m) => cleanVal(m.pin_code)).find(Boolean);
        if (foundPin) pin = foundPin;
      }
      registered.push({
        district_name: dist,
        school_name: sname,
        address: saddr,
        taluka: targetTal,
        pin_code: pin,
        udise_code: udise || bsg,
        medium: cleanVal(sch.medium),
        school_type: cleanVal(sch.school_type),
        unit_count: matched.length,
        unit_summary: formatUnitSummary(matched)
      });
    } else {
      unregistered.push({
        district_name: dist,
        school_name: sname,
        address: saddr,
        taluka: targetTal,
        pin_code: pin,
        udise_code: udise || bsg,
        medium: cleanVal(sch.medium),
        school_type: cleanVal(sch.school_type)
      });
    }
  }

  const extraMap = new Map();
  for (const r of talukaRegs) {
    if (matchedIds.has(r.id)) continue;
    if (targetType && cleanVal(r.school_type).toLowerCase() !== targetType) continue;
    const k = statSchoolKey(r);
    if (!extraMap.has(k)) {
      extraMap.set(k, {
        district_name: dist,
        school_name: cleanVal(r.school_name),
        address: cleanVal(r.address),
        taluka: targetTal,
        pin_code: cleanVal(r.pin_code),
        udise_code: cleanVal(r.udise_code) || cleanVal(r.bsg_id),
        medium: cleanVal(r.medium),
        school_type: cleanVal(r.school_type),
        recs: []
      });
    }
    extraMap.get(k).recs.push(r);
  }
  for (const item of extraMap.values()) {
    item.unit_count = item.recs.length;
    item.unit_summary = formatUnitSummary(item.recs);
    delete item.recs;
    registered.push(item);
  }

  registered.sort((a, b) => a.school_name.localeCompare(b.school_name));
  unregistered.sort((a, b) => a.school_name.localeCompare(b.school_name));
  return { registered, unregistered };
}

function formatStatSchoolAddr(sch) {
  const lines = [];
  if (sch.school_name) lines.push(sch.school_name);
  if (sch.address) lines.push(sch.address);
  let loc = `तालुका: ${sch.taluka}, जि.${sch.district_name}`;
  if (sch.pin_code) loc += ` - ${sch.pin_code}`;
  lines.push(loc);
  return lines.join("\n");
}

function validateStatSchoolListInputs() {
  const dist = sessionState.districtName || document.getElementById("statSlDistrict").value;
  const year = document.getElementById("statSlYear").value;
  const taluka = document.getElementById("statSlTaluka").value;
  const schoolType = document.getElementById("statSlSchoolType").value;

  const missing = [];
  if (!dist) missing.push("जिल्हा");
  if (!year) missing.push("आर्थिक वर्ष");
  if (!taluka) missing.push("तालुका");
  if (missing.length) {
    alert("शाळांची यादी तयार करण्यापूर्वी खालील माहिती निवडणे अनिवार्य आहे:\n• " + missing.join("\n• "));
    return null;
  }
  return { dist, year, taluka, schoolType };
}

async function generateStatRegisteredSchools() {
  const inp = validateStatSchoolListInputs();
  if (!inp) return;

  try {
    const { registered } = await fetchTalukaSchoolStatus(inp.dist, inp.year, inp.taluka, inp.schoolType);
    if (!registered.length) {
      throw new Error(`सन ${inp.year} मध्ये तालुका '${inp.taluka}' साठी कोणतीही नोंदणीकृत शाळा आढळली नाही.`);
    }

    const fullYear = formatFullAcademicYear(inp.year);
    const sub = `नोंदणी झालेल्या शाळांची यादी सन ${fullYear}  |  तालुका: ${inp.taluka}` +
      (inp.schoolType ? `  |  शाळा प्रकार: ${inp.schoolType}` : "");

    const headers = ["अ.क्र.", "युडायस कोड", "माध्यम", "शाळा प्रकार", "शाळेचे नाव व पत्ता", "पथक व पथक संख्या"];
    let totalUnits = 0;
    const bodyMatrix = registered.map((s, idx) => {
      totalUnits += s.unit_count;
      return [marathiNum(idx + 1), s.udise_code, s.medium, s.school_type, formatStatSchoolAddr(s), s.unit_summary];
    });
    const totalRow = ["", "", "", "", `एकूण शाळा : ${marathiNum(registered.length)}`, `एकूण युनिट - ${marathiNum(totalUnits)}`];

    const headHtml = `<tr>` + headers.map((h) => `<th>${h}</th>`).join("") + `</tr>`;
    const bodyHtml =
      bodyMatrix.map((r) =>
        `<tr>` + r.map((v, i) => i === 4
          ? `<td style="text-align:left;">${String(v).replace(/\n/g, "<br>")}</td>`
          : `<td class="tc">${String(v).replace(/\n/g, "<br>")}</td>`
        ).join("") + `</tr>`
      ).join("") +
      `<tr style="background:#e2f0d9;font-weight:bold;">` +
      totalRow.map((v, i) => i === 4 ? `<td style="text-align:left;">${v}</td>` : `<td class="tc tb">${v}</td>`).join("") +
      `</tr>`;
    renderStatPreview(sub, headHtml, bodyHtml);

    const sheetData = [[statOrgHeading(inp.dist)], [sub], [], headers, ...bodyMatrix, totalRow];
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(sheetData);
    XLSX.utils.book_append_sheet(wb, ws, "Registered Schools");
    const merges = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 5 } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: 5 } }
    ];
    downloadStatWorkbook(wb, "Registered Schools", `Registered_Schools_${inp.taluka}_${inp.year.replace("-", "_")}.xlsx`, merges);
    setStatStatus(`✓ नोंदणीकृत शाळांची यादी तयार झाली (${inp.taluka} - ${fullYear}): एकूण ${registered.length} शाळा.`);
  } catch (err) {
    setStatStatus("त्रुटी: " + err.message, true);
    alert(err.message);
  }
}

async function generateStatUnregisteredSchools() {
  const inp = validateStatSchoolListInputs();
  if (!inp) return;

  try {
    const { unregistered } = await fetchTalukaSchoolStatus(inp.dist, inp.year, inp.taluka, inp.schoolType);
    if (!unregistered.length) {
      throw new Error(`सन ${inp.year} मध्ये तालुका '${inp.taluka}' साठी नोंदणी न झालेली कोणतीही शाळा शिल्लक नाही.`);
    }

    const fullYear = formatFullAcademicYear(inp.year);
    const sub = `नोंदणी न झालेल्या शाळांची यादी सन ${fullYear}  |  तालुका: ${inp.taluka}` +
      (inp.schoolType ? `  |  शाळा प्रकार: ${inp.schoolType}` : "");

    const headers = ["अ.क्र.", "युडायस कोड", "माध्यम", "शाळा प्रकार", "शाळेचे नाव व पत्ता"];
    const bodyMatrix = unregistered.map((s, idx) => [
      marathiNum(idx + 1), s.udise_code, s.medium, s.school_type, formatStatSchoolAddr(s)
    ]);
    const totalRow = ["", "", "", "", `एकूण शाळा : ${marathiNum(unregistered.length)}`];

    const headHtml = `<tr>` + headers.map((h) => `<th>${h}</th>`).join("") + `</tr>`;
    const bodyHtml =
      bodyMatrix.map((r) =>
        `<tr>` + r.map((v, i) => i === 4
          ? `<td style="text-align:left;">${String(v).replace(/\n/g, "<br>")}</td>`
          : `<td class="tc">${String(v).replace(/\n/g, "<br>")}</td>`
        ).join("") + `</tr>`
      ).join("") +
      `<tr style="background:#e2f0d9;font-weight:bold;">` +
      totalRow.map((v, i) => i === 4 ? `<td style="text-align:left;">${v}</td>` : `<td class="tc tb">${v}</td>`).join("") +
      `</tr>`;
    renderStatPreview(sub, headHtml, bodyHtml);

    const sheetData = [[statOrgHeading(inp.dist)], [sub], [], headers, ...bodyMatrix, totalRow];
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(sheetData);
    XLSX.utils.book_append_sheet(wb, ws, "Not Registered Schools");
    const merges = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 4 } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: 4 } }
    ];
    downloadStatWorkbook(wb, "Not Registered Schools", `Not_Registered_Schools_${inp.taluka}_${inp.year.replace("-", "_")}.xlsx`, merges);
    setStatStatus(`✓ नोंदणी न झालेल्या शाळांची यादी तयार झाली (${inp.taluka} - ${fullYear}): एकूण ${unregistered.length} शाळा.`);
  } catch (err) {
    setStatStatus("त्रुटी: " + err.message, true);
    alert(err.message);
  }
}

// =========================================================
// SHQ TABLES MODULE (EXACT MATCH TO modules/shq_tables.py)
// =========================================================

const SHQ_SECTION_LABELS = ["स्क्विरल", "बनी", "कब", "स्काऊट", "रोव्हर", "बुलबुल", "गाईड", "रेंजर"];
const SHQ_EN_TO_MR = {
  Squirrel: "स्क्विरल",
  Bunny: "बनी",
  Cub: "कब",
  Scout: "स्काऊट",
  Rover: "रोव्हर",
  Bulbul: "बुलबुल",
  Guide: "गाईड",
  Ranger: "रेंजर"
};

let shqInitialized = false;

function shqLotMatches(val, selected) {
  const normLot = (s) =>
    cleanVal(s)
      .toLowerCase()
      .replace(/१/g, "1")
      .replace(/२/g, "2")
      .replace(/३/g, "3")
      .replace(/\s+/g, "")
      .replace(/lot/g, "लॉट");
  return normLot(val) === normLot(selected);
}

function shqSectionFor(row) {
  const s1 = SHQ_EN_TO_MR[normalizeSectionKey(row.unit_type)];
  if (s1) return s1;
  return SHQ_EN_TO_MR[normalizeSectionKey(row.unit_section)] || "";
}

function shqCalcFee(section, members, leaders, assistants, units = 1) {
  if (section === "स्क्विरल" || section === "बनी") {
    return [50 * units, 0];
  }
  const memberRate = (section === "कब" || section === "बुलबुल") ? 11 : 18;
  return [members * memberRate, (leaders + assistants) * 63];
}

function setShqStatus(msg, isError = false) {
  const el = document.getElementById("shqStatusBanner");
  el.textContent = msg;
  el.style.borderLeftColor = isError ? "#dc2626" : "#15803d";
  el.style.color = isError ? "#991b1b" : "#14532d";
}

function renderShqPreview(title, headHtml, bodyHtml) {
  document.getElementById("shqPreviewTitle").textContent = title;
  document.getElementById("shqPreviewTable").innerHTML = `<thead>${headHtml}</thead><tbody>${bodyHtml}</tbody>`;
  document.getElementById("shqPreviewCard").classList.remove("hidden");
}

async function initShqTablesTab() {
  const isState = !sessionState.districtName;
  document.getElementById("shqDistCell").classList.toggle("hidden", !isState);

  if (!shqInitialized) {
    if (isState) {
      document.getElementById("shqDistrict").innerHTML =
        `<option value="">सर्व जिल्हे (All Districts)</option>` +
        allDistricts.map((d) => `<option value="${d}">${d}</option>`).join("");
    }
    await loadShqYears();
    shqInitialized = true;
  }
}

async function loadShqYears() {
  const dist = sessionState.districtName || document.getElementById("shqDistrict").value;
  const rows = await fetchAllBatched("unit_registrations", "registration_year", (q) =>
    dist ? q.eq("district_name", dist) : q
  );
  const years = [...new Set(rows.map((r) => cleanVal(r.registration_year)).filter(Boolean))].sort().reverse();
  const curFy = getCurrentFinancialYear();
  if (!years.includes(curFy)) years.unshift(curFy);

  const ySel = document.getElementById("shqYear");
  const prev = ySel.value;
  ySel.innerHTML = years.map((y) => `<option value="${y}">${y}</option>`).join("");
  if (prev && years.includes(prev)) ySel.value = prev;
}

async function fetchShqLotRecords() {
  const dist = sessionState.districtName || document.getElementById("shqDistrict").value;
  const year = document.getElementById("shqYear").value;
  const lot = document.getElementById("shqLot").value;
  if (!year) throw new Error("कृपया शैक्षणिक वर्ष निवडा.");

  const rows = await fetchAllBatched(
    "unit_registrations",
    "*",
    (q) => {
      if (dist) q = q.eq("district_name", dist);
      return q.eq("registration_year", year);
    },
    "application_number"
  );
  const filtered = rows.filter((r) => shqLotMatches(r.lot, lot));
  return { dist, year, lot, records: filtered };
}

async function generateShqLotReport(doDownload = true) {
  try {
    const { dist, year, lot, records: lotRecs } = await fetchShqLotRecords();
    const section = document.getElementById("shqSection").value;
    const records = lotRecs.filter((r) => shqSectionFor(r) === section);
    if (!records.length) {
      throw new Error("निवडलेल्या वर्ष, लॉट आणि विभागासाठी नोंदणी उपलब्ध नाही.");
    }

    const distLabel = dist || "सर्व जिल्हे";
    const headers = ["अ.क्र.", "अर्ज क्र.", "पथकाचे / शाळेचे नाव", "सभासद", "लीडर", "एकूण", "नोंदणी शुल्क (₹)", "शेरा"];
    const sheetRows = [];
    const previewBody = [];

    const pageCount = Math.max(1, Math.ceil(records.length / 25));
    for (let p = 0; p < pageCount; p++) {
      const slice = records.slice(p * 25, (p + 1) * 25);
      let pMem = 0, pLead = 0, pGrand = 0, pFee = 0;

      slice.forEach((rec, idx) => {
        const mem = intVal(rec.member_total);
        const lead = Math.max(1, intVal(rec.leader_total));
        const tot = intVal(rec.grand_total) || (mem + lead);
        const asst = cleanVal(rec.assistant_leader_name) ? 1 : 0;
        const [mf, lf] = shqCalcFee(section, mem, lead, asst, 1);
        const fee = mf + lf;

        pMem += mem;
        pLead += lead;
        pGrand += tot;
        pFee += fee;

        const rowVals = [
          p * 25 + idx + 1,
          cleanVal(rec.application_number),
          cleanVal(rec.unit_name) || cleanVal(rec.school_name),
          mem,
          lead,
          tot,
          fee,
          ""
        ];
        sheetRows.push(rowVals);
        previewBody.push(
          `<tr>${rowVals.map((v, ci) => ci === 2 ? `<td style="text-align:left;">${v}</td>` : `<td class="tc">${v}</td>`).join("")}</tr>`
        );
      });

      const subVals = [`एकूण (पान ${p + 1})`, "", "", pMem, pLead, pGrand, pFee, ""];
      sheetRows.push(subVals);
      previewBody.push(
        `<tr style="background:#e2f0d9;font-weight:bold;">${subVals.map((v) => `<td class="tc tb">${v}</td>`).join("")}</tr>`
      );
    }

    renderShqPreview(
      `Lot_wise_units — वर्ष: ${year} | जिल्हा: ${distLabel} | लॉट: ${lot} | विभाग: ${section}`,
      `<tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr>`,
      previewBody.join("")
    );

    if (doDownload && typeof XLSX !== "undefined") {
      const aoa = [
        [`वर्ष / Year : ${year}`],
        [`जिल्हा : ${distLabel}  |  लॉट : ${lot}  |  विभाग : ${section}`],
        [],
        headers,
        ...sheetRows
      ];
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet(aoa);
      ws["!merges"] = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: 7 } },
        { s: { r: 1, c: 0 }, e: { r: 1, c: 7 } }
      ];
      XLSX.utils.book_append_sheet(wb, ws, "Lot");
      XLSX.writeFile(wb, `Lot_wise_units_${year}_${lot.replace(/\s+/g, "")}_${section}.xlsx`);
    }

    setShqStatus(`✓ Lot_wise_units तयार झाला (${records.length} युनिट | ${pageCount} पाने).`);
  } catch (err) {
    setShqStatus("त्रुटी: " + err.message, true);
    alert(err.message);
  }
}

async function generateShqPageReport(doDownload = true) {
  try {
    const { dist, year, lot, records: lotRecs } = await fetchShqLotRecords();
    const section = document.getElementById("shqSection").value;
    const records = lotRecs.filter((r) => shqSectionFor(r) === section);
    if (!records.length) {
      throw new Error("निवडलेल्या वर्ष, लॉट आणि विभागासाठी नोंदणी उपलब्ध नाही.");
    }

    const distLabel = dist || "सर्व जिल्हे";
    const headers = ["अ.क्र.", "पान तपशील", "सभासद", "लीडर", "एकूण", "नोंदणी शुल्क (₹)", "शेरा"];
    const pageRows = [];
    let totMem = 0, totLead = 0, totGrand = 0, totFee = 0;

    for (let i = 0; i < records.length; i += 25) {
      const slice = records.slice(i, i + 25);
      const pNo = Math.floor(i / 25) + 1;
      let pMem = 0, pLead = 0, pGrand = 0, pFee = 0;

      slice.forEach((rec) => {
        const mem = intVal(rec.member_total);
        const lead = Math.max(1, intVal(rec.leader_total));
        const grand = intVal(rec.grand_total) || (mem + lead);
        const asst = cleanVal(rec.assistant_leader_name) ? 1 : 0;
        const [mf, lf] = shqCalcFee(section, mem, lead, asst, 1);

        pMem += mem;
        pLead += lead;
        pGrand += grand;
        pFee += mf + lf;
      });

      totMem += pMem;
      totLead += pLead;
      totGrand += pGrand;
      totFee += pFee;
      pageRows.push([pNo, `पान क्रमांक ${pNo}`, pMem, pLead, pGrand, pFee, ""]);
    }

    const totalRow = ["एकूण", "", totMem, totLead, totGrand, totFee, ""];

    renderShqPreview(
      `Page_wise_lot_totals — वर्ष: ${year} | जिल्हा: ${distLabel} | लॉट: ${lot} | विभाग: ${section}`,
      `<tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr>`,
      pageRows.map((r) => `<tr>${r.map((v) => `<td class="tc">${v}</td>`).join("")}</tr>`).join("") +
        `<tr style="background:#e2f0d9;font-weight:bold;">${totalRow.map((v) => `<td class="tc tb">${v}</td>`).join("")}</tr>`
    );

    if (doDownload && typeof XLSX !== "undefined") {
      const aoa = [
        [`वर्ष / Year : ${year}`],
        [`जिल्हा : ${distLabel}  |  लॉट : ${lot}  |  विभाग : ${section}`],
        [],
        headers,
        ...pageRows,
        totalRow
      ];
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet(aoa);
      ws["!merges"] = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: 6 } },
        { s: { r: 1, c: 0 }, e: { r: 1, c: 6 } }
      ];
      XLSX.utils.book_append_sheet(wb, ws, "SHQ_Page Total");
      XLSX.writeFile(wb, `Page_wise_lot_totals_${year}_${lot.replace(/\s+/g, "")}_${section}.xlsx`);
    }

    setShqStatus(`✓ Page_wise_lot_totals तयार झाला (एकूण पाने: ${pageRows.length} | एकूण शुल्क: ₹${totFee}).`);
  } catch (err) {
    setShqStatus("त्रुटी: " + err.message, true);
    alert(err.message);
  }
}

async function generateShqSaraniReport(doDownload = true) {
  try {
    const { dist, year, lot, records } = await fetchShqLotRecords();
    if (!records.length) {
      throw new Error("निवडलेल्या वर्ष आणि लॉटसाठी नोंदणी उपलब्ध नाही.");
    }

    const distLabel = dist || "सर्व जिल्हे";
    const headers = [
      "अ.क्र.", "विभाग", "युनिट संख्या", "सभासद संख्या", "सभासद शुल्क (₹)",
      "युनिट लीडर", "सहाय्यक लीडर", "लीडर शुल्क (₹)", "एकूण संख्या", "एकूण शुल्क (₹)", "शेरा"
    ];

    const saraniRows = [];
    const totals = [0, 0, 0, 0, 0, 0, 0, 0];

    SHQ_SECTION_LABELS.forEach((sec, idx) => {
      const items = records.filter((r) => shqSectionFor(r) === sec);
      const units = items.length;
      const members = items.reduce((s, r) => s + intVal(r.member_total), 0);
      const leaders = items.reduce((s, r) => s + Math.max(1, intVal(r.leader_total)), 0);
      const assistants = items.reduce((s, r) => s + (cleanVal(r.assistant_leader_name) ? 1 : 0), 0);
      const [mFee, lFee] = shqCalcFee(sec, members, leaders, assistants, units);
      const rowMetrics = [units, members, mFee, leaders, assistants, lFee, members + leaders + assistants, mFee + lFee];
      rowMetrics.forEach((v, i) => (totals[i] += v));
      saraniRows.push([idx + 1, sec, ...rowMetrics, ""]);
    });

    const totalRow = ["एकूण", "", ...totals, ""];

    renderShqPreview(
      `SHQ_Sarani — वर्ष: ${year} | जिल्हा: ${distLabel} | लॉट: ${lot}`,
      `<tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr>`,
      saraniRows.map((r) => `<tr>${r.map((v, ci) => `<td class="tc ${ci === 1 ? "tb" : ""}">${v}</td>`).join("")}</tr>`).join("") +
        `<tr style="background:#e2f0d9;font-weight:bold;">${totalRow.map((v) => `<td class="tc tb">${v}</td>`).join("")}</tr>`
    );

    if (doDownload && typeof XLSX !== "undefined") {
      const aoa = [
        [`वर्ष / Year : ${year}`],
        [`जिल्हा : ${distLabel}  |  लॉट : ${lot}`],
        [],
        headers,
        ...saraniRows,
        totalRow
      ];
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet(aoa);
      ws["!merges"] = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: 10 } },
        { s: { r: 1, c: 0 }, e: { r: 1, c: 10 } }
      ];
      XLSX.utils.book_append_sheet(wb, ws, "SHQ_Sarani");
      XLSX.writeFile(wb, `SHQ_Sarani_${year}_${lot.replace(/\s+/g, "")}.xlsx`);
    }

    setShqStatus(`✓ SHQ_Sarani तयार झाला (एकूण युनिट: ${totals[0]} | एकूण शुल्क: ₹${totals[7]}).`);
  } catch (err) {
    setShqStatus("त्रुटी: " + err.message, true);
    alert(err.message);
  }
}

async function generateAllShqReports() {
  await generateShqLotReport(true);
  await generateShqPageReport(true);
  await generateShqSaraniReport(true);
}

// =========================================================
// ZP REPORTS MODULE (EXACT MATCH TO modules/zp_reports.py)
// =========================================================

const ZP_TALUKA_MASTER = [
  "अचलपूर", "अमरावती", "अंजनगांवसूर्जी", "चांदूररेल्वे",
  "चांदूरबाजार", "चिखलदरा", "तिवसा", "दर्यापूर",
  "धामणगांवरेल्वे", "धारणी", "नांदगांव खंडेश्वर", "भातकुली",
  "मोर्शी", "वरुड"
];

const ZP_SECTIONS_TALUKA = [
  { key: "Cub", mr: "कब" },
  { key: "Bulbul", mr: "बुलबुल" },
  { key: "Scout", mr: "स्काऊट" },
  { key: "Guide", mr: "गाईड" }
];

const ZP_SECTIONS_SARANI = [
  { key: "Cub", mr: "कब", rate: 13 },
  { key: "Scout", mr: "स्काऊट", rate: 20 },
  { key: "Bulbul", mr: "बुलबुल", rate: 13 },
  { key: "Guide", mr: "गाईड", rate: 20 }
];

let zpInitialized = false;

function isZpSchoolRow(r, master = {}) {
  if (cleanVal(r.lot) === "जिल्हा परिषद") return true;
  const stype = cleanVal(r.school_type || master.school_type);
  const sname = cleanVal(r.school_name || master.school_name);
  if (stype.includes("जिल्हा परिषद") || stype.includes("जि.प.") || ["zp", "z.p."].includes(stype.toLowerCase())) {
    return true;
  }
  if (sname.startsWith("जिल्हा परिषद") || sname.startsWith("जि.प.") || sname.startsWith("जि. प.")) {
    return true;
  }
  return false;
}

function zpSchoolGroupKey(r) {
  const sid = cleanVal(r.school_id);
  if (sid && sid !== "0") return `id:${sid}`;
  const sn = cleanVal(r.school_name).toLowerCase();
  const ad = cleanVal(r._address || r.address).toLowerCase();
  const tl = cleanVal(r._taluka || r.taluka).toLowerCase();
  return `${sn}|${ad}|${tl}`;
}

function setZpStatus(msg, isError = false) {
  const el = document.getElementById("zpStatusBanner");
  el.textContent = msg;
  el.style.borderLeftColor = isError ? "#dc2626" : "#15803d";
  el.style.color = isError ? "#991b1b" : "#14532d";
}

function renderZpPreview(title, headHtml, bodyHtml) {
  document.getElementById("zpPreviewTitle").textContent = title;
  document.getElementById("zpPreviewTable").innerHTML = `<thead>${headHtml}</thead><tbody>${bodyHtml}</tbody>`;
  document.getElementById("zpPreviewCard").classList.remove("hidden");
}

async function initZpReportsTab() {
  const isState = !sessionState.districtName;
  document.getElementById("zpDistCell").classList.toggle("hidden", !isState);

  if (!zpInitialized) {
    if (isState) {
      document.getElementById("zpDistrict").innerHTML =
        `<option value="">सर्व जिल्हे (All Districts)</option>` +
        allDistricts.map((d) => `<option value="${d}">${d}</option>`).join("");
    }
    await loadZpYears();
    zpInitialized = true;
  } else {
    await updateLiveZpSummary();
  }
}

async function loadZpYears() {
  const dist = sessionState.districtName || document.getElementById("zpDistrict").value;
  const rows = await fetchAllBatched("unit_registrations", "registration_year", (q) =>
    dist ? q.eq("district_name", dist) : q
  );
  const years = [...new Set(rows.map((r) => cleanVal(r.registration_year)).filter(Boolean))].sort().reverse();
  const curFy = getCurrentFinancialYear();
  if (!years.includes(curFy)) years.unshift(curFy);

  const ySel = document.getElementById("zpYear");
  const prev = ySel.value;
  ySel.innerHTML = years.map((y) => `<option value="${y}">${y}</option>`).join("");
  if (prev && years.includes(prev)) ySel.value = prev;

  await updateLiveZpSummary();
}

async function fetchZpRowsForYear(year) {
  const dist = sessionState.districtName || document.getElementById("zpDistrict").value;
  if (!year) return [];

  const [schools, rawRows] = await Promise.all([
    fetchAllBatched("schools", "id,district_name,udise_code,bsg_id,school_name,address,taluka,school_type,pin_code", (q) =>
      dist ? q.eq("district_name", dist) : q
    ),
    fetchAllBatched("unit_registrations", "*", (q) => {
      if (dist) q = q.eq("district_name", dist);
      return q.eq("registration_year", year);
    })
  ]);

  const byId = new Map();
  const byUdise = new Map();
  const byBsg = new Map();
  const byName = new Map();
  schools.forEach((s) => {
    if (cleanVal(s.id)) byId.set(cleanVal(s.id), s);
    if (cleanVal(s.udise_code)) byUdise.set(cleanVal(s.udise_code), s);
    if (cleanVal(s.bsg_id)) byBsg.set(cleanVal(s.bsg_id), s);
    if (cleanVal(s.school_name)) byName.set(cleanVal(s.school_name).toLowerCase(), s);
  });

  rawRows.sort((a, b) => {
    const an = intVal(a.application_number) || 999999;
    const bn = intVal(b.application_number) || 999999;
    return an - bn || intVal(a.id) - intVal(b.id);
  });

  const zpRows = [];
  for (const d of rawRows) {
    const master =
      byId.get(cleanVal(d.school_id)) ||
      byUdise.get(cleanVal(d.udise_code)) ||
      byBsg.get(cleanVal(d.bsg_id)) ||
      byName.get(cleanVal(d.school_name).toLowerCase()) ||
      {};
    if (!isZpSchoolRow(d, master)) continue;

    zpRows.push({
      ...d,
      _district: cleanVal(d.district_name || master.district_name) || "अमरावती",
      _taluka: normStatTaluka(d.taluka || master.taluka),
      _address: cleanVal(d.address || master.address),
      _pin_code: cleanVal(d.pin_code || master.pin_code),
      _section: normalizeSectionKey(d.unit_type || d.unit_section)
    });
  }
  return zpRows;
}

async function updateLiveZpSummary() {
  const year = document.getElementById("zpYear").value;
  try {
    const zpRows = await fetchZpRowsForYear(year);
    const schools = new Set(zpRows.map(zpSchoolGroupKey));
    document.getElementById("zpLiveSummary").innerHTML =
      `जिल्हा परिषद शाळा: ${schools.size} &nbsp;|&nbsp; एकूण पथक: ${zpRows.length}`;
  } catch (_) {
    document.getElementById("zpLiveSummary").innerHTML =
      `जिल्हा परिषद शाळा: 0 &nbsp;|&nbsp; एकूण पथक: 0`;
  }
}

async function getValidatedZpData() {
  const year = document.getElementById("zpYear").value;
  if (!year) {
    alert("कृपया आर्थिक वर्ष निवडा.");
    return null;
  }
  const zpRows = await fetchZpRowsForYear(year);
  if (!zpRows.length) {
    throw new Error(`आर्थिक वर्ष ${year} साठी 'जिल्हा परिषद' शाळांची कोणतीही नोंदणी डेटाबेसमध्ये उपलब्ध नाही.`);
  }
  const dist = sessionState.districtName || document.getElementById("zpDistrict").value;
  return { dist, year, zpRows };
}

async function generateZpRegi(doDownload = true) {
  try {
    const res = await getValidatedZpData();
    if (!res) return;
    const { dist, year, zpRows } = res;
    const fullYear = formatFullAcademicYear(year);

    const groupsMap = new Map();
    for (const r of zpRows) {
      const k = zpSchoolGroupKey(r);
      if (!groupsMap.has(k)) {
        groupsMap.set(k, {
          district_name: r._district,
          school_name: cleanVal(r.school_name),
          address: r._address,
          taluka: r._taluka,
          pin_code: r._pin_code,
          receipts: [],
          app_nos: [],
          unit_names: [],
          leaders: [],
          Cub: 0, Bulbul: 0, Scout: 0, Guide: 0,
          leader_count: 0, unit_count: 0
        });
      }
      const g = groupsMap.get(k);
      if (cleanVal(r.receipt_number)) g.receipts.push(cleanVal(r.receipt_number));
      if (cleanVal(r.application_number)) g.app_nos.push(cleanVal(r.application_number));
      if (cleanVal(r.unit_name)) g.unit_names.push(cleanVal(r.unit_name));

      const ul = cleanVal(r.unit_leader_name);
      const al = cleanVal(r.assistant_leader_name);
      if (ul && al) g.leaders.push(`${ul} / ${al}`);
      else if (ul) g.leaders.push(ul);
      else if (al) g.leaders.push(al);

      if (["Cub", "Bulbul", "Scout", "Guide"].includes(r._section)) {
        g[r._section] += intVal(r.member_total);
        g.unit_count += 1;
        g.leader_count += 1;
      }
    }

    const groups = [...groupsMap.values()];
    const headers = [
      "अ. क्र.", "पावती क्र.", "अर्ज क्रमांक", "शाळेचे नाव", "पंचायत समिती", "पथकाचे नाव",
      "शिक्षक/ शिक्षिकेचे नाव", "कब सभासद", "बुलबुल सभासद", "स्काऊट सभासद", "गाईड सभासद",
      "सभासद नोंदणी शुल्क", "युनिट लीडर संख्या", "युनिट लीडर शुल्क", "संस्था सभासद शुल्क",
      "नोंदणी अर्ज शुल्क", "एकूण नोंदणी शुल्क"
    ];

    const colTotals = Array(10).fill(0);
    const bodyMatrix = groups.map((g, idx) => {
      const schLines = [g.school_name];
      if (g.address) schLines.push(g.address);
      let tLine = `ता.${g.taluka}, जि.${g.district_name}`;
      if (g.pin_code) tLine += ` - ${g.pin_code}`;
      schLines.push(tLine);

      const memberFee = ((g.Cub + g.Bulbul) * 13) + ((g.Scout + g.Guide) * 20);
      const leaderFee = g.leader_count * 70;
      const schoolFee = 100;
      const formFee = g.unit_count * 5;
      const totalFee = memberFee + leaderFee + schoolFee + formFee;

      const nums = [g.Cub, g.Bulbul, g.Scout, g.Guide, memberFee, g.leader_count, leaderFee, schoolFee, formFee, totalFee];
      nums.forEach((v, i) => (colTotals[i] += v));

      return [
        idx + 1,
        g.receipts.join(", "),
        g.app_nos.join("\n"),
        schLines.join("\n"),
        g.taluka,
        g.unit_names.join("\n"),
        g.leaders.join("\n"),
        ...nums
      ];
    });

    const totalRow = ["", "", "", `एकूण शाळा : ${groups.length}`, "", "", "", ...colTotals];

    renderZpPreview(
      `ZP Regi — वर्ष: ${fullYear} (एकूण शाळा: ${groups.length} | एकूण पथक: ${zpRows.length})`,
      `<tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr>`,
      bodyMatrix.map((r) =>
        `<tr>${r.map((v, ci) =>
          [3, 5, 6].includes(ci)
            ? `<td style="text-align:left;">${String(v).replace(/\n/g, "<br>")}</td>`
            : `<td class="tc">${String(v).replace(/\n/g, "<br>")}</td>`
        ).join("")}</tr>`
      ).join("") +
      `<tr style="background:#e2f0d9;font-weight:bold;">${totalRow.map((v, ci) =>
        ci === 3 ? `<td style="text-align:left;">${v}</td>` : `<td class="tc tb">${v}</td>`
      ).join("")}</tr>`
    );

    if (doDownload && typeof XLSX !== "undefined") {
      const aoa = [
        [statOrgHeading(dist)],
        [`वर्ष / Year : ${fullYear}`],
        ["युनिट नोंदणी तपशिल सारणी — जिल्हा परिषद नोंदणी तक्ता"],
        [],
        headers,
        ...bodyMatrix,
        totalRow
      ];
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet(aoa);
      ws["!merges"] = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: 16 } },
        { s: { r: 1, c: 0 }, e: { r: 1, c: 16 } },
        { s: { r: 2, c: 0 }, e: { r: 2, c: 16 } }
      ];
      XLSX.utils.book_append_sheet(wb, ws, "ZP Regi");
      XLSX.writeFile(wb, `ZP_Regi_${year.replace("-", "_")}.xlsx`);
    }

    setZpStatus(`✓ ZP Regi अहवाल तयार झाला (${year}) — एकूण ZP पथके: ${zpRows.length}`);
  } catch (err) {
    setZpStatus("त्रुटी: " + err.message, true);
    alert(err.message);
  }
}

async function generateZpTalukawise(doDownload = true) {
  try {
    const res = await getValidatedZpData();
    if (!res) return;
    const { dist, year, zpRows } = res;
    const fullYear = formatFullAcademicYear(year);

    let talukaList = [];
    if (dist === "अमरावती") {
      talukaList = [...ZP_TALUKA_MASTER];
    } else {
      const found = [...new Set(zpRows.map((r) => r._taluka).filter(Boolean))].sort();
      talukaList = found.length ? found : [...ZP_TALUKA_MASTER];
    }

    const emptyBucket = () => ({ units: 0, members: 0, leaders: 0, assistants: 0 });
    const stats = {};
    talukaList.forEach((t) => {
      stats[t] = {
        schools: new Set(),
        Cub: emptyBucket(),
        Bulbul: emptyBucket(),
        Scout: emptyBucket(),
        Guide: emptyBucket()
      };
    });

    for (const r of zpRows) {
      if (!stats[r._taluka]) continue;
      if (!["Cub", "Bulbul", "Scout", "Guide"].includes(r._section)) continue;
      stats[r._taluka].schools.add(zpSchoolGroupKey(r));
      const b = stats[r._taluka][r._section];
      b.units += 1;
      b.members += intVal(r.member_total);
      b.leaders += 1;
      if (cleanVal(r.assistant_leader_name)) b.assistants += 1;
    }

    const subCols = ["पथक", "सभासद", "युनिट लीडर", "सहाय्यक युनिट लीडर", "पथक सभासद (लीडरसह)"];
    const hRow1 = ["अ. क्र.", "तालुका", "नोंदणी झालेल्या शाळा संख्या"];
    const hRow2 = ["", "", ""];
    [...ZP_SECTIONS_TALUKA.map((s) => s.mr), "एकूण"].forEach((gTitle) => {
      hRow1.push(gTitle, "", "", "", "");
      hRow2.push(...subCols);
    });

    const grandCols = Array(26).fill(0);
    const bodyMatrix = talukaList.map((tName, idx) => {
      const st = stats[tName];
      const schCnt = st.schools.size;
      grandCols[0] += schCnt;

      const secNums = [];
      let tu = 0, tm = 0, tl = 0, ta = 0, tg = 0;
      ZP_SECTIONS_TALUKA.forEach(({ key }) => {
        const b = st[key];
        const g = b.members + b.leaders + b.assistants;
        secNums.push(b.units, b.members, b.leaders, b.assistants, g);
        tu += b.units;
        tm += b.members;
        tl += b.leaders;
        ta += b.assistants;
        tg += g;
      });
      secNums.push(tu, tm, tl, ta, tg);
      secNums.forEach((v, i) => (grandCols[i + 1] += v));

      return [idx + 1, tName, schCnt, ...secNums];
    });

    const totalRow = ["", "एकूण", ...grandCols];

    const headHtml =
      `<tr><th rowspan="2">अ. क्र.</th><th rowspan="2">तालुका</th><th rowspan="2">नोंदणी शाळा</th>` +
      [...ZP_SECTIONS_TALUKA.map((s) => s.mr), "एकूण"].map((g) => `<th colspan="5">${g}</th>`).join("") + `</tr>` +
      `<tr>` + Array(5).fill(subCols.map((c) => `<th>${c}</th>`).join("")).join("") + `</tr>`;

    renderZpPreview(
      `ZP Talukawise Statistics — सन ${fullYear} जिल्हा परिषद शाळांची तालुकानिहाय नोंदणी संख्या`,
      headHtml,
      `<tr style="background:#e2f0d9;font-weight:bold;">${totalRow.map((v) => `<td class="tc tb">${v}</td>`).join("")}</tr>` +
      bodyMatrix.map((r) => `<tr>${r.map((v, ci) => `<td class="tc ${ci === 1 ? "tb" : ""}">${v}</td>`).join("")}</tr>`).join("")
    );

    if (doDownload && typeof XLSX !== "undefined") {
      const aoa = [
        [statOrgHeading(dist)],
        [`सन ${fullYear} जिल्हा परिषद शाळांची तालुकानिहाय नोंदणी संख्या`],
        hRow1,
        hRow2,
        totalRow,
        ...bodyMatrix
      ];
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet(aoa);
      const merges = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: 27 } },
        { s: { r: 1, c: 0 }, e: { r: 1, c: 27 } },
        { s: { r: 2, c: 0 }, e: { r: 3, c: 0 } },
        { s: { r: 2, c: 1 }, e: { r: 3, c: 1 } },
        { s: { r: 2, c: 2 }, e: { r: 3, c: 2 } }
      ];
      for (let g = 0; g < 5; g++) {
        merges.push({ s: { r: 2, c: 3 + g * 5 }, e: { r: 2, c: 7 + g * 5 } });
      }
      ws["!merges"] = merges;
      XLSX.utils.book_append_sheet(wb, ws, "ZP_Talukawise Statistics");
      XLSX.writeFile(wb, `ZP_Talukawise_Statistics_${year.replace("-", "_")}.xlsx`);
    }

    setZpStatus(`✓ ZP Talukawise Statistics अहवाल तयार झाला (${year}) — एकूण ZP पथके: ${zpRows.length}`);
  } catch (err) {
    setZpStatus("त्रुटी: " + err.message, true);
    alert(err.message);
  }
}

async function generateZpSarani(doDownload = true) {
  try {
    const res = await getValidatedZpData();
    if (!res) return;
    const { dist, year, zpRows } = res;
    const fullYear = formatFullAcademicYear(year);

    const headers = [
      "अ. क्र.",
      "विभाग",
      "युनिट (पथक) संख्या",
      "सभासद (विद्यार्थी) संख्या",
      "नोंदणी शुल्क प्रति विद्यार्थी",
      "सभासद (विद्यार्थी) नोंदणी शुल्क",
      "युनिट लीडर (शिक्षक) संख्या",
      "युनिट लीडर (शिक्षक) नोंदणी शुल्क @ रु.७०/-",
      "एकूण सभासद संख्या (युनिट लीडर+सभासद)",
      "शाळा (संस्था सभासद) संख्या",
      "शाळा (संस्था सभासद) नोंदणी शुल्क रु.१००/- प्रमाणे",
      "नोंदणी अर्ज शुल्क रु.५/- प्रमाणे",
      "एकूण नोंदणी शुल्क (रुपये.पैसे)"
    ];

    const secUnits = { Cub: 0, Scout: 0, Bulbul: 0, Guide: 0 };
    const secMembers = { Cub: 0, Scout: 0, Bulbul: 0, Guide: 0 };
    const secLeaders = { Cub: 0, Scout: 0, Bulbul: 0, Guide: 0 };
    const schoolUnitTotals = new Map();
    const schoolSecUnits = new Map();

    for (const r of zpRows) {
      if (!(r._section in secUnits)) continue;
      const skey = zpSchoolGroupKey(r);
      secUnits[r._section] += 1;
      secMembers[r._section] += intVal(r.member_total);
      secLeaders[r._section] += 1;
      schoolUnitTotals.set(skey, (schoolUnitTotals.get(skey) || 0) + 1);
      const pairKey = `${skey}|||${r._section}`;
      schoolSecUnits.set(pairKey, (schoolSecUnits.get(pairKey) || 0) + 1);
    }

    const rawShares = {};
    ZP_SECTIONS_SARANI.forEach(({ key }) => {
      let share = 0;
      for (const [skey, totU] of schoolUnitTotals.entries()) {
        const uInSec = schoolSecUnits.get(`${skey}|||${key}`) || 0;
        if (uInSec > 0 && totU > 0) share += uInSec / totU;
      }
      rawShares[key] = share;
    });

    const totalUniqueSchools = schoolUnitTotals.size;
    const roundedSchools = {};
    Object.keys(rawShares).forEach((k) => (roundedSchools[k] = Math.round(rawShares[k])));
    const diff = totalUniqueSchools - Object.values(roundedSchools).reduce((a, b) => a + b, 0);
    if (diff !== 0) {
      const targetSec = Object.keys(rawShares).reduce((best, k) =>
        (rawShares[k] - Math.floor(rawShares[k])) > (rawShares[best] - Math.floor(rawShares[best])) ? k : best
      );
      roundedSchools[targetSec] += diff;
    }

    let tU = 0, tM = 0, tMFee = 0, tL = 0, tLFee = 0, tGrand = 0, tSch = 0, tSchFee = 0, tFormFee = 0, tTotalFee = 0;
    const bodyMatrix = ZP_SECTIONS_SARANI.map(({ key, mr, rate }, idx) => {
      const uCnt = secUnits[key];
      const mCnt = secMembers[key];
      const mFee = mCnt * rate;
      const lCnt = secLeaders[key];
      const lFee = lCnt * 70;
      const gCnt = mCnt + lCnt;
      const schCnt = roundedSchools[key];
      const schFee = schCnt * 100;
      const formFee = uCnt * 5;
      const rowFee = mFee + lFee + schFee + formFee;

      tU += uCnt;
      tM += mCnt;
      tMFee += mFee;
      tL += lCnt;
      tLFee += lFee;
      tGrand += gCnt;
      tSch += schCnt;
      tSchFee += schFee;
      tFormFee += formFee;
      tTotalFee += rowFee;

      return [idx + 1, mr, uCnt, mCnt, rate, mFee, lCnt, lFee, gCnt, schCnt, schFee, formFee, rowFee.toFixed(2)];
    });

    const totalRow = ["एकूण", "", tU, tM, "", tMFee, tL, tLFee, tGrand, tSch, tSchFee, tFormFee, tTotalFee.toFixed(2)];

    renderZpPreview(
      `ZP Sarani — जिल्हा परिषद शाळेतील पथक नोंदणी विवरण तक्ता (वर्ष: ${fullYear})`,
      `<tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr>`,
      bodyMatrix.map((r) => `<tr>${r.map((v, ci) => `<td class="tc ${ci === 1 ? "tb" : ""}">${v}</td>`).join("")}</tr>`).join("") +
      `<tr style="background:#e2f0d9;font-weight:bold;">${totalRow.map((v) => `<td class="tc tb">${v}</td>`).join("")}</tr>`
    );

    if (doDownload && typeof XLSX !== "undefined") {
      const aoa = [
        [statOrgHeading(dist)],
        ["जिल्हा परिषद शाळेतील पथक नोंदणी विवरण तक्ता"],
        [`वर्ष / Year : ${fullYear}`],
        headers,
        ...bodyMatrix,
        totalRow
      ];
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet(aoa);
      ws["!merges"] = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: 12 } },
        { s: { r: 1, c: 0 }, e: { r: 1, c: 12 } },
        { s: { r: 2, c: 0 }, e: { r: 2, c: 12 } }
      ];
      XLSX.utils.book_append_sheet(wb, ws, "ZP_Sarani");
      XLSX.writeFile(wb, `ZP_Sarani_${year.replace("-", "_")}.xlsx`);
    }

    setZpStatus(`✓ ZP Sarani विवरण तक्ता तयार झाला (${year}) — एकूण शुल्क: ₹${tTotalFee.toFixed(2)}`);
  } catch (err) {
    setZpStatus("त्रुटी: " + err.message, true);
    alert(err.message);
  }
}

async function generateAllZpReports() {
  await generateZpRegi(true);
  await generateZpTalukawise(true);
  await generateZpSarani(true);
}

// =========================================================
// USER MANAGEMENT MODULE (STATE HQ ONLY)
// =========================================================

let umDistricts = [];
let umTalukas = [];
let umAllUsers = [];
let umSelectedDistrict = null;

async function loadUserManagementAll() {
  if (!sessionState.canManageUsers) return;
  await umLoadDistrictsAndTalukas();
  await umLoadUsers();
}

async function umLoadDistrictsAndTalukas() {
  const prevTalDist = document.getElementById("umTalDistSel").value;
  const prevUserDist = document.getElementById("umNewDistrict").value;
  const prevFilterDist = document.getElementById("umUserDistFilter").value;

  const [dRes, tRes] = await Promise.all([
    sb.from("districts").select("district_name, district_code, division_name").order("district_name"),
    sb.from("district_talukas").select("id, district_name, taluka_name, taluka_code").order("district_name").order("taluka_name")
  ]);

  umDistricts = dRes.data || [];
  umTalukas = tRes.data || [];
  allDistricts = umDistricts.map((d) => d.district_name).filter(Boolean);

  const talukaCounts = {};
  umTalukas.forEach((t) => {
    const dn = cleanVal(t.district_name);
    talukaCounts[dn] = (talukaCounts[dn] || 0) + 1;
  });

  document.getElementById("umDistCountLbl").textContent = `नोंदणीकृत जिल्हे (${umDistricts.length})`;
  umRenderConsolidatedMaster();

  const opts = umDistricts
    .map((d) => `<option value="${escapeHtml(cleanVal(d.district_name))}">${escapeHtml(cleanVal(d.district_name))} (${escapeHtml(cleanVal(d.district_code))})</option>`)
    .join("");

  document.getElementById("umNewDistrict").innerHTML = opts;
  document.getElementById("umTalDistSel").innerHTML =
    `<option value="">सर्व जिल्हे (All Districts)</option>` + opts;
  document.getElementById("umUserDistFilter").innerHTML =
    `<option value="">सर्व जिल्हे (All Districts)</option><option value="__STATE__">राज्य मुख्यालय (State HQ)</option>` + opts;

  if (prevUserDist) document.getElementById("umNewDistrict").value = prevUserDist;
  if (prevTalDist) document.getElementById("umTalDistSel").value = prevTalDist;
  if (prevFilterDist) document.getElementById("umUserDistFilter").value = prevFilterDist;

  umRenderTalukas();
}

function umSelectDistrictRow(idx, trEl) {
  document.querySelectorAll("#umDistrictsBody tr").forEach((r) => r.classList.remove("selected"));
  trEl.classList.add("selected");
  umSelectedDistrict = umDistricts[idx] || null;
  if (umSelectedDistrict) {
    const dn = cleanVal(umSelectedDistrict.district_name);
    document.getElementById("umTalDistSel").value = dn;
    if (!document.getElementById("umNewDistrict").disabled) {
      document.getElementById("umNewDistrict").value = dn;
    }
    umRenderTalukas();
  }
}

function umOpenRenameDistrict() {
  if (!umSelectedDistrict) {
    alert("कृपया नाव बदलण्यासाठी वरील यादीतून प्रथम जिल्हा निवडा.");
    return;
  }
  document.getElementById("rdModalTitle").textContent = `जिल्हा संपादन: ${umSelectedDistrict.district_name}`;
  document.getElementById("rdNewName").value = cleanVal(umSelectedDistrict.district_name);
  document.getElementById("rdNewCode").value = cleanVal(umSelectedDistrict.district_code);
  document.getElementById("rdNewDiv").value = cleanVal(umSelectedDistrict.division_name);
  document.getElementById("renameDistrictModal").classList.remove("hidden");
}

async function umSaveRenameDistrict() {
  if (!umSelectedDistrict) return;
  const newName = document.getElementById("rdNewName").value.trim();
  const newCode = document.getElementById("rdNewCode").value.trim().toUpperCase();
  const newDiv = document.getElementById("rdNewDiv").value.trim();

  if (!newName || !newCode) {
    alert("कृपया जिल्ह्याचे नाव आणि कोड दोन्ही भरा.");
    return;
  }

  const { error } = await sb.rpc("admin_rename_district", {
    p_old_name: umSelectedDistrict.district_name,
    p_new_name: newName,
    p_new_code: newCode,
    p_new_division: newDiv
  });

  if (error) {
    alert("जिल्ह्याचे नाव बदलताना त्रुटी:\n" + error.message);
    return;
  }

  document.getElementById("renameDistrictModal").classList.add("hidden");
  await umLoadDistrictsAndTalukas();
  await umLoadUsers();
  document.getElementById("umTalDistSel").value = newName;
  umRenderTalukas();
  alert(`जिल्ह्याची माहिती '${newName} (${newCode})' अशी यशस्वीरित्या अपडेट केली गेली.`);
}

async function umAddDistrict() {
  const name = document.getElementById("umDistName").value.trim();
  const code = document.getElementById("umDistCode").value.trim().toUpperCase();
  const div = document.getElementById("umDivName").value.trim();

  if (!name || !code) {
    alert("कृपया जिल्ह्याचे नाव आणि कोड दोन्ही भरा.");
    return;
  }

  for (const d of umDistricts) {
    if (cleanVal(d.district_name) === name) {
      alert(`'${name}' हा जिल्हा यादीत आधीच नोंदणीकृत आहे.`);
      return;
    }
    if (cleanVal(d.district_code).toUpperCase() === code) {
      alert(`'${code}' हा जिल्हा कोड '${d.district_name}' साठी आधीच वापरला आहे.`);
      return;
    }
  }

  const { error } = await sb.from("districts").insert({
    district_name: name,
    district_code: code,
    division_name: div,
    office_title_mr: `${name} भारत स्काऊटस् आणि गाईडस् जिल्हा कार्यालय, ${name}`,
    is_active: true
  });

  if (error) {
    alert("जिल्हा जोडताना त्रुटी:\n" + error.message);
    return;
  }

  document.getElementById("umDistName").value = "";
  document.getElementById("umDistCode").value = "";
  document.getElementById("umDivName").value = "";
  await umLoadDistrictsAndTalukas();
  document.getElementById("umTalDistSel").value = name;
  umRenderTalukas();
  alert(`'${name} (${code})' जिल्हा यशस्वीरित्या जोडला गेला.`);
}

function umRenderTalukas() {
  const dist = document.getElementById("umTalDistSel").value;
  const list = umTalukas.filter((t) => cleanVal(t.district_name) === dist);
  umRenderConsolidatedMaster();
}

async function umAddTaluka() {
  const dist = document.getElementById("umTalDistSel").value;
  const tName = document.getElementById("umTalNameInput").value.trim();
  let tCode = document.getElementById("umTalCodeInput").value.trim().toUpperCase();

  if (!dist) { alert("कृपया प्रथम जिल्हा निवडा."); return; }
  if (!tName) { alert("कृपया तालुक्याचे नाव टाका."); return; }
  if (!tCode) {
    const letters = tName.toUpperCase().replace(/[^A-Z]/g, "");
    tCode = letters.length >= 2 ? letters.slice(0, 2) : "GN";
  }

  if (umTalukas.some((t) => cleanVal(t.district_name) === dist && cleanVal(t.taluka_name) === tName)) {
    alert(`'${tName}' हा तालुका '${dist}' जिल्ह्यात आधीच नोंदलेला आहे.`);
    return;
  }

  const { error } = await sb.from("district_talukas").insert({
    district_name: dist,
    taluka_name: tName,
    taluka_code: tCode,
    is_active: true
  });

  if (error) {
    alert("तालुका जोडताना त्रुटी:\n" + error.message);
    return;
  }

  document.getElementById("umTalNameInput").value = "";
  document.getElementById("umTalCodeInput").value = "";
  await umLoadDistrictsAndTalukas();
}

async function umDeleteTaluka(tid, tname) {
  if (!confirm(`तुम्हाला '${tname}' हा तालुका यादीतून काढायचा आहे का?`)) return;
  const { error } = await sb.from("district_talukas").delete().eq("id", tid);
  if (error) {
    alert("तालुका हटवताना त्रुटी:\n" + error.message);
    return;
  }
  await umLoadDistrictsAndTalukas();
}

async function umLoadUsers() {
  const { data, error } = await sb.from("user_profiles").select("*").order("created_at");
  if (error) {
    alert("युजर यादी लोड करताना त्रुटी:\n" + error.message);
    return;
  }
  umAllUsers = data || [];
  umApplyUserFilters();
}

function umClearUserFilters() {
  document.getElementById("umUserSearch").value = "";
  document.getElementById("umUserDistFilter").value = "";
  document.getElementById("umUserRoleFilter").value = "";
  document.getElementById("umUserStatusFilter").value = "";
  umApplyUserFilters();
}

function umApplyUserFilters() {
  const q = document.getElementById("umUserSearch").value.trim().toLowerCase();
  const distF = document.getElementById("umUserDistFilter").value;
  const roleF = document.getElementById("umUserRoleFilter").value;
  const statusF = document.getElementById("umUserStatusFilter").value;

  const filtered = umAllUsers.filter((u) => {
    const uname = cleanVal(u.username).toLowerCase();
    const fname = cleanVal(u.full_name).toLowerCase();
    const uRole = cleanVal(u.role);
    const uDist = cleanVal(u.district_name);
    const active = u.is_active !== false;

    if (q && !uname.includes(q) && !fname.includes(q)) return false;
    if (distF === "__STATE__" && uDist) return false;
    if (distF && distF !== "__STATE__" && uDist !== distF) return false;
    if (roleF && uRole !== roleF) return false;
    if (statusF === "active" && !active) return false;
    if (statusF === "inactive" && active) return false;
    return true;
  });

  document.getElementById("umUserCountLbl").textContent = `${filtered.length} / ${umAllUsers.length} युजर्स`;
  document.getElementById("umUsersBody").innerHTML = filtered
    .map((u) => {
      const active = u.is_active !== false;
      const role = cleanVal(u.role);
      const isProtected = u.id === sessionState.userId || ["developer", "state_admin"].includes(role);
      const lastLogin = (cleanVal(u.last_login) || "-").slice(0, 19).replace("T", " ");

      const uIdJs = JSON.stringify(String(u.id ?? ""));
      const uNameJs = JSON.stringify(cleanVal(u.username));
      const uRoleJs = JSON.stringify(role);
      const nextActive = String(!active);

      const actionHtml = isProtected
        ? `<span style="color:#64748b;">संरक्षित (Protected)</span>`
        : `<div style="display:flex;gap:6px;justify-content:center;">
             <button class="btn ${active ? "btn-red" : "btn-green"}" style="padding:3px 8px;font-size:12px;" onclick='umToggleUserStatus(${escapeHtml(uIdJs)}, ${nextActive}, ${escapeHtml(uRoleJs)})'>${active ? "निष्क्रिय करा" : "सक्रिय करा"}</button>
             <button class="btn btn-blue" style="padding:3px 8px;font-size:12px;" onclick='umResetUserPassword(${escapeHtml(uIdJs)}, ${escapeHtml(uNameJs)}, ${escapeHtml(uRoleJs)})'>🔑 पासवर्ड</button>
           </div>`;

      return `
        <tr>
          <td class="tb">${escapeHtml(cleanVal(u.username))}</td>
          <td>${escapeHtml(cleanVal(u.full_name))}</td>
          <td class="tc">${escapeHtml(role)}</td>
          <td>${escapeHtml(cleanVal(u.district_name) || "सर्व राज्य (State)")}</td>
          <td class="tc tb" style="color:${active ? "#15803d" : "#dc2626"};">${active ? "सक्रिय (Active)" : "निष्क्रिय (Inactive)"}</td>
          <td class="tc">${escapeHtml(lastLogin)}</td>
          <td class="tc">${actionHtml}</td>
        </tr>`;
    })
    .join("");
}

async function umCreateUser() {
  const username = document.getElementById("umNewUsername").value.trim().toLowerCase();
  const password = document.getElementById("umNewPassword").value.trim();
  const fullName = document.getElementById("umNewFullname").value.trim();
  const role = document.getElementById("umNewRole").value;
  const district = role === "district_admin" ? document.getElementById("umNewDistrict").value : null;

  if (!username || !password || !fullName) {
    alert("कृपया युजरनेम, पासवर्ड आणि पूर्ण नाव भरा.");
    return;
  }
  if (password.length < 8) {
    alert("पासवर्ड किमान 8 अक्षरांचा असावा.");
    return;
  }
  if (role === "district_admin" && !district) {
    alert("District Admin साठी जिल्हा निवडणे आवश्यक आहे.");
    return;
  }

  const { error } = await sb.rpc("admin_create_bsg_user", {
    p_username: username,
    p_password: password,
    p_full_name: fullName,
    p_role: role,
    p_district_name: district
  });

  if (error) {
    alert("युजर तयार करताना त्रुटी:\n" + error.message);
    return;
  }

  document.getElementById("umNewUsername").value = "";
  document.getElementById("umNewPassword").value = "";
  document.getElementById("umNewFullname").value = "";
  await umLoadUsers();
  alert(`युजरनेम: ${username}\nभूमिका: ${role}\nजिल्हा: ${district || "राज्य मुख्यालय"}\n\nखाते यशस्वीरित्या तयार झाले.`);
}

async function umToggleUserStatus(userId, newStatus, targetRole) {
  if (userId === sessionState.userId || ["developer", "state_admin"].includes(targetRole)) {
    alert("State Admin आणि Developer खाती निष्क्रिय (Deactivate) करता येत नाहीत.");
    return;
  }
  const { error } = await sb.from("user_profiles").update({ is_active: newStatus }).eq("id", userId);
  if (error) {
    alert("स्थिती बदलताना त्रुटी:\n" + error.message);
    return;
  }
  await umLoadUsers();
}

async function umResetUserPassword(userId, username, targetRole) {
  if (targetRole === "developer" && sessionState.role !== "developer") {
    alert("Developer खात्याचा पासवर्ड बदलण्याची परवानगी नाही.");
    return;
  }
  const newPw = prompt(`युजर '${username}' साठी नवीन पासवर्ड टाका (किमान 8 अक्षरे):`);
  if (!newPw) return;
  const cleanPw = newPw.trim();
  if (cleanPw.length < 8) {
    alert("पासवर्ड किमान 8 अक्षरांचा असणे आवश्यक आहे.");
    return;
  }

  const { error } = await sb.rpc("admin_reset_bsg_password", {
    p_target_user_id: userId,
    p_new_password: cleanPw
  });

  if (error) {
    alert("पासवर्ड रीसेट करताना त्रुटी:\n" + error.message);
    return;
  }
  alert(`युजर '${username}' साठी नवीन पासवर्ड यशस्वीरित्या जतन झाला आहे.`);
}

// === MSBSG_FULL_DISTRICT_BACKUP_V1 ===
(function () {
  async function fetchBackupRows(tableName, districtName, isState) {
    if (typeof fetchAllBatched === "function") {
      return await fetchAllBatched(tableName, "*", (q) =>
        !isState && districtName ? q.eq("district_name", districtName) : q
      );
    }
    let q = sb.from(tableName).select("*").order("id", { ascending: true });
    if (!isState && districtName) q = q.eq("district_name", districtName);
    const { data, error } = await q;
    if (error) throw error;
    return data || [];
  }

  async function downloadFullDistrictBackup() {
    if (typeof XLSX === "undefined") {
      alert("Excel लायब्ररी (SheetJS) लोड झालेली नाही. कृपया इंटरनेट कनेक्शन तपासा.");
      return;
    }
    if (typeof sb === "undefined" || !sb) {
      alert("Supabase कनेक्शन उपलब्ध नाही.");
      return;
    }

    const btn = document.getElementById("btn-district-backup");
    const prevText = btn ? btn.innerHTML : "";

    try {
      if (btn) {
        btn.disabled = true;
        btn.innerHTML = "⏳ Backup तयार होत आहे...";
      }

      const isState = Boolean(sessionState && sessionState.isStateLevel && !sessionState.districtName);
      const distName = (sessionState && sessionState.districtName) || "";

      const [schoolsData, regsData, talukasData] = await Promise.all([
        fetchBackupRows("schools", distName, isState),
        fetchBackupRows("unit_registrations", distName, isState),
        fetchBackupRows("district_talukas", distName, isState)
      ]);

      const now = new Date();
      const stamp = now.toISOString().slice(0, 10);
      const scopeLabel = isState ? "State_All_Districts" : (distName || "District");

      const summaryRows = [
        { Field: "Backup Generated On", Value: now.toLocaleString("en-IN") },
        { Field: "Username", Value: (sessionState && sessionState.username) || "" },
        { Field: "Role", Value: (sessionState && sessionState.role) || "" },
        { Field: "Scope", Value: isState ? "All Accessible Districts" : distName },
        { Field: "Schools Count", Value: schoolsData.length },
        { Field: "Unit Registrations Count", Value: regsData.length },
        { Field: "Talukas Count", Value: talukasData.length }
      ];

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), "Backup_Summary");
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(schoolsData.length ? schoolsData : [{ Info: "No schools found" }]),
        "Schools_Master"
      );
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(regsData.length ? regsData : [{ Info: "No registrations found" }]),
        "Unit_Registrations"
      );
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(talukasData.length ? talukasData : [{ Info: "No talukas found" }]),
        "Talukas"
      );

      const safeScope = String(scopeLabel).replace(/[^a-zA-Z0-9_-]/g, "_");
      XLSX.writeFile(wb, `MSBSG_Full_Backup_${safeScope}_${stamp}.xlsx`);
    } catch (err) {
      console.error("Full district backup failed:", err);
      alert("बॅकअप तयार करताना त्रुटी: " + (err.message || err));
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = prevText;
      }
    }
  }

  window.downloadFullDistrictBackup = downloadFullDistrictBackup;

  function bindBackupButton() {
    const btn = document.getElementById("btn-district-backup");
    if (btn && !btn.dataset.msbsgBackupBound) {
      btn.dataset.msbsgBackupBound = "true";
      btn.addEventListener("click", downloadFullDistrictBackup);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindBackupButton);
  } else {
    bindBackupButton();
  }
})();



// === UM_CONSOLIDATED_MASTER_PATCH ===
function umRenderConsolidatedMaster() {
  const tbody = document.getElementById("umMasterBody");
  if (!tbody) return;

  const filterDist = document.getElementById("umTalDistSel")?.value || "";
  const districts = filterDist
    ? umDistricts.filter((d) => cleanVal(d.district_name) === filterDist)
    : umDistricts;

  const rows = [];

  districts.forEach((d, dIdx) => {
    const dName = cleanVal(d.district_name);
    const dCode = cleanVal(d.district_code);
    const divName = cleanVal(d.division_name) || "-";
    const talList = umTalukas.filter((t) => cleanVal(t.district_name) === dName);

    rows.push(`
      <tr class="um-dist-row" data-didx="${dIdx}" style="background:#eaf2fb;border-top:2px solid #93c5fd;cursor:pointer;">
        <td class="tc tb" style="color:#17365d;">${escapeHtml(dCode || "-")}</td>
        <td class="tb" style="color:#0f172a;">🏛️ ${escapeHtml(dName)}</td>
        <td>${escapeHtml(divName)}</td>
        <td class="tc tb" style="color:#0f766e;">${talList.length} तालुके</td>
        <td class="tc">
          <button type="button" class="btn btn-blue" style="padding:2px 8px;font-size:11.5px;" data-action="rename-dist" data-didx="${dIdx}">जिल्हा बदला</button>
        </td>
      </tr>
    `);

    if (!talList.length) {
      rows.push(`
        <tr style="background:#f8fafc;">
          <td class="tc" style="color:#94a3b8;">—</td>
          <td colspan="4" style="padding-left:28px;color:#64748b;font-style:italic;">या जिल्ह्यासाठी अद्याप तालुका नोंदवलेला नाही.</td>
        </tr>
      `);
      return;
    }

    talList.forEach((t, tIdx) => {
      const tId = String(t.id ?? "");
      const tName = cleanVal(t.taluka_name);
      const tCode = cleanVal(t.taluka_code);
      rows.push(`
        <tr style="background:#ffffff;">
          <td class="tc" style="color:#64748b;">${tIdx + 1}</td>
          <td style="padding-left:28px;border-left:3px solid #3b82f6;"><span style="display:inline-flex;align-items:center;gap:6px;"><span style="color:#3b82f6;font-weight:bold;">↳</span><span>${escapeHtml(tName)}</span></span></td>
          <td><span style="background:#f1f5f9;padding:2px 6px;border-radius:4px;font-size:12px;">${escapeHtml(dName)}</span></td>
          <td class="tc tb">${escapeHtml(tCode || "-")}</td>
          <td class="tc">
            <div style="display:flex;gap:6px;justify-content:center;">
              <button type="button" class="btn btn-blue" style="padding:2px 8px;font-size:11.5px;" data-action="edit-tal" data-tid="${escapeHtml(tId)}">संपादित करा</button>
              <button type="button" class="btn btn-red" style="padding:2px 8px;font-size:11.5px;" data-action="delete-tal" data-tid="${escapeHtml(tId)}">हटवा</button>
            </div>
          </td>
        </tr>
      `);
    });
  });

  tbody.innerHTML = rows.join("");
}

document.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-action]");
  const distRow = e.target.closest("tr.um-dist-row");

  if (btn) {
    const action = btn.dataset.action;
    if (action === "rename-dist") {
      const idx = Number(btn.dataset.didx);
      const tr = document.querySelector(`#umMasterBody tr.um-dist-row[data-didx="${idx}"]`);
      if (tr) umSelectDistrictRow(idx, tr);
      umOpenRenameDistrict();
    } else if (action === "edit-tal") {
      umOpenEditTaluka(btn.dataset.tid);
    } else if (action === "delete-tal") {
      const t = umTalukas.find((x) => String(x.id) === String(btn.dataset.tid));
      if (t) umDeleteTaluka(t.id, cleanVal(t.taluka_name));
    }
    return;
  }

  if (distRow && distRow.closest("#umMasterBody")) {
    const idx = Number(distRow.dataset.didx);
    umSelectDistrictRow(idx, distRow);
  }
});

function umOpenEditTaluka(talukaId) {
  const t = umTalukas.find((x) => String(x.id) === String(talukaId));
  if (!t) return;

  const distSel = document.getElementById("umEditTalDistrict");
  distSel.innerHTML = "";
  umDistricts.forEach((d) => {
    const dn = cleanVal(d.district_name);
    const opt = document.createElement("option");
    opt.value = dn;
    opt.textContent = `${dn} (${cleanVal(d.district_code)})`;
    distSel.appendChild(opt);
  });

  document.getElementById("umEditTalId").value = String(t.id);
  distSel.value = cleanVal(t.district_name);
  document.getElementById("umEditTalName").value = cleanVal(t.taluka_name);
  document.getElementById("umEditTalCode").value = cleanVal(t.taluka_code);

  const modal = document.getElementById("umEditTalukaModal");
  modal.classList.remove("hidden");
  modal.style.display = "flex";
}

function umCloseEditTaluka() {
  const modal = document.getElementById("umEditTalukaModal");
  modal.classList.add("hidden");
  modal.style.display = "none";
}

async function umSaveEditTaluka() {
  if (!sessionState.canManageUsers) return;
  const id = document.getElementById("umEditTalId").value;
  const district_name = document.getElementById("umEditTalDistrict").value.trim();
  const taluka_name = document.getElementById("umEditTalName").value.trim();
  const taluka_code = document.getElementById("umEditTalCode").value.trim().toUpperCase();

  if (!district_name || !taluka_name) {
    alert("कृपया जिल्हा आणि तालुक्याचे नाव भरा.");
    return;
  }

  const { error } = await sb
    .from("district_talukas")
    .update({ district_name, taluka_name, taluka_code })
    .eq("id", id);

  if (error) {
    alert("तालुका अपडेट करताना त्रुटी: " + error.message);
    return;
  }

  umCloseEditTaluka();
  await umLoadDistrictsAndTalukas();
}
// === UM_SORT_HELPER_PATCH ===
let umSortField = "district_name";
let umSortDir = "asc";

function umSetMasterSort(field) {
  if (umSortField === field) {
    umSortDir = umSortDir === "asc" ? "desc" : "asc";
  } else {
    umSortField = field;
    umSortDir = "asc";
  }
  umRenderConsolidatedMaster();
}

function umGetSortedDistricts(list) {
  const factor = umSortDir === "asc" ? 1 : -1;
  return [...list].sort((a, b) => {
    if (umSortField === "taluka_count") {
      const ca = umTalukas.filter((t) => cleanVal(t.district_name) === cleanVal(a.district_name)).length;
      const cb = umTalukas.filter((t) => cleanVal(t.district_name) === cleanVal(b.district_name)).length;
      return (ca - cb) * factor || cleanVal(a.district_name).localeCompare(cleanVal(b.district_name), "mr");
    }
    const va = cleanVal(a[umSortField] || a.district_name);
    const vb = cleanVal(b[umSortField] || b.district_name);
    return va.localeCompare(vb, "mr") * factor;
  });
}
