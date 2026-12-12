package com.studyflow.app;

import android.Manifest;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.hardware.Sensor;
import android.hardware.SensorManager;
import android.os.Build;

import androidx.core.content.ContextCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.util.Map;

/**
 * Capacitor plugin bridging the web Step Tracker UI to the native Android single source of truth (StepStore).
 */
@CapacitorPlugin(
    name = "StepBackground",
    permissions = {
        @Permission(
            alias = "activity",
            strings = {Manifest.permission.ACTIVITY_RECOGNITION}
        ),
        @Permission(
            alias = "notifications",
            strings = {Manifest.permission.POST_NOTIFICATIONS}
        )
    }
)
public class StepBackgroundPlugin extends Plugin {

    private BroadcastReceiver stepUpdateReceiver;

    @Override
    public void load() {
        super.load();
        Context ctx = getContext();
        if (ctx != null) {
            // Ensure sensor type is detected and midnight rollover alarm is scheduled
            detectSensorType(ctx);
            StepStore.checkAndHandleMidnightRollover(ctx);
            StepMidnightReceiver.scheduleNextMidnight(ctx);

            // If counter_enabled is true but service isn't running yet, ensure consistency
            if (StepStore.isCounterEnabled(ctx) && !StepForegroundService.isServiceRunning() && hasActivityPermission(ctx)) {
                startForegroundServiceSafe(ctx);
            }

            registerStepUpdateReceiver(ctx);
        }
    }

    @Override
    protected void handleOnDestroy() {
        unregisterStepUpdateReceiver();
        super.handleOnDestroy();
    }

