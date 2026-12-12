/**
 * MeShine Step Tracker — Web Adapter & Single-Source Sync Engine (stepSource.js)
 *
 * Rules enforced:
 * - On Android (Capacitor), native StepBackground / StepStore is the ONLY step counter.
 *   Web devicemotion counting is completely disabled inside the Android app.
 * - Web never writes a lower value over native totals.
 * - Merge rule: for any date key ("YYYY-MM-DD" in Asia/Kolkata), native total is authoritative;
 *   manual entries are stored separately and added on top with clear labeling.
 * - ON/OFF state ("counter_enabled") is owned natively and always read via getStatus().
 * - Shared recalculateAll() refreshes ring, cards, History/Stats, Calendar, button, and debug card.
 */
(function (global) {
  "use strict";

  const IST_TZ = "Asia/Kolkata";
  const DEFAULT_GOAL = 10000;
  const MIN_GOAL = 1000;
  const MAX_GOAL = 100000;
  const DEFAULT_HEIGHT_CM = 170;
  const DEFAULT_WEIGHT_KG = 70;

  const KEY_NATIVE_DAYS = "step_native_days";
  const KEY_NATIVE_HOURLY = "step_native_hourly";
  const KEY_MANUAL_DAYS = "step_manual_days";
  const KEY_MANUAL_LOG = "step_manual_log";
  const KEY_PROFILE = "step_profile";
  const KEY_LEGACY_GOAL = "lifeflow_step_goal";
  const KEY_WEB_ENABLED = "step_web_counter_enabled";

  // --- Safe JSON localStorage helpers ---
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

  function safeSetJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {}
  }

  function safeInt(val, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.round(n);
  }

  function safeNonNegInt(val) {
    const n = Number(val);
    if (!Number.isFinite(n) || n < 0) return 0;
    return Math.round(n);
  }

  function safeFloat(val, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return n;
  }

  // --- Asia/Kolkata date key utilities ("YYYY-MM-DD") ---
  function getISTDateKey(dateInput) {
    const d = dateInput instanceof Date ? dateInput : new Date(dateInput || Date.now());
    if (Number.isNaN(d.getTime())) {
      return getISTDateKey(new Date());
    }
    try {
      const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: IST_TZ,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).formatToParts(d);
      let y = "";
      let m = "";
      let day = "";
      for (let i = 0; i < parts.length; i++) {
        if (parts[i].type === "year") y = parts[i].value;
        else if (parts[i].type === "month") m = parts[i].value;
        else if (parts[i].type === "day") day = parts[i].value;
      }
      if (y && m && day) {
        return `${y}-${m}-${day}`;
      }
    } catch (_) {}

    // Fallback: UTC + 5h 30m
    const istMs = d.getTime() + 330 * 60 * 1000;
    const ist = new Date(istMs);
    const y = ist.getUTCFullYear();
    const m = String(ist.getUTCMonth() + 1).padStart(2, "0");
    const day = String(ist.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function formatDateKeyFromYMD(year, monthZeroBased, day) {
    const y = String(year);
    const m = String(monthZeroBased + 1).padStart(2, "0");
    const d = String(day).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function parseDateKeyUTCNoon(dateKey) {
    if (typeof dateKey !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
      return null;
    }
    const parts = dateKey.split("-");
    return new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]), 12, 0, 0));
  }

  function shiftISTDateKey(dateKey, deltaDays) {
    const dt = parseDateKeyUTCNoon(dateKey);
    if (!dt) return getISTDateKey(new Date());
    dt.setUTCDate(dt.getUTCDate() + deltaDays);
    const y = dt.getUTCFullYear();
    const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
    const d = String(dt.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function getDayOfWeekFromDateKey(dateKey) {
    const dt = parseDateKeyUTCNoon(dateKey);
    return dt ? dt.getUTCDay() : 0;
  }

  function getMsUntilNextISTMidnight() {
    const now = Date.now();
    const istMs = now + 330 * 60 * 1000;
    const msInDay = 24 * 60 * 60 * 1000;
    const msIntoDay = ((istMs % msInDay) + msInDay) % msInDay;
    // Fire 1.5s after 00:00 IST so native rollover has completed
    return Math.max(2000, msInDay - msIntoDay + 1500);
  }

  // --- Platform & Native Plugin Detection ---
  function getNativePlugin() {
    try {
      if (
        global.Capacitor &&
        global.Capacitor.Plugins &&
        global.Capacitor.Plugins.StepBackground
      ) {
        return global.Capacitor.Plugins.StepBackground;
      }
    } catch (_) {}
    return null;
  }

  function isNativeAndroid() {
    try {
      if (global.Capacitor && typeof global.Capacitor.isNativePlatform === "function") {
        if (global.Capacitor.isNativePlatform()) {
          if (typeof global.Capacitor.getPlatform === "function") {
            return global.Capacitor.getPlatform() === "android";
          }
          return true;
        }
      }
    } catch (_) {}
    return Boolean(getNativePlugin());
  }

  // --- Profile sanitization ---
  function sanitizeGoal(goal) {
    const n = safeInt(goal, DEFAULT_GOAL);
    if (n <= 0) return DEFAULT_GOAL;
    if (n < MIN_GOAL) return MIN_GOAL;
    if (n > MAX_GOAL) return MAX_GOAL;
    return n;
  }

  function sanitizeHeightCm(h) {
    const n = safeFloat(h, DEFAULT_HEIGHT_CM);
    if (n <= 0) return DEFAULT_HEIGHT_CM;
    return Math.max(80, Math.min(250, Math.round(n * 10) / 10));
  }

  function sanitizeWeightKg(w) {
    const n = safeFloat(w, DEFAULT_WEIGHT_KG);
    if (n <= 0) return DEFAULT_WEIGHT_KG;
    return Math.max(20, Math.min(300, Math.round(n * 10) / 10));
  }

  function getProfile() {
    const stored = safeGetJSON(KEY_PROFILE, null);
    let legacyGoalRaw = null;
    try {
      legacyGoalRaw = localStorage.getItem(KEY_LEGACY_GOAL);
    } catch (_) {}

    const baseGoal =
      stored && stored.goal != null
        ? stored.goal
        : legacyGoalRaw != null
        ? parseInt(legacyGoalRaw, 10)
        : DEFAULT_GOAL;

    return {
      goal: sanitizeGoal(baseGoal),
      heightCm: sanitizeHeightCm(stored ? stored.heightCm : DEFAULT_HEIGHT_CM),
      weightKg: sanitizeWeightKg(stored ? stored.weightKg : DEFAULT_WEIGHT_KG),
    };
  }

  function saveProfileLocal(goal, heightCm, weightKg) {
    const current = getProfile();
    const next = {
      goal: sanitizeGoal(goal != null ? goal : current.goal),
      heightCm: sanitizeHeightCm(heightCm != null ? heightCm : current.heightCm),
      weightKg: sanitizeWeightKg(weightKg != null ? weightKg : current.weightKg),
    };
    safeSetJSON(KEY_PROFILE, next);
    try {
      localStorage.setItem(KEY_LEGACY_GOAL, String(next.goal));
    } catch (_) {}
    return next;
  }

  function computeDistanceKm(steps, heightCm) {
    const safeSteps = safeNonNegInt(steps);
    const h = sanitizeHeightCm(heightCm);
    const strideM = (h * 0.414) / 100;
    return Math.max(0, (safeSteps * strideM) / 1000);
  }

  function computeCalories(steps, weightKg) {
    const safeSteps = safeNonNegInt(steps);
    const w = sanitizeWeightKg(weightKg);
    const kcalPerStep = 0.04 * (w / 70);
    return Math.max(0, Math.round(safeSteps * kcalPerStep));
  }

  // --- Internal runtime state ---
  const runtimeState = {
    counterEnabled: false,
    serviceRunning: false,
    sensorType: "NONE",
    sensorAvailable: false,
    baseline: -1,
    lastRaw: -1,
    dateKey: getISTDateKey(new Date()),
    lastSyncMs: 0,
    nativeTodaySteps: 0,
    todayHourly: new Array(24).fill(0),
    currentSpeedStr: "0.0 km/h",
    lastError: "",
  };

  const listeners = new Set();
  let initialized = false;
  let midnightTimerId = null;
  let syncInFlight = null;

  // Web-only devicemotion fallback (STRICTLY disabled on Android native!)
  let webMotionLastStepTime = 0;
  const WEB_MOTION_DEBOUNCE_MS = 300;
  let webMotionActive = false;

  function handleWebMotion(event) {
    // Hard guard: NEVER run web motion counting inside Android app
    if (isNativeAndroid()) {
      stopWebMotionListener();
      return;
    }
    if (!runtimeState.counterEnabled) return;
    const acc = event && (event.accelerationIncludingGravity || event.acceleration);
    if (!acc) return;

    const x = Number(acc.x) || 0;
    const y = Number(acc.y) || 0;
    const z = Number(acc.z) || 0;
    const magnitude = Math.sqrt(x * x + y * y + z * z);

    if (magnitude > 13) {
      const now = Date.now();
      if (now - webMotionLastStepTime > WEB_MOTION_DEBOUNCE_MS) {
        const timeDiff = (now - webMotionLastStepTime) / 1000;
        if (timeDiff > 0 && timeDiff < 2) {
          const speed = (0.75 / timeDiff) * 3.6;
          runtimeState.currentSpeedStr = `${speed.toFixed(1)} km/h`;
        }
        webMotionLastStepTime = now;
        const todayKey = getISTDateKey(new Date());
        const nativeDays = safeGetJSON(KEY_NATIVE_DAYS, {});
        nativeDays[todayKey] = safeNonNegInt(nativeDays[todayKey]) + 1;
        safeSetJSON(KEY_NATIVE_DAYS, nativeDays);
        runtimeState.nativeTodaySteps = nativeDays[todayKey];
        runtimeState.dateKey = todayKey;
        mirrorLegacyKeyNonLowering(todayKey);
        recalculateAll();
      }
    }
  }

  function startWebMotionListener() {
    if (isNativeAndroid() || webMotionActive) return;
    if (typeof global.addEventListener === "function") {
      global.addEventListener("devicemotion", handleWebMotion);
      webMotionActive = true;
    }
  }

  function stopWebMotionListener() {
    if (!webMotionActive) return;
    if (typeof global.removeEventListener === "function") {
      global.removeEventListener("devicemotion", handleWebMotion);
    }
    webMotionActive = false;
    runtimeState.currentSpeedStr = "0.0 km/h";
  }

  // --- Data accessors (Single Source of Truth + Separate Manual Entries) ---
  function getNativeDaysMap() {
    return safeGetJSON(KEY_NATIVE_DAYS, {});
  }

  function getManualDaysMap() {
    return safeGetJSON(KEY_MANUAL_DAYS, {});
  }

  function getLegacyStepsForDateKey(dateKey) {
    try {
      const raw = localStorage.getItem(`steps_${dateKey}`);
      return safeNonNegInt(raw);
    } catch (_) {
      return 0;
    }
  }

  function mirrorLegacyKeyNonLowering(dateKey) {
    try {
      const total = getTotalStepsForDateKey(dateKey);
      const existing = getLegacyStepsForDateKey(dateKey);
      // On today, keep legacy cache aligned with authoritative total;
      // on historical days never overwrite a larger pre-existing legacy count with a smaller value.
      const todayKey = getISTDateKey(new Date());
      if (dateKey === todayKey || total >= existing) {
        localStorage.setItem(`steps_${dateKey}`, String(total));
      }
    } catch (_) {}
  }

  function getNativeStepsForDateKey(dateKey) {
    const map = getNativeDaysMap();
    if (Object.prototype.hasOwnProperty.call(map, dateKey)) {
      return safeNonNegInt(map[dateKey]);
    }
    return 0;
  }

  function getManualStepsForDateKey(dateKey) {
    const map = getManualDaysMap();
    return safeNonNegInt(map[dateKey]);
  }

  /**
   * Merge rule:
   * - For today on Android native: strictly native total + separate manual total.
   * - For past dates: if native has a record, use native total + manual total
   *   (or preserve legacy pre-upgrade steps if native had no record for that old date).
   */
  function getTotalStepsForDateKey(dateKey) {
    const todayKey = getISTDateKey(new Date());
    const nativeMap = getNativeDaysMap();
    const hasNative = Object.prototype.hasOwnProperty.call(nativeMap, dateKey);
    const nativeVal = hasNative ? safeNonNegInt(nativeMap[dateKey]) : 0;
    const manualVal = getManualStepsForDateKey(dateKey);

    if (dateKey === todayKey && isNativeAndroid()) {
      return nativeVal + manualVal;
    }

    if (hasNative && nativeVal > 0) {
      return nativeVal + manualVal;
    }

    // Preserve pre-existing saved steps_YYYY-MM-DD history when native has no record for that date
    const legacyVal = getLegacyStepsForDateKey(dateKey);
    if (!hasNative && legacyVal > 0) {
      return legacyVal + manualVal;
    }

    return Math.max(nativeVal, 0) + manualVal;
  }

  function getTodaySummary() {
    const todayKey = getISTDateKey(new Date());
    const profile = getProfile();
    const nativeSteps = getNativeStepsForDateKey(todayKey);
    const manualSteps = getManualStepsForDateKey(todayKey);
    const totalSteps = getTotalStepsForDateKey(todayKey);
    const pct = profile.goal > 0 ? Math.round((totalSteps / profile.goal) * 100) : 0;

    return {
      dateKey: todayKey,
      nativeSteps,
      manualSteps,
      totalSteps,
      goal: profile.goal,
      heightCm: profile.heightCm,
      weightKg: profile.weightKg,
      percentage: Math.max(0, pct),
      ringPercentage: Math.max(0, Math.min(100, pct)),
      distanceKm: computeDistanceKm(totalSteps, profile.heightCm),
      calories: computeCalories(totalSteps, profile.weightKg),
      activeMinutes: Math.max(0, Math.round(totalSteps / 100)),
      counterEnabled: Boolean(runtimeState.counterEnabled),
      speedStr:
        !isNativeAndroid() && runtimeState.counterEnabled
          ? runtimeState.currentSpeedStr
          : runtimeState.counterEnabled && totalSteps > 0
          ? "Active"
          : "0.0 km/h",
    };
  }

  function calculateStreak() {
    const goal = getProfile().goal;
    let streak = 0;
    let key = getISTDateKey(new Date());

    if (getTotalStepsForDateKey(key) >= goal) {
      streak += 1;
    }
    key = shiftISTDateKey(key, -1);

    // Bounded loop (max 3650 days) to prevent any runaway iteration
    for (let i = 0; i < 3650; i++) {
      if (getTotalStepsForDateKey(key) >= goal) {
        streak += 1;
        key = shiftISTDateKey(key, -1);
      } else {
        break;
      }
    }
    return streak;
  }

  // --- Shared recalculateAll() ---
  function subscribe(fn) {
    if (typeof fn === "function") {
      listeners.add(fn);
    }
    return () => listeners.delete(fn);
  }

  function recalculateAll() {
    const snapshot = {
      today: getTodaySummary(),
      streak: calculateStreak(),
      debug: getDebugInfo(),
    };
    listeners.forEach((fn) => {
      try {
        fn(snapshot);
      } catch (_) {}
    });
    return snapshot;
  }

  // --- Native Sync Operations ---
  async function syncStatus() {
    const plugin = getNativePlugin();
    if (!plugin || typeof plugin.getStatus !== "function") {
      // Pure browser fallback
      try {
        runtimeState.counterEnabled = localStorage.getItem(KEY_WEB_ENABLED) === "true";
      } catch (_) {
        runtimeState.counterEnabled = false;
      }
      runtimeState.sensorType = "WEB_MOTION";
      runtimeState.dateKey = getISTDateKey(new Date());
      runtimeState.lastSyncMs = Date.now();
      recalculateAll();
      return runtimeState;
    }

    try {
      const res = await plugin.getStatus();
      if (res && typeof res === "object") {
        runtimeState.counterEnabled = Boolean(
          res.counter_enabled != null ? res.counter_enabled : res.enabled
        );
        runtimeState.serviceRunning = Boolean(res.serviceRunning);
        runtimeState.sensorType = String(res.sensorType || "NONE");
        runtimeState.sensorAvailable = Boolean(res.sensorAvailable);
        runtimeState.baseline = safeFloat(res.baseline, -1);
        runtimeState.lastRaw = safeFloat(res.lastRaw, -1);
        runtimeState.dateKey =
          typeof res.dateKey === "string" && res.dateKey ? res.dateKey : getISTDateKey(new Date());
        if (res.todaySteps != null) {
          const steps = safeNonNegInt(res.todaySteps);
          runtimeState.nativeTodaySteps = steps;
          const nativeDays = getNativeDaysMap();
          nativeDays[runtimeState.dateKey] = steps;
          safeSetJSON(KEY_NATIVE_DAYS, nativeDays);
          mirrorLegacyKeyNonLowering(runtimeState.dateKey);
        }
        runtimeState.lastSyncMs = Date.now();
        runtimeState.lastError = "";
      }
    } catch (e) {
      runtimeState.lastError = e && e.message ? String(e.message) : "getStatus failed";
    }

    recalculateAll();
    return runtimeState;
  }

  async function syncToday() {
    const plugin = getNativePlugin();
    if (!plugin || typeof plugin.getToday !== "function") {
      runtimeState.dateKey = getISTDateKey(new Date());
      runtimeState.nativeTodaySteps = getNativeStepsForDateKey(runtimeState.dateKey);
      runtimeState.lastSyncMs = Date.now();
      recalculateAll();
      return getTodaySummary();
    }

    try {
      const res = await plugin.getToday();
      if (res && typeof res === "object") {
        const dk =
          typeof res.dateKey === "string" && /^\d{4}-\d{2}-\d{2}$/.test(res.dateKey)
            ? res.dateKey
            : getISTDateKey(new Date());
        const nativeSteps = safeNonNegInt(res.steps);

        const nativeDays = getNativeDaysMap();
        nativeDays[dk] = nativeSteps;
        safeSetJSON(KEY_NATIVE_DAYS, nativeDays);

        if (Array.isArray(res.hourly) && res.hourly.length === 24) {
          const cleanHourly = res.hourly.map((v) => safeNonNegInt(v));
          runtimeState.todayHourly = cleanHourly;
          const hourlyMap = safeGetJSON(KEY_NATIVE_HOURLY, {});
          hourlyMap[dk] = cleanHourly;
          safeSetJSON(KEY_NATIVE_HOURLY, hourlyMap);
        }

        runtimeState.dateKey = dk;
        runtimeState.nativeTodaySteps = nativeSteps;
        if (res.counter_enabled != null || res.enabled != null) {
          runtimeState.counterEnabled = Boolean(
            res.counter_enabled != null ? res.counter_enabled : res.enabled
          );
        }
        if (res.serviceRunning != null) {
          runtimeState.serviceRunning = Boolean(res.serviceRunning);
        }
        if (res.sensorType) {
          runtimeState.sensorType = String(res.sensorType);
        }
        if (res.baseline != null) {
          runtimeState.baseline = safeFloat(res.baseline, -1);
        }
        if (res.lastRaw != null) {
          runtimeState.lastRaw = safeFloat(res.lastRaw, -1);
        }
        runtimeState.lastSyncMs = Date.now();
        runtimeState.lastError = "";

        mirrorLegacyKeyNonLowering(dk);
      }
    } catch (e) {
      runtimeState.lastError = e && e.message ? String(e.message) : "getToday failed";
    }

    recalculateAll();
    return getTodaySummary();
  }

  async function syncHistory() {
    const plugin = getNativePlugin();
    if (!plugin || typeof plugin.getHistory !== "function") {
      return;
    }

    try {
      const res = await plugin.getHistory();
      if (res && typeof res === "object") {
        const nativeDays = getNativeDaysMap();
        const incomingDays = res.days && typeof res.days === "object" ? res.days : {};
        const keys = Object.keys(incomingDays);
        for (let i = 0; i < keys.length; i++) {
          const dk = keys[i];
          if (/^\d{4}-\d{2}-\d{2}$/.test(dk)) {
            const val = safeNonNegInt(incomingDays[dk]);
            // Authoritative native total for each IST date key
            nativeDays[dk] = val;
          }
        }
        safeSetJSON(KEY_NATIVE_DAYS, nativeDays);

        if (res.hourly && typeof res.hourly === "object") {
          const hourlyMap = safeGetJSON(KEY_NATIVE_HOURLY, {});
          const hKeys = Object.keys(res.hourly);
          for (let i = 0; i < hKeys.length; i++) {
            const dk = hKeys[i];
            const arr = res.hourly[dk];
            if (/^\d{4}-\d{2}-\d{2}$/.test(dk) && Array.isArray(arr) && arr.length === 24) {
              hourlyMap[dk] = arr.map((v) => safeNonNegInt(v));
            }
          }
          safeSetJSON(KEY_NATIVE_HOURLY, hourlyMap);
        }

        const todayKey = getISTDateKey(new Date());
        if (Object.prototype.hasOwnProperty.call(nativeDays, todayKey)) {
          runtimeState.nativeTodaySteps = safeNonNegInt(nativeDays[todayKey]);
        }

        // Update legacy cache safely without lowering historical entries
        for (let i = 0; i < keys.length; i++) {
          if (/^\d{4}-\d{2}-\d{2}$/.test(keys[i])) {
            mirrorLegacyKeyNonLowering(keys[i]);
          }
        }

        runtimeState.lastSyncMs = Date.now();
        runtimeState.lastError = "";
      }
    } catch (e) {
      runtimeState.lastError = e && e.message ? String(e.message) : "getHistory failed";
    }

    recalculateAll();
  }

  async function syncAll() {
    if (syncInFlight) return syncInFlight;
    syncInFlight = (async () => {
      try {
        await syncStatus();
        await syncToday();
        await syncHistory();
      } finally {
        syncInFlight = null;
      }
    })();
    return syncInFlight;
  }

  async function setProfile(goal, heightCm, weightKg) {
    const saved = saveProfileLocal(goal, heightCm, weightKg);
    const plugin = getNativePlugin();
    if (plugin && typeof plugin.setProfile === "function") {
      try {
        await plugin.setProfile({
          goal: saved.goal,
          heightCm: saved.heightCm,
          weightKg: saved.weightKg,
        });
      } catch (e) {
        runtimeState.lastError = e && e.message ? String(e.message) : "setProfile failed";
      }
    }
    recalculateAll();
    return saved;
  }

  async function setCounterEnabled(enable) {
    const wantOn = Boolean(enable);
    const plugin = getNativePlugin();

    if (isNativeAndroid() && plugin) {
      // Strictly ensure web motion listener is NEVER active on Android
      stopWebMotionListener();
      try {
        let res = null;
        if (wantOn && typeof plugin.startTracker === "function") {
          res = await plugin.startTracker();
        } else if (!wantOn && typeof plugin.stopTracker === "function") {
          res = await plugin.stopTracker();
        }
        // Always read authoritative status back from native (never assume)
        await syncStatus();
        await syncToday();
        return {
          enabled: runtimeState.counterEnabled,
          permissionDenied: Boolean(res && res.permissionDenied),
          sensorUnavailable: Boolean(res && res.sensorUnavailable),
          reason: res && res.reason ? String(res.reason) : "",
        };
      } catch (e) {
        runtimeState.lastError = e && e.message ? String(e.message) : "Toggle failed";
        await syncStatus();
        return {
          enabled: runtimeState.counterEnabled,
          permissionDenied: true,
          reason: runtimeState.lastError,
        };
      }
    }

    // Pure web browser fallback (outside Android app)
    runtimeState.counterEnabled = wantOn;
    try {
      localStorage.setItem(KEY_WEB_ENABLED, String(wantOn));
    } catch (_) {}
    if (wantOn) {
      startWebMotionListener();
    } else {
      stopWebMotionListener();
    }
    recalculateAll();
    return { enabled: runtimeState.counterEnabled, permissionDenied: false, reason: "" };
  }

  async function toggleCounter() {
    // Read current authoritative status first if on native so we never toggle blindly
    if (isNativeAndroid()) {
      await syncStatus();
    }
    return setCounterEnabled(!runtimeState.counterEnabled);
  }

  function addManualSteps(amount) {
    const add = safeInt(amount, 0);
    if (add <= 0) return false;
    const todayKey = getISTDateKey(new Date());

    const manualDays = getManualDaysMap();
    manualDays[todayKey] = safeNonNegInt(manualDays[todayKey]) + add;
    safeSetJSON(KEY_MANUAL_DAYS, manualDays);

    const log = safeGetJSON(KEY_MANUAL_LOG, []);
    const arr = Array.isArray(log) ? log : [];
    arr.push({
      id: `man_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      dateKey: todayKey,
      amount: add,
      timestamp: Date.now(),
    });
    // Keep most recent 500 manual log entries
    if (arr.length > 500) {
      arr.splice(0, arr.length - 500);
    }
    safeSetJSON(KEY_MANUAL_LOG, arr);

    // Never overwrite native sensor total — only update legacy display mirror
    mirrorLegacyKeyNonLowering(todayKey);
    recalculateAll();
    return true;
  }

  async function resetAllData() {
    stopWebMotionListener();

    // Remove all step_* / steps_* / legacy step keys in localStorage
    try {
      const keysToRemove = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (
          key &&
          (key.startsWith("steps_") ||
            key.startsWith("step_") ||
            key === KEY_LEGACY_GOAL ||
            key === "lifeflow_steps_today")
        ) {
          keysToRemove.push(key);
        }
      }
      for (let i = 0; i < keysToRemove.length; i++) {
        localStorage.removeItem(keysToRemove[i]);
      }
    } catch (_) {}

    runtimeState.counterEnabled = false;
    runtimeState.serviceRunning = false;
    runtimeState.nativeTodaySteps = 0;
    runtimeState.baseline = -1;
    runtimeState.lastRaw = -1;
    runtimeState.todayHourly = new Array(24).fill(0);
    runtimeState.dateKey = getISTDateKey(new Date());

    const plugin = getNativePlugin();
    if (plugin && typeof plugin.resetAll === "function") {
      try {
        await plugin.resetAll();
      } catch (e) {
        runtimeState.lastError = e && e.message ? String(e.message) : "resetAll failed";
      }
    }

    await syncStatus();
    await syncToday();
    recalculateAll();
  }

  function getDebugInfo() {
    const todayKey = getISTDateKey(new Date());
    const profile = getProfile();
    const nativeToday = getNativeStepsForDateKey(todayKey);
    const manualToday = getManualStepsForDateKey(todayKey);
    const webToday = getTotalStepsForDateKey(todayKey);

    let lastSyncFormatted = "Never";
    if (runtimeState.lastSyncMs > 0) {
      try {
        lastSyncFormatted = new Date(runtimeState.lastSyncMs).toLocaleTimeString("en-IN", {
          timeZone: IST_TZ,
          hour12: true,
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        });
      } catch (_) {
        lastSyncFormatted = new Date(runtimeState.lastSyncMs).toISOString();
      }
    }

    return {
      nativeToday,
      webToday,
      manualToday,
      counterEnabled: Boolean(runtimeState.counterEnabled),
      serviceRunning: Boolean(runtimeState.serviceRunning),
      lastSyncTime: lastSyncFormatted,
      lastSyncMs: runtimeState.lastSyncMs,
      sensorType: runtimeState.sensorType || "NONE",
      baseline: runtimeState.baseline,
      lastRaw: runtimeState.lastRaw,
      dateKey: runtimeState.dateKey || todayKey,
      goal: profile.goal,
      heightCm: profile.heightCm,
      weightKg: profile.weightKg,
      isNativeAndroid: isNativeAndroid(),
    };
  }

  function scheduleWebMidnightRefresh() {
    if (midnightTimerId !== null) {
      clearTimeout(midnightTimerId);
      midnightTimerId = null;
    }
    const delay = getMsUntilNextISTMidnight();
    midnightTimerId = setTimeout(async () => {
      await syncAll();
      scheduleWebMidnightRefresh();
    }, delay);
  }

  async function init(onRecalculate) {
    if (typeof onRecalculate === "function") {
      subscribe(onRecalculate);
    }
    if (initialized) {
      await syncAll();
      return;
    }
    initialized = true;

    // Ensure web motion is completely disabled on Android
    if (isNativeAndroid()) {
      stopWebMotionListener();
    }

    const plugin = getNativePlugin();

    // Subscribe to native "stepUpdate" event -> call getToday() & refresh all UI via recalculateAll()
    if (plugin && typeof plugin.addListener === "function") {
      try {
        plugin.addListener("stepUpdate", () => {
          syncToday();
        });
      } catch (_) {}
    }

    // Sync on resume / visibility / focus
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") {
          syncAll();
        }
      });
    }
    if (typeof global.addEventListener === "function") {
      global.addEventListener("focus", () => {
        syncAll();
      });
    }
    // Capacitor App plugin resume listener (if installed)
    try {
      const appPlugin = global.Capacitor && global.Capacitor.Plugins && global.Capacitor.Plugins.App;
      if (appPlugin && typeof appPlugin.addListener === "function") {
        appPlugin.addListener("appStateChange", (state) => {
          if (state && state.isActive) {
            syncAll();
          }
        });
        appPlugin.addListener("resume", () => {
          syncAll();
        });
      }
    } catch (_) {}

    scheduleWebMidnightRefresh();

    // Push app profile (goal, heightCm, weightKg) to native so widget & notification match app immediately
    const profile = getProfile();
    if (plugin && typeof plugin.setProfile === "function") {
      try {
        await plugin.setProfile({
          goal: profile.goal,
          heightCm: profile.heightCm,
          weightKg: profile.weightKg,
        });
      } catch (_) {}
    }

    // Initial full sync (status + today + history)
    await syncAll();
  }

  global.StepSource = {
    DEFAULT_GOAL,
    DEFAULT_HEIGHT_CM,
    DEFAULT_WEIGHT_KG,
    getISTDateKey,
    formatDateKeyFromYMD,
    shiftISTDateKey,
    getDayOfWeekFromDateKey,
    isNativeAndroid,
    getProfile,
    setProfile,
    computeDistanceKm,
    computeCalories,
    getNativeStepsForDateKey,
    getManualStepsForDateKey,
    getTotalStepsForDateKey,
    getTodaySummary,
    calculateStreak,
    getDebugInfo,
    subscribe,
    recalculateAll,
    syncStatus,
    syncToday,
    syncHistory,
    syncAll,
    setCounterEnabled,
    toggleCounter,
    addManualSteps,
    resetAllData,
    init,
  };
})(window);
