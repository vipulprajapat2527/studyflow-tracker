package com.studyflow.app;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Build;
import android.os.IBinder;

import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

import java.text.NumberFormat;
import java.util.Locale;

/**
 * Foreground service that listens to the hardware step sensor and writes
 * exclusively into StepStore (single source of truth).
 * Strictly honors StepStore.isCounterEnabled(): never counts or updates when OFF.
 */
public class StepForegroundService extends Service implements SensorEventListener {

    public static final String CHANNEL_ID = "StepTrackerChannel";
    public static final int NOTIFICATION_ID = 1001;
    public static final String ACTION_STEP_UPDATE = "com.studyflow.app.ACTION_STEP_UPDATE";

    private static volatile boolean sServiceRunning = false;

    private SensorManager sensorManager;
    private Sensor activeSensor;
    private boolean isListenerRegistered = false;

    public static boolean isServiceRunning() {
        return sServiceRunning;
    }

    public static void broadcastStepUpdate(Context context) {
        if (context == null) return;
        try {
            Intent updateIntent = new Intent(ACTION_STEP_UPDATE);
            updateIntent.setPackage(context.getPackageName());
            context.sendBroadcast(updateIntent);
        } catch (Exception ignored) {}
    }

    public static void cancelNotification(Context context) {
        if (context == null) return;
        try {
            NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (manager != null) {
                manager.cancel(NOTIFICATION_ID);
                // Also cancel legacy notification ID 1 if it was ever active
                manager.cancel(1);
            }
        } catch (Exception ignored) {}
    }

    public static void refreshNotification(Context context) {
        if (context == null) return;
        if (!StepStore.isCounterEnabled(context) || !sServiceRunning) {
            return;
        }
        try {
            ensureNotificationChannel(context);
            NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (manager != null) {
                manager.notify(NOTIFICATION_ID, buildNotification(context));
            }
        } catch (Exception ignored) {}
    }

