package com.yalasally.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.content.res.AssetFileDescriptor;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;

import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;

public class AdhanForegroundService extends Service {
    public static final String ACTION_START = "com.yalasally.app.ACTION_START_ADHAN";
    public static final String ACTION_STOP = "com.yalasally.app.ACTION_STOP_ADHAN";

    public static final String EXTRA_PRAYER_KEY = "prayerKey";
    public static final String EXTRA_PRAYER_NAME = "prayerNameAr";
    public static final String EXTRA_TITLE = "title";
    public static final String EXTRA_BODY = "body";
    public static final String EXTRA_AUDIO_URL = "audioUrl";

    private static final String CHANNEL_ID = "yalla_salli_adhan_fg_v1";
    private static final int NOTIFICATION_ID = 77410;

    private MediaPlayer mediaPlayer;
    private PowerManager.WakeLock wakeLock;
    private AudioManager audioManager;
    private AudioFocusRequest focusRequest;
    private boolean fallbackAttempted = false;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private Runnable prepareTimeoutRunnable;

    @Override
    public void onCreate() {
        super.onCreate();
        audioManager = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
        createForegroundChannel();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : ACTION_START;
        if (ACTION_STOP.equals(action)) {
            stopAdhanAndSelf();
            return START_NOT_STICKY;
        }

        String prayerKey = intent != null ? intent.getStringExtra(EXTRA_PRAYER_KEY) : "dhuhr";
        String prayerName = intent != null ? intent.getStringExtra(EXTRA_PRAYER_NAME) : "الصلاة";
        String title = intent != null ? intent.getStringExtra(EXTRA_TITLE) : ("حان الآن موعد أذان " + prayerName + " 🕌");
        String body = intent != null ? intent.getStringExtra(EXTRA_BODY) : "الله أكبر، الله أكبر · اضغط للإيقاف أو فتح التطبيق";
        String audioUrl = intent != null ? intent.getStringExtra(EXTRA_AUDIO_URL) : "";

        Notification notification = buildNotification(title, body, prayerKey);
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            } else {
                startForeground(NOTIFICATION_ID, notification);
            }
        } catch (Exception ignored) {
            // Best-effort foreground promotion
        }

        acquireWakeLock();
        requestAudioFocus();
        fallbackAttempted = false;
        playAdhanAudio(audioUrl);

        return START_NOT_STICKY;
    }

    private void createForegroundChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null && nm.getNotificationChannel(CHANNEL_ID) == null) {
                NotificationChannel ch = new NotificationChannel(
                        CHANNEL_ID,
                        "تشغيل الأذان المباشر — يلا صلي",
                        NotificationManager.IMPORTANCE_HIGH
                );
                ch.setDescription("تشغيل صوت الأذان الكامل عند دخول وقت الصلاة");
                ch.setSound(null, null); // Sound is played by MediaPlayer so user can stop it cleanly
                ch.enableVibration(true);
                ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
                nm.createNotificationChannel(ch);
            }
        }
    }

    private Notification buildNotification(String title, String body, String prayerKey) {
        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        openIntent.putExtra("section", "prayer");
        if (prayerKey != null) {
            openIntent.putExtra("openPrayerKey", prayerKey);
        }
        PendingIntent contentPi = PendingIntent.getActivity(
                this,
                77411,
                openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Intent stopIntent = new Intent(this, AdhanForegroundService.class);
        stopIntent.setAction(ACTION_STOP);
        PendingIntent stopPi = PendingIntent.getService(
                this,
                77412,
                stopIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        return new NotificationCompat.Builder(this, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_yalla_salli)
                .setContentTitle(title != null ? title : "يلا صلي · الأذان")
                .setContentText(body != null ? body : "حي على الصلاة، حي على الفلاح")
                .setPriority(NotificationCompat.PRIORITY_MAX)
                .setCategory(NotificationCompat.CATEGORY_ALARM)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setOngoing(true)
                .setContentIntent(contentPi)
                .addAction(android.R.drawable.ic_media_pause, "إيقاف الأذان", stopPi)
                .build();
    }

    private void acquireWakeLock() {
        try {
            if (wakeLock == null) {
                PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                if (pm != null) {
                    wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "YallaSally:AdhanWakeLock");
                }
            }
            if (wakeLock != null && !wakeLock.isHeld()) {
                wakeLock.acquire(6 * 60 * 1000L);
            }
        } catch (Exception ignored) {
        }
    }

    private void requestAudioFocus() {
        try {
            if (audioManager == null) return;
            AudioAttributes attrs = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                    .build();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                focusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
                        .setAudioAttributes(attrs)
                        .setWillPauseWhenDucked(false)
                        .build();
                audioManager.requestAudioFocus(focusRequest);
            } else {
                audioManager.requestAudioFocus(null, AudioManager.STREAM_ALARM, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT);
            }
        } catch (Exception ignored) {
        }
    }

    private void cancelPrepareTimeout() {
        if (prepareTimeoutRunnable != null) {
            mainHandler.removeCallbacks(prepareTimeoutRunnable);
            prepareTimeoutRunnable = null;
        }
    }

    private void playAdhanAudio(String audioUrl) {
        releasePlayer();
        if (audioUrl != null && audioUrl.startsWith("https://")) {
            try {
                final MediaPlayer remotePlayer = new MediaPlayer();
                mediaPlayer = remotePlayer;
                remotePlayer.setAudioAttributes(
                        new AudioAttributes.Builder()
                                .setUsage(AudioAttributes.USAGE_ALARM)
                                .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                                .build()
                );
                remotePlayer.setDataSource(audioUrl);
                prepareTimeoutRunnable = () -> {
                    if (mediaPlayer == remotePlayer && !fallbackAttempted) {
                        playBundledOfflineAdhan();
                    }
                };
                mainHandler.postDelayed(prepareTimeoutRunnable, 5000L);
                remotePlayer.setOnPreparedListener(mp -> {
                    cancelPrepareTimeout();
                    mp.start();
                });
                remotePlayer.setOnCompletionListener(mp -> stopAdhanAndSelf());
                remotePlayer.setOnErrorListener((mp, what, extra) -> {
                    cancelPrepareTimeout();
                    playBundledOfflineAdhan();
                    return true;
                });
                remotePlayer.prepareAsync();
                return;
            } catch (Exception ignored) {
                cancelPrepareTimeout();
                playBundledOfflineAdhan();
                return;
            }
        }
        playBundledOfflineAdhan();
    }

    private void playBundledOfflineAdhan() {
        if (fallbackAttempted) {
            stopAdhanAndSelf();
            return;
        }
        fallbackAttempted = true;
        releasePlayer();
        try (AssetFileDescriptor afd = getResources().openRawResourceFd(R.raw.adhan_makkah)) {
            if (afd == null) {
                stopAdhanAndSelf();
                return;
            }
            mediaPlayer = new MediaPlayer();
            mediaPlayer.setAudioAttributes(
                    new AudioAttributes.Builder()
                            .setUsage(AudioAttributes.USAGE_ALARM)
                            .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                            .build()
            );
            mediaPlayer.setDataSource(afd.getFileDescriptor(), afd.getStartOffset(), afd.getLength());
            mediaPlayer.setOnCompletionListener(mp -> stopAdhanAndSelf());
            mediaPlayer.setOnErrorListener((mp, what, extra) -> {
                stopAdhanAndSelf();
                return true;
            });
            mediaPlayer.prepare();
            mediaPlayer.start();
        } catch (Exception ignored) {
            stopAdhanAndSelf();
        }
    }

    private void releasePlayer() {
        cancelPrepareTimeout();
        if (mediaPlayer != null) {
            try {
                if (mediaPlayer.isPlaying()) {
                    mediaPlayer.stop();
                }
            } catch (Exception ignored) {
            }
            try {
                mediaPlayer.release();
            } catch (Exception ignored) {
            }
            mediaPlayer = null;
        }
    }

    private void stopAdhanAndSelf() {
        releasePlayer();
        try {
            if (audioManager != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && focusRequest != null) {
                audioManager.abandonAudioFocusRequest(focusRequest);
            }
        } catch (Exception ignored) {
        }
        try {
            if (wakeLock != null && wakeLock.isHeld()) {
                wakeLock.release();
            }
        } catch (Exception ignored) {
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            stopForeground(STOP_FOREGROUND_REMOVE);
        } else {
            stopForeground(true);
        }
        stopSelf();
    }

    @Override
    public void onDestroy() {
        releasePlayer();
        try {
            if (wakeLock != null && wakeLock.isHeld()) {
                wakeLock.release();
            }
        } catch (Exception ignored) {
        }
        super.onDestroy();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
