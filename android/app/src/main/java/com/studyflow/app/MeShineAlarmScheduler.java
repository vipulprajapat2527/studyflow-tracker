package com.studyflow.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Exact alarm scheduler for MeShine Sleep Alarms and Bedtime Reminders.
 * Uses AlarmManager.setAlarmClock() for alarms (exact, survives Doze, shows system alarm icon).
 * Request code ranges (50000..69999) are completely disjoint from Step Tracker (44091).
 */
public final class MeShineAlarmScheduler {

    private static final int REQ_MAIN_BASE = 50000;
    private static final int REQ_SNOOZE_BASE = 60000;
    private static final int REQ_SLOT_MOD = 9900;
    public static final int REQ_SHOW_APP = 69980;
    public static final int REQ_BEDTIME = 69990;
    public static final int REQ_TEST_ALARM = 69999;

    private MeShineAlarmScheduler() {}

    public static boolean canScheduleExact(Context ctx) {
        if (ctx == null) return false;
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            return am.canScheduleExactAlarms();
        }
        return true;
    }

    private static int slotForId(String id) {
        if (id == null) return 0;
        int hash = id.hashCode();
        if (hash == Integer.MIN_VALUE) hash = 0;
        return Math.abs(hash) % REQ_SLOT_MOD;
    }

    public static int mainRequestCode(String id, boolean isTest) {
        if (isTest) return REQ_TEST_ALARM;
        return REQ_MAIN_BASE + slotForId(id);
    }

    public static int snoozeRequestCode(String id, boolean isTest) {
        if (isTest) return REQ_TEST_ALARM - 1;
        return REQ_SNOOZE_BASE + slotForId(id);
    }

    private static PendingIntent buildShowAppIntent(Context ctx) {
        Intent showIntent = new Intent(ctx, MainActivity.class);
        showIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(
                ctx,
                REQ_SHOW_APP,
                showIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    private static PendingIntent buildAlarmPendingIntent(
            Context ctx,
            String alarmId,
            JSONObject alarmJson,
            boolean isSnooze,
            boolean isTest,
            int flags
    ) {
        Intent intent = new Intent(ctx, MeShineAlarmReceiver.class);
        intent.setAction(MeShineAlarmReceiver.ACTION_ALARM_RING);
        intent.putExtra(MeShineAlarmReceiver.EXTRA_ALARM_ID, alarmId);
        intent.putExtra(MeShineAlarmReceiver.EXTRA_IS_SNOOZE, isSnooze);
        intent.putExtra(MeShineAlarmReceiver.EXTRA_IS_TEST, isTest);
        if (alarmJson != null) {
            intent.putExtra(MeShineAlarmReceiver.EXTRA_ALARM_JSON, alarmJson.toString());
        }
        int reqCode = isSnooze ? snoozeRequestCode(alarmId, isTest) : mainRequestCode(alarmId, isTest);
        return PendingIntent.getBroadcast(ctx, reqCode, intent, flags);
    }

    /**
     * Schedules an exact alarm via AlarmManager.setAlarmClock().
     * Returns trigger timestamp in epoch ms, 0 if disabled, or -1 if exact alarm permission is missing.
     */
    public static long scheduleAlarm(Context ctx, JSONObject alarm) {
        if (ctx == null || alarm == null) return 0L;

        String id = alarm.optString("id", "");
        boolean isTest = alarm.optBoolean("isTest", false);
        boolean enabled = alarm.optBoolean("enabled", true);

        if (!enabled && !isTest) {
            cancelAlarm(ctx, id, false);
            try {
                alarm.put("nextTriggerMs", 0L);
            } catch (JSONException ignored) {}
            MeShineAlarmStore.upsertAlarm(ctx, alarm);
            return 0L;
        }

        if (!canScheduleExact(ctx)) {
            return -1L;
        }

        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return -1L;

        long nowMs = System.currentTimeMillis();
        long triggerMs;
        if (isTest) {
            long customTs = alarm.optLong("triggerAtMs", 0L);
            triggerMs = customTs > nowMs + 5000L ? customTs : (nowMs + 60_000L);
        } else {
            triggerMs = MeShineAlarmStore.computeNextAlarmTriggerMs(alarm, nowMs);
        }

        try {
            alarm.put("nextTriggerMs", triggerMs);
        } catch (JSONException ignored) {}

        if (!isTest) {
            MeShineAlarmStore.upsertAlarm(ctx, alarm);
        }

        PendingIntent opIntent = buildAlarmPendingIntent(
                ctx,
                id,
                alarm,
                false,
                isTest,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        try {
            AlarmManager.AlarmClockInfo clockInfo = new AlarmManager.AlarmClockInfo(triggerMs, buildShowAppIntent(ctx));
            am.setAlarmClock(clockInfo, opIntent);
            return triggerMs;
        } catch (SecurityException se) {
            return -1L;
        } catch (Exception e) {
            return -1L;
        }
    }

    /**
     * Schedules an exact snooze trigger snoozeMin minutes from now.
     */
    public static long scheduleSnooze(Context ctx, JSONObject alarm, int snoozeMin) {
        if (ctx == null || alarm == null || snoozeMin <= 0) return 0L;
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return 0L;

        String id = alarm.optString("id", "snooze");
        boolean isTest = alarm.optBoolean("isTest", false);
        long triggerMs = System.currentTimeMillis() + (snoozeMin * 60_000L);

        PendingIntent opIntent = buildAlarmPendingIntent(
                ctx,
                id,
                alarm,
                true,
                isTest,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        try {
            if (canScheduleExact(ctx)) {
                AlarmManager.AlarmClockInfo clockInfo = new AlarmManager.AlarmClockInfo(triggerMs, buildShowAppIntent(ctx));
                am.setAlarmClock(clockInfo, opIntent);
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerMs, opIntent);
            } else {
                am.set(AlarmManager.RTC_WAKEUP, triggerMs, opIntent);
            }
            return triggerMs;
        } catch (Exception e) {
            return 0L;
        }
    }

    /**
     * Cancels both main and snooze PendingIntents for an alarm ID (prevents ghost alarms).
     */
    public static void cancelAlarm(Context ctx, String id, boolean isTest) {
        if (ctx == null || id == null || id.isEmpty()) return;
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;

        int flags = PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE;

        PendingIntent mainPi = buildAlarmPendingIntent(ctx, id, null, false, isTest, flags);
        if (mainPi != null) {
            am.cancel(mainPi);
            mainPi.cancel();
        }

        PendingIntent snoozePi = buildAlarmPendingIntent(ctx, id, null, true, isTest, flags);
        if (snoozePi != null) {
            am.cancel(snoozePi);
            snoozePi.cancel();
        }
    }

    public static void cancelAll(Context ctx) {
        if (ctx == null) return;
        JSONArray list = MeShineAlarmStore.getAlarms(ctx);
        for (int i = 0; i < list.length(); i++) {
            JSONObject obj = list.optJSONObject(i);
            if (obj != null) {
                cancelAlarm(ctx, obj.optString("id", ""), false);
            }
        }
        cancelAlarm(ctx, "test_alarm", true);
        MeShineAlarmStore.clearAllAlarms(ctx);
    }

    // ===== Bedtime Reminder Scheduling =====

    private static PendingIntent buildBedtimePendingIntent(Context ctx, int flags) {
        Intent intent = new Intent(ctx, MeShineAlarmReceiver.class);
        intent.setAction(MeShineAlarmReceiver.ACTION_BEDTIME_REMINDER);
        return PendingIntent.getBroadcast(ctx, REQ_BEDTIME, intent, flags);
    }

    public static long scheduleBedtimeReminder(Context ctx, JSONObject config) {
        if (ctx == null) return 0L;
        cancelBedtimePendingIntent(ctx);

        JSONObject normalized = MeShineAlarmStore.normalizeBedtimeReminder(config);
        boolean enabled = normalized.optBoolean("enabled", false);

        if (!enabled) {
            try {
                normalized.put("nextTriggerMs", 0L);
            } catch (JSONException ignored) {}
            MeShineAlarmStore.saveBedtimeReminder(ctx, normalized);
            return 0L;
        }

        long triggerMs = MeShineAlarmStore.computeNextBedtimeReminderMs(normalized, System.currentTimeMillis());
        try {
            normalized.put("nextTriggerMs", triggerMs);
        } catch (JSONException ignored) {}
        MeShineAlarmStore.saveBedtimeReminder(ctx, normalized);

        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null || triggerMs <= 0L) return triggerMs;

        PendingIntent pi = buildBedtimePendingIntent(
                ctx,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        try {
            if (canScheduleExact(ctx)) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerMs, pi);
                } else {
                    am.setExact(AlarmManager.RTC_WAKEUP, triggerMs, pi);
                }
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerMs, pi);
            } else {
                am.set(AlarmManager.RTC_WAKEUP, triggerMs, pi);
            }
        } catch (Exception ignored) {}

        return triggerMs;
    }

    private static void cancelBedtimePendingIntent(Context ctx) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        PendingIntent pi = buildBedtimePendingIntent(
                ctx,
                PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE
        );
        if (pi != null) {
            am.cancel(pi);
            pi.cancel();
        }
    }

    public static void cancelBedtimeReminder(Context ctx) {
        if (ctx == null) return;
        cancelBedtimePendingIntent(ctx);
        JSONObject current = MeShineAlarmStore.getBedtimeReminder(ctx);
        try {
            current.put("enabled", false);
            current.put("nextTriggerMs", 0L);
        } catch (JSONException ignored) {}
        MeShineAlarmStore.saveBedtimeReminder(ctx, current);
    }

    // ===== Reschedule All (Boot, Package Replace, Time/Timezone Change) =====

    public static void rescheduleAll(Context ctx) {
        if (ctx == null) return;
        JSONArray list = MeShineAlarmStore.getAlarms(ctx);
        for (int i = 0; i < list.length(); i++) {
            JSONObject alarm = list.optJSONObject(i);
            if (alarm == null) continue;
            if (alarm.optBoolean("enabled", false)) {
                scheduleAlarm(ctx, alarm);
            } else {
                cancelAlarm(ctx, alarm.optString("id", ""), false);
            }
        }

        JSONObject bedtime = MeShineAlarmStore.getBedtimeReminder(ctx);
        if (bedtime.optBoolean("enabled", false)) {
            scheduleBedtimeReminder(ctx, bedtime);
        } else {
            cancelBedtimePendingIntent(ctx);
        }
    }
}