    private static void ensureNotificationChannel(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (manager != null) {
                NotificationChannel channel = new NotificationChannel(
                        CHANNEL_ID,
                        "Step Tracker",
                        NotificationManager.IMPORTANCE_LOW
                );
                channel.setDescription("Live daily step counter");
                channel.setShowBadge(false);
                manager.createNotificationChannel(channel);
            }
        }
    }

    public static Notification buildNotification(Context context) {
        StepStore.checkAndHandleMidnightRollover(context);
        int todaySteps = StepStore.getTodaySteps(context);
        int goal = StepStore.getGoal(context);
        float heightCm = StepStore.getHeightCm(context);

        int pct = goal > 0 ? Math.round((todaySteps * 100f) / goal) : 0;
        double distKm = StepStore.computeDistanceKm(todaySteps, heightCm);

        NumberFormat nf = NumberFormat.getInstance(Locale.US);
        String title = nf.format(todaySteps) + " / " + nf.format(goal) + " steps";
        String body = String.format(Locale.US, "%d%% of goal · %.1f km", pct, distKm);

        Intent launchIntent = new Intent(context, MainActivity.class);
        launchIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            piFlags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent contentIntent = PendingIntent.getActivity(context, 0, launchIntent, piFlags);

        return new NotificationCompat.Builder(context, CHANNEL_ID)
                .setContentTitle(title)
                .setContentText(body)
                .setSmallIcon(android.R.drawable.ic_menu_directions)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setSilent(true)
                .setContentIntent(contentIntent)
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .build();
    }

    private boolean hasActivityPermission() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            return true;
        }
        return ContextCompat.checkSelfPermission(this, Manifest.permission.ACTIVITY_RECOGNITION)
                == PackageManager.PERMISSION_GRANTED;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        sensorManager = (SensorManager) getSystemService(Context.SENSOR_SERVICE);
        if (sensorManager != null) {
            activeSensor = sensorManager.getDefaultSensor(Sensor.TYPE_STEP_COUNTER);
            if (activeSensor != null) {
                StepStore.setSensorType(this, "TYPE_STEP_COUNTER");
            } else {
                activeSensor = sensorManager.getDefaultSensor(Sensor.TYPE_STEP_DETECTOR);
                if (activeSensor != null) {
                    StepStore.setSensorType(this, "TYPE_STEP_DETECTOR");
                } else {
                    StepStore.setSensorType(this, "NONE");
                }
            }
        }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        // Guard: if counter was switched OFF, never stay alive or register sensors
        if (!StepStore.isCounterEnabled(this) || !hasActivityPermission()) {
            if (!hasActivityPermission()) {
                StepStore.setCounterEnabled(this, false);
            }
            unregisterStepSensor();
            sServiceRunning = false;
            stopForegroundAndClear();
            StepWidgetProvider.updateAllWidgets(this);
            broadcastStepUpdate(this);
            stopSelf();
            return START_NOT_STICKY;
        }

        StepStore.checkAndHandleMidnightRollover(this);
        ensureNotificationChannel(this);
        Notification notification = buildNotification(this);

        try {
            if (Build.VERSION.SDK_INT >= 34) {
                startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_HEALTH);
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_NONE);
            } else {
                startForeground(NOTIFICATION_ID, notification);
            }
        } catch (Exception e) {
            // Do not crash if foreground start is denied by system/permission
            StepStore.setCounterEnabled(this, false);
            unregisterStepSensor();
            sServiceRunning = false;
            cancelNotification(this);
            StepWidgetProvider.updateAllWidgets(this);
            broadcastStepUpdate(this);
            stopSelf();
            return START_NOT_STICKY;
        }

        sServiceRunning = true;
        registerStepSensor();
        StepMidnightReceiver.scheduleNextMidnight(this);
        StepWidgetProvider.updateAllWidgets(this);
        broadcastStepUpdate(this);

        return START_STICKY;
    }

    private void registerStepSensor() {
        if (isListenerRegistered || sensorManager == null || activeSensor == null) {
            return;
        }
        try {
            boolean ok = sensorManager.registerListener(this, activeSensor, SensorManager.SENSOR_DELAY_NORMAL);
            isListenerRegistered = ok;
        } catch (SecurityException ignored) {
            isListenerRegistered = false;
        }
    }

    private void unregisterStepSensor() {
        if (sensorManager != null) {
            try {
                sensorManager.unregisterListener(this);
            } catch (Exception ignored) {}
        }
        isListenerRegistered = false;
    }

    private void stopForegroundAndClear() {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                stopForeground(STOP_FOREGROUND_REMOVE);
            } else {
                stopForeground(true);
            }
        } catch (Exception ignored) {}
        cancelNotification(this);
    }

    @Override
    public void onDestroy() {
        unregisterStepSensor();
        sServiceRunning = false;
        stopForegroundAndClear();
        StepWidgetProvider.updateAllWidgets(this);
        broadcastStepUpdate(this);
        super.onDestroy();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public void onSensorChanged(SensorEvent event) {
        if (event == null || event.sensor == null || event.values == null || event.values.length == 0) {
            return;
        }
        // Double-guard: if counter is OFF, immediately stop and never update steps/widget
        if (!StepStore.isCounterEnabled(this)) {
            unregisterStepSensor();
            sServiceRunning = false;
            stopForegroundAndClear();
            StepWidgetProvider.updateAllWidgets(this);
            stopSelf();
            return;
        }

        int sensorType = event.sensor.getType();
        if (sensorType != Sensor.TYPE_STEP_COUNTER && sensorType != Sensor.TYPE_STEP_DETECTOR) {
            return;
        }

        StepStore.recordSensorEvent(this, sensorType, event.values[0]);

        // Refresh notification, widget, and notify open app
        refreshNotification(this);
        StepWidgetProvider.updateAllWidgets(this);
        broadcastStepUpdate(this);
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) {
        // No-op
    }
}
