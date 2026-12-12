/**
 * MeShine Step Tracker Engine (stepEngine.js)
 *
 * All calculations, cached derived analytics, BMI, History aggregations
 * (Day/Week/Month/Year), Streaks & Combos, Awards, Weight Tracking,
 * Preferences, Widget Preview data, and shared recalculateAll() live here.
 *
 * Strictly layered on top of locked stepSource.js:
 * - Native totals (step_native_days / step_native_hourly) are READ-ONLY here.
 * - Manual edits/deletes modify ONLY step_manual_days / step_manual_log.
 * - All new keys use the "step_" prefix. Existing "step_"/"steps_" data preserved.
 * - Zero external dependencies. Asia/Kolkata (+05:30) safe.
 */
(function (global) {
  "use strict";

  const IST_TZ = "Asia/Kolkata";
  const DEFAULT_GOAL = 10000;
  const MIN_GOAL = 1000;
  const MAX_GOAL = 100000;
  const GOAL_SLIDER_STEP = 500;
  const GOAL_PRESETS = [5000, 8000, 10000, 15000, 20000, 30000, 50000, 100000];
  const FALLBACK_STRIDE_CM = 70;
  const FALLBACK_HEIGHT_CM = 170;
  const FALLBACK_WEIGHT_KG = 60;
  const KM_TO_MI = 0.621371;

  const KEY_NATIVE_DAYS = "step_native_days";
  const KEY_NATIVE_HOURLY = "step_native_hourly";
  const KEY_MANUAL_DAYS = "step_manual_days";
  const KEY_MANUAL_LOG = "step_manual_log";
  const KEY_MANUAL_ENTRIES = "step_manual_entries";
  const KEY_PREFS = "step_prefs";
  const KEY_WEIGHT_LOG = "step_weight_log";
  const KEY_REMINDER_DISMISSED = "step_dismissed_reminder_date";
  const KEY_GOAL_CELEBRATED = "step_goal_celebrated_date";
  const KEY_GOAL_USER_SET = "step_goal_user_set";
  const KEY_GOAL_HISTORY = "step_goal_history";

  const DAILY_BADGE_TARGETS = [
    { id: "d3k", target: 3000, label: "3K", title: "First Stride" },
    { id: "d7k", target: 7000, label: "7K", title: "Steady Mover" },
    { id: "d10k", target: 10000, label: "10K", title: "Daily Finisher" },
    { id: "d15k", target: 15000, label: "15K", title: "Trail Blazer" },
    { id: "d20k", target: 20000, label: "20K", title: "Ultra Walker" },
  ];

  const COMBO_BADGE_TARGETS = [
    { id: "c1", target: 1, label: "1d", title: "Day One" },
    { id: "c3", target: 3, label: "3d", title: "3-Day Spark" },
    { id: "c7", target: 7, label: "7d", title: "Week Warrior" },
    { id: "c14", target: 14, label: "14d", title: "Fortnight Flow" },
    { id: "c30", target: 30, label: "30d", title: "Monthly Legend" },
  ];

  const DEFAULT_PREFS = {
    unit: "km", // "km" | "mi"
    gender: "", // "" | "female" | "male" | "other"
    reminderEnabled: false,
    reminderTime: "19:00",
    almostNudgeEnabled: true,
    goalWeightKg: null,
  };

  // --- Safe helpers ---
  function safeGetJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function safeSetJSON(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (_) {}
  }

  function safeNonNegInt(val) {
    const n = Number(val);
    if (!Number.isFinite(n) || n < 0) return 0;
    return Math.round(n);
  }

  function safePosFloat(val, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n) || n <= 0) return fallback;
    return n;
  }

  function clampGoal(goal) {
    const n = Number(goal);
    if (!Number.isFinite(n) || n <= 0) return DEFAULT_GOAL;
    return Math.max(MIN_GOAL, Math.min(MAX_GOAL, Math.round(n)));
  }

  function formatGoalNumber(n) {
    const v = Number(n);
    if (!Number.isFinite(v)) return "0";
    return Math.round(v).toLocaleString("en-US");
  }

  /**
   * Parse and validate user-entered goal text.
   * Strips commas and decimals; rejects empty, non-numeric, or out-of-range values.
   */
  function parseGoalInput(raw) {
    const rangeErr = `Choose between ${formatGoalNumber(MIN_GOAL)} and ${formatGoalNumber(MAX_GOAL)}`;
    const str = String(raw == null ? "" : raw).trim().replace(/,/g, "");
    if (!str) {
      return { valid: false, value: null, cleaned: "", error: rangeErr };
    }
    // Accept digits with optional decimal part (strip decimal part cleanly), reject negatives/letters
    if (!/^\d+(?:\.\d*)?$/.test(str)) {
      return { valid: false, value: null, cleaned: str, error: rangeErr };
    }
    const intPart = str.split(".")[0];
    if (!intPart) {
      return { valid: false, value: null, cleaned: "", error: rangeErr };
    }
    const n = Number(intPart);
    if (!Number.isSafeInteger(n) || n < MIN_GOAL || n > MAX_GOAL) {
      return { valid: false, value: Number.isFinite(n) ? n : null, cleaned: intPart, error: rangeErr };
    }
    return { valid: true, value: n, cleaned: String(n), error: "" };
  }

  function getGoalPreviewSummary(goal, heightCm, weightKg, unit) {
    const g = Number(goal);
    if (!Number.isFinite(g) || g < MIN_GOAL || g > MAX_GOAL) return "";
    const u = unit === "mi" ? "mi" : "km";
    const distKm = computeDistanceKm(g, heightCm);
    const distStr = formatDistance(distKm, u, 1);
    const cals = computeCalories(g, weightKg);
    return `About ${distStr} and ${cals.toLocaleString()} kcal`;
  }

  // --- Date helpers (Asia/Kolkata YYYY-MM-DD) ---
  function getTodayKey() {
    if (global.StepSource && typeof global.StepSource.getISTDateKey === "function") {
      return global.StepSource.getISTDateKey(new Date());
    }
    const ist = new Date(Date.now() + 330 * 60 * 1000);
    return `${ist.getUTCFullYear()}-${String(ist.getUTCMonth() + 1).padStart(2, "0")}-${String(
      ist.getUTCDate()
    ).padStart(2, "0")}`;
  }

  function getCurrentISTTimeHHMM() {
    try {
      const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: IST_TZ,
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).formatToParts(new Date());
      let h = "00";
      let m = "00";
      for (let i = 0; i < parts.length; i++) {
        if (parts[i].type === "hour") h = parts[i].value === "24" ? "00" : parts[i].value;
        else if (parts[i].type === "minute") m = parts[i].value;
      }
      return `${h}:${m}`;
    } catch (_) {
      const ist = new Date(Date.now() + 330 * 60 * 1000);
      return `${String(ist.getUTCHours()).padStart(2, "0")}:${String(
        ist.getUTCMinutes()
      ).padStart(2, "0")}`;
    }
  }

  function getCurrentISTHour() {
    const hhmm = getCurrentISTTimeHHMM();
    const h = parseInt(hhmm.slice(0, 2), 10);
    return Number.isFinite(h) && h >= 0 && h <= 23 ? h : 0;
  }

  function sanitizeTimeHHMM(val) {
    if (typeof val === "string" && /^\d{2}:\d{2}$/.test(val.trim())) {
      const p = val.trim().split(":");
      const h = parseInt(p[0], 10);
      const m = parseInt(p[1], 10);
      if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
        return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
      }
    }
    return getCurrentISTTimeHHMM();
  }

  function formatTime12h(hhmm) {
    const clean = sanitizeTimeHHMM(hhmm);
    const h = parseInt(clean.slice(0, 2), 10);
    const m = clean.slice(3, 5);
    const suffix = h < 12 ? "AM" : "PM";
    const h12 = h % 12 || 12;
    return `${h12}:${m} ${suffix}`;
  }

  function formatHourShort(hr) {
    const h = ((Number(hr) % 24) + 24) % 24;
    const suffix = h < 12 ? "AM" : "PM";
    const h12 = h % 12 || 12;
    return `${h12} ${suffix}`;
  }

  function parseDateKey(dk) {
    if (typeof dk !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dk)) return null;
    const p = dk.split("-");
    return new Date(Date.UTC(Number(p[0]), Number(p[1]) - 1, Number(p[2]), 12, 0, 0));
  }

  function shiftDateKey(dk, deltaDays) {
    if (global.StepSource && typeof global.StepSource.shiftISTDateKey === "function") {
      return global.StepSource.shiftISTDateKey(dk, deltaDays);
    }
    const dt = parseDateKey(dk) || new Date();
    dt.setUTCDate(dt.getUTCDate() + deltaDays);
    return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(
      dt.getUTCDate()
    ).padStart(2, "0")}`;
  }

  function formatYMD(y, mZero, d) {
    return `${y}-${String(mZero + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }

  function getDayOfWeek(dk) {
    const dt = parseDateKey(dk);
    return dt ? dt.getUTCDay() : 0;
  }

  function formatHumanDate(dk, includeYear) {
    const dt = parseDateKey(dk);
    if (!dt) return dk || "-";
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const base = `${days[dt.getUTCDay()]}, ${months[dt.getUTCMonth()]} ${dt.getUTCDate()}`;
    return includeYear ? `${base}, ${dt.getUTCFullYear()}` : base;
  }

  function formatShortDate(dk) {
    const dt = parseDateKey(dk);
    if (!dt) return "";
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return `${months[dt.getUTCMonth()]} ${dt.getUTCDate()}`;
  }

  // --- SINGLE-PLACE FORMULAS (Section 2) ---
  function getStrideCm(heightCm) {
    const h = Number(heightCm);
    if (!Number.isFinite(h) || h < 80 || h > 250) {
      return FALLBACK_STRIDE_CM;
    }
    return h * 0.415;
  }

  function computeDistanceKm(steps, heightCm) {
    const s = safeNonNegInt(steps);
    if (s === 0) return 0;
    const strideCm = getStrideCm(heightCm);
    return (s * strideCm) / 100000;
  }

  function convertDistance(km, unit) {
    const safeKm = Number.isFinite(km) && km > 0 ? km : 0;
    return unit === "mi" ? safeKm * KM_TO_MI : safeKm;
  }

  function formatDistance(km, unit, decimals) {
    const d = typeof decimals === "number" ? decimals : 2;
    const val = convertDistance(km, unit);
    return `${val.toFixed(d)} ${unit === "mi" ? "mi" : "km"}`;
  }

  function computeCalories(steps, weightKg) {
    const s = safeNonNegInt(steps);
    if (s === 0) return 0;
    const w = safePosFloat(weightKg, FALLBACK_WEIGHT_KG);
    const clampedW = Math.max(20, Math.min(300, w));
    return Math.max(0, Math.round(s * 0.04 * (clampedW / 70)));
  }

  /**
   * Count of hourly buckets with at least 30 steps.
   */
  function countActiveHourlyBuckets(hourlyBuckets) {
    if (!Array.isArray(hourlyBuckets) || hourlyBuckets.length !== 24) return 0;
    let count = 0;
    for (let i = 0; i < 24; i++) {
      if (safeNonNegInt(hourlyBuckets[i]) >= 30) {
        count += 1;
      }
    }
    return count;
  }

  /**
   * Active time (approximate minutes):
   * Counts hourly buckets with >= 30 steps when available, plus fallback estimate for
   * unbucketed/manual steps >= 30.
   */
  function computeActiveMinutes(totalSteps, hourlyBuckets) {
    const s = safeNonNegInt(totalSteps);
    if (s < 30) return 0;

    let bucketedSteps = 0;
    let bucketMinutes = 0;
    if (Array.isArray(hourlyBuckets) && hourlyBuckets.length === 24) {
      for (let i = 0; i < 24; i++) {
        const b = safeNonNegInt(hourlyBuckets[i]);
        bucketedSteps += b;
        if (b >= 30) {
          // Approx 100 steps/min brisk walking; cap each hour bucket at 60 mins
          bucketMinutes += Math.min(60, Math.max(1, Math.round(b / 100)));
        }
      }
    }

    if (bucketedSteps > 0) {
      const extraSteps = Math.max(0, s - bucketedSteps);
      const extraMins = extraSteps >= 30 ? Math.max(1, Math.round(extraSteps / 100)) : 0;
      return bucketMinutes + extraMins;
    }

    return Math.max(1, Math.round(s / 100));
  }

  /**
   * Unified single-place metrics calculator (same formulas as widget & notification):
   * - Stride = height(cm) * 0.415 (fallback 70 cm)
   * - Distance = steps * stride
   * - Calories = steps * 0.04 * (weight kg / 70), fallback weight 60 kg
   * - Active time = buckets with >= 30 steps (approx)
   * - Steps per hour = computed strictly from real hourly data (never fake)
   */
  function computeStepMetrics(totalSteps, hourlyBuckets, profile, unit) {
    const s = safeNonNegInt(totalSteps);
    const heightCm = profile && profile.heightCm != null ? profile.heightCm : FALLBACK_HEIGHT_CM;
    const weightKg = profile && profile.weightKg != null ? profile.weightKg : FALLBACK_WEIGHT_KG;
    const u = unit === "mi" ? "mi" : "km";

    const strideCm = getStrideCm(heightCm);
    const distanceKm = computeDistanceKm(s, heightCm);
    const calories = computeCalories(s, weightKg);
    const activeHourlyBuckets = countActiveHourlyBuckets(hourlyBuckets);
    const activeMinutes = computeActiveMinutes(s, hourlyBuckets);

    // Real Steps per hour from hourly buckets (or elapsed IST hours today if manual-only)
    let hourlySum = 0;
    let nonZeroHours = 0;
    if (Array.isArray(hourlyBuckets) && hourlyBuckets.length === 24) {
      for (let i = 0; i < 24; i++) {
        const v = safeNonNegInt(hourlyBuckets[i]);
        hourlySum += v;
        if (v > 0) nonZeroHours += 1;
      }
    }

    let stepsPerHour = 0;
    let stepsPerHourSub = "No steps yet";
    if (s > 0) {
      if (nonZeroHours > 0) {
        stepsPerHour = Math.round(hourlySum / nonZeroHours);
        stepsPerHourSub = `Across ${nonZeroHours} active ${nonZeroHours === 1 ? "hr" : "hrs"}`;
      } else {
        const elapsedHours = Math.max(1, getCurrentISTHour() + 1);
        stepsPerHour = Math.round(s / elapsedHours);
        stepsPerHourSub = "Today's hourly avg";
      }
    }

    return {
      steps: s,
      strideCm,
      distanceKm,
      distanceDisplay: formatDistance(distanceKm, u, 2),
      calories,
      activeHourlyBuckets,
      activeMinutes,
      stepsPerHour,
      stepsPerHourDisplay: `${stepsPerHour.toLocaleString()} /hr`,
      stepsPerHourSub,
    };
  }

  /**
   * Pace (only computed from real activeMinutes + distanceKm; otherwise "—")
   */
  function computePaceDisplay(activeMinutes, distanceKm, unit) {
    const mins = safeNonNegInt(activeMinutes);
    const dist = convertDistance(distanceKm, unit);
    if (mins <= 0 || dist < 0.05) return "—";
    const paceMin = mins / dist;
    if (!Number.isFinite(paceMin) || paceMin < 3 || paceMin > 45) return "—";
    const wholeMin = Math.floor(paceMin);
    const sec = Math.round((paceMin - wholeMin) * 60);
    const adjMin = sec === 60 ? wholeMin + 1 : wholeMin;
    const adjSec = sec === 60 ? 0 : sec;
    return `${adjMin}:${String(adjSec).padStart(2, "0")} /${unit === "mi" ? "mi" : "km"}`;
  }

  function computeBMI(heightCm, weightKg) {
    const h = safePosFloat(heightCm, FALLBACK_HEIGHT_CM);
    const w = safePosFloat(weightKg, FALLBACK_WEIGHT_KG);
    const hM = h / 100;
    if (hM <= 0) {
      return { bmi: 0, category: "—", key: "normal", markerPct: 50 };
    }
    const raw = w / (hM * hM);
    const bmi = Math.round(raw * 10) / 10;
    let category = "Normal";
    let key = "normal";
    if (bmi < 18.5) {
      category = "Underweight";
      key = "under";
    } else if (bmi < 25) {
      category = "Normal";
      key = "normal";
    } else if (bmi < 30) {
      category = "Overweight";
      key = "over";
    } else {
      category = "Obese";
      key = "obese";
    }
    // Map BMI 14..38 onto 2%..98%
    const markerPct = Math.max(2, Math.min(98, ((bmi - 14) / (38 - 14)) * 100));
    return { bmi, category, key, markerPct };
  }

  // --- Preferences & Profile ---
  function getPrefs() {
    const raw = safeGetJSON(KEY_PREFS, {});
    return {
      unit: raw.unit === "mi" ? "mi" : "km",
      gender:
        raw.gender === "female" || raw.gender === "male" || raw.gender === "other"
          ? raw.gender
          : "",
      reminderEnabled: Boolean(raw.reminderEnabled),
      reminderTime:
        typeof raw.reminderTime === "string" && /^\d{2}:\d{2}$/.test(raw.reminderTime)
          ? raw.reminderTime
          : DEFAULT_PREFS.reminderTime,
      almostNudgeEnabled:
        raw.almostNudgeEnabled === undefined ? true : Boolean(raw.almostNudgeEnabled),
      goalWeightKg:
        raw.goalWeightKg != null && Number.isFinite(Number(raw.goalWeightKg)) && Number(raw.goalWeightKg) >= 20
          ? Math.round(Number(raw.goalWeightKg) * 10) / 10
          : null,
    };
  }

  function updatePrefs(patch) {
    const next = { ...getPrefs(), ...(patch || {}) };
    next.unit = next.unit === "mi" ? "mi" : "km";
    if (next.goalWeightKg !== null && next.goalWeightKg !== undefined && next.goalWeightKg !== "") {
      const gw = Number(next.goalWeightKg);
      next.goalWeightKg = Number.isFinite(gw) && gw >= 20 && gw <= 300 ? Math.round(gw * 10) / 10 : null;
    } else {
      next.goalWeightKg = null;
    }
    safeSetJSON(KEY_PREFS, next);
    recalculateAll();
    return next;
  }

  function isGoalUserSet() {
    try {
      return localStorage.getItem(KEY_GOAL_USER_SET) === "1";
    } catch (_) {
      return false;
    }
  }

  function getGoalHistoryMap() {
    const raw = safeGetJSON(KEY_GOAL_HISTORY, {});
    return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  }

  function getGoalForDate(dateKey, fallbackGoal) {
    const fallback = clampGoal(fallbackGoal != null ? fallbackGoal : getProfile().goal);
    if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return fallback;
    const map = getGoalHistoryMap();
    if (Object.prototype.hasOwnProperty.call(map, dateKey)) {
      const stored = Number(map[dateKey]);
      if (Number.isFinite(stored) && stored >= MIN_GOAL && stored <= MAX_GOAL) {
        return Math.round(stored);
      }
    }
    return fallback;
  }

  function recordGoalForDate(dateKey, goal, onlyIfMissing) {
    if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return;
    const map = getGoalHistoryMap();
    if (onlyIfMissing && Object.prototype.hasOwnProperty.call(map, dateKey)) {
      return;
    }
    map[dateKey] = clampGoal(goal);
    const keys = Object.keys(map).sort();
    if (keys.length > 730) {
      const removeCount = keys.length - 730;
      for (let i = 0; i < removeCount; i++) {
        delete map[keys[i]];
      }
    }
    safeSetJSON(KEY_GOAL_HISTORY, map);
  }

  function getProfile() {
    const S = global.StepSource;
    const base = S && typeof S.getProfile === "function"
      ? S.getProfile()
      : { goal: DEFAULT_GOAL, heightCm: FALLBACK_HEIGHT_CM, weightKg: FALLBACK_WEIGHT_KG };

    // Default goal for new/invalid profiles is 10,000; any value in [MIN_GOAL, MAX_GOAL] is allowed
    let rawGoal = Number(base.goal);
    if (!Number.isFinite(rawGoal) || rawGoal <= 0) {
      rawGoal = DEFAULT_GOAL;
    }

    const goal = clampGoal(rawGoal);
    const heightCm = Math.max(80, Math.min(250, safePosFloat(base.heightCm, FALLBACK_HEIGHT_CM)));
    const weightKg = Math.max(20, Math.min(300, safePosFloat(base.weightKg, FALLBACK_WEIGHT_KG)));
    return { goal, heightCm, weightKg };
  }

  async function ensureDefaultGoalSynced() {
    const S = global.StepSource;
    if (!S || typeof S.getProfile !== "function" || typeof S.setProfile !== "function") return;
    const raw = S.getProfile();
    const rawGoal = Number(raw && raw.goal);
    if (!Number.isFinite(rawGoal) || rawGoal < MIN_GOAL || rawGoal > MAX_GOAL) {
      const h = Math.max(80, Math.min(250, safePosFloat(raw && raw.heightCm, FALLBACK_HEIGHT_CM)));
      const w = Math.max(20, Math.min(300, safePosFloat(raw && raw.weightKg, FALLBACK_WEIGHT_KG)));
      await S.setProfile(DEFAULT_GOAL, h, w);
      bumpRevision();
      recalculateAll();
    }
  }

  async function saveProfile(goal, heightCm, weightKg) {
    const cur = getProfile();
    const g = clampGoal(goal != null ? goal : cur.goal);
    const h = Math.max(80, Math.min(250, safePosFloat(heightCm != null ? heightCm : cur.heightCm, cur.heightCm)));
    const w = Math.max(20, Math.min(300, safePosFloat(weightKg != null ? weightKg : cur.weightKg, cur.weightKg)));
    if (goal != null) {
      try {
        localStorage.setItem(KEY_GOAL_USER_SET, "1");
      } catch (_) {}
      // Store today's active goal so future days retain what applied today without altering past days
      recordGoalForDate(getTodayKey(), g, false);
    }
    if (global.StepSource && typeof global.StepSource.setProfile === "function") {
      await global.StepSource.setProfile(g, h, w);
    }
    bumpRevision();
    recalculateAll();
    return { goal: g, heightCm: h, weightKg: w };
  }

  // --- Raw Data Readers (Read-Only on Native!) ---
  function getHourlyForDate(dk) {
    const map = safeGetJSON(KEY_NATIVE_HOURLY, {});
    const arr = map[dk];
    if (Array.isArray(arr) && arr.length === 24) {
      return arr.map((v) => safeNonNegInt(v));
    }
    return new Array(24).fill(0);
  }

  function getNativeSteps(dk) {
    if (global.StepSource && typeof global.StepSource.getNativeStepsForDateKey === "function") {
      return safeNonNegInt(global.StepSource.getNativeStepsForDateKey(dk));
    }
    const map = safeGetJSON(KEY_NATIVE_DAYS, {});
    return safeNonNegInt(map[dk]);
  }

  function getManualSteps(dk) {
    if (global.StepSource && typeof global.StepSource.getManualStepsForDateKey === "function") {
      return safeNonNegInt(global.StepSource.getManualStepsForDateKey(dk));
    }
    const map = safeGetJSON(KEY_MANUAL_DAYS, {});
    return safeNonNegInt(map[dk]);
  }

  function getTotalSteps(dk) {
    if (global.StepSource && typeof global.StepSource.getTotalStepsForDateKey === "function") {
      return safeNonNegInt(global.StepSource.getTotalStepsForDateKey(dk));
    }
    return getNativeSteps(dk) + getManualSteps(dk);
  }

  /**
   * Collects every known dateKey across native, manual, and legacy steps_YYYY-MM-DD keys.
   * Safe for 365+ days of data.
   */
  function collectAllDateKeys() {
    const set = new Set();
    set.add(getTodayKey());
    const nativeMap = safeGetJSON(KEY_NATIVE_DAYS, {});
    const manualMap = safeGetJSON(KEY_MANUAL_DAYS, {});
    Object.keys(nativeMap).forEach((k) => {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k)) set.add(k);
    });
    Object.keys(manualMap).forEach((k) => {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k)) set.add(k);
    });
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith("steps_")) {
          const dk = k.slice(6);
          if (/^\d{4}-\d{2}-\d{2}$/.test(dk)) set.add(dk);
        }
      }
    } catch (_) {}
    return Array.from(set).sort();
  }

  // --- Manual Step Mutations (NEVER touch native!) ---
  function readAllManualEntriesMap() {
    const raw = safeGetJSON(KEY_MANUAL_ENTRIES, {});
    return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  }

  function formatTimestampToISTHHMM(ts) {
    const d = new Date(Number(ts) || Date.now());
    if (Number.isNaN(d.getTime())) return getCurrentISTTimeHHMM();
    try {
      const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: IST_TZ,
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).formatToParts(d);
      let h = "00";
      let m = "00";
      for (let i = 0; i < parts.length; i++) {
        if (parts[i].type === "hour") h = parts[i].value === "24" ? "00" : parts[i].value;
        else if (parts[i].type === "minute") m = parts[i].value;
      }
      return `${h}:${m}`;
    } catch (_) {
      const ist = new Date(d.getTime() + 330 * 60 * 1000);
      return `${String(ist.getUTCHours()).padStart(2, "0")}:${String(ist.getUTCMinutes()).padStart(2, "0")}`;
    }
  }

  function getManualEntriesForDate(dateKey) {
    const dk = dateKey && /^\d{4}-\d{2}-\d{2}$/.test(dateKey) ? dateKey : getTodayKey();
    const map = readAllManualEntriesMap();
    const dayManualTotal = getManualSteps(dk);
    const rawList = Array.isArray(map[dk]) ? map[dk] : [];

    const cleaned = [];
    for (let i = 0; i < rawList.length; i++) {
      const item = rawList[i];
      if (!item || typeof item !== "object") continue;
      const amt = safeNonNegInt(item.amount);
      if (amt <= 0) continue;
      cleaned.push({
        id: typeof item.id === "string" && item.id ? item.id : `man_${dk}_${i}`,
        dateKey: dk,
        amount: amt,
        time: sanitizeTimeHHMM(item.time || formatTimestampToISTHHMM(item.timestamp)),
        source: "manual",
        timestamp: Number(item.timestamp) || Date.now(),
      });
    }

    const entriesSum = cleaned.reduce((acc, it) => acc + it.amount, 0);

    // Non-destructively reconcile with pre-existing step_manual_days data if needed
    if (dayManualTotal === 0) {
      if (cleaned.length > 0) {
        delete map[dk];
        safeSetJSON(KEY_MANUAL_ENTRIES, map);
      }
      return [];
    }

    if (cleaned.length === 0 && dayManualTotal > 0) {
      // Try hydrating individual entries from step_manual_log if their sum matches
      const log = safeGetJSON(KEY_MANUAL_LOG, []);
      const logItems = Array.isArray(log)
        ? log.filter((x) => x && x.dateKey === dk && safeNonNegInt(x.amount) > 0 && !String(x.id || "").startsWith("man_edit_"))
        : [];
      const logSum = logItems.reduce((acc, x) => acc + safeNonNegInt(x.amount), 0);
      if (logItems.length > 0 && logSum === dayManualTotal) {
        for (let i = 0; i < logItems.length; i++) {
          const x = logItems[i];
          cleaned.push({
            id: typeof x.id === "string" && x.id ? x.id : `man_log_${dk}_${i}`,
            dateKey: dk,
            amount: safeNonNegInt(x.amount),
            time: sanitizeTimeHHMM(x.time || formatTimestampToISTHHMM(x.timestamp)),
            source: "manual",
            timestamp: Number(x.timestamp) || Date.now(),
          });
        }
      } else {
        cleaned.push({
          id: `man_legacy_${dk}`,
          dateKey: dk,
          amount: dayManualTotal,
          time: getCurrentISTTimeHHMM(),
          source: "manual",
          timestamp: Date.now(),
        });
      }
      map[dk] = cleaned;
      safeSetJSON(KEY_MANUAL_ENTRIES, map);
    } else if (dayManualTotal > entriesSum) {
      // Preserve any extra manual steps added directly via StepSource
      cleaned.push({
        id: `man_sync_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        dateKey: dk,
        amount: dayManualTotal - entriesSum,
        time: getCurrentISTTimeHHMM(),
        source: "manual",
        timestamp: Date.now(),
      });
      map[dk] = cleaned;
      safeSetJSON(KEY_MANUAL_ENTRIES, map);
    }

    return [...cleaned].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  }

  function syncManualEntriesToStorage(dateKey, entries, logMeta) {
    const cleanEntries = (Array.isArray(entries) ? entries : []).filter((e) => safeNonNegInt(e.amount) > 0);
    const map = readAllManualEntriesMap();
    if (cleanEntries.length === 0) {
      delete map[dateKey];
    } else {
      map[dateKey] = cleanEntries;
    }
    safeSetJSON(KEY_MANUAL_ENTRIES, map);

    const totalManual = cleanEntries.reduce((acc, e) => acc + safeNonNegInt(e.amount), 0);
    const manualMap = safeGetJSON(KEY_MANUAL_DAYS, {});
    if (totalManual === 0) {
      delete manualMap[dateKey];
    } else {
      manualMap[dateKey] = totalManual;
    }
    safeSetJSON(KEY_MANUAL_DAYS, manualMap);

    if (logMeta) {
      const log = safeGetJSON(KEY_MANUAL_LOG, []);
      const arr = Array.isArray(log) ? log : [];
      arr.push({
        ...logMeta,
        dateKey,
        totalManualAfter: totalManual,
        source: "manual",
        timestamp: Date.now(),
      });
      if (arr.length > 500) arr.splice(0, arr.length - 500);
      safeSetJSON(KEY_MANUAL_LOG, arr);
    }

    // Mirror to legacy steps_YYYY-MM-DD ONLY for display compatibility; NEVER touch step_native_days
    try {
      const totalAfter = getTotalSteps(dateKey);
      localStorage.setItem(`steps_${dateKey}`, String(totalAfter));
    } catch (_) {}

    bumpRevision();
    if (global.StepSource && typeof global.StepSource.recalculateAll === "function") {
      global.StepSource.recalculateAll();
    }
    recalculateAll();
    return true;
  }

  function addManualEntry(amount, timeHHMM, dateKey) {
    const n = Number(amount);
    if (!Number.isFinite(n) || n <= 0 || !Number.isInteger(n)) return false;
    const add = Math.min(100000, n);
    const targetKey = dateKey && /^\d{4}-\d{2}-\d{2}$/.test(dateKey) ? dateKey : getTodayKey();
    const cleanTime = sanitizeTimeHHMM(timeHHMM);
    const entries = getManualEntriesForDate(targetKey);
    const entry = {
      id: `man_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      dateKey: targetKey,
      amount: add,
      time: cleanTime,
      source: "manual",
      timestamp: Date.now(),
    };
    entries.unshift(entry);
    return syncManualEntriesToStorage(targetKey, entries, {
      id: entry.id,
      action: "add",
      amount: add,
      time: cleanTime,
    });
  }

  function editManualEntry(entryId, newAmount, newTimeHHMM, dateKey) {
    const n = Number(newAmount);
    if (!entryId || !Number.isFinite(n) || n <= 0 || !Number.isInteger(n)) return false;
    const cleanAmt = Math.min(100000, n);
    const targetKey = dateKey && /^\d{4}-\d{2}-\d{2}$/.test(dateKey) ? dateKey : getTodayKey();
    const cleanTime = sanitizeTimeHHMM(newTimeHHMM);
    const entries = getManualEntriesForDate(targetKey);
    const idx = entries.findIndex((e) => e.id === entryId);
    if (idx < 0) return false;
    const prevAmt = entries[idx].amount;
    entries[idx] = {
      ...entries[idx],
      amount: cleanAmt,
      time: cleanTime,
      updatedAt: Date.now(),
    };
    return syncManualEntriesToStorage(targetKey, entries, {
      id: `man_edit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      action: "edit",
      entryId,
      amount: cleanAmt - prevAmt,
      time: cleanTime,
    });
  }

  function deleteManualEntry(entryId, dateKey) {
    if (!entryId) return false;
    const targetKey = dateKey && /^\d{4}-\d{2}-\d{2}$/.test(dateKey) ? dateKey : getTodayKey();
    const entries = getManualEntriesForDate(targetKey);
    const target = entries.find((e) => e.id === entryId);
    if (!target) return false;
    const remaining = entries.filter((e) => e.id !== entryId);
    return syncManualEntriesToStorage(targetKey, remaining, {
      id: `man_del_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      action: "delete",
      entryId,
      amount: -target.amount,
    });
  }

  function addManualSteps(amount, dateKey, timeHHMM) {
    const add = safeNonNegInt(amount);
    if (add <= 0) return false;
    return addManualEntry(add, timeHHMM, dateKey);
  }

  function setManualStepsForDate(dateKey, newAmount) {
    if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return false;
    const clean = safeNonNegInt(newAmount);
    const prev = getManualSteps(dateKey);
    const entries =
      clean > 0
        ? [
            {
              id: `man_set_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              dateKey,
              amount: clean,
              time: getCurrentISTTimeHHMM(),
              source: "manual",
              timestamp: Date.now(),
            },
          ]
        : [];
    return syncManualEntriesToStorage(dateKey, entries, {
      id: `man_edit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      action: "set",
      amount: clean - prev,
    });
  }

  function deleteManualStepsForDate(dateKey) {
    return setManualStepsForDate(dateKey, 0);
  }

  // --- Once-per-day Goal Reached celebration tracking ---
  function hasCelebratedGoalToday(todayKey) {
    const dk = todayKey || getTodayKey();
    try {
      return localStorage.getItem(KEY_GOAL_CELEBRATED) === dk;
    } catch (_) {
      return false;
    }
  }

  function markGoalCelebratedToday(todayKey) {
    const dk = todayKey || getTodayKey();
    try {
      localStorage.setItem(KEY_GOAL_CELEBRATED, dk);
    } catch (_) {}
  }

  // --- Weight Log (stored exclusively in Step data: step_weight_log) ---
  function getWeightLog() {
    const raw = safeGetJSON(KEY_WEIGHT_LOG, []);
    if (!Array.isArray(raw)) return [];
    const cleaned = [];
    for (let i = 0; i < raw.length; i++) {
      const it = raw[i];
      if (it && typeof it.dateKey === "string" && /^\d{4}-\d{2}-\d{2}$/.test(it.dateKey)) {
        const w = Number(it.weightKg);
        if (Number.isFinite(w) && w >= 20 && w <= 300) {
          cleaned.push({
            dateKey: it.dateKey,
            weightKg: Math.round(w * 10) / 10,
            updatedAt: Number(it.updatedAt) || Date.now(),
          });
        }
      }
    }
    cleaned.sort((a, b) => (a.dateKey < b.dateKey ? -1 : a.dateKey > b.dateKey ? 1 : 0));
    return cleaned;
  }

  async function logWeight(weightKg, dateKey, goalWeightKg) {
    const w = Number(weightKg);
    if (!Number.isFinite(w) || w < 20 || w > 300) return false;
    const rounded = Math.round(w * 10) / 10;
    const dk = dateKey && /^\d{4}-\d{2}-\d{2}$/.test(dateKey) ? dateKey : getTodayKey();

    const list = getWeightLog().filter((item) => item.dateKey !== dk);
    list.push({ dateKey: dk, weightKg: rounded, updatedAt: Date.now() });
    list.sort((a, b) => (a.dateKey < b.dateKey ? -1 : a.dateKey > b.dateKey ? 1 : 0));
    safeSetJSON(KEY_WEIGHT_LOG, list);

    if (goalWeightKg !== undefined) {
      const prefs = getPrefs();
      const gw = Number(goalWeightKg);
      prefs.goalWeightKg = Number.isFinite(gw) && gw >= 20 && gw <= 300 ? Math.round(gw * 10) / 10 : prefs.goalWeightKg;
      safeSetJSON(KEY_PREFS, prefs);
    }

    // Sync latest logged weight to native profile so calorie calc matches everywhere
    const latest = list[list.length - 1];
    if (latest) {
      const p = getProfile();
      await saveProfile(p.goal, p.heightCm, latest.weightKg);
    } else {
      bumpRevision();
      recalculateAll();
    }
    return true;
  }

  async function deleteWeightEntry(dateKey) {
    const list = getWeightLog().filter((item) => item.dateKey !== dateKey);
    safeSetJSON(KEY_WEIGHT_LOG, list);
    const latest = list[list.length - 1];
    if (latest) {
      const p = getProfile();
      await saveProfile(p.goal, p.heightCm, latest.weightKg);
    } else {
      bumpRevision();
      recalculateAll();
    }
    return true;
  }

  // --- Reminder dismissal ---
  function dismissTodayReminder() {
    try {
      localStorage.setItem(KEY_REMINDER_DISMISSED, getTodayKey());
    } catch (_) {}
    bumpRevision();
    recalculateAll();
  }

  function isReminderActiveNow(todayTotal, goal) {
    const prefs = getPrefs();
    if (!prefs.reminderEnabled) return false;
    if (todayTotal >= goal) return false;
    const todayKey = getTodayKey();
    try {
      if (localStorage.getItem(KEY_REMINDER_DISMISSED) === todayKey) return false;
    } catch (_) {}
    const nowHHMM = getCurrentISTTimeHHMM();
    return nowHHMM >= prefs.reminderTime;
  }

  // --- Caching Layer ---
  let revision = 0;
  let cachedSig = "";
  let cachedSnapshot = null;

  function bumpRevision() {
    revision += 1;
  }

  function computeDataSignature() {
    const todayKey = getTodayKey();
    const p = getProfile();
    const prefs = getPrefs();
    const dbg = global.StepSource && typeof global.StepSource.getDebugInfo === "function"
      ? global.StepSource.getDebugInfo()
      : { nativeToday: 0, webToday: 0, counterEnabled: false, lastSyncMs: 0 };
    return [
      revision,
      todayKey,
      p.goal,
      p.heightCm,
      p.weightKg,
      prefs.unit,
      prefs.reminderEnabled,
      prefs.reminderTime,
      prefs.almostNudgeEnabled,
      prefs.goalWeightKg,
      dbg.nativeToday,
      dbg.webToday,
      dbg.counterEnabled,
      dbg.lastSyncMs,
    ].join("|");
  }

  function computeStreaksAndCombos(allKeys, dayMap, fallbackGoal) {
    const todayKey = getTodayKey();
    const isDayReached = (dk) => {
      const rec = dayMap[dk];
      if (!rec) return false;
      if (typeof rec.goalReached === "boolean") return rec.goalReached;
      const g = rec.goal != null ? rec.goal : fallbackGoal;
      return (rec.total || 0) >= g;
    };

    // Current consecutive goal streak ending today (or yesterday if today not yet reached)
    let currentStreak = 0;
    let cursor = todayKey;
    if (isDayReached(cursor)) {
      while (isDayReached(cursor) && currentStreak < 3650) {
        currentStreak += 1;
        cursor = shiftDateKey(cursor, -1);
      }
    } else {
      cursor = shiftDateKey(todayKey, -1);
      while (isDayReached(cursor) && currentStreak < 3650) {
        currentStreak += 1;
        cursor = shiftDateKey(cursor, -1);
      }
    }

    // Best combo across all history (strictly consecutive calendar days)
    const goalKeys = allKeys.filter((k) => isDayReached(k));
    let bestCombo = 0;
    let run = 0;
    let prevKey = null;
    for (let i = 0; i < goalKeys.length; i++) {
      const k = goalKeys[i];
      if (prevKey && shiftDateKey(prevKey, 1) === k) {
        run += 1;
      } else {
        run = 1;
      }
      if (run > bestCombo) bestCombo = run;
      prevKey = k;
    }

    return { currentStreak, bestCombo, goalDaysCount: goalKeys.length };
  }

  /**
   * Check whether saving candidateGoal would change the user's current streak or best combo.
   * Past days with a stored goal in step_goal_history retain their stored goal;
   * today and past days without a stored goal evaluate against candidateGoal.
   */
  function wouldGoalChangeAffectStreak(candidateGoal) {
    const parsed = parseGoalInput(candidateGoal);
    if (!parsed.valid) return false;
    const snap = buildFullSnapshot();
    const todayKey = snap.todayKey;
    const historyMap = getGoalHistoryMap();
    const simMap = {};
    for (let i = 0; i < snap.allKeys.length; i++) {
      const dk = snap.allKeys[i];
      const rec = snap.dayMap[dk];
      const total = rec ? rec.total : 0;
      let dayGoal = parsed.value;
      if (dk !== todayKey && Object.prototype.hasOwnProperty.call(historyMap, dk)) {
        const stored = Number(historyMap[dk]);
        if (Number.isFinite(stored) && stored >= MIN_GOAL && stored <= MAX_GOAL) {
          dayGoal = Math.round(stored);
        }
      }
      simMap[dk] = { total, goal: dayGoal, goalReached: total >= dayGoal };
    }
    const simStreaks = computeStreaksAndCombos(snap.allKeys, simMap, parsed.value);
    return (
      simStreaks.currentStreak !== snap.streaks.currentStreak ||
      simStreaks.bestCombo !== snap.streaks.bestCombo
    );
  }

  function computeAwards(allKeys, dayMap, todayTotal, streaks) {
    const bestDaySteps = allKeys.reduce((mx, k) => Math.max(mx, dayMap[k]?.total || 0), 0);

    const dailyBadges = DAILY_BADGE_TARGETS.map((b) => {
      let count = 0;
      for (let i = 0; i < allKeys.length; i++) {
        if ((dayMap[allKeys[i]]?.total || 0) >= b.target) {
          count += 1;
        }
      }
      const unlocked = count > 0;
      const progressPct = unlocked
        ? 100
        : Math.min(99, Math.round((Math.max(todayTotal, bestDaySteps) / b.target) * 100));
      const remaining = unlocked ? 0 : Math.max(0, b.target - Math.max(todayTotal, bestDaySteps));
      return {
        ...b,
        count,
        unlocked,
        progressPct,
        remaining,
      };
    });

    const comboBadges = COMBO_BADGE_TARGETS.map((b) => {
      const best = streaks.bestCombo;
      const unlocked = best >= b.target;
      const progressPct = unlocked ? 100 : Math.min(99, Math.round((best / b.target) * 100));
      const remaining = unlocked ? 0 : Math.max(0, b.target - best);
      return {
        ...b,
        best,
        unlocked,
        progressPct,
        remaining,
      };
    });

    return { dailyBadges, comboBadges };
  }

  function computeInsights(todayKey, dayMap, profile, prefs, streaks) {
    // Previous 7 days (today - 6 .. today) vs the 7 days before (today - 13 .. today - 7)
    const calcWindow = (endOffset) => {
      let steps = 0;
      let distKm = 0;
      let cals = 0;
      let mins = 0;
      let activeDays = 0;
      let goalDays = 0;
      for (let i = 0; i < 7; i++) {
        const dk = shiftDateKey(todayKey, endOffset - i);
        const rec = dayMap[dk];
        const s = rec ? rec.total : 0;
        const h = rec ? rec.hourly : null;
        steps += s;
        distKm += computeDistanceKm(s, profile.heightCm);
        cals += computeCalories(s, profile.weightKg);
        mins += computeActiveMinutes(s, h);
        if (s > 0) activeDays += 1;
        const dayGoal = rec && rec.goal != null ? rec.goal : getGoalForDate(dk, profile.goal);
        if (s >= dayGoal) goalDays += 1;
      }
      return {
        totalSteps: steps,
        avgSteps: Math.round(steps / 7),
        totalDistKm: distKm,
        avgDistKm: distKm / 7,
        totalCals: cals,
        avgCals: Math.round(cals / 7),
        totalMins: mins,
        avgMins: Math.round(mins / 7),
        activeDays,
        goalDays,
      };
    };

    const current7 = calcWindow(0);
    const prior7 = calcWindow(-7);
    const diffAvgSteps = current7.avgSteps - prior7.avgSteps;
    const diffPct =
      prior7.avgSteps > 0 ? Math.round((diffAvgSteps / prior7.avgSteps) * 100) : null;

    let statusLabel = "Log more days to compare";
    let statusTrend = "neutral"; // "up" | "down" | "neutral"
    if (current7.totalSteps > 0 || prior7.totalSteps > 0) {
      if (prior7.totalSteps === 0) {
        statusLabel = "Building your 7-day baseline";
        statusTrend = "up";
      } else if (diffAvgSteps >= 150) {
        statusLabel = "More active than usual";
        statusTrend = "up";
      } else if (diffAvgSteps <= -150) {
        statusLabel = "Less active than usual";
        statusTrend = "down";
      } else {
        statusLabel = "Consistent with your usual pace";
        statusTrend = "neutral";
      }
    }

    // Most active time of day from native 24-hour buckets (last 14 days)
    const hourlyTotals = new Array(24).fill(0);
    let totalHourlySteps = 0;
    for (let i = 0; i < 14; i++) {
      const dk = shiftDateKey(todayKey, -i);
      const h = getHourlyForDate(dk);
      for (let hr = 0; hr < 24; hr++) {
        hourlyTotals[hr] += h[hr];
        totalHourlySteps += h[hr];
      }
    }

    const buckets = [
      { id: "morning", label: "Morning", range: "5 AM – 11 AM", hours: [5, 6, 7, 8, 9, 10, 11], steps: 0 },
      { id: "afternoon", label: "Afternoon", range: "12 PM – 4 PM", hours: [12, 13, 14, 15, 16], steps: 0 },
      { id: "evening", label: "Evening", range: "5 PM – 8 PM", hours: [17, 18, 19, 20], steps: 0 },
      { id: "night", label: "Night", range: "9 PM – 4 AM", hours: [21, 22, 23, 0, 1, 2, 3, 4], steps: 0 },
    ];
    buckets.forEach((b) => {
      b.steps = b.hours.reduce((acc, hr) => acc + hourlyTotals[hr], 0);
      b.pct = totalHourlySteps > 0 ? Math.round((b.steps / totalHourlySteps) * 100) : 0;
    });

    let peakHour = -1;
    let peakHourSteps = 0;
    for (let hr = 0; hr < 24; hr++) {
      if (hourlyTotals[hr] > peakHourSteps) {
        peakHourSteps = hourlyTotals[hr];
        peakHour = hr;
      }
    }
    const sortedBuckets = [...buckets].sort((a, b) => b.steps - a.steps);
    const peakPeriod = totalHourlySteps > 0 ? sortedBuckets[0] : null;

    // One rule-based tip strictly supported by real data
    let tip = "Enable Auto-Tracking on the Dash tab so your phone logs steps throughout the day.";
    const todayTotal = dayMap[todayKey]?.total || 0;
    const remainToday = Math.max(0, profile.goal - todayTotal);
    if (todayTotal >= profile.goal && streaks.currentStreak >= 3) {
      tip = `You have reached your ${profile.goal.toLocaleString()}-step goal ${streaks.currentStreak} days running. Keep tomorrow's rhythm going early.`;
    } else if (remainToday > 0 && remainToday <= Math.round(profile.goal * 0.25)) {
      const approxMins = Math.max(1, Math.round(remainToday / 100));
      tip = `You are only ${remainToday.toLocaleString()} steps away from today's goal—roughly a ${approxMins}-minute brisk walk.`;
    } else if (statusTrend === "down" && prior7.avgSteps > 0) {
      tip = `Your 7-day average is down ${Math.abs(diffAvgSteps).toLocaleString()} steps/day compared to the prior week. Adding a short 10-minute walk (~1,000 steps) closes most of that gap.`;
    } else if (peakPeriod && peakPeriod.pct >= 40) {
      tip = `${peakPeriod.pct}% of your tracked steps happen in the ${peakPeriod.label.toLowerCase()} (${peakPeriod.range}). Scheduling a short walk outside that window spreads your energy across the day.`;
    } else if (statusTrend === "up" && current7.avgSteps > 0) {
      tip = `You averaged ${current7.avgSteps.toLocaleString()} steps/day over the last 7 days (${current7.goalDays}/7 goal days). Consistency beats single spike days.`;
    } else if (current7.activeDays > 0) {
      tip = `You logged steps on ${current7.activeDays} of the last 7 days. Aim for a repeatable daily anchor—like a post-meal walk—to build a steady streak.`;
    }

    return {
      current7,
      prior7,
      diffAvgSteps,
      diffPct,
      statusLabel,
      statusTrend,
      hasHourlyData: totalHourlySteps > 0,
      buckets,
      peakPeriod,
      peakHour,
      tip,
      unit: prefs.unit,
    };
  }

  function computeWeightSummary(profile, prefs) {
    const log = getWeightLog();
    const latestEntry = log.length > 0 ? log[log.length - 1] : null;
    const firstEntry = log.length > 0 ? log[0] : null;
    const currentKg = latestEntry ? latestEntry.weightKg : profile.weightKg;
    const goalKg = prefs.goalWeightKg;

    let leftKg = null;
    let direction = "none"; // "loss" | "gain" | "reached" | "none"
    let message = "Set a goal weight to track your progress alongside daily steps.";

    if (goalKg != null) {
      const diff = Math.round((currentKg - goalKg) * 10) / 10;
      if (Math.abs(diff) < 0.1) {
        leftKg = 0;
        direction = "reached";
        message = "Goal weight reached! Maintain your momentum with steady daily movement.";
      } else if (diff > 0) {
        leftKg = diff;
        direction = "loss";
        const lostSoFar = firstEntry ? Math.round((firstEntry.weightKg - currentKg) * 10) / 10 : 0;
        message =
          lostSoFar > 0
            ? `Down ${lostSoFar.toFixed(1)} kg since your first log—${diff.toFixed(1)} kg to go. Every step adds up.`
            : `${diff.toFixed(1)} kg left toward your target. Steady daily walking makes sustainable fat loss easier.`;
      } else {
        leftKg = Math.abs(diff);
        direction = "gain";
        const gainedSoFar = firstEntry ? Math.round((currentKg - firstEntry.weightKg) * 10) / 10 : 0;
        message =
          gainedSoFar > 0
            ? `Up ${gainedSoFar.toFixed(1)} kg so far—${Math.abs(diff).toFixed(1)} kg left to your goal. Great steady build.`
            : `${Math.abs(diff).toFixed(1)} kg to gain toward your target. Pair regular steps with consistent nutrition.`;
      }
    }

    return {
      log,
      currentKg,
      goalKg,
      leftKg,
      direction,
      message,
    };
  }

  function buildFullSnapshot() {
    const sig = computeDataSignature();
    if (cachedSnapshot && cachedSig === sig) {
      return cachedSnapshot;
    }

    const todayKey = getTodayKey();
    const profile = getProfile();
    const prefs = getPrefs();
    // Ensure today's goal is recorded so future days remember what applied today
    recordGoalForDate(todayKey, profile.goal, true);
    const allKeys = collectAllDateKeys();

    const dayMap = {};
    for (let i = 0; i < allKeys.length; i++) {
      const dk = allKeys[i];
      const nativeSteps = getNativeSteps(dk);
      const manualSteps = getManualSteps(dk);
      const total = getTotalSteps(dk);
      const hourly = getHourlyForDate(dk);
      const dayGoal = dk === todayKey ? profile.goal : getGoalForDate(dk, profile.goal);
      dayMap[dk] = {
        dateKey: dk,
        nativeSteps,
        manualSteps,
        total,
        hourly,
        goal: dayGoal,
        goalReached: total >= dayGoal,
      };
    }

    const todayRec = dayMap[todayKey] || {
      dateKey: todayKey,
      nativeSteps: 0,
      manualSteps: 0,
      total: 0,
      hourly: new Array(24).fill(0),
      goalReached: false,
    };

    const todayMetrics = computeStepMetrics(todayRec.total, todayRec.hourly, profile, prefs.unit);
    const distanceKm = todayMetrics.distanceKm;
    const calories = todayMetrics.calories;
    const activeMinutes = todayMetrics.activeMinutes;
    const activeHourlyBuckets = todayMetrics.activeHourlyBuckets;
    const paceStr = computePaceDisplay(activeMinutes, distanceKm, prefs.unit);
    const pct = profile.goal > 0 ? Math.round((todayRec.total / profile.goal) * 100) : 0;
    const ringPct = Math.max(0, Math.min(100, pct));

    const manualEntries = getManualEntriesForDate(todayKey);

    // Today's 24-hour activity (native hourly buckets read-only + manual entries mapped by chosen time for display)
    const currentHour = getCurrentISTHour();
    const manualHourly = new Array(24).fill(0);
    for (let i = 0; i < manualEntries.length; i++) {
      const hr = parseInt(String(manualEntries[i].time || "").slice(0, 2), 10);
      if (Number.isFinite(hr) && hr >= 0 && hr <= 23) {
        manualHourly[hr] += safeNonNegInt(manualEntries[i].amount);
      }
    }
    let peakHour = -1;
    let peakSteps = 0;
    let totalNativeHourly = 0;
    const hourlyBars = [];
    for (let hr = 0; hr < 24; hr++) {
      const nSteps = safeNonNegInt(todayRec.hourly[hr]);
      const mSteps = safeNonNegInt(manualHourly[hr]);
      const comb = nSteps + mSteps;
      totalNativeHourly += nSteps;
      hourlyBars.push({
        hour: hr,
        nativeSteps: nSteps,
        manualSteps: mSteps,
        totalSteps: comb,
        isCurrentHour: hr === currentHour,
        shortLabel: formatHourShort(hr),
        rangeLabel: `${formatHourShort(hr)} – ${formatHourShort((hr + 1) % 24)}`,
      });
    }
    // Peak hour: prefer native hourly buckets when present, else combined with manual times
    for (let hr = 0; hr < 24; hr++) {
      const metricSteps = totalNativeHourly > 0 ? hourlyBars[hr].nativeSteps : hourlyBars[hr].totalSteps;
      if (metricSteps > peakSteps) {
        peakSteps = metricSteps;
        peakHour = hr;
      }
    }
    const todayActivity = {
      currentHour,
      bars: hourlyBars,
      maxSteps: hourlyBars.reduce((mx, b) => Math.max(mx, b.totalSteps), 0),
      totalNativeHourly,
      hasData: todayRec.total > 0 || hourlyBars.some((b) => b.totalSteps > 0),
      peakHour,
      peakSteps,
      peakRangeLabel: peakHour >= 0 ? hourlyBars[peakHour].rangeLabel : "",
      peakShortLabel: peakHour >= 0 ? hourlyBars[peakHour].shortLabel : "",
    };

    // Week mini-strip: current Sun..Sat week (S M T W T F S) in Asia/Kolkata
    const dow = getDayOfWeek(todayKey);
    const sunKey = shiftDateKey(todayKey, -dow);
    const dayLetters = ["S", "M", "T", "W", "T", "F", "S"];
    const weekDays = [];
    let weekGoalsHit = 0;
    for (let i = 0; i < 7; i++) {
      const dk = shiftDateKey(sunKey, i);
      const s = dayMap[dk]?.total ?? getTotalSteps(dk);
      const dayGoal = dk === todayKey ? profile.goal : dayMap[dk]?.goal ?? getGoalForDate(dk, profile.goal);
      const reached = s >= dayGoal;
      if (reached) weekGoalsHit += 1;
      weekDays.push({
        dateKey: dk,
        letter: dayLetters[i],
        humanDate: formatHumanDate(dk, false),
        steps: s,
        goal: dayGoal,
        goalReached: reached,
        hasActivity: s > 0,
        isToday: dk === todayKey,
        isFuture: dk > todayKey,
      });
    }
    const weekStrip = {
      days: weekDays,
      goalsHit: weekGoalsHit,
    };

    const dbg = global.StepSource && typeof global.StepSource.getDebugInfo === "function"
      ? global.StepSource.getDebugInfo()
      : {
          nativeToday: todayRec.nativeSteps,
          webToday: todayRec.total,
          manualToday: todayRec.manualSteps,
          counterEnabled: false,
          serviceRunning: false,
          lastSyncTime: "Never",
          sensorType: "NONE",
          baseline: -1,
          dateKey: todayKey,
          isNativeAndroid: false,
        };

    const streaks = computeStreaksAndCombos(allKeys, dayMap, profile.goal);
    const awards = computeAwards(allKeys, dayMap, todayRec.total, streaks);
    const insights = computeInsights(todayKey, dayMap, profile, prefs, streaks);
    const weight = computeWeightSummary(profile, prefs);
    const bmi = computeBMI(profile.heightCm, profile.weightKg);

    const remainingSteps = Math.max(0, profile.goal - todayRec.total);
    const almostReached =
      prefs.almostNudgeEnabled &&
      !todayRec.goalReached &&
      pct >= 80 &&
      pct < 100 &&
      remainingSteps > 0;

    const today = {
      dateKey: todayKey,
      humanDate: formatHumanDate(todayKey, false),
      nativeSteps: todayRec.nativeSteps,
      manualSteps: todayRec.manualSteps,
      manualEntries,
      totalSteps: todayRec.total,
      hourly: todayRec.hourly,
      activity: todayActivity,
      goal: profile.goal,
      remainingSteps,
      percentage: Math.max(0, pct),
      ringPercentage: ringPct,
      goalReached: todayRec.goalReached,
      celebrationPending: todayRec.goalReached && !hasCelebratedGoalToday(todayKey),
      almostReached,
      reminderActive: isReminderActiveNow(todayRec.total, profile.goal),
      strideCm: todayMetrics.strideCm,
      distanceKm,
      distanceDisplay: todayMetrics.distanceDisplay,
      calories,
      activeMinutes,
      activeHourlyBuckets,
      stepsPerHour: todayMetrics.stepsPerHour,
      stepsPerHourDisplay: todayMetrics.stepsPerHourDisplay,
      stepsPerHourSub: todayMetrics.stepsPerHourSub,
      paceStr,
      counterEnabled: Boolean(dbg.counterEnabled),
      serviceRunning: Boolean(dbg.serviceRunning),
      isNativeAndroid: Boolean(dbg.isNativeAndroid),
      sensorType: dbg.sensorType || "NONE",
    };

    cachedSnapshot = {
      todayKey,
      profile,
      prefs,
      today,
      weekStrip,
      bmi,
      streaks,
      awards,
      insights,
      weight,
      allKeys,
      dayMap,
      debug: dbg,
    };
    cachedSig = sig;
    return cachedSnapshot;
  }

  // --- History Series Builder (Day | Week | Month | Year) ---
  function getHistorySeries(period, anchorDateKey, metric) {
    const snap = buildFullSnapshot();
    const { profile, prefs, dayMap, todayKey } = snap;
    const anchor = anchorDateKey && /^\d{4}-\d{2}-\d{2}$/.test(anchorDateKey) ? anchorDateKey : todayKey;
    const m = metric === "calories" || metric === "distance" ? metric : "steps";

    const metricValueFromSteps = (steps) => {
      if (m === "calories") return computeCalories(steps, profile.weightKg);
      if (m === "distance") return convertDistance(computeDistanceKm(steps, profile.heightCm), prefs.unit);
      return safeNonNegInt(steps);
    };

    const formatMetric = (val, compact) => {
      if (!Number.isFinite(val) || val <= 0) return "-";
      if (m === "calories") return compact ? `${Math.round(val)}` : `${Math.round(val).toLocaleString()} kcal`;
      if (m === "distance") {
        const u = prefs.unit === "mi" ? "mi" : "km";
        return compact ? val.toFixed(1) : `${val.toFixed(2)} ${u}`;
      }
      if (compact) {
        if (val >= 1000) {
          const k = val / 1000;
          return k >= 100 || Number.isInteger(k) ? `${Math.round(k)}k` : `${k.toFixed(1)}k`;
        }
        return `${Math.round(val)}`;
      }
      return Math.round(val).toLocaleString();
    };

    const goalMetricDaily = metricValueFromSteps(profile.goal);
    const bars = [];
    let rangeLabel = "";
    let goalLineValue = goalMetricDaily;

    if (period === "day") {
      rangeLabel = formatHumanDate(anchor, true);
      const hourly = getHourlyForDate(anchor);
      for (let hr = 0; hr < 24; hr++) {
        const steps = hourly[hr];
        const val = metricValueFromSteps(steps);
        const label = hr === 0 ? "12a" : hr === 6 ? "6a" : hr === 12 ? "12p" : hr === 18 ? "6p" : hr % 3 === 0 ? `${hr}` : "";
        bars.push({
          key: `${anchor}_h${hr}`,
          dateKey: anchor,
          label,
          fullLabel: `${String(hr).padStart(2, "0")}:00`,
          steps,
          value: val,
          goalReached: false,
          isToday: anchor === todayKey,
        });
      }
      // For hourly view, show hourly pace guide (daily goal / 12 waking hours)
      goalLineValue = goalMetricDaily / 12;
    } else if (period === "month") {
      const dt = parseDateKey(anchor) || parseDateKey(todayKey);
      const y = dt.getUTCFullYear();
      const mo = dt.getUTCMonth();
      const monthNames = [
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December",
      ];
      rangeLabel = `${monthNames[mo]} ${y}`;
      const daysInMonth = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
      for (let d = 1; d <= daysInMonth; d++) {
        const dk = formatYMD(y, mo, d);
        const steps = dayMap[dk]?.total || getTotalSteps(dk);
        const dayGoal = dayMap[dk]?.goal ?? getGoalForDate(dk, profile.goal);
        bars.push({
          key: dk,
          dateKey: dk,
          label: d === 1 || d % 5 === 0 || d === daysInMonth ? String(d) : "",
          fullLabel: formatShortDate(dk),
          steps,
          value: metricValueFromSteps(steps),
          goalReached: steps >= dayGoal,
          isToday: dk === todayKey,
        });
      }
      goalLineValue = goalMetricDaily;
    } else if (period === "year") {
      const dt = parseDateKey(anchor) || parseDateKey(todayKey);
      const y = dt.getUTCFullYear();
      rangeLabel = `${y}`;
      const shortMonths = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
      const fullMonths = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      const todayYear = parseDateKey(todayKey).getUTCFullYear();
      const todayMonth = parseDateKey(todayKey).getUTCMonth();

      for (let mo = 0; mo < 12; mo++) {
        const daysInMo = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
        let moSteps = 0;
        let goalDays = 0;
        for (let d = 1; d <= daysInMo; d++) {
          const dk = formatYMD(y, mo, d);
          const s = dayMap[dk]?.total || 0;
          const dayGoal = dayMap[dk]?.goal ?? getGoalForDate(dk, profile.goal);
          moSteps += s;
          if (s >= dayGoal) goalDays += 1;
        }
        const avgDaily = Math.round(moSteps / daysInMo);
        bars.push({
          key: `${y}-${String(mo + 1).padStart(2, "0")}`,
          dateKey: formatYMD(y, mo, 1),
          label: shortMonths[mo],
          fullLabel: `${fullMonths[mo]} ${y}`,
          steps: moSteps,
          value: metricValueFromSteps(moSteps),
          goalReached: avgDaily >= profile.goal || goalDays >= Math.ceil(daysInMo * 0.7),
          isToday: y === todayYear && mo === todayMonth,
        });
      }
      // Monthly target = 30 x daily goal
      goalLineValue = goalMetricDaily * 30;
    } else {
      // Default: "week" — 7 calendar days ending on anchor (default today -> last 7 days)
      const startKey = shiftDateKey(anchor, -6);
      rangeLabel = `${formatShortDate(startKey)} – ${formatShortDate(anchor)}`;
      const dayLetters = ["S", "M", "T", "W", "T", "F", "S"];
      for (let i = 6; i >= 0; i--) {
        const dk = shiftDateKey(anchor, -i);
        const steps = dayMap[dk]?.total || getTotalSteps(dk);
        const dayGoal = dayMap[dk]?.goal ?? getGoalForDate(dk, profile.goal);
        bars.push({
          key: dk,
          dateKey: dk,
          label: dayLetters[getDayOfWeek(dk)],
          fullLabel: formatHumanDate(dk, false),
          steps,
          value: metricValueFromSteps(steps),
          goalReached: steps >= dayGoal,
          isToday: dk === todayKey,
        });
      }
      goalLineValue = goalMetricDaily;
    }

    // Compute Total, Average, and Record bar
    let totalVal = 0;
    let nonZeroCount = 0;
    let recordIdx = -1;
    let recordVal = 0;

    for (let i = 0; i < bars.length; i++) {
      const v = bars[i].value;
      totalVal += v;
      if (v > 0) {
        nonZeroCount += 1;
        if (v > recordVal) {
          recordVal = v;
          recordIdx = i;
        }
      }
    }

    // For Day view, total may include manual steps not in hourly buckets
    if (period === "day") {
      const dayTotalSteps = dayMap[anchor]?.total || getTotalSteps(anchor);
      totalVal = metricValueFromSteps(dayTotalSteps);
    }

    const avgDivisor = period === "day" ? Math.max(1, nonZeroCount) : bars.length;
    const avgVal = totalVal > 0 ? totalVal / avgDivisor : 0;
    const maxScale = Math.max(recordVal, goalLineValue, 1);

    return {
      period,
      metric: m,
      rangeLabel,
      bars,
      recordIdx,
      recordLabel: recordIdx >= 0 ? formatMetric(recordVal, false) : "",
      totalDisplay: totalVal > 0 ? formatMetric(totalVal, false) : "-",
      avgDisplay: avgVal > 0 ? formatMetric(avgVal, false) : "-",
      goalLineValue,
      goalLinePct: Math.max(0, Math.min(100, (goalLineValue / maxScale) * 100)),
      maxScale,
      hasData: totalVal > 0,
      formatCompact: (v) => formatMetric(v, true),
      formatFull: (v) => formatMetric(v, false),
    };
  }

  // --- Calendar Month Grid (with consecutive goal-day pill connectors) ---
  function getCalendarMonth(year, monthZeroBased) {
    const snap = buildFullSnapshot();
    const { profile, dayMap, todayKey } = snap;
    const firstDow = new Date(Date.UTC(year, monthZeroBased, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(year, monthZeroBased + 1, 0)).getUTCDate();
    const monthNames = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December",
    ];

    const cells = [];
    for (let i = 0; i < firstDow; i++) {
      cells.push({ empty: true });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dk = formatYMD(year, monthZeroBased, d);
      const nativeSteps = dayMap[dk]?.nativeSteps ?? getNativeSteps(dk);
      const manualSteps = dayMap[dk]?.manualSteps ?? getManualSteps(dk);
      const total = dayMap[dk]?.total ?? getTotalSteps(dk);
      const dayGoal = dayMap[dk]?.goal ?? getGoalForDate(dk, profile.goal);
      const goalReached = total >= dayGoal;
      const isFuture = dk > todayKey;

      const prevDk = shiftDateKey(dk, -1);
      const nextDk = shiftDateKey(dk, 1);
      const col = (firstDow + d - 1) % 7;
      const prevGoal = dayMap[prevDk]?.goal ?? getGoalForDate(prevDk, profile.goal);
      const nextGoal = dayMap[nextDk]?.goal ?? getGoalForDate(nextDk, profile.goal);
      const prevReached = col > 0 && d > 1 && (dayMap[prevDk]?.total || 0) >= prevGoal;
      const nextReached = col < 6 && d < daysInMonth && (dayMap[nextDk]?.total || 0) >= nextGoal;

      let connector = "none";
      if (goalReached) {
        if (prevReached && nextReached) connector = "mid";
        else if (prevReached) connector = "end";
        else if (nextReached) connector = "start";
        else connector = "single";
      }

      cells.push({
        empty: false,
        day: d,
        dateKey: dk,
        nativeSteps,
        manualSteps,
        total,
        goal: dayGoal,
        goalReached,
        isToday: dk === todayKey,
        isFuture,
        connector,
      });
    }

    return {
      year,
      month: monthZeroBased,
      title: `${monthNames[monthZeroBased]} ${year}`,
      cells,
      currentStreak: snap.streaks.currentStreak,
      bestCombo: snap.streaks.bestCombo,
    };
  }

  function getDayDetail(dateKey) {
    const snap = buildFullSnapshot();
    const { profile, prefs } = snap;
    const nativeSteps = getNativeSteps(dateKey);
    const manualSteps = getManualSteps(dateKey);
    const totalSteps = getTotalSteps(dateKey);
    const hourly = getHourlyForDate(dateKey);
    const dayGoal = dateKey === snap.todayKey ? profile.goal : getGoalForDate(dateKey, profile.goal);
    const distanceKm = computeDistanceKm(totalSteps, profile.heightCm);
    const calories = computeCalories(totalSteps, profile.weightKg);
    const activeMinutes = computeActiveMinutes(totalSteps, hourly);
    const pct = dayGoal > 0 ? Math.round((totalSteps / dayGoal) * 100) : 0;

    return {
      dateKey,
      humanDate: formatHumanDate(dateKey, true),
      nativeSteps,
      manualSteps,
      totalSteps,
      goal: dayGoal,
      goalReached: totalSteps >= dayGoal,
      percentage: Math.max(0, pct),
      distanceDisplay: formatDistance(distanceKm, prefs.unit, 2),
      calories,
      activeMinutes,
    };
  }

  /**
   * Widget preview data — computed from the exact same formulas & source as Dash/widget/notification.
   */
  function getWidgetData() {
    const snap = buildFullSnapshot();
    const t = snap.today;
    const unit = snap.prefs.unit;
    return {
      steps: t.totalSteps,
      nativeSteps: t.nativeSteps,
      manualSteps: t.manualSteps,
      goal: t.goal,
      percentage: t.percentage,
      barProgress: t.ringPercentage,
      distanceKm: t.distanceKm,
      distanceDisplay: formatDistance(t.distanceKm, unit, 1),
      calories: t.calories,
      activeMinutes: t.activeMinutes,
      counterEnabled: t.counterEnabled,
      unit,
    };
  }

  // --- Shared Subscription & recalculateAll() ---
  const engineListeners = new Set();

  function subscribe(fn) {
    if (typeof fn === "function") engineListeners.add(fn);
    return () => engineListeners.delete(fn);
  }

  function recalculateAll() {
    cachedSig = "";
    const snap = buildFullSnapshot();
    engineListeners.forEach((fn) => {
      try {
        fn(snap);
      } catch (_) {}
    });
    return snap;
  }

  global.StepEngine = {
    DEFAULT_GOAL,
    MIN_GOAL,
    MAX_GOAL,
    GOAL_SLIDER_STEP,
    GOAL_PRESETS,
    clampGoal,
    parseGoalInput,
    getGoalPreviewSummary,
    getGoalForDate,
    wouldGoalChangeAffectStreak,
    getTodayKey,
    getCurrentISTTimeHHMM,
    getCurrentISTHour,
    sanitizeTimeHHMM,
    formatTime12h,
    formatHourShort,
    shiftDateKey,
    formatYMD,
    formatHumanDate,
    formatShortDate,
    getStrideCm,
    computeDistanceKm,
    convertDistance,
    formatDistance,
    computeCalories,
    countActiveHourlyBuckets,
    computeActiveMinutes,
    computeStepMetrics,
    computePaceDisplay,
    computeBMI,
    getPrefs,
    updatePrefs,
    getProfile,
    ensureDefaultGoalSynced,
    saveProfile,
    getNativeSteps,
    getManualSteps,
    getTotalSteps,
    getHourlyForDate,
    getManualEntriesForDate,
    addManualEntry,
    editManualEntry,
    deleteManualEntry,
    addManualSteps,
    setManualStepsForDate,
    deleteManualStepsForDate,
    hasCelebratedGoalToday,
    markGoalCelebratedToday,
    getWeightLog,
    logWeight,
    deleteWeightEntry,
    dismissTodayReminder,
    getSnapshot: buildFullSnapshot,
    getHistorySeries,
    getCalendarMonth,
    getDayDetail,
    getWidgetData,
    subscribe,
    recalculateAll,
  };
})(window);
