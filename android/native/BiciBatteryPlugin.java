package cl.krlo85.salidasbici;

import android.app.ActivityManager;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.BatteryManager;
import android.os.Build;
import android.os.PowerManager;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * BiciCleteam · batería del teléfono para el monitor de energía de la navegación (docs/COPILOTO.md, etapa de batería).
 * El WebView de Android no entrega navigator.getBattery(); este complemento lee el aviso «pegajoso» ACTION_BATTERY_CHANGED
 * del sistema (sin registrar un receptor y sin permisos): nivel, si está cargando y temperatura. Solo lectura.
 */
@CapacitorPlugin(name = "BiciBattery")
public class BiciBatteryPlugin extends Plugin {

    @PluginMethod
    public void get(PluginCall call) {
        Intent b = ContextCompat.registerReceiver(getContext(), null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED), ContextCompat.RECEIVER_NOT_EXPORTED);
        if (b == null) {
            call.reject("Android no informó el estado de la batería");
            return;
        }
        int level = b.getIntExtra(BatteryManager.EXTRA_LEVEL, -1);
        int scale = b.getIntExtra(BatteryManager.EXTRA_SCALE, -1);
        int status = b.getIntExtra(BatteryManager.EXTRA_STATUS, -1);
        int plugged = b.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0);
        int temp = b.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, Integer.MIN_VALUE);
        if (level < 0 || scale <= 0) {
            call.reject("Nivel de batería no disponible");
            return;
        }
        JSObject r = new JSObject();
        r.put("level", Math.round(level * 100f / scale));
        r.put("charging", plugged != 0 || status == BatteryManager.BATTERY_STATUS_CHARGING || status == BatteryManager.BATTERY_STATUS_FULL);
        if (temp != Integer.MIN_VALUE) r.put("temp", temp / 10.0);
        BatteryManager bm = (BatteryManager) getContext().getSystemService(Context.BATTERY_SERVICE);
        if (bm != null) {
            int now = bm.getIntProperty(BatteryManager.BATTERY_PROPERTY_CURRENT_NOW);
            if (now != Integer.MIN_VALUE && now != 0) r.put("currentUa", now);
        }
        call.resolve(r);
    }

    /** ¿Android puede cortar la grabación con la pantalla apagada? Solo lee el estado; cambiarlo es decisión del usuario en Ajustes. */
    @PluginMethod
    public void background(PluginCall call) {
        Context c = getContext();
        PowerManager pm = (PowerManager) c.getSystemService(Context.POWER_SERVICE);
        ActivityManager am = (ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE);
        if (pm == null || am == null) {
            call.reject("Android no informó el estado de segundo plano");
            return;
        }
        boolean p = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P;
        int loc = p ? pm.getLocationPowerSaveMode() : PowerManager.LOCATION_MODE_NO_CHANGE;
        JSObject r = new JSObject();
        r.put("optimized", !pm.isIgnoringBatteryOptimizations(c.getPackageName()));
        r.put("restricted", p && am.isBackgroundRestricted());
        r.put("saver", pm.isPowerSaveMode());
        r.put("gpsOff", loc == PowerManager.LOCATION_MODE_GPS_DISABLED_WHEN_SCREEN_OFF || loc == PowerManager.LOCATION_MODE_ALL_DISABLED_WHEN_SCREEN_OFF);
        call.resolve(r);
    }
}
