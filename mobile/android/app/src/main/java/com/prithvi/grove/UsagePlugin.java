package com.prithvi.grove;

import android.app.AppOpsManager;
import android.app.usage.UsageStats;
import android.app.usage.UsageStatsManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Process;
import android.provider.Settings;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.Map;

// phone screen time per app, for the "how much of my phone time was intentional" card in Insights
@CapacitorPlugin(name = "Usage")
public class UsagePlugin extends Plugin {
    private boolean granted() {
        AppOpsManager ops = (AppOpsManager) getContext().getSystemService(Context.APP_OPS_SERVICE);
        int mode = android.os.Build.VERSION.SDK_INT >= 29
            ? ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), getContext().getPackageName())
            : ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), getContext().getPackageName());
        return mode == AppOpsManager.MODE_ALLOWED;
    }

    @PluginMethod
    public void access(PluginCall call) {
        call.resolve(new JSObject().put("granted", granted()));
    }

    @PluginMethod
    public void openSettings(PluginCall call) {
        getContext().startActivity(new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        call.resolve();
    }

    @PluginMethod
    public void usage(PluginCall call) {
        if (!granted()) { call.reject("usage access not granted"); return; }
        long from = call.getLong("from", 0L), to = call.getLong("to", System.currentTimeMillis());
        UsageStatsManager usm = (UsageStatsManager) getContext().getSystemService(Context.USAGE_STATS_SERVICE);
        PackageManager pm = getContext().getPackageManager();
        JSArray apps = new JSArray();
        long total = 0;
        for (Map.Entry<String, UsageStats> e : usm.queryAndAggregateUsageStats(from, to).entrySet()) {
            long ms = e.getValue().getTotalTimeInForeground();
            // only apps with a launcher icon: skips the home screen, keyboard and system services
            if (ms < 60000 || pm.getLaunchIntentForPackage(e.getKey()) == null) continue;
            String name = e.getKey();
            try { name = pm.getApplicationLabel(pm.getApplicationInfo(e.getKey(), 0)).toString(); } catch (PackageManager.NameNotFoundException ignored) {}
            apps.put(new JSObject().put("pkg", e.getKey()).put("name", name).put("ms", ms));
            total += ms;
        }
        call.resolve(new JSObject().put("apps", apps).put("total", total));
    }
}
