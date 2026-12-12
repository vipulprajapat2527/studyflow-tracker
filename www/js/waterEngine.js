/**
 * MeShine Water Tracker Engine (waterEngine.js)
 * All hydration calculations, legacy data migration, goal calculator, hydration factors,
 * unit conversions, cups management, timestamp-based reminders, cached analytics,
 * calendar heatmap, and rule-based insights live here.
 * Zero external dependencies. Safe for Asia/Kolkata (+05:30) and midnight rollovers.
 */
(function (global) {
  "use strict";

  const LEGACY_STORAGE_KEY = "lifeflow_premium_water";
  const ENTRIES_KEY = "water_entries";
  const PREFS_KEY = "water_prefs";
  const CUPS_KEY = "water_cups";
  const SELECTED_CUP_KEY = "water_selected_cup";
  const REMINDER_STATE_KEY = "water_reminder_state";
  const MIGRATED_KEY = "water_migrated_v1";

  const ML_PER_FLOZ = 29.5735;
  const MIN_GOAL_ML = 1500;
  const MAX_GOAL_ML = 5000;
  const DEFAULT_GOAL_ML = 2500;

  /**
   * Single editable Hydration Factor table.
   * Goal progress uses effectiveMl = Math.round(amountMl * factor).
   */
  const HYDRATION_FACTORS = {
    Water: 1.0,
    Tea: 0.9,
    Milk: 0.9,
    Juice: 0.85,
    Coffee: 0.8,
    "Cold Drink": 0.7,
  };

  const DRINK_ICONS = {
    Water: "💧",
    Tea: "🍵",
    Milk: "🥛",
    Juice: "🧃",
    Coffee: "☕",
    "Cold Drink": "🥤",
  };

  const DEFAULT_CUPS = [
    { id: "water_small", name: "Small Water", drinkType: "Water", amountMl: 150, icon: "💧", custom: false },
    { id: "water_standard", name: "Standard Water", drinkType: "Water", amountMl: 250, icon: "💧", custom: false },
    { id: "water_large", name: "Large Water", drinkType: "Water", amountMl: 500, icon: "💧", custom: false },
    { id: "tea_default", name: "Tea", drinkType: "Tea", amountMl: 200, icon: "🍵", custom: false },
    { id: "coffee_default", name: "Coffee", drinkType: "Coffee", amountMl: 180, icon: "☕", custom: false },
    { id: "milk_default", name: "Milk", drinkType: "Milk", amountMl: 250, icon: "🥛", custom: false },
    { id: "juice_default", name: "Juice", drinkType: "Juice", amountMl: 250, icon: "🧃", custom: false },
    { id: "cold_drink_default", name: "Cold Drink", drinkType: "Cold Drink", amountMl: 330, icon: "🥤", custom: false },
  ];

  const DEFAULT_PREFS = {
    goalMl: DEFAULT_GOAL_ML,
    unit: "ml", // "ml" | "floz"
    gender: "other", // "male" | "female" | "other"
    weightKg: 65,
    exercise: "light", // "none" | "light" | "active"
    climate: "normal", // "normal" | "hot"
    goalConfigured: false,
    remindersEnabled: false,
    intervalMin: 60, // 30 | 45 | 60 | 90 | 120
    startTime: "08:00",
    endTime: "22:00",
    muteNight: true,
    quietStart: "22:30",
    quietEnd: "07:00",
    smartSkip: true,
    soundOn: true,
    vibrationOn: true,
  };

  // Original Water Facts written exclusively for MeShine
  const WATER_FACTS = [
    {
      id: "focus",
      tag: "Benefits",
      title: "Hydration & Mental Clarity",
      summary: "Even mild fluid loss can slow reaction time and focus.",
      body: "Your brain is roughly three-quarters water. When intake dips by even a small percentage during a busy day, concentration, short-term memory, and mood tend to feel noticeably heavier. Steady sipping helps keep alertness even across work or study sessions.",
    },
    {
      id: "dehydration-signs",
      tag: "Signals",
      title: "Early Signs of Dehydration",
      summary: "Thirst often arrives after you are already mildly low.",
      body: "Dry lips, mild afternoon headaches, sluggish energy, and darker yellow urine are common early cues that your body needs more fluid. Pale straw-colored urine is a simple everyday marker that your intake is on track.",
    },
    {
      id: "morning-glass",
      tag: "Habit Tip",
      title: "Start With a Morning Glass",
      summary: "Overnight breathing and rest naturally use up fluids.",
      body: "After 7 to 8 hours of sleep, your body wakes up slightly depleted. Drinking one glass of plain water within 15 minutes of waking helps rehydrate early and makes reaching your daily target feel much easier.",
    },
    {
      id: "habit-cue",
      tag: "Habit Tip",
      title: "Anchor Drinks to Routines",
      summary: "Pair water with habits you already do every day.",
      body: "Keeping a reusable bottle within arm's reach and tying a few sips to daily anchors — like before each meal, after brushing your teeth, or between study blocks — removes the need to rely on memory alone.",
    },
    {
      id: "exercise",
      tag: "Exercise",
      title: "Water & Physical Activity",
      summary: "Sweat increases fluid needs before, during, and after movement.",
      body: "Working muscles generate heat, and sweat cools your body down. Sipping water about 30 minutes before a workout and replenishing steadily afterward supports endurance, joint comfort, and faster recovery.",
    },
    {
      id: "skin",
      tag: "Skin",
      title: "Hydration & Skin Comfort",
      summary: "Adequate fluids support your skin's natural barrier.",
      body: "While moisturizer protects the surface from outside, consistent daily hydration supports circulation and helps skin maintain normal elasticity and comfort, especially in dry indoor air or warm weather.",
    },
    {
      id: "other-drinks",
      tag: "Hydration Factor",
      title: "How Tea, Coffee & Milk Count",
      summary: "Plain water hydrates best, while other drinks contribute partially.",
      body: "Water delivers 100% hydration with zero calories or caffeine. Tea, milk, juice, and coffee still contribute meaningful fluid, though caffeine or higher sugar slightly lowers net hydration efficiency — which is why MeShine applies gentle hydration factors.",
    },
    {
      id: "climate",
      tag: "Climate",
      title: "Warm Weather Fluid Needs",
      summary: "Heat and humidity raise daily water turnover.",
      body: "On hot or humid days, your body loses more water through evaporation even when you are sitting still. Adding an extra glass or two during peak afternoon heat helps prevent sluggishness.",
    },
    {
      id: "pace",
      tag: "Balance",
      title: "Sip Steadily, Don't Chug",
      summary: "Smaller regular amounts absorb better than huge bursts.",
      body: "Drinking moderate amounts spread evenly across the day lets your body absorb fluids comfortably without rushing. Listen to your thirst and avoid forcing extreme amounts in a single sitting.",
    },
  ];

  // ===== Internal State & Derived Cache =====
  let entries = [];
  let prefs = { ...DEFAULT_PREFS };
  let cups = DEFAULT_CUPS.map((c) => ({ ...c }));
  let selectedCupId = "water_standard";
  let reminderState = { nextDueTs: null, lastNotifiedTs: null, dismissedAtTs: null };

  let cacheVersion = 0;
  let derivedCache = new Map();
  const listeners = new Set();

  function invalidateCache() {
    cacheVersion += 1;
    derivedCache.clear();
  }

  function cached(key, computeFn) {
    const fullKey = `${cacheVersion}:${key}`;
    if (derivedCache.has(fullKey)) return derivedCache.get(fullKey);
    const val = computeFn();
    derivedCache.set(fullKey, val);
    return val;
  }

  // ===== Date & Time Helpers (Local-calendar safe, Asia/Kolkata 00:00 rollover) =====

  function getLocalDateKey(dateObj) {
    if (!(dateObj instanceof Date) || Number.isNaN(dateObj.getTime())) {
      dateObj = new Date();
    }
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, "0");
    const d = String(dateObj.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function parseDateKey(dateKey) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateKey || "").trim());
    if (!match) return null;
    const y = parseInt(match[1], 10);
    const m = parseInt(match[2], 10);
    const d = parseInt(match[3], 10);
    const dt = new Date(y, m - 1, d, 0, 0, 0, 0);
    if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) {
      return null;
    }
    return dt;
  }

  function shiftDateKey(dateKey, deltaDays) {
    const dt = parseDateKey(dateKey) || new Date();
    const shifted = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() + deltaDays, 0, 0, 0, 0);
    return getLocalDateKey(shifted);
  }

  function getLastNDaysKeys(days, anchorDateKey) {
    const keys = [];
    const base = anchorDateKey ? parseDateKey(anchorDateKey) : new Date();
    const end = base
      ? new Date(base.getFullYear(), base.getMonth(), base.getDate(), 0, 0, 0, 0)
      : new Date();
    end.setHours(0, 0, 0, 0);
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(end.getFullYear(), end.getMonth(), end.getDate() - i, 0, 0, 0, 0);
      keys.push(getLocalDateKey(d));
    }
    return keys;
  }

  function parseTimeHHMM(timeStr) {
    if (typeof timeStr !== "string") return null;
    const trimmed = timeStr.trim();
    const m24 = /^(\d{1,2}):(\d{2})$/.exec(trimmed);
    if (m24) {
      const h = parseInt(m24[1], 10);
      const m = parseInt(m24[2], 10);
      if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
        return {
          h,
          m,
          minutes: h * 60 + m,
          normalized: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`,
        };
      }
    }
    const m12 = /^(\d{1,2}):(\d{2})\s*(am|pm)$/i.exec(trimmed);
    if (m12) {
      let h = parseInt(m12[1], 10);
      const m = parseInt(m12[2], 10);
      const mer = m12[3].toLowerCase();
      if (h >= 1 && h <= 12 && m >= 0 && m <= 59) {
        if (mer === "pm" && h !== 12) h += 12;
        if (mer === "am" && h === 12) h = 0;
        return {
          h,
          m,
          minutes: h * 60 + m,
          normalized: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`,
        };
      }
    }
    return null;
  }

  function formatTimeFromTs(ts) {
    if (!Number.isFinite(ts)) return "--:--";
    const dt = new Date(ts);
    if (Number.isNaN(dt.getTime())) return "--:--";
    return `${String(dt.getHours()).padStart(2, "0")}:${String(dt.getMinutes()).padStart(2, "0")}`;
  }

  function buildTimestamp(dateKey, timeStr) {
    const base = parseDateKey(dateKey) || new Date();
    const parsedTime = parseTimeHHMM(timeStr);
    const h = parsedTime ? parsedTime.h : 12;
    const m = parsedTime ? parsedTime.m : 0;
    return new Date(base.getFullYear(), base.getMonth(), base.getDate(), h, m, 0, 0).getTime();
  }

  function formatShortDate(dateKey) {
    const dt = parseDateKey(dateKey);
    if (!dt) return dateKey || "--";
    const midday = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate(), 12, 0, 0);
    return midday.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  }

  function formatGroupDate(dateKey) {
    const dt = parseDateKey(dateKey);
    if (!dt) return dateKey || "Unknown Date";
    const todayKey = getLocalDateKey(new Date());
    const yesterdayKey = shiftDateKey(todayKey, -1);
    const midday = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate(), 12, 0, 0);
    const shortStr = midday.toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
    if (dateKey === todayKey) return `Today · ${shortStr}`;
    if (dateKey === yesterdayKey) return `Yesterday · ${shortStr}`;
    return shortStr;
  }

  function formatWeekday(dateKey) {
    const dt = parseDateKey(dateKey);
    if (!dt) return "-";
    const midday = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate(), 12, 0, 0);
    return midday.toLocaleDateString(undefined, { weekday: "short" });
  }

  function formatMonthYear(year, monthIndex) {
    const dt = new Date(year, monthIndex, 15, 12, 0, 0);
    return dt.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  }

  // ===== Unit Conversion (ALWAYS store ml, convert display/input only) =====

  function mlToFlOz(ml) {
    if (!Number.isFinite(ml)) return 0;
    return Math.round((ml / ML_PER_FLOZ) * 10) / 10;
  }

  function flOzToMl(oz) {
    if (!Number.isFinite(oz)) return 0;
    return Math.round(oz * ML_PER_FLOZ);
  }

  function formatVolume(ml, unitOverride) {
    const unit = unitOverride || prefs.unit || "ml";
    if (!Number.isFinite(ml)) return unit === "floz" ? "0 fl oz" : "0 ml";
    const safeMl = Math.max(0, Math.round(ml));
    if (unit === "floz") {
      const oz = mlToFlOz(safeMl);
      return `${oz % 1 === 0 ? oz.toFixed(0) : oz.toFixed(1)} fl oz`;
    }
    return `${safeMl} ml`;
  }

  function formatVolumeNumber(ml, unitOverride) {
    const unit = unitOverride || prefs.unit || "ml";
    if (!Number.isFinite(ml)) return "0";
    const safeMl = Math.max(0, Math.round(ml));
    if (unit === "floz") {
      const oz = mlToFlOz(safeMl);
      return oz % 1 === 0 ? oz.toFixed(0) : oz.toFixed(1);
    }
    return String(safeMl);
  }

  function formatProgressPair(currentMl, goalMl, unitOverride) {
    const unit = unitOverride || prefs.unit || "ml";
    const cur = formatVolumeNumber(currentMl, unit);
    const goal = formatVolumeNumber(goalMl, unit);
    const label = unit === "floz" ? "fl oz" : "ml";
    return `${cur} of ${goal} ${label}`;
  }

  function formatCompactVolume(ml, unitOverride) {
    const unit = unitOverride || prefs.unit || "ml";
    if (!Number.isFinite(ml) || ml <= 0) return "-";
    if (unit === "floz") {
      return `${Math.round(ml / ML_PER_FLOZ)}oz`;
    }
    if (ml >= 1000) {
      return `${(ml / 1000).toFixed(1)}L`;
    }
    return `${Math.round(ml)}`;
  }

  function unitLabel(unitOverride) {
    return (unitOverride || prefs.unit) === "floz" ? "fl oz" : "ml";
  }

  // ===== Hydration Factor & Goal Calculation =====

  function normalizeDrinkType(type) {
    if (!type || typeof type !== "string") return "Water";
    const clean = type.trim();
    if (Object.prototype.hasOwnProperty.call(HYDRATION_FACTORS, clean)) return clean;
    const lower = clean.toLowerCase();
    if (lower === "water") return "Water";
    if (lower === "tea") return "Tea";
    if (lower === "milk") return "Milk";
    if (lower === "juice") return "Juice";
    if (lower === "coffee") return "Coffee";
    if (lower === "cold drink" || lower === "soft drink" || lower === "soda") return "Cold Drink";
    return "Water";
  }

  function getHydrationFactor(drinkType) {
    const norm = normalizeDrinkType(drinkType);
    return HYDRATION_FACTORS[norm] || 1.0;
  }

  function getDrinkIcon(drinkType) {
    const norm = normalizeDrinkType(drinkType);
    return DRINK_ICONS[norm] || "💧";
  }

  function computeEffectiveMl(amountMl, drinkType) {
    const safeAmt = Number.isFinite(amountMl) && amountMl > 0 ? Math.round(amountMl) : 0;
    const factor = getHydrationFactor(drinkType);
    return Math.round(safeAmt * factor);
  }

  /**
   * Single editable Daily Goal Calculator formula:
   * - base = weightKg * 35 ml
   * - exercise: Active +500 ml, Light +250 ml, None +0 ml
   * - climate: Hot +500 ml, Normal +0 ml
   * - Rounded to nearest 50 ml, clamped between 1500 ml and 5000 ml.
   */
  function calculateDailyGoal(params) {
    const p = params || {};
    const weight = Number(p.weightKg);
    if (!Number.isFinite(weight) || weight <= 0) {
      return DEFAULT_GOAL_ML;
    }
    let total = weight * 35;
    if (p.exercise === "active") total += 500;
    else if (p.exercise === "light") total += 250;
    if (p.climate === "hot") total += 500;

    const rounded = Math.round(total / 50) * 50;
    return Math.max(MIN_GOAL_ML, Math.min(MAX_GOAL_ML, rounded));
  }

  function clampGoalMl(val) {
    const n = Number(val);
    if (!Number.isFinite(n) || n <= 0) return DEFAULT_GOAL_ML;
    return Math.max(MIN_GOAL_ML, Math.min(MAX_GOAL_ML, Math.round(n)));
  }

  // ===== Storage & Safe Legacy Migration =====

  function readJson(key) {
    try {
      const raw = global.localStorage.getItem(key);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  function writeJson(key, value) {
    try {
      global.localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      console.warn(`Could not save ${key}:`, err);
    }
  }

  function resolveLegacyDateKey(rawLog) {
    if (rawLog && typeof rawLog.dateKey === "string" && parseDateKey(rawLog.dateKey)) {
      return rawLog.dateKey;
    }
    if (rawLog && Number.isFinite(rawLog.ts) && rawLog.ts > 0) {
      return getLocalDateKey(new Date(rawLog.ts));
    }
    const hasValidId =
      rawLog &&
      typeof rawLog.id === "number" &&
      Number.isFinite(rawLog.id) &&
      rawLog.id > 1000000000000 &&
      rawLog.id < 4102444800000;

    if (rawLog && typeof rawLog.date === "string") {
      if (parseDateKey(rawLog.date)) return rawLog.date;
      if (hasValidId) {
        const idDt = new Date(rawLog.id);
        if (idDt.toLocaleDateString() === rawLog.date) {
          return getLocalDateKey(idDt);
        }
      }
      const slashMatch = /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/.exec(rawLog.date.trim());
      if (slashMatch) {
        const a = parseInt(slashMatch[1], 10);
        const b = parseInt(slashMatch[2], 10);
        const y = parseInt(slashMatch[3], 10);
        let month;
        let day;
        if (a > 12) {
          day = a;
          month = b;
        } else if (b > 12) {
          month = a;
          day = b;
        } else {
          let matchedId = false;
          if (hasValidId) {
            const idDt = new Date(rawLog.id);
            const idM = idDt.getMonth() + 1;
            const idD = idDt.getDate();
            if (idDt.getFullYear() === y && ((idM === a && idD === b) || (idM === b && idD === a))) {
              month = idM;
              day = idD;
              matchedId = true;
            }
          }
          if (!matchedId) {
            const sample = new Date(2000, 0, 25).toLocaleDateString();
            if (sample.startsWith("25")) {
              day = a;
              month = b;
            } else {
              month = a;
              day = b;
            }
          }
        }
        const k = `${y}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
        if (parseDateKey(k)) return k;
      }
      const nativeParsed = new Date(rawLog.date);
      if (!Number.isNaN(nativeParsed.getTime())) {
        return getLocalDateKey(nativeParsed);
      }
    }
    if (hasValidId) return getLocalDateKey(new Date(rawLog.id));
    return getLocalDateKey(new Date());
  }

  function normalizeEntry(raw, idx, seenIds, isLegacyMigration) {
    const obj = raw && typeof raw === "object" ? raw : {};
    let id = obj.id;
    if (id === undefined || id === null || id === "" || seenIds.has(String(id))) {
      id = `${Date.now()}_${idx}_${Math.floor(Math.random() * 1000)}`;
    }
    seenIds.add(String(id));

    const amountCandidate = Number(
      obj.amountMl !== undefined ? obj.amountMl : obj.rawAmount !== undefined ? obj.rawAmount : obj.hydration
    );
    const amountMl = Number.isFinite(amountCandidate) && amountCandidate > 0 ? Math.round(amountCandidate) : 0;
    if (amountMl <= 0) return null;

    // Legacy entries safely migrate as "Water" with their saved amount
    const drinkType = isLegacyMigration ? "Water" : normalizeDrinkType(obj.drinkType || obj.type);
    const factor = getHydrationFactor(drinkType);
    const effectiveMl = Math.round(amountMl * factor);

    const dateKey = resolveLegacyDateKey(obj);
    const parsedTime = parseTimeHHMM(obj.time);
    let ts = Number(obj.ts);
    if (!Number.isFinite(ts) || ts <= 0) {
      if (typeof obj.id === "number" && obj.id > 1000000000000 && obj.id < 4102444800000 && !parsedTime) {
        ts = obj.id;
      } else {
        ts = buildTimestamp(dateKey, parsedTime ? parsedTime.normalized : "12:00");
      }
    }
    const time = parsedTime ? parsedTime.normalized : formatTimeFromTs(ts);

    return {
      id: String(id),
      ts,
      dateKey: getLocalDateKey(new Date(ts)),
      time,
      drinkType,
      cupName: typeof obj.cupName === "string" && obj.cupName.trim() ? obj.cupName.trim() : drinkType,
      icon: getDrinkIcon(drinkType),
      amountMl,
      factor,
      effectiveMl,
    };
  }

  function loadAndMigrate() {
    // Load preferences
    const savedPrefs = readJson(PREFS_KEY);
    prefs = { ...DEFAULT_PREFS, ...(savedPrefs && typeof savedPrefs === "object" ? savedPrefs : {}) };
    prefs.goalMl = clampGoalMl(prefs.goalMl);
    prefs.unit = prefs.unit === "floz" ? "floz" : "ml";
    if (![30, 45, 60, 90, 120].includes(Number(prefs.intervalMin))) prefs.intervalMin = 60;
    else prefs.intervalMin = Number(prefs.intervalMin);

    // Load cups
    const savedCups = readJson(CUPS_KEY);
    if (Array.isArray(savedCups) && savedCups.length > 0) {
      cups = savedCups
        .filter((c) => c && typeof c === "object" && Number(c.amountMl) > 0)
        .map((c, idx) => {
          const dt = normalizeDrinkType(c.drinkType);
          return {
            id: String(c.id || `cup_${idx}`),
            name: String(c.name || dt).trim().slice(0, 32),
            drinkType: dt,
            amountMl: Math.max(10, Math.min(2000, Math.round(Number(c.amountMl)))),
            icon: getDrinkIcon(dt),
            custom: Boolean(c.custom),
          };
        });
      if (cups.length === 0) cups = DEFAULT_CUPS.map((c) => ({ ...c }));
    } else {
      cups = DEFAULT_CUPS.map((c) => ({ ...c }));
    }

    // Selected cup
    const savedSelected = global.localStorage.getItem(SELECTED_CUP_KEY);
    if (savedSelected && cups.some((c) => c.id === savedSelected)) {
      selectedCupId = savedSelected;
    } else {
      selectedCupId = cups[1]?.id || cups[0]?.id || "water_standard";
    }

    // Reminder state
    const savedRem = readJson(REMINDER_STATE_KEY);
    if (savedRem && typeof savedRem === "object") {
      reminderState = {
        nextDueTs: Number.isFinite(savedRem.nextDueTs) ? savedRem.nextDueTs : null,
        lastNotifiedTs: Number.isFinite(savedRem.lastNotifiedTs) ? savedRem.lastNotifiedTs : null,
        dismissedAtTs: Number.isFinite(savedRem.dismissedAtTs) ? savedRem.dismissedAtTs : null,
      };
    }

    // Entries & Safe Legacy Migration (never deletes or mutates legacy key)
    const savedEntries = readJson(ENTRIES_KEY);
    const alreadyMigrated = global.localStorage.getItem(MIGRATED_KEY) === "1";

    if (Array.isArray(savedEntries)) {
      entries = savedEntries;
    } else if (!alreadyMigrated) {
      const legacy = readJson(LEGACY_STORAGE_KEY);
      if (legacy && typeof legacy === "object") {
        if (Number.isFinite(Number(legacy.goal)) && Number(legacy.goal) > 0 && !savedPrefs) {
          prefs.goalMl = clampGoalMl(legacy.goal);
        }
        const legacyLogs = Array.isArray(legacy.logs) ? legacy.logs : [];
        const seen = new Set();
        entries = legacyLogs
          .map((item, idx) => normalizeEntry(item, idx, seen, true))
          .filter(Boolean);
        writeJson(ENTRIES_KEY, entries);
        writeJson(PREFS_KEY, prefs);
        try {
          global.localStorage.setItem(MIGRATED_KEY, "1");
        } catch {
          // ignore storage quota errors
        }
      } else {
        entries = [];
      }
    } else {
      entries = [];
    }

    recalculateAll(entries, { silent: true });
  }

  /**
   * Normalizes all entries, recalculates effectiveMl & sorted order, persists,
   * invalidates derived cache, and notifies UI subscribers.
   */
  function recalculateAll(sourceEntries, options) {
    const opts = options || {};
    const list = Array.isArray(sourceEntries) ? sourceEntries : entries;
    const seenIds = new Set();

    entries = list
      .map((item, idx) => normalizeEntry(item, idx, seenIds, false))
      .filter(Boolean)
      .sort((a, b) => b.ts - a.ts);

    writeJson(ENTRIES_KEY, entries);
    writeJson(PREFS_KEY, prefs);
    writeJson(CUPS_KEY, cups);
    try {
      global.localStorage.setItem(SELECTED_CUP_KEY, selectedCupId);
      global.localStorage.setItem(MIGRATED_KEY, "1");
    } catch {
      // ignore
    }

    invalidateCache();
    if (!opts.silent) notifyListeners();
    return entries;
  }

  function notifyListeners() {
    listeners.forEach((fn) => {
      try {
        fn();
      } catch (err) {
        console.error("Water listener error:", err);
      }
    });
  }

  function subscribe(fn) {
    if (typeof fn === "function") {
      listeners.add(fn);
      return () => listeners.delete(fn);
    }
    return () => {};
  }

  // ===== CRUD: Entries, Cups, Preferences =====

  function getEntries() {
    return entries;
  }

  function getEntryById(id) {
    return entries.find((e) => String(e.id) === String(id)) || null;
  }

  function getPrefs() {
    return { ...prefs };
  }

  function updatePrefs(patch) {
    if (!patch || typeof patch !== "object") return getPrefs();
    const prevReminders = prefs.remindersEnabled;
    const prevInterval = prefs.intervalMin;
    prefs = { ...prefs, ...patch };
    prefs.goalMl = clampGoalMl(prefs.goalMl);
    prefs.unit = prefs.unit === "floz" ? "floz" : "ml";
    if (![30, 45, 60, 90, 120].includes(Number(prefs.intervalMin))) {
      prefs.intervalMin = 60;
    } else {
      prefs.intervalMin = Number(prefs.intervalMin);
    }
    const w = Number(prefs.weightKg);
    if (!Number.isFinite(w) || w < 20 || w > 250) prefs.weightKg = 65;

    writeJson(PREFS_KEY, prefs);

    if (prefs.remindersEnabled && (!prevReminders || prevInterval !== prefs.intervalMin || !reminderState.nextDueTs)) {
      scheduleNextReminder(Date.now());
    } else if (!prefs.remindersEnabled) {
      reminderState.nextDueTs = null;
      writeJson(REMINDER_STATE_KEY, reminderState);
    }

    invalidateCache();
    notifyListeners();
    return getPrefs();
  }

  function getCups() {
    return cups.map((c) => ({ ...c }));
  }

  function getSelectedCup() {
    return cups.find((c) => c.id === selectedCupId) || cups[0];
  }

  function selectCup(cupId) {
    if (cups.some((c) => c.id === cupId)) {
      selectedCupId = cupId;
      try {
        global.localStorage.setItem(SELECTED_CUP_KEY, selectedCupId);
      } catch {
        // ignore
      }
      notifyListeners();
    }
    return getSelectedCup();
  }

  function updateCupAmount(cupId, amountMl) {
    const safeAmt = Math.round(Number(amountMl));
    if (!Number.isFinite(safeAmt) || safeAmt < 10 || safeAmt > 2000) return null;
    const cup = cups.find((c) => c.id === cupId);
    if (!cup) return null;
    cup.amountMl = safeAmt;
    writeJson(CUPS_KEY, cups);
    notifyListeners();
    return { ...cup };
  }

  function addCustomCup({ name, amountMl, drinkType }) {
    const cleanName = String(name || "").trim().slice(0, 32);
    const safeAmt = Math.round(Number(amountMl));
    if (!cleanName || !Number.isFinite(safeAmt) || safeAmt < 10 || safeAmt > 2000) {
      return null;
    }
    const dt = normalizeDrinkType(drinkType || "Water");
    const newCup = {
      id: `custom_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      name: cleanName,
      drinkType: dt,
      amountMl: safeAmt,
      icon: getDrinkIcon(dt),
      custom: true,
    };
    cups.push(newCup);
    selectedCupId = newCup.id;
    writeJson(CUPS_KEY, cups);
    try {
      global.localStorage.setItem(SELECTED_CUP_KEY, selectedCupId);
    } catch {
      // ignore
    }
    notifyListeners();
    return { ...newCup };
  }

  function deleteCustomCup(cupId) {
    const target = cups.find((c) => c.id === cupId && c.custom);
    if (!target) return false;
    cups = cups.filter((c) => c.id !== cupId);
    if (selectedCupId === cupId) {
      selectedCupId = cups[1]?.id || cups[0]?.id || "water_standard";
    }
    writeJson(CUPS_KEY, cups);
    try {
      global.localStorage.setItem(SELECTED_CUP_KEY, selectedCupId);
    } catch {
      // ignore
    }
    notifyListeners();
    return true;
  }

  function addEntry({ amountMl, drinkType, cupName, ts }) {
    const safeAmt = Math.round(Number(amountMl));
    if (!Number.isFinite(safeAmt) || safeAmt <= 0 || safeAmt > 5000) return null;
    const nowTs = Number.isFinite(ts) && ts > 0 ? ts : Date.now();
    const normType = normalizeDrinkType(drinkType);
    const factor = getHydrationFactor(normType);
    const effectiveMl = Math.round(safeAmt * factor);
    const id = `${nowTs}_${Math.floor(Math.random() * 10000)}`;

    const newEntry = {
      id,
      ts: nowTs,
      dateKey: getLocalDateKey(new Date(nowTs)),
      time: formatTimeFromTs(nowTs),
      drinkType: normType,
      cupName: String(cupName || normType).trim() || normType,
      icon: getDrinkIcon(normType),
      amountMl: safeAmt,
      factor,
      effectiveMl,
    };

    entries.push(newEntry);

    // Smart skip: push next reminder forward after drinking
    if (prefs.remindersEnabled && prefs.smartSkip) {
      scheduleNextReminder(nowTs);
    }

    recalculateAll(entries);
    return getEntryById(id);
  }

  function updateEntry(id, { amountMl, time, dateKey, drinkType }) {
    const target = getEntryById(id);
    if (!target) return null;

    const safeAmt = Math.round(Number(amountMl));
    if (!Number.isFinite(safeAmt) || safeAmt <= 0 || safeAmt > 5000) return null;

    const targetDate = parseDateKey(dateKey) ? dateKey : target.dateKey;
    const parsedTime = parseTimeHHMM(time) || parseTimeHHMM(target.time);
    const normTime = parsedTime ? parsedTime.normalized : target.time;
    const normType = drinkType ? normalizeDrinkType(drinkType) : target.drinkType;
    const factor = getHydrationFactor(normType);

    target.amountMl = safeAmt;
    target.drinkType = normType;
    target.icon = getDrinkIcon(normType);
    target.factor = factor;
    target.effectiveMl = Math.round(safeAmt * factor);
    target.dateKey = targetDate;
    target.time = normTime;
    target.ts = buildTimestamp(targetDate, normTime);

    recalculateAll(entries);
    return getEntryById(target.id);
  }

  function deleteEntry(id) {
    const before = entries.length;
    entries = entries.filter((e) => String(e.id) !== String(id));
    if (entries.length !== before) {
      recalculateAll(entries);
      return true;
    }
    return false;
  }

  /**
   * Danger Zone reset: clears ONLY localStorage keys starting with "water_".
   * Never touches any other tracker or common Settings keys.
   */
  function resetAllWaterData() {
    try {
      const keysToRemove = [];
      for (let i = 0; i < global.localStorage.length; i++) {
        const k = global.localStorage.key(i);
        if (k && k.startsWith("water_")) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach((k) => global.localStorage.removeItem(k));
    } catch (err) {
      console.warn("Could not clear water keys:", err);
    }

    entries = [];
    prefs = { ...DEFAULT_PREFS };
    cups = DEFAULT_CUPS.map((c) => ({ ...c }));
    selectedCupId = "water_standard";
    reminderState = { nextDueTs: null, lastNotifiedTs: null, dismissedAtTs: null };
    invalidateCache();
    notifyListeners();
  }

  // ===== Timestamp-Based Reminder Scheduler =====

  function isTimeInWindow(minutes, startMin, endMin) {
    if (startMin === endMin) return true;
    if (startMin < endMin) {
      return minutes >= startMin && minutes < endMin;
    }
    // Crosses midnight (e.g. 22:30 -> 07:00)
    return minutes >= startMin || minutes < endMin;
  }

  function isQuietNow(ts) {
    if (!prefs.muteNight) return false;
    const qStart = parseTimeHHMM(prefs.quietStart);
    const qEnd = parseTimeHHMM(prefs.quietEnd);
    if (!qStart || !qEnd) return false;
    const dt = new Date(ts);
    const mins = dt.getHours() * 60 + dt.getMinutes();
    return isTimeInWindow(mins, qStart.minutes, qEnd.minutes);
  }

  function isWithinActiveHours(ts) {
    const aStart = parseTimeHHMM(prefs.startTime);
    const aEnd = parseTimeHHMM(prefs.endTime);
    if (!aStart || !aEnd) return true;
    const dt = new Date(ts);
    const mins = dt.getHours() * 60 + dt.getMinutes();
    return isTimeInWindow(mins, aStart.minutes, aEnd.minutes);
  }

  function computeNextAllowedTimestamp(fromTs) {
    const intervalMs = Math.max(15, Number(prefs.intervalMin) || 60) * 60000;
    let candidate = fromTs + intervalMs;

    // Step forward cleanly if candidate lands outside active hours or inside quiet hours
    for (let guard = 0; guard < 48; guard++) {
      if (isWithinActiveHours(candidate) && !isQuietNow(candidate)) {
        return candidate;
      }
      const dt = new Date(candidate);
      const aStart = parseTimeHHMM(prefs.startTime) || { h: 8, m: 0, minutes: 480 };
      const qEnd = parseTimeHHMM(prefs.quietEnd) || { h: 7, m: 0, minutes: 420 };
      const mins = dt.getHours() * 60 + dt.getMinutes();

      if (prefs.muteNight && isQuietNow(candidate)) {
        const nextWake = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate(), qEnd.h, qEnd.m, 0, 0);
        if (nextWake.getTime() <= candidate) {
          nextWake.setDate(nextWake.getDate() + 1);
        }
        candidate = nextWake.getTime();
      } else if (!isWithinActiveHours(candidate)) {
        const nextStart = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate(), aStart.h, aStart.m, 0, 0);
        if (mins >= aStart.minutes || nextStart.getTime() <= candidate) {
          nextStart.setDate(nextStart.getDate() + 1);
        }
        candidate = nextStart.getTime();
      } else {
        candidate += 30 * 60000;
      }
    }
    return candidate;
  }

  function scheduleNextReminder(baseTs) {
    if (!prefs.remindersEnabled) {
      reminderState.nextDueTs = null;
      writeJson(REMINDER_STATE_KEY, reminderState);
      return null;
    }
    const nextTs = computeNextAllowedTimestamp(Number.isFinite(baseTs) ? baseTs : Date.now());
    reminderState.nextDueTs = nextTs;
    writeJson(REMINDER_STATE_KEY, reminderState);
    return nextTs;
  }

  function snoozeReminder(minutes) {
    const delayMs = Math.max(5, Number(minutes) || 15) * 60000;
    const now = Date.now();
    reminderState.dismissedAtTs = now;
    reminderState.nextDueTs = now + delayMs;
    writeJson(REMINDER_STATE_KEY, reminderState);
    return reminderState.nextDueTs;
  }

  function markReminderNotified(nowTs) {
    reminderState.lastNotifiedTs = nowTs || Date.now();
    writeJson(REMINDER_STATE_KEY, reminderState);
  }

  function getReminderStatus(nowTs) {
    const now = Number.isFinite(nowTs) ? nowTs : Date.now();
    if (!prefs.remindersEnabled) {
      return { enabled: false, isDue: false, isQuiet: false, nextLabel: "Off", nextDueTs: null };
    }
    if (!reminderState.nextDueTs) {
      scheduleNextReminder(now);
    }
    const quiet = isQuietNow(now);
    const active = isWithinActiveHours(now);
    const isDue =
      active &&
      !quiet &&
      Number.isFinite(reminderState.nextDueTs) &&
      now >= reminderState.nextDueTs;

    const shouldNotifySystem =
      isDue &&
      (!Number.isFinite(reminderState.lastNotifiedTs) ||
        reminderState.lastNotifiedTs < reminderState.nextDueTs);

    let nextLabel = formatTimeFromTs(reminderState.nextDueTs);
    if (quiet) nextLabel = "Quiet";
    else if (isDue) nextLabel = "Now";

    return {
      enabled: true,
      isDue,
      shouldNotifySystem,
      isQuiet: quiet,
      isActiveWindow: active,
      nextDueTs: reminderState.nextDueTs,
      nextLabel,
    };
  }

  // ===== Cached Derived Aggregations =====

  function getDailyMap() {
    return cached("dailyMap", () => {
      const map = new Map();
      for (let i = 0; i < entries.length; i++) {
        const e = entries[i];
        if (!e.dateKey) continue;
        if (!map.has(e.dateKey)) {
          map.set(e.dateKey, {
            dateKey: e.dateKey,
            effectiveMl: 0,
            actualMl: 0,
            entries: [],
          });
        }
        const b = map.get(e.dateKey);
        b.effectiveMl += e.effectiveMl;
        b.actualMl += e.amountMl;
        b.entries.push(e);
      }
      return map;
    });
  }

  function getTodaySummary(todayDateKey) {
    const todayKey = todayDateKey || getLocalDateKey(new Date());
    return cached(`today:${todayKey}`, () => {
      const dailyMap = getDailyMap();
      const bucket = dailyMap.get(todayKey);
      const goalMl = prefs.goalMl;
      const effectiveMl = bucket ? bucket.effectiveMl : 0;
      const actualMl = bucket ? bucket.actualMl : 0;
      const pct = goalMl > 0 ? Math.round((effectiveMl / goalMl) * 100) : 0;
      const todayEntries = bucket ? [...bucket.entries].sort((a, b) => b.ts - a.ts) : [];
      return {
        dateKey: todayKey,
        effectiveMl,
        actualMl,
        goalMl,
        percentage: pct,
        goalReached: effectiveMl >= goalMl && goalMl > 0,
        entries: todayEntries,
      };
    });
  }

  function getStreak(todayDateKey) {
    const todayKey = todayDateKey || getLocalDateKey(new Date());
    return cached(`streak:${todayKey}`, () => {
      const dailyMap = getDailyMap();
      const goalMl = prefs.goalMl;
      if (goalMl <= 0) return 0;

      const todayHit = (dailyMap.get(todayKey)?.effectiveMl || 0) >= goalMl;
      let cursor = todayHit ? todayKey : shiftDateKey(todayKey, -1);
      let streak = 0;

      for (let guard = 0; guard < 1000; guard++) {
        const val = dailyMap.get(cursor)?.effectiveMl || 0;
        if (val >= goalMl) {
          streak += 1;
          cursor = shiftDateKey(cursor, -1);
        } else {
          break;
        }
      }
      return streak;
    });
  }

  function getSevenDayAverage(todayDateKey) {
    const todayKey = todayDateKey || getLocalDateKey(new Date());
    return cached(`avg7:${todayKey}`, () => {
      const dailyMap = getDailyMap();
      const keys = getLastNDaysKeys(7, todayKey);
      let total = 0;
      let loggedDays = 0;
      for (let i = 0; i < keys.length; i++) {
        const b = dailyMap.get(keys[i]);
        if (b && b.effectiveMl > 0) {
          total += b.effectiveMl;
          loggedDays += 1;
        }
      }
      return {
        loggedDays,
        totalMl: total,
        dailyAvgMl: loggedDays > 0 ? Math.round(total / loggedDays) : 0,
      };
    });
  }

  /**
   * Computes History tab summary + chart buckets for Day | Week | Month.
   */
  function computeHistoryPeriod(mode, anchorDateKey) {
    const safeMode = mode === "day" || mode === "month" ? mode : "week";
    const todayKey = getLocalDateKey(new Date());
    const anchor = parseDateKey(anchorDateKey) ? anchorDateKey : todayKey;

    return cached(`hist:${safeMode}:${anchor}`, () => {
      const dailyMap = getDailyMap();
      const goalMl = prefs.goalMl;
      const anchorDt = parseDateKey(anchor);

      let periodTitle = "";
      let totalMl = 0;
      let dailyAvgMl = 0;
      let goalReachedDays = 0;
      let totalDaysInPeriod = 1;
      let buckets = [];

      if (safeMode === "day") {
        periodTitle = formatGroupDate(anchor);
        const dayBucket = dailyMap.get(anchor);
        const dayEntries = dayBucket ? dayBucket.entries : [];
        totalMl = dayBucket ? dayBucket.effectiveMl : 0;
        dailyAvgMl = totalMl;
        goalReachedDays = totalMl >= goalMl ? 1 : 0;
        totalDaysInPeriod = 1;

        // 24 hourly buckets (0..23)
        const hourly = new Array(24).fill(0);
        for (let i = 0; i < dayEntries.length; i++) {
          const dt = new Date(dayEntries[i].ts);
          const h = dt.getHours();
          if (h >= 0 && h < 24) hourly[h] += dayEntries[i].effectiveMl;
        }
        buckets = hourly.map((val, hour) => ({
          key: String(hour),
          label: `${String(hour).padStart(2, "0")}`,
          valueMl: val,
          hasData: val > 0,
          tooltip: `${String(hour).padStart(2, "0")}:00 – ${formatVolume(val)}`,
        }));
      } else if (safeMode === "week") {
        const keys = getLastNDaysKeys(7, anchor);
        periodTitle = `${formatShortDate(keys[0])} – ${formatShortDate(keys[keys.length - 1])}`;
        totalDaysInPeriod = 7;

        let loggedDays = 0;
        buckets = keys.map((k) => {
          const val = dailyMap.get(k)?.effectiveMl || 0;
          if (val > 0) {
            totalMl += val;
            loggedDays += 1;
          }
          if (val >= goalMl) goalReachedDays += 1;
          return {
            key: k,
            label: formatWeekday(k),
            valueMl: val,
            hasData: val > 0,
            tooltip: `${formatShortDate(k)}: ${formatVolume(val)}`,
          };
        });
        dailyAvgMl = loggedDays > 0 ? Math.round(totalMl / loggedDays) : 0;
      } else {
        // Month: daily points for line/area chart
        const year = anchorDt.getFullYear();
        const month = anchorDt.getMonth();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const prefix = `${year}-${String(month + 1).padStart(2, "0")}-`;
        periodTitle = formatMonthYear(year, month);
        totalDaysInPeriod = daysInMonth;

        let loggedDays = 0;
        for (let d = 1; d <= daysInMonth; d++) {
          const k = `${prefix}${String(d).padStart(2, "0")}`;
          const val = dailyMap.get(k)?.effectiveMl || 0;
          if (val > 0) {
            totalMl += val;
            loggedDays += 1;
          }
          if (val >= goalMl) goalReachedDays += 1;
          buckets.push({
            key: k,
            label: String(d),
            valueMl: val,
            hasData: val > 0,
            tooltip: `${formatShortDate(k)}: ${formatVolume(val)}`,
          });
        }
        dailyAvgMl = loggedDays > 0 ? Math.round(totalMl / loggedDays) : 0;
      }

      return {
        mode: safeMode,
        anchorKey: anchor,
        periodTitle,
        goalMl,
        summary: {
          dailyAvgMl,
          totalMl,
          goalReachedDays,
          totalDaysInPeriod,
        },
        buckets,
      };
    });
  }

  /**
   * Monthly Calendar View (Monday-first grid) colored by % of goal:
   * 0 (empty), under 50 (low), 50-99 (mid), 100+ (full).
   */
  function computeMonthCalendar(year, monthIndex) {
    return cached(`cal:${year}-${monthIndex}`, () => {
      const dailyMap = getDailyMap();
      const todayKey = getLocalDateKey(new Date());
      const goalMl = prefs.goalMl;
      const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
      const firstSun0 = new Date(year, monthIndex, 1).getDay();
      const leadingBlanks = (firstSun0 + 6) % 7;
      const prefix = `${year}-${String(monthIndex + 1).padStart(2, "0")}-`;

      const days = [];
      for (let d = 1; d <= daysInMonth; d++) {
        const dateKey = `${prefix}${String(d).padStart(2, "0")}`;
        const bucket = dailyMap.get(dateKey);
        const eff = bucket ? bucket.effectiveMl : 0;
        const pct = goalMl > 0 ? Math.round((eff / goalMl) * 100) : 0;
        let band = "zero";
        if (eff > 0) {
          if (pct >= 100) band = "full";
          else if (pct >= 50) band = "mid";
          else band = "low";
        }
        days.push({
          dateKey,
          dayNum: d,
          isToday: dateKey === todayKey,
          effectiveMl: eff,
          actualMl: bucket ? bucket.actualMl : 0,
          percentage: pct,
          band,
          entries: bucket ? [...bucket.entries].sort((a, b) => b.ts - a.ts) : [],
        });
      }

      return {
        year,
        monthIndex,
        monthLabel: formatMonthYear(year, monthIndex),
        leadingBlanks,
        days,
      };
    });
  }

  /**
   * Weekly Insights & One Data-Backed Tip.
   */
  function computeInsights(todayDateKey) {
    const todayKey = todayDateKey || getLocalDateKey(new Date());
    return cached(`insights:${todayKey}`, () => {
      const dailyMap = getDailyMap();
      const keys7 = getLastNDaysKeys(7, todayKey);
      const keySet7 = new Set(keys7);
      const goalMl = prefs.goalMl;

      let bestDay = null;
      let totalEffective7 = 0;
      let loggedDays7 = 0;

      keys7.forEach((k) => {
        const b = dailyMap.get(k);
        if (b && b.effectiveMl > 0) {
          totalEffective7 += b.effectiveMl;
          loggedDays7 += 1;
          if (!bestDay || b.effectiveMl > bestDay.effectiveMl) {
            bestDay = { dateKey: k, effectiveMl: b.effectiveMl };
          }
        }
      });

      const weekEntries = entries.filter((e) => keySet7.has(e.dateKey));
      const avgPctOfGoal =
        loggedDays7 > 0 && goalMl > 0
          ? Math.round((totalEffective7 / loggedDays7 / goalMl) * 100)
          : null;

      // Most used drink
      const drinkCounts = new Map();
      let morningMl = 0;
      let totalActual7 = 0;
      let lowFactorMl = 0;
      const slotCounts = {
        Morning: 0,   // 05:00 - 11:59
        Afternoon: 0, // 12:00 - 16:59
        Evening: 0,   // 17:00 - 20:59
        Night: 0,     // 21:00 - 04:59
      };

      weekEntries.forEach((e) => {
        drinkCounts.set(e.drinkType, (drinkCounts.get(e.drinkType) || 0) + 1);
        totalActual7 += e.amountMl;
        if (e.factor <= 0.8) lowFactorMl += e.amountMl;

        const h = new Date(e.ts).getHours();
        if (h >= 5 && h < 12) {
          slotCounts.Morning += e.amountMl;
          morningMl += e.amountMl;
        } else if (h >= 12 && h < 17) {
          slotCounts.Afternoon += e.amountMl;
        } else if (h >= 17 && h < 21) {
          slotCounts.Evening += e.amountMl;
        } else {
          slotCounts.Night += e.amountMl;
        }
      });

      let mostUsedDrink = null;
      drinkCounts.forEach((count, drinkType) => {
        if (!mostUsedDrink || count > mostUsedDrink.count) {
          mostUsedDrink = { drinkType, count, icon: getDrinkIcon(drinkType) };
        }
      });

      let usualTime = null;
      let maxSlotVal = 0;
      Object.keys(slotCounts).forEach((slot) => {
        if (slotCounts[slot] > maxSlotVal) {
          maxSlotVal = slotCounts[slot];
          usualTime = slot;
        }
      });

      // One rule-based tip supported strictly by user data
      const streak = getStreak(todayKey);
      let tip = null;

      if (streak >= 3) {
        tip = {
          title: `Streak of ${streak} days — keep going`,
          detail: `You have hit your daily hydration goal ${streak} days in a row.`,
          tone: "success",
        };
      } else if (loggedDays7 >= 3 && totalActual7 > 0 && morningMl / totalActual7 < 0.2) {
        tip = {
          title: "You drink little before noon",
          detail: "Try logging a glass of water right after waking up to build early momentum.",
          tone: "warning",
        };
      } else if (loggedDays7 >= 3 && totalActual7 > 0 && lowFactorMl / totalActual7 > 0.35) {
        tip = {
          title: "Swap one drink for plain water",
          detail: "Over a third of your recent intake came from lower-hydration drinks like coffee or cold drinks.",
          tone: "info",
        };
      } else if (loggedDays7 >= 3 && avgPctOfGoal !== null && avgPctOfGoal < 75) {
        tip = {
          title: "Build a steady sipping cue",
          detail: `You averaged ${avgPctOfGoal}% of your daily goal this week. Try pairing a glass with each meal.`,
          tone: "warning",
        };
      } else if (loggedDays7 >= 3 && avgPctOfGoal !== null && avgPctOfGoal >= 95) {
        tip = {
          title: "Consistent hydration pace",
          detail: `You averaged ${avgPctOfGoal}% of your target across ${loggedDays7} logged days this week.`,
          tone: "success",
        };
      }

      return {
        loggedDays7,
        bestDay,
        avgPctOfGoal,
        mostUsedDrink,
        usualTime,
        streak,
        tip,
      };
    });
  }

  // Initialize safely on load
  loadAndMigrate();

  const WaterEngine = {
    LEGACY_STORAGE_KEY,
    ENTRIES_KEY,
    PREFS_KEY,
    CUPS_KEY,
    SELECTED_CUP_KEY,
    REMINDER_STATE_KEY,
    MIGRATED_KEY,
    HYDRATION_FACTORS,
    DRINK_ICONS,
    WATER_FACTS,
    MIN_GOAL_ML,
    MAX_GOAL_ML,
    DEFAULT_GOAL_ML,

    // Date & unit helpers
    getLocalDateKey,
    parseDateKey,
    shiftDateKey,
    getLastNDaysKeys,
    parseTimeHHMM,
    formatTimeFromTs,
    formatShortDate,
    formatGroupDate,
    formatWeekday,
    formatMonthYear,
    mlToFlOz,
    flOzToMl,
    formatVolume,
    formatVolumeNumber,
    formatProgressPair,
    formatCompactVolume,
    unitLabel,

    // Formulas
    normalizeDrinkType,
    getHydrationFactor,
    getDrinkIcon,
    computeEffectiveMl,
    calculateDailyGoal,
    clampGoalMl,

    // Data lifecycle
    getEntries,
    getEntryById,
    getPrefs,
    updatePrefs,
    getCups,
    getSelectedCup,
    selectCup,
    updateCupAmount,
    addCustomCup,
    deleteCustomCup,
    addEntry,
    updateEntry,
    deleteEntry,
    recalculateAll,
    resetAllWaterData,
    subscribe,

    // Reminders
    isQuietNow,
    isWithinActiveHours,
    scheduleNextReminder,
    snoozeReminder,
    markReminderNotified,
    getReminderStatus,

    // Cached analytics
    getTodaySummary,
    getStreak,
    getSevenDayAverage,
    computeHistoryPeriod,
    computeMonthCalendar,
    computeInsights,
  };

  global.WaterEngine = WaterEngine;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = WaterEngine;
  }
})(typeof window !== "undefined" ? window : globalThis);
