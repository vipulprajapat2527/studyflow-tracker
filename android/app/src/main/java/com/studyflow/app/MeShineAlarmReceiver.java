package com.studyflow.app;

import android.app.Notification;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Handles exact alarm triggers, notification Dismiss/Snooze actions, bedtime reminders,
 * and rescheduling on BOOT_COMPLETED, MY_PACKAGE_REPLACED, TIME_SET, and TIMEZONE_CHANGED.
 */
public class MeShineAlarmReceiver extends BroadcastReceiver {

    public static final String ACTION_ALARM_RING = "com.studyflow.app.ACTION_MESHINE_ALARM_RING";
    public static final String ACTION_ALARM_DISMISS = "com.studyflow.app.ACTION_MESHINE_ALARM_DISMISS";
    public static final String ACTION_ALARM_SNOOZE = "com.studyflow.app.ACTION_MESHINE_ALARM_SNOOZE";
    public static final String ACTION_BEDTIME_REMINDER = "com.studyflow.app.ACTION_MESHINE_BEDTIME_REMINDER";

    public static final String EXTRA_ALARM_ID = "alarm_id";
    public static final String EXTRA_ALARM_JSON = "alarm_json";
    public static final String EXTRA_IS_SNOOZE = "is_snooze";
    public static final String EXTRA_IS_TEST = "is_test";

