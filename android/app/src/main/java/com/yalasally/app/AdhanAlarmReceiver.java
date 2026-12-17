package com.yalasally.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

public class AdhanAlarmReceiver extends BroadcastReceiver {
    public static final String EXTRA_ALARM_ID = "alarmId";
    public static final String EXTRA_TYPE = "type";
    public static final String EXTRA_PRAYER_KEY = "prayerKey";
    public static final String EXTRA_PRAYER_NAME = "prayerNameAr";
    public static final String EXTRA_TITLE = "title";
    public static final String EXTRA_BODY = "body";
    public static final String EXTRA_AUDIO_URL = "audioUrl";

    private static final String SILENT_CHANNEL_ID = "yalla_salli_silent_channel";
    private static final String REMINDERS_CHANNEL_ID = "yalla_salli_reminders_channel";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;

        int alarmId = intent.getIntExtra(EXTRA_ALARM_ID, 2001);
        String type = intent.getStringExtra(EXTRA_TYPE);
        String prayerKey = intent.getStringExtra(EXTRA_PRAYER_KEY);
        String prayerName = intent.getStringExtra(EXTRA_PRAYER_NAME);
        String title = intent.getStringExtra(EXTRA_TITLE);
        String body = intent.getStringExtra(EXTRA_BODY);
        String audioUrl = intent.getStringExtra(EXTRA_AUDIO_URL);

        if ("adhan_full".equals(type)) {
            Intent serviceIntent = new Intent(context, AdhanForegroundService.class);
            serviceIntent.setAction(AdhanForegroundService.ACTION_START);
            serviceIntent.putExtra(AdhanForegroundService.EXTRA_PRAYER_KEY, prayerKey);
            serviceIntent.putExtra(AdhanForegroundService.EXTRA_PRAYER_NAME, prayerName);
            serviceIntent.putExtra(AdhanForegroundService.EXTRA_TITLE, title);
            serviceIntent.putExtra(AdhanForegroundService.EXTRA_BODY, body);
            serviceIntent.putExtra(AdhanForegroundService.EXTRA_AUDIO_URL, audioUrl);
            try {
                ContextCompat.startForegroundService(context, serviceIntent);
            } catch (Exception ignored) {
                showNotification(context, alarmId, REMINDERS_CHANNEL_ID, title, body, "prayer", false, prayerKey);
            }
            return;
        }

        boolean isSilent = "adhan_silent".equals(type);
        String channelId = isSilent ? SILENT_CHANNEL_ID : REMINDERS_CHANNEL_ID;
        String section = "quran_wird".equals(type) ? "quran" : "prayer";
        showNotification(context, alarmId, channelId, title, body, section, isSilent, null);
    }

    private void showNotification(
            Context context,
            int notificationId,
            String channelId,
            String title,
            String body,
            String section,
            boolean silent,
            String playAdhanPrayerKey
    ) {
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && nm.getNotificationChannel(channelId) == null) {
            NotificationChannel ch = new NotificationChannel(
                    channelId,
                    silent ? "تنبيهات صامتة — يلا صلي" : "التنبيهات والورد اليومي — يلا صلي",
                    silent ? NotificationManager.IMPORTANCE_DEFAULT : NotificationManager.IMPORTANCE_HIGH
            );
            if (silent) {
                ch.setSound(null, null);
                ch.enableVibration(false);
            }
            ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            nm.createNotificationChannel(ch);
        }

        Intent openIntent = new Intent(context, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        openIntent.putExtra("section", section);
        if (playAdhanPrayerKey != null && !playAdhanPrayerKey.isEmpty()) {
            openIntent.putExtra("playAdhanPrayerKey", playAdhanPrayerKey);
        }

        PendingIntent pi = PendingIntent.getActivity(
                context,
                notificationId,
                openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, channelId)
                .setSmallIcon(R.drawable.ic_stat_yalla_salli)
                .setContentTitle(title != null ? title : "يلا صلي")
                .setContentText(body != null ? body : "")
                .setStyle(new NotificationCompat.BigTextStyle().bigText(body != null ? body : ""))
                .setAutoCancel(true)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setPriority(silent ? NotificationCompat.PRIORITY_DEFAULT : NotificationCompat.PRIORITY_HIGH)
                .setContentIntent(pi);

        if (silent) {
            builder.setSilent(true);
        }

        nm.notify(notificationId, builder.build());
    }
}
