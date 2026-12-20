package com.prithvi.grove;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.provider.Settings;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.TreeMap;

// the web side picks which apps to block; BlockService reads the same prefs and does the blocking
@CapacitorPlugin(name = "AppBlock")
public class AppBlockPlugin extends Plugin {
    static final String PREFS = "grove.block";

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    @PluginMethod
    public void apps(PluginCall call) {
        PackageManager pm = getContext().getPackageManager();
        Intent launcher = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
        List<ResolveInfo> found = pm.queryIntentActivities(launcher, 0);
        TreeMap<String, String> byName = new TreeMap<>(String.CASE_INSENSITIVE_ORDER);
        for (ResolveInfo r : found) {
            String pkg = r.activityInfo.packageName;
            if (pkg.equals(getContext().getPackageName())) continue;
            byName.put(r.loadLabel(pm).toString(), pkg);
        }
        JSArray out = new JSArray();
        for (String name : byName.keySet()) out.put(new JSObject().put("name", name).put("pkg", byName.get(name)));
        call.resolve(new JSObject().put("apps", out));
    }

    @PluginMethod
    public void status(PluginCall call) {
        String on = Settings.Secure.getString(getContext().getContentResolver(), Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
        String me = getContext().getPackageName() + "/" + BlockService.class.getName();
        call.resolve(new JSObject().put("enabled", on != null && on.contains(me)));
    }

    @PluginMethod
    public void openSettings(PluginCall call) {
        getContext().startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        call.resolve();
    }

    @PluginMethod
    public void start(PluginCall call) throws Exception {
        JSArray list = call.getArray("packages", new JSArray());
        Set<String> pkgs = new HashSet<>();
        for (int i = 0; i < list.length(); i++) pkgs.add(list.getString(i));
        prefs().edit().putStringSet("blocked", pkgs).putLong("until", call.getLong("until", 0L)).apply();
        call.resolve();
    }

    // the strips behind the status and navigation bars show the window background, so it follows the page colour
    @PluginMethod
    public void setBars(PluginCall call) {
        int color = android.graphics.Color.parseColor(call.getString("color", "#eaf4f3"));
        boolean light = call.getBoolean("light", true);
        getActivity().runOnUiThread(() -> {
            android.view.Window w = getActivity().getWindow();
            w.getDecorView().setBackgroundColor(color);
            androidx.core.view.WindowInsetsControllerCompat c = androidx.core.view.WindowCompat.getInsetsController(w, w.getDecorView());
            c.setAppearanceLightStatusBars(light);
            c.setAppearanceLightNavigationBars(light);
        });
        call.resolve();
    }

    @PluginMethod
    public void orient(PluginCall call) {
        int o = call.getBoolean("landscape", false) ? android.content.pm.ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE : android.content.pm.ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED;
        getActivity().runOnUiThread(() -> getActivity().setRequestedOrientation(o));
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        prefs().edit().putLong("until", 0L).apply();
        call.resolve();
    }
}
