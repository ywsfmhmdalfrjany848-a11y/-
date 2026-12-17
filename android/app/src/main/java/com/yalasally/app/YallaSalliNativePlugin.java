package com.yalasally.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.os.UserManager;
import android.provider.Settings;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONArray;
import org.json.JSONObject;

@CapacitorPlugin(name = "YallaSalliNative")
public class YallaSalliNativePlugin extends Plugin {
    public static final String PREFS_NAME = "yalla_salli_native_alarms";
    public static final String KEY_ALARMS_JSON = "scheduled_alarms_json";
    private static final String KEY_ALARM_IDS = "scheduled_alarm_ids";

    private static volatile YallaSalliNativePlugin activeInstance;
    private static String pendingUrl;
    private static String pendingPlayAdhanKey;
    private static String pendingSection;

    @Override
    public void load() {
        super.load();
        activeInstance = this;
    }

    @Override
    protected void handleOnDestroy() {
        if (activeInstance == this) {
            activeInstance = null;
        }
        super.handleOnDestroy();
    }

    public static SharedPreferences getAlarmSharedPreferences(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            Context deContext = context.createDeviceProtectedStorageContext();
            UserManager um = (UserManager) context.getSystemService(Context.USER_SERVICE);
            if (um != null && um.isUserUnlocked()) {
                try {
                    deContext.moveSharedPreferencesFrom(context, PREFS_NAME);
                } catch (Exception ignored) {
                }
            }
            return deContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        }
        return context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    public static void setPendingLaunchIntent(Intent intent) {
        if (intent == null) return;
        Uri data = intent.getData();
        if (data != null) {
            pendingUrl = data.toString();
        }
        String prayerKey = intent.getStringExtra("playAdhanPrayerKey");
        if (prayerKey != null && !prayerKey.isEmpty()) {
            pendingPlayAdhanKey = prayerKey;
        }
        String section = intent.getStringExtra("section");
        if (section != null && !section.isEmpty()) {
            pendingSection = section;
        }
    }

    public static void notifyLaunchIntentAvailable() {
        YallaSalliNativePlugin instance = activeInstance;
        if (instance != null) {
            try {
                instance.notifyListeners("nativeActionAvailable", new JSObject());
            } catch (Exception ignored) {
            }
        }
    }

    @PluginMethod
    public void consumePendingLaunchAction(PluginCall call) {
        JSObject ret = new JSObject();
        if (pendingUrl != null) ret.put("url", pendingUrl);
        if (pendingPlayAdhanKey != null) ret.put("playAdhanPrayerKey", pendingPlayAdhanKey);
        if (pendingSection != null) ret.put("section", pendingSection);
        pendingUrl = null;
        pendingPlayAdhanKey = null;
        pendingSection = null;
        call.resolve(ret);
    }

    @PluginMethod
    public void schedulePrayerAlarms(PluginCall call) {
        String alarmsJson = call.getString("alarmsJson", "[]");
        try {
            JSONArray alarms = new JSONArray(alarmsJson);
            SharedPreferences prefs = getAlarmSharedPreferences(getContext());
            prefs.edit().putString(KEY_ALARMS_JSON, alarms.toString()).apply();
            int count = scheduleAlarmsList(getContext(), alarms);
            JSObject ret = new JSObject();
            ret.put("scheduled", count);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Failed to schedule native prayer alarms", e);
        }
    }

    @PluginMethod
    public void stopNativeAdhan(PluginCall call) {
        Intent stopIntent = new Intent(getContext(), AdhanForegroundService.class);
        stopIntent.setAction(AdhanForegroundService.ACTION_STOP);
        try {
            getContext().startService(stopIntent);
        } catch (Exception ignored) {
        }
        call.resolve();
    }

