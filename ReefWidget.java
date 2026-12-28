package fit.ritm.daily;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ShortcutInfo;
import android.content.pm.ShortcutManager;
import android.graphics.drawable.Icon;
import android.widget.RemoteViews;
import java.util.ArrayList;
import java.util.List;

/** Launcher links only. No preferences, sensor or diary access in this component. */
public final class ReefWidget extends AppWidgetProvider {
    private static final String PREFIX = "fit.ritm.daily.OPEN_";
    private static final String[] ACTIONS = {"chat", "food", "note", "shop"};
    private static final int[] LABELS = {R.string.quick_chat, R.string.quick_food,
            R.string.quick_note, R.string.quick_shop};
    private static final int[] FULL = {R.string.quick_chat, R.string.quick_food_full,
            R.string.quick_note_full, R.string.quick_shop_full};
    private static final int[] ICONS = {R.mipmap.launcher, R.drawable.short_food,
            R.drawable.short_note, R.drawable.short_shop};
    private static final int[] VIEWS = {R.id.to_chat, R.id.to_food, R.id.to_note, R.id.to_shop};

    static String destination(String action) {
        for (String name : ACTIONS) if ((PREFIX + name).equals(action)) return name;
        return "";
    }

    private static Intent open(Context context, String name) {
        return new Intent(context, Main.class).setAction(PREFIX + name)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
    }

    @Override public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        RemoteViews view = new RemoteViews(context.getPackageName(), R.layout.reef_home);
        for (int i = 0; i < ACTIONS.length; i++) {
            view.setOnClickPendingIntent(VIEWS[i], PendingIntent.getActivity(context, 7400 + i,
                    open(context, ACTIONS[i]), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        }
        manager.updateAppWidget(ids, view);
    }

    static boolean requestPin(Main app) {
        if (!app.unlocked || !app.hasWindowFocus() || app.isFinishing()) return false;
        try {
            AppWidgetManager manager = AppWidgetManager.getInstance(app);
            return manager.isRequestPinAppWidgetSupported() && manager.requestPinAppWidget(
                    new ComponentName(app, ReefWidget.class), null, null);
        } catch (RuntimeException unavailable) {
            return false;
        }
    }

    // Dynamic shortcuts avoid clearing a running task with an incomplete entry.
    // Re-publish only if the launcher is missing an action. Labels never vary by profile.
    static void publishShortcuts(Context context) {
        try {
            ShortcutManager manager = context.getSystemService(ShortcutManager.class);
            if (manager == null || manager.isRateLimitingActive()) return;
            int count = Math.min(ACTIONS.length, manager.getMaxShortcutCountPerActivity());
            if (count <= 0) return;
            List<ShortcutInfo> existing = manager.getDynamicShortcuts();
            ArrayList<ShortcutInfo> missing = new ArrayList<>();
            for (int i = 0; i < count; i++) {
                String name = ACTIONS[i];
                boolean found = false;
                for (ShortcutInfo item : existing) if (name.equals(item.getId())) found = true;
                if (found) continue;
                missing.add(new ShortcutInfo.Builder(context, name)
                        .setShortLabel(context.getString(LABELS[i]))
                        .setLongLabel(context.getString(FULL[i]))
                        .setIcon(Icon.createWithResource(context, ICONS[i]))
                        .setRank(i).setIntent(open(context, name)).build());
            }
            if (!missing.isEmpty()) manager.addDynamicShortcuts(missing);
        } catch (RuntimeException unavailable) {
            // Profile or launcher restrictions must not prevent use of the diary.
        }
    }
}
