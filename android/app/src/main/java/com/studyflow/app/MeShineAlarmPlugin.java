package com.studyflow.app;

import android.Manifest;
import android.app.Activity;
import android.app.NotificationManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;

import androidx.activity.result.ActivityResult;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Capacitor Plugin "MeShineAlarm" for Sleep Tracker Alarms & Bedtime Reminders.
 * Native storage (MeShineAlarmStore) is the single source of truth.
 */
@CapacitorPlugin(
        name = "MeShineAlarm",
        permissions = {
                @Permission(
                        alias = "notifications",
                        strings = {Manifest.permission.POST_NOTIFICATIONS}
                )
        }
)
public class MeShineAlarmPlugin extends Plugin {

    private BroadcastReceiver alarmEventReceiver;

    @Override
    public void load() {
        super.load();
        Context ctx = getContext();
        if (ctx != null) {
            MeShineAlarmService.ensureChannels(ctx);
            registerAlarmEventReceiver(ctx);
        }
    }

    @Override
    protected void handleOnDestroy() {
        unregisterAlarmEventReceiver();
        super.handleOnDestroy();
    }

    private void registerAlarmEventReceiver(Context ctx) {
        if (alarmEventReceiver != null) return;
        alarmEventReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                if (context == null || intent == null) return;
                String eventType = intent.getStringExtra(MeShineAlarmService.EXTRA_EVENT_TYPE);
                if ("dismissed".equals(eventType)) {
                    JSObject data = new JSObject();
                    data.put("alarmId", intent.getStringExtra(MeShineAlarmReceiver.EXTRA_ALARM_ID));
                    data.put("dismissalTs", intent.getLongExtra(MeShineAlarmService.EXTRA_DISMISSAL_TS, System.currentTimeMillis()));
                    data.put("isTest", intent.getBooleanExtra(MeShineAlarmReceiver.EXTRA_IS_TEST, false));
                    notifyListeners("alarmDismissed", data);
                } else if ("snoozed".equals(eventType)) {
                    JSObject data = new JSObject();
                    data.put("alarmId", intent.getStringExtra(MeShineAlarmReceiver.EXTRA_ALARM_ID));
                    data.put("snoozeMin", intent.getIntExtra(MeShineAlarmService.EXTRA_SNOOZE_MIN, 5));
                    data.put("nextTriggerMs", intent.getLongExtra(MeShineAlarmService.EXTRA_NEXT_TRIGGER_MS, 0L));
                    notifyListeners("alarmSnoozed", data);
                } else if ("changed".equals(eventType)) {
                    JSObject data = new JSObject();
                    data.put("alarms", toJsArray(MeShineAlarmStore.getAlarms(context)));
                    notifyListeners("alarmsChanged", data);
                }
            }
        };
        IntentFilter filter = new IntentFilter(MeShineAlarmService.ACTION_ALARM_EVENT);
        try {
            ContextCompat.registerReceiver(ctx, alarmEventReceiver, filter, ContextCompat.RECEIVER_NOT_EXPORTED);
        } catch (Exception ignored) {}
    }

    private void unregisterAlarmEventReceiver() {
        if (alarmEventReceiver != null && getContext() != null) {
            try {
                getContext().unregisterReceiver(alarmEventReceiver);
            } catch (Exception ignored) {}
        }
        alarmEventReceiver = null;
    }

    // ===== Permission Helpers =====

    private boolean hasNotificationPermission(Context ctx) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return true;
        return ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS)
                == PackageManager.PERMISSION_GRANTED;
    }

    private boolean canUseFullScreenIntent(Context ctx) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE) return true;
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return false;
        try {
            return nm.canUseFullScreenIntent();
        } catch (Exception e) {
            return false;
        }
    }

    private boolean isIgnoringBatteryOptimizations(Context ctx) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return true;
        PowerManager pm = (PowerManager) ctx.getSystemService(Context.POWER_SERVICE);
        if (pm == null) return false;
        try {
            return pm.isIgnoringBatteryOptimizations(ctx.getPackageName());
        } catch (Exception e) {
            return false;
        }
    }

    private JSObject buildPermissionPayload(Context ctx) {
        boolean exact = MeShineAlarmScheduler.canScheduleExact(ctx);
        boolean notif = hasNotificationPermission(ctx);
        boolean fullScreen = canUseFullScreenIntent(ctx);
        boolean batteryUnrestricted = isIgnoringBatteryOptimizations(ctx);

        JSObject ret = new JSObject();
        ret.put("granted", exact);
        ret.put("canScheduleExact", exact);
        ret.put("notificationPermission", notif ? "granted" : "denied");
        ret.put("canUseFullScreenIntent", fullScreen);
        ret.put("ignoringBatteryOptimizations", batteryUnrestricted);
        ret.put("sdkInt", Build.VERSION.SDK_INT);
        return ret;
    }

    private JSArray toJsArray(JSONArray arr) {
        if (arr == null) return new JSArray();
        try {
            return new JSArray(arr.toString());
        } catch (JSONException e) {
            return new JSArray();
        }
    }

    private JSObject toJsObject(JSONObject obj) {
        if (obj == null) return new JSObject();
        try {
            return new JSObject(obj.toString());
        } catch (JSONException e) {
            return new JSObject();
        }
    }

    // ===== Required Plugin Methods =====

    @PluginMethod
    public void scheduleAlarm(PluginCall call) {
        Context ctx = getContext();
        if (ctx == null) {
            call.reject("Context unavailable");
            return;
        }

        JSObject data = call.getData();
        JSONObject input = new JSONObject();
        try {
            if (data != null) {
                input = new JSONObject(data.toString());
            }
        } catch (JSONException ignored) {}

        JSONObject normalized = MeShineAlarmStore.normalizeAlarm(input);
        boolean isTest = normalized.optBoolean("isTest", false);
        boolean enabled = normalized.optBoolean("enabled", true);

        // Pass through custom triggerAtMs for test alarm if given
        if (isTest && data != null && data.has("triggerAtMs")) {
            try {
                normalized.put("triggerAtMs", data.getLong("triggerAtMs"));
            } catch (Exception ignored) {}
        }

        if (!isTest) {
            // Check 10-alarm cap on brand new alarm
            String id = normalized.optString("id", "");
            if (MeShineAlarmStore.getAlarmById(ctx, id) == null
                    && MeShineAlarmStore.getAlarms(ctx).length() >= MeShineAlarmStore.MAX_ALARMS) {
                JSObject err = new JSObject();
                err.put("scheduled", false);
                err.put("reason", "MAX_ALARMS_REACHED");
                err.put("alarms", toJsArray(MeShineAlarmStore.getAlarms(ctx)));
                call.resolve(err);
                return;
            }
        }

        if ((enabled || isTest) && !MeShineAlarmScheduler.canScheduleExact(ctx)) {
            // Save alarm as disabled if non-test? Better: return clear reason so UI prompts exact alarm settings without crashing
            JSObject ret = new JSObject();
            ret.put("scheduled", false);
            ret.put("reason", "EXACT_ALARM_PERMISSION_REQUIRED");
            ret.put("permissions", buildPermissionPayload(ctx));
            ret.put("alarms", toJsArray(MeShineAlarmStore.getAlarms(ctx)));
            call.resolve(ret);
            return;
        }

        long triggerMs = MeShineAlarmScheduler.scheduleAlarm(ctx, normalized);
        if (triggerMs < 0L) {
            JSObject ret = new JSObject();
            ret.put("scheduled", false);
            ret.put("reason", "EXACT_ALARM_PERMISSION_REQUIRED");
            ret.put("permissions", buildPermissionPayload(ctx));
            ret.put("alarms", toJsArray(MeShineAlarmStore.getAlarms(ctx)));
            call.resolve(ret);
            return;
        }

        JSObject ret = new JSObject();
        ret.put("scheduled", true);
        ret.put("nextTriggerMs", triggerMs);
        ret.put("alarm", toJsObject(normalized));
        ret.put("alarms", toJsArray(MeShineAlarmStore.getAlarms(ctx)));
        ret.put("permissions", buildPermissionPayload(ctx));
        call.resolve(ret);
    }

    @PluginMethod
    public void cancelAlarm(PluginCall call) {
        Context ctx = getContext();
        if (ctx == null) {
            call.reject("Context unavailable");
            return;
        }
        String id = call.getString("id", "");
        boolean keepDisabled = Boolean.TRUE.equals(call.getBoolean("keepDisabled", false));
        boolean isTest = Boolean.TRUE.equals(call.getBoolean("isTest", false));

        if (id == null || id.trim().isEmpty()) {
            call.reject("Alarm id is required");
            return;
        }

        MeShineAlarmScheduler.cancelAlarm(ctx, id, isTest);

        if (!isTest) {
            if (keepDisabled) {
                JSONObject existing = MeShineAlarmStore.getAlarmById(ctx, id);
                if (existing != null) {
                    try {
                        existing.put("enabled", false);
                        existing.put("nextTriggerMs", 0L);
                    } catch (JSONException ignored) {}
                    MeShineAlarmStore.upsertAlarm(ctx, existing);
                }
            } else {
                MeShineAlarmStore.removeAlarm(ctx, id);
            }
        }

        JSObject ret = new JSObject();
        ret.put("cancelled", true);
        ret.put("id", id);
        ret.put("alarms", toJsArray(MeShineAlarmStore.getAlarms(ctx)));
        call.resolve(ret);
    }

    @PluginMethod
    public void cancelAll(PluginCall call) {
        Context ctx = getContext();
        if (ctx == null) {
            call.reject("Context unavailable");
            return;
        }
        MeShineAlarmScheduler.cancelAll(ctx);
        JSObject ret = new JSObject();
        ret.put("cancelled", true);
        ret.put("alarms", new JSArray());
        call.resolve(ret);
    }

    @PluginMethod
    public void getAlarms(PluginCall call) {
        Context ctx = getContext();
        if (ctx == null) {
            call.reject("Context unavailable");
            return;
        }

        // Refresh nextTriggerMs for any enabled alarms whose stored trigger passed
        JSONArray list = MeShineAlarmStore.getAlarms(ctx);
        long nowMs = System.currentTimeMillis();
        boolean changed = false;
        for (int i = 0; i < list.length(); i++) {
            JSONObject a = list.optJSONObject(i);
            if (a != null && a.optBoolean("enabled", false)) {
                long storedTrigger = a.optLong("nextTriggerMs", 0L);
                if (storedTrigger <= nowMs) {
                    long next = MeShineAlarmStore.computeNextAlarmTriggerMs(a, nowMs);
                    try {
                        a.put("nextTriggerMs", next);
                        changed = true;
                    } catch (JSONException ignored) {}
                }
            }
        }
        if (changed) {
            MeShineAlarmStore.saveAlarms(ctx, list);
        }

        JSObject ret = new JSObject();
        ret.put("alarms", toJsArray(list));
        ret.put("bedtimeReminder", toJsObject(MeShineAlarmStore.getBedtimeReminder(ctx)));
        ret.put("pendingWakeDismissalTs", MeShineAlarmStore.getPendingWakeDismissalTs(ctx));
        ret.put("pendingWakeDismissalAlarmId", MeShineAlarmStore.getPendingWakeDismissalAlarmId(ctx));
        ret.put("permissions", buildPermissionPayload(ctx));
        call.resolve(ret);
    }

    @PluginMethod
    public void consumePendingWakeDismissal(PluginCall call) {
        Context ctx = getContext();
        if (ctx == null) {
            call.reject("Context unavailable");
            return;
        }
        JSONObject consumed = MeShineAlarmStore.consumePendingWakeDismissal(ctx);
        call.resolve(toJsObject(consumed));
    }

    @PluginMethod
    public void scheduleBedtimeReminder(PluginCall call) {
        Context ctx = getContext();
        if (ctx == null) {
            call.reject("Context unavailable");
            return;
        }
        JSObject data = call.getData();
        JSONObject input = new JSONObject();
        try {
            if (data != null) {
                input = new JSONObject(data.toString());
            }
        } catch (JSONException ignored) {}

        long triggerMs = MeShineAlarmScheduler.scheduleBedtimeReminder(ctx, input);
        JSONObject saved = MeShineAlarmStore.getBedtimeReminder(ctx);

        JSObject ret = new JSObject();
        ret.put("scheduled", saved.optBoolean("enabled", false));
        ret.put("nextTriggerMs", triggerMs);
        ret.put("bedtimeReminder", toJsObject(saved));
        ret.put("permissions", buildPermissionPayload(ctx));
        call.resolve(ret);
    }

    @PluginMethod
    public void cancelBedtimeReminder(PluginCall call) {
        Context ctx = getContext();
        if (ctx == null) {
            call.reject("Context unavailable");
            return;
        }
        MeShineAlarmScheduler.cancelBedtimeReminder(ctx);
        JSObject ret = new JSObject();
        ret.put("cancelled", true);
        ret.put("bedtimeReminder", toJsObject(MeShineAlarmStore.getBedtimeReminder(ctx)));
        call.resolve(ret);
    }

    @PluginMethod
    public void canScheduleExact(PluginCall call) {
        Context ctx = getContext();
        if (ctx == null) {
            call.reject("Context unavailable");
            return;
        }
        call.resolve(buildPermissionPayload(ctx));
    }

    @PluginMethod
    public void requestAlarmPermissions(PluginCall call) {
        Context ctx = getContext();
        if (ctx == null) {
            call.reject("Context unavailable");
            return;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !hasNotificationPermission(ctx)) {
            requestPermissionForAlias("notifications", call, "notificationsPermissionCallback");
            return;
        }
        call.resolve(buildPermissionPayload(ctx));
    }

    @PermissionCallback
    private void notificationsPermissionCallback(PluginCall call) {
        Context ctx = getContext();
        if (ctx == null) {
            call.reject("Context unavailable");
            return;
        }
        call.resolve(buildPermissionPayload(ctx));
    }

    @PluginMethod
    public void openExactAlarmSettings(PluginCall call) {
        Context ctx = getContext();
        if (ctx == null) {
            call.reject("Context unavailable");
            return;
        }
        boolean opened = false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            try {
                Intent i = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM);
                i.setData(Uri.parse("package:" + ctx.getPackageName()));
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(i);
                opened = true;
            } catch (Exception ignored) {}
        }
        if (!opened) {
            opened = openAppDetailsFallback(ctx);
        }
        JSObject ret = new JSObject();
        ret.put("opened", opened);
        call.resolve(ret);
    }

    @PluginMethod
    public void openBatterySettings(PluginCall call) {
        Context ctx = getContext();
        if (ctx == null) {
            call.reject("Context unavailable");
            return;
        }
        boolean opened = false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            try {
                Intent i = new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(i);
                opened = true;
            } catch (Exception ignored) {}
        }
        if (!opened) {
            opened = openAppDetailsFallback(ctx);
        }
        JSObject ret = new JSObject();
        ret.put("opened", opened);
        call.resolve(ret);
    }

    @PluginMethod
    public void openFullScreenSettings(PluginCall call) {
        Context ctx = getContext();
        if (ctx == null) {
            call.reject("Context unavailable");
            return;
        }
        boolean opened = false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            try {
                Intent i = new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT);
                i.setData(Uri.parse("package:" + ctx.getPackageName()));
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(i);
                opened = true;
            } catch (Exception ignored) {}
        }
        if (!opened && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            try {
                Intent i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                i.putExtra(Settings.EXTRA_APP_PACKAGE, ctx.getPackageName());
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(i);
                opened = true;
            } catch (Exception ignored) {}
        }
        if (!opened) {
            opened = openAppDetailsFallback(ctx);
        }
        JSObject ret = new JSObject();
        ret.put("opened", opened);
        call.resolve(ret);
    }

    @PluginMethod
    public void openAppSettings(PluginCall call) {
        Context ctx = getContext();
        if (ctx == null) {
            call.reject("Context unavailable");
            return;
        }
        JSObject ret = new JSObject();
        ret.put("opened", openAppDetailsFallback(ctx));
        call.resolve(ret);
    }

    private boolean openAppDetailsFallback(Context ctx) {
        try {
            Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
            i.setData(Uri.parse("package:" + ctx.getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(i);
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    @PluginMethod
    public void pickRingtone(PluginCall call) {
        Context ctx = getContext();
        if (ctx == null) {
            call.reject("Context unavailable");
            return;
        }
        String currentUriStr = call.getString("currentUri", "");

        Intent intent = new Intent(RingtoneManager.ACTION_RINGTONE_PICKER);
        intent.putExtra(RingtoneManager.EXTRA_RINGTONE_TYPE, RingtoneManager.TYPE_ALARM);
        intent.putExtra(RingtoneManager.EXTRA_RINGTONE_TITLE, "Select Alarm Sound");
        intent.putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_SILENT, false);
        intent.putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_DEFAULT, true);

        Uri existingUri = null;
        if (currentUriStr != null && !currentUriStr.trim().isEmpty()) {
            try {
                existingUri = Uri.parse(currentUriStr);
            } catch (Exception ignored) {}
        }
        if (existingUri == null) {
            existingUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
        }
        intent.putExtra(RingtoneManager.EXTRA_RINGTONE_EXISTING_URI, existingUri);

        try {
            startActivityForResult(call, intent, "ringtonePickerCallback");
        } catch (Exception e) {
            JSObject ret = new JSObject();
            ret.put("cancelled", true);
            ret.put("uri", "");
            ret.put("title", "Default alarm sound");
            call.resolve(ret);
        }
    }

    @ActivityCallback
    private void ringtonePickerCallback(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject ret = new JSObject();
        if (result == null || result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            ret.put("cancelled", true);
            call.resolve(ret);
            return;
        }

        Uri pickedUri;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            pickedUri = result.getData().getParcelableExtra(RingtoneManager.EXTRA_RINGTONE_PICKED_URI, Uri.class);
        } else {
            //noinspection deprecation
            pickedUri = result.getData().getParcelableExtra(RingtoneManager.EXTRA_RINGTONE_PICKED_URI);
        }

        if (pickedUri == null) {
            ret.put("cancelled", false);
            ret.put("uri", "");
            ret.put("title", "Default alarm sound");
            call.resolve(ret);
            return;
        }

        String title = "Custom alarm sound";
        Context ctx = getContext();
        if (ctx != null) {
            try {
                Ringtone rt = RingtoneManager.getRingtone(ctx, pickedUri);
                if (rt != null) {
                    String t = rt.getTitle(ctx);
                    if (t != null && !t.trim().isEmpty()) {
                        title = t.trim();
                    }
                }
            } catch (Exception ignored) {}
        }

        ret.put("cancelled", false);
        ret.put("uri", pickedUri.toString());
        ret.put("title", title);
        call.resolve(ret);
    }
}
