package com.studyflow.app;

import android.Manifest;
import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;

import androidx.core.content.ContextCompat;

/**
 * Handles Asia/Kolkata midnight rollovers, date/time changes, and device reboots.
 * Keeps daily totals and baselines aligned across app, notification, and widget.
 */
public class StepMidnightReceiver extends BroadcastReceiver {

    public static final String ACTION_MIDNIGHT_ROLLOVER = "com.studyflow.app.STEP_MIDNIGHT_ROLLOVER";
    private static final int MIDNIGHT_ALARM_REQUEST_CODE = 44091;

    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null || intent == null) return;
        String action = intent.getAction();

        // Roll over day if needed (Asia/Kolkata)
        StepStore.checkAndHandleMidnightRollover(context);

        boolean enabled = StepStore.isCounterEnabled(context);

        if (Intent.ACTION_BOOT_COMPLETED.equals(action)) {
            if (enabled && hasActivityPermission(context)) {
                try {
                    Intent serviceIntent = new Intent(context, StepForegroundService.class);
                    ContextCompat.startForegroundService(context, serviceIntent);
                } catch (Exception ignored) {
                    // Android 12+ background start restrictions may block on some OEMs;
                    // service will resume on next app open without crashing.
                }
            }
        } else if (enabled && StepForegroundService.isServiceRunning()) {
            // Refresh live notification for the new day (0 steps at midnight)
            try {
                StepForegroundService.refreshNotification(context);
            } catch (Exception ignored) {}
        }

        // Always update widgets and notify open app
        StepWidgetProvider.updateAllWidgets(context);
        StepForegroundService.broadcastStepUpdate(context);

        // Schedule next midnight rollover
        scheduleNextMidnight(context);
    }

    private static boolean hasActivityPermission(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            return true;
        }
        return ContextCompat.checkSelfPermission(context, Manifest.permission.ACTIVITY_RECOGNITION)
                == PackageManager.PERMISSION_GRANTED;
    }

    public static void scheduleNextMidnight(Context context) {
        if (context == null) return;
        try {
            AlarmManager alarmManager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (alarmManager == null) return;

            Intent intent = new Intent(context.getApplicationContext(), StepMidnightReceiver.class);
            intent.setAction(ACTION_MIDNIGHT_ROLLOVER);

            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                flags |= PendingIntent.FLAG_IMMUTABLE;
            }
            PendingIntent pendingIntent = PendingIntent.getBroadcast(
                    context.getApplicationContext(),
                    MIDNIGHT_ALARM_REQUEST_CODE,
                    intent,
                    flags
            );

            long triggerAtMillis = StepStore.getNextMidnightISTMillis();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, pendingIntent);
            } else {
                alarmManager.set(AlarmManager.RTC_WAKEUP, triggerAtMillis, pendingIntent);
            }
        } catch (Exception ignored) {}
    }
}