    private static final int REQ_BEDTIME_TAP = 69975;

    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null || intent == null) return;
        String action = intent.getAction();
        if (action == null) return;

        if (Intent.ACTION_BOOT_COMPLETED.equals(action)
                || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)
                || Intent.ACTION_TIME_CHANGED.equals(action)
                || Intent.ACTION_TIMEZONE_CHANGED.equals(action)) {
            MeShineAlarmScheduler.rescheduleAll(context);
            return;
        }

        if (ACTION_ALARM_RING.equals(action)) {
            handleAlarmRing(context, intent);
            return;
        }

        if (ACTION_ALARM_DISMISS.equals(action)) {
            String alarmId = intent.getStringExtra(EXTRA_ALARM_ID);
            boolean isTest = intent.getBooleanExtra(EXTRA_IS_TEST, false);
            try {
                Intent svc = new Intent(context, MeShineAlarmService.class);
                svc.setAction(MeShineAlarmService.ACTION_DISMISS);
                svc.putExtra(EXTRA_ALARM_ID, alarmId);
                svc.putExtra(EXTRA_IS_TEST, isTest);
                context.startService(svc);
            } catch (Exception e) {
                MeShineAlarmService.performDismissSideEffects(context, alarmId, isTest);
            }
            return;
        }

        if (ACTION_ALARM_SNOOZE.equals(action)) {
            String alarmId = intent.getStringExtra(EXTRA_ALARM_ID);
            int snoozeMin = intent.getIntExtra(MeShineAlarmService.EXTRA_SNOOZE_MIN, 5);
            String alarmJsonStr = intent.getStringExtra(EXTRA_ALARM_JSON);
            try {
                Intent svc = new Intent(context, MeShineAlarmService.class);
                svc.setAction(MeShineAlarmService.ACTION_SNOOZE);
                svc.putExtra(EXTRA_ALARM_ID, alarmId);
                svc.putExtra(MeShineAlarmService.EXTRA_SNOOZE_MIN, snoozeMin);
                if (alarmJsonStr != null) svc.putExtra(EXTRA_ALARM_JSON, alarmJsonStr);
                context.startService(svc);
            } catch (Exception e) {
                JSONObject alarm = null;
                if (alarmJsonStr != null) {
                    try {
                        alarm = new JSONObject(alarmJsonStr);
                    } catch (JSONException ignored) {}
                }
                if (alarm == null) alarm = MeShineAlarmStore.getActiveRingingAlarm(context);
                MeShineAlarmService.performSnoozeSideEffects(context, alarm, snoozeMin);
            }
            return;
        }

        if (ACTION_BEDTIME_REMINDER.equals(action)) {
            handleBedtimeReminder(context);
        }
    }

    private void handleAlarmRing(Context ctx, Intent intent) {
        String alarmId = intent.getStringExtra(EXTRA_ALARM_ID);
        boolean isSnooze = intent.getBooleanExtra(EXTRA_IS_SNOOZE, false);
        boolean isTest = intent.getBooleanExtra(EXTRA_IS_TEST, false);
        String extraJson = intent.getStringExtra(EXTRA_ALARM_JSON);

        JSONObject alarm = null;
        if (isTest) {
            if (extraJson != null && !extraJson.isEmpty()) {
                try {
                    alarm = new JSONObject(extraJson);
                } catch (JSONException ignored) {}
            }
            if (alarm == null) {
                alarm = new JSONObject();
                try {
                    alarm.put("id", alarmId != null ? alarmId : "test_alarm");
                    alarm.put("hour", 0);
                    alarm.put("minute", 0);
                    alarm.put("label", "Test Alarm");
                    alarm.put("snoozeMin", 5);
                    alarm.put("vibrate", true);
                    alarm.put("gradualVolume", true);
                    alarm.put("isTest", true);
                } catch (JSONException ignored) {}
            }
        } else {
            // Verify against native store (prevents ghost alarms after delete or toggle-off)
            alarm = MeShineAlarmStore.getAlarmById(ctx, alarmId);
            if (alarm == null) {
                return;
            }
            if (!isSnooze && !alarm.optBoolean("enabled", false)) {
                return;
            }

            if (!isSnooze) {
                JSONArray days = alarm.optJSONArray("days");
                if (days != null && days.length() > 0) {
                    // Repeating alarm: immediately reschedule next occurrence
                    MeShineAlarmScheduler.scheduleAlarm(ctx, alarm);
                } else {
                    // One-shot alarm: mark disabled so it does not re-fire on reboot
                    try {
                        alarm.put("enabled", false);
                        alarm.put("nextTriggerMs", 0L);
                    } catch (JSONException ignored) {}
                    MeShineAlarmStore.upsertAlarm(ctx, alarm);

                    Intent changed = new Intent(MeShineAlarmService.ACTION_ALARM_EVENT);
                    changed.setPackage(ctx.getPackageName());
                    changed.putExtra(MeShineAlarmService.EXTRA_EVENT_TYPE, "changed");
                    ctx.sendBroadcast(changed);
                }
            }
        }

        Intent serviceIntent = new Intent(ctx, MeShineAlarmService.class);
        serviceIntent.setAction(MeShineAlarmService.ACTION_START_RING);
        serviceIntent.putExtra(EXTRA_ALARM_ID, alarm.optString("id", ""));
        serviceIntent.putExtra(EXTRA_ALARM_JSON, alarm.toString());
        serviceIntent.putExtra(EXTRA_IS_TEST, isTest);

        try {
            ContextCompat.startForegroundService(ctx, serviceIntent);
        } catch (Exception e) {
            // Fallback: post high-priority full-screen notification directly so user is still alerted
            MeShineAlarmStore.setActiveRingingAlarm(ctx, alarm);
            Notification notif = MeShineAlarmService.buildRingingNotification(ctx, alarm);
            MeShineAlarmService.postNotificationSafe(ctx, MeShineAlarmService.NOTIF_ID_RINGING, notif);
        }
    }

    private void handleBedtimeReminder(Context ctx) {
        JSONObject cfg = MeShineAlarmStore.getBedtimeReminder(ctx);
        if (cfg == null || !cfg.optBoolean("enabled", false)) {
            return;
        }

        MeShineAlarmService.ensureChannels(ctx);

        Intent openApp = new Intent(ctx, MainActivity.class);
        openApp.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent tapPi = PendingIntent.getActivity(
                ctx,
                REQ_BEDTIME_TAP,
                openApp,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Notification notif = new NotificationCompat.Builder(ctx, MeShineAlarmService.CHANNEL_BEDTIME)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle("Bedtime Reminder")
                .setContentText("Wind down, bedtime in 30 minutes")
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_REMINDER)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setAutoCancel(true)
                .setContentIntent(tapPi)
                .build();

        MeShineAlarmService.postNotificationSafe(ctx, MeShineAlarmService.NOTIF_ID_BEDTIME, notif);

        // Reschedule next bedtime reminder occurrence
        MeShineAlarmScheduler.scheduleBedtimeReminder(ctx, cfg);
    }
}
