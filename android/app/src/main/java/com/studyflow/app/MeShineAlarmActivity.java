package com.studyflow.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.TextView;

import androidx.appcompat.app.AppCompatActivity;
import androidx.core.content.ContextCompat;

import org.json.JSONException;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/**
 * Full-screen lock-screen Alarm Activity in MeShine dark navy & crimson theme.
 * Shows live big time, date, alarm label, large Dismiss button, and Snooze X min button.
 */
public class MeShineAlarmActivity extends AppCompatActivity {

    private JSONObject alarm;
    private TextView tvTime;
    private TextView tvDate;
    private TextView tvLabel;
    private TextView tvSubBadge;
    private Button btnDismiss;
    private Button btnSnooze;

    private Handler clockHandler;
    private Runnable clockRunnable;
    private BroadcastReceiver closeReceiver;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Show over lock screen and turn screen on cleanly
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        } else {
            //noinspection deprecation
            getWindow().addFlags(
                    WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED
                            | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
            );
        }
        getWindow().addFlags(
                WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
                        | WindowManager.LayoutParams.FLAG_ALLOW_LOCK_WHILE_SCREEN_ON
        );

        setContentView(R.layout.activity_meshine_alarm);

        tvTime = findViewById(R.id.tvAlarmTime);
        tvDate = findViewById(R.id.tvAlarmDate);
        tvLabel = findViewById(R.id.tvAlarmLabel);
        tvSubBadge = findViewById(R.id.tvAlarmSubBadge);
        btnDismiss = findViewById(R.id.btnAlarmDismiss);
        btnSnooze = findViewById(R.id.btnAlarmSnooze);

        loadAlarmData(getIntent());
        bindUI();
        startClockTicker();
        registerCloseReceiver();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        loadAlarmData(intent);
        bindUI();
    }

    private void loadAlarmData(Intent intent) {
        alarm = null;
        if (intent != null) {
            String raw = intent.getStringExtra(MeShineAlarmReceiver.EXTRA_ALARM_JSON);
            if (raw != null && !raw.isEmpty()) {
                try {
                    alarm = new JSONObject(raw);
                } catch (JSONException ignored) {}
            }
        }
        if (alarm == null) {
            alarm = MeShineAlarmStore.getActiveRingingAlarm(this);
        }
    }

    private void bindUI() {
        String label = alarm != null ? alarm.optString("label", "").trim() : "";
        boolean isTest = alarm != null && alarm.optBoolean("isTest", false);
        int snoozeMin = alarm != null ? alarm.optInt("snoozeMin", 5) : 5;
        int wakeWindowMin = alarm != null ? alarm.optInt("wakeWindowMin", 0) : 0;

        if (label.isEmpty()) {
            label = isTest ? "Test Alarm" : "Wake Up";
        }
        tvLabel.setText(label);

        if (isTest) {
            tvSubBadge.setText("TEST ALARM");
            tvSubBadge.setVisibility(View.VISIBLE);
        } else if (wakeWindowMin > 0) {
            tvSubBadge.setText("EARLY RING · " + wakeWindowMin + " MIN WINDOW");
            tvSubBadge.setVisibility(View.VISIBLE);
        } else {
            tvSubBadge.setText("MESHINE ALARM");
            tvSubBadge.setVisibility(View.VISIBLE);
        }

        updateLiveClock();

        btnDismiss.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                triggerDismiss();
            }
        });

        if (snoozeMin > 0) {
            btnSnooze.setVisibility(View.VISIBLE);
            btnSnooze.setText("Snooze " + snoozeMin + " min");
            final int chosenSnooze = snoozeMin;
            btnSnooze.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    triggerSnooze(chosenSnooze);
                }
            });
        } else {
            btnSnooze.setVisibility(View.GONE);
        }
    }

    private void updateLiveClock() {
        Date now = new Date();
        SimpleDateFormat timeFmt = new SimpleDateFormat("HH:mm", Locale.US);
        timeFmt.setTimeZone(MeShineAlarmStore.getIstTimeZone());
        SimpleDateFormat dateFmt = new SimpleDateFormat("EEE, d MMM", Locale.US);
        dateFmt.setTimeZone(MeShineAlarmStore.getIstTimeZone());
        tvTime.setText(timeFmt.format(now));
        tvDate.setText(dateFmt.format(now));
    }

    private void startClockTicker() {
        clockHandler = new Handler(Looper.getMainLooper());
        clockRunnable = new Runnable() {
            @Override
            public void run() {
                updateLiveClock();
                if (clockHandler != null) {
                    clockHandler.postDelayed(this, 1000L);
                }
            }
        };
        clockHandler.postDelayed(clockRunnable, 1000L);
    }

    private void triggerDismiss() {
        String alarmId = alarm != null ? alarm.optString("id", "") : "";
        boolean isTest = alarm != null && alarm.optBoolean("isTest", false);
        try {
            Intent svc = new Intent(this, MeShineAlarmService.class);
            svc.setAction(MeShineAlarmService.ACTION_DISMISS);
            svc.putExtra(MeShineAlarmReceiver.EXTRA_ALARM_ID, alarmId);
            svc.putExtra(MeShineAlarmReceiver.EXTRA_IS_TEST, isTest);
            startService(svc);
        } catch (Exception e) {
            MeShineAlarmService.performDismissSideEffects(this, alarmId, isTest);
        }
        finish();
    }

    private void triggerSnooze(int snoozeMin) {
        String alarmId = alarm != null ? alarm.optString("id", "") : "";
        try {
            Intent svc = new Intent(this, MeShineAlarmService.class);
            svc.setAction(MeShineAlarmService.ACTION_SNOOZE);
            svc.putExtra(MeShineAlarmReceiver.EXTRA_ALARM_ID, alarmId);
            svc.putExtra(MeShineAlarmService.EXTRA_SNOOZE_MIN, snoozeMin);
            if (alarm != null) {
                svc.putExtra(MeShineAlarmReceiver.EXTRA_ALARM_JSON, alarm.toString());
            }
            startService(svc);
        } catch (Exception e) {
            MeShineAlarmService.performSnoozeSideEffects(this, alarm, snoozeMin);
        }
        finish();
    }

    @Override
    public boolean onKeyDown(int keyCode, KeyEvent event) {
        // Prevent accidental back dismissal; volume buttons snooze if enabled
        if (keyCode == KeyEvent.KEYCODE_BACK) {
            return true;
        }
        if (keyCode == KeyEvent.KEYCODE_VOLUME_UP || keyCode == KeyEvent.KEYCODE_VOLUME_DOWN) {
            int snoozeMin = alarm != null ? alarm.optInt("snoozeMin", 5) : 5;
            if (snoozeMin > 0) {
                triggerSnooze(snoozeMin);
                return true;
            }
        }
        return super.onKeyDown(keyCode, event);
    }

    private void registerCloseReceiver() {
        closeReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                finish();
            }
        };
        IntentFilter filter = new IntentFilter(MeShineAlarmService.ACTION_CLOSE_ACTIVITY);
        try {
            ContextCompat.registerReceiver(this, closeReceiver, filter, ContextCompat.RECEIVER_NOT_EXPORTED);
        } catch (Exception ignored) {}
    }

    @Override
    protected void onDestroy() {
        if (clockHandler != null && clockRunnable != null) {
            clockHandler.removeCallbacks(clockRunnable);
        }
        if (closeReceiver != null) {
            try {
                unregisterReceiver(closeReceiver);
            } catch (Exception ignored) {}
            closeReceiver = null;
        }
        super.onDestroy();
    }
}
