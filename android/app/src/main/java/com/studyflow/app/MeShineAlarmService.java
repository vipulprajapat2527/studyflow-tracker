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
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.VibrationAttributes;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;

import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;
import androidx.core.content.ContextCompat;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.Locale;

/**
 * Foreground service (mediaPlayback) that plays the alarm sound on the ALARM stream,
 * handles optional gradual volume increase and vibration, shows the full-screen alarm
 * activity + notification fallback, and auto-stops after 5 minutes with a "Missed alarm" notification.
 */
public class MeShineAlarmService extends Service {

    public static final String CHANNEL_RINGING = "meshine_alarm_ringing";
    public static final String CHANNEL_MISSED = "meshine_alarm_missed";
    public static final String CHANNEL_BEDTIME = "meshine_bedtime_reminder";

    public static final int NOTIF_ID_RINGING = 71001;
    public static final int NOTIF_ID_MISSED_BASE = 72000;
    public static final int NOTIF_ID_BEDTIME = 73001;

    private static final int REQ_FULLSCREEN = 69970;
    private static final int REQ_DISMISS = 69971;
    private static final int REQ_SNOOZE = 69972;
    private static final int REQ_MISSED_TAP = 69973;

    public static final String ACTION_START_RING = "com.studyflow.app.MESHINE_ALARM_START_RING";
    public static final String ACTION_DISMISS = "com.studyflow.app.MESHINE_ALARM_SERVICE_DISMISS";
    public static final String ACTION_SNOOZE = "com.studyflow.app.MESHINE_ALARM_SERVICE_SNOOZE";
    public static final String ACTION_CLOSE_ACTIVITY = "com.studyflow.app.MESHINE_ALARM_CLOSE_ACTIVITY";
    public static final String ACTION_ALARM_EVENT = "com.studyflow.app.MESHINE_ALARM_EVENT";

    public static final String EXTRA_EVENT_TYPE = "event_type";
    public static final String EXTRA_DISMISSAL_TS = "dismissal_ts";
    public static final String EXTRA_SNOOZE_MIN = "snooze_min";
    public static final String EXTRA_NEXT_TRIGGER_MS = "next_trigger_ms";

    private static final long AUTO_STOP_MS = 5 * 60 * 1000L; // 5 minutes
    private static final long GRADUAL_DURATION_MS = 30_000L; // 30 seconds
    private static final long GRADUAL_STEP_MS = 500L;

    private MediaPlayer mediaPlayer;
    private Vibrator vibrator;
    private AudioManager audioManager;
    private AudioFocusRequest audioFocusRequest;
    private PowerManager.WakeLock wakeLock;
    private Handler handler;
    private Runnable autoStopRunnable;
    private Runnable volumeRampRunnable;
    private JSONObject currentAlarm;
    private boolean isStopping = false;

