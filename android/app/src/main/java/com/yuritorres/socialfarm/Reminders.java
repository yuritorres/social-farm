package com.yuritorres.socialfarm;

import android.Manifest;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.util.Log;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Avisa na hora de cada postagem, mesmo com o aplicativo fechado. */
public final class Reminders extends BroadcastReceiver {
    private static final String TAG = "SocialFarm";
    private static final String CHANNEL = "postagens";
    private static final String LIST = "avisos";
    private static final String ID = "id";

    @Override
    public void onReceive(Context context, Intent intent) {
        // Reiniciar ou atualizar o celular apaga os alarmes; os que venceram com ele desligado saem agora.
        synchronized (Reminders.class) {
            fire(context, intent.getIntExtra(ID, 0));
        }
    }

    private static void fire(Context context, int id) {
        JSONArray remaining = new JSONArray();
        try {
            JSONArray reminders = read(context);
            for (int index = 0; index < reminders.length(); index++) {
                JSONObject reminder = reminders.getJSONObject(index);
                if (reminder.getInt("id") == id || reminder.getLong("at") <= System.currentTimeMillis()) show(context, reminder);
                else remaining.put(reminder);
            }
            store(context, remaining);
            schedule(context, remaining);
        } catch (JSONException error) {
            Log.e(TAG, "Lista de avisos ilegível", error);
        }
    }

    /** Troca a lista inteira: o que saiu dela perde o alarme. */
    static synchronized void replace(Context context, String json) throws JSONException {
        JSONArray next = new JSONArray(json);
        JSONArray previous = read(context);
        for (int index = 0; index < previous.length(); index++)
            alarms(context).cancel(alarm(context, previous.getJSONObject(index).getInt("id")));
        store(context, next);
        schedule(context, next);
    }

    static boolean allowed(Context context) {
        return notifications(context).areNotificationsEnabled();
    }

    private static void schedule(Context context, JSONArray reminders) throws JSONException {
        AlarmManager alarms = alarms(context);
        boolean exact = Build.VERSION.SDK_INT < 31 || alarms.canScheduleExactAlarms();
        for (int index = 0; index < reminders.length(); index++) {
            JSONObject reminder = reminders.getJSONObject(index);
            PendingIntent alarm = alarm(context, reminder.getInt("id"));
            long at = reminder.getLong("at");
            if (exact) alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, alarm);
            else alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, alarm);
        }
    }

    private static PendingIntent alarm(Context context, int id) {
        return PendingIntent.getBroadcast(context, id, new Intent(context, Reminders.class).putExtra(ID, id),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static void show(Context context, JSONObject reminder) throws JSONException {
        if (Build.VERSION.SDK_INT >= 33 && context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                != android.content.pm.PackageManager.PERMISSION_GRANTED) return;
        int id = reminder.getInt("id");
        NotificationManager manager = notifications(context);
        manager.createNotificationChannel(new NotificationChannel(CHANNEL, "Postagens", NotificationManager.IMPORTANCE_HIGH));
        Intent open = new Intent(context, MainActivity.class).setAction(MainActivity.OPEN_POSTS)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        String text = reminder.getString("text");
        manager.notify(id, new Notification.Builder(context, CHANNEL)
                .setSmallIcon(R.drawable.ic_persona)
                .setContentTitle(reminder.getString("title"))
                .setContentText(text)
                .setStyle(new Notification.BigTextStyle().bigText(text))
                .setContentIntent(PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_IMMUTABLE))
                .setAutoCancel(true)
                .build());
    }

    private static JSONArray read(Context context) throws JSONException {
        return new JSONArray(preferences(context).getString(LIST, "[]"));
    }

    private static void store(Context context, JSONArray reminders) {
        preferences(context).edit().putString(LIST, reminders.toString()).commit();
    }

    private static SharedPreferences preferences(Context context) {
        return context.getSharedPreferences("avisos", Context.MODE_PRIVATE);
    }

    private static AlarmManager alarms(Context context) {
        return context.getSystemService(AlarmManager.class);
    }

    private static NotificationManager notifications(Context context) {
        return context.getSystemService(NotificationManager.class);
    }
}
