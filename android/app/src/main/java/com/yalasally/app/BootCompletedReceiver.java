package com.yalasally.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import org.json.JSONArray;

public class BootCompletedReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null || intent == null) return;
        String action = intent.getAction();
        if (!Intent.ACTION_BOOT_COMPLETED.equals(action)
                && !Intent.ACTION_LOCKED_BOOT_COMPLETED.equals(action)
                && !Intent.ACTION_TIME_CHANGED.equals(action)
                && !Intent.ACTION_TIMEZONE_CHANGED.equals(action)
                && !Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) {
            return;
        }
        try {
            SharedPreferences prefs = YallaSalliNativePlugin.getAlarmSharedPreferences(context);
            String raw = prefs.getString(YallaSalliNativePlugin.KEY_ALARMS_JSON, "[]");
            JSONArray alarms = new JSONArray(raw);
            YallaSalliNativePlugin.scheduleAlarmsList(context, alarms);
        } catch (Exception ignored) {
        }
    }
}