    @PluginMethod
    public void checkBatteryAndAlarmPermissions(PluginCall call) {
        Context ctx = getContext();
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        PowerManager pm = (PowerManager) ctx.getSystemService(Context.POWER_SERVICE);

        boolean canExact = true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && am != null) {
            canExact = am.canScheduleExactAlarms();
        }
        boolean ignoringBattery = true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && pm != null) {
            ignoringBattery = pm.isIgnoringBatteryOptimizations(ctx.getPackageName());
        }

        JSObject ret = new JSObject();
        ret.put("canScheduleExactAlarms", canExact);
        ret.put("ignoringBatteryOptimizations", ignoringBattery);
        call.resolve(ret);
    }

    @PluginMethod
    public void requestExactAlarmSettings(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            try {
                Intent intent = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM);
                intent.setData(Uri.parse("package:" + getContext().getPackageName()));
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(intent);
            } catch (Exception ignored) {
            }
        }
        call.resolve();
    }

    @PluginMethod
    public void requestIgnoreBatteryOptimizations(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            try {
                Intent intent = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
                intent.setData(Uri.parse("package:" + getContext().getPackageName()));
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(intent);
            } catch (Exception ignored) {
            }
        }
        call.resolve();
    }

    public static int scheduleAlarmsList(Context context, JSONArray alarms) {
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return 0;

        SharedPreferences prefs = getAlarmSharedPreferences(context);
        // Cancel previously registered alarm IDs cleanly
        String oldIdsRaw = prefs.getString(KEY_ALARM_IDS, "[]");
        try {
            JSONArray oldIds = new JSONArray(oldIdsRaw);
            for (int i = 0; i < oldIds.length(); i++) {
                int oldId = oldIds.optInt(i, -1);
                if (oldId > 0) {
                    Intent cancelIntent = new Intent(context, AdhanAlarmReceiver.class);
                    PendingIntent oldPi = PendingIntent.getBroadcast(
                            context,
                            oldId,
                            cancelIntent,
                            PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE
                    );
                    if (oldPi != null) {
                        am.cancel(oldPi);
                        oldPi.cancel();
                    }
                }
            }
        } catch (Exception ignored) {
        }

        long now = System.currentTimeMillis();
        JSONArray newIds = new JSONArray();
        int scheduledCount = 0;

        for (int i = 0; i < alarms.length(); i++) {
            JSONObject obj = alarms.optJSONObject(i);
            if (obj == null) continue;
            long triggerAtMs = obj.optLong("triggerAtMs", 0L);
            if (triggerAtMs <= now + 3000L) continue;

            int alarmId = obj.optInt("id", 1001 + i);
            Intent intent = new Intent(context, AdhanAlarmReceiver.class);
            intent.putExtra(AdhanAlarmReceiver.EXTRA_ALARM_ID, alarmId);
            intent.putExtra(AdhanAlarmReceiver.EXTRA_TYPE, obj.optString("type", "adhan_full"));
            intent.putExtra(AdhanAlarmReceiver.EXTRA_PRAYER_KEY, obj.optString("prayerKey", ""));
            intent.putExtra(AdhanAlarmReceiver.EXTRA_PRAYER_NAME, obj.optString("prayerNameAr", ""));
            intent.putExtra(AdhanAlarmReceiver.EXTRA_TITLE, obj.optString("title", "يلا صلي"));
            intent.putExtra(AdhanAlarmReceiver.EXTRA_BODY, obj.optString("body", ""));
            intent.putExtra(AdhanAlarmReceiver.EXTRA_AUDIO_URL, obj.optString("audioUrl", ""));

            PendingIntent pi = PendingIntent.getBroadcast(
                    context,
                    alarmId,
                    intent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );

            try {
                boolean canExact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || am.canScheduleExactAlarms();
                if (canExact) {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                        am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
                    } else {
                        am.setExact(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
                    }
                } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
                } else {
                    am.set(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
                }
                newIds.put(alarmId);
                scheduledCount++;
            } catch (Exception ignored) {
            }
        }

        prefs.edit().putString(KEY_ALARM_IDS, newIds.toString()).apply();
        return scheduledCount;
    }
}