    @Override
    public void onCreate() {
        super.onCreate();
        handler = new Handler(Looper.getMainLooper());
        audioManager = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
        ensureChannels(this);
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        ensureChannels(this);

        if (intent == null) {
            stopSelf();
            return START_NOT_STICKY;
        }

        String action = intent.getAction();
        if (ACTION_DISMISS.equals(action)) {
            String alarmId = intent.getStringExtra(MeShineAlarmReceiver.EXTRA_ALARM_ID);
            boolean isTest = intent.getBooleanExtra(MeShineAlarmReceiver.EXTRA_IS_TEST, false);
            if ((alarmId == null || alarmId.isEmpty()) && currentAlarm != null) {
                alarmId = currentAlarm.optString("id", "");
                isTest = currentAlarm.optBoolean("isTest", false);
            }
            handleDismissInternal(alarmId, isTest);
            return START_NOT_STICKY;
        }

        if (ACTION_SNOOZE.equals(action)) {
            JSONObject alarm = parseAlarmFromIntentOrCurrent(intent);
            int snoozeMin = intent.getIntExtra(EXTRA_SNOOZE_MIN, -1);
            if (snoozeMin <= 0 && alarm != null) {
                snoozeMin = alarm.optInt("snoozeMin", 5);
            }
            handleSnoozeInternal(alarm, snoozeMin);
            return START_NOT_STICKY;
        }

        // Start ringing
        isStopping = false;
        JSONObject alarm = parseAlarmFromIntentOrCurrent(intent);
        if (alarm == null) {
            alarm = new JSONObject();
            try {
                alarm.put("id", intent.getStringExtra(MeShineAlarmReceiver.EXTRA_ALARM_ID));
                alarm.put("hour", 6);
                alarm.put("minute", 30);
                alarm.put("label", "Alarm");
                alarm.put("snoozeMin", 5);
                alarm.put("vibrate", true);
                alarm.put("gradualVolume", true);
            } catch (JSONException ignored) {}
        }

        // Stop any previous ringing playback before starting the new one
        stopAudioAndVibration();
        cancelTimers();

        currentAlarm = alarm;
        MeShineAlarmStore.setActiveRingingAlarm(this, alarm);

        Notification notif = buildRingingNotification(this, alarm);
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ServiceCompat.startForeground(
                        this,
                        NOTIF_ID_RINGING,
                        notif,
                        ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
                );
            } else {
                startForeground(NOTIF_ID_RINGING, notif);
            }
        } catch (Exception e) {
            // Fallback to posting notification directly if foreground promotion fails
            postNotificationSafe(this, NOTIF_ID_RINGING, notif);
        }

        acquireBoundedWakeLock();
        startAlarmAudio(alarm);
        if (alarm.optBoolean("vibrate", true)) {
            startVibration();
        }
        scheduleAutoStop(alarm);
        launchFullScreenActivity(alarm);

        return START_NOT_STICKY;
    }

    private JSONObject parseAlarmFromIntentOrCurrent(Intent intent) {
        if (intent != null) {
            String raw = intent.getStringExtra(MeShineAlarmReceiver.EXTRA_ALARM_JSON);
            if (raw != null && !raw.isEmpty()) {
                try {
                    return new JSONObject(raw);
                } catch (JSONException ignored) {}
            }
        }
        if (currentAlarm != null) return currentAlarm;
        return MeShineAlarmStore.getActiveRingingAlarm(this);
    }

    // ===== Audio Playback (ALARM stream + Optional Gradual Volume) =====

    private void startAlarmAudio(JSONObject alarm) {
        requestAlarmAudioFocus();

        String uriStr = alarm != null ? alarm.optString("ringtoneUri", "").trim() : "";
        boolean gradual = alarm == null || alarm.optBoolean("gradualVolume", true);

        Uri[] candidates = new Uri[]{
                !uriStr.isEmpty() ? Uri.parse(uriStr) : null,
                RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM),
                RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION),
                RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
        };

        AudioAttributes attrs = new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build();

        for (Uri uri : candidates) {
            if (uri == null) continue;
            MediaPlayer mp = null;
            try {
                mp = new MediaPlayer();
                mp.setAudioAttributes(attrs);
                mp.setDataSource(this, uri);
                mp.setLooping(true);
                mp.prepare();
                float startVol = gradual ? 0.08f : 1.0f;
                mp.setVolume(startVol, startVol);
                mp.start();
                mediaPlayer = mp;
                if (gradual) {
                    startGradualVolumeRamp();
                }
                return;
            } catch (Exception e) {
                if (mp != null) {
                    try {
                        mp.release();
                    } catch (Exception ignored) {}
                }
            }
        }
    }

    private void startGradualVolumeRamp() {
        if (handler == null || mediaPlayer == null) return;
        final long startMs = System.currentTimeMillis();
        volumeRampRunnable = new Runnable() {
            @Override
            public void run() {
                if (isStopping || mediaPlayer == null) return;
                long elapsed = System.currentTimeMillis() - startMs;
                float progress = Math.min(1.0f, Math.max(0.0f, (float) elapsed / (float) GRADUAL_DURATION_MS));
                float vol = 0.08f + (0.92f * progress);
                try {
                    mediaPlayer.setVolume(vol, vol);
                } catch (Exception ignored) {
                    return;
                }
                if (progress < 1.0f && handler != null) {
                    handler.postDelayed(this, GRADUAL_STEP_MS);
                }
            }
        };
        handler.postDelayed(volumeRampRunnable, GRADUAL_STEP_MS);
    }

    private void requestAlarmAudioFocus() {
        if (audioManager == null) return;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                AudioAttributes attrs = new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_ALARM)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build();
                audioFocusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
                        .setAudioAttributes(attrs)
                        .setAcceptsDelayedFocusGain(false)
                        .build();
                audioManager.requestAudioFocus(audioFocusRequest);
            } else {
                //noinspection deprecation
                audioManager.requestAudioFocus(null, AudioManager.STREAM_ALARM, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT);
            }
        } catch (Exception ignored) {}
    }

    private void abandonAlarmAudioFocus() {
        if (audioManager == null) return;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && audioFocusRequest != null) {
                audioManager.abandonAudioFocusRequest(audioFocusRequest);
                audioFocusRequest = null;
            } else {
                //noinspection deprecation
                audioManager.abandonAudioFocus(null);
            }
        } catch (Exception ignored) {}
    }

    // ===== Vibration =====

    private void startVibration() {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                VibratorManager vm = (VibratorManager) getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                if (vm != null) {
                    vibrator = vm.getDefaultVibrator();
                }
            } else {
                //noinspection deprecation
                vibrator = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
            }
            if (vibrator == null || !vibrator.hasVibrator()) return;

            long[] pattern = new long[]{0L, 800L, 600L};
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                VibrationEffect effect = VibrationEffect.createWaveform(pattern, 0);
                VibrationAttributes attrs = new VibrationAttributes.Builder()
                        .setUsage(VibrationAttributes.USAGE_ALARM)
                        .build();
                vibrator.vibrate(effect, attrs);
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                VibrationEffect effect = VibrationEffect.createWaveform(pattern, 0);
                AudioAttributes attrs = new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_ALARM)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build();
                //noinspection deprecation
                vibrator.vibrate(effect, attrs);
            } else {
                AudioAttributes attrs = new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_ALARM)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build();
                //noinspection deprecation
                vibrator.vibrate(pattern, 0, attrs);
            }
        } catch (Exception ignored) {}
    }

    // ===== Auto-stop after 5 minutes =====

    private void scheduleAutoStop(final JSONObject alarm) {
        if (handler == null) return;
        autoStopRunnable = new Runnable() {
            @Override
            public void run() {
                if (isStopping) return;
                isStopping = true;
                MeShineAlarmStore.setActiveRingingAlarm(MeShineAlarmService.this, null);
                broadcastCloseActivity(MeShineAlarmService.this);
                postMissedAlarmNotification(MeShineAlarmService.this, alarm);
                cleanupAndStop();
            }
        };
        handler.postDelayed(autoStopRunnable, AUTO_STOP_MS);
    }

    // ===== Dismiss & Snooze Handlers =====

    private void handleDismissInternal(String alarmId, boolean isTest) {
        isStopping = true;
        performDismissSideEffects(this, alarmId, isTest);
        cleanupAndStop();
    }

    private void handleSnoozeInternal(JSONObject alarm, int snoozeMin) {
        isStopping = true;
        performSnoozeSideEffects(this, alarm, snoozeMin);
        cleanupAndStop();
    }

    public static void performDismissSideEffects(Context ctx, String alarmId, boolean isTest) {
        if (ctx == null) return;
        long dismissalTs = System.currentTimeMillis();
        MeShineAlarmStore.setActiveRingingAlarm(ctx, null);
        MeShineAlarmStore.setPendingWakeDismissal(ctx, dismissalTs, alarmId);

        cancelRingingNotification(ctx);
        broadcastCloseActivity(ctx);

        Intent evt = new Intent(ACTION_ALARM_EVENT);
        evt.setPackage(ctx.getPackageName());
        evt.putExtra(EXTRA_EVENT_TYPE, "dismissed");
        evt.putExtra(MeShineAlarmReceiver.EXTRA_ALARM_ID, alarmId != null ? alarmId : "");
        evt.putExtra(EXTRA_DISMISSAL_TS, dismissalTs);
        evt.putExtra(MeShineAlarmReceiver.EXTRA_IS_TEST, isTest);
        ctx.sendBroadcast(evt);
    }

    public static void performSnoozeSideEffects(Context ctx, JSONObject alarm, int snoozeMin) {
        if (ctx == null) return;
        MeShineAlarmStore.setActiveRingingAlarm(ctx, null);
        cancelRingingNotification(ctx);
        broadcastCloseActivity(ctx);

        int safeSnooze = snoozeMin > 0 ? snoozeMin : 5;
        long nextTriggerMs = 0L;
        String alarmId = "";
        if (alarm != null) {
            alarmId = alarm.optString("id", "");
            nextTriggerMs = MeShineAlarmScheduler.scheduleSnooze(ctx, alarm, safeSnooze);
        }

        Intent evt = new Intent(ACTION_ALARM_EVENT);
        evt.setPackage(ctx.getPackageName());
        evt.putExtra(EXTRA_EVENT_TYPE, "snoozed");
        evt.putExtra(MeShineAlarmReceiver.EXTRA_ALARM_ID, alarmId);
        evt.putExtra(EXTRA_SNOOZE_MIN, safeSnooze);
        evt.putExtra(EXTRA_NEXT_TRIGGER_MS, nextTriggerMs);
        ctx.sendBroadcast(evt);
    }

    public static void broadcastCloseActivity(Context ctx) {
        if (ctx == null) return;
        Intent close = new Intent(ACTION_CLOSE_ACTIVITY);
        close.setPackage(ctx.getPackageName());
        ctx.sendBroadcast(close);
    }

    private void launchFullScreenActivity(JSONObject alarm) {
        try {
            Intent fullIntent = new Intent(this, MeShineAlarmActivity.class);
            fullIntent.setFlags(
                    Intent.FLAG_ACTIVITY_NEW_TASK
                            | Intent.FLAG_ACTIVITY_SINGLE_TOP
                            | Intent.FLAG_ACTIVITY_CLEAR_TOP
                            | Intent.FLAG_ACTIVITY_NO_USER_ACTION
            );
            if (alarm != null) {
                fullIntent.putExtra(MeShineAlarmReceiver.EXTRA_ALARM_JSON, alarm.toString());
            }
            startActivity(fullIntent);
        } catch (Exception ignored) {
            // Notification full-screen intent & action buttons serve as fallback
        }
    }

    // ===== Notifications =====

    public static void ensureChannels(Context ctx) {
        if (ctx == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        NotificationChannel ringChannel = new NotificationChannel(
                CHANNEL_RINGING,
                "MeShine Sleep Alarms",
                NotificationManager.IMPORTANCE_HIGH
        );
        ringChannel.setDescription("Full-screen wake-up alarms from MeShine Sleep Tracker");
        ringChannel.setSound(null, null); // MediaPlayer plays on STREAM_ALARM directly
        ringChannel.enableVibration(false); // Service controls vibration directly
        ringChannel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        ringChannel.setBypassDnd(true);
        nm.createNotificationChannel(ringChannel);

        NotificationChannel missedChannel = new NotificationChannel(
                CHANNEL_MISSED,
                "Missed Sleep Alarms",
                NotificationManager.IMPORTANCE_DEFAULT
        );
        missedChannel.setDescription("Notifications for missed sleep alarms");
        nm.createNotificationChannel(missedChannel);

        NotificationChannel bedtimeChannel = new NotificationChannel(
                CHANNEL_BEDTIME,
                "Bedtime Reminders",
                NotificationManager.IMPORTANCE_HIGH
        );
        bedtimeChannel.setDescription("Wind-down bedtime reminder notifications");
        bedtimeChannel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(bedtimeChannel);
    }

    public static Notification buildRingingNotification(Context ctx, JSONObject alarm) {
        ensureChannels(ctx);

        String alarmId = alarm != null ? alarm.optString("id", "") : "";
        boolean isTest = alarm != null && alarm.optBoolean("isTest", false);
        int hour = alarm != null ? alarm.optInt("hour", 6) : 6;
        int minute = alarm != null ? alarm.optInt("minute", 30) : 30;
        String label = alarm != null ? alarm.optString("label", "").trim() : "";
        int snoozeMin = alarm != null ? alarm.optInt("snoozeMin", 5) : 5;

        String timeText = String.format(Locale.US, "%02d:%02d", hour, minute);
        String title = isTest ? "Test Alarm · " + timeText : "MeShine Alarm · " + timeText;
        String body = !label.isEmpty() ? label : "Time to wake up";

        Intent fullScreenIntent = new Intent(ctx, MeShineAlarmActivity.class);
        fullScreenIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        if (alarm != null) {
            fullScreenIntent.putExtra(MeShineAlarmReceiver.EXTRA_ALARM_JSON, alarm.toString());
        }
        PendingIntent fullScreenPi = PendingIntent.getActivity(
                ctx,
                REQ_FULLSCREEN,
                fullScreenIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Intent dismissIntent = new Intent(ctx, MeShineAlarmReceiver.class);
        dismissIntent.setAction(MeShineAlarmReceiver.ACTION_ALARM_DISMISS);
        dismissIntent.putExtra(MeShineAlarmReceiver.EXTRA_ALARM_ID, alarmId);
        dismissIntent.putExtra(MeShineAlarmReceiver.EXTRA_IS_TEST, isTest);
        PendingIntent dismissPi = PendingIntent.getBroadcast(
                ctx,
                REQ_DISMISS,
                dismissIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        NotificationCompat.Builder builder = new NotificationCompat.Builder(ctx, CHANNEL_RINGING)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle(title)
                .setContentText(body)
                .setPriority(NotificationCompat.PRIORITY_MAX)
                .setCategory(NotificationCompat.CATEGORY_ALARM)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setOngoing(true)
                .setAutoCancel(false)
                .setContentIntent(fullScreenPi)
                .setFullScreenIntent(fullScreenPi, true)
                .addAction(0, "Dismiss", dismissPi);

        if (snoozeMin > 0) {
            Intent snoozeIntent = new Intent(ctx, MeShineAlarmReceiver.class);
            snoozeIntent.setAction(MeShineAlarmReceiver.ACTION_ALARM_SNOOZE);
            snoozeIntent.putExtra(MeShineAlarmReceiver.EXTRA_ALARM_ID, alarmId);
            snoozeIntent.putExtra(EXTRA_SNOOZE_MIN, snoozeMin);
            if (alarm != null) {
                snoozeIntent.putExtra(MeShineAlarmReceiver.EXTRA_ALARM_JSON, alarm.toString());
            }
            PendingIntent snoozePi = PendingIntent.getBroadcast(
                    ctx,
                    REQ_SNOOZE,
                    snoozeIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            builder.addAction(0, "Snooze " + snoozeMin + " min", snoozePi);
        }

        return builder.build();
    }

    public static void postMissedAlarmNotification(Context ctx, JSONObject alarm) {
        if (ctx == null) return;
        ensureChannels(ctx);
        int hour = alarm != null ? alarm.optInt("hour", 6) : 6;
        int minute = alarm != null ? alarm.optInt("minute", 30) : 30;
        String label = alarm != null ? alarm.optString("label", "").trim() : "";
        String timeText = String.format(Locale.US, "%02d:%02d", hour, minute);
        String body = !label.isEmpty() ? (timeText + " · " + label) : ("Alarm at " + timeText);

        Intent openApp = new Intent(ctx, MainActivity.class);
        openApp.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent tapPi = PendingIntent.getActivity(
                ctx,
                REQ_MISSED_TAP,
                openApp,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Notification notif = new NotificationCompat.Builder(ctx, CHANNEL_MISSED)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle("Missed alarm")
                .setContentText(body)
                .setPriority(NotificationCompat.PRIORITY_DEFAULT)
                .setCategory(NotificationCompat.CATEGORY_ALARM)
                .setAutoCancel(true)
                .setContentIntent(tapPi)
                .build();

        int notifId = NOTIF_ID_MISSED_BASE + (int) (System.currentTimeMillis() % 900);
        postNotificationSafe(ctx, notifId, notif);
    }

    public static void postNotificationSafe(Context ctx, int id, Notification notif) {
        if (ctx == null || notif == null) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS)
                    != PackageManager.PERMISSION_GRANTED) {
                return;
            }
        }
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) {
            try {
                nm.notify(id, notif);
            } catch (Exception ignored) {}
        }
    }

    public static void cancelRingingNotification(Context ctx) {
        if (ctx == null) return;
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) {
            try {
                nm.cancel(NOTIF_ID_RINGING);
            } catch (Exception ignored) {}
        }
    }

    // ===== WakeLock & Cleanup =====

    private void acquireBoundedWakeLock() {
        releaseWakeLock();
        try {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            if (pm != null) {
                wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "MeShine:AlarmRingingLock");
                wakeLock.setReferenceCounted(false);
                // Strictly bounded: 5 min 10 sec max, released immediately on stop/destroy
                wakeLock.acquire(AUTO_STOP_MS + 10_000L);
            }
        } catch (Exception ignored) {}
    }

    private void releaseWakeLock() {
        if (wakeLock != null) {
            try {
                if (wakeLock.isHeld()) {
                    wakeLock.release();
                }
            } catch (Exception ignored) {}
            wakeLock = null;
        }
    }

    private void cancelTimers() {
        if (handler != null) {
            if (autoStopRunnable != null) {
                handler.removeCallbacks(autoStopRunnable);
                autoStopRunnable = null;
            }
            if (volumeRampRunnable != null) {
                handler.removeCallbacks(volumeRampRunnable);
                volumeRampRunnable = null;
            }
        }
    }

    private void stopAudioAndVibration() {
        if (mediaPlayer != null) {
            try {
                if (mediaPlayer.isPlaying()) {
                    mediaPlayer.stop();
                }
            } catch (Exception ignored) {}
            try {
                mediaPlayer.release();
            } catch (Exception ignored) {}
            mediaPlayer = null;
        }
        abandonAlarmAudioFocus();
        if (vibrator != null) {
            try {
                vibrator.cancel();
            } catch (Exception ignored) {}
            vibrator = null;
        }
    }

    private void cleanupAndStop() {
        cancelTimers();
        stopAudioAndVibration();
        releaseWakeLock();
        try {
            ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE);
        } catch (Exception ignored) {}
        cancelRingingNotification(this);
        stopSelf();
    }

    @Override
    public void onDestroy() {
        isStopping = true;
        cancelTimers();
        stopAudioAndVibration();
        releaseWakeLock();
        super.onDestroy();
    }
}
