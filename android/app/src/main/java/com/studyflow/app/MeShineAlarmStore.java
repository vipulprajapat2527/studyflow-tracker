package com.studyflow.app;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.TimeZone;

/**
 * Native single source of truth for MeShine Sleep Alarms and Bedtime Reminders.
 * All date/time computations use DST-free Asia/Kolkata (+05:30).
 * Days convention: ISO-8601 integers 1=Mon .. 7=Sun; empty list means Once.
 */
public final class MeShineAlarmStore {

    private static final String PREFS_NAME = "meshine_alarm_store";
    private static final String KEY_ALARMS_JSON = "alarms_json";
    private static final String KEY_BEDTIME_JSON = "bedtime_json";
    private static final String KEY_PENDING_WAKE_TS = "pending_wake_dismissal_ts";
    private static final String KEY_PENDING_WAKE_ALARM_ID = "pending_wake_dismissal_alarm_id";
    private static final String KEY_ACTIVE_RINGING_JSON = "active_ringing_json";

    public static final int MAX_ALARMS = 10;
    public static final String IST_ID = "Asia/Kolkata";

    private MeShineAlarmStore() {}

    public static TimeZone getIstTimeZone() {
        return TimeZone.getTimeZone(IST_ID);
    }

    private static SharedPreferences prefs(Context ctx) {
        return ctx.getApplicationContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    // ===== ISO Day Mapping (1=Mon .. 7=Sun) =====

    public static int calendarDayToIso(int calDayOfWeek) {
        return calDayOfWeek == Calendar.SUNDAY ? 7 : (calDayOfWeek - 1);
    }

    public static List<Integer> parseDays(JSONArray arr) {
        if (arr == null) return new ArrayList<>();
        Set<Integer> seen = new HashSet<>();
        List<Integer> list = new ArrayList<>();
        for (int i = 0; i < arr.length(); i++) {
            int d = arr.optInt(i, -1);
            if (d >= 1 && d <= 7 && seen.add(d)) {
                list.add(d);
            }
        }
        Collections.sort(list);
        return list;
    }

    public static JSONArray daysToJsonArray(List<Integer> days) {
        JSONArray arr = new JSONArray();
        if (days != null) {
            for (Integer d : days) {
                if (d != null && d >= 1 && d <= 7) {
                    arr.put(d);
                }
            }
        }
        return arr;
    }

    // ===== Alarm Normalization =====

    public static int sanitizeHour(int h) {
        if (h < 0) return 0;
        if (h > 23) return 23;
        return h;
    }

    public static int sanitizeMinute(int m) {
        if (m < 0) return 0;
        if (m > 59) return 59;
        return m;
    }

    public static int sanitizeSnooze(int snoozeMin) {
        if (snoozeMin == 5 || snoozeMin == 10 || snoozeMin == 15) return snoozeMin;
        return 0;
    }

    public static int sanitizeWakeWindow(int wakeWindowMin) {
        if (wakeWindowMin == 10 || wakeWindowMin == 20 || wakeWindowMin == 30) return wakeWindowMin;
        return 0;
    }

    public static JSONObject normalizeAlarm(JSONObject input) {
        JSONObject out = new JSONObject();
        try {
            String id = input != null ? input.optString("id", "").trim() : "";
            if (id.isEmpty()) {
                id = "alarm_" + System.currentTimeMillis();
            }
            int hour = sanitizeHour(input != null ? input.optInt("hour", 6) : 6);
            int minute = sanitizeMinute(input != null ? input.optInt("minute", 30) : 30);
            List<Integer> days = parseDays(input != null ? input.optJSONArray("days") : null);
            boolean enabled = input == null || input.optBoolean("enabled", true);
            String label = input != null ? input.optString("label", "").trim() : "";
            if (label.length() > 40) label = label.substring(0, 40);
            int snoozeMin = sanitizeSnooze(input != null ? input.optInt("snoozeMin", 5) : 5);
            int wakeWindowMin = sanitizeWakeWindow(input != null ? input.optInt("wakeWindowMin", 0) : 0);
            String ringtoneUri = input != null ? input.optString("ringtoneUri", "").trim() : "";
            String ringtoneTitle = input != null ? input.optString("ringtoneTitle", "").trim() : "";
            if (ringtoneTitle.isEmpty()) {
                ringtoneTitle = "Default alarm sound";
            }
            boolean vibrate = input == null || input.optBoolean("vibrate", true);
            boolean gradualVolume = input == null || input.optBoolean("gradualVolume", true);
            boolean isTest = input != null && input.optBoolean("isTest", false);
            long nextTriggerMs = input != null ? input.optLong("nextTriggerMs", 0L) : 0L;

            out.put("id", id);
            out.put("hour", hour);
            out.put("minute", minute);
            out.put("days", daysToJsonArray(days));
            out.put("enabled", enabled);
            out.put("label", label);
            out.put("snoozeMin", snoozeMin);
            out.put("wakeWindowMin", wakeWindowMin);
            out.put("ringtoneUri", ringtoneUri);
            out.put("ringtoneTitle", ringtoneTitle);
            out.put("vibrate", vibrate);
            out.put("gradualVolume", gradualVolume);
            out.put("isTest", isTest);
            out.put("nextTriggerMs", Math.max(0L, nextTriggerMs));
        } catch (JSONException ignored) {}
        return out;
    }

    // ===== Next Trigger Computation (Asia/Kolkata, Midnight-Safe) =====

    /**
     * Computes next exact trigger epoch ms in Asia/Kolkata.
     * Subtracts wakeWindowMin from target (hour:minute), correctly crossing midnight backwards
     * if e.g. 00:10 minus 20 min = 23:50 previous evening.
     * Any time in the past today automatically advances to tomorrow (or the next chosen weekday).
     */
    public static long computeNextAlarmTriggerMs(
            int hour,
            int minute,
            List<Integer> days,
            int wakeWindowMin,
            long nowMs
    ) {
        int safeH = sanitizeHour(hour);
        int safeM = sanitizeMinute(minute);
        int safeWin = sanitizeWakeWindow(wakeWindowMin);
        TimeZone ist = getIstTimeZone();

        Calendar nowCal = Calendar.getInstance(ist);
        nowCal.setTimeInMillis(nowMs);

        boolean hasRepeat = days != null && !days.isEmpty();

        // Check dayOffset 0..8 (8 covers same weekday next week + midnight wake-window shift)
        for (int dayOffset = 0; dayOffset <= 8; dayOffset++) {
            Calendar target = Calendar.getInstance(ist);
            target.set(
                    nowCal.get(Calendar.YEAR),
                    nowCal.get(Calendar.MONTH),
                    nowCal.get(Calendar.DAY_OF_MONTH),
                    safeH,
                    safeM,
                    0
            );
            target.set(Calendar.MILLISECOND, 0);
            target.add(Calendar.DAY_OF_MONTH, dayOffset);

            if (hasRepeat) {
                int isoDay = calendarDayToIso(target.get(Calendar.DAY_OF_WEEK));
                if (!days.contains(isoDay)) {
                    continue;
                }
            }

            long triggerMs = target.getTimeInMillis() - (safeWin * 60_000L);
            if (triggerMs > nowMs + 1000L) {
                return triggerMs;
            }
        }

        // Safe fallback: 24 hours from now adjusted to target time
        Calendar fallback = Calendar.getInstance(ist);
        fallback.setTimeInMillis(nowMs);
        fallback.add(Calendar.DAY_OF_MONTH, 1);
        fallback.set(Calendar.HOUR_OF_DAY, safeH);
        fallback.set(Calendar.MINUTE, safeM);
        fallback.set(Calendar.SECOND, 0);
        fallback.set(Calendar.MILLISECOND, 0);
        return fallback.getTimeInMillis() - (safeWin * 60_000L);
    }

    public static long computeNextAlarmTriggerMs(JSONObject alarm, long nowMs) {
        if (alarm == null) return 0L;
        int hour = alarm.optInt("hour", 6);
        int minute = alarm.optInt("minute", 30);
        List<Integer> days = parseDays(alarm.optJSONArray("days"));
        int wakeWindowMin = alarm.optInt("wakeWindowMin", 0);
        return computeNextAlarmTriggerMs(hour, minute, days, wakeWindowMin, nowMs);
    }

    /**
     * Bedtime calculation:
     * suggestedBedtime = wakeTime - targetHours - 15 min
     * reminderTime = suggestedBedtime - 30 min
     * Returns int[4]: { bedtimeHour, bedtimeMin, reminderHour, reminderMin }
     */
    public static int[] computeBedtimeClock(double targetHours, int wakeHour, int wakeMinute) {
        double safeHours = targetHours;
        if (Double.isNaN(safeHours) || Double.isInfinite(safeHours) || safeHours < 4.0) safeHours = 8.0;
        if (safeHours > 12.0) safeHours = 12.0;

        int safeWakeH = sanitizeHour(wakeHour);
        int safeWakeM = sanitizeMinute(wakeMinute);

        int wakeTotal = safeWakeH * 60 + safeWakeM;
        int sleepMins = (int) Math.round(safeHours * 60.0);
        int bedtimeTotal = (((wakeTotal - sleepMins - 15) % 1440) + 1440) % 1440;
        int reminderTotal = (((bedtimeTotal - 30) % 1440) + 1440) % 1440;

        return new int[]{
                bedtimeTotal / 60,
                bedtimeTotal % 60,
                reminderTotal / 60,
                reminderTotal % 60
        };
    }

    public static long computeNextBedtimeReminderMs(JSONObject config, long nowMs) {
        if (config == null || !config.optBoolean("enabled", false)) return 0L;
        double targetHours = config.optDouble("targetHours", 8.0);
        int wakeHour = config.optInt("wakeHour", 6);
        int wakeMinute = config.optInt("wakeMinute", 30);
        List<Integer> days = parseDays(config.optJSONArray("days"));
        int[] clock = computeBedtimeClock(targetHours, wakeHour, wakeMinute);
        return computeNextAlarmTriggerMs(clock[2], clock[3], days, 0, nowMs);
    }

    // ===== Alarms CRUD =====

    public static synchronized JSONArray getAlarms(Context ctx) {
        String raw = prefs(ctx).getString(KEY_ALARMS_JSON, "[]");
        JSONArray result = new JSONArray();
        try {
            JSONArray parsed = new JSONArray(raw);
            for (int i = 0; i < parsed.length() && result.length() < MAX_ALARMS; i++) {
                JSONObject obj = parsed.optJSONObject(i);
                if (obj != null && !obj.optBoolean("isTest", false)) {
                    result.put(normalizeAlarm(obj));
                }
            }
        } catch (JSONException ignored) {}
        return result;
    }

    public static synchronized void saveAlarms(Context ctx, JSONArray alarms) {
        JSONArray clean = new JSONArray();
        if (alarms != null) {
            for (int i = 0; i < alarms.length() && clean.length() < MAX_ALARMS; i++) {
                JSONObject obj = alarms.optJSONObject(i);
                if (obj != null && !obj.optBoolean("isTest", false)) {
                    clean.put(normalizeAlarm(obj));
                }
            }
        }
        prefs(ctx).edit().putString(KEY_ALARMS_JSON, clean.toString()).apply();
    }

    public static synchronized JSONObject getAlarmById(Context ctx, String id) {
        if (id == null || id.trim().isEmpty()) return null;
        JSONArray list = getAlarms(ctx);
        for (int i = 0; i < list.length(); i++) {
            JSONObject obj = list.optJSONObject(i);
            if (obj != null && id.equals(obj.optString("id", ""))) {
                return obj;
            }
        }
        return null;
    }

    public static synchronized JSONObject upsertAlarm(Context ctx, JSONObject alarm) {
        JSONObject normalized = normalizeAlarm(alarm);
        if (normalized.optBoolean("isTest", false)) {
            return normalized;
        }
        String targetId = normalized.optString("id", "");
        JSONArray list = getAlarms(ctx);
        JSONArray updated = new JSONArray();
        boolean replaced = false;

        for (int i = 0; i < list.length(); i++) {
            JSONObject existing = list.optJSONObject(i);
            if (existing == null) continue;
            if (targetId.equals(existing.optString("id", ""))) {
                updated.put(normalized);
                replaced = true;
            } else {
                updated.put(existing);
            }
        }

        if (!replaced) {
            if (updated.length() >= MAX_ALARMS) {
                return null; // Max 10 alarms reached
            }
            updated.put(normalized);
        }

        saveAlarms(ctx, updated);
        return normalized;
    }

    public static synchronized boolean removeAlarm(Context ctx, String id) {
        if (id == null || id.trim().isEmpty()) return false;
        JSONArray list = getAlarms(ctx);
        JSONArray updated = new JSONArray();
        boolean removed = false;
        for (int i = 0; i < list.length(); i++) {
            JSONObject existing = list.optJSONObject(i);
            if (existing == null) continue;
            if (id.equals(existing.optString("id", ""))) {
                removed = true;
            } else {
                updated.put(existing);
            }
        }
        if (removed) {
            saveAlarms(ctx, updated);
        }
        return removed;
    }

    public static synchronized void clearAllAlarms(Context ctx) {
        prefs(ctx).edit().putString(KEY_ALARMS_JSON, "[]").apply();
    }

    // ===== Bedtime Reminder Storage =====

    public static synchronized JSONObject getBedtimeReminder(Context ctx) {
        String raw = prefs(ctx).getString(KEY_BEDTIME_JSON, "");
        JSONObject def = defaultBedtimeReminder();
        if (raw == null || raw.trim().isEmpty()) {
            return def;
        }
        try {
            return normalizeBedtimeReminder(new JSONObject(raw));
        } catch (JSONException e) {
            return def;
        }
    }

    public static JSONObject defaultBedtimeReminder() {
        JSONObject obj = new JSONObject();
        try {
            obj.put("enabled", false);
            obj.put("targetHours", 8.0);
            obj.put("wakeHour", 6);
            obj.put("wakeMinute", 30);
            JSONArray days = new JSONArray();
            for (int d = 1; d <= 7; d++) days.put(d);
            obj.put("days", days);
            obj.put("nextTriggerMs", 0L);
        } catch (JSONException ignored) {}
        return obj;
    }

    public static JSONObject normalizeBedtimeReminder(JSONObject input) {
        JSONObject out = new JSONObject();
        try {
            boolean enabled = input != null && input.optBoolean("enabled", false);
            double targetHours = input != null ? input.optDouble("targetHours", 8.0) : 8.0;
            if (Double.isNaN(targetHours) || Double.isInfinite(targetHours) || targetHours < 4.0) {
                targetHours = 8.0;
            }
            if (targetHours > 12.0) targetHours = 12.0;
            // Round to nearest 0.5h
            targetHours = Math.round(targetHours * 2.0) / 2.0;

            int wakeHour = sanitizeHour(input != null ? input.optInt("wakeHour", 6) : 6);
            int wakeMinute = sanitizeMinute(input != null ? input.optInt("wakeMinute", 30) : 30);
            List<Integer> days = parseDays(input != null ? input.optJSONArray("days") : null);
            if (days.isEmpty()) {
                for (int d = 1; d <= 7; d++) days.add(d);
            }
            long nextTriggerMs = input != null ? Math.max(0L, input.optLong("nextTriggerMs", 0L)) : 0L;

            out.put("enabled", enabled);
            out.put("targetHours", targetHours);
            out.put("wakeHour", wakeHour);
            out.put("wakeMinute", wakeMinute);
            out.put("days", daysToJsonArray(days));
            out.put("nextTriggerMs", nextTriggerMs);
        } catch (JSONException ignored) {}
        return out;
    }

    public static synchronized JSONObject saveBedtimeReminder(Context ctx, JSONObject config) {
        JSONObject normalized = normalizeBedtimeReminder(config);
        prefs(ctx).edit().putString(KEY_BEDTIME_JSON, normalized.toString()).apply();
        return normalized;
    }

    // ===== Pending Wake Dismissal (for Sleep Now auto-wake when app was closed) =====

    public static synchronized void setPendingWakeDismissal(Context ctx, long dismissalTs, String alarmId) {
        if (dismissalTs <= 0L) return;
        prefs(ctx).edit()
                .putLong(KEY_PENDING_WAKE_TS, dismissalTs)
                .putString(KEY_PENDING_WAKE_ALARM_ID, alarmId != null ? alarmId : "")
                .apply();
    }

    public static synchronized long getPendingWakeDismissalTs(Context ctx) {
        return prefs(ctx).getLong(KEY_PENDING_WAKE_TS, 0L);
    }

    public static synchronized String getPendingWakeDismissalAlarmId(Context ctx) {
        return prefs(ctx).getString(KEY_PENDING_WAKE_ALARM_ID, "");
    }

    public static synchronized JSONObject consumePendingWakeDismissal(Context ctx) {
        SharedPreferences p = prefs(ctx);
        long ts = p.getLong(KEY_PENDING_WAKE_TS, 0L);
        String alarmId = p.getString(KEY_PENDING_WAKE_ALARM_ID, "");
        if (ts > 0L) {
            p.edit()
                    .remove(KEY_PENDING_WAKE_TS)
                    .remove(KEY_PENDING_WAKE_ALARM_ID)
                    .apply();
        }
        JSONObject out = new JSONObject();
        try {
            out.put("pendingWakeDismissalTs", ts);
            out.put("alarmId", alarmId);
        } catch (JSONException ignored) {}
        return out;
    }

    // ===== Active Ringing Alarm State =====

    public static synchronized void setActiveRingingAlarm(Context ctx, JSONObject alarm) {
        if (alarm == null) {
            prefs(ctx).edit().remove(KEY_ACTIVE_RINGING_JSON).apply();
        } else {
            prefs(ctx).edit().putString(KEY_ACTIVE_RINGING_JSON, alarm.toString()).apply();
        }
    }

    public static synchronized JSONObject getActiveRingingAlarm(Context ctx) {
        String raw = prefs(ctx).getString(KEY_ACTIVE_RINGING_JSON, "");
        if (raw == null || raw.isEmpty()) return null;
        try {
            return new JSONObject(raw);
        } catch (JSONException e) {
            return null;
        }
    }
}
