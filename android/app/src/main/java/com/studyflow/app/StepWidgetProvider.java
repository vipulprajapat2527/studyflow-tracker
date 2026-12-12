package com.studyflow.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.view.View;
import android.widget.RemoteViews;

import java.text.NumberFormat;
import java.util.Locale;

/**
 * Home screen widget for MeShine Step Tracker.
 * Reads exclusively from StepStore (same source as notification and app).
 * Displays steps / goal, % of goal, distance (km), progress bar, and "Paused" when OFF.
 */
public class StepWidgetProvider extends AppWidgetProvider {

    public static void updateAllWidgets(Context context) {
        if (context == null) return;
        try {
            Context appCtx = context.getApplicationContext();
            AppWidgetManager appWidgetManager = AppWidgetManager.getInstance(appCtx);
            ComponentName thisWidget = new ComponentName(appCtx, StepWidgetProvider.class);
            int[] appWidgetIds = appWidgetManager.getAppWidgetIds(thisWidget);
            if (appWidgetIds != null && appWidgetIds.length > 0) {
                for (int appWidgetId : appWidgetIds) {
                    updateAppWidget(appCtx, appWidgetManager, appWidgetId);
                }
            }
        } catch (Exception ignored) {}
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        if (appWidgetIds == null) return;
        for (int appWidgetId : appWidgetIds) {
            updateAppWidget(context, appWidgetManager, appWidgetId);
        }
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (intent != null && AppWidgetManager.ACTION_APPWIDGET_UPDATE.equals(intent.getAction())) {
            updateAllWidgets(context);
        }
    }

    private static void updateAppWidget(Context context, AppWidgetManager appWidgetManager, int appWidgetId) {
        // Ensure midnight rollover in Asia/Kolkata is reflected even if service is paused
        StepStore.checkAndHandleMidnightRollover(context);

        int currentSteps = StepStore.getTodaySteps(context);
        int stepGoal = StepStore.getGoal(context);
        float heightCm = StepStore.getHeightCm(context);
        boolean counterEnabled = StepStore.isCounterEnabled(context);

        int pct = stepGoal > 0 ? Math.round((currentSteps * 100f) / stepGoal) : 0;
        int clampedBarProgress = Math.max(0, Math.min(100, pct));
        double distanceKm = StepStore.computeDistanceKm(currentSteps, heightCm);

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_step_counter);

        NumberFormat formatter = NumberFormat.getInstance(Locale.US);
        String stepText = formatter.format(currentSteps) + " / " + formatter.format(stepGoal);
        views.setTextViewText(R.id.widget_step_text, stepText);

        String subtitle = String.format(Locale.US, "%d%% · %.1f km", pct, distanceKm);
        views.setTextViewText(R.id.widget_subtitle_text, subtitle);

        views.setViewVisibility(R.id.widget_paused_badge, counterEnabled ? View.GONE : View.VISIBLE);
        views.setProgressBar(R.id.widget_progress_bar, 100, clampedBarProgress, false);

        // Tap anywhere on widget to open the app
        Intent launchIntent = new Intent(context, MainActivity.class);
        launchIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            piFlags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent pendingIntent = PendingIntent.getActivity(context, 0, launchIntent, piFlags);
        views.setOnClickPendingIntent(R.id.widget_root, pendingIntent);

        appWidgetManager.updateAppWidget(appWidgetId, views);
    }
}
