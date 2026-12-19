/**
 * MeShine Workout Tracker - Smart Features & Polish Module
 * File: workoutSmart.js
 *
 * Implements:
 * (A) Workout Preferences (Rest timer settings, overrides, wake lock, kg/lb unit)
 * (B) Weekly Summary Share Card (HTML5 Canvas Portrait Card, Web Share API, PNG download)
 * (C) Data Export and Import (Full JSON backup, CSV set-by-set, Merge / Replace)
 * (D) Performance, Stability & Edge Cases (Pagination, safe storage, timestamp rest timers)
 * (E) Smart Features: Progressive Overload, Plate Calculator, PR Celebration,
 *     Muscle Recovery Map, Plateau & Deload Alerts.
 */

(function (window, document) {
  "use strict";

  // =========================================================================
  // CONSTANTS & MUSCLE DEFINITIONS
  // =========================================================================
  const MUSCLE_GROUPS = [
    "Chest", "Back", "Shoulders", "Biceps", "Triceps",
    "Forearms", "Core", "Quads", "Hamstrings", "Glutes", "Calves"
  ];

  const STANDARD_PLATES = [25, 20, 15, 10, 5, 2.5, 1.25, 1];

  const STORAGE_KEYS = {
    PREFERENCES: "workout_preferences",
    PLATE_SETTINGS: "workout_plate_settings",
    PLATEAU_DISMISSED: "workout_plateau_dismissed",
    DELOAD_DISMISSED: "workout_deload_dismissed",
    WORKOUTS: "lifeflow_premium_workouts",
    PRS: "workout_prs",
    ROUTINES: "workout_routines",
    CUSTOM_EXERCISES: "workout_custom_exercises",
    FAVORITES: "workout_favorites",
    BODY_LOG: "workout_body_weight_log",
    BODY_MEASUREMENTS: "workout_body_measurements",
    BODY_METRICS: "lifeflow_workout_metrics"
  };

  const DEFAULT_PREFERENCES = {
    defaultRestSeconds: 90,
    exerciseRestOverrides: {},
    soundEnabled: true,
    vibrationEnabled: true,
    autoStartRestTimer: true,
    keepAwake: true,
    weightUnit: "kg", // "kg" or "lb"
    defaultBarWeight: 20 // 15 or 20
  };

  // State
  let activeSelectedMuscle = "Chest";
  let plateCalcState = {
    targetWeight: 60,
    barWeight: 20,
    availablePlates: [...STANDARD_PLATES]
  };

  let weeklySummaryWeekOffset = 0; // 0 = this week, -1 = last week
  let screenWakeLock = null;
  let pendingImportData = null;
  let toastTimeoutId = null;
  let toastRemoveTimeoutId = null;
  let prConfettiTimeoutId = null;
  let prToastTimeoutId = null;
  let prToastRemoveTimeoutId = null;
  let alertDismissVersion = 0;
  const corruptedToastShown = new Set();

  // Derived data cache (invalidated when workouts change or day rolls over)
  const IST_OFFSET_MS = 5.5 * 3600 * 1000;
  let derivedCache = {
    revision: -1,
    dayKey: "",
    recoveryAt: 0,
    recoveryMap: null,
    weeklyStats: {},
    alertKey: "",
    alertResult: undefined
  };

  // Preload MeShine logo for Weekly Summary Canvas
  let meshineLogoImg = null;
  let meshineLogoLoaded = false;
  if (typeof Image !== "undefined") {
    try {
      meshineLogoImg = new Image();
      meshineLogoImg.onload = () => {
        meshineLogoLoaded = true;
        const modal = document.getElementById("workoutWeeklySummaryModal");
        if (modal && modal.classList.contains("open")) {
          updateWeeklySummaryModal();
        }
      };
      meshineLogoImg.onerror = () => {
        meshineLogoLoaded = false;
      };
      meshineLogoImg.src = "logo.png";
    } catch (e) {}
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function getWorkoutRevision() {
    return typeof window.getWorkoutDataRevision === "function"
      ? window.getWorkoutDataRevision()
      : 0;
  }

  function invalidateCaches() {
    derivedCache.revision = -1;
    derivedCache.recoveryMap = null;
    derivedCache.recoveryAt = 0;
    derivedCache.weeklyStats = {};
    derivedCache.alertKey = "";
    derivedCache.alertResult = undefined;
  }

  function cleanupActiveTimers() {
    if (prConfettiTimeoutId) {
      clearTimeout(prConfettiTimeoutId);
      prConfettiTimeoutId = null;
    }
    if (prToastTimeoutId) {
      clearTimeout(prToastTimeoutId);
      prToastTimeoutId = null;
    }
    if (prToastRemoveTimeoutId) {
      clearTimeout(prToastRemoveTimeoutId);
      prToastRemoveTimeoutId = null;
    }
    const overlay = document.getElementById("workoutPrCelebrationOverlay");
    if (overlay) overlay.innerHTML = "";
  }

  // Asia/Kolkata (UTC+05:30, no DST) deterministic date helpers
  function getISTParts(dateInput = Date.now()) {
    let ms = typeof dateInput === "number" ? dateInput : Date.now();
    if (dateInput instanceof Date) ms = dateInput.getTime();
    else if (typeof dateInput === "string") {
      const parsed = parseWorkoutDateSafely(dateInput);
      ms = parsed ? parsed.getTime() : Date.now();
    }
    if (isNaN(ms)) ms = Date.now();
    const shifted = new Date(ms + IST_OFFSET_MS);
    const year = shifted.getUTCFullYear();
    const month = shifted.getUTCMonth() + 1;
    const day = shifted.getUTCDate();
    const weekdayIdx = (shifted.getUTCDay() + 6) % 7; // Mon=0..Sun=6
    const ymd = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    return { year, month, day, weekdayIdx, ymd, ms };
  }

  function getISTYMD(dateInput = Date.now()) {
    return getISTParts(dateInput).ymd;
  }

  function parseWorkoutDateSafely(str) {
    if (!str) return null;
    if (str instanceof Date && !isNaN(str.getTime())) return str;
    if (typeof str === "number" && !isNaN(str)) return new Date(str);
    if (typeof str !== "string") return null;
    const trimmed = str.trim();
    if (!trimmed) return null;

    // YYYY-MM-DD (date-only): anchor at IST noon so it never shifts day
    const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
    if (ymdMatch) {
      const y = parseInt(ymdMatch[1], 10);
      const m = parseInt(ymdMatch[2], 10);
      const d = parseInt(ymdMatch[3], 10);
      return new Date(Date.UTC(y, m - 1, d, 12, 0, 0) - IST_OFFSET_MS);
    }

    // D/M/YYYY or M/D/YYYY
    if (trimmed.includes("/") && !trimmed.includes("T")) {
      const parts = trimmed.split("/");
      if (parts.length === 3) {
        const p0 = parseInt(parts[0], 10);
        const p1 = parseInt(parts[1], 10);
        const p2 = parseInt(parts[2], 10);
        if (!isNaN(p0) && !isNaN(p1) && !isNaN(p2) && p2 >= 1970) {
          // Prefer DD/MM/YYYY for India/en-IN when day <= 31 and month <= 12
          if (p1 >= 1 && p1 <= 12 && p0 >= 1 && p0 <= 31) {
            return new Date(Date.UTC(p2, p1 - 1, p0, 12, 0, 0) - IST_OFFSET_MS);
          }
          if (p0 >= 1 && p0 <= 12 && p1 >= 1 && p1 <= 31) {
            return new Date(Date.UTC(p2, p0 - 1, p1, 12, 0, 0) - IST_OFFSET_MS);
          }
        }
      }
    }

    const d = new Date(trimmed);
    if (!isNaN(d.getTime())) return d;
    return null;
  }

  // =========================================================================
  // SAFE STORAGE HELPERS (Catch QuotaExceededError & Corrupted JSON)
  // =========================================================================
  function safeGetItem(key, defaultVal = null) {
    try {
      const val = localStorage.getItem(key);
      return val === null || val === undefined ? defaultVal : val;
    } catch (e) {
      return defaultVal;
    }
  }

  function safeRemoveItem(key) {
    try {
      localStorage.removeItem(key);
      return true;
    } catch (e) {
      return false;
    }
  }

  function safeGetJSON(key, defaultVal = null) {
    try {
      const val = localStorage.getItem(key);
      if (val === null || val === undefined || val === "") return defaultVal;
      return JSON.parse(val);
    } catch (e) {
      if (!corruptedToastShown.has(key)) {
        corruptedToastShown.add(key);
        showSmartToast("⚠️ Corrupted workout data detected; using safe defaults.", 2800);
      }
      return defaultVal;
    }
  }

  function safeSetJSON(key, val) {
    try {
      localStorage.setItem(key, typeof val === "string" ? val : JSON.stringify(val));
      return true;
    } catch (e) {
      showSmartToast("⚠️ Storage full: unable to save workout data.", 3000);
      return false;
    }
  }

  function showSmartToast(msg, duration = 2200) {
    if (!document.body) return;
    if (toastTimeoutId) clearTimeout(toastTimeoutId);
    if (toastRemoveTimeoutId) clearTimeout(toastRemoveTimeoutId);

    const existing = document.querySelector(".workout-smart-generic-toast");
    if (existing) existing.remove();

    const toast = document.createElement("div");
    toast.className = "workout-smart-generic-toast";
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    toast.textContent = msg;
    document.body.appendChild(toast);

    (window.requestAnimationFrame || window.setTimeout)(() => toast.classList.add("show"), 16);
    toastTimeoutId = setTimeout(() => {
      toast.classList.remove("show");
      toastRemoveTimeoutId = setTimeout(() => {
        if (toast.remove) toast.remove();
        else if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 300);
    }, duration);
  }

  // =========================================================================
  // SCOPED CSS INJECTION (Navy Background, Crimson Accent, 60fps Animations)
  // =========================================================================
  function injectSmartStyles() {
    if (document.getElementById("workout-smart-styles")) return;
    const styleEl = document.createElement("style");
    styleEl.id = "workout-smart-styles";
    styleEl.textContent = `
      /* --- Feature A: Progressive Overload Chip --- */
      .workout-overload-chip {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        margin-top: 4px;
        padding: 6px 14px;
        background: var(--accent-soft);
        border: 1px solid var(--accent-border);
        color: var(--accent);
        border-radius: var(--r-chip, 999px);
        font-family: var(--font-heading);
        font-size: 12px;
        font-weight: 800;
        text-transform: uppercase;
        cursor: pointer;
        min-height: 44px;
        transition: transform 0.15s ease, background-color 0.2s ease, border-color 0.2s ease;
        text-align: left;
      }
      .workout-overload-chip:hover {
        background: var(--accent);
        border-color: var(--accent);
        color: #ffffff;
      }
      .workout-overload-chip:active {
        transform: scale(0.97);
      }

      /* Quick plate calc trigger next to weight input */
      .workout-plate-calc-btn-row {
        background: none;
        border: none;
        color: var(--text-muted, #64748b);
        cursor: pointer;
        font-size: 0.8125rem;
        padding: 0 2px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        border-radius: 6px;
        transition: color 0.2s ease, background-color 0.2s ease;
        min-width: 30px;
        min-height: 44px;
        flex-shrink: 0;
      }
      .workout-plate-calc-btn-row:hover {
        color: var(--text, #f8fafc);
        background: rgba(255, 255, 255, 0.08);
      }

      /* Generic Modal Overlays (must sit above fullscreen active workout screen 999999) */
      .workout-smart-modal-overlay {
        position: fixed;
        inset: 0;
        background: var(--backdrop, rgba(0, 0, 0, 0.68));
        backdrop-filter: blur(4px);
        -webkit-backdrop-filter: blur(4px);
        z-index: 1000010;
        display: flex;
        align-items: flex-end;
        justify-content: center;
        opacity: 0;
        pointer-events: none;
        transition: opacity 0.25s ease;
      }
      .workout-smart-modal-overlay.open {
        opacity: 1;
        pointer-events: auto;
      }
      .workout-smart-sheet {
        background: var(--surface, #2a2e3a);
        border: 1px solid var(--border);
        border-bottom: none;
        border-radius: var(--r-sheet, 28px) var(--r-sheet, 28px) 0 0;
        width: 100%;
        max-width: 540px;
        max-height: 88vh;
        overflow-y: auto;
        padding: 1.25rem 1.25rem 2rem;
        box-shadow: var(--shadow-float);
        transform: translateY(100%);
        transition: transform 0.28s cubic-bezier(0.16, 1, 0.3, 1);
        display: flex;
        flex-direction: column;
        gap: 1.1rem;
      }
      .workout-smart-modal-overlay.open .workout-smart-sheet {
        transform: translateY(0);
      }
      .workout-smart-sheet-center {
        align-self: center;
        border-radius: var(--r-sheet, 28px);
        border-bottom: 1px solid var(--border);
        margin: auto;
        max-height: 90vh;
        transform: scale(0.95);
      }
      .workout-smart-modal-overlay.open .workout-smart-sheet-center {
        transform: scale(1);
      }
      .workout-weekly-fullscreen-sheet {
        background: var(--bg, #0b0f19);
        width: 100%;
        height: 100%;
        max-width: 520px;
        max-height: 100dvh;
        overflow-y: auto;
        padding: 1rem 1rem calc(1.25rem + env(safe-area-inset-bottom, 0));
        padding-top: calc(1rem + env(safe-area-inset-top, 0));
        display: flex;
        flex-direction: column;
        gap: 0.875rem;
        box-sizing: border-box;
        margin: auto;
      }
      @media (min-width: 600px) {
        .workout-weekly-fullscreen-sheet {
          height: auto;
          max-height: 92vh;
          border-radius: 20px;
          border: 1px solid var(--border, #1e293b);
          background: var(--bg-card, #131a2a);
        }
      }
      .workout-smart-modal-overlay :where(button, input, select):focus-visible,
      .muscle-path:focus-visible {
        outline: 2px solid var(--accent);
        outline-offset: 2px;
      }
      .workout-switch input:focus-visible + .workout-slider {
        outline: 2px solid var(--accent);
        outline-offset: 2px;
      }
      .workout-smart-modal-overlay button,
      .workout-pref-chip,
      .workout-muscle-pill,
      .workout-overload-chip,
      .workout-plate-calc-btn-row,
      .workout-smart-alert-dismiss-btn,
      .workout-btn-suggested-routine {
        touch-action: manipulation;
      }
      .workout-smart-modal-overlay .btn-icon--sm {
        min-width: 44px;
        min-height: 44px;
      }
      .workout-smart-handle {
        width: 44px;
        height: 5px;
        background: var(--border, #334155);
        border-radius: 9999px;
        margin: 0 auto -0.25rem;
      }
      .workout-smart-modal-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .workout-smart-modal-title {
        margin: 0;
        font-size: 1.15rem;
        font-weight: 700;
        color: var(--text, #f8fafc);
        display: flex;
        align-items: center;
        gap: 8px;
      }

      /* Preference Rows */
      .workout-pref-group {
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding-bottom: 8px;
        border-bottom: 1px solid var(--border-light, #162032);
      }
      .workout-pref-group:last-child {
        border-bottom: none;
        padding-bottom: 0;
      }
      .workout-pref-group label {
        font-size: 0.875rem;
        font-weight: 700;
        color: var(--text, #f8fafc);
      }
      .workout-pref-group small {
        font-size: 0.75rem;
        color: var(--text-secondary, #94a3b8);
        line-height: 1.35;
      }
      .workout-pref-toggle-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        min-height: 44px;
      }
      .workout-pref-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-top: 4px;
      }
      .workout-pref-chip {
        min-height: 44px;
        padding: 0 16px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        background: var(--surface-2);
        border: 1px solid var(--border);
        color: var(--text-muted);
        border-radius: var(--r-chip, 999px);
        font-family: var(--font-heading);
        font-size: 13px;
        font-weight: 800;
        text-transform: uppercase;
        cursor: pointer;
        transition: all 0.2s ease;
      }
      .workout-pref-chip.active {
        background: var(--accent);
        border-color: var(--accent);
        color: #ffffff;
      }

      /* Switch Component (44px accessible tap hit area) */
      .workout-switch {
        position: relative;
        display: inline-block;
        width: 48px;
        height: 28px;
        flex-shrink: 0;
        touch-action: manipulation;
      }
      .workout-switch::after {
        content: "";
        position: absolute;
        inset: -8px -4px;
      }
      .workout-switch input {
        opacity: 0;
        width: 0;
        height: 0;
      }
      .workout-slider {
        position: absolute;
        cursor: pointer;
        inset: 0;
        background-color: #334155;
        transition: 0.25s;
        border-radius: 9999px;
      }
      .workout-slider:before {
        position: absolute;
        content: "";
        height: 20px;
        width: 20px;
        left: 4px;
        bottom: 4px;
        background-color: white;
        transition: 0.25s;
        border-radius: 50%;
      }
      input:checked + .workout-slider {
        background-color: var(--accent);
      }
      input:checked + .workout-slider:before {
        transform: translateX(20px);
      }

      /* Plate Calculator Styles */
      .workout-plate-weight-input {
        width: 100%;
        height: 48px;
        background: var(--bg, #0b0f19);
        border: 1px solid var(--border, #1e293b);
        border-radius: var(--radius-sm, 12px);
        color: var(--text, #f8fafc);
        font-size: 1.25rem;
        font-weight: 700;
        padding: 0 1rem;
        outline: none;
        transition: border-color 0.2s;
      }
      .workout-plate-weight-input:focus {
        border-color: var(--accent);
        box-shadow: 0 0 0 3px var(--accent-soft);
      }
      .workout-plate-result-box {
        background: var(--bg, #0b0f19);
        border: 1px solid var(--border, #1e293b);
        border-radius: var(--radius-sm, 12px);
        padding: 1rem;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 10px;
        text-align: center;
      }
      .workout-plate-result-summary {
        font-size: 1.1rem;
        font-weight: 800;
        color: var(--text, #f8fafc);
      }
      .workout-plate-result-exact-badge {
        font-size: 0.75rem;
        font-weight: 700;
        padding: 2px 8px;
        border-radius: 9999px;
      }
      .workout-plate-result-exact-badge.exact {
        background: rgba(16, 185, 129, 0.15);
        color: #10b981;
      }
      .workout-plate-result-exact-badge.approx {
        background: rgba(245, 158, 11, 0.15);
        color: #f59e0b;
      }
      .workout-plate-barbell-svg-wrap {
        width: 100%;
        overflow-x: auto;
        padding: 6px 0;
      }

      /* PR Celebration Overlay & Toast */
      #workoutPrCelebrationOverlay {
        position: fixed;
        inset: 0;
        pointer-events: none;
        z-index: 1000020;
        overflow: hidden;
      }
      .workout-pr-confetti-piece {
        position: absolute;
        width: 10px;
        height: 10px;
        border-radius: 2px;
        animation: workoutPrFall 1.3s cubic-bezier(0.25, 0.46, 0.45, 0.94) forwards;
      }
      @keyframes workoutPrFall {
        0% { opacity: 1; transform: translateY(0) rotate(0deg) scale(1); }
        80% { opacity: 1; }
        100% { opacity: 0; transform: translateY(120vh) rotate(720deg) scale(0.6); }
      }
      .workout-pr-toast {
        position: fixed;
        top: 24px;
        left: 50%;
        transform: translateX(-50%) translateY(-20px);
        background: linear-gradient(135deg, #131a2a 0%, #1e1b4b 100%);
        border: 1.5px solid #f59e0b;
        color: #f8fafc;
        padding: 12px 20px;
        border-radius: 9999px;
        font-size: 0.9375rem;
        font-weight: 800;
        box-shadow: 0 10px 30px rgba(245, 158, 11, 0.35);
        display: flex;
        align-items: center;
        gap: 10px;
        z-index: 1000021;
        pointer-events: none;
        opacity: 0;
        transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.25s ease;
      }
      .workout-pr-toast.show {
        opacity: 1;
        transform: translateX(-50%) translateY(0);
      }
      .workout-smart-generic-toast {
        position: fixed;
        bottom: 30px;
        left: 50%;
        transform: translateX(-50%) translateY(20px);
        background: var(--bg-card, #131a2a);
        border: 1px solid var(--border, #1e293b);
        color: var(--text, #f8fafc);
        padding: 10px 18px;
        border-radius: 9999px;
        font-size: 0.875rem;
        font-weight: 600;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
        z-index: 1000022;
        pointer-events: none;
        opacity: 0;
        transition: all 0.25s ease;
      }
      .workout-smart-generic-toast.show {
        opacity: 1;
        transform: translateX(-50%) translateY(0);
      }
      @media (prefers-reduced-motion: reduce) {
        .workout-pr-confetti-piece { display: none !important; }
        .workout-pr-toast,
        .workout-smart-generic-toast,
        .workout-smart-modal-overlay,
        .workout-smart-sheet,
        .workout-overload-chip,
        .workout-pref-chip,
        .workout-slider,
        .workout-slider:before,
        .muscle-path,
        .workout-muscle-pill,
        .workout-smart-alert-card {
          transition: none !important;
          animation: none !important;
        }
      }

      /* Muscle Recovery Map */
      .workout-recovery-card {
        margin-top: 1rem;
        display: flex;
        flex-direction: column;
        gap: 14px;
      }
      .workout-recovery-map-container {
        display: flex;
        justify-content: center;
        align-items: center;
        background: var(--bg, #0b0f19);
        border: 1px solid var(--border, #1e293b);
        border-radius: var(--radius-sm, 12px);
        padding: 12px 6px;
      }
      .workout-recovery-svg {
        width: 100%;
        max-width: 330px;
        height: auto;
        display: block;
      }
      .muscle-path {
        cursor: pointer;
        transition: opacity 0.15s ease, filter 0.15s ease, stroke-width 0.15s ease;
      }
      .muscle-path:hover, .muscle-path.selected {
        filter: brightness(1.25) drop-shadow(0 0 4px rgba(255, 255, 255, 0.4));
        stroke: #ffffff !important;
        stroke-width: 1.75px !important;
      }
      .workout-recovery-legend {
        display: flex;
        justify-content: center;
        align-items: center;
        gap: 16px;
        font-size: 0.75rem;
        color: var(--text-secondary, #94a3b8);
        flex-wrap: wrap;
      }
      .workout-recovery-legend-item {
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
      .workout-recovery-dot {
        width: 9px;
        height: 9px;
        border-radius: 9999px;
      }
      .workout-recovery-dot.red { background: #ef4444; }
      .workout-recovery-dot.orange { background: #f59e0b; }
      .workout-recovery-dot.green { background: #10b981; }

      .workout-recovery-muscle-pills {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .workout-muscle-pill {
        min-height: 44px;
        padding: 0 14px;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        background: var(--surface-2);
        border: 1px solid var(--border);
        border-radius: var(--r-chip, 999px);
        color: var(--text);
        font-family: var(--font-heading);
        font-size: 13px;
        font-weight: 800;
        cursor: pointer;
        transition: border-color 0.2s ease, background 0.2s ease;
      }
      .workout-muscle-pill.selected {
        border-color: var(--accent);
        background: var(--accent);
        color: #ffffff;
      }

      .workout-recovery-info-box {
        background: var(--bg, #0b0f19);
        border: 1px solid var(--border, #1e293b);
        border-radius: var(--radius-sm, 12px);
        padding: 12px 14px;
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .workout-recovery-info-main strong {
        font-size: 0.9375rem;
        color: var(--text, #f8fafc);
        display: block;
      }
      .workout-recovery-info-main small {
        font-size: 0.75rem;
        color: var(--text-secondary, #94a3b8);
      }
      .workout-recovery-badge {
        padding: 4px 10px;
        border-radius: 9999px;
        font-size: 0.75rem;
        font-weight: 700;
        text-align: right;
      }
      .workout-recovery-badge.red { background: rgba(239, 68, 68, 0.15); color: #ef4444; }
      .workout-recovery-badge.orange { background: rgba(245, 158, 11, 0.15); color: #f59e0b; }
      .workout-recovery-badge.green { background: rgba(16, 185, 129, 0.15); color: #10b981; }

      .workout-recovery-suggestion-row {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding-top: 4px;
      }
      .workout-recovery-suggestion-text {
        font-size: 0.875rem;
        color: var(--text, #f8fafc);
      }
      .workout-recovery-suggestion-text strong { color: #10b981; }
      .workout-btn-suggested-routine {
        min-height: 44px;
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        font-weight: 700;
      }

      /* Plateau & Deload Alerts */
      .workout-smart-alert-card {
        background: var(--bg-card, #131a2a);
        border: 1px solid rgba(245, 158, 11, 0.4);
        border-left: 4px solid #f59e0b;
        border-radius: var(--radius-sm, 12px);
        padding: 14px;
        margin-top: 1rem;
        display: flex;
        flex-direction: column;
        gap: 8px;
        box-shadow: 0 4px 14px rgba(0, 0, 0, 0.25);
        animation: workoutFadeIn 0.3s ease;
      }
      .workout-smart-alert-card.alert--danger {
        border-color: rgba(239, 68, 68, 0.4);
        border-left-color: #ef4444;
      }
      .workout-smart-alert-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .workout-smart-alert-badge {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: 0.75rem;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: #f59e0b;
      }
      .workout-smart-alert-card.alert--danger .workout-smart-alert-badge { color: #ef4444; }
      .workout-smart-alert-msg {
        font-size: 0.875rem;
        line-height: 1.45;
        color: var(--text, #f8fafc);
        margin: 0;
      }
      .workout-smart-alert-dismiss-btn {
        min-height: 44px;
        min-width: 44px;
        padding: 0 14px;
        font-size: 0.8125rem;
        font-weight: 600;
        cursor: pointer;
      }

      @keyframes workoutFadeIn {
        from { opacity: 0; transform: translateY(-6px); }
        to { opacity: 1; transform: translateY(0); }
      }
    `;
    document.head.appendChild(styleEl);
  }

  // =========================================================================
  // SECTION A: WORKOUT PREFERENCES
  // Rest times, overrides, audio, vibration, wake lock, kg/lb unit
  // =========================================================================
  function getPreferences() {
    const saved = safeGetJSON(STORAGE_KEYS.PREFERENCES, {});
    return {
      ...DEFAULT_PREFERENCES,
      ...saved,
      exerciseRestOverrides: {
        ...(DEFAULT_PREFERENCES.exerciseRestOverrides || {}),
        ...(saved.exerciseRestOverrides || {})
      }
    };
  }

  function savePreferences(newPrefs) {
    const merged = { ...getPreferences(), ...newPrefs };
    safeSetJSON(STORAGE_KEYS.PREFERENCES, merged);

    // Keep wake lock in sync only when active workout screen is open
    const activeScreen = document.getElementById("workoutActiveScreen");
    const isActiveOpen = activeScreen && activeScreen.style.display !== "none";
    if (merged.keepAwake && isActiveOpen) {
      requestScreenWakeLock();
    } else if (!merged.keepAwake) {
      releaseScreenWakeLock();
    }

    // Refresh views if open
    if (typeof window.renderWorkouts === "function") {
      window.renderWorkouts();
    }
    if (typeof window.renderActiveExerciseCards === "function") {
      window.renderActiveExerciseCards();
    }
    if (typeof window.updateActiveVolumeDisplay === "function") {
      window.updateActiveVolumeDisplay();
    }

    return merged;
  }

  // Weight Unit Helpers (Data ALWAYS stored in kg internally)
  function getWeightUnit() {
    return getPreferences().weightUnit === "lb" ? "lb" : "kg";
  }

  function kgToLb(kg) {
    const val = parseFloat(kg);
    if (isNaN(val) || val <= 0) return 0;
    return Math.round(val * 2.20462 * 10) / 10;
  }

  function lbToKg(lb) {
    const val = parseFloat(lb);
    if (isNaN(val) || val <= 0) return 0;
    return Math.round((val / 2.20462) * 100) / 100;
  }

  function formatWeight(kgVal, withUnit = true) {
    const unit = getWeightUnit();
    const num = parseFloat(kgVal) || 0;
    const converted = unit === "lb" ? kgToLb(num) : Math.round(num * 10) / 10;
    return withUnit ? `${converted} ${unit}` : converted;
  }

  function getExerciseRestTime(exerciseName) {
    const prefs = getPreferences();
    if (exerciseName && prefs.exerciseRestOverrides && prefs.exerciseRestOverrides[exerciseName]) {
      return parseInt(prefs.exerciseRestOverrides[exerciseName], 10) || prefs.defaultRestSeconds || 90;
    }
    return prefs.defaultRestSeconds || 90;
  }

  // Screen Wake Lock API
  async function requestScreenWakeLock() {
    const prefs = getPreferences();
    if (!prefs.keepAwake) return;
    if (typeof navigator !== "undefined" && "wakeLock" in navigator && navigator.wakeLock) {
      try {
        if (!screenWakeLock) {
          screenWakeLock = await navigator.wakeLock.request("screen");
          screenWakeLock.addEventListener("release", () => {
            screenWakeLock = null;
          });
        }
      } catch (e) {
        // Ignored safely if not supported or denied
      }
    }
  }

  async function releaseScreenWakeLock() {
    if (screenWakeLock) {
      try {
        await screenWakeLock.release();
      } catch (e) {}
      screenWakeLock = null;
    }
  }

  // Visibility change re-acquires wake lock if active workout is running
  if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
    document.addEventListener("visibilitychange", async () => {
      if (document.visibilityState === "visible") {
        const activeScreen = document.getElementById("workoutActiveScreen");
        if (activeScreen && activeScreen.style.display !== "none") {
          await requestScreenWakeLock();
        }
      }
    });
  }

  // Preferences Bottom Sheet UI
  function openPreferencesSheet() {
    injectSmartStyles();
    const prefs = getPreferences();

    let modal = document.getElementById("workoutPreferencesModal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "workoutPreferencesModal";
      modal.className = "workout-smart-modal-overlay";
      modal.setAttribute("role", "dialog");
      modal.setAttribute("aria-modal", "true");
      modal.setAttribute("aria-labelledby", "workoutPreferencesTitle");
      modal.innerHTML = `
        <div class="workout-smart-sheet">
          <div class="workout-smart-handle"></div>
          <div class="workout-smart-modal-header">
            <h3 class="workout-smart-modal-title" id="workoutPreferencesTitle"><span aria-hidden="true">⚙️</span> Workout Preferences</h3>
            <button type="button" class="btn-icon btn-icon--sm" id="btnCloseWorkoutPreferences" aria-label="Close Workout Preferences">✕</button>
          </div>

          <!-- 1. Default Rest Time -->
          <div class="workout-pref-group">
            <label>Default Rest Timer</label>
            <small>Rest time automatically suggested between sets.</small>
            <div class="workout-pref-chips" id="prefRestPresets">
              <button type="button" class="workout-pref-chip" data-secs="30" aria-pressed="false">30s</button>
              <button type="button" class="workout-pref-chip" data-secs="60" aria-pressed="false">60s</button>
              <button type="button" class="workout-pref-chip" data-secs="90" aria-pressed="false">90s</button>
              <button type="button" class="workout-pref-chip" data-secs="120" aria-pressed="false">120s</button>
              <button type="button" class="workout-pref-chip" data-secs="180" aria-pressed="false">180s</button>
            </div>
            <div style="display:flex; align-items:center; gap:8px; margin-top:6px;">
              <label for="prefCustomRestInput" style="font-size:0.8125rem; font-weight:600; color:var(--text-secondary);">Custom seconds:</label>
              <input type="number" id="prefCustomRestInput" min="5" max="600" step="5" class="input" style="width:96px; min-height:44px; text-align:center;" />
            </div>
          </div>

          <!-- 2. Audio & Vibration -->
          <div class="workout-pref-group">
            <div class="workout-pref-toggle-row">
              <div>
                <label for="prefSoundSwitch" style="cursor:pointer;">Timer Chime Sound</label>
                <small style="display:block;">Play pleasant audio chime when rest ends</small>
              </div>
              <label class="workout-switch">
                <input type="checkbox" id="prefSoundSwitch" />
                <span class="workout-slider"></span>
              </label>
            </div>
          </div>

          <div class="workout-pref-group">
            <div class="workout-pref-toggle-row">
              <div>
                <label for="prefVibrateSwitch" style="cursor:pointer;">Timer Vibration</label>
                <small style="display:block;">Vibrate device on timer finish & PR</small>
              </div>
              <label class="workout-switch">
                <input type="checkbox" id="prefVibrateSwitch" />
                <span class="workout-slider"></span>
              </label>
            </div>
          </div>

          <!-- 3. Auto-start Rest Timer -->
          <div class="workout-pref-group">
            <div class="workout-pref-toggle-row">
              <div>
                <label for="prefAutoRestSwitch" style="cursor:pointer;">Auto-Start Rest Timer</label>
                <small style="display:block;">Start timer automatically after ticking set</small>
              </div>
              <label class="workout-switch">
                <input type="checkbox" id="prefAutoRestSwitch" />
                <span class="workout-slider"></span>
              </label>
            </div>
          </div>

          <!-- 4. Keep Screen Awake -->
          <div class="workout-pref-group">
            <div class="workout-pref-toggle-row">
              <div>
                <label for="prefWakeLockSwitch" style="cursor:pointer;">Keep Screen Awake</label>
                <small style="display:block;">Prevent screen sleep during workout (Wake Lock)</small>
              </div>
              <label class="workout-switch">
                <input type="checkbox" id="prefWakeLockSwitch" />
                <span class="workout-slider"></span>
              </label>
            </div>
          </div>

          <!-- 5. Weight Unit: kg vs lb -->
          <div class="workout-pref-group">
            <label>Weight Unit</label>
            <small>All records remain safely stored in kg; only display converts.</small>
            <div class="workout-pref-chips">
              <button type="button" class="workout-pref-chip" id="prefUnitKg" data-unit="kg">Kilograms (kg)</button>
              <button type="button" class="workout-pref-chip" id="prefUnitLb" data-unit="lb">Pounds (lb)</button>
            </div>
          </div>

          <!-- 6. Default Bar Weight for Plate Calc -->
          <div class="workout-pref-group">
            <label>Plate Calculator Bar Weight</label>
            <div class="workout-pref-chips">
              <button type="button" class="workout-pref-chip" id="prefBar20" data-bar="20">Olympic (20 kg)</button>
              <button type="button" class="workout-pref-chip" id="prefBar15" data-bar="15">Standard (15 kg)</button>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(modal);

      modal.addEventListener("click", (e) => {
        if (e.target === modal) closePreferencesSheet();
      });
      document.getElementById("btnCloseWorkoutPreferences").addEventListener("click", closePreferencesSheet);

      // Event Handlers for Preferences
      document.querySelectorAll("#prefRestPresets button").forEach((btn) => {
        btn.addEventListener("click", () => {
          const secs = parseInt(btn.getAttribute("data-secs"), 10);
          savePreferences({ defaultRestSeconds: secs });
          updatePreferencesSheetDisplay();
        });
      });

      const customRestInput = document.getElementById("prefCustomRestInput");
      customRestInput.setAttribute("aria-label", "Custom default rest seconds");
      const applyCustomRest = () => {
        const raw = parseInt(customRestInput.value, 10);
        if (isNaN(raw) || raw < 5 || raw > 600) {
          const clamped = isNaN(raw) ? (getPreferences().defaultRestSeconds || 90) : Math.max(5, Math.min(600, raw));
          if (!isNaN(raw) && raw <= 0) {
            showSmartToast("Rest time must be between 5 and 600 seconds.");
            customRestInput.value = getPreferences().defaultRestSeconds || 90;
            return;
          }
          savePreferences({ defaultRestSeconds: clamped });
          updatePreferencesSheetDisplay();
          return;
        }
        savePreferences({ defaultRestSeconds: raw });
        updatePreferencesSheetDisplay();
      };
      customRestInput.addEventListener("change", applyCustomRest);
      customRestInput.addEventListener("blur", applyCustomRest);

      document.getElementById("prefSoundSwitch").addEventListener("change", (e) => {
        savePreferences({ soundEnabled: e.target.checked });
      });

      document.getElementById("prefVibrateSwitch").addEventListener("change", (e) => {
        savePreferences({ vibrationEnabled: e.target.checked });
      });

      document.getElementById("prefAutoRestSwitch").addEventListener("change", (e) => {
        savePreferences({ autoStartRestTimer: e.target.checked });
      });

      document.getElementById("prefWakeLockSwitch").addEventListener("change", (e) => {
        savePreferences({ keepAwake: e.target.checked });
      });

      document.getElementById("prefUnitKg").addEventListener("click", () => {
        savePreferences({ weightUnit: "kg" });
        updatePreferencesSheetDisplay();
      });

      document.getElementById("prefUnitLb").addEventListener("click", () => {
        savePreferences({ weightUnit: "lb" });
        updatePreferencesSheetDisplay();
      });

      document.getElementById("prefBar20").addEventListener("click", () => {
        savePreferences({ defaultBarWeight: 20 });
        savePlateSettings({ ...getPlateSettings(), barWeight: 20 });
        updatePreferencesSheetDisplay();
      });

      document.getElementById("prefBar15").addEventListener("click", () => {
        savePreferences({ defaultBarWeight: 15 });
        savePlateSettings({ ...getPlateSettings(), barWeight: 15 });
        updatePreferencesSheetDisplay();
      });
    }

    updatePreferencesSheetDisplay();
    openSmartModalWithFocus(modal, "#btnCloseWorkoutPreferences", closePreferencesSheet);
  }

  function closePreferencesSheet() {
    const modal = document.getElementById("workoutPreferencesModal");
    closeSmartModalWithFocus(modal);
  }

  function updatePreferencesSheetDisplay() {
    const prefs = getPreferences();

    // Rest presets
    document.querySelectorAll("#prefRestPresets button").forEach((btn) => {
      const s = parseInt(btn.getAttribute("data-secs"), 10);
      const isAct = s === prefs.defaultRestSeconds;
      btn.classList.toggle("active", isAct);
      btn.setAttribute("aria-pressed", String(isAct));
    });

    const customInput = document.getElementById("prefCustomRestInput");
    if (customInput) customInput.value = prefs.defaultRestSeconds || 90;

    // Switches
    const soundEl = document.getElementById("prefSoundSwitch");
    if (soundEl) soundEl.checked = !!prefs.soundEnabled;

    const vibrateEl = document.getElementById("prefVibrateSwitch");
    if (vibrateEl) vibrateEl.checked = !!prefs.vibrationEnabled;

    const autoRestEl = document.getElementById("prefAutoRestSwitch");
    if (autoRestEl) autoRestEl.checked = !!prefs.autoStartRestTimer;

    const wakeLockEl = document.getElementById("prefWakeLockSwitch");
    if (wakeLockEl) wakeLockEl.checked = !!prefs.keepAwake;

    // Unit
    const unitKg = document.getElementById("prefUnitKg");
    const unitLb = document.getElementById("prefUnitLb");
    if (unitKg && unitLb) {
      const isLb = prefs.weightUnit === "lb";
      unitKg.classList.toggle("active", !isLb);
      unitLb.classList.toggle("active", isLb);
      unitKg.setAttribute("aria-pressed", String(!isLb));
      unitLb.setAttribute("aria-pressed", String(isLb));
    }

    // Bar weight
    const bar20 = document.getElementById("prefBar20");
    const bar15 = document.getElementById("prefBar15");
    if (bar20 && bar15) {
      const is15 = prefs.defaultBarWeight === 15;
      bar20.classList.toggle("active", !is15);
      bar15.classList.toggle("active", is15);
      bar20.setAttribute("aria-pressed", String(!is15));
      bar15.setAttribute("aria-pressed", String(is15));
    }
  }

  let activeSmartModalStack = [];
  function onSmartModalKeydown(e) {
    if (e.key === "Escape" && activeSmartModalStack.length > 0) {
      const top = activeSmartModalStack[activeSmartModalStack.length - 1];
      if (top && typeof top.closeFn === "function") {
        e.preventDefault();
        top.closeFn();
      }
    }
  }

  function openSmartModalWithFocus(modal, focusSelector, closeFn) {
    if (!modal) return;
    const invoker = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!activeSmartModalStack.some((item) => item.modal === modal)) {
      activeSmartModalStack.push({ modal, invoker, closeFn });
    }
    if (window.MeShineNav && typeof window.MeShineNav.registerOverlay === "function") {
      const overlayId = "smart:" + (modal.id || "modal");
      window.MeShineNav.registerOverlay(
        overlayId,
        typeof closeFn === "function" ? closeFn : () => closeSmartModalWithFocus(modal),
        {
          isAlive: () =>
            document.body.contains(modal) &&
            activeSmartModalStack.some((item) => item.modal === modal),
        }
      );
    }
    if (activeSmartModalStack.length === 1) {
      document.addEventListener("keydown", onSmartModalKeydown);
    }
    (window.requestAnimationFrame || window.setTimeout)(() => {
      modal.classList.add("open");
      const target = focusSelector ? modal.querySelector(focusSelector) : null;
      if (target && typeof target.focus === "function") target.focus();
    }, 16);
  }

  function closeSmartModalWithFocus(modal) {
    if (!modal) return;
    modal.classList.remove("open");
    if (window.MeShineNav && typeof window.MeShineNav.unregisterOverlay === "function") {
      window.MeShineNav.unregisterOverlay("smart:" + (modal.id || "modal"));
    }
    const idx = activeSmartModalStack.findIndex((item) => item.modal === modal);
    let invoker = null;
    if (idx >= 0) {
      invoker = activeSmartModalStack[idx].invoker;
      activeSmartModalStack.splice(idx, 1);
    }
    if (activeSmartModalStack.length === 0) {
      document.removeEventListener("keydown", onSmartModalKeydown);
    }
    if (invoker && document.contains(invoker) && typeof invoker.focus === "function") {
      try { invoker.focus(); } catch (e) {}
    }
  }

  // Per-Exercise Custom Rest Override Prompt
  function promptExerciseRestTime(exerciseName) {
    if (!exerciseName) return;
    injectSmartStyles();
    const prefs = getPreferences();
    const currentOverride = prefs.exerciseRestOverrides[exerciseName] || prefs.defaultRestSeconds || 90;

    let modal = document.getElementById("workoutExerciseRestModal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "workoutExerciseRestModal";
      modal.className = "workout-smart-modal-overlay";
      modal.setAttribute("role", "dialog");
      modal.setAttribute("aria-modal", "true");
      modal.setAttribute("aria-labelledby", "restOverrideTitle");
      modal.innerHTML = `
        <div class="workout-smart-sheet">
          <div class="workout-smart-handle"></div>
          <div class="workout-smart-modal-header">
            <h3 class="workout-smart-modal-title" id="restOverrideTitle">⏱️ Custom Rest Time</h3>
            <button type="button" class="btn-icon btn-icon--sm" id="btnCloseExerciseRestModal" aria-label="Close">✕</button>
          </div>
          <p id="restOverrideSubtitle" style="font-size:0.8125rem; color:var(--text-secondary); margin:0;">
            Set rest countdown specifically for this exercise.
          </p>

          <div class="workout-pref-chips" id="exRestPresets">
            <button type="button" class="workout-pref-chip" data-s="45">45s</button>
            <button type="button" class="workout-pref-chip" data-s="60">60s</button>
            <button type="button" class="workout-pref-chip" data-s="90">90s</button>
            <button type="button" class="workout-pref-chip" data-s="120">120s</button>
            <button type="button" class="workout-pref-chip" data-s="180">180s</button>
          </div>

          <div style="display:flex; gap:8px; align-items:center;">
            <input type="number" id="exRestCustomInput" placeholder="Seconds" min="10" max="600" class="input" style="flex:1; min-height:44px; text-align:center;" />
            <button type="button" class="btn btn--primary" id="btnSaveExRest" style="min-height:44px;">Save</button>
          </div>

          <button type="button" class="btn btn--ghost" id="btnClearExRest" style="width:100%; min-height:44px; color:var(--danger);">
            Reset to Default Rest (${prefs.defaultRestSeconds}s)
          </button>
        </div>
      `;
      document.body.appendChild(modal);

      modal.addEventListener("click", (e) => {
        if (e.target === modal) closeSmartModalWithFocus(modal);
      });
      document.getElementById("btnCloseExerciseRestModal").addEventListener("click", () => closeSmartModalWithFocus(modal));
    }

    const titleEl = document.getElementById("restOverrideTitle");
    const subEl = document.getElementById("restOverrideSubtitle");
    const clearBtn = document.getElementById("btnClearExRest");
    if (titleEl) titleEl.textContent = `⏱️ Rest Time: ${exerciseName}`;
    if (subEl) subEl.textContent = `Current: ${currentOverride}s (Global default: ${prefs.defaultRestSeconds}s)`;
    if (clearBtn) clearBtn.textContent = `Reset to Default Rest (${prefs.defaultRestSeconds}s)`;

    const inputEl = document.getElementById("exRestCustomInput");
    if (inputEl) {
      inputEl.value = currentOverride;
      inputEl.setAttribute("aria-label", "Custom rest seconds for " + exerciseName);
    }

    // Presets
    document.querySelectorAll("#exRestPresets button").forEach((b) => {
      const s = parseInt(b.getAttribute("data-s"), 10);
      b.classList.toggle("active", s === currentOverride);
      b.onclick = () => {
        const p = getPreferences();
        p.exerciseRestOverrides[exerciseName] = s;
        savePreferences(p);
        showSmartToast(`⏱️ Set ${exerciseName} rest to ${s}s`);
        closeSmartModalWithFocus(modal);
      };
    });

    document.getElementById("btnSaveExRest").onclick = () => {
      const s = parseInt(inputEl.value, 10);
      if (isNaN(s) || s < 5 || s > 600) {
        showSmartToast("Enter a valid rest time between 5 and 600 seconds.");
        return;
      }
      const p = getPreferences();
      p.exerciseRestOverrides[exerciseName] = s;
      savePreferences(p);
      showSmartToast(`⏱️ Set ${exerciseName} rest to ${s}s`);
      closeSmartModalWithFocus(modal);
    };

    if (clearBtn) {
      clearBtn.onclick = () => {
        const p = getPreferences();
        delete p.exerciseRestOverrides[exerciseName];
        savePreferences(p);
        showSmartToast(`⏱️ Reset ${exerciseName} rest to default`);
        closeSmartModalWithFocus(modal);
      };
    }

    openSmartModalWithFocus(modal, "#btnCloseExerciseRestModal", () => closeSmartModalWithFocus(modal));
  }

  // =========================================================================
  // SECTION B: WEEKLY SUMMARY SHARE CARD
  // HTML5 Canvas Portrait Card, Web Share API, PNG download, This/Last Week
  // =========================================================================
  function getWeekDateRange(weekOffset = 0) {
    const todayIST = getISTParts(Date.now());
    const mondayUtc = Date.UTC(todayIST.year, todayIST.month - 1, todayIST.day - todayIST.weekdayIdx + weekOffset * 7, 0, 0, 0, 0);
    const startMs = mondayUtc - IST_OFFSET_MS;
    const endMs = startMs + 7 * 86400000 - 1;
    return {
      start: new Date(startMs),
      end: new Date(endMs),
      startMs,
      endMs
    };
  }

  function getWeeklyStats(weekOffset = 0) {
    const rev = getWorkoutRevision();
    const todayKey = getISTYMD(Date.now());
    if (
      derivedCache.revision === rev &&
      derivedCache.dayKey === todayKey &&
      derivedCache.weeklyStats[weekOffset]
    ) {
      return derivedCache.weeklyStats[weekOffset];
    }

    const workouts = getSavedWorkouts();
    const range = getWeekDateRange(weekOffset);
    const startMs = range.startMs;
    const endMs = range.endMs;

    const weekWorkouts = workouts.filter((w) => {
      const t = getWorkoutTimestamp(w);
      return t >= startMs && t <= endMs;
    });

    let totalVolumeKg = 0;
    let totalDurationSec = 0;
    let totalSets = 0;
    let totalCalories = 0;
    let newPRsCount = 0;
    const exerciseVolumes = {};
    const daysActive = [false, false, false, false, false, false, false]; // Mon-Sun

    weekWorkouts.forEach((w) => {
      totalDurationSec += parseInt(w.duration, 10) || 0;
      totalCalories += parseFloat(w.calories || w.estimatedCalories) || 0;
      if (w.prsAchieved && Array.isArray(w.prsAchieved)) {
        newPRsCount += w.prsAchieved.length;
      } else if (w.exercises && Array.isArray(w.exercises)) {
        newPRsCount += w.exercises.filter((e) => e && e.isNewPR).length;
      }

      const t = getWorkoutTimestamp(w);
      const dayIdx = getISTParts(t).weekdayIdx;
      daysActive[dayIdx] = true;

      let computedWorkoutVol = 0;
      if (w.exercises && Array.isArray(w.exercises)) {
        w.exercises.forEach((ex) => {
          let exVol = 0;
          (ex.sets || []).forEach((s) => {
            if (s.done !== false && s.type !== "Warm-up") {
              totalSets++;
              const wt = Math.max(0, parseFloat(s.weight) || 0);
              const r = Math.max(0, parseInt(s.reps, 10) || 0);
              exVol += wt * r;
            }
          });
          computedWorkoutVol += exVol;
          if (ex.name) {
            exerciseVolumes[ex.name] = (exerciseVolumes[ex.name] || 0) + exVol;
          }
        });
      } else if (w.name) {
        const sets = Math.max(0, parseInt(w.sets, 10) || 0);
        const reps = Math.max(0, parseInt(w.reps, 10) || 0);
        const wt = Math.max(0, parseFloat(w.weight) || 0);
        totalSets += sets;
        computedWorkoutVol = sets * reps * wt;
        exerciseVolumes[w.name] = (exerciseVolumes[w.name] || 0) + computedWorkoutVol;
      }

      const explicitVol = parseFloat(w.totalVolume);
      totalVolumeKg += !isNaN(explicitVol) && explicitVol >= 0 ? explicitVol : computedWorkoutVol;
    });

    let topExercise = "—";
    let topExVolume = 0;
    Object.entries(exerciseVolumes).forEach(([name, vol]) => {
      if (vol > topExVolume || (topExercise === "—" && name)) {
        topExVolume = vol;
        topExercise = name;
      }
    });

    const stats = {
      weekOffset,
      range,
      workoutsCount: weekWorkouts.length,
      totalVolumeKg: Math.round(totalVolumeKg * 10) / 10,
      totalDurationSec,
      totalSets,
      totalCalories,
      newPRsCount,
      topExercise,
      topExVolume: Math.round(topExVolume * 10) / 10,
      daysActive
    };

    if (derivedCache.revision !== rev || derivedCache.dayKey !== todayKey) {
      derivedCache.revision = rev;
      derivedCache.dayKey = todayKey;
      derivedCache.weeklyStats = {};
    }
    derivedCache.weeklyStats[weekOffset] = stats;
    return stats;
  }

  function truncateCanvasText(ctx, text, maxWidth) {
    const str = String(text || "");
    if (ctx.measureText(str).width <= maxWidth) return str;
    let lo = 0;
    let hi = str.length;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (ctx.measureText(str.slice(0, mid) + "…").width <= maxWidth) lo = mid;
      else hi = mid - 1;
    }
    return str.slice(0, lo) + "…";
  }

  function renderWeeklySummaryCanvas(canvasEl, stats) {
    if (!canvasEl) return;
    const ctx = canvasEl.getContext("2d");
    const W = 720;
    const H = 1080;
    canvasEl.width = W;
    canvasEl.height = H;

    const unit = getWeightUnit();
    const volDisplay = unit === "lb" ? Math.round(stats.totalVolumeKg * 2.20462) : Math.round(stats.totalVolumeKg);

    // 1. Background (Dark Navy gradient)
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, "#0b0f19");
    bgGrad.addColorStop(0.5, "#131a2a");
    bgGrad.addColorStop(1, "#0b0f19");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle Crimson & Purple Glows
    const glow1 = ctx.createRadialGradient(W - 80, 160, 20, W - 80, 160, 320);
    glow1.addColorStop(0, "rgba(225, 29, 72, 0.2)");
    glow1.addColorStop(1, "transparent");
    ctx.fillStyle = glow1;
    ctx.fillRect(0, 0, W, H);

    const glow2 = ctx.createRadialGradient(100, H - 200, 20, 100, H - 200, 350);
    glow2.addColorStop(0, "rgba(99, 102, 241, 0.15)");
    glow2.addColorStop(1, "transparent");
    ctx.fillStyle = glow2;
    ctx.fillRect(0, 0, W, H);

    // Outer Border & Crimson Top Highlight
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 3;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(16, 16, W - 32, H - 32, 24);
    else ctx.rect(16, 16, W - 32, H - 32);
    ctx.stroke();

    ctx.fillStyle = "#e11d48";
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(60, 24, W - 120, 5, 2.5);
    else ctx.rect(60, 24, W - 120, 5);
    ctx.fill();

    // 2. Header: MeShine Logo + Brand + Tagline
    ctx.save();
    if (meshineLogoLoaded && meshineLogoImg) {
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(60, 50, 46, 46, 12);
      else ctx.rect(60, 50, 46, 46);
      ctx.clip();
      ctx.drawImage(meshineLogoImg, 60, 50, 46, 46);
    } else {
      ctx.fillStyle = "#e11d48";
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(60, 50, 46, 46, 12);
      else ctx.rect(60, 50, 46, 46);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "800 22px 'Nunito', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("M", 83, 81);
      ctx.textAlign = "left";
    }
    ctx.restore();

    ctx.fillStyle = "#f8fafc";
    ctx.font = "800 22px 'Nunito', system-ui, sans-serif";
    ctx.fillText("MeShine", 118, 71);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "600 14px 'Nunito', system-ui, sans-serif";
    ctx.fillText("One App. Every Goal.", 118, 92);

    // 3. Title & Date Range (IST)
    ctx.fillStyle = "#f8fafc";
    ctx.font = "800 34px 'Nunito', system-ui, sans-serif";
    ctx.fillText("WEEKLY WORKOUT REPORT", 60, 150);

    const fmtISTMonthDay = (d) =>
      d.toLocaleDateString("en-US", { timeZone: "Asia/Kolkata", month: "short", day: "numeric" }).toUpperCase();
    const startYearIST = getISTParts(stats.range.start).year;
    const endYearIST = getISTParts(stats.range.end).year;
    const dateRangeStr = startYearIST !== endYearIST
      ? `${fmtISTMonthDay(stats.range.start)}, ${startYearIST} – ${fmtISTMonthDay(stats.range.end)}, ${endYearIST}`
      : `${fmtISTMonthDay(stats.range.start)} – ${fmtISTMonthDay(stats.range.end)}, ${startYearIST}`;

    ctx.fillStyle = "#f43f5e";
    ctx.font = "700 18px 'Nunito', system-ui, sans-serif";
    ctx.fillText(dateRangeStr, 60, 186);

    // 4. Empty State check
    if (stats.workoutsCount === 0) {
      ctx.fillStyle = "#131a2a";
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(60, 240, W - 120, 400, 20);
      else ctx.rect(60, 240, W - 120, 400);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 24px 'Nunito', system-ui, sans-serif";
      ctx.textAlign = "center";
      const emptyLabel = stats.weekOffset === -1 ? "No Workouts Logged Last Week" : "No Workouts Logged This Week";
      ctx.fillText(emptyLabel, W / 2, 420);

      ctx.fillStyle = "#94a3b8";
      ctx.font = "16px 'Nunito', system-ui, sans-serif";
      ctx.fillText("Log a workout to generate your weekly summary card!", W / 2, 460);
      ctx.textAlign = "left";

      ctx.fillStyle = "#64748b";
      ctx.font = "600 14px 'Nunito', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("MeShine • One App. Every Goal.", W / 2, 1025);
      ctx.textAlign = "left";
      return;
    }

    const durHrs = Math.floor(stats.totalDurationSec / 3600);
    const durMins = Math.floor((stats.totalDurationSec % 3600) / 60);
    const durationVal = stats.totalDurationSec > 0 && stats.totalDurationSec < 60
      ? "< 1m"
      : durHrs > 0
      ? `${durHrs}h ${durMins}m`
      : `${durMins}m`;

    // 5. 2x3 Metric Cards
    const cards = [
      { label: "WORKOUTS", val: `${stats.workoutsCount} Done`, color: "#e11d48" },
      { label: `TOTAL VOLUME (${unit.toUpperCase()})`, val: `${volDisplay.toLocaleString()} ${unit}`, color: "#f43f5e" },
      { label: "TOTAL TIME", val: durationVal, color: "#f43f5e" },
      { label: "TOTAL SETS", val: `${stats.totalSets} Sets`, color: "#e11d48" },
      { label: "EST. CALORIES", val: `${Math.round(stats.totalCalories).toLocaleString()} kcal`, color: "#f43f5e" },
      { label: "PERSONAL RECORDS", val: `${stats.newPRsCount} New PR${stats.newPRsCount === 1 ? "" : "s"}`, color: "#e11d48" }
    ];

    const cardW = 285;
    const cardH = 110;
    const startX = 60;
    const gapX = 30;
    const startY = 220;
    const gapY = 20;

    cards.forEach((c, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = startX + col * (cardW + gapX);
      const y = startY + row * (cardH + gapY);

      // Card Box
      ctx.fillStyle = "#131a2a";
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x, y, cardW, cardH, 16);
      else ctx.rect(x, y, cardW, cardH);
      ctx.fill();
      ctx.stroke();

      // Label
      ctx.fillStyle = "#94a3b8";
      ctx.font = "700 12px 'Nunito', system-ui, sans-serif";
      ctx.fillText(c.label, x + 18, y + 34);

      // Value (fit safely inside card)
      ctx.fillStyle = "#ffffff";
      ctx.font = "800 24px 'Nunito', system-ui, sans-serif";
      const fittedVal = truncateCanvasText(ctx, c.val, cardW - 36);
      ctx.fillText(fittedVal, x + 18, y + 78);

      // Corner accent dot
      ctx.fillStyle = c.color;
      ctx.beginPath();
      ctx.arc(x + cardW - 24, y + 28, 5, 0, Math.PI * 2);
      ctx.fill();
    });

    // 6. Highlight: Top Exercise of the Week
    const topY = 620;
    ctx.fillStyle = "rgba(225, 29, 72, 0.12)";
    ctx.strokeStyle = "rgba(225, 29, 72, 0.35)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(60, topY, W - 120, 95, 16);
    else ctx.rect(60, topY, W - 120, 95);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#f43f5e";
    ctx.font = "800 13px 'Nunito', system-ui, sans-serif";
    ctx.fillText("TOP EXERCISE OF THE WEEK", 84, topY + 32);

    const topVolDisplay = unit === "lb" ? Math.round(stats.topExVolume * 2.20462) : Math.round(stats.topExVolume);
    const topSubText = stats.topExVolume > 0 ? ` (${topVolDisplay.toLocaleString()} ${unit} volume)` : "";

    ctx.fillStyle = "#ffffff";
    ctx.font = "800 22px 'Nunito', system-ui, sans-serif";
    const truncatedTop = truncateCanvasText(ctx, `${stats.topExercise}${topSubText}`, W - 168);
    ctx.fillText(truncatedTop, 84, topY + 68);

    // 7. 7-Day Consistency Dot Row
    const dotRowY = 745;
    ctx.fillStyle = "#131a2a";
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(60, dotRowY, W - 120, 140, 16);
    else ctx.rect(60, dotRowY, W - 120, 140);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#94a3b8";
    ctx.font = "700 13px 'Nunito', system-ui, sans-serif";
    ctx.fillText("WEEKLY WORKOUT CONSISTENCY", 84, dotRowY + 34);

    const dayNames = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
    const dotStartX = 108;
    const dotGap = 84;
    const circleY = dotRowY + 84;

    dayNames.forEach((dName, dIdx) => {
      const cx = dotStartX + dIdx * dotGap;
      const isActive = stats.daysActive[dIdx];

      // Day Circle
      ctx.beginPath();
      ctx.arc(cx, circleY, 20, 0, Math.PI * 2);
      ctx.fillStyle = isActive ? "#e11d48" : "#1e293b";
      ctx.fill();
      if (!isActive) {
        ctx.strokeStyle = "#334155";
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Checkmark or dot
      ctx.fillStyle = isActive ? "#ffffff" : "#64748b";
      ctx.font = "bold 14px 'Nunito', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(isActive ? "✓" : "•", cx, circleY + 5);

      // Label below
      ctx.fillStyle = isActive ? "#f8fafc" : "#64748b";
      ctx.font = "700 11px 'Nunito', system-ui, sans-serif";
      ctx.fillText(dName, cx, circleY + 36);
      ctx.textAlign = "left";
    });

    // 8. Footer Brand
    ctx.fillStyle = "#64748b";
    ctx.font = "600 14px 'Nunito', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("MeShine • One App. Every Goal.", W / 2, 1025);
    ctx.textAlign = "left";
  }

  function openWeeklySummaryModal() {
    injectSmartStyles();

    let modal = document.getElementById("workoutWeeklySummaryModal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "workoutWeeklySummaryModal";
      modal.className = "workout-smart-modal-overlay";
      modal.setAttribute("role", "dialog");
      modal.setAttribute("aria-modal", "true");
      modal.setAttribute("aria-labelledby", "weeklySummaryTitle");
      modal.innerHTML = `
        <div class="workout-weekly-fullscreen-sheet">
          <div class="workout-smart-modal-header">
            <h3 class="workout-smart-modal-title" id="weeklySummaryTitle"><span aria-hidden="true">📊</span> Weekly Summary</h3>
            <button type="button" class="btn-icon btn-icon--sm" id="btnCloseWeeklySummary" aria-label="Close Weekly Summary">✕</button>
          </div>

          <!-- Week Switcher Toggle -->
          <div style="display:flex; justify-content:center; gap:8px;">
            <button type="button" class="workout-pref-chip active" id="btnWeekThis" aria-pressed="true">This week</button>
            <button type="button" class="workout-pref-chip" id="btnWeekLast" aria-pressed="false">Last week</button>
          </div>

          <!-- Canvas Preview -->
          <div style="width:100%; flex:1; display:flex; justify-content:center; align-items:center; overflow:hidden;">
            <canvas id="workoutWeeklySummaryCanvas" aria-label="Weekly Workout Summary Card" style="width:100%; max-width:360px; max-height:66vh; object-fit:contain; height:auto; border-radius:14px; box-shadow:0 8px 30px rgba(0,0,0,0.5);"></canvas>
          </div>

          <!-- Share & Download Actions -->
          <div style="display:flex; gap:8px; margin-top:4px;">
            <button type="button" class="btn btn--primary" id="btnShareWeeklyCard" style="flex:1; min-height:44px; display:inline-flex; align-items:center; justify-content:center; gap:8px; font-weight:700;">
              <span aria-hidden="true">📤</span> Share
            </button>
            <button type="button" class="btn btn--secondary" id="btnDownloadWeeklyCard" style="flex:1; min-height:44px; display:inline-flex; align-items:center; justify-content:center; gap:8px; font-weight:700;">
              <span aria-hidden="true">💾</span> Download image
            </button>
          </div>
        </div>
      `;
      document.body.appendChild(modal);

      modal.addEventListener("click", (e) => {
        if (e.target === modal) closeWeeklySummaryModal();
      });
      document.getElementById("btnCloseWeeklySummary").addEventListener("click", closeWeeklySummaryModal);

      document.getElementById("btnWeekThis").addEventListener("click", () => {
        weeklySummaryWeekOffset = 0;
        updateWeeklySummaryModal();
      });

      document.getElementById("btnWeekLast").addEventListener("click", () => {
        weeklySummaryWeekOffset = -1;
        updateWeeklySummaryModal();
      });

      document.getElementById("btnShareWeeklyCard").addEventListener("click", shareWeeklySummaryImage);
      document.getElementById("btnDownloadWeeklyCard").addEventListener("click", downloadWeeklySummaryImage);
    }

    weeklySummaryWeekOffset = 0;
    updateWeeklySummaryModal();
    openSmartModalWithFocus(modal, "#btnCloseWeeklySummary", closeWeeklySummaryModal);
  }

  function closeWeeklySummaryModal() {
    const modal = document.getElementById("workoutWeeklySummaryModal");
    closeSmartModalWithFocus(modal);
  }

  function updateWeeklySummaryModal() {
    const btnThis = document.getElementById("btnWeekThis");
    const btnLast = document.getElementById("btnWeekLast");
    if (btnThis && btnLast) {
      const isThis = weeklySummaryWeekOffset === 0;
      btnThis.classList.toggle("active", isThis);
      btnLast.classList.toggle("active", !isThis);
      btnThis.setAttribute("aria-pressed", String(isThis));
      btnLast.setAttribute("aria-pressed", String(!isThis));
    }

    const canvas = document.getElementById("workoutWeeklySummaryCanvas");
    if (!canvas) return;

    const stats = getWeeklyStats(weeklySummaryWeekOffset);
    renderWeeklySummaryCanvas(canvas, stats);
  }

  async function shareWeeklySummaryImage() {
    const canvas = document.getElementById("workoutWeeklySummaryCanvas");
    if (!canvas) return;

    try {
      if (window.Capacitor && window.Capacitor.Plugins) {
        const { Filesystem, Share } = window.Capacitor.Plugins;
        if (Filesystem && Share) {
          const dataUrl = canvas.toDataURL("image/png");
          const base64Data = dataUrl.split(",")[1];
          const savedFile = await Filesystem.writeFile({
            path: "meshine-workout-summary.png",
            data: base64Data,
            directory: "CACHE"
          });
          await Share.share({
            title: "My Weekly Workout Summary - MeShine",
            text: "Check out my workout progress on MeShine!",
            files: [savedFile.uri]
          });
          return;
        }
      }
    } catch (capErr) {
      if (capErr && capErr.name === "AbortError") return;
    }

    if (canvas.toBlob) {
      canvas.toBlob(async (blob) => {
        if (!blob) {
          downloadWeeklySummaryImage();
          return;
        }
        try {
          const file = new File([blob], "meshine-workout-summary.png", { type: "image/png" });
          if (typeof navigator !== "undefined" && navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: "My Weekly Workout Summary - MeShine",
              text: "Check out my workout progress on MeShine!",
              files: [file]
            });
            return;
          }
        } catch (e) {
          if (e && e.name === "AbortError") return;
        }
        downloadWeeklySummaryImage();
        showSmartToast("Image downloaded to your device!");
      }, "image/png");
    } else {
      downloadWeeklySummaryImage();
    }
  }

  function downloadWeeklySummaryImage() {
    const canvas = document.getElementById("workoutWeeklySummaryCanvas");
    if (!canvas) return;

    const dataUrl = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `meshine-workout-summary-${weeklySummaryWeekOffset === 0 ? "this-week" : "last-week"}.png`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => a.remove(), 100);
  }

  // =========================================================================
  // SECTION C: DATA EXPORT AND IMPORT
  // Full JSON backup, CSV spreadsheet, Merge / Replace modes
  // =========================================================================
  function exportWorkoutJSON() {
    const backup = {
      app: "MeShine",
      module: "workout",
      version: 1,
      exportedAt: new Date().toISOString(),
      data: {
        workout_workouts: safeGetJSON(STORAGE_KEYS.WORKOUTS, []),
        workout_prs: safeGetJSON(STORAGE_KEYS.PRS, {}),
        workout_routines: safeGetJSON(STORAGE_KEYS.ROUTINES, []),
        workout_custom_exercises: safeGetJSON(STORAGE_KEYS.CUSTOM_EXERCISES, []),
        workout_favorites: safeGetJSON(STORAGE_KEYS.FAVORITES, []),
        workout_body_weight_log: safeGetJSON(STORAGE_KEYS.BODY_LOG, []),
        workout_body_measurements: safeGetJSON(STORAGE_KEYS.BODY_MEASUREMENTS, []),
        workout_body_metrics: safeGetJSON(STORAGE_KEYS.BODY_METRICS, {}),
        workout_preferences: safeGetJSON(STORAGE_KEYS.PREFERENCES, {}),
        workout_plate_settings: safeGetJSON(STORAGE_KEYS.PLATE_SETTINGS, {}),
        workout_plateau_dismissed: safeGetJSON(STORAGE_KEYS.PLATEAU_DISMISSED, {}),
        workout_deload_dismissed: safeGetItem(STORAGE_KEYS.DELOAD_DISMISSED, "") || ""
      }
    };

    const dateStr = getISTYMD(Date.now());
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `meshine-workout-backup-${dateStr}.json`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(url);
      a.remove();
    }, 100);

    showSmartToast("Backup JSON exported successfully!");
  }

  function exportWorkoutCSV() {
    const workouts = getSavedWorkouts();
    const rows = [
      ["Date", "Workout Name", "Exercise", "Set Number", "Set Type", "Weight (kg)", "Reps", "Volume (kg)"]
    ];

    workouts.forEach((w) => {
      const wDate = w.date || (w.isoDate ? getISTYMD(w.isoDate) : "");
      const wName = w.splitName || w.name || "Workout";

      if (w.exercises && Array.isArray(w.exercises)) {
        w.exercises.forEach((ex) => {
          (ex.sets || []).forEach((s, idx) => {
            const wt = Math.max(0, parseFloat(s.weight) || 0);
            const reps = Math.max(0, parseInt(s.reps, 10) || 0);
            const vol = Math.round(wt * reps * 10) / 10;
            rows.push([
              wDate,
              wName,
              ex.name || "Exercise",
              s.setNum || idx + 1,
              s.type || "Normal",
              wt,
              reps,
              vol
            ]);
          });
        });
      } else if (w.name) {
        const wt = Math.max(0, parseFloat(w.weight) || 0);
        const reps = Math.max(0, parseInt(w.reps, 10) || 0);
        const setsCount = Math.max(1, parseInt(w.sets, 10) || 1);
        for (let idx = 0; idx < setsCount; idx++) {
          rows.push([wDate, wName, w.name, idx + 1, "Normal", wt, reps, Math.round(wt * reps * 10) / 10]);
        }
      }
    });

    const csvContent = rows
      .map((r) =>
        r
          .map((v) => {
            const str = String(v ?? "");
            if (str.includes(",") || str.includes('"') || str.includes("\n") || str.includes("\r")) {
              return `"${str.replace(/"/g, '""')}"`;
            }
            return str;
          })
          .join(",")
      )
      .join("\r\n");

    const dateStr = getISTYMD(Date.now());
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `meshine-workout-sets-${dateStr}.csv`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(url);
      a.remove();
    }, 100);

    showSmartToast("Workout sets exported to CSV!");
  }

  const LEGACY_WORKOUT_BACKUP_KEYS = new Set([
    "lifeflow_premium_workouts",
    "lifeflow_workout_metrics"
  ]);
  const ARRAY_BACKUP_KEYS = new Set([
    "workout_workouts",
    "lifeflow_premium_workouts",
    "workout_routines",
    "workout_custom_exercises",
    "workout_favorites",
    "workout_body_weight_log",
    "workout_body_measurements"
  ]);
  const OBJECT_BACKUP_KEYS = new Set([
    "workout_prs",
    "workout_preferences",
    "workout_plate_settings",
    "workout_body_metrics",
    "lifeflow_workout_metrics",
    "workout_plateau_dismissed"
  ]);

  function validateBackupPayload(json) {
    if (!json || typeof json !== "object" || Array.isArray(json)) {
      return { ok: false, error: "Invalid backup file: Root JSON must be an object." };
    }
    if (typeof json.version !== "number" || json.version !== 1) {
      return { ok: false, error: "Invalid backup file: Missing or unsupported backup version." };
    }
    if (json.module !== undefined && json.module !== "workout") {
      return { ok: false, error: "Invalid backup file: This backup is not from the Workout Tracker." };
    }
    if (!json.data || typeof json.data !== "object" || Array.isArray(json.data)) {
      return { ok: false, error: "Invalid backup file: Missing 'data' section." };
    }

    const keys = Object.keys(json.data);
    if (keys.length === 0) {
      return { ok: false, error: "Invalid backup file: Backup contains no workout data." };
    }

    for (const k of keys) {
      if (k === "__proto__" || k === "constructor" || k === "prototype") {
        return { ok: false, error: "Invalid backup file: Unsafe property key detected." };
      }
      const isWorkoutKey = k.startsWith("workout_") || LEGACY_WORKOUT_BACKUP_KEYS.has(k);
      if (!isWorkoutKey) {
        return { ok: false, error: `Invalid backup file: Key "${k}" is not a workout_ key.` };
      }
      const val = json.data[k];
      if (ARRAY_BACKUP_KEYS.has(k) && !Array.isArray(val)) {
        return { ok: false, error: `Invalid backup file: "${k}" must be an array.` };
      }
      if (OBJECT_BACKUP_KEYS.has(k) && (!val || typeof val !== "object" || Array.isArray(val))) {
        return { ok: false, error: `Invalid backup file: "${k}" must be an object.` };
      }
    }

    const workouts = Array.isArray(json.data.workout_workouts)
      ? json.data.workout_workouts
      : Array.isArray(json.data.lifeflow_premium_workouts)
      ? json.data.lifeflow_premium_workouts
      : null;

    if (workouts !== null) {
      for (const w of workouts) {
        if (!w || typeof w !== "object" || Array.isArray(w)) {
          return { ok: false, error: "Invalid backup file: Workout entries must be valid objects." };
        }
      }
    }

    return { ok: true, payload: json.data };
  }

  function handleImportFile(event) {
    const inputEl = event.target;
    const file = inputEl && inputEl.files && inputEl.files[0];
    if (!file) return;

    const resetInput = () => {
      try { inputEl.value = ""; } catch (e) {}
    };

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target.result;
        const json = JSON.parse(text);
        const validation = validateBackupPayload(json);
        if (!validation.ok) {
          showSmartToast("❌ " + validation.error, 4000);
          return;
        }

        pendingImportData = validation.payload;
        openImportPreviewModal(validation.payload);
      } catch (err) {
        const msg = "Invalid JSON file: Please select a valid MeShine workout backup.";
        showSmartToast("❌ " + msg, 4000);
      } finally {
        resetInput();
      }
    };
    reader.onerror = () => {
      resetInput();
      showSmartToast("❌ Could not read the selected file.", 3500);
    };
    reader.readAsText(file);
  }

  function openImportPreviewModal(payload) {
    injectSmartStyles();
    const workouts = payload.workout_workouts || payload.lifeflow_premium_workouts || [];
    const routines = payload.workout_routines || [];
    const customs = payload.workout_custom_exercises || [];

    let modal = document.getElementById("workoutImportPreviewModal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "workoutImportPreviewModal";
      modal.className = "workout-smart-modal-overlay";
      modal.setAttribute("role", "dialog");
      modal.setAttribute("aria-modal", "true");
      modal.setAttribute("aria-labelledby", "importPreviewModalTitle");
      modal.innerHTML = `
        <div class="workout-smart-sheet workout-smart-sheet-center" style="max-width:420px; padding: 1.25rem;">
          <div class="workout-smart-modal-header">
            <h3 class="workout-smart-modal-title" id="importPreviewModalTitle"><span aria-hidden="true">📥</span> Import Workout Backup</h3>
            <button type="button" class="btn-icon btn-icon--sm" id="btnCloseImportModal" aria-label="Close Import Backup">✕</button>
          </div>

          <div style="background:var(--bg,#0b0f19); border:1px solid var(--border,#1e293b); border-radius:12px; padding:12px 14px;">
            <p style="font-weight:700; color:var(--text,#f8fafc); margin:0 0 6px 0;">Backup File Validated</p>
            <ul style="margin:0; padding-left:18px; font-size:0.875rem; color:var(--text-secondary,#94a3b8); line-height:1.6;">
              <li id="importCountWorkouts">0 workouts found</li>
              <li id="importCountRoutines">0 routines found</li>
              <li id="importCountCustoms">0 custom exercises found</li>
            </ul>
          </div>

          <p style="font-size:0.8125rem; color:var(--text-secondary,#94a3b8); margin:0;">
            Choose <strong>Merge</strong> to keep existing data and add new items, or <strong>Replace</strong> to completely restore this backup.
          </p>

          <div style="display:flex; flex-direction:column; gap:8px;">
            <button type="button" class="btn btn--primary" id="btnImportMerge" style="min-height:44px; font-weight:700;">
              Merge with Current Data
            </button>
            <button type="button" class="btn btn--danger" id="btnImportReplace" style="min-height:44px; font-weight:700;">
              Replace All Data
            </button>
          </div>
        </div>
      `;
      document.body.appendChild(modal);

      modal.addEventListener("click", (e) => {
        if (e.target === modal) closeSmartModalWithFocus(modal);
      });
      document.getElementById("btnCloseImportModal").addEventListener("click", () => closeSmartModalWithFocus(modal));

      document.getElementById("btnImportMerge").addEventListener("click", () => applyImport("merge"));
      document.getElementById("btnImportReplace").addEventListener("click", () => {
        if (confirm("⚠️ Are you sure? This will REPLACE all current workout data with the imported file.")) {
          applyImport("replace");
        }
      });
    }

    document.getElementById("importCountWorkouts").textContent = `${workouts.length} workouts`;
    document.getElementById("importCountRoutines").textContent = `${routines.length} routines`;
    document.getElementById("importCountCustoms").textContent = `${customs.length} custom exercises`;

    openSmartModalWithFocus(modal, "#btnCloseImportModal", () => closeSmartModalWithFocus(modal));
  }

  function applyImport(mode) {
    if (!pendingImportData) return;
    const modal = document.getElementById("workoutImportPreviewModal");
    if (modal) closeSmartModalWithFocus(modal);

    const payload = pendingImportData;
    const incomingWorkouts = Array.isArray(payload.workout_workouts)
      ? payload.workout_workouts
      : Array.isArray(payload.lifeflow_premium_workouts)
      ? payload.lifeflow_premium_workouts
      : [];
    const incomingRoutines = Array.isArray(payload.workout_routines) ? payload.workout_routines : [];
    const incomingCustoms = Array.isArray(payload.workout_custom_exercises) ? payload.workout_custom_exercises : [];
    const incomingFavs = Array.isArray(payload.workout_favorites) ? payload.workout_favorites : [];
    const incomingWeightLog = Array.isArray(payload.workout_body_weight_log) ? payload.workout_body_weight_log : [];
    const incomingMeasurements = Array.isArray(payload.workout_body_measurements) ? payload.workout_body_measurements : [];
    const incomingBodyMetrics = payload.workout_body_metrics || payload.lifeflow_workout_metrics || null;

    if (mode === "replace") {
      const sortedWorkouts = [...incomingWorkouts].sort((a, b) => getWorkoutTimestamp(b) - getWorkoutTimestamp(a));
      safeSetJSON(STORAGE_KEYS.WORKOUTS, sortedWorkouts);
      safeSetJSON(STORAGE_KEYS.ROUTINES, incomingRoutines);
      safeSetJSON(STORAGE_KEYS.CUSTOM_EXERCISES, incomingCustoms);
      safeSetJSON(STORAGE_KEYS.FAVORITES, incomingFavs);
      safeSetJSON(STORAGE_KEYS.BODY_LOG, incomingWeightLog);
      safeSetJSON(STORAGE_KEYS.BODY_MEASUREMENTS, incomingMeasurements);
      if (payload.workout_preferences) safeSetJSON(STORAGE_KEYS.PREFERENCES, payload.workout_preferences);
      else safeRemoveItem(STORAGE_KEYS.PREFERENCES);
      if (payload.workout_plate_settings) safeSetJSON(STORAGE_KEYS.PLATE_SETTINGS, payload.workout_plate_settings);
      else safeRemoveItem(STORAGE_KEYS.PLATE_SETTINGS);
      if (incomingBodyMetrics) safeSetJSON(STORAGE_KEYS.BODY_METRICS, incomingBodyMetrics);
      else safeSetJSON(STORAGE_KEYS.BODY_METRICS, { currentWeight: 59, goalWeight: 75 });
      if (payload.workout_plateau_dismissed) safeSetJSON(STORAGE_KEYS.PLATEAU_DISMISSED, payload.workout_plateau_dismissed);
      else safeRemoveItem(STORAGE_KEYS.PLATEAU_DISMISSED);
      if (payload.workout_deload_dismissed) safeSetJSON(STORAGE_KEYS.DELOAD_DISMISSED, String(payload.workout_deload_dismissed));
      else safeRemoveItem(STORAGE_KEYS.DELOAD_DISMISSED);
    } else {
      // Merge mode (skip duplicates by id)
      const curWorkouts = safeGetJSON(STORAGE_KEYS.WORKOUTS, []);
      const existingIds = new Set(curWorkouts.map((w) => String(w.id)));
      incomingWorkouts.forEach((w) => {
        const wId = w.id !== undefined && w.id !== null ? String(w.id) : ("imp_" + Math.random().toString(36).slice(2));
        if (!existingIds.has(wId)) {
          curWorkouts.push({ ...w, id: w.id !== undefined ? w.id : wId });
          existingIds.add(wId);
        }
      });
      curWorkouts.sort((a, b) => getWorkoutTimestamp(b) - getWorkoutTimestamp(a));
      safeSetJSON(STORAGE_KEYS.WORKOUTS, curWorkouts);

      // Merge routines (skip duplicates by id, fallback to name if no id)
      const curRoutines = safeGetJSON(STORAGE_KEYS.ROUTINES, []);
      const rIds = new Set(curRoutines.filter((r) => r && r.id !== undefined).map((r) => String(r.id)));
      const rNames = new Set(curRoutines.map((r) => (r.name || "").toLowerCase()));
      incomingRoutines.forEach((r) => {
        if (!r || !r.name) return;
        const hasId = r.id !== undefined && r.id !== null && r.id !== "";
        if (hasId ? !rIds.has(String(r.id)) : !rNames.has(r.name.toLowerCase())) {
          curRoutines.push(r);
          if (hasId) rIds.add(String(r.id));
          rNames.add(r.name.toLowerCase());
        }
      });
      safeSetJSON(STORAGE_KEYS.ROUTINES, curRoutines);

      // Merge customs
      const curCustoms = safeGetJSON(STORAGE_KEYS.CUSTOM_EXERCISES, []);
      const cIds = new Set(curCustoms.filter((c) => c && c.id !== undefined).map((c) => String(c.id)));
      const cNames = new Set(curCustoms.map((c) => (c.name || "").toLowerCase()));
      incomingCustoms.forEach((c) => {
        if (!c || !c.name) return;
        const isDupId = c.id !== undefined && cIds.has(String(c.id));
        if (!isDupId && !cNames.has(c.name.toLowerCase())) {
          curCustoms.push(c);
          if (c.id !== undefined) cIds.add(String(c.id));
          cNames.add(c.name.toLowerCase());
        }
      });
      safeSetJSON(STORAGE_KEYS.CUSTOM_EXERCISES, curCustoms);

      // Merge favorites
      const curFavs = safeGetJSON(STORAGE_KEYS.FAVORITES, []);
      const favSet = new Set(curFavs);
      incomingFavs.forEach((f) => { if (typeof f === "string") favSet.add(f); });
      safeSetJSON(STORAGE_KEYS.FAVORITES, Array.from(favSet));

      // Merge body weight logs
      const curWeightLog = safeGetJSON(STORAGE_KEYS.BODY_LOG, []);
      const bwIds = new Set(curWeightLog.map((e) => String(e.id)));
      incomingWeightLog.forEach((e) => {
        if (e && !bwIds.has(String(e.id))) {
          curWeightLog.push(e);
          bwIds.add(String(e.id));
        }
      });
      safeSetJSON(STORAGE_KEYS.BODY_LOG, curWeightLog);

      // Merge body measurements
      const curMeasurements = safeGetJSON(STORAGE_KEYS.BODY_MEASUREMENTS, []);
      const mIds = new Set(curMeasurements.map((e) => String(e.id)));
      incomingMeasurements.forEach((e) => {
        if (e && !mIds.has(String(e.id))) {
          curMeasurements.push(e);
          mIds.add(String(e.id));
        }
      });
      safeSetJSON(STORAGE_KEYS.BODY_MEASUREMENTS, curMeasurements);

      // Merge missing exercise rest overrides from imported preferences
      if (payload.workout_preferences && payload.workout_preferences.exerciseRestOverrides) {
        const curPrefs = getPreferences();
        const mergedOverrides = {
          ...payload.workout_preferences.exerciseRestOverrides,
          ...(curPrefs.exerciseRestOverrides || {})
        };
        safeSetJSON(STORAGE_KEYS.PREFERENCES, { ...curPrefs, exerciseRestOverrides: mergedOverrides });
      }
    }

    pendingImportData = null;
    invalidateCaches();

    // Refresh memory state in app.js
    if (typeof window.syncWorkoutMemoryFromStorage === "function") {
      window.syncWorkoutMemoryFromStorage();
    }

    // Rebuild PRs from scratch and refresh every screen
    if (typeof window.rebuildWorkoutDerivedData === "function") {
      window.rebuildWorkoutDerivedData();
    } else if (typeof window.renderWorkouts === "function") {
      window.renderWorkouts();
    }
    if (typeof window.renderActiveExerciseCards === "function" && window.activeWorkout) {
      window.renderActiveExerciseCards();
    }
    if (typeof window.updateActiveVolumeDisplay === "function" && window.activeWorkout) {
      window.updateActiveVolumeDisplay();
    }

    showSmartToast(mode === "replace" ? "✅ Backup replaced all workout data!" : "✅ Backup merged successfully!");
  }

  // =========================================================================
  // HELPER: EXERCISE TO MUSCLE MAPPING
  // =========================================================================
  function isLegExercise(name) {
    const n = (name || "").toLowerCase();
    return (
      n.includes("squat") || n.includes("leg") || n.includes("lunge") ||
      n.includes("calf") || n.includes("calves") || n.includes("rdl") ||
      n.includes("hamstring") || n.includes("quad") || n.includes("glute") ||
      n.includes("step-up") || n.includes("good morning") || n.includes("hip thrust")
    );
  }

  function mapExerciseToMuscle(exerciseName, fallbackMuscle) {
    const name = (exerciseName || "").toLowerCase();
    const fb = (fallbackMuscle || "").toLowerCase();

    if (name.includes("squat") || name.includes("leg press") || name.includes("hack squat") || name.includes("leg extension") || name.includes("goblet") || name.includes("lunge") || name.includes("step-up")) {
      return "Quads";
    }
    if ((name.includes("deadlift") && (name.includes("rdl") || name.includes("romanian") || name.includes("stiff"))) || name.includes("leg curl") || name.includes("good morning")) {
      return "Hamstrings";
    }
    if (name.includes("hip thrust") || name.includes("glute") || name.includes("cable kickback") || name.includes("pull-through")) {
      return "Glutes";
    }
    if (name.includes("calf") || name.includes("calves")) {
      return "Calves";
    }
    if (name.includes("wrist") || name.includes("forearm") || name.includes("grip")) {
      return "Forearms";
    }
    if (fb === "shoulders" || name.includes("overhead press") || name.includes("shoulder") || name.includes("lateral raise") || name.includes("front raise") || name.includes("arnold") || name.includes("rear delt") || name.includes("face pull") || name.includes("pike")) {
      return "Shoulders";
    }
    if (fb === "biceps" || name.includes("curl") || name.includes("bicep") || name.includes("chin-up")) {
      return "Biceps";
    }
    if (fb === "triceps" || name.includes("tricep") || name.includes("skull crusher") || name.includes("pushdown") || name.includes("kickback") || name.includes("jm press") || name.includes("close-grip bench") || name.includes("diamond push-up") || name.includes("bench dips")) {
      return "Triceps";
    }
    if (fb === "chest" || name.includes("bench press") || name.includes("chest") || name.includes("push-up") || name.includes("pec deck") || name.includes("crossover") || name.includes("dips")) {
      return "Chest";
    }
    if (name.includes("deadlift") || fb === "back" || name.includes("row") || name.includes("pulldown") || name.includes("pull-up") || name.includes("shrug") || name.includes("lat ")) {
      return "Back";
    }
    if (fb === "core" || name.includes("plank") || name.includes("crunch") || name.includes("leg raise") || name.includes("twist") || name.includes("ab rollout") || name.includes("hollow body")) {
      return "Core";
    }
    if (fb === "legs") return "Quads";
    return fallbackMuscle || "Core";
  }

  function getSavedWorkouts() {
    if (window.premiumWorkoutData && Array.isArray(window.premiumWorkoutData)) {
      return window.premiumWorkoutData;
    }
    return safeGetJSON(STORAGE_KEYS.WORKOUTS, []);
  }

  function getWorkoutTimestamp(workout) {
    if (!workout) return Date.now();
    if (workout.isoDate) {
      const t = new Date(workout.isoDate).getTime();
      if (!isNaN(t)) return t;
    }
    if (workout.id && typeof workout.id === "number" && workout.id > 1500000000000) {
      return workout.id;
    }
    if (workout.date) {
      const d = parseWorkoutDateSafely(workout.date);
      if (d && !isNaN(d.getTime())) return d.getTime();
    }
    return typeof workout.id === "number" && !isNaN(workout.id) ? workout.id : Date.now();
  }

  // =========================================================================
  // PROGRESSIVE OVERLOAD (Active Workout)
  // =========================================================================
  function computeProgressiveOverload(exerciseName, targetReps = 10) {
    if (!exerciseName) return null;
    const workouts = getSavedWorkouts();
    if (!workouts || workouts.length === 0) return null;

    let lastWorkingSets = null;
    for (let i = 0; i < workouts.length; i++) {
      const w = workouts[i];
      if (w.exercises && Array.isArray(w.exercises)) {
        const match = w.exercises.find(
          (e) => (e.name || "").toLowerCase() === exerciseName.toLowerCase()
        );
        if (match && match.sets && Array.isArray(match.sets)) {
          const working = match.sets.filter((s) => {
            const isWarmup = s.type === "Warm-up" || s.type === "warm-up" || s.type === "W";
            return s.done !== false && !isWarmup && (parseFloat(s.weight) > 0 || parseInt(s.reps, 10) > 0);
          });
          if (working.length > 0) {
            lastWorkingSets = working;
            break;
          }
        }
      } else if (w.name && w.name.toLowerCase() === exerciseName.toLowerCase()) {
        if (w.sets > 0 && w.reps > 0) {
          lastWorkingSets = [
            { weight: parseFloat(w.weight) || 0, reps: parseInt(w.reps, 10) || 0, type: "Normal" }
          ];
          break;
        }
      }
    }

    if (!lastWorkingSets || lastWorkingSets.length === 0) {
      return null;
    }

    const target = parseInt(targetReps, 10) || 10;
    const allReached = lastWorkingSets.every((s) => {
      const r = parseInt(s.reps, 10) || 0;
      return r >= target || r >= 10;
    });

    let topWeightKg = 0;
    let topReps = 0;
    lastWorkingSets.forEach((s) => {
      const w = parseFloat(s.weight) || 0;
      const r = parseInt(s.reps, 10) || 0;
      if (w > topWeightKg || (w === topWeightKg && r > topReps)) {
        topWeightKg = w;
        topReps = r;
      }
    });

    if (topReps === 0) topReps = target;

    const isLegs = isLegExercise(exerciseName);
    let suggestedWeightKg = topWeightKg;
    let suggestedReps = topReps;

    if (allReached) {
      const increment = isLegs ? 5 : 2.5;
      suggestedWeightKg = Math.round((topWeightKg + increment) * 10) / 10;
      suggestedReps = topReps;
    } else {
      suggestedWeightKg = topWeightKg;
      suggestedReps = topReps + 1;
    }

    const unit = getWeightUnit();
    const displayWt = unit === "lb" ? kgToLb(suggestedWeightKg) : suggestedWeightKg;

    return {
      exerciseName,
      weightKg: suggestedWeightKg,
      weight: displayWt,
      reps: suggestedReps,
      unit: unit,
      chipText: `Try ${displayWt} ${unit} x ${suggestedReps}`
    };
  }

  function applyOverloadSuggestion(exIndex) {
    if (!window.activeWorkout || !window.activeWorkout.exercises) return;
    const ex = window.activeWorkout.exercises[exIndex];
    if (!ex) return;

    const suggestion = computeProgressiveOverload(ex.name, ex.targetReps);
    if (!suggestion) return;

    let updated = false;
    (ex.sets || []).forEach((set) => {
      const isWeightEmpty =
        set.weight === "" || set.weight === undefined || set.weight === null || parseFloat(set.weight) === 0;
      const isRepsEmpty =
        set.reps === "" || set.reps === undefined || set.reps === null || parseInt(set.reps, 10) === 0;

      if (!set.done) {
        if (isWeightEmpty) {
          set.weight = suggestion.weightKg; // Store in kg
          updated = true;
        }
        if (isRepsEmpty) {
          set.reps = suggestion.reps;
          updated = true;
        }
      }
    });

    if (updated) {
      if (typeof window.autoSaveActiveWorkout === "function") {
        window.autoSaveActiveWorkout();
      }
      if (typeof window.renderActiveExerciseCards === "function") {
        window.renderActiveExerciseCards();
      }
    }
  }

  // =========================================================================
  // PLATE CALCULATOR
  // =========================================================================
  function getPlateSettings() {
    const prefs = getPreferences();
    const saved = safeGetJSON(STORAGE_KEYS.PLATE_SETTINGS, null);
    if (saved) {
      return {
        barWeight: saved.barWeight === 15 ? 15 : prefs.defaultBarWeight || 20,
        availablePlates: Array.isArray(saved.availablePlates) ? saved.availablePlates : [...STANDARD_PLATES]
      };
    }
    return {
      barWeight: prefs.defaultBarWeight || 20,
      availablePlates: [...STANDARD_PLATES]
    };
  }

  function savePlateSettings(settings) {
    safeSetJSON(STORAGE_KEYS.PLATE_SETTINGS, settings);
  }

  function calculatePlates(targetWeight, barWeight, availablePlates) {
    const rawTarget = parseFloat(targetWeight) || 0;
    const target = Math.min(2000, Math.max(0, rawTarget));
    const bar = parseFloat(barWeight) || 20;

    if (target <= bar) {
      return {
        platesPerSide: [],
        exact: true,
        closest: bar,
        summary: "Bar only (0 kg plates)",
        message: rawTarget > 0 && rawTarget < bar ? `Target is less than bar weight (${bar} kg)` : ""
      };
    }

    const weightNeededPerSide = (target - bar) / 2;
    const sortedPlates = [...(availablePlates || STANDARD_PLATES)].filter((p) => p > 0).sort((a, b) => b - a);

    let rem = weightNeededPerSide;
    const plates = [];
    const MAX_PLATES_PER_SIDE = 24;

    for (const p of sortedPlates) {
      while (rem >= p - 0.001 && plates.length < MAX_PLATES_PER_SIDE) {
        plates.push(p);
        rem = Math.round((rem - p) * 1000) / 1000;
      }
    }

    const exact = rem < 0.001;
    const loadedPerSide = plates.reduce((s, p) => s + p, 0);
    const closest = bar + loadedPerSide * 2;

    return {
      platesPerSide: plates,
      exact: exact,
      closest: closest,
      summary: plates.length > 0 ? plates.join(" + ") : "None",
      message: exact ? "" : `Closest possible: ${closest} kg`
    };
  }

  function renderBarbellSvg(barWeight, platesPerSide) {
    const plateStyles = {
      25: { h: 96, color: "#ef4444", text: "#fff" },
      20: { h: 88, color: "#3b82f6", text: "#fff" },
      15: { h: 80, color: "#eab308", text: "#000" },
      10: { h: 70, color: "#10b981", text: "#fff" },
      5: { h: 58, color: "#f8fafc", text: "#0f172a" },
      2.5: { h: 48, color: "#1e293b", text: "#94a3b8" },
      1.25: { h: 40, color: "#64748b", text: "#fff" },
      1: { h: 34, color: "#475569", text: "#fff" }
    };

    let platesSvg = "";
    let curX = 52;
    const plateWidth = 14;
    const plateGap = 3;

    platesPerSide.forEach((p) => {
      const style = plateStyles[p] || { h: 46, color: "#94a3b8", text: "#fff" };
      const y = (120 - style.h) / 2;
      platesSvg += `
        <rect x="${curX}" y="${y}" width="${plateWidth}" height="${style.h}" rx="3" fill="${style.color}" stroke="#0b0f19" stroke-width="1.5" />
        <text x="${curX + plateWidth / 2}" y="63" fill="${style.text}" font-size="8" font-weight="800" text-anchor="middle" dominant-baseline="middle">${p}</text>
      `;
      curX += plateWidth + plateGap;
    });

    const totalW = Math.max(240, curX + 40);

    return `
      <svg viewBox="0 0 ${totalW} 120" style="width:100%; height:120px; display:block;" xmlns="http://www.w3.org/2000/svg">
        <rect x="0" y="54" width="40" height="12" fill="#475569" rx="2" />
        <rect x="40" y="25" width="10" height="70" rx="3" fill="#64748b" stroke="#334155" stroke-width="1" />
        <rect x="50" y="53" width="${Math.max(120, curX + 20 - 50)}" height="14" fill="#94a3b8" rx="2" />
        ${platesSvg}
        ${
          platesPerSide.length > 0
            ? `<rect x="${curX + 1}" y="45" width="8" height="30" rx="2" fill="#f59e0b" stroke="#b45309" stroke-width="1" />`
            : ""
        }
      </svg>
    `;
  }

  function openPlateCalculator(initialWeight = null) {
    injectSmartStyles();
    const settings = getPlateSettings();
    plateCalcState.barWeight = settings.barWeight;
    plateCalcState.availablePlates = settings.availablePlates;

    if (initialWeight !== null && initialWeight !== undefined && !isNaN(parseFloat(initialWeight))) {
      const val = Math.max(0, parseFloat(initialWeight));
      plateCalcState.targetWeight = val > 0 ? val : (plateCalcState.targetWeight || 60);
    } else if (!plateCalcState.targetWeight) {
      plateCalcState.targetWeight = 60;
    }

    let modal = document.getElementById("workoutPlateCalcModal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "workoutPlateCalcModal";
      modal.className = "workout-smart-modal-overlay";
      modal.setAttribute("role", "dialog");
      modal.setAttribute("aria-modal", "true");
      modal.setAttribute("aria-labelledby", "plateCalcModalTitle");
      modal.innerHTML = `
        <div class="workout-smart-sheet">
          <div class="workout-smart-handle"></div>
          <div class="workout-smart-modal-header">
            <h3 class="workout-smart-modal-title" id="plateCalcModalTitle"><span aria-hidden="true">🏋️</span> Plate Calculator</h3>
            <button type="button" class="btn-icon btn-icon--sm" id="btnClosePlateCalc" aria-label="Close Plate Calculator">✕</button>
          </div>

          <div class="workout-pref-group">
            <label for="plateCalcWeightInput" id="plateCalcWeightLabel">Target Weight (kg)</label>
            <input type="number" id="plateCalcWeightInput" step="any" min="0" max="2000" inputmode="decimal" class="workout-plate-weight-input" />
          </div>

          <div class="workout-pref-group">
            <label>Barbell Weight</label>
            <div class="workout-pref-chips">
              <button type="button" class="workout-pref-chip" data-bar="20" id="plateBar20">Olympic (20 kg)</button>
              <button type="button" class="workout-pref-chip" data-bar="15" id="plateBar15">Standard (15 kg)</button>
            </div>
          </div>

          <div class="workout-pref-group">
            <label>Available Plates (tap to toggle)</label>
            <div class="workout-pref-chips" id="plateChipsContainer"></div>
          </div>

          <div class="workout-plate-result-box" id="plateResultContainer"></div>
        </div>
      `;
      document.body.appendChild(modal);

      modal.addEventListener("click", (e) => {
        if (e.target === modal) closePlateCalculator();
      });
      document.getElementById("btnClosePlateCalc").addEventListener("click", closePlateCalculator);

      const weightInput = document.getElementById("plateCalcWeightInput");
      weightInput.addEventListener("input", (e) => {
        plateCalcState.targetWeight = Math.max(0, parseFloat(e.target.value) || 0);
        updatePlateCalculatorDisplay();
      });

      document.getElementById("plateBar20").addEventListener("click", () => {
        plateCalcState.barWeight = 20;
        savePlateSettings({ barWeight: 20, availablePlates: plateCalcState.availablePlates });
        updatePlateCalculatorDisplay();
      });

      document.getElementById("plateBar15").addEventListener("click", () => {
        plateCalcState.barWeight = 15;
        savePlateSettings({ barWeight: 15, availablePlates: plateCalcState.availablePlates });
        updatePlateCalculatorDisplay();
      });
    }

    const weightInput = document.getElementById("plateCalcWeightInput");
    if (weightInput) weightInput.value = plateCalcState.targetWeight || "";

    updatePlateCalculatorDisplay();
    openSmartModalWithFocus(modal, "#plateCalcWeightInput", closePlateCalculator);
  }

  function closePlateCalculator() {
    const modal = document.getElementById("workoutPlateCalcModal");
    closeSmartModalWithFocus(modal);
  }

  function updatePlateCalculatorDisplay() {
    const labelEl = document.getElementById("plateCalcWeightLabel");
    if (labelEl) {
      const unit = getWeightUnit();
      const targetVal = parseFloat(plateCalcState.targetWeight) || 0;
      labelEl.textContent = unit === "lb" && targetVal > 0
        ? `Target Weight (kg) • ~${kgToLb(targetVal)} lb`
        : "Target Weight (kg)";
    }

    const bar20 = document.getElementById("plateBar20");
    const bar15 = document.getElementById("plateBar15");
    if (bar20 && bar15) {
      bar20.classList.toggle("active", plateCalcState.barWeight === 20);
      bar15.classList.toggle("active", plateCalcState.barWeight === 15);
      bar20.setAttribute("aria-pressed", String(plateCalcState.barWeight === 20));
      bar15.setAttribute("aria-pressed", String(plateCalcState.barWeight === 15));
    }

    const chipsContainer = document.getElementById("plateChipsContainer");
    if (chipsContainer) {
      chipsContainer.innerHTML = "";
      STANDARD_PLATES.forEach((p) => {
        const isAvail = plateCalcState.availablePlates.includes(p);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `workout-pref-chip ${isAvail ? "active" : ""}`;
        btn.textContent = `${p} kg`;
        btn.onclick = () => {
          if (isAvail) {
            plateCalcState.availablePlates = plateCalcState.availablePlates.filter((x) => x !== p);
          } else {
            plateCalcState.availablePlates.push(p);
          }
          savePlateSettings({ barWeight: plateCalcState.barWeight, availablePlates: plateCalcState.availablePlates });
          updatePlateCalculatorDisplay();
        };
        chipsContainer.appendChild(btn);
      });
    }

    const result = calculatePlates(plateCalcState.targetWeight, plateCalcState.barWeight, plateCalcState.availablePlates);
    const resultContainer = document.getElementById("plateResultContainer");
    if (resultContainer) {
      const exactBadge = result.exact
        ? `<span class="workout-plate-result-exact-badge exact">Exact Load</span>`
        : `<span class="workout-plate-result-exact-badge approx">Closest</span>`;

      const warningMsg = result.message
        ? `<p style="color:#f59e0b; font-size:0.8125rem; font-weight:700; margin:0;">⚠️ ${result.message}</p>`
        : "";

      resultContainer.innerHTML = `
        <div style="display:flex; align-items:center; justify-content:center; gap:8px;">
          <span style="font-size:0.8125rem; color:var(--text-secondary);">PER SIDE:</span>
          <span class="workout-plate-result-summary">${result.summary}</span>
          ${exactBadge}
        </div>
        ${warningMsg}
        <div class="workout-plate-barbell-svg-wrap">
          ${renderBarbellSvg(plateCalcState.barWeight, result.platesPerSide)}
        </div>
      `;
    }
  }

  // =========================================================================
  // PR CELEBRATION
  // =========================================================================
  function checkAndCelebratePR(exIndex, sIndex) {
    if (!window.activeWorkout || !window.activeWorkout.exercises) return;
    const ex = window.activeWorkout.exercises[exIndex];
    if (!ex || !ex.sets) return;
    const set = ex.sets[sIndex];
    if (!set) return;

    if (set.type === "Warm-up" || set.type === "warm-up" || set.type === "W") return;

    const wt = parseFloat(set.weight) || 0;
    const reps = parseInt(set.reps, 10) || 0;
    if (wt <= 0) return;

    const workoutPrs = safeGetJSON(STORAGE_KEYS.PRS, {});
    const prevPr = workoutPrs[ex.name] || {};
    let prevBestWeight = prevPr.bestWeight || 0;
    let prevBest1RM = prevPr.best1RM || 0;

    if (prevBestWeight === 0 && prevBest1RM === 0) {
      const saved = getSavedWorkouts();
      let hasPriorSession = false;
      saved.forEach((w) => {
        if (!w.exercises) return;
        const matched = w.exercises.find((e) => (e.name || "").toLowerCase() === ex.name.toLowerCase());
        if (matched && matched.sets) {
          matched.sets.forEach((s) => {
            if (s.type !== "Warm-up" && parseFloat(s.weight) > 0) {
              hasPriorSession = true;
              const wVal = parseFloat(s.weight);
              const rVal = parseInt(s.reps, 10) || 0;
              if (wVal > prevBestWeight) prevBestWeight = wVal;
              const est = rVal > 0 ? wVal * (1 + rVal / 30) : wVal;
              if (est > prevBest1RM) prevBest1RM = est;
            }
          });
        }
      });

      if (!hasPriorSession) return; // First-ever workout records baseline
    }

    const current1RM = reps > 0 ? wt * (1 + reps / 30) : wt;
    const isWeightPR = wt > prevBestWeight;
    const is1RMPR = current1RM > prevBest1RM + 0.1;

    if (isWeightPR || is1RMPR) {
      window.activeWorkout._celebratedPRs = window.activeWorkout._celebratedPRs || {};
      if (window.activeWorkout._celebratedPRs[ex.name]) return;
      window.activeWorkout._celebratedPRs[ex.name] = true;

      triggerPRCelebration(ex.name, wt);
    }
  }

  function triggerPRCelebration(exerciseName, weightKg) {
    injectSmartStyles();
    const prefs = getPreferences();

    if (prefs.vibrationEnabled && typeof navigator !== "undefined" && navigator.vibrate) {
      try {
        navigator.vibrate([100, 50, 100]);
      } catch (e) {}
    }

    const prefersReducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!prefersReducedMotion) {
      let overlay = document.getElementById("workoutPrCelebrationOverlay");
      if (!overlay) {
        overlay = document.createElement("div");
        overlay.id = "workoutPrCelebrationOverlay";
        document.body.appendChild(overlay);
      }

      const colors = ["#e11d48", "#f43f5e", "#f59e0b", "#fbbf24", "#d97706", "#ffffff"];
      const fragment = document.createDocumentFragment ? document.createDocumentFragment() : overlay;
      for (let i = 0; i < 40; i++) {
        const piece = document.createElement("div");
        piece.className = "workout-pr-confetti-piece";
        piece.style.left = `${Math.random() * 100}vw`;
        piece.style.top = "-10px";
        piece.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
        piece.style.width = `${Math.floor(Math.random() * 8 + 6)}px`;
        piece.style.height = `${Math.floor(Math.random() * 12 + 6)}px`;
        piece.style.animationDuration = `${Math.random() * 0.6 + 1.1}s`;
        piece.style.animationDelay = `${Math.random() * 0.25}s`;
        fragment.appendChild(piece);
      }
      if (fragment !== overlay) overlay.appendChild(fragment);

      if (prConfettiTimeoutId) clearTimeout(prConfettiTimeoutId);
      prConfettiTimeoutId = setTimeout(() => {
        if (overlay && overlay.parentNode) overlay.innerHTML = "";
        prConfettiTimeoutId = null;
      }, 1800);
    }

    if (prToastTimeoutId) clearTimeout(prToastTimeoutId);
    if (prToastRemoveTimeoutId) clearTimeout(prToastRemoveTimeoutId);
    const existingToast = document.querySelector ? document.querySelector(".workout-pr-toast") : null;
    if (existingToast) existingToast.remove();

    const unit = getWeightUnit();
    const displayWt = formatWeight(weightKg, false);

    const toast = document.createElement("div");
    toast.className = "workout-pr-toast";
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    toast.innerHTML = `<span aria-hidden="true">🏆</span><span>New PR! ${escapeHtml(exerciseName)} ${displayWt} ${unit}</span>`;
    document.body.appendChild(toast);

    (window.requestAnimationFrame || window.setTimeout)(() => toast.classList.add("show"), 16);

    prToastTimeoutId = setTimeout(() => {
      toast.classList.remove("show");
      prToastRemoveTimeoutId = setTimeout(() => {
        if (toast.remove) toast.remove();
        else if (toast.parentNode) toast.parentNode.removeChild(toast);
        prToastRemoveTimeoutId = null;
      }, 300);
      prToastTimeoutId = null;
    }, 2200);
  }

  // =========================================================================
  // MUSCLE RECOVERY MAP
  // =========================================================================
  function calculateRecoveryStatus(hoursAgo, workingSets) {
    if (hoursAgo === null || hoursAgo === undefined || isNaN(hoursAgo)) {
      return { status: "green", color: "#10b981", label: "Fresh", readyInHours: 0, hoursAgo: null, workingSets: 0 };
    }

    let neededHours = 48;
    if (workingSets >= 12) neededHours = 72;
    else if (workingSets >= 8) neededHours = 60;
    else if (workingSets <= 3 && workingSets > 0) neededHours = 36;

    let status = "green";
    let color = "#10b981";

    if (hoursAgo < 24 || (workingSets >= 8 && hoursAgo < 36)) {
      status = "red";
      color = "#ef4444";
    } else if (hoursAgo < neededHours) {
      status = "orange";
      color = "#f59e0b";
    } else {
      status = "green";
      color = "#10b981";
    }

    const readyInHours = Math.max(0, Math.ceil(neededHours - hoursAgo));

    return {
      status,
      color,
      label: status === "green" ? "Fresh" : status === "orange" ? "Rebuilding" : "Recovering",
      readyInHours: status === "green" ? 0 : readyInHours,
      hoursAgo: Math.round(hoursAgo * 10) / 10,
      workingSets: workingSets || 0
    };
  }

  function computeAllMusclesRecovery(workouts) {
    const rev = getWorkoutRevision();
    const now = Date.now();
    if (
      derivedCache.revision === rev &&
      derivedCache.recoveryMap &&
      now - derivedCache.recoveryAt < 60000
    ) {
      return derivedCache.recoveryMap;
    }

    const recoveryMap = {};

    MUSCLE_GROUPS.forEach((m) => {
      recoveryMap[m] = { lastTrainedDate: null, hoursAgo: null, workingSets: 0 };
    });

    (workouts || []).forEach((w) => {
      const workoutTime = getWorkoutTimestamp(w);
      const hours = (now - workoutTime) / (1000 * 60 * 60);
      if (hours < 0) return;

      if (w.exercises && Array.isArray(w.exercises)) {
        w.exercises.forEach((ex) => {
          const muscleGroup = mapExerciseToMuscle(ex.name, ex.muscle);
          if (!recoveryMap[muscleGroup]) return;

          const workingSetsCount = (ex.sets || []).filter(
            (s) => s.done !== false && s.type !== "Warm-up" && (parseFloat(s.weight) > 0 || parseInt(s.reps, 10) > 0)
          ).length;

          if (workingSetsCount > 0) {
            if (recoveryMap[muscleGroup].hoursAgo === null || hours < recoveryMap[muscleGroup].hoursAgo - 0.01) {
              recoveryMap[muscleGroup].hoursAgo = hours;
              recoveryMap[muscleGroup].lastTrainedDate = w.date || getISTYMD(workoutTime);
              recoveryMap[muscleGroup].workingSets = workingSetsCount;
            } else if (Math.abs(hours - recoveryMap[muscleGroup].hoursAgo) <= 0.01) {
              recoveryMap[muscleGroup].workingSets += workingSetsCount;
            }
          }
        });
      }
    });

    const result = {};
    MUSCLE_GROUPS.forEach((m) => {
      const data = recoveryMap[m];
      const rec = calculateRecoveryStatus(data.hoursAgo, data.workingSets);
      result[m] = {
        muscle: m,
        status: rec.status,
        color: rec.color,
        label: rec.label,
        readyInHours: rec.readyInHours,
        hoursAgo: rec.hoursAgo,
        workingSets: rec.workingSets,
        lastTrainedDate: data.lastTrainedDate
      };
    });

    derivedCache.revision = rev;
    derivedCache.recoveryMap = result;
    derivedCache.recoveryAt = now;
    return result;
  }

  function renderFrontAndBackSvg(recoveryData) {
    const getColor = (muscle) => (recoveryData[muscle] ? recoveryData[muscle].color : "#10b981");

    return `
      <svg viewBox="0 0 320 230" class="workout-recovery-svg" xmlns="http://www.w3.org/2000/svg">
        <text x="80" y="14" fill="#94a3b8" font-size="10" font-weight="700" text-anchor="middle">FRONT</text>
        <text x="240" y="14" fill="#94a3b8" font-size="10" font-weight="700" text-anchor="middle">BACK</text>

        <!-- FRONT -->
        <ellipse cx="80" cy="28" rx="9" ry="11" fill="#1e293b" stroke="#334155" stroke-width="1.2" />
        <rect x="76.5" y="38" width="7" height="6" fill="#1e293b" />
        <path d="M 57 44 Q 68 42 70 52 L 56 50 Z" class="muscle-path" data-muscle="Shoulders" fill="${getColor("Shoulders")}" stroke="#0b0f19" stroke-width="1.2" />
        <path d="M 103 44 Q 92 42 90 52 L 104 50 Z" class="muscle-path" data-muscle="Shoulders" fill="${getColor("Shoulders")}" stroke="#0b0f19" stroke-width="1.2" />
        <path d="M 70 44 L 79 46 L 79 60 L 68 58 Z" class="muscle-path" data-muscle="Chest" fill="${getColor("Chest")}" stroke="#0b0f19" stroke-width="1.2" />
        <path d="M 81 46 L 90 44 L 92 58 L 81 60 Z" class="muscle-path" data-muscle="Chest" fill="${getColor("Chest")}" stroke="#0b0f19" stroke-width="1.2" />
        <path d="M 54 52 L 60 54 L 56 75 L 50 72 Z" class="muscle-path" data-muscle="Biceps" fill="${getColor("Biceps")}" stroke="#0b0f19" stroke-width="1.2" />
        <path d="M 100 54 L 106 52 L 110 72 L 104 75 Z" class="muscle-path" data-muscle="Biceps" fill="${getColor("Biceps")}" stroke="#0b0f19" stroke-width="1.2" />
        <path d="M 49 74 L 56 77 L 50 106 L 43 101 Z" class="muscle-path" data-muscle="Forearms" fill="${getColor("Forearms")}" stroke="#0b0f19" stroke-width="1.2" />
        <path d="M 104 77 L 111 74 L 117 101 L 110 106 Z" class="muscle-path" data-muscle="Forearms" fill="${getColor("Forearms")}" stroke="#0b0f19" stroke-width="1.2" />
        <path d="M 70 61 L 90 61 L 87 96 L 73 96 Z" class="muscle-path" data-muscle="Core" fill="${getColor("Core")}" stroke="#0b0f19" stroke-width="1.2" />
        <path d="M 68 100 L 79 100 L 77 154 L 64 150 Z" class="muscle-path" data-muscle="Quads" fill="${getColor("Quads")}" stroke="#0b0f19" stroke-width="1.2" />
        <path d="M 81 100 L 92 100 L 96 150 L 83 154 Z" class="muscle-path" data-muscle="Quads" fill="${getColor("Quads")}" stroke="#0b0f19" stroke-width="1.2" />
        <path d="M 66 156 L 74 156 L 72 214 L 66 214 Z" fill="#1e293b" stroke="#0b0f19" stroke-width="1" />
        <path d="M 86 156 L 94 156 L 94 214 L 88 214 Z" fill="#1e293b" stroke="#0b0f19" stroke-width="1" />

        <!-- BACK -->
        <ellipse cx="240" cy="28" rx="9" ry="11" fill="#1e293b" stroke="#334155" stroke-width="1.2" />
        <path d="M 217 44 Q 228 42 230 52 L 216 50 Z" class="muscle-path" data-muscle="Shoulders" fill="${getColor("Shoulders")}" stroke="#0b0f19" stroke-width="1.2" />
        <path d="M 263 44 Q 252 42 250 52 L 264 50 Z" class="muscle-path" data-muscle="Shoulders" fill="${getColor("Shoulders")}" stroke="#0b0f19" stroke-width="1.2" />
        <path d="M 230 42 L 250 42 L 256 70 L 248 90 L 232 90 L 224 70 Z" class="muscle-path" data-muscle="Back" fill="${getColor("Back")}" stroke="#0b0f19" stroke-width="1.2" />
        <path d="M 214 52 L 220 54 L 216 75 L 210 72 Z" class="muscle-path" data-muscle="Triceps" fill="${getColor("Triceps")}" stroke="#0b0f19" stroke-width="1.2" />
        <path d="M 260 54 L 266 52 L 270 72 L 264 75 Z" class="muscle-path" data-muscle="Triceps" fill="${getColor("Triceps")}" stroke="#0b0f19" stroke-width="1.2" />
        <path d="M 209 74 L 216 77 L 210 106 L 203 101 Z" class="muscle-path" data-muscle="Forearms" fill="${getColor("Forearms")}" stroke="#0b0f19" stroke-width="1.2" />
        <path d="M 264 77 L 271 74 L 277 101 L 270 106 Z" class="muscle-path" data-muscle="Forearms" fill="${getColor("Forearms")}" stroke="#0b0f19" stroke-width="1.2" />
        <path d="M 227 92 L 239 92 L 239 116 L 224 112 Z" class="muscle-path" data-muscle="Glutes" fill="${getColor("Glutes")}" stroke="#0b0f19" stroke-width="1.2" />
        <path d="M 241 92 L 253 92 L 256 112 L 241 116 Z" class="muscle-path" data-muscle="Glutes" fill="${getColor("Glutes")}" stroke="#0b0f19" stroke-width="1.2" />
        <path d="M 224 116 L 238 118 L 236 156 L 223 154 Z" class="muscle-path" data-muscle="Hamstrings" fill="${getColor("Hamstrings")}" stroke="#0b0f19" stroke-width="1.2" />
        <path d="M 242 118 L 256 116 L 257 154 L 244 156 Z" class="muscle-path" data-muscle="Hamstrings" fill="${getColor("Hamstrings")}" stroke="#0b0f19" stroke-width="1.2" />
        <path d="M 223 158 L 235 158 L 231 214 L 225 214 Z" class="muscle-path" data-muscle="Calves" fill="${getColor("Calves")}" stroke="#0b0f19" stroke-width="1.2" />
        <path d="M 245 158 L 257 158 L 255 214 L 249 214 Z" class="muscle-path" data-muscle="Calves" fill="${getColor("Calves")}" stroke="#0b0f19" stroke-width="1.2" />
      </svg>
    `;
  }

  function pickFreshestRoutine(recoveryData) {
    let routines = window.userRoutines || safeGetJSON(STORAGE_KEYS.ROUTINES, []);
    if (!routines || routines.length === 0) {
      if (typeof window.getMigratedDefaultRoutines === "function") {
        routines = window.getMigratedDefaultRoutines();
      }
    }
    if (!routines || routines.length === 0) return null;

    let bestRoutine = null;
    let highestScore = -999;

    routines.forEach((r) => {
      let score = 0;
      const exList = r.exercises || [];
      if (exList.length === 0) return;

      exList.forEach((item) => {
        const exName = typeof item === "string" ? item : item.name;
        const fallback = typeof item === "object" ? item.muscle : "";
        const m = mapExerciseToMuscle(exName, fallback);
        const st = recoveryData[m] ? recoveryData[m].status : "green";

        if (st === "green") score += 3;
        else if (st === "orange") score += 1;
        else if (st === "red") score -= 4;
      });

      if (score > highestScore) {
        highestScore = score;
        bestRoutine = r;
      }
    });

    return bestRoutine || routines[0];
  }

  function renderMuscleRecoveryCard(containerEl, workouts) {
    if (!containerEl) return;
    injectSmartStyles();

    const recoveryData = computeAllMusclesRecovery(workouts);
    const selInfo = recoveryData[activeSelectedMuscle] || recoveryData["Chest"];

    const freshMuscles = Object.entries(recoveryData)
      .filter(([_, info]) => info.status === "green")
      .map(([m]) => m);

    const freshText = freshMuscles.length > 0 ? freshMuscles.slice(0, 3).join(", ") : "All recovering";
    const bestRoutine = pickFreshestRoutine(recoveryData);

    const getReadyText = (info) =>
      info.status === "green"
        ? "Fresh"
        : info.readyInHours > 0
        ? `Ready in ~${info.readyInHours}h`
        : "Fresh";

    const getLastDateText = (info) =>
      info.lastTrainedDate
        ? `${info.lastTrainedDate} (${Math.round(info.hoursAgo)}h ago)`
        : "Never trained";

    const readyText = getReadyText(selInfo);
    const lastDateText = getLastDateText(selInfo);

    containerEl.className = "card workout-recovery-card";
    containerEl.innerHTML = `
      <div class="card__header" style="display:flex; justify-content:space-between; align-items:center;">
        <div>
          <h3 class="card__title">Muscle Recovery</h3>
          <small style="color:var(--text-secondary); font-size:0.75rem;">Interactive anatomy & fatigue tracking</small>
        </div>
      </div>

      <div class="workout-recovery-map-container">
        ${renderFrontAndBackSvg(recoveryData)}
      </div>

      <div class="workout-recovery-legend">
        <span class="workout-recovery-legend-item"><span class="workout-recovery-dot red"></span> Trained &lt; 24h</span>
        <span class="workout-recovery-legend-item"><span class="workout-recovery-dot orange"></span> Rebuilding (24-48h)</span>
        <span class="workout-recovery-legend-item"><span class="workout-recovery-dot green"></span> Fresh (48h+)</span>
      </div>

      <div class="workout-recovery-muscle-pills">
        ${MUSCLE_GROUPS.map((m) => {
          const info = recoveryData[m];
          const isSel = m === activeSelectedMuscle;
          return `
            <button type="button" class="workout-muscle-pill ${isSel ? "selected" : ""}" data-muscle-btn="${m}" aria-pressed="${isSel}">
              <span class="workout-recovery-dot ${info.status}" aria-hidden="true"></span>
              <span>${m}</span>
            </button>
          `;
        }).join("")}
      </div>

      <div class="workout-recovery-info-box" id="workoutRecoveryInfoBox">
        <div class="workout-recovery-info-main">
          <strong id="workoutRecoveryMuscleName">${escapeHtml(selInfo.muscle)}</strong>
          <small id="workoutRecoveryMuscleMeta">${escapeHtml(lastDateText)} • ${selInfo.workingSets} working ${selInfo.workingSets === 1 ? "set" : "sets"}</small>
        </div>
        <span class="workout-recovery-badge ${selInfo.status}" id="workoutRecoveryMuscleBadge">${readyText}</span>
      </div>

      <div class="workout-recovery-suggestion-row">
        <p class="workout-recovery-suggestion-text">
          Fresh today: <strong>${escapeHtml(freshText)}</strong>
        </p>
        ${
          bestRoutine
            ? `<button type="button" class="btn btn--primary btn--sm workout-btn-suggested-routine" id="btnStartSuggestedRoutine">
                ⚡ Start Suggested Routine: ${escapeHtml(bestRoutine.name)}
              </button>`
            : ""
        }
      </div>
    `;

    const updateSelectedMuscleInPlace = (muscleName) => {
      activeSelectedMuscle = muscleName;
      const info = recoveryData[muscleName] || recoveryData["Chest"];
      containerEl.querySelectorAll(".muscle-path").forEach((pathEl) => {
        pathEl.classList.toggle("selected", pathEl.getAttribute("data-muscle") === muscleName);
      });
      containerEl.querySelectorAll("[data-muscle-btn]").forEach((pillEl) => {
        const isSel = pillEl.getAttribute("data-muscle-btn") === muscleName;
        pillEl.classList.toggle("selected", isSel);
        pillEl.setAttribute("aria-pressed", String(isSel));
      });
      const nameEl = containerEl.querySelector("#workoutRecoveryMuscleName");
      const metaEl = containerEl.querySelector("#workoutRecoveryMuscleMeta");
      const badgeEl = containerEl.querySelector("#workoutRecoveryMuscleBadge");
      if (nameEl) nameEl.textContent = info.muscle;
      if (metaEl) metaEl.textContent = `${getLastDateText(info)} • ${info.workingSets} working ${info.workingSets === 1 ? "set" : "sets"}`;
      if (badgeEl) {
        badgeEl.className = `workout-recovery-badge ${info.status}`;
        badgeEl.textContent = getReadyText(info);
      }
    };

    const paths = containerEl.querySelectorAll(".muscle-path");
    paths.forEach((p) => {
      const m = p.getAttribute("data-muscle");
      p.setAttribute("tabindex", "0");
      p.setAttribute("role", "button");
      p.setAttribute("aria-label", `Inspect ${m} recovery`);
      if (m === activeSelectedMuscle) p.classList.add("selected");
      p.addEventListener("click", () => updateSelectedMuscleInPlace(m));
      p.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          updateSelectedMuscleInPlace(m);
        }
      });
    });

    const pills = containerEl.querySelectorAll("[data-muscle-btn]");
    pills.forEach((btn) => {
      btn.addEventListener("click", () => updateSelectedMuscleInPlace(btn.getAttribute("data-muscle-btn")));
    });

    const routineBtn = containerEl.querySelector("#btnStartSuggestedRoutine");
    if (routineBtn && bestRoutine) {
      routineBtn.addEventListener("click", () => {
        if (typeof window.startNewActiveWorkout === "function") {
          window.startNewActiveWorkout(bestRoutine.id || bestRoutine.name);
        }
      });
    }
  }

  // =========================================================================
  // PLATEAU AND DELOAD ALERTS
  // =========================================================================
  function getDismissedPlateaus() {
    return safeGetJSON(STORAGE_KEYS.PLATEAU_DISMISSED, {});
  }

  function getDismissedDeload() {
    const val = safeGetItem(STORAGE_KEYS.DELOAD_DISMISSED, "");
    return val ? parseInt(val, 10) || 0 : 0;
  }

  function dismissPlateau(exerciseName) {
    const data = getDismissedPlateaus();
    data[exerciseName] = Date.now();
    safeSetJSON(STORAGE_KEYS.PLATEAU_DISMISSED, data);
    alertDismissVersion++;
    derivedCache.alertKey = "";
  }

  function dismissDeload() {
    safeSetJSON(STORAGE_KEYS.DELOAD_DISMISSED, Date.now().toString());
    alertDismissVersion++;
    derivedCache.alertKey = "";
  }

  function detectPlateauAndDeloadAlerts(workouts) {
    if (!workouts || workouts.length < 4) return null;

    const rev = getWorkoutRevision();
    const todayKey = getISTYMD(Date.now());
    const cacheKey = `${rev}_${todayKey}_${alertDismissVersion}_${workouts.length}`;
    if (derivedCache.alertKey === cacheKey && derivedCache.alertResult !== undefined) {
      return derivedCache.alertResult;
    }

    const TWO_WEEKS_MS = 14 * 24 * 60 * 60 * 1000;
    const now = Date.now();

    const exerciseHistory = {};
    workouts.forEach((w) => {
      if (!w.exercises || !Array.isArray(w.exercises)) return;
      w.exercises.forEach((ex) => {
        if (!ex.name) return;
        const workingSets = (ex.sets || []).filter(
          (s) => s.done !== false && s.type !== "Warm-up" && (parseFloat(s.weight) > 0 || parseInt(s.reps, 10) > 0)
        );
        if (workingSets.length === 0) return;

        let topWeight = 0;
        let max1RM = 0;
        workingSets.forEach((s) => {
          const wt = parseFloat(s.weight) || 0;
          const reps = parseInt(s.reps, 10) || 0;
          if (wt > topWeight) topWeight = wt;
          const est = reps > 0 ? wt * (1 + reps / 30) : wt;
          if (est > max1RM) max1RM = est;
        });

        if (topWeight > 0) {
          exerciseHistory[ex.name] = exerciseHistory[ex.name] || [];
          exerciseHistory[ex.name].push({ topWeight, est1RM: max1RM, date: w.date });
        }
      });
    });

    const plateauedExercises = [];
    const dismissedPlateaus = getDismissedPlateaus();

    Object.entries(exerciseHistory).forEach(([exName, sessions]) => {
      if (sessions.length < 4) return;
      const sNewest = sessions[0];
      const sOldest = sessions[3];
      const middleMaxWeight = Math.max(sessions[1].topWeight, sessions[2].topWeight);
      const middleMax1RM = Math.max(sessions[1].est1RM, sessions[2].est1RM);

      const notImproved =
        sNewest.topWeight <= sOldest.topWeight &&
        sNewest.est1RM <= sOldest.est1RM &&
        middleMaxWeight <= sOldest.topWeight &&
        middleMax1RM <= sOldest.est1RM;

      if (notImproved) plateauedExercises.push(exName);
    });

    let triggerDeload = plateauedExercises.length >= 2;

    if (!triggerDeload && workouts.length >= 12) {
      const weekVolume = [0, 0, 0, 0, 0, 0];
      workouts.forEach((w) => {
        const time = getWorkoutTimestamp(w);
        const daysAgo = (now - time) / (1000 * 60 * 60 * 24);
        const weekIdx = Math.floor(daysAgo / 7);
        if (weekIdx >= 0 && weekIdx < 6) {
          weekVolume[weekIdx] += w.totalVolume || 0;
        }
      });

      const hasAllWeeks = weekVolume.every((v) => v > 0);
      if (hasAllWeeks) {
        let rising = true;
        for (let i = 4; i >= 0; i--) {
          if (weekVolume[i] < weekVolume[i + 1] * 0.75) {
            rising = false;
            break;
          }
        }
        if (rising && weekVolume[0] > weekVolume[5]) triggerDeload = true;
      }
    }

    const lastDeloadDismiss = getDismissedDeload();
    let result = null;
    if (triggerDeload && now - lastDeloadDismiss > TWO_WEEKS_MS) {
      result = {
        type: "deload",
        badge: "DELOAD ADVISORY",
        message: "Consider a deload week: reduce weight by 40-50% this week.",
        isDanger: true,
        dismissKey: "deload"
      };
    } else {
      for (let i = 0; i < plateauedExercises.length; i++) {
        const exName = plateauedExercises[i];
        const dismissedTime = dismissedPlateaus[exName] || 0;
        if (now - dismissedTime > TWO_WEEKS_MS) {
          result = {
            type: "plateau",
            exercise: exName,
            badge: "PLATEAU DETECTED",
            message: `${exName} has stalled for 4 sessions. Try: lower the weight by 10% and add reps, change the rep range, or swap the exercise.`,
            isDanger: false,
            dismissKey: exName
          };
          break;
        }
      }
    }

    derivedCache.alertKey = cacheKey;
    derivedCache.alertResult = result;
    return result;
  }

  function renderAlertCard(containerEl, workouts) {
    if (!containerEl) return;
    const alert = detectPlateauAndDeloadAlerts(workouts);
    if (!alert) {
      containerEl.innerHTML = "";
      containerEl.style.display = "none";
      return;
    }

    injectSmartStyles();
    containerEl.style.display = "block";
    containerEl.innerHTML = `
      <div class="workout-smart-alert-card ${alert.isDanger ? "alert--danger" : ""}">
        <div class="workout-smart-alert-header">
          <span class="workout-smart-alert-badge">
            ${alert.isDanger ? "🛡️" : "⚡"} ${alert.badge}
          </span>
          <button type="button" class="btn btn--ghost btn--sm workout-smart-alert-dismiss-btn" id="btnDismissWorkoutAlert">
            Dismiss
          </button>
        </div>
        <p class="workout-smart-alert-msg">${escapeHtml(alert.message)}</p>
      </div>
    `;

    const btnDismiss = containerEl.querySelector ? containerEl.querySelector("#btnDismissWorkoutAlert") : null;
    if (btnDismiss) {
      btnDismiss.addEventListener("click", () => {
        if (alert.type === "deload") dismissDeload();
        else dismissPlateau(alert.dismissKey);
        renderAlertCard(containerEl, workouts);
      });
    }
  }

  // =========================================================================
  // DASHBOARD WIDGETS INTEGRATION
  // =========================================================================
  function renderDashboardWidgets(workouts) {
    const list = workouts || getSavedWorkouts();

    const alertsContainer = document.getElementById("workoutSmartAlertsContainer");
    if (alertsContainer) renderAlertCard(alertsContainer, list);

    const recoveryContainer = document.getElementById("workoutMuscleRecoveryCard");
    if (recoveryContainer) renderMuscleRecoveryCard(recoveryContainer, list);
  }

  // =========================================================================
  // PUBLIC API EXPORT
  // =========================================================================
  window.WorkoutSmart = {
    // Preferences & Rest Timers
    getPreferences,
    savePreferences,
    openPreferencesSheet,
    closePreferencesSheet,
    getWeightUnit,
    kgToLb,
    lbToKg,
    formatWeight,
    getExerciseRestTime,
    promptExerciseRestTime,
    requestScreenWakeLock,
    releaseScreenWakeLock,

    // Weekly Summary Card
    openWeeklySummaryModal,
    closeWeeklySummaryModal,
    getWeeklyStats,
    renderWeeklySummaryCanvas,
    shareWeeklySummaryImage,
    downloadWeeklySummaryImage,

    // Data Export and Import
    exportWorkoutJSON,
    exportWorkoutCSV,
    validateBackupPayload,
    handleImportFile,
    applyImport,

    // Smart Features A-E
    computeProgressiveOverload,
    applyOverloadSuggestion,
    calculatePlates,
    openPlateCalculator,
    closePlateCalculator,
    checkAndCelebratePR,
    triggerPRCelebration,
    calculateRecoveryStatus,
    computeAllMusclesRecovery,
    renderDashboardWidgets,
    renderMuscleRecoveryCard,
    renderAlertCard,
    getPlateSettings,
    savePlateSettings,

    // Safe storage, date & cache helpers
    safeGetJSON,
    safeSetJSON,
    safeGetItem,
    safeRemoveItem,
    showSmartToast,
    invalidateCaches,
    cleanupActiveTimers,
    getISTYMD,
    getISTParts,
    parseWorkoutDateSafely
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", injectSmartStyles);
  } else {
    injectSmartStyles();
  }
})(window, document);
