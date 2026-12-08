/**
 * MeShine Sleep Tracker Engine (sleepEngine.js)
 * All sleep calculations, migrations, active session persistence, scoring,
 * consistency, debt, calendar heatmap, and rule-based insights live here.
 * Zero external dependencies. Safe for Asia/Kolkata (+05:30) and midnight rollovers.
 */
(function (global) {
  "use strict";

  const STORAGE_KEY = "lifeflow_premium_sleep";
  const ACTIVE_SESSION_KEY = "sleep_active_session";
  const GOAL_HOURS = 8;
  const UNUSUAL_MIN_HOURS = 0.5; // 30 minutes
  const UNUSUAL_MAX_HOURS = 14;  // 14 hours

  let records = [];
  const listeners = new Set();

  // ===== Date & Time Helpers (Local-calendar safe, zero toISOString UTC drift) =====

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
    const match = /^(\d{1,2}):(\d{2})$/.exec(trimmed);
    if (!match) return null;
    const h = parseInt(match[1], 10);
    const m = parseInt(match[2], 10);
    if (h < 0 || h > 23 || m < 0 || m > 59) return null;
    return {
      h,
      m,
      minutes: h * 60 + m,
      normalized: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`,
    };
  }

  function formatTimeFromTs(ts) {
    if (!Number.isFinite(ts)) return "--:--";
    const dt = new Date(ts);
    if (Number.isNaN(dt.getTime())) return "--:--";
    return `${String(dt.getHours()).padStart(2, "0")}:${String(dt.getMinutes()).padStart(2, "0")}`;
  }

  function minutesToHHMM(minutes) {
    if (!Number.isFinite(minutes)) return "--:--";
    const normalized = ((Math.round(minutes) % 1440) + 1440) % 1440;
    const h = Math.floor(normalized / 60);
    const m = normalized % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }

  function formatDurationHM(hours) {
    if (!Number.isFinite(hours) || hours < 0) return "--";
    const totalMin = Math.round(hours * 60);
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    return `${h}h ${m}m`;
  }

  function formatDurationCompact(hours) {
    if (!Number.isFinite(hours) || hours < 0) return "--";
    const totalMin = Math.round(hours * 60);
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    if (h === 0) return `${m}m`;
    if (m === 0) return `${h}h`;
    return `${h}h ${m}m`;
  }

  function formatElapsedHMS(elapsedMs) {
    if (!Number.isFinite(elapsedMs) || elapsedMs < 0) return "0h 00m 00s";
    const totalSec = Math.floor(elapsedMs / 1000);
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return `${h}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`;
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

  function formatRowDate(dateKey) {
    const dt = parseDateKey(dateKey);
    if (!dt) return dateKey || "Unknown Date";
    const midday = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate(), 12, 0, 0);
    return midday.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  function formatShortDay(dateKey) {
    const dt = parseDateKey(dateKey);
    if (!dt) return { weekday: "-", day: "" };
    const midday = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate(), 12, 0, 0);
    const weekday = midday.toLocaleDateString(undefined, { weekday: "short" });
    return { weekday, day: String(dt.getDate()) };
  }

  function formatMonthYear(year, monthIndex) {
    const dt = new Date(year, monthIndex, 15, 12, 0, 0);
    return dt.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  }

  // ===== Timing & Duration Calculations =====

  function resolveRecordWakeDateKey(record) {
    if (record && typeof record.wakeDate === "string" && parseDateKey(record.wakeDate)) {
      return record.wakeDate;
    }
    if (record && Number.isFinite(record.waketimeTs)) {
      return getLocalDateKey(new Date(record.waketimeTs));
    }
    if (record && typeof record.date === "string" && parseDateKey(record.date)) {
      return record.date;
    }

    const hasValidEpochId =
      record &&
      typeof record.id === "number" &&
      Number.isFinite(record.id) &&
      record.id > 1000000000000 &&
      record.id < 4102444800000;

    if (hasValidEpochId) {
      const idDate = new Date(record.id);
      if (!record.date || idDate.toLocaleDateString() === record.date) {
        return getLocalDateKey(idDate);
      }
    }

    if (record && typeof record.date === "string") {
      const slashMatch = /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/.exec(record.date.trim());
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
          let resolvedFromId = false;
          if (hasValidEpochId) {
            const idDt = new Date(record.id);
            const idY = idDt.getFullYear();
            const idM = idDt.getMonth() + 1;
            const idD = idDt.getDate();
            if (idY === y && ((idM === a && idD === b) || (idM === b && idD === a))) {
              month = idM;
              day = idD;
              resolvedFromId = true;
            }
          }
          if (!resolvedFromId) {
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
        const key = `${y}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
        if (parseDateKey(key)) return key;
      }
      const parsedNative = new Date(record.date);
      if (!Number.isNaN(parsedNative.getTime())) {
        return getLocalDateKey(parsedNative);
      }
    }

    if (hasValidEpochId) {
      return getLocalDateKey(new Date(record.id));
    }
    return getLocalDateKey(new Date());
  }

  /**
   * Computes full timestamps and duration from bedtime HH:MM, wake-up HH:MM, and wake-up date.
   * If wake-up <= bedtime, bedtime is placed on the previous calendar day (+24h crossing midnight).
   * Record date is always the wake-up date.
   */
  function computeSleepTiming(bedtimeStr, waketimeStr, wakeDateKey) {
    const bed = parseTimeHHMM(bedtimeStr);
    const wake = parseTimeHHMM(waketimeStr);
    const wakeBase = parseDateKey(wakeDateKey);
    if (!bed || !wake || !wakeBase) return null;

    const wakeDateObj = new Date(
      wakeBase.getFullYear(),
      wakeBase.getMonth(),
      wakeBase.getDate(),
      wake.h,
      wake.m,
      0,
      0
    );
    const bedDateObj = new Date(
      wakeBase.getFullYear(),
      wakeBase.getMonth(),
      wakeBase.getDate(),
      bed.h,
      bed.m,
      0,
      0
    );

    if (wakeDateObj.getTime() <= bedDateObj.getTime()) {
      bedDateObj.setDate(bedDateObj.getDate() - 1);
    }

    const duration =
      Math.round(((wakeDateObj.getTime() - bedDateObj.getTime()) / 3600000) * 100) / 100;

    return {
      bedtime: bed.normalized,
      waketime: wake.normalized,
      wakeDate: getLocalDateKey(wakeDateObj),
      bedtimeTs: bedDateObj.getTime(),
      waketimeTs: wakeDateObj.getTime(),
      duration,
    };
  }

  /**
   * Computes exact timing from a live sleep session's start & end epoch timestamps.
   */
  function computeLiveSessionTiming(startTs, endTs) {
    if (!Number.isFinite(startTs) || !Number.isFinite(endTs) || endTs < startTs) {
      return null;
    }
    const wakeDateObj = new Date(endTs);
    const duration = Math.round(((endTs - startTs) / 3600000) * 100) / 100;
    return {
      bedtime: formatTimeFromTs(startTs),
      waketime: formatTimeFromTs(endTs),
      wakeDate: getLocalDateKey(wakeDateObj),
      bedtimeTs: startTs,
      waketimeTs: endTs,
      duration: Math.max(0, duration),
    };
  }

  function isUnusualDuration(duration) {
    if (!Number.isFinite(duration)) return true;
    return duration > UNUSUAL_MAX_HOURS || duration < UNUSUAL_MIN_HOURS;
  }

  // ===== Circular Time Statistics =====

  function circularMeanMinutes(minutesList) {
    if (!Array.isArray(minutesList) || minutesList.length === 0) return null;
    let sinSum = 0;
    let cosSum = 0;
    let count = 0;
    for (let i = 0; i < minutesList.length; i++) {
      const m = minutesList[i];
      if (!Number.isFinite(m)) continue;
      const rad = (m / 1440) * 2 * Math.PI;
      sinSum += Math.sin(rad);
      cosSum += Math.cos(rad);
      count += 1;
    }
    if (count === 0) return null;
    if (Math.abs(sinSum) < 1e-9 && Math.abs(cosSum) < 1e-9) {
      return minutesList[0];
    }
    let angle = Math.atan2(sinSum / count, cosSum / count);
    if (angle < 0) angle += 2 * Math.PI;
    return (angle / (2 * Math.PI)) * 1440;
  }

  function circularMinuteDiff(a, b) {
    if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
    const diff = Math.abs(a - b) % 1440;
    return Math.min(diff, 1440 - diff);
  }

  function circularStdDevMinutes(minutesList) {
    if (!Array.isArray(minutesList) || minutesList.length < 2) return 0;
    const mean = circularMeanMinutes(minutesList);
    if (!Number.isFinite(mean)) return 0;
    let sqSum = 0;
    let count = 0;
    for (let i = 0; i < minutesList.length; i++) {
      const m = minutesList[i];
      if (!Number.isFinite(m)) continue;
      const diff = circularMinuteDiff(m, mean);
      sqSum += diff * diff;
      count += 1;
    }
    return count > 0 ? Math.sqrt(sqSum / count) : 0;
  }

  function circularMaxSpreadMinutes(minutesList) {
    if (!Array.isArray(minutesList) || minutesList.length < 2) return 0;
    const mean = circularMeanMinutes(minutesList);
    if (!Number.isFinite(mean)) return 0;
    let maxDiff = 0;
    for (let i = 0; i < minutesList.length; i++) {
      const m = minutesList[i];
      if (!Number.isFinite(m)) continue;
      const diff = circularMinuteDiff(m, mean);
      if (diff > maxDiff) maxDiff = diff;
    }
    return maxDiff * 2;
  }

  // ===== Single Editable Sleep Quality Score Formula =====

  /**
   * Computes Sleep Quality Score (0-100):
   * - Duration vs 8-hour goal: up to 70 points (7-9h = full 70; shorter/longer reduces proportionally)
   * - Bedtime consistency vs recent average: up to 30 points (<=15 min diff = 30; >=120 min = 0)
   */
  function calculateSleepScore(duration, bedtimeMinutes, recentBedtimeMinutesList) {
    if (!Number.isFinite(duration) || duration <= 0) return 0;

    // 1. Duration component (0 to 70 pts)
    let durationPts = 70;
    if (duration < 7) {
      durationPts = Math.max(0, 70 - (7 - duration) * 18);
    } else if (duration > 9) {
      durationPts = Math.max(0, 70 - (duration - 9) * 14);
    }

    // 2. Bedtime consistency component (0 to 30 pts)
    let consistencyPts = 22; // Neutral baseline when no prior nights exist to compare
    if (
      Number.isFinite(bedtimeMinutes) &&
      Array.isArray(recentBedtimeMinutesList) &&
      recentBedtimeMinutesList.length > 0
    ) {
      const avgBedMin = circularMeanMinutes(recentBedtimeMinutesList);
      const diffMin = circularMinuteDiff(bedtimeMinutes, avgBedMin);
      if (diffMin <= 15) {
        consistencyPts = 30;
      } else if (diffMin >= 120) {
        consistencyPts = 0;
      } else {
        consistencyPts = 30 * (1 - (diffMin - 15) / 105);
      }
    }

    return Math.max(0, Math.min(100, Math.round(durationPts + consistencyPts)));
  }

  function getScoreMeta(score) {
    if (!Number.isFinite(score)) {
      return { key: "none", label: "--", cls: "" };
    }
    if (score >= 85) return { key: "excellent", label: "Excellent", cls: "sleep-score--excellent" };
    if (score >= 70) return { key: "good", label: "Good", cls: "sleep-score--good" };
    if (score >= 50) return { key: "fair", label: "Fair", cls: "sleep-score--fair" };
    return { key: "poor", label: "Poor", cls: "sleep-score--poor" };
  }

  // ===== Storage & Safe Migration =====

  function loadRawRecords() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (err) {
      console.warn("Could not read sleep data:", err);
      return [];
    }
  }

  function persistRecords(list) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch (err) {
      console.warn("Could not save sleep data:", err);
    }
  }

  function getSortedRecordsDesc(list) {
    const arr = Array.isArray(list) ? list : records;
    return [...arr].sort((a, b) => {
      const dateCmp = String(b.wakeDate || "").localeCompare(String(a.wakeDate || ""));
      if (dateCmp !== 0) return dateCmp;
      const tsA = Number.isFinite(a.waketimeTs) ? a.waketimeTs : Number(a.id) || 0;
      const tsB = Number.isFinite(b.waketimeTs) ? b.waketimeTs : Number(b.id) || 0;
      return tsB - tsA;
    });
  }

  function buildMainSleepByDate(list) {
    const mainByDate = new Map();
    for (let i = 0; i < list.length; i++) {
      const rec = list[i];
      const bed = parseTimeHHMM(rec.bedtime);
      const wake = parseTimeHHMM(rec.waketime);
      if (!bed || !wake || !rec.wakeDate) continue;
      const existing = mainByDate.get(rec.wakeDate);
      if (!existing || (Number(rec.duration) || 0) > (Number(existing.duration) || 0)) {
        mainByDate.set(rec.wakeDate, rec);
      }
    }
    return mainByDate;
  }

  /**
   * Migrates, normalizes, and recalculates all sleep records safely without losing legacy data.
   * Persists normalized records and notifies subscribers to refresh Dash, Log, and Stats instantly.
   */
  function recalculateAll(sourceList) {
    const input = Array.isArray(sourceList) ? sourceList : records;
    const seenIds = new Set();

    // Pass 1: Normalize IDs, timestamps, wake-up date, duration, and review flag
    records = input.map((raw, idx) => {
      const rec = raw && typeof raw === "object" ? { ...raw } : {};
      let id = rec.id;
      if (id === undefined || id === null || seenIds.has(String(id))) {
        id = Date.now() + idx;
      }
      seenIds.add(String(id));
      rec.id = id;

      // Preserve exact timestamps for live sessions or already-migrated consistent records
      const hasConsistentTs =
        Number.isFinite(rec.bedtimeTs) &&
        Number.isFinite(rec.waketimeTs) &&
        rec.waketimeTs > rec.bedtimeTs &&
        formatTimeFromTs(rec.bedtimeTs) === (parseTimeHHMM(rec.bedtime)?.normalized || "") &&
        formatTimeFromTs(rec.waketimeTs) === (parseTimeHHMM(rec.waketime)?.normalized || "") &&
        (!rec.wakeDate || getLocalDateKey(new Date(rec.waketimeTs)) === rec.wakeDate);

      if (hasConsistentTs) {
        const liveTiming = computeLiveSessionTiming(rec.bedtimeTs, rec.waketimeTs);
        rec.bedtime = liveTiming.bedtime;
        rec.waketime = liveTiming.waketime;
        rec.wakeDate = liveTiming.wakeDate;
        rec.date = liveTiming.wakeDate;
        rec.duration = liveTiming.duration;
        rec.needsReview = isUnusualDuration(rec.duration) && !rec.confirmedUnusual;
      } else {
        const wakeDateKey = resolveRecordWakeDateKey(rec);
        const timing = computeSleepTiming(rec.bedtime, rec.waketime, wakeDateKey);
        if (timing) {
          rec.bedtime = timing.bedtime;
          rec.waketime = timing.waketime;
          rec.wakeDate = timing.wakeDate;
          rec.date = timing.wakeDate;
          rec.bedtimeTs = timing.bedtimeTs;
          rec.waketimeTs = timing.waketimeTs;
          rec.duration = timing.duration;
          rec.needsReview = isUnusualDuration(timing.duration) && !rec.confirmedUnusual;
        } else {
          rec.wakeDate = wakeDateKey;
          rec.date = wakeDateKey;
          rec.duration =
            Number.isFinite(Number(rec.duration)) && Number(rec.duration) >= 0
              ? Math.round(Number(rec.duration) * 100) / 100
              : 0;
          rec.needsReview = true;
        }
      }

      return rec;
    });

    // Pass 2: Compute real Sleep Quality Score using recent 7-day average bedtime
    const mainByDate = buildMainSleepByDate(records);
    for (let i = 0; i < records.length; i++) {
      const rec = records[i];
      const bed = parseTimeHHMM(rec.bedtime);
      const recDate = parseDateKey(rec.wakeDate);
      const recentOtherBedMins = [];

      if (recDate) {
        const windowEndMs = recDate.getTime();
        const windowStart = new Date(
          recDate.getFullYear(),
          recDate.getMonth(),
          recDate.getDate() - 6,
          0,
          0,
          0,
          0
        );
        const windowStartMs = windowStart.getTime();

        mainByDate.forEach((other, otherDateKey) => {
          if (String(other.id) === String(rec.id)) return;
          const otherDate = parseDateKey(otherDateKey);
          if (!otherDate) return;
          const t = otherDate.getTime();
          if (t >= windowStartMs && t <= windowEndMs) {
            const otherBed = parseTimeHHMM(other.bedtime);
            if (otherBed) recentOtherBedMins.push(otherBed.minutes);
          }
        });
      }

      rec.score = calculateSleepScore(
        rec.duration,
        bed ? bed.minutes : NaN,
        recentOtherBedMins
      );
    }

    persistRecords(records);
    notifyListeners();
    return records;
  }

  function notifyListeners() {
    listeners.forEach((fn) => {
      try {
        fn(records);
      } catch (err) {
        console.error("Sleep listener error:", err);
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

  // ===== Live Active Sleep Session Persistence =====

  function getActiveSession() {
    try {
      const raw = global.localStorage.getItem(ACTIVE_SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && Number.isFinite(parsed.startTs) && parsed.startTs > 0) {
        return { startTs: parsed.startTs };
      }
      // Also support bare numeric string if stored directly
      const num = Number(raw);
      if (Number.isFinite(num) && num > 1000000000000) {
        return { startTs: num };
      }
      return null;
    } catch {
      return null;
    }
  }

  function startActiveSession(startTs) {
    const ts = Number.isFinite(startTs) ? startTs : Date.now();
    const payload = { startTs: ts };
    try {
      global.localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(payload));
    } catch (err) {
      console.warn("Could not save active sleep session:", err);
    }
    return payload;
  }

  function clearActiveSession() {
    try {
      global.localStorage.removeItem(ACTIVE_SESSION_KEY);
    } catch (err) {
      console.warn("Could not clear active sleep session:", err);
    }
  }

  // ===== Record CRUD =====

  function getRecords() {
    return records;
  }

  function getRecordById(id) {
    return records.find((r) => String(r.id) === String(id)) || null;
  }

  function addRecord(timing, options) {
    if (!timing) return null;
    const opts = options || {};
    const newRec = {
      id: Date.now(),
      date: timing.wakeDate,
      wakeDate: timing.wakeDate,
      bedtime: timing.bedtime,
      waketime: timing.waketime,
      bedtimeTs: timing.bedtimeTs,
      waketimeTs: timing.waketimeTs,
      duration: timing.duration,
      score: 0,
      confirmedUnusual: Boolean(opts.confirmedUnusual),
      needsReview: false,
      source: opts.source || "manual",
    };
    records.push(newRec);
    recalculateAll(records);
    return getRecordById(newRec.id);
  }

  function updateRecord(id, timing, options) {
    const target = getRecordById(id);
    if (!target || !timing) return null;
    const opts = options || {};
    target.wakeDate = timing.wakeDate;
    target.date = timing.wakeDate;
    target.bedtime = timing.bedtime;
    target.waketime = timing.waketime;
    target.bedtimeTs = timing.bedtimeTs;
    target.waketimeTs = timing.waketimeTs;
    target.duration = timing.duration;
    target.confirmedUnusual = Boolean(opts.confirmedUnusual);
    target.needsReview = false;
    recalculateAll(records);
    return getRecordById(id);
  }

  function deleteRecord(id) {
    records = records.filter((r) => String(r.id) !== String(id));
    recalculateAll(records);
  }

  function resetAllSleepData() {
    try {
      global.localStorage.removeItem(STORAGE_KEY);
      global.localStorage.removeItem(ACTIVE_SESSION_KEY);
    } catch (err) {
      console.warn("Could not clear sleep storage:", err);
    }
    records = [];
    notifyListeners();
  }

  // ===== Analytics & Metrics =====

  function aggregateByDay(list) {
    const byDay = new Map();
    for (let i = 0; i < list.length; i++) {
      const r = list[i];
      if (!r.wakeDate) continue;
      if (!byDay.has(r.wakeDate)) {
        byDay.set(r.wakeDate, {
          dateKey: r.wakeDate,
          totalDuration: 0,
          scoreWeightedSum: 0,
          scoreCount: 0,
          records: [],
          mainRecord: null,
        });
      }
      const bucket = byDay.get(r.wakeDate);
      const dur = Number.isFinite(r.duration) ? r.duration : 0;
      const sc = Number.isFinite(r.score) ? r.score : 0;
      bucket.totalDuration += dur;
      bucket.scoreWeightedSum += sc * Math.max(0.25, dur);
      bucket.scoreCount += Math.max(0.25, dur);
      bucket.records.push(r);
      if (!bucket.mainRecord || dur > (Number(bucket.mainRecord.duration) || 0)) {
        bucket.mainRecord = r;
      }
    }
    byDay.forEach((b) => {
      b.totalDuration = Math.round(b.totalDuration * 100) / 100;
      b.score = b.scoreCount > 0 ? Math.round(b.scoreWeightedSum / b.scoreCount) : 0;
    });
    return byDay;
  }

  function computeConsistencyFromRecords(list) {
    const mainByDate = buildMainSleepByDate(list);
    const valid = [];
    mainByDate.forEach((r) => {
      const bed = parseTimeHHMM(r.bedtime);
      const wake = parseTimeHHMM(r.waketime);
      if (bed && wake) {
        valid.push({ bedMin: bed.minutes, wakeMin: wake.minutes });
      }
    });

    if (valid.length < 3) {
      return {
        hasEnoughData: false,
        nightsCount: valid.length,
        percentage: null,
        bedStdDevMin: null,
        wakeStdDevMin: null,
        bedSpreadMin: null,
      };
    }

    const bedMins = valid.map((v) => v.bedMin);
    const wakeMins = valid.map((v) => v.wakeMin);
    const bedSD = circularStdDevMinutes(bedMins);
    const wakeSD = circularStdDevMinutes(wakeMins);
    const combinedSD = (bedSD + wakeSD) / 2;

    let pct;
    if (combinedSD <= 30) pct = 100;
    else if (combinedSD >= 120) pct = 0;
    else pct = Math.round(((120 - combinedSD) / 90) * 100);
    pct = Math.max(0, Math.min(100, pct));

    return {
      hasEnoughData: true,
      nightsCount: valid.length,
      percentage: pct,
      bedStdDevMin: Math.round(bedSD),
      wakeStdDevMin: Math.round(wakeSD),
      bedSpreadMin: Math.round(circularMaxSpreadMinutes(bedMins)),
    };
  }

  /**
   * 7-day summary stats used on Dash mini-cards and Stats Debt/Consistency cards.
   */
  function computeWeeklyStats(list, anchorDateKey) {
    const arr = Array.isArray(list) ? list : records;
    const last7Keys = getLastNDaysKeys(7, anchorDateKey);
    const last7Set = new Set(last7Keys);
    const last7Records = arr.filter((r) => last7Set.has(r.wakeDate));
    const byDay = aggregateByDay(last7Records);

    let loggedDays = 0;
    let totalSlept = 0;
    byDay.forEach((b) => {
      loggedDays += 1;
      totalSlept += b.totalDuration;
    });

    const avgDuration = loggedDays > 0 ? Math.round((totalSlept / loggedDays) * 100) / 100 : null;
    const debtHours =
      loggedDays > 0 ? Math.round((GOAL_HOURS * loggedDays - totalSlept) * 100) / 100 : null;
    const consistency = computeConsistencyFromRecords(last7Records);

    return {
      loggedDays,
      totalSlept: Math.round(totalSlept * 100) / 100,
      avgDuration,
      debtHours,
      hasEnoughForDebt: loggedDays >= 3,
      consistency,
    };
  }

  /**
   * Computes Stats tab summary + bar chart + trend line series for Day | Week | Month.
   */
  function computePeriodStats(list, periodMode, anchorDateKey) {
    const arr = Array.isArray(list) ? list : records;
    const mode = periodMode === "day" || periodMode === "month" ? periodMode : "week";
    const todayKey = getLocalDateKey(new Date());
    const anchorKey = parseDateKey(anchorDateKey) ? anchorDateKey : todayKey;
    const anchorDt = parseDateKey(anchorKey);

    let periodRecords = [];
    let buckets = [];
    let periodTitle = "";

    if (mode === "day") {
      periodRecords = getSortedRecordsDesc(arr.filter((r) => r.wakeDate === anchorKey)).reverse();
      periodTitle = formatGroupDate(anchorKey);

      if (periodRecords.length === 0) {
        buckets = [
          {
            key: anchorKey,
            label: formatShortDay(anchorKey).weekday,
            tooltip: `${formatRowDate(anchorKey)}: No sleep logged`,
            duration: null,
            score: null,
            hasData: false,
          },
        ];
      } else {
        buckets = periodRecords.map((r, idx) => {
          const parsedBed = parseTimeHHMM(r.bedtime);
          const parsedWake = parseTimeHHMM(r.waketime);
          const timeLbl =
            parsedBed && parsedWake
              ? `${parsedBed.normalized}–${parsedWake.normalized}`
              : `Session ${idx + 1}`;
          return {
            key: String(r.id),
            label: periodRecords.length === 1 ? timeLbl : `S${idx + 1}`,
            tooltip: `${timeLbl} · ${formatDurationHM(r.duration)} · Score ${r.score}`,
            duration: Number.isFinite(r.duration) ? r.duration : 0,
            score: Number.isFinite(r.score) ? r.score : 0,
            hasData: true,
          };
        });
      }
    } else if (mode === "week") {
      const keys = getLastNDaysKeys(7, anchorKey);
      const keySet = new Set(keys);
      periodRecords = arr.filter((r) => keySet.has(r.wakeDate));
      const byDay = aggregateByDay(periodRecords);

      const firstDt = parseDateKey(keys[0]);
      const lastDt = parseDateKey(keys[keys.length - 1]);
      const fmtShort = (d) =>
        new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0).toLocaleDateString(
          undefined,
          { month: "short", day: "numeric" }
        );
      periodTitle = `${fmtShort(firstDt)} – ${fmtShort(lastDt)}`;

      buckets = keys.map((k) => {
        const dayInfo = formatShortDay(k);
        const b = byDay.get(k);
        if (!b) {
          return {
            key: k,
            label: dayInfo.weekday,
            subLabel: dayInfo.day,
            tooltip: `${formatRowDate(k)}: No sleep logged`,
            duration: null,
            score: null,
            hasData: false,
          };
        }
        return {
          key: k,
          label: dayInfo.weekday,
          subLabel: dayInfo.day,
          tooltip: `${formatRowDate(k)}: ${formatDurationHM(b.totalDuration)} · Score ${b.score}`,
          duration: b.totalDuration,
          score: b.score,
          hasData: true,
        };
      });
    } else {
      // Month mode: 4 weekly averages W1..W4
      const year = anchorDt.getFullYear();
      const month = anchorDt.getMonth();
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      const monthPrefix = `${year}-${String(month + 1).padStart(2, "0")}-`;

      periodRecords = arr.filter((r) => String(r.wakeDate || "").startsWith(monthPrefix));
      const byDay = aggregateByDay(periodRecords);
      periodTitle = formatMonthYear(year, month);

      const ranges = [
        { label: "W1", start: 1, end: 7 },
        { label: "W2", start: 8, end: 14 },
        { label: "W3", start: 15, end: 21 },
        { label: "W4", start: 22, end: daysInMonth },
      ];

      buckets = ranges.map((rng) => {
        let durSum = 0;
        let scoreSum = 0;
        let count = 0;
        for (let d = rng.start; d <= rng.end; d++) {
          const k = `${monthPrefix}${String(d).padStart(2, "0")}`;
          const b = byDay.get(k);
          if (b) {
            durSum += b.totalDuration;
            scoreSum += b.score;
            count += 1;
          }
        }
        if (count === 0) {
          return {
            key: rng.label,
            label: rng.label,
            subLabel: `${rng.start}–${rng.end}`,
            tooltip: `${rng.label} (${rng.start}–${rng.end}): No sleep logged`,
            duration: null,
            score: null,
            hasData: false,
          };
        }
        const avgD = Math.round((durSum / count) * 100) / 100;
        const avgS = Math.round(scoreSum / count);
        return {
          key: rng.label,
          label: rng.label,
          subLabel: `${rng.start}–${rng.end}`,
          tooltip: `${rng.label} (${count}d): Avg ${formatDurationHM(avgD)} · Score ${avgS}`,
          duration: avgD,
          score: avgS,
          hasData: true,
        };
      });
    }

    // Period summary stats
    const byDayPeriod = aggregateByDay(periodRecords);
    const dayBuckets = Array.from(byDayPeriod.values());

    let avgScore = null;
    let avgDuration = null;
    let avgBedtime = null;
    let avgWakeup = null;

    if (dayBuckets.length > 0) {
      if (mode === "day") {
        // For a single day, total duration and weighted score of the day
        const b = dayBuckets[0];
        avgDuration = b.totalDuration;
        avgScore = b.score;
      } else {
        const durSum = dayBuckets.reduce((s, b) => s + b.totalDuration, 0);
        const scSum = dayBuckets.reduce((s, b) => s + b.score, 0);
        avgDuration = Math.round((durSum / dayBuckets.length) * 100) / 100;
        avgScore = Math.round(scSum / dayBuckets.length);
      }

      const bedMins = [];
      const wakeMins = [];
      dayBuckets.forEach((b) => {
        if (!b.mainRecord) return;
        const bed = parseTimeHHMM(b.mainRecord.bedtime);
        const wake = parseTimeHHMM(b.mainRecord.waketime);
        if (bed) bedMins.push(bed.minutes);
        if (wake) wakeMins.push(wake.minutes);
      });
      if (bedMins.length > 0) avgBedtime = minutesToHHMM(circularMeanMinutes(bedMins));
      if (wakeMins.length > 0) avgWakeup = minutesToHHMM(circularMeanMinutes(wakeMins));
    }

    return {
      mode,
      anchorKey,
      periodTitle,
      summary: {
        avgScore,
        scoreMeta: getScoreMeta(avgScore),
        avgDuration,
        avgBedtime,
        avgWakeup,
        loggedDays: dayBuckets.length,
        sessionCount: periodRecords.length,
      },
      buckets,
    };
  }

  /**
   * Monthly calendar heatmap data (Monday-first grid).
   */
  function computeMonthHeatmap(list, year, monthIndex) {
    const arr = Array.isArray(list) ? list : records;
    const todayKey = getLocalDateKey(new Date());
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    const firstWeekdaySun0 = new Date(year, monthIndex, 1).getDay(); // 0=Sun..6=Sat
    const leadingBlanks = (firstWeekdaySun0 + 6) % 7; // Convert to Mon=0..Sun=6
    const monthPrefix = `${year}-${String(monthIndex + 1).padStart(2, "0")}-`;

    const monthRecords = arr.filter((r) => String(r.wakeDate || "").startsWith(monthPrefix));
    const byDay = aggregateByDay(monthRecords);

    const days = [];
    for (let d = 1; d <= daysInMonth; d++) {
      const dateKey = `${monthPrefix}${String(d).padStart(2, "0")}`;
      const bucket = byDay.get(dateKey);
      if (bucket) {
        days.push({
          dateKey,
          dayNum: d,
          isToday: dateKey === todayKey,
          hasData: true,
          totalDuration: bucket.totalDuration,
          score: bucket.score,
          meta: getScoreMeta(bucket.score),
          records: getSortedRecordsDesc(bucket.records),
        });
      } else {
        days.push({
          dateKey,
          dayNum: d,
          isToday: dateKey === todayKey,
          hasData: false,
          totalDuration: 0,
          score: null,
          meta: getScoreMeta(NaN),
          records: [],
        });
      }
    }

    return {
      year,
      monthIndex,
      monthLabel: formatMonthYear(year, monthIndex),
      leadingBlanks,
      days,
    };
  }

  /**
   * Rule-based insight generator: returns AT MOST ONE data-backed tip, or null if unsupported.
   */
  function computeInsight(list) {
    const arr = Array.isArray(list) ? list : records;
    const todayKey = getLocalDateKey(new Date());
    const last7Keys = new Set(getLastNDaysKeys(7, todayKey));
    const prev7Keys = new Set(getLastNDaysKeys(7, shiftDateKey(todayKey, -7)));

    const last7Recs = arr.filter((r) => last7Keys.has(r.wakeDate));
    const prev7Recs = arr.filter((r) => prev7Keys.has(r.wakeDate));

    const weekly = computeWeeklyStats(arr, todayKey);
    if (weekly.loggedDays < 3) {
      return null;
    }

    // Rule 1: Bedtime varies more than 60 min (spread > 60 min or SD > 45 min)
    const mainLast7 = buildMainSleepByDate(last7Recs);
    const bedMins = [];
    mainLast7.forEach((r) => {
      const b = parseTimeHHMM(r.bedtime);
      if (b) bedMins.push(b.minutes);
    });
    if (bedMins.length >= 3) {
      const spreadMin = Math.round(circularMaxSpreadMinutes(bedMins));
      const sdMin = Math.round(circularStdDevMinutes(bedMins));
      if (sdMin > 60 || spreadMin > 90) {
        return {
          title: "Keep a consistent bedtime",
          detail: `Your bedtime varied by around ${sdMin > 60 ? sdMin : spreadMin} min over the last 7 days.`,
          tone: "warning",
        };
      }
    }

    // Rule 2: Average duration under 6.5 hours
    if (Number.isFinite(weekly.avgDuration) && weekly.avgDuration < 6.5) {
      return {
        title: "Try sleeping 30 minutes earlier",
        detail: `Your 7-day average is ${formatDurationHM(weekly.avgDuration)}, below your 8h goal.`,
        tone: "warning",
      };
    }

    // Rule 3: Improving sleep score compared to prior period
    const byDayLast7 = Array.from(aggregateByDay(last7Recs).values());
    const byDayPrev7 = Array.from(aggregateByDay(prev7Recs).values());
    if (byDayLast7.length >= 2 && byDayPrev7.length >= 2) {
      const recentAvg = Math.round(
        byDayLast7.reduce((s, b) => s + b.score, 0) / byDayLast7.length
      );
      const prevAvg = Math.round(
        byDayPrev7.reduce((s, b) => s + b.score, 0) / byDayPrev7.length
      );
      if (recentAvg - prevAvg >= 5) {
        return {
          title: "Your sleep quality is improving",
          detail: `Your 7-day average score rose by +${recentAvg - prevAvg} pts (${recentAvg} vs ${prevAvg}).`,
          tone: "success",
        };
      }
    } else if (byDayLast7.length >= 6) {
      // Compare latest 3 nights vs earlier 3 nights inside the week
      const sortedDays = byDayLast7.sort((a, b) => a.dateKey.localeCompare(b.dateKey));
      const earlier = sortedDays.slice(0, 3);
      const latest = sortedDays.slice(-3);
      const prevAvg = Math.round(earlier.reduce((s, b) => s + b.score, 0) / earlier.length);
      const recentAvg = Math.round(latest.reduce((s, b) => s + b.score, 0) / latest.length);
      if (recentAvg - prevAvg >= 5) {
        return {
          title: "Your sleep quality is improving",
          detail: `Your last 3 nights averaged ${recentAvg}, up +${recentAvg - prevAvg} pts from earlier this week.`,
          tone: "success",
        };
      }
    }

    // Rule 4: Consistently oversleeping (> 9.5h avg)
    if (Number.isFinite(weekly.avgDuration) && weekly.avgDuration > 9.5) {
      return {
        title: "Notice your longer sleep duration",
        detail: `Your 7-day average is ${formatDurationHM(weekly.avgDuration)}; 7–9h is the target zone.`,
        tone: "info",
      };
    }

    // Rule 5: Healthy and consistent routine
    if (
      Number.isFinite(weekly.avgDuration) &&
      weekly.avgDuration >= 7 &&
      weekly.avgDuration <= 9 &&
      weekly.consistency.hasEnoughData &&
      weekly.consistency.percentage >= 80
    ) {
      return {
        title: "Strong sleep routine",
        detail: `You averaged ${formatDurationHM(weekly.avgDuration)} with ${weekly.consistency.percentage}% schedule consistency.`,
        tone: "success",
      };
    }

    return null;
  }

  // Initialize from storage safely on load
  records = loadRawRecords();
  recalculateAll(records);

  const SleepEngine = {
    STORAGE_KEY,
    ACTIVE_SESSION_KEY,
    GOAL_HOURS,
    UNUSUAL_MIN_HOURS,
    UNUSUAL_MAX_HOURS,

    // Date & formatting
    getLocalDateKey,
    parseDateKey,
    shiftDateKey,
    getLastNDaysKeys,
    parseTimeHHMM,
    formatTimeFromTs,
    minutesToHHMM,
    formatDurationHM,
    formatDurationCompact,
    formatElapsedHMS,
    formatGroupDate,
    formatRowDate,
    formatShortDay,
    formatMonthYear,

    // Core math & scoring
    computeSleepTiming,
    computeLiveSessionTiming,
    isUnusualDuration,
    circularMeanMinutes,
    circularMinuteDiff,
    circularStdDevMinutes,
    calculateSleepScore,
    getScoreMeta,

    // Data lifecycle
    getRecords,
    getRecordById,
    getSortedRecordsDesc,
    recalculateAll,
    subscribe,
    addRecord,
    updateRecord,
    deleteRecord,
    resetAllSleepData,

    // Active live session
    getActiveSession,
    startActiveSession,
    clearActiveSession,

    // Analytics
    computeWeeklyStats,
    computePeriodStats,
    computeMonthHeatmap,
    computeInsight,
  };

  global.SleepEngine = SleepEngine;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = SleepEngine;
  }
})(typeof window !== "undefined" ? window : globalThis);