    private void registerStepUpdateReceiver(Context ctx) {
        if (stepUpdateReceiver != null) return;
        stepUpdateReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                if (context == null) return;
                notifyListeners("stepUpdate", buildTodayPayload(context));
            }
        };
        IntentFilter filter = new IntentFilter(StepForegroundService.ACTION_STEP_UPDATE);
        try {
            ContextCompat.registerReceiver(ctx, stepUpdateReceiver, filter, ContextCompat.RECEIVER_NOT_EXPORTED);
        } catch (Exception ignored) {}
    }

    private void unregisterStepUpdateReceiver() {
        if (stepUpdateReceiver != null && getContext() != null) {
            try {
                getContext().unregisterReceiver(stepUpdateReceiver);
            } catch (Exception ignored) {}
        }
        stepUpdateReceiver = null;
    }

    private String detectSensorType(Context ctx) {
        SensorManager sm = (SensorManager) ctx.getSystemService(Context.SENSOR_SERVICE);
        if (sm != null) {
            if (sm.getDefaultSensor(Sensor.TYPE_STEP_COUNTER) != null) {
                StepStore.setSensorType(ctx, "TYPE_STEP_COUNTER");
                return "TYPE_STEP_COUNTER";
            }
            if (sm.getDefaultSensor(Sensor.TYPE_STEP_DETECTOR) != null) {
                StepStore.setSensorType(ctx, "TYPE_STEP_DETECTOR");
                return "TYPE_STEP_DETECTOR";
            }
        }
        StepStore.setSensorType(ctx, "NONE");
        return "NONE";
    }

    private boolean hasActivityPermission(Context ctx) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            return true;
        }
        return ContextCompat.checkSelfPermission(ctx, Manifest.permission.ACTIVITY_RECOGNITION)
                == PackageManager.PERMISSION_GRANTED;
    }

    private boolean hasNotificationPermission(Context ctx) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            return true;
        }
        return ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS)
                == PackageManager.PERMISSION_GRANTED;
    }

    private void startForegroundServiceSafe(Context ctx) {
        try {
            Intent intent = new Intent(ctx, StepForegroundService.class);
            ContextCompat.startForegroundService(ctx, intent);
        } catch (Exception ignored) {}
    }

    private JSObject buildStatusPayload(Context ctx) {
        StepStore.checkAndHandleMidnightRollover(ctx);
        String sensorType = detectSensorType(ctx);
        boolean enabled = StepStore.isCounterEnabled(ctx);
        int todaySteps = StepStore.getTodaySteps(ctx);
        int goal = StepStore.getGoal(ctx);
        float heightCm = StepStore.getHeightCm(ctx);
        float weightKg = StepStore.getWeightKg(ctx);

        JSObject ret = new JSObject();
        ret.put("counter_enabled", enabled);
        ret.put("enabled", enabled);
        ret.put("serviceRunning", StepForegroundService.isServiceRunning());
        ret.put("sensorType", sensorType);
        ret.put("sensorAvailable", !"NONE".equals(sensorType));
        ret.put("activityPermission", hasActivityPermission(ctx) ? "granted" : "denied");
        ret.put("notificationPermission", hasNotificationPermission(ctx) ? "granted" : "denied");
        ret.put("dateKey", StepStore.getTodayDateKey());
        ret.put("baseline", StepStore.getSensorBaseline(ctx));
        ret.put("lastRaw", StepStore.getSensorLastRaw(ctx));
        ret.put("lastUpdateMs", StepStore.getLastUpdateMs(ctx));
        ret.put("todaySteps", todaySteps);
        ret.put("goal", goal);
        ret.put("heightCm", heightCm);
        ret.put("weightKg", weightKg);
        return ret;
    }

    private JSObject buildTodayPayload(Context ctx) {
        StepStore.checkAndHandleMidnightRollover(ctx);
        int todaySteps = StepStore.getTodaySteps(ctx);
        int goal = StepStore.getGoal(ctx);
        float heightCm = StepStore.getHeightCm(ctx);
        float weightKg = StepStore.getWeightKg(ctx);
        boolean enabled = StepStore.isCounterEnabled(ctx);
        int[] hourly = StepStore.getTodayHourly(ctx);

        JSArray hourlyArr = new JSArray();
        for (int h : hourly) {
            hourlyArr.put(h);
        }

        JSObject ret = new JSObject();
        ret.put("dateKey", StepStore.getTodayDateKey());
        ret.put("steps", todaySteps);
        ret.put("hourly", hourlyArr);
        ret.put("goal", goal);
        ret.put("heightCm", heightCm);
        ret.put("weightKg", weightKg);
        ret.put("distanceKm", StepStore.computeDistanceKm(todaySteps, heightCm));
        ret.put("calories", StepStore.computeCalories(todaySteps, weightKg));
        ret.put("counter_enabled", enabled);
        ret.put("enabled", enabled);
        ret.put("serviceRunning", StepForegroundService.isServiceRunning());
        ret.put("sensorType", StepStore.getSensorType(ctx));
        ret.put("baseline", StepStore.getSensorBaseline(ctx));
        ret.put("lastRaw", StepStore.getSensorLastRaw(ctx));
        ret.put("lastUpdateMs", StepStore.getLastUpdateMs(ctx));
        return ret;
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        Context ctx = getContext();
        if (ctx == null) {
            call.reject("Context unavailable");
            return;
        }
        call.resolve(buildStatusPayload(ctx));
    }

    @PluginMethod
    public void getToday(PluginCall call) {
        Context ctx = getContext();
        if (ctx == null) {
            call.reject("Context unavailable");
            return;
        }
        JSObject payload = buildTodayPayload(ctx);
        // Keep widget synced on app sync
        StepWidgetProvider.updateAllWidgets(ctx);
        call.resolve(payload);
    }

    @PluginMethod
    public void getHistory(PluginCall call) {
        Context ctx = getContext();
        if (ctx == null) {
            call.reject("Context unavailable");
            return;
        }
        StepStore.checkAndHandleMidnightRollover(ctx);

        JSObject daysObj = new JSObject();
        for (Map.Entry<String, Integer> entry : StepStore.getDailyTotals(ctx).entrySet()) {
            daysObj.put(entry.getKey(), entry.getValue());
        }

        JSObject hourlyObj = new JSObject();
        for (Map.Entry<String, int[]> entry : StepStore.getHourlyHistory(ctx).entrySet()) {
            JSArray arr = new JSArray();
            for (int v : entry.getValue()) {
                arr.put(v);
            }
            hourlyObj.put(entry.getKey(), arr);
        }

        int[] todayHourly = StepStore.getTodayHourly(ctx);
        JSArray todayHourlyArr = new JSArray();
        for (int v : todayHourly) {
            todayHourlyArr.put(v);
        }

        JSObject ret = new JSObject();
        ret.put("todayDateKey", StepStore.getTodayDateKey());
        ret.put("days", daysObj);
        ret.put("hourly", hourlyObj);
        ret.put("hourlyToday", todayHourlyArr);
        call.resolve(ret);
    }

    @PluginMethod
    public void setProfile(PluginCall call) {
        Context ctx = getContext();
        if (ctx == null) {
            call.reject("Context unavailable");
            return;
        }

        int currentGoal = StepStore.getGoal(ctx);
        float currentHeight = StepStore.getHeightCm(ctx);
        float currentWeight = StepStore.getWeightKg(ctx);

        Integer goalArg = call.getInt("goal");
        if (goalArg == null) goalArg = call.getInt("stepGoal");
        Float heightArg = call.getFloat("heightCm");
        if (heightArg == null) heightArg = call.getFloat("height");
        Float weightArg = call.getFloat("weightKg");
        if (weightArg == null) weightArg = call.getFloat("weight");

        int goal = goalArg != null ? goalArg : currentGoal;
        float heightCm = heightArg != null ? heightArg : currentHeight;
        float weightKg = weightArg != null ? weightArg : currentWeight;

        StepStore.setProfile(ctx, goal, heightCm, weightKg);

        // Immediately sync notification and widget with updated profile
        if (StepStore.isCounterEnabled(ctx) && StepForegroundService.isServiceRunning()) {
            StepForegroundService.refreshNotification(ctx);
        }
        StepWidgetProvider.updateAllWidgets(ctx);

        JSObject ret = new JSObject();
        ret.put("goal", StepStore.getGoal(ctx));
        ret.put("heightCm", StepStore.getHeightCm(ctx));
        ret.put("weightKg", StepStore.getWeightKg(ctx));
        call.resolve(ret);
    }

    @PluginMethod
    public void startTracker(PluginCall call) {
        Context ctx = getContext();
        if (ctx == null) {
            call.reject("Context unavailable");
            return;
        }

        boolean needsActivity = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && !hasActivityPermission(ctx);
        boolean needsNotif = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !hasNotificationPermission(ctx);

        if (needsActivity || needsNotif) {
            if (needsActivity && needsNotif) {
                requestAllPermissions(call, "permissionsCallback");
            } else if (needsActivity) {
                requestPermissionForAlias("activity", call, "permissionsCallback");
            } else {
                requestPermissionForAlias("notifications", call, "permissionsCallback");
            }
            return;
        }

        activateTrackingAndResolve(ctx, call);
    }

    @PermissionCallback
    private void permissionsCallback(PluginCall call) {
        Context ctx = getContext();
        if (ctx == null) {
            call.reject("Context unavailable");
            return;
        }

        if (!hasActivityPermission(ctx)) {
            // Do not crash; keep counter_enabled = false and report permission denied cleanly
            StepStore.setCounterEnabled(ctx, false);
            StepWidgetProvider.updateAllWidgets(ctx);
            JSObject ret = buildStatusPayload(ctx);
            ret.put("permissionDenied", true);
            ret.put("reason", "Activity Recognition permission denied");
            call.resolve(ret);
            return;
        }

        // Activity permission granted; proceed even if notification permission was denied
        // (foreground service still works on Android 13+, notification just won't show)
        activateTrackingAndResolve(ctx, call);
    }

    private void activateTrackingAndResolve(Context ctx, PluginCall call) {
        String sensorType = detectSensorType(ctx);
        if ("NONE".equals(sensorType)) {
            StepStore.setCounterEnabled(ctx, false);
            StepWidgetProvider.updateAllWidgets(ctx);
            JSObject ret = buildStatusPayload(ctx);
            ret.put("sensorUnavailable", true);
            ret.put("reason", "No hardware step sensor available on this device");
            call.resolve(ret);
            return;
        }

        // Persist counter_enabled = true natively before starting service
        StepStore.setCounterEnabled(ctx, true);
        startForegroundServiceSafe(ctx);
        StepMidnightReceiver.scheduleNextMidnight(ctx);
        StepWidgetProvider.updateAllWidgets(ctx);
        StepForegroundService.broadcastStepUpdate(ctx);
        call.resolve(buildStatusPayload(ctx));
    }

    @PluginMethod
    public void stopTracker(PluginCall call) {
        Context ctx = getContext();
        if (ctx == null) {
            call.reject("Context unavailable");
            return;
        }

        // Persist counter_enabled = false and detach baseline FIRST so sensor never adds steps while OFF
        StepStore.setCounterEnabled(ctx, false);

        try {
            Intent intent = new Intent(ctx, StepForegroundService.class);
            ctx.stopService(intent);
        } catch (Exception ignored) {}

        StepForegroundService.cancelNotification(ctx);
        StepWidgetProvider.updateAllWidgets(ctx);
        StepForegroundService.broadcastStepUpdate(ctx);

        call.resolve(buildStatusPayload(ctx));
    }

    @PluginMethod
    public void resetAll(PluginCall call) {
        Context ctx = getContext();
        if (ctx == null) {
            call.reject("Context unavailable");
            return;
        }

        StepStore.setCounterEnabled(ctx, false);
        try {
            Intent intent = new Intent(ctx, StepForegroundService.class);
            ctx.stopService(intent);
        } catch (Exception ignored) {}
        StepForegroundService.cancelNotification(ctx);

        StepStore.resetAll(ctx);
        StepWidgetProvider.updateAllWidgets(ctx);
        StepForegroundService.broadcastStepUpdate(ctx);

        call.resolve(buildStatusPayload(ctx));
    }

    /**
     * Backwards-compatible method returning today's native step total from StepStore.
     */
    @PluginMethod
    public void getSteps(PluginCall call) {
        Context ctx = getContext();
        if (ctx == null) {
            call.reject("Context unavailable");
            return;
        }
        JSObject ret = new JSObject();
        ret.put("steps", StepStore.getTodaySteps(ctx));
        ret.put("raw", StepStore.getSensorLastRaw(ctx));
        ret.put("dateKey", StepStore.getTodayDateKey());
        call.resolve(ret);
    }

    /**
     * Backwards-compatible shim: web must NEVER overwrite native step counts.
     * Only refreshes the widget from StepStore (and syncs goal if explicitly passed).
     */
    @PluginMethod
    public void syncWidgetData(PluginCall call) {
        Context ctx = getContext();
        if (ctx == null) {
            call.resolve();
            return;
        }
        Integer goal = call.getInt("goal");
        if (goal != null && goal > 0) {
            StepStore.setProfile(ctx, goal, StepStore.getHeightCm(ctx), StepStore.getWeightKg(ctx));
        }
        StepWidgetProvider.updateAllWidgets(ctx);
        call.resolve();
    }
}
