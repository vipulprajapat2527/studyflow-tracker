/**
 * MeShine Sleep Tracker — Alarm & Bedtime Reminder Controller (sleepAlarm.js)
 *
 * Source of truth:
 * - On Android (Capacitor): native MeShineAlarm plugin (SharedPreferences) is the
 *   authoritative store; web reads/writes through the plugin and mirrors to
 *   "sleep_alarms" and "sleep_bedtime_reminder" in localStorage for display.
 * - On Web browser: works in UI mode using localStorage ("sleep_alarms",
 *   "sleep_bedtime_reminder") and honestly notes alarms ring in the Android app only.
 *
 * Sleep Now integration:
 * - On alarm dismissal (live event or pending_wake_dismissal_ts on app open/resume),
 *   invokes window.SleepUI.completeLiveSessionAt(dismissalTs) using existing SleepEngine logic.
 */
(function (global) {
  "use strict";

  const KEY_ALARMS = "sleep_alarms";
  const KEY_BEDTIME = "sleep_bedtime_reminder";
  const MAX_ALARMS = 10;
  const IST_OFFSET_MS = 330 * 60 * 1000; // Asia/Kolkata +05:30 (DST-free)
  const DAY_NAMES = ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  let alarms = [];
  let bedtimeConfig = defaultBedtimeConfig();
  let permissions = {
    canScheduleExact: true,
    notificationPermission: "granted",
    canUseFullScreenIntent: true,
    ignoringBatteryOptimizations: false,
    sdkInt: 0,
  };
  let editingAlarmId = null;
  let editorRingtoneUri = "";
  let editorRingtoneTitle = "Default alarm sound";
  let countdownIntervalId = null;
  let pluginListenersAttached = false;
  let hasPromptedFirstAlarmPermissions = false;

  // ===== Native Plugin Detection =====

  function getNativePlugin() {
    try {
      if (
        global.Capacitor &&
        global.Capacitor.Plugins &&
        global.Capacitor.Plugins.MeShineAlarm
      ) {
        return global.Capacitor.Plugins.MeShineAlarm;
      }
    } catch (_) {}
    return null;
  }

  function isNativeAndroid() {
    try {
      if (
        global.Capacitor &&
        typeof global.Capacitor.isNativePlatform === "function" &&
        global.Capacitor.isNativePlatform()
      ) {
        if (typeof global.Capacitor.getPlatform === "function") {
          return global.Capacitor.getPlatform() === "android";
        }
        return true;
      }
    } catch (_) {}
    return Boolean(getNativePlugin());
  }

  // ===== Safe LocalStorage Mirror =====

  function safeGetJSON(key, fallback) {
    try {
      const raw = global.localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed !== null && typeof parsed === "object" ? parsed : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function safeSetJSON(key, value) {
    try {
      global.localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {}
  }

  function defaultBedtimeConfig() {
    return {
      enabled: false,
      targetHours: 8,
      wakeHour: 6,
      wakeMinute: 30,
      days: [1, 2, 3, 4, 5, 6, 7],
      nextTriggerMs: 0,
    };
  }

  // ===== Formatting & Pure IST Time Math =====

  function pad2(n) {
    const v = Number.isFinite(n) ? Math.floor(Math.abs(n)) : 0;
    return String(v).padStart(2, "0");
  }

  function formatHHMM(h, m) {
    const safeH = Math.max(0, Math.min(23, Math.floor(Number(h) || 0)));
    const safeM = Math.max(0, Math.min(59, Math.floor(Number(m) || 0)));
    return `${pad2(safeH)}:${pad2(safeM)}`;
  }

  function parseHHMM(str) {
    const match = /^(\d{1,2}):(\d{2})$/.exec(String(str || "").trim());
    if (!match) return null;
    const h = parseInt(match[1], 10);
    const m = parseInt(match[2], 10);
    if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || h > 23 || m < 0 || m > 59) {
      return null;
    }
    return { hour: h, minute: m };
  }

  function normalizeDays(days) {
    if (!Array.isArray(days)) return [];
    const seen = new Set();
    const out = [];
    for (let i = 0; i < days.length; i++) {
      const d = parseInt(days[i], 10);
      if (d >= 1 && d <= 7 && !seen.has(d)) {
        seen.add(d);
        out.push(d);
      }
    }
    out.sort((a, b) => a - b);
    return out;
  }

  function normalizeAlarm(raw) {
    const a = raw && typeof raw === "object" ? raw : {};
    const hour = Math.max(0, Math.min(23, parseInt(a.hour, 10) || 0));
    const minute = Math.max(0, Math.min(59, parseInt(a.minute, 10) || 0));
    const snoozeVal = parseInt(a.snoozeMin, 10);
    const snoozeMin = snoozeVal === 5 || snoozeVal === 10 || snoozeVal === 15 ? snoozeVal : 0;
    const winVal = parseInt(a.wakeWindowMin, 10);
    const wakeWindowMin = winVal === 10 || winVal === 20 || winVal === 30 ? winVal : 0;
    const label = String(a.label || "").trim().slice(0, 40);
    const ringtoneUri = String(a.ringtoneUri || "").trim();
    const ringtoneTitle = String(a.ringtoneTitle || "").trim() || "Default alarm sound";

    return {
      id: String(a.id || `alarm_${Date.now()}_${Math.floor(Math.random() * 1000)}`),
      hour,
      minute,
      days: normalizeDays(a.days),
      enabled: a.enabled !== false,
      label,
      snoozeMin,
      wakeWindowMin,
      ringtoneUri,
      ringtoneTitle,
      vibrate: a.vibrate !== false,
      gradualVolume: a.gradualVolume !== false,
      nextTriggerMs: Number.isFinite(Number(a.nextTriggerMs)) ? Number(a.nextTriggerMs) : 0,
    };
  }

  function normalizeBedtime(raw) {
    const b = raw && typeof raw === "object" ? raw : {};
    let targetHours = Number(b.targetHours);
    if (!Number.isFinite(targetHours) || targetHours < 4 || targetHours > 12) {
      targetHours = 8;
    }
    targetHours = Math.round(targetHours * 2) / 2;
    const wakeHour = Math.max(0, Math.min(23, Number.isFinite(Number(b.wakeHour)) ? parseInt(b.wakeHour, 10) : 6));
    const wakeMinute = Math.max(0, Math.min(59, Number.isFinite(Number(b.wakeMinute)) ? parseInt(b.wakeMinute, 10) : 30));
    const days = normalizeDays(b.days);
    return {
      enabled: Boolean(b.enabled),
      targetHours,
      wakeHour,
      wakeMinute,
      days: days.length > 0 ? days : [1, 2, 3, 4, 5, 6, 7],
      nextTriggerMs: Number.isFinite(Number(b.nextTriggerMs)) ? Number(b.nextTriggerMs) : 0,
    };
  }

  /**
   * Computes next trigger timestamp in epoch ms using Asia/Kolkata (+05:30, DST-free),
   * matching MeShineAlarmStore.computeNextAlarmTriggerMs() on native Android.
   */
  function computeNextTriggerMsIST(hour, minute, days, wakeWindowMin, nowMs) {
    const now = Number.isFinite(nowMs) ? nowMs : Date.now();
    const istNow = new Date(now + IST_OFFSET_MS);
    const y = istNow.getUTCFullYear();
    const mo = istNow.getUTCMonth();
    const d = istNow.getUTCDate();
    const normDays = normalizeDays(days);
    const hasRepeat = normDays.length > 0;
    const safeWin = wakeWindowMin === 10 || wakeWindowMin === 20 || wakeWindowMin === 30 ? wakeWindowMin : 0;

    for (let offset = 0; offset <= 8; offset++) {
      // Target time expressed in UTC coordinates of shifted IST clock, then subtract IST_OFFSET_MS
      const shiftedTargetUtcMs = Date.UTC(y, mo, d + offset, hour, minute, 0, 0);
      const shiftedDate = new Date(shiftedTargetUtcMs);
      const utcDow = shiftedDate.getUTCDay(); // 0=Sun..6=Sat
      const isoDow = utcDow === 0 ? 7 : utcDow; // 1=Mon..7=Sun

      if (hasRepeat && !normDays.includes(isoDow)) {
        continue;
      }

      const realTargetMs = shiftedTargetUtcMs - IST_OFFSET_MS;
      const triggerMs = realTargetMs - safeWin * 60000;
      if (triggerMs > now + 1000) {
        return triggerMs;
      }
    }

    const fallbackShifted = Date.UTC(y, mo, d + 1, hour, minute, 0, 0);
    return fallbackShifted - IST_OFFSET_MS - safeWin * 60000;
  }

  function computeEarlyRingHHMM(hour, minute, wakeWindowMin) {
    const total = (((hour * 60 + minute - (wakeWindowMin || 0)) % 1440) + 1440) % 1440;
    return formatHHMM(Math.floor(total / 60), total % 60);
  }

  function computeBedtimeCalc(cfg) {
    const wakeTotal = cfg.wakeHour * 60 + cfg.wakeMinute;
    const sleepMins = Math.round(cfg.targetHours * 60);
    const bedtimeTotal = (((wakeTotal - sleepMins - 15) % 1440) + 1440) % 1440;
    const reminderTotal = (((bedtimeTotal - 30) % 1440) + 1440) % 1440;
    return {
      bedtimeHour: Math.floor(bedtimeTotal / 60),
      bedtimeMinute: bedtimeTotal % 60,
      bedtimeText: formatHHMM(Math.floor(bedtimeTotal / 60), bedtimeTotal % 60),
      reminderHour: Math.floor(reminderTotal / 60),
      reminderMinute: reminderTotal % 60,
      reminderText: formatHHMM(Math.floor(reminderTotal / 60), reminderTotal % 60),
    };
  }

  function formatDaysSummary(days) {
    const d = normalizeDays(days);
    if (d.length === 0) return "Once";
    if (d.length === 7) return "Daily";
    if (d.length === 5 && d[0] === 1 && d[4] === 5) return "Mon to Fri";
    if (d.length === 2 && d[0] === 6 && d[1] === 7) return "Sat, Sun";
    return d.map((n) => DAY_NAMES[n]).join(", ");
  }

  function formatRingsIn(triggerMs) {
    if (!Number.isFinite(triggerMs) || triggerMs <= 0) return "";
    const diffMs = triggerMs - Date.now();
    if (diffMs <= 0) return "rings soon";
    const totalMin = Math.ceil(diffMs / 60000);
    if (totalMin < 1) return "rings in <1m";
    const days = Math.floor(totalMin / 1440);
    const hours = Math.floor((totalMin % 1440) / 60);
    const mins = totalMin % 60;
    if (days > 0) {
      return `rings in ${days}d ${hours}h`;
    }
    if (hours > 0) {
      return `rings in ${hours}h ${mins}m`;
    }
    return `rings in ${mins}m`;
  }

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // ===== Notice Helpers =====

  function showNotice(message, tone, actionLabel, onAction) {
    const box = document.getElementById("sleepAlarmNotice");
    if (!box) return;
    if (!message) {
      box.hidden = true;
      box.innerHTML = "";
      return;
    }
    box.hidden = false;
    box.className = `sa-notice${tone === "success" ? " sa-notice--success" : tone === "error" ? " sa-notice--error" : ""}`;
    box.innerHTML = `
      <div>${escapeHtml(message)}</div>
      ${actionLabel ? `<div class="sa-notice__actions"><button type="button" class="sa-btn-ghost" id="btnSaNoticeAction">${escapeHtml(actionLabel)}</button><button type="button" class="sa-btn-ghost" id="btnSaNoticeDismiss">Dismiss</button></div>` : ""}
    `;
    const actBtn = document.getElementById("btnSaNoticeAction");
    if (actBtn && typeof onAction === "function") {
      actBtn.addEventListener("click", () => {
        onAction();
      });
    }
    const disBtn = document.getElementById("btnSaNoticeDismiss");
    if (disBtn) {
      disBtn.addEventListener("click", () => {
        box.hidden = true;
      });
    }
  }

  // ===== Sleep Now Auto-Wake Integration =====

  async function processPendingWakeDismissal(overrideTs) {
    let dismissalTs = Number.isFinite(Number(overrideTs)) && Number(overrideTs) > 0 ? Number(overrideTs) : 0;
    const plugin = getNativePlugin();

    if (plugin && typeof plugin.consumePendingWakeDismissal === "function") {
      try {
        const res = await plugin.consumePendingWakeDismissal();
        const nativeTs = Number(res && res.pendingWakeDismissalTs);
        if (!dismissalTs && Number.isFinite(nativeTs) && nativeTs > 0) {
          dismissalTs = nativeTs;
        }
      } catch (_) {}
    }

    if (!dismissalTs || dismissalTs <= 0) return;

    if (global.SleepUI && typeof global.SleepUI.completeLiveSessionAt === "function") {
      const saved = global.SleepUI.completeLiveSessionAt(dismissalTs);
      if (saved) {
        const wakeStr = saved.waketime || "";
        showNotice(
          `Alarm dismissed at ${wakeStr} — Sleep Now session saved automatically.`,
          "success"
        );
      }
    }
  }

  // ===== Native Sync =====

  function loadLocalMirrors() {
    const storedAlarms = safeGetJSON(KEY_ALARMS, []);
    alarms = Array.isArray(storedAlarms) ? storedAlarms.slice(0, MAX_ALARMS).map(normalizeAlarm) : [];
    const storedBedtime = safeGetJSON(KEY_BEDTIME, null);
    bedtimeConfig = normalizeBedtime(storedBedtime);
  }

  function saveLocalMirrors() {
    safeSetJSON(KEY_ALARMS, alarms);
    safeSetJSON(KEY_BEDTIME, bedtimeConfig);
  }

  async function syncFromNative() {
    const plugin = getNativePlugin();
    if (!plugin) {
      loadLocalMirrors();
      // Refresh nextTriggerMs for web preview
      const now = Date.now();
      alarms = alarms.map((a) => ({
        ...a,
        nextTriggerMs: a.enabled
          ? computeNextTriggerMsIST(a.hour, a.minute, a.days, a.wakeWindowMin, now)
          : 0,
      }));
      renderAllAlarmUI();
      return;
    }

    attachPluginListeners(plugin);

    try {
      const res = await plugin.getAlarms();
      if (res && Array.isArray(res.alarms)) {
        alarms = res.alarms.slice(0, MAX_ALARMS).map(normalizeAlarm);
      }
      if (res && res.bedtimeReminder) {
        bedtimeConfig = normalizeBedtime(res.bedtimeReminder);
      }
      if (res && res.permissions) {
        permissions = { ...permissions, ...res.permissions };
      }
      saveLocalMirrors();
      renderAllAlarmUI();

      // Check & consume pending wake dismissal from native (if alarm was dismissed while app was closed)
      if (res && Number(res.pendingWakeDismissalTs) > 0) {
        await processPendingWakeDismissal(Number(res.pendingWakeDismissalTs));
      }
    } catch (err) {
      console.warn("MeShineAlarm sync error:", err);
      loadLocalMirrors();
      renderAllAlarmUI();
    }
  }

  function attachPluginListeners(plugin) {
    if (pluginListenersAttached || !plugin || typeof plugin.addListener !== "function") return;
    pluginListenersAttached = true;

    try {
      plugin.addListener("alarmDismissed", async (evt) => {
        const ts = Number(evt && evt.dismissalTs);
        await processPendingWakeDismissal(ts > 0 ? ts : Date.now());
        syncFromNative();
      });

      plugin.addListener("alarmSnoozed", (evt) => {
        const mins = Number(evt && evt.snoozeMin) || 5;
        showNotice(`Alarm snoozed for ${mins} minutes.`, "success");
        syncFromNative();
      });

      plugin.addListener("alarmsChanged", () => {
        syncFromNative();
      });
    } catch (err) {
      console.warn("Could not attach MeShineAlarm listeners:", err);
    }
  }

  // ===== Permission Flow (Only asked when user sets first alarm / tests / enables bedtime) =====

  async function ensurePermissionsBeforeScheduling(requireExact) {
    const plugin = getNativePlugin();
    if (!plugin) return { ok: true };

    try {
      // Ask notification permission on first alarm setup
      if (!hasPromptedFirstAlarmPermissions && typeof plugin.requestAlarmPermissions === "function") {
        hasPromptedFirstAlarmPermissions = true;
        const pRes = await plugin.requestAlarmPermissions();
        if (pRes) permissions = { ...permissions, ...pRes };
      } else if (typeof plugin.canScheduleExact === "function") {
        const pRes = await plugin.canScheduleExact();
        if (pRes) permissions = { ...permissions, ...pRes };
      }
    } catch (_) {}

    renderSetupCard();

    if (requireExact && permissions.canScheduleExact === false) {
      showNotice(
        'Allow "Alarms & reminders" permission so MeShine alarms ring on time.',
        "warn",
        "Open Alarms & reminders",
        () => plugin.openExactAlarmSettings?.()
      );
      return { ok: false, reason: "exact" };
    }

    if (permissions.notificationPermission === "denied") {
      showNotice(
        "Notifications are blocked. Allow notifications so you see alarm controls and bedtime reminders.",
        "warn",
        "Open Notification settings",
        () => plugin.openFullScreenSettings?.()
      );
    } else if (permissions.sdkInt >= 34 && permissions.canUseFullScreenIntent === false) {
      showNotice(
        "Full-screen alarm alerts are disabled in Android settings. Enable them so the alarm opens over your lock screen.",
        "warn",
        "Allow Full-Screen Alerts",
        () => plugin.openFullScreenSettings?.()
      );
    }

    return { ok: true };
  }

  // ===== CRUD Actions =====

  function getNextEnabledAlarm() {
    const now = Date.now();
    let best = null;
    let bestTrigger = Infinity;
    for (let i = 0; i < alarms.length; i++) {
      const a = alarms[i];
      if (!a.enabled) continue;
      let trig = a.nextTriggerMs;
      if (!Number.isFinite(trig) || trig <= now) {
        trig = computeNextTriggerMsIST(a.hour, a.minute, a.days, a.wakeWindowMin, now);
      }
      if (trig < bestTrigger) {
        bestTrigger = trig;
        best = { alarm: a, triggerMs: trig };
      }
    }
    return best;
  }

  async function saveAlarmFromEditor(alarmData) {
    const normalized = normalizeAlarm(alarmData);
    const plugin = getNativePlugin();

    if (!plugin) {
      // Web browser UI mode
      const idx = alarms.findIndex((a) => a.id === normalized.id);
      if (idx === -1 && alarms.length >= MAX_ALARMS) {
        showNotice("Maximum 10 alarms reached. Delete an alarm first.", "error");
        return false;
      }
      normalized.nextTriggerMs = normalized.enabled
        ? computeNextTriggerMsIST(
            normalized.hour,
            normalized.minute,
            normalized.days,
            normalized.wakeWindowMin,
            Date.now()
          )
        : 0;
      if (idx >= 0) alarms[idx] = normalized;
      else alarms.push(normalized);
      saveLocalMirrors();
      renderAllAlarmUI();
      return true;
    }

    const permCheck = await ensurePermissionsBeforeScheduling(normalized.enabled);
    if (!permCheck.ok) {
      return false;
    }

    try {
      const res = await plugin.scheduleAlarm(normalized);
      if (res && res.permissions) {
        permissions = { ...permissions, ...res.permissions };
      }
      if (res && Array.isArray(res.alarms)) {
        alarms = res.alarms.slice(0, MAX_ALARMS).map(normalizeAlarm);
        saveLocalMirrors();
      }
      if (res && res.scheduled === false) {
        if (res.reason === "MAX_ALARMS_REACHED") {
          showNotice("Maximum 10 alarms reached. Delete an alarm first.", "error");
        } else {
          showNotice(
            'Could not schedule exact alarm. Please allow "Alarms & reminders" in Android settings.',
            "warn",
            "Open Alarms & reminders",
            () => plugin.openExactAlarmSettings?.()
          );
        }
        renderAllAlarmUI();
        return false;
      }
      const nextText = formatRingsIn(res && res.nextTriggerMs);
      if (normalized.enabled && nextText) {
        showNotice(`Alarm ${formatHHMM(normalized.hour, normalized.minute)} saved (${nextText}).`, "success");
      }
      renderAllAlarmUI();
      return true;
    } catch (err) {
      console.warn("scheduleAlarm failed:", err);
      showNotice("Unable to schedule alarm. Check Android alarm permissions.", "error");
      return false;
    }
  }

  async function toggleAlarmEnabled(alarmId) {
    const target = alarms.find((a) => a.id === alarmId);
    if (!target) return;
    const updated = { ...target, enabled: !target.enabled };
    const plugin = getNativePlugin();

    if (!plugin) {
      updated.nextTriggerMs = updated.enabled
        ? computeNextTriggerMsIST(updated.hour, updated.minute, updated.days, updated.wakeWindowMin, Date.now())
        : 0;
      alarms = alarms.map((a) => (a.id === alarmId ? updated : a));
      saveLocalMirrors();
      renderAllAlarmUI();
      return;
    }

    if (updated.enabled) {
      const permCheck = await ensurePermissionsBeforeScheduling(true);
      if (!permCheck.ok) {
        renderAllAlarmUI();
        return;
      }
    }

    try {
      const res = updated.enabled
        ? await plugin.scheduleAlarm(updated)
        : await plugin.cancelAlarm({ id: alarmId, keepDisabled: true });

      if (res && res.permissions) permissions = { ...permissions, ...res.permissions };
      if (res && Array.isArray(res.alarms)) {
        alarms = res.alarms.slice(0, MAX_ALARMS).map(normalizeAlarm);
        saveLocalMirrors();
      } else {
        await syncFromNative();
        return;
      }
      if (updated.enabled && res && res.scheduled === false) {
        showNotice(
          'Allow "Alarms & reminders" permission to enable alarms.',
          "warn",
          "Open Alarms & reminders",
          () => plugin.openExactAlarmSettings?.()
        );
      }
      renderAllAlarmUI();
    } catch (err) {
      console.warn("toggleAlarmEnabled failed:", err);
      showNotice("Could not update alarm state.", "error");
    }
  }

  async function deleteAlarmWithConfirm(alarmId) {
    const target = alarms.find((a) => a.id === alarmId);
    if (!target) return;

    const timeLabel = formatHHMM(target.hour, target.minute);
    const desc = target.label
      ? `${timeLabel} · ${target.label} (${formatDaysSummary(target.days)})`
      : `${timeLabel} · ${formatDaysSummary(target.days)}`;

    const confirmed = await confirmAction({
      title: "Delete this alarm?",
      message: desc,
      confirmLabel: "Delete",
    });
    if (!confirmed) return;

    const plugin = getNativePlugin();
    if (!plugin) {
      alarms = alarms.filter((a) => a.id !== alarmId);
      saveLocalMirrors();
      renderAllAlarmUI();
      return;
    }

    try {
      const res = await plugin.cancelAlarm({ id: alarmId, keepDisabled: false });
      if (res && Array.isArray(res.alarms)) {
        alarms = res.alarms.slice(0, MAX_ALARMS).map(normalizeAlarm);
        saveLocalMirrors();
      } else {
        alarms = alarms.filter((a) => a.id !== alarmId);
        saveLocalMirrors();
      }
      renderAllAlarmUI();
    } catch (err) {
      console.warn("cancelAlarm failed:", err);
      showNotice("Could not delete alarm.", "error");
    }
  }

  async function scheduleTestAlarm1Min() {
    const plugin = getNativePlugin();
    if (!plugin) {
      showNotice("Alarms ring in the Android app only. Install the Android build to test ringing.", "warn");
      return;
    }

    const permCheck = await ensurePermissionsBeforeScheduling(true);
    if (!permCheck.ok) return;

    const triggerAtMs = Date.now() + 60000;
    const istDate = new Date(triggerAtMs + IST_OFFSET_MS);
    const h = istDate.getUTCHours();
    const m = istDate.getUTCMinutes();

    try {
      const res = await plugin.scheduleAlarm({
        id: "test_alarm",
        hour: h,
        minute: m,
        days: [],
        enabled: true,
        label: "Test Alarm",
        snoozeMin: 5,
        wakeWindowMin: 0,
        ringtoneUri: "",
        ringtoneTitle: "Default alarm sound",
        vibrate: true,
        gradualVolume: true,
        isTest: true,
        triggerAtMs,
      });

      if (res && res.scheduled) {
        showNotice(
          `Test alarm set — rings in 1 minute (at ${formatHHMM(h, m)}). Lock your screen to test lock-screen ringing.`,
          "success"
        );
      } else {
        showNotice(
          'Could not schedule test alarm. Please allow "Alarms & reminders" first.',
          "warn",
          "Open Alarms & reminders",
          () => plugin.openExactAlarmSettings?.()
        );
      }
    } catch (err) {
      console.warn("Test alarm failed:", err);
      showNotice("Could not schedule test alarm.", "error");
    }
  }

  // ===== Bedtime Reminder Actions =====

  async function persistBedtimeReminder(nextConfig) {
    bedtimeConfig = normalizeBedtime(nextConfig);
    const plugin = getNativePlugin();

    if (!plugin) {
      const calc = computeBedtimeCalc(bedtimeConfig);
      bedtimeConfig.nextTriggerMs = bedtimeConfig.enabled
        ? computeNextTriggerMsIST(calc.reminderHour, calc.reminderMinute, bedtimeConfig.days, 0, Date.now())
        : 0;
      saveLocalMirrors();
      renderBedtimeCard();
      return;
    }

    if (bedtimeConfig.enabled) {
      await ensurePermissionsBeforeScheduling(false);
    }

    try {
      const res = bedtimeConfig.enabled
        ? await plugin.scheduleBedtimeReminder(bedtimeConfig)
        : await plugin.cancelBedtimeReminder();
      if (res && res.bedtimeReminder) {
        bedtimeConfig = normalizeBedtime(res.bedtimeReminder);
      }
      if (res && res.permissions) {
        permissions = { ...permissions, ...res.permissions };
      }
      saveLocalMirrors();
      renderBedtimeCard();
      renderSetupCard();
    } catch (err) {
      console.warn("Bedtime reminder update failed:", err);
      saveLocalMirrors();
      renderBedtimeCard();
    }
  }

  // ===== Confirmation Dialog (reuses existing #sleepConfirmDialog cleanly) =====

  function confirmAction({ title, message, confirmLabel = "Delete" }) {
    const dialog = document.getElementById("sleepConfirmDialog");
    const titleEl = document.getElementById("sleepConfirmTitle");
    const msgEl = document.getElementById("sleepConfirmMessage");
    const okBtn = document.getElementById("btnSleepConfirmOk");
    const cancelBtn = document.getElementById("btnSleepConfirmCancel");

    if (!dialog || typeof dialog.showModal !== "function") {
      return Promise.resolve(global.confirm(message ? `${title}\n${message}` : title));
    }

    if (titleEl) titleEl.textContent = title;
    if (msgEl) {
      msgEl.textContent = message || "";
      msgEl.hidden = !message;
    }
    if (okBtn) {
      okBtn.textContent = confirmLabel;
      okBtn.className = "btn btn--danger sleep-action-btn";
    }

    return new Promise((resolve) => {
      const onClose = () => {
        const accepted = dialog.returnValue === "confirm";
        dialog.returnValue = "";
        dialog.removeEventListener("close", onClose);
        resolve(accepted);
      };
      dialog.returnValue = "";
      dialog.addEventListener("close", onClose);
      dialog.showModal();
      cancelBtn?.focus();
    });
  }

  // ===== Rendering =====

  function renderAlarmCard() {
    const countEl = document.getElementById("saAlarmCount");
    const addBtn = document.getElementById("btnSaAddAlarm");
    const nextBox = document.getElementById("saNextAlarmBox");
    const emptyEl = document.getElementById("saEmptyState");
    const listEl = document.getElementById("saAlarmList");
    const honestEl = document.getElementById("saHonestNoteText");

    if (countEl) {
      countEl.textContent = alarms.length > 0 ? `${alarms.length}/${MAX_ALARMS}` : "";
    }
    if (addBtn) {
      addBtn.disabled = alarms.length >= MAX_ALARMS;
      addBtn.title = alarms.length >= MAX_ALARMS ? "Maximum 10 alarms reached" : "Add new alarm";
    }
    if (honestEl) {
      honestEl.textContent = isNativeAndroid()
        ? "Alarms ring even when the app is closed on the Android app."
        : "Alarms ring in the Android app only.";
    }

    if (alarms.length === 0) {
      if (nextBox) nextBox.hidden = true;
      if (emptyEl) emptyEl.hidden = false;
      if (listEl) listEl.innerHTML = "";
      return;
    }

    if (emptyEl) emptyEl.hidden = true;

    // Next Alarm Banner
    if (nextBox) {
      nextBox.hidden = false;
      const next = getNextEnabledAlarm();
      if (next) {
        const a = next.alarm;
        const timeStr = formatHHMM(a.hour, a.minute);
        const daysStr = formatDaysSummary(a.days);
        const ringsInStr = formatRingsIn(next.triggerMs);
        const earlyText =
          a.wakeWindowMin > 0
            ? `Rings early at ${computeEarlyRingHHMM(a.hour, a.minute, a.wakeWindowMin)} (${a.wakeWindowMin}m early)`
            : a.label || "Next scheduled alarm";

        nextBox.className = "sa-next-box sa-next-box--active";
        nextBox.innerHTML = `
          <div class="sa-next-box__info">
            <p class="sa-next-box__main">Alarm ${escapeHtml(timeStr)} - ${escapeHtml(daysStr)}, ${escapeHtml(ringsInStr)}</p>
            <p class="sa-next-box__sub">${escapeHtml(earlyText)}</p>
          </div>
          <button
            type="button"
            class="sa-switch"
            role="switch"
            aria-checked="true"
            aria-label="Turn off next alarm ${escapeHtml(timeStr)}"
            data-sa-toggle="${escapeHtml(a.id)}"
          >
            <span class="sa-switch__track"><span class="sa-switch__thumb"></span></span>
          </button>
        `;
      } else {
        nextBox.className = "sa-next-box";
        nextBox.innerHTML = `
          <div class="sa-next-box__info">
            <p class="sa-next-box__main">No active alarm</p>
            <p class="sa-next-box__sub">Toggle any alarm below to turn it back on.</p>
          </div>
        `;
      }
    }

    // Multiple Alarms List (sorted by time)
    if (listEl) {
      const sorted = [...alarms].sort((a, b) => a.hour * 60 + a.minute - (b.hour * 60 + b.minute));
      listEl.innerHTML = sorted
        .map((a) => {
          const timeStr = formatHHMM(a.hour, a.minute);
          const daysStr = formatDaysSummary(a.days);
          const safeId = escapeHtml(a.id);
          const earlyTag =
            a.wakeWindowMin > 0
              ? `<span class="sa-tag sa-tag--early">Ring early by ${a.wakeWindowMin}m (${escapeHtml(computeEarlyRingHHMM(a.hour, a.minute, a.wakeWindowMin))})</span>`
              : "";
          const snoozeTag = a.snoozeMin > 0 ? `<span class="sa-tag">Snooze ${a.snoozeMin}m</span>` : "";
          const gradTag = a.gradualVolume ? `<span class="sa-tag">Gradual</span>` : "";

          return `
            <div class="sa-row${a.enabled ? "" : " sa-row--off"}" data-sa-id="${safeId}">
              <button
                type="button"
                class="sa-row__body"
                data-sa-edit="${safeId}"
                aria-label="Edit alarm ${escapeHtml(timeStr)}, ${escapeHtml(daysStr)}"
              >
                <div class="sa-row__top">
                  <span class="sa-row__time">${escapeHtml(timeStr)}</span>
                  ${a.label ? `<span class="sa-row__label">${escapeHtml(a.label)}</span>` : ""}
                </div>
                <div class="sa-row__meta">
                  <span>${escapeHtml(daysStr)}</span>
                  ${earlyTag}
                  ${snoozeTag}
                  ${gradTag}
                </div>
              </button>
              <div class="sa-row__controls">
                <button
                  type="button"
                  class="sa-switch"
                  role="switch"
                  aria-checked="${a.enabled ? "true" : "false"}"
                  aria-label="Toggle alarm ${escapeHtml(timeStr)}"
                  data-sa-toggle="${safeId}"
                >
                  <span class="sa-switch__track"><span class="sa-switch__thumb"></span></span>
                </button>
                <button
                  type="button"
                  class="sa-icon-btn"
                  data-sa-delete="${safeId}"
                  aria-label="Delete alarm ${escapeHtml(timeStr)}"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <polyline points="3 6 5 6 21 6"></polyline>
                    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
                    <path d="M10 11v6"></path>
                    <path d="M14 11v6"></path>
                    <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path>
                  </svg>
                </button>
              </div>
            </div>
          `;
        })
        .join("");
    }
  }

  function renderBedtimeCard() {
    const toggleBtn = document.getElementById("btnSaBedtimeToggle");
    const hoursValEl = document.getElementById("saBedtimeHoursVal");
    const wakeInput = document.getElementById("saBedtimeWakeInput");
    const suggestedEl = document.getElementById("saBedtimeSuggested");
    const reminderEl = document.getElementById("saBedtimeReminderTime");
    const hintEl = document.getElementById("saBedtimeHint");

    if (toggleBtn) {
      toggleBtn.setAttribute("aria-checked", bedtimeConfig.enabled ? "true" : "false");
    }
    if (hoursValEl) {
      const h = bedtimeConfig.targetHours;
      hoursValEl.textContent = Number.isInteger(h) ? `${h}h` : `${h.toFixed(1)}h`;
    }
    if (wakeInput) {
      const targetVal = formatHHMM(bedtimeConfig.wakeHour, bedtimeConfig.wakeMinute);
      if (wakeInput.value !== targetVal) {
        wakeInput.value = targetVal;
      }
    }

    const calc = computeBedtimeCalc(bedtimeConfig);
    if (suggestedEl) suggestedEl.textContent = calc.bedtimeText;
    if (reminderEl) reminderEl.textContent = calc.reminderText;

    // Day chips state
    document.querySelectorAll("#saBedtimeDays .sa-day-chip").forEach((btn) => {
      const d = parseInt(btn.getAttribute("data-bed-day"), 10);
      btn.setAttribute("aria-pressed", bedtimeConfig.days.includes(d) ? "true" : "false");
    });

    if (hintEl) {
      const daysLabel = formatDaysSummary(bedtimeConfig.days);
      if (!isNativeAndroid()) {
        hintEl.textContent = `Wind-down notification ("Wind down, bedtime in 30 minutes") fires at ${calc.reminderText} (${daysLabel}) in the Android app only.`;
      } else if (bedtimeConfig.enabled) {
        hintEl.textContent = `Notifies at ${calc.reminderText} (${daysLabel}): "Wind down, bedtime in 30 minutes"`;
      } else {
        hintEl.textContent = `Turn on to receive "Wind down, bedtime in 30 minutes" at ${calc.reminderText} (${daysLabel}).`;
      }
    }
  }

  function renderSetupCard() {
    const overallPill = document.getElementById("saSetupStatusPill");
    const exactBadge = document.getElementById("saBadgeExact");
    const batteryBadge = document.getElementById("saBadgeBattery");
    const fullScreenBadge = document.getElementById("saBadgeFullScreen");

    const native = isNativeAndroid();

    if (!native) {
      if (overallPill) {
        overallPill.textContent = "Android app";
        overallPill.className = "sa-status-pill sa-status-pill--web";
      }
      if (exactBadge) {
        exactBadge.textContent = "Android only";
        exactBadge.className = "sa-setup-badge";
      }
      if (batteryBadge) {
        batteryBadge.textContent = "Android only";
        batteryBadge.className = "sa-setup-badge";
      }
      if (fullScreenBadge) {
        fullScreenBadge.textContent = "Android only";
        fullScreenBadge.className = "sa-setup-badge";
      }
      return;
    }

    const exactOk = permissions.canScheduleExact !== false;
    const notifOk = permissions.notificationPermission !== "denied";
    const fullOk = permissions.canUseFullScreenIntent !== false && notifOk;
    const battOk = Boolean(permissions.ignoringBatteryOptimizations);

    if (exactBadge) {
      exactBadge.textContent = exactOk ? "Allowed" : "Needs access";
      exactBadge.className = `sa-setup-badge ${exactOk ? "sa-setup-badge--ok" : "sa-setup-badge--warn"}`;
    }
    if (batteryBadge) {
      batteryBadge.textContent = battOk ? "Unrestricted" : "Check setting";
      batteryBadge.className = `sa-setup-badge ${battOk ? "sa-setup-badge--ok" : "sa-setup-badge--warn"}`;
    }
    if (fullScreenBadge) {
      fullScreenBadge.textContent = fullOk ? "Allowed" : "Check setting";
      fullScreenBadge.className = `sa-setup-badge ${fullOk ? "sa-setup-badge--ok" : "sa-setup-badge--warn"}`;
    }
    if (overallPill) {
      const ready = exactOk && fullOk && battOk;
      overallPill.textContent = ready ? "Ready" : "Check setup";
      overallPill.className = `sa-status-pill ${ready ? "sa-status-pill--ok" : ""}`;
    }
  }

  function renderAllAlarmUI() {
    renderAlarmCard();
    renderBedtimeCard();
    renderSetupCard();
  }

  // ===== Alarm Editor Bottom Sheet =====

  function getEditorDays() {
    const selected = [];
    document.querySelectorAll("#saEditorDays .sa-day-chip").forEach((btn) => {
      if (btn.getAttribute("aria-pressed") === "true") {
        const d = parseInt(btn.getAttribute("data-sa-day"), 10);
        if (d >= 1 && d <= 7) selected.push(d);
      }
    });
    return normalizeDays(selected);
  }

  function setEditorDays(days) {
    const norm = normalizeDays(days);
    document.querySelectorAll("#saEditorDays .sa-day-chip").forEach((btn) => {
      const d = parseInt(btn.getAttribute("data-sa-day"), 10);
      btn.setAttribute("aria-pressed", norm.includes(d) ? "true" : "false");
    });
    syncPresetHighlights(norm);
  }

  function syncPresetHighlights(days) {
    const key =
      days.length === 0
        ? "once"
        : days.length === 7
        ? "daily"
        : days.length === 5 && days[0] === 1 && days[4] === 5
        ? "weekdays"
        : days.length === 2 && days[0] === 6 && days[1] === 7
        ? "weekends"
        : "";

    document.querySelectorAll("#saEditorPresets .sa-chip").forEach((btn) => {
      const active = btn.getAttribute("data-sa-preset") === key;
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  function getSelectedChipInt(containerId, attrName, fallback) {
    const active = document.querySelector(`#${containerId} [aria-pressed="true"]`);
    if (!active) return fallback;
    const val = parseInt(active.getAttribute(attrName), 10);
    return Number.isFinite(val) ? val : fallback;
  }

  function setSelectedChipInt(containerId, attrName, value) {
    document.querySelectorAll(`#${containerId} [${attrName}]`).forEach((btn) => {
      const v = parseInt(btn.getAttribute(attrName), 10);
      btn.setAttribute("aria-pressed", v === value ? "true" : "false");
    });
  }

  function updateWakeWindowHelper() {
    const helper = document.getElementById("saWakeWindowHelper");
    const timeInput = document.getElementById("saTimeInput");
    if (!helper) return;
    const win = getSelectedChipInt("saEditorWakeWindow", "data-sa-window", 0);
    if (win <= 0) {
      helper.textContent = "Alarm rings at the exact time chosen above.";
      return;
    }
    const parsed = parseHHMM(timeInput ? timeInput.value : "06:30") || { hour: 6, minute: 30 };
    const earlyTime = computeEarlyRingHHMM(parsed.hour, parsed.minute, win);
    helper.textContent = `Ring early by ${win} min — alarm rings at ${earlyTime}.`;
  }

  function updateRingtoneDisplay() {
    const nameEl = document.getElementById("saRingtoneName");
    const resetBtn = document.getElementById("btnSaRingtoneReset");
    if (nameEl) nameEl.textContent = editorRingtoneTitle || "Default alarm sound";
    if (resetBtn) resetBtn.hidden = !editorRingtoneUri;
  }

  function openAlarmEditor(alarmId) {
    const dialog = document.getElementById("sleepAlarmEditorDialog");
    if (!dialog) return;

    const existing = alarmId ? alarms.find((a) => a.id === alarmId) : null;
    if (!existing && alarms.length >= MAX_ALARMS) {
      showNotice("Maximum 10 alarms reached. Delete an alarm to add a new one.", "error");
      return;
    }

    editingAlarmId = existing ? existing.id : null;

    const titleEl = document.getElementById("sleepAlarmEditorTitle");
    const timeInput = document.getElementById("saTimeInput");
    const labelInput = document.getElementById("saLabelInput");
    const vibrateBtn = document.getElementById("btnSaVibrateToggle");
    const gradualBtn = document.getElementById("btnSaGradualToggle");

    if (titleEl) titleEl.textContent = existing ? "Edit Alarm" : "Set Alarm";
    if (timeInput) timeInput.value = existing ? formatHHMM(existing.hour, existing.minute) : "06:30";
    if (labelInput) labelInput.value = existing ? existing.label : "";

    setEditorDays(existing ? existing.days : [1, 2, 3, 4, 5]);
    setSelectedChipInt("saEditorSnooze", "data-sa-snooze", existing ? existing.snoozeMin : 5);
    setSelectedChipInt("saEditorWakeWindow", "data-sa-window", existing ? existing.wakeWindowMin : 0);

    editorRingtoneUri = existing ? existing.ringtoneUri : "";
    editorRingtoneTitle = existing ? existing.ringtoneTitle : "Default alarm sound";
    updateRingtoneDisplay();

    if (vibrateBtn) vibrateBtn.setAttribute("aria-checked", existing ? (existing.vibrate ? "true" : "false") : "true");
    if (gradualBtn) gradualBtn.setAttribute("aria-checked", existing ? (existing.gradualVolume ? "true" : "false") : "true");

    updateWakeWindowHelper();

    if (typeof dialog.showModal === "function") {
      dialog.showModal();
      timeInput?.focus();
    }
  }

  // ===== Countdown Refresh Lifecycle (Battery-friendly: ONLY while Sleep Dash visible) =====

  function isSleepDashVisible() {
    if (document.hidden) return false;
    if (document.body.getAttribute("data-active-module") !== "sleep") return false;
    const dash = document.getElementById("view-sleep-dashboard");
    return Boolean(dash && (dash.classList.contains("active") || dash.classList.contains("view--active")));
  }

  function stopCountdownTimer() {
    if (countdownIntervalId !== null) {
      clearInterval(countdownIntervalId);
      countdownIntervalId = null;
    }
  }

  function syncCountdownTimer() {
    if (isSleepDashVisible() && alarms.some((a) => a.enabled)) {
      if (countdownIntervalId === null) {
        countdownIntervalId = global.setInterval(renderAlarmCard, 30000);
      }
    } else {
      stopCountdownTimer();
    }
  }

  // ===== Event Wiring =====

  function wireEvents() {
    // Light-dismiss fallback for <dialog closedby="any">
    const editorDialog = document.getElementById("sleepAlarmEditorDialog");
    if (
      editorDialog &&
      typeof HTMLDialogElement !== "undefined" &&
      !("closedBy" in HTMLDialogElement.prototype)
    ) {
      const outside = (e) => {
        const r = editorDialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let pressedOutside = false;
      editorDialog.addEventListener("pointerdown", (e) => {
        pressedOutside = outside(e);
      });
      editorDialog.addEventListener("pointerup", (e) => {
        if (pressedOutside && outside(e)) editorDialog.close();
      });
    }

    // Open editor buttons
    document.getElementById("btnSaAddAlarm")?.addEventListener("click", () => openAlarmEditor(null));
    document.getElementById("btnSaEmptyAdd")?.addEventListener("click", () => openAlarmEditor(null));

    // Delegated clicks inside Alarm card (next alarm toggle, list edit/toggle/delete)
    document.getElementById("sleepAlarmCard")?.addEventListener("click", (e) => {
      const toggleBtn = e.target.closest("[data-sa-toggle]");
      if (toggleBtn) {
        const id = toggleBtn.getAttribute("data-sa-toggle");
        if (id) toggleAlarmEnabled(id);
        return;
      }

      const delBtn = e.target.closest("[data-sa-delete]");
      if (delBtn) {
        const id = delBtn.getAttribute("data-sa-delete");
        if (id) deleteAlarmWithConfirm(id);
        return;
      }

      const editBtn = e.target.closest("[data-sa-edit]");
      if (editBtn) {
        const id = editBtn.getAttribute("data-sa-edit");
        if (id) openAlarmEditor(id);
      }
    });

    // Editor close / cancel
    document.getElementById("btnSaEditorClose")?.addEventListener("click", () => {
      document.getElementById("sleepAlarmEditorDialog")?.close();
    });
    document.getElementById("btnSaEditorCancel")?.addEventListener("click", () => {
      document.getElementById("sleepAlarmEditorDialog")?.close();
    });

    // Editor repeat presets
    document.getElementById("saEditorPresets")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-sa-preset]");
      if (!btn) return;
      const preset = btn.getAttribute("data-sa-preset");
      if (preset === "daily") setEditorDays([1, 2, 3, 4, 5, 6, 7]);
      else if (preset === "weekdays") setEditorDays([1, 2, 3, 4, 5]);
      else if (preset === "weekends") setEditorDays([6, 7]);
      else if (preset === "once") setEditorDays([]);
    });

    // Editor individual day chips
    document.getElementById("saEditorDays")?.addEventListener("click", (e) => {
      const chip = e.target.closest("[data-sa-day]");
      if (!chip) return;
      const pressed = chip.getAttribute("aria-pressed") === "true";
      chip.setAttribute("aria-pressed", pressed ? "false" : "true");
      syncPresetHighlights(getEditorDays());
    });

    // Editor snooze chips
    document.getElementById("saEditorSnooze")?.addEventListener("click", (e) => {
      const chip = e.target.closest("[data-sa-snooze]");
      if (!chip) return;
      const val = parseInt(chip.getAttribute("data-sa-snooze"), 10);
      setSelectedChipInt("saEditorSnooze", "data-sa-snooze", Number.isFinite(val) ? val : 0);
    });

    // Editor wake window chips
    document.getElementById("saEditorWakeWindow")?.addEventListener("click", (e) => {
      const chip = e.target.closest("[data-sa-window]");
      if (!chip) return;
      const val = parseInt(chip.getAttribute("data-sa-window"), 10);
      setSelectedChipInt("saEditorWakeWindow", "data-sa-window", Number.isFinite(val) ? val : 0);
      updateWakeWindowHelper();
    });

    document.getElementById("saTimeInput")?.addEventListener("input", updateWakeWindowHelper);

    // Editor switches
    document.getElementById("btnSaVibrateToggle")?.addEventListener("click", (e) => {
      const btn = e.currentTarget;
      const on = btn.getAttribute("aria-checked") === "true";
      btn.setAttribute("aria-checked", on ? "false" : "true");
    });

    document.getElementById("btnSaGradualToggle")?.addEventListener("click", (e) => {
      const btn = e.currentTarget;
      const on = btn.getAttribute("aria-checked") === "true";
      btn.setAttribute("aria-checked", on ? "false" : "true");
    });

    // Editor ringtone picker
    document.getElementById("btnSaPickRingtone")?.addEventListener("click", async () => {
      const plugin = getNativePlugin();
      if (!plugin || typeof plugin.pickRingtone !== "function") {
        showNotice("Custom device ringtones can be picked inside the Android app.", "warn");
        return;
      }
      try {
        const res = await plugin.pickRingtone({ currentUri: editorRingtoneUri });
        if (res && !res.cancelled) {
          editorRingtoneUri = String(res.uri || "");
          editorRingtoneTitle = String(res.title || "Default alarm sound");
          updateRingtoneDisplay();
        }
      } catch (err) {
        console.warn("pickRingtone error:", err);
      }
    });

    document.getElementById("btnSaRingtoneReset")?.addEventListener("click", () => {
      editorRingtoneUri = "";
      editorRingtoneTitle = "Default alarm sound";
      updateRingtoneDisplay();
    });

    // Editor form submit
    document.getElementById("sleepAlarmEditorForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const timeVal = document.getElementById("saTimeInput")?.value;
      const parsed = parseHHMM(timeVal);
      if (!parsed) return;

      const labelVal = document.getElementById("saLabelInput")?.value || "";
      const days = getEditorDays();
      const snoozeMin = getSelectedChipInt("saEditorSnooze", "data-sa-snooze", 5);
      const wakeWindowMin = getSelectedChipInt("saEditorWakeWindow", "data-sa-window", 0);
      const vibrate = document.getElementById("btnSaVibrateToggle")?.getAttribute("aria-checked") === "true";
      const gradualVolume =
        document.getElementById("btnSaGradualToggle")?.getAttribute("aria-checked") === "true";

      const payload = {
        id: editingAlarmId || `alarm_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        hour: parsed.hour,
        minute: parsed.minute,
        days,
        enabled: true,
        label: labelVal.trim().slice(0, 40),
        snoozeMin,
        wakeWindowMin,
        ringtoneUri: editorRingtoneUri,
        ringtoneTitle: editorRingtoneTitle || "Default alarm sound",
        vibrate,
        gradualVolume,
      };

      const ok = await saveAlarmFromEditor(payload);
      if (ok) {
        document.getElementById("sleepAlarmEditorDialog")?.close();
        syncCountdownTimer();
      }
    });

    // Bedtime Reminder controls
    document.getElementById("btnSaBedtimeToggle")?.addEventListener("click", () => {
      persistBedtimeReminder({ ...bedtimeConfig, enabled: !bedtimeConfig.enabled });
    });

    document.getElementById("btnSaBedHoursMinus")?.addEventListener("click", () => {
      const nextH = Math.max(5, Math.round((bedtimeConfig.targetHours - 0.5) * 2) / 2);
      persistBedtimeReminder({ ...bedtimeConfig, targetHours: nextH });
    });

    document.getElementById("btnSaBedHoursPlus")?.addEventListener("click", () => {
      const nextH = Math.min(11, Math.round((bedtimeConfig.targetHours + 0.5) * 2) / 2);
      persistBedtimeReminder({ ...bedtimeConfig, targetHours: nextH });
    });

    document.getElementById("saBedtimeWakeInput")?.addEventListener("change", (e) => {
      const parsed = parseHHMM(e.target.value);
      if (!parsed) return;
      persistBedtimeReminder({
        ...bedtimeConfig,
        wakeHour: parsed.hour,
        wakeMinute: parsed.minute,
      });
    });

    document.getElementById("saBedtimeDays")?.addEventListener("click", (e) => {
      const chip = e.target.closest("[data-bed-day]");
      if (!chip) return;
      const d = parseInt(chip.getAttribute("data-bed-day"), 10);
      if (!d) return;
      let nextDays = bedtimeConfig.days.includes(d)
        ? bedtimeConfig.days.filter((x) => x !== d)
        : [...bedtimeConfig.days, d];
      if (nextDays.length === 0) nextDays = [d]; // Keep at least 1 day chosen
      persistBedtimeReminder({ ...bedtimeConfig, days: normalizeDays(nextDays) });
    });

    // Alarm Setup card buttons
    document.getElementById("btnSaTestAlarm")?.addEventListener("click", scheduleTestAlarm1Min);

    document.getElementById("btnSaOpenExact")?.addEventListener("click", () => {
      const plugin = getNativePlugin();
      if (plugin?.openExactAlarmSettings) plugin.openExactAlarmSettings();
      else showNotice("Open this setting inside the Android app.", "warn");
    });

    document.getElementById("btnSaOpenBattery")?.addEventListener("click", () => {
      const plugin = getNativePlugin();
      if (plugin?.openBatterySettings) plugin.openBatterySettings();
      else showNotice("Open this setting inside the Android app.", "warn");
    });

    document.getElementById("btnSaOpenFullScreen")?.addEventListener("click", () => {
      const plugin = getNativePlugin();
      if (plugin?.openFullScreenSettings) plugin.openFullScreenSettings();
      else showNotice("Open this setting inside the Android app.", "warn");
    });

    document.getElementById("btnSaOpenAppSettings")?.addEventListener("click", () => {
      const plugin = getNativePlugin();
      if (plugin?.openAppSettings) plugin.openAppSettings();
      else showNotice("Open this setting inside the Android app.", "warn");
    });

    // Resume / Visibility / Module switch sync
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) {
        syncFromNative();
      }
      syncCountdownTimer();
    });

    global.addEventListener("focus", () => {
      syncFromNative();
      syncCountdownTimer();
    });

    global.addEventListener("pagehide", stopCountdownTimer);

    const dashSection = document.getElementById("view-sleep-dashboard");
    if (dashSection && typeof MutationObserver !== "undefined") {
      new MutationObserver(() => {
        if (isSleepDashVisible()) {
          syncFromNative();
        }
        syncCountdownTimer();
      }).observe(dashSection, { attributes: true, attributeFilter: ["class", "style"] });
    }

    if (document.body && typeof MutationObserver !== "undefined") {
      new MutationObserver(() => {
        if (document.body.getAttribute("data-active-module") === "sleep") {
          syncFromNative();
        }
        syncCountdownTimer();
      }).observe(document.body, { attributes: true, attributeFilter: ["data-active-module"] });
    }
  }

  // ===== Bootstrap =====

  function init() {
    loadLocalMirrors();
    wireEvents();
    renderAllAlarmUI();
    syncFromNative();
    syncCountdownTimer();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  global.SleepAlarmUI = {
    syncFromNative,
    openAlarmEditor,
    scheduleTestAlarm1Min,
  };
})(typeof window !== "undefined" ? window : globalThis);
