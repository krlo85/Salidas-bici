package cl.krlo85.salidasbici;

import android.app.Activity;
import androidx.activity.result.ActivityResult;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.IntentSenderRequest;
import androidx.activity.result.contract.ActivityResultContracts;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.ClearTokenRequest;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.common.api.Scope;
import java.util.Collections;

/**
 * BiciCleteam · permiso de Google Drive para el respaldo (docs/DRIVE.md).
 * Google no deja iniciar sesión dentro del WebView; aquí lo hace Google Play Services con la cuenta del teléfono.
 * Solo pide drive.appdata: la carpeta privada de la app, sin acceso al resto del Drive. No guarda nada: entrega a la app un
 * token de acceso de corta duración. Google reconoce la app por su nombre de paquete y su firma; no hay claves en el código.
 */
@CapacitorPlugin(name = "BiciDrive")
public class BiciDrivePlugin extends Plugin {

    private static final String SCOPE = "https://www.googleapis.com/auth/drive.appdata";
    private ActivityResultLauncher<IntentSenderRequest> launcher;
    private PluginCall pending;

    @Override
    public void load() {
        launcher = getBridge().registerForActivityResult(new ActivityResultContracts.StartIntentSenderForResult(), this::onResult);
    }

    /** interactive=false: solo si el permiso ya está dado (si no, responde need=true sin abrir nada). */
    @PluginMethod
    public void token(PluginCall call) {
        boolean interactive = Boolean.TRUE.equals(call.getBoolean("interactive", false));
        AuthorizationRequest req = AuthorizationRequest.builder().setRequestedScopes(Collections.singletonList(new Scope(SCOPE))).build();
        Identity.getAuthorizationClient(getActivity())
            .authorize(req)
            .addOnSuccessListener(r -> {
                if (!r.hasResolution()) {
                    deliver(call, r);
                    return;
                }
                if (!interactive || r.getPendingIntent() == null) {
                    JSObject o = new JSObject();
                    o.put("need", true);
                    call.resolve(o);
                    return;
                }
                if (pending != null) pending.reject("Se abrió otra solicitud", "cancel");
                pending = call;
                try {
                    launcher.launch(new IntentSenderRequest.Builder(r.getPendingIntent().getIntentSender()).build());
                } catch (Exception e) {
                    pending = null;
                    fail(call, e);
                }
            })
            .addOnFailureListener(e -> fail(call, e));
    }

    /** Olvida un token vencido, para que el próximo sea nuevo. */
    @PluginMethod
    public void clear(PluginCall call) {
        String t = call.getString("token", "");
        if (t == null || t.isEmpty()) {
            call.resolve();
            return;
        }
        Identity.getAuthorizationClient(getActivity())
            .clearToken(ClearTokenRequest.builder().setToken(t).build())
            .addOnCompleteListener(x -> call.resolve());
    }

    private void onResult(ActivityResult res) {
        PluginCall call = pending;
        pending = null;
        if (call == null) return;
        if (res.getResultCode() != Activity.RESULT_OK && res.getData() == null) {
            call.reject("Cancelado", "cancel");
            return;
        }
        try {
            deliver(call, Identity.getAuthorizationClient(getActivity()).getAuthorizationResultFromIntent(res.getData()));
        } catch (Exception e) {
            fail(call, e);
        }
    }

    private void deliver(PluginCall call, AuthorizationResult r) {
        if (r.getAccessToken() == null) {
            call.reject("Google no entregó el permiso", "sin-token");
            return;
        }
        JSObject o = new JSObject();
        o.put("token", r.getAccessToken());
        call.resolve(o);
    }

    private void fail(PluginCall call, Exception e) {
        int code = e instanceof ApiException ? ((ApiException) e).getStatusCode() : 0;
        call.reject(String.valueOf(e.getMessage()), code == 16 ? "cancel" : String.valueOf(code));
    }
}
