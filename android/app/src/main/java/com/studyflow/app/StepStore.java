package com.studyflow.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.hardware.Sensor;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Collections;
import java.util.Date;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TimeZone;

/**
 * Single source of truth for Step Tracker state on Android.
 * Read and written exclusively through synchronized helpers by:
 * - StepForegroundService
 * - StepBackgroundPlugin
 * - StepWidgetProvider
 * - StepMidnightReceiver
 */
public final class StepStore {

    private static final String PREFS_NAME = "MeShineStepStore";
    private static final String LEGACY_WIDGET_PREFS = "MeShineStepData";
    private static final String LEGACY_SENSOR_PREFS = "StepTrackerPrefs";

    private static final String KEY_MIGRATED_V1 = "migrated_v1";
    private static final String KEY_COUNTER_ENABLED = "counter_enabled";
    private static final String KEY_PROFILE_GOAL = "profile_goal";
    private static final String KEY_PROFILE_HEIGHT_CM = "profile_height_cm";
    private static final String KEY_PROFILE_WEIGHT_KG = "profile_weight_kg";
    private static final String KEY_CURRENT_DATE_KEY = "current_date_key";
    private static final String KEY_SENSOR_TYPE = "sensor_type";
    private static final String KEY_SENSOR_BASELINE = "sensor_baseline";
    private static final String KEY_SENSOR_LAST_RAW = "sensor_last_raw";
    private static final String KEY_LAST_UPDATE_MS = "last_update_ms";
    private static final String KEY_DAILY_TOTALS_JSON = "daily_totals_json";
    private static final String KEY_HOURLY_MAP_JSON = "hourly_map_json";

    public static final int DEFAULT_GOAL = 10000;
    public static final int MIN_GOAL = 1000;
    public static final int MAX_GOAL = 100000;
    public static final float DEFAULT_HEIGHT_CM = 170f;
    public static final float DEFAULT_WEIGHT_KG = 70f;

    private static final int MAX_DAILY_HISTORY = 365;
    private static final int MAX_HOURLY_HISTORY = 60;

    private static final TimeZone IST_TZ = TimeZone.getTimeZone("Asia/Kolkata");

    private StepStore() {}

