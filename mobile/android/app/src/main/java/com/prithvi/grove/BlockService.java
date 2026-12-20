package com.prithvi.grove;

import android.accessibilityservice.AccessibilityService;
import android.content.Intent;
import android.content.SharedPreferences;
import android.view.accessibility.AccessibilityEvent;
import android.widget.Toast;

import java.util.Collections;

// sends you back to Grove when a blocked app comes to the front during a session
public class BlockService extends AccessibilityService {
    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        if (event.getEventType() != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED || event.getPackageName() == null) return;
        SharedPreferences p = getSharedPreferences(AppBlockPlugin.PREFS, MODE_PRIVATE);
        if (System.currentTimeMillis() > p.getLong("until", 0L)) return;
        if (!p.getStringSet("blocked", Collections.emptySet()).contains(event.getPackageName().toString())) return;
        Intent back = getPackageManager().getLaunchIntentForPackage(getPackageName());
        if (back != null) startActivity(back.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT));
        Toast.makeText(this, "Blocked until your session ends", Toast.LENGTH_SHORT).show();
    }

    @Override
    public void onInterrupt() {}
}