    private static SharedPreferences getPrefs(Context context) {
        return context.getApplicationContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    public static String getTodayDateKey() {
        SimpleDateFormat sdf = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        sdf.setTimeZone(IST_TZ);
        return sdf.format(new Date());
    }

    public static int getCurrentHourIST() {
        Calendar cal = Calendar.getInstance(IST_TZ);
        int hour = cal.get(Calendar.HOUR_OF_DAY);
        return Math.max(0, Math.min(23, hour));
    }

    public static long getNextMidnightISTMillis() {
        Calendar cal = Calendar.getInstance(IST_TZ);
        cal.add(Calendar.DAY_OF_YEAR, 1);
        cal.set(Calendar.HOUR_OF_DAY, 0);
        cal.set(Calendar.MINUTE, 0);
        cal.set(Calendar.SECOND, 1);
        cal.set(Calendar.MILLISECOND, 0);
        return cal.getTimeInMillis();
    }

    private static synchronized void ensureInitialized(Context context) {
        SharedPreferences prefs = getPrefs(context);
        if (prefs.getBoolean(KEY_MIGRATED_V1, false)) {
            return;
        }

        String todayKey = getTodayDateKey();
        SharedPreferences.Editor editor = prefs.edit();
        editor.putBoolean(KEY_MIGRATED_V1, true);
        editor.putString(KEY_CURRENT_DATE_KEY, todayKey);
        editor.putInt(KEY_PROFILE_GOAL, DEFAULT_GOAL);
        editor.putFloat(KEY_PROFILE_HEIGHT_CM, DEFAULT_HEIGHT_CM);
        editor.putFloat(KEY_PROFILE_WEIGHT_KG, DEFAULT_WEIGHT_KG);
        editor.putBoolean(KEY_COUNTER_ENABLED, false);
        editor.putString(KEY_SENSOR_TYPE, "NONE");
        editor.putFloat(KEY_SENSOR_BASELINE, -1f);
        editor.putFloat(KEY_SENSOR_LAST_RAW, -1f);
        editor.putLong(KEY_LAST_UPDATE_MS, System.currentTimeMillis());

        // Safely migrate today's steps from legacy widget prefs if present and valid
        JSONObject daily = new JSONObject();
        try {
            SharedPreferences legacyWidget = context.getApplicationContext()
                    .getSharedPreferences(LEGACY_WIDGET_PREFS, Context.MODE_PRIVATE);
            int legacySteps = Math.max(0, legacyWidget.getInt("current_steps", 0));
            daily.put(todayKey, legacySteps);
        } catch (Exception ignored) {
            try {
                daily.put(todayKey, 0);
            } catch (JSONException ignored2) {}
        }

        JSONObject hourly = new JSONObject();
        try {
            hourly.put(todayKey, createEmptyHourlyArray());
        } catch (JSONException ignored) {}

        editor.putString(KEY_DAILY_TOTALS_JSON, daily.toString());
        editor.putString(KEY_HOURLY_MAP_JSON, hourly.toString());
        editor.apply();
    }

    private static JSONArray createEmptyHourlyArray() {
        JSONArray arr = new JSONArray();
        for (int i = 0; i < 24; i++) {
            arr.put(0);
        }
        return arr;
    }

    private static JSONObject readJsonObject(SharedPreferences prefs, String key) {
        String raw = prefs.getString(key, "{}");
        if (raw == null || raw.isEmpty()) return new JSONObject();
        try {
            return new JSONObject(raw);
        } catch (JSONException e) {
            return new JSONObject();
        }
    }

    private static JSONObject pruneJsonByDateKeys(JSONObject obj, int maxKeys) {
        if (obj.length() <= maxKeys) return obj;
        List<String> keys = new ArrayList<>();
        Iterator<String> it = obj.keys();
        while (it.hasNext()) {
            keys.add(it.next());
        }
        Collections.sort(keys);
        int removeCount = keys.size() - maxKeys;
        for (int i = 0; i < removeCount; i++) {
            obj.remove(keys.get(i));
        }
        return obj;
    }

    /**
     * Ensures stored date key matches today in Asia/Kolkata.
     * If a midnight rollover occurred, starts a fresh day (0 steps, 24 empty hourly buckets)
     * and anchors sensor_baseline to sensor_last_raw so new steps after 00:00 IST count cleanly.
     */
    public static synchronized boolean checkAndHandleMidnightRollover(Context context) {
        ensureInitialized(context);
        SharedPreferences prefs = getPrefs(context);
        String todayKey = getTodayDateKey();
        String savedDateKey = prefs.getString(KEY_CURRENT_DATE_KEY, "");

        if (todayKey.equals(savedDateKey)) {
            return false;
        }

        JSONObject daily = readJsonObject(prefs, KEY_DAILY_TOTALS_JSON);
        JSONObject hourly = readJsonObject(prefs, KEY_HOURLY_MAP_JSON);

        try {
            if (!daily.has(todayKey)) {
                daily.put(todayKey, 0);
            }
            if (!hourly.has(todayKey)) {
                hourly.put(todayKey, createEmptyHourlyArray());
            }
        } catch (JSONException ignored) {}

        pruneJsonByDateKeys(daily, MAX_DAILY_HISTORY);
        pruneJsonByDateKeys(hourly, MAX_HOURLY_HISTORY);

        float lastRaw = prefs.getFloat(KEY_SENSOR_LAST_RAW, -1f);
        SharedPreferences.Editor editor = prefs.edit();
        editor.putString(KEY_CURRENT_DATE_KEY, todayKey);
        editor.putString(KEY_DAILY_TOTALS_JSON, daily.toString());
        editor.putString(KEY_HOURLY_MAP_JSON, hourly.toString());
        if (lastRaw >= 0f) {
            editor.putFloat(KEY_SENSOR_BASELINE, lastRaw);
        } else {
            editor.putFloat(KEY_SENSOR_BASELINE, -1f);
        }
        editor.putLong(KEY_LAST_UPDATE_MS, System.currentTimeMillis());
        editor.apply();
        return true;
    }

    public static synchronized boolean isCounterEnabled(Context context) {
        ensureInitialized(context);
        return getPrefs(context).getBoolean(KEY_COUNTER_ENABLED, false);
    }

    public static synchronized void setCounterEnabled(Context context, boolean enabled) {
        ensureInitialized(context);
        checkAndHandleMidnightRollover(context);
        SharedPreferences prefs = getPrefs(context);
        SharedPreferences.Editor editor = prefs.edit();
        editor.putBoolean(KEY_COUNTER_ENABLED, enabled);
        editor.putLong(KEY_LAST_UPDATE_MS, System.currentTimeMillis());
        if (!enabled) {
            // Detach baseline when turning OFF so steps taken while paused are NEVER added on resume
            editor.putFloat(KEY_SENSOR_BASELINE, -1f);
            editor.putFloat(KEY_SENSOR_LAST_RAW, -1f);
        }
        editor.apply();
    }

    public static synchronized void setSensorType(Context context, String sensorType) {
        ensureInitialized(context);
        getPrefs(context).edit()
                .putString(KEY_SENSOR_TYPE, sensorType != null ? sensorType : "NONE")
                .apply();
    }

    public static synchronized String getSensorType(Context context) {
        ensureInitialized(context);
        return getPrefs(context).getString(KEY_SENSOR_TYPE, "NONE");
    }

    public static synchronized float getSensorBaseline(Context context) {
        ensureInitialized(context);
        return getPrefs(context).getFloat(KEY_SENSOR_BASELINE, -1f);
    }

    public static synchronized float getSensorLastRaw(Context context) {
        ensureInitialized(context);
        return getPrefs(context).getFloat(KEY_SENSOR_LAST_RAW, -1f);
    }

    public static synchronized long getLastUpdateMs(Context context) {
        ensureInitialized(context);
        return getPrefs(context).getLong(KEY_LAST_UPDATE_MS, 0L);
    }

    public static synchronized int getGoal(Context context) {
        ensureInitialized(context);
        int g = getPrefs(context).getInt(KEY_PROFILE_GOAL, DEFAULT_GOAL);
        return sanitizeGoal(g);
    }

    public static synchronized float getHeightCm(Context context) {
        ensureInitialized(context);
        float h = getPrefs(context).getFloat(KEY_PROFILE_HEIGHT_CM, DEFAULT_HEIGHT_CM);
        return sanitizeHeightCm(h);
    }

    public static synchronized float getWeightKg(Context context) {
        ensureInitialized(context);
        float w = getPrefs(context).getFloat(KEY_PROFILE_WEIGHT_KG, DEFAULT_WEIGHT_KG);
        return sanitizeWeightKg(w);
    }

    public static int sanitizeGoal(int goal) {
        if (goal <= 0) return DEFAULT_GOAL;
        if (goal < MIN_GOAL) return MIN_GOAL;
        if (goal > MAX_GOAL) return MAX_GOAL;
        return goal;
    }

    public static float sanitizeHeightCm(float heightCm) {
        if (Float.isNaN(heightCm) || Float.isInfinite(heightCm) || heightCm <= 0f) {
            return DEFAULT_HEIGHT_CM;
        }
        if (heightCm < 80f) return 80f;
        if (heightCm > 250f) return 250f;
        return heightCm;
    }

    public static float sanitizeWeightKg(float weightKg) {
        if (Float.isNaN(weightKg) || Float.isInfinite(weightKg) || weightKg <= 0f) {
            return DEFAULT_WEIGHT_KG;
        }
        if (weightKg < 20f) return 20f;
        if (weightKg > 300f) return 300f;
        return weightKg;
    }

    public static synchronized void setProfile(Context context, int goal, float heightCm, float weightKg) {
        ensureInitialized(context);
        getPrefs(context).edit()
                .putInt(KEY_PROFILE_GOAL, sanitizeGoal(goal))
                .putFloat(KEY_PROFILE_HEIGHT_CM, sanitizeHeightCm(heightCm))
                .putFloat(KEY_PROFILE_WEIGHT_KG, sanitizeWeightKg(weightKg))
                .putLong(KEY_LAST_UPDATE_MS, System.currentTimeMillis())
                .apply();
    }

    public static double computeDistanceKm(int steps, float heightCm) {
        int safeSteps = Math.max(0, steps);
        float safeHeight = sanitizeHeightCm(heightCm);
        double strideMeters = (safeHeight * 0.414d) / 100.0d;
        return Math.max(0.0d, (safeSteps * strideMeters) / 1000.0d);
    }

    public static int computeCalories(int steps, float weightKg) {
        int safeSteps = Math.max(0, steps);
        float safeWeight = sanitizeWeightKg(weightKg);
        double kcalPerStep = 0.04d * (safeWeight / 70.0d);
        return (int) Math.max(0L, Math.round(safeSteps * kcalPerStep));
    }

    public static synchronized int getTodaySteps(Context context) {
        ensureInitialized(context);
        checkAndHandleMidnightRollover(context);
        SharedPreferences prefs = getPrefs(context);
        String todayKey = getTodayDateKey();
        JSONObject daily = readJsonObject(prefs, KEY_DAILY_TOTALS_JSON);
        return Math.max(0, daily.optInt(todayKey, 0));
    }

    public static synchronized int[] getTodayHourly(Context context) {
        ensureInitialized(context);
        checkAndHandleMidnightRollover(context);
        SharedPreferences prefs = getPrefs(context);
        String todayKey = getTodayDateKey();
        JSONObject hourly = readJsonObject(prefs, KEY_HOURLY_MAP_JSON);
        return jsonArrayToInt24(hourly.optJSONArray(todayKey));
    }

    private static int[] jsonArrayToInt24(JSONArray arr) {
        int[] out = new int[24];
        if (arr == null) return out;
        for (int i = 0; i < 24 && i < arr.length(); i++) {
            out[i] = Math.max(0, arr.optInt(i, 0));
        }
        return out;
    }

    public static synchronized Map<String, Integer> getDailyTotals(Context context) {
        ensureInitialized(context);
        checkAndHandleMidnightRollover(context);
        SharedPreferences prefs = getPrefs(context);
        JSONObject daily = readJsonObject(prefs, KEY_DAILY_TOTALS_JSON);

        List<String> keys = new ArrayList<>();
        Iterator<String> it = daily.keys();
        while (it.hasNext()) {
            keys.add(it.next());
        }
        Collections.sort(keys);

        Map<String, Integer> result = new LinkedHashMap<>();
        for (String key : keys) {
            result.put(key, Math.max(0, daily.optInt(key, 0)));
        }
        return result;
    }

    public static synchronized Map<String, int[]> getHourlyHistory(Context context) {
        ensureInitialized(context);
        checkAndHandleMidnightRollover(context);
        SharedPreferences prefs = getPrefs(context);
        JSONObject hourly = readJsonObject(prefs, KEY_HOURLY_MAP_JSON);

        List<String> keys = new ArrayList<>();
        Iterator<String> it = hourly.keys();
        while (it.hasNext()) {
            keys.add(it.next());
        }
        Collections.sort(keys);

        Map<String, int[]> result = new LinkedHashMap<>();
        for (String key : keys) {
            result.put(key, jsonArrayToInt24(hourly.optJSONArray(key)));
        }
        return result;
    }

    /**
     * Records a hardware sensor event into the unified store.
     * Handles:
     * - counter_enabled == false guard (never counts when OFF)
     * - midnight rollover in Asia/Kolkata
     * - phone reboot (TYPE_STEP_COUNTER resets to 0; preserves today's total and continues adding)
     * - pause/resume detach (first event after turning ON establishes baseline without adding paused steps)
     * - TYPE_STEP_DETECTOR fallback
     */
    public static synchronized int recordSensorEvent(Context context, int sensorType, float rawValue) {
        ensureInitialized(context);
        if (!isCounterEnabled(context)) {
            return getTodaySteps(context);
        }
        if (Float.isNaN(rawValue) || Float.isInfinite(rawValue) || rawValue < 0f) {
            return getTodaySteps(context);
        }

        checkAndHandleMidnightRollover(context);

        SharedPreferences prefs = getPrefs(context);
        String todayKey = getTodayDateKey();
        int hourIST = getCurrentHourIST();

        int delta = 0;
        float baseline = prefs.getFloat(KEY_SENSOR_BASELINE, -1f);
        float lastRaw = prefs.getFloat(KEY_SENSOR_LAST_RAW, -1f);
        String sensorName;

        if (sensorType == Sensor.TYPE_STEP_COUNTER) {
            sensorName = "TYPE_STEP_COUNTER";
            if (lastRaw < 0f) {
                // First event after start/resume: establish baseline, do not add prior steps
                baseline = rawValue;
                lastRaw = rawValue;
                delta = 0;
            } else if (rawValue < lastRaw) {
                // Phone reboot detected: hardware counter reset to 0.
                // Keep today's accumulated total intact and add post-reboot steps.
                baseline = 0f;
                delta = Math.max(0, Math.round(rawValue));
                lastRaw = rawValue;
            } else {
                // Normal increment
                if (baseline < 0f) {
                    baseline = lastRaw;
                }
                delta = Math.max(0, Math.round(rawValue - lastRaw));
                lastRaw = rawValue;
            }
        } else if (sensorType == Sensor.TYPE_STEP_DETECTOR) {
            sensorName = "TYPE_STEP_DETECTOR";
            delta = Math.max(1, Math.round(rawValue));
            if (baseline < 0f) {
                baseline = 0f;
            }
        } else {
            return getTodaySteps(context);
        }

        JSONObject daily = readJsonObject(prefs, KEY_DAILY_TOTALS_JSON);
        JSONObject hourly = readJsonObject(prefs, KEY_HOURLY_MAP_JSON);

        int currentToday = Math.max(0, daily.optInt(todayKey, 0));
        int updatedToday = currentToday + delta;

        JSONArray todayHours = hourly.optJSONArray(todayKey);
        if (todayHours == null || todayHours.length() < 24) {
            todayHours = createEmptyHourlyArray();
        }
        int currentHourVal = Math.max(0, todayHours.optInt(hourIST, 0));
        try {
            daily.put(todayKey, updatedToday);
            todayHours.put(hourIST, currentHourVal + delta);
            hourly.put(todayKey, todayHours);
        } catch (JSONException ignored) {}

        prefs.edit()
                .putString(KEY_SENSOR_TYPE, sensorName)
                .putFloat(KEY_SENSOR_BASELINE, baseline)
                .putFloat(KEY_SENSOR_LAST_RAW, lastRaw)
                .putString(KEY_DAILY_TOTALS_JSON, daily.toString())
                .putString(KEY_HOURLY_MAP_JSON, hourly.toString())
                .putLong(KEY_LAST_UPDATE_MS, System.currentTimeMillis())
                .apply();

        return updatedToday;
    }

    /**
     * Completely resets all native step tracker data (used by Danger Zone reset).
     */
    public static synchronized void resetAll(Context context) {
        String todayKey = getTodayDateKey();
        JSONObject daily = new JSONObject();
        JSONObject hourly = new JSONObject();
        try {
            daily.put(todayKey, 0);
            hourly.put(todayKey, createEmptyHourlyArray());
        } catch (JSONException ignored) {}

        getPrefs(context).edit()
                .clear()
                .putBoolean(KEY_MIGRATED_V1, true)
                .putBoolean(KEY_COUNTER_ENABLED, false)
                .putInt(KEY_PROFILE_GOAL, DEFAULT_GOAL)
                .putFloat(KEY_PROFILE_HEIGHT_CM, DEFAULT_HEIGHT_CM)
                .putFloat(KEY_PROFILE_WEIGHT_KG, DEFAULT_WEIGHT_KG)
                .putString(KEY_CURRENT_DATE_KEY, todayKey)
                .putString(KEY_SENSOR_TYPE, "NONE")
                .putFloat(KEY_SENSOR_BASELINE, -1f)
                .putFloat(KEY_SENSOR_LAST_RAW, -1f)
                .putLong(KEY_LAST_UPDATE_MS, System.currentTimeMillis())
                .putString(KEY_DAILY_TOTALS_JSON, daily.toString())
                .putString(KEY_HOURLY_MAP_JSON, hourly.toString())
                .apply();

        // Also clear legacy prefs so nothing stale remains
        context.getApplicationContext()
                .getSharedPreferences(LEGACY_WIDGET_PREFS, Context.MODE_PRIVATE)
                .edit().clear().apply();
        context.getApplicationContext()
                .getSharedPreferences(LEGACY_SENSOR_PREFS, Context.MODE_PRIVATE)
                .edit().clear().apply();
    }
}
