package cl.krlo85.salidasbici;

import android.app.Activity;
import android.content.BroadcastReceiver;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.database.Cursor;
import android.hardware.usb.UsbDevice;
import android.hardware.usb.UsbManager;
import android.net.Uri;
import android.os.Build;
import android.provider.DocumentsContract;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;

/**
 * BiciCleteam · USB OTG del ciclocomputador (BSC200). Ver docs/BSC200.md (etapa 4).
 * - Carpeta elegida por el usuario con el selector del sistema (Storage Access Framework): sirve si Android muestra el BSC200
 *   como almacenamiento USB o como dispositivo MTP. No usa transferencias USB a bajo nivel ni supone que sea un puerto serie.
 * - Avisos de conexión y desconexión USB (solo lectura de la lista de dispositivos, sin pedir permiso USB).
 * - Todo el trabajo con archivos corre en el hilo de plugins de Capacitor, no en el hilo principal.
 */
@CapacitorPlugin(name = "BiciUsb")
public class BiciUsbPlugin extends Plugin {

    private static final long MAX_BYTES = 20L * 1024 * 1024;
    private static final String DIR = DocumentsContract.Document.MIME_TYPE_DIR;
    private BroadcastReceiver usbRx;

    @Override
    public void load() {
        usbRx = new BroadcastReceiver() {
            @Override
            public void onReceive(Context c, Intent i) {
                JSObject o = describe(device(i));
                o.put("attached", UsbManager.ACTION_USB_DEVICE_ATTACHED.equals(i.getAction()));
                notifyListeners("usb", o);
            }
        };
        IntentFilter f = new IntentFilter();
        f.addAction(UsbManager.ACTION_USB_DEVICE_ATTACHED);
        f.addAction(UsbManager.ACTION_USB_DEVICE_DETACHED);
        try {
            /* avisos del sistema (no los puede enviar otra app); ContextCompat elige la forma correcta según la versión de Android */
            ContextCompat.registerReceiver(getContext(), usbRx, f, ContextCompat.RECEIVER_EXPORTED);
        } catch (Exception e) {
            usbRx = null;
        }
    }

    @Override
    protected void handleOnDestroy() {
        if (usbRx != null) {
            try {
                getContext().unregisterReceiver(usbRx);
            } catch (Exception e) {
                // ya no estaba registrado
            }
            usbRx = null;
        }
    }

    @SuppressWarnings("deprecation")
    private static UsbDevice device(Intent i) {
        if (Build.VERSION.SDK_INT >= 33) {
            return i.getParcelableExtra(UsbManager.EXTRA_DEVICE, UsbDevice.class);
        }
        return i.getParcelableExtra(UsbManager.EXTRA_DEVICE);
    }

    /** datos que se pueden leer sin permiso USB; tipo: 8 = almacenamiento masivo, 6 = imagen/MTP */
    private static JSObject describe(UsbDevice d) {
        JSObject o = new JSObject();
        if (d == null) return o;
        o.put("vendorId", d.getVendorId());
        o.put("productId", d.getProductId());
        o.put("path", d.getDeviceName());
        String product = null;
        try {
            product = d.getProductName();
        } catch (Exception e) {
            // en Android 10 o más pide permiso USB: no se pide
        }
        if (product != null) o.put("product", product);
        JSArray kinds = new JSArray();
        for (int k = 0; k < d.getInterfaceCount(); k++) kinds.put(d.getInterface(k).getInterfaceClass());
        o.put("classes", kinds);
        return o;
    }

    @PluginMethod
    public void devices(PluginCall call) {
        JSArray list = new JSArray();
        try {
            UsbManager m = (UsbManager) getContext().getSystemService(Context.USB_SERVICE);
            if (m != null) for (UsbDevice d : m.getDeviceList().values()) list.put(describe(d));
        } catch (Exception e) {
            call.reject("No se pudo leer la lista de dispositivos USB: " + e.getMessage());
            return;
        }
        JSObject o = new JSObject();
        o.put("devices", list);
        call.resolve(o);
    }

    /** el usuario elige la carpeta (la raíz del BSC200 o su carpeta iGPSPORT); el permiso queda guardado */
    @PluginMethod
    public void pickFolder(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        i.addFlags(
            Intent.FLAG_GRANT_READ_URI_PERMISSION |
            Intent.FLAG_GRANT_WRITE_URI_PERMISSION |
            Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION
        );
        startActivityForResult(call, i, "folderPicked");
    }

    @ActivityCallback
    private void folderPicked(PluginCall call, ActivityResult r) {
        if (call == null) return;
        Intent data = r.getData();
        if (r.getResultCode() != Activity.RESULT_OK || data == null || data.getData() == null) {
            call.reject("Cancelado", "CANCEL");
            return;
        }
        Uri tree = data.getData();
        try {
            getContext()
                .getContentResolver()
                .takePersistableUriPermission(tree, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        } catch (Exception e) {
            // sin permiso persistente: sirve mientras la app esté abierta
        }
        JSObject o = new JSObject();
        o.put("uri", tree.toString());
        String root = DocumentsContract.getTreeDocumentId(tree);
        o.put("name", nameOf(DocumentsContract.buildDocumentUriUsingTree(tree, root)));
        call.resolve(o);
    }

    private String nameOf(Uri doc) {
        try (Cursor c = getContext().getContentResolver().query(doc, new String[] { DocumentsContract.Document.COLUMN_DISPLAY_NAME }, null, null, null)) {
            if (c != null && c.moveToFirst()) return c.getString(0);
        } catch (Exception e) {
            // sin nombre
        }
        return "";
    }

    /** id del documento de una subcarpeta («iGPSPORT/Activities»), sin distinguir mayúsculas; null si no existe y no se crea */
    private String resolve(Uri tree, String path, boolean create) throws Exception {
        String id = DocumentsContract.getTreeDocumentId(tree);
        if (path == null || path.isEmpty()) return id;
        ContentResolver cr = getContext().getContentResolver();
        for (String part : path.split("/")) {
            if (part.isEmpty()) continue;
            String found = null;
            Uri kids = DocumentsContract.buildChildDocumentsUriUsingTree(tree, id);
            try (
                Cursor c = cr.query(
                    kids,
                    new String[] { DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME, DocumentsContract.Document.COLUMN_MIME_TYPE },
                    null,
                    null,
                    null
                )
            ) {
                while (c != null && c.moveToNext()) {
                    if (part.equalsIgnoreCase(c.getString(1)) && DIR.equals(c.getString(2))) {
                        found = c.getString(0);
                        break;
                    }
                }
            }
            if (found == null) {
                if (!create) return null;
                Uri made = DocumentsContract.createDocument(cr, DocumentsContract.buildDocumentUriUsingTree(tree, id), DIR, part);
                if (made == null) throw new Exception("No se pudo crear la carpeta " + part);
                found = DocumentsContract.getDocumentId(made);
            }
            id = found;
        }
        return id;
    }

    /** archivos de una carpeta: {found, files:[{uri, name, size, mtime, dir}]} */
    @PluginMethod
    public void list(PluginCall call) {
        try {
            Uri tree = Uri.parse(call.getString("uri", ""));
            String id = resolve(tree, call.getString("path", ""), false);
            JSObject o = new JSObject();
            JSArray files = new JSArray();
            o.put("found", id != null);
            if (id != null) {
                Uri kids = DocumentsContract.buildChildDocumentsUriUsingTree(tree, id);
                String[] cols = {
                    DocumentsContract.Document.COLUMN_DOCUMENT_ID,
                    DocumentsContract.Document.COLUMN_DISPLAY_NAME,
                    DocumentsContract.Document.COLUMN_MIME_TYPE,
                    DocumentsContract.Document.COLUMN_SIZE,
                    DocumentsContract.Document.COLUMN_LAST_MODIFIED
                };
                try (Cursor c = getContext().getContentResolver().query(kids, cols, null, null, null)) {
                    while (c != null && c.moveToNext()) {
                        JSObject f = new JSObject();
                        f.put("uri", DocumentsContract.buildDocumentUriUsingTree(tree, c.getString(0)).toString());
                        f.put("name", c.getString(1));
                        f.put("dir", DIR.equals(c.getString(2)));
                        f.put("size", c.isNull(3) ? 0 : c.getLong(3));
                        f.put("mtime", c.isNull(4) ? 0 : c.getLong(4));
                        files.put(f);
                    }
                }
            }
            o.put("files", files);
            call.resolve(o);
        } catch (Exception e) {
            call.reject(msg("No se pudo leer la carpeta", e));
        }
    }

    /** lee un archivo: {data (base64), size} */
    @PluginMethod
    public void read(PluginCall call) {
        try (InputStream in = getContext().getContentResolver().openInputStream(Uri.parse(call.getString("uri", "")))) {
            if (in == null) throw new Exception("sin acceso");
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] b = new byte[65536];
            long n = 0;
            for (int r; (r = in.read(b)) > 0; ) {
                n += r;
                if (n > MAX_BYTES) throw new Exception("el archivo pesa más de 20 MB");
                out.write(b, 0, r);
            }
            JSObject o = new JSObject();
            o.put("data", Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP));
            o.put("size", n);
            call.resolve(o);
        } catch (Exception e) {
            call.reject(msg("No se pudo leer el archivo", e));
        }
    }

    /**
     * escribe un archivo en una subcarpeta (la crea si falta). Si ya existe uno con el mismo nombre, se reemplaza.
     * Si la escritura se corta (p. ej. se desconecta el cable), se borra el archivo a medias. Devuelve {uri, size}
     */
    @PluginMethod
    public void write(PluginCall call) {
        ContentResolver cr = getContext().getContentResolver();
        Uri made = null;
        try {
            Uri tree = Uri.parse(call.getString("uri", ""));
            String name = call.getString("name", "");
            byte[] data = Base64.decode(call.getString("data", ""), Base64.DEFAULT);
            if (name.isEmpty() || data.length == 0) throw new Exception("falta el nombre o el contenido");
            String dir = resolve(tree, call.getString("path", ""), true);
            Uri kids = DocumentsContract.buildChildDocumentsUriUsingTree(tree, dir);
            try (
                Cursor c = cr.query(kids, new String[] { DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME }, null, null, null)
            ) {
                while (c != null && c.moveToNext()) {
                    if (name.equalsIgnoreCase(c.getString(1))) DocumentsContract.deleteDocument(cr, DocumentsContract.buildDocumentUriUsingTree(tree, c.getString(0)));
                }
            }
            made = DocumentsContract.createDocument(cr, DocumentsContract.buildDocumentUriUsingTree(tree, dir), "application/octet-stream", name);
            if (made == null) throw new Exception("no se pudo crear el archivo");
            try (OutputStream out = cr.openOutputStream(made, "w")) {
                if (out == null) throw new Exception("sin acceso de escritura");
                out.write(data);
                out.flush();
            }
            JSObject o = new JSObject();
            o.put("uri", made.toString());
            o.put("size", data.length);
            o.put("name", nameOf(made));
            call.resolve(o);
        } catch (Exception e) {
            if (made != null) {
                try {
                    DocumentsContract.deleteDocument(cr, made);
                } catch (Exception x) {
                    // ya no se puede borrar (cable desconectado)
                }
            }
            call.reject(msg("No se pudo escribir en el ciclocomputador", e));
        }
    }

    private static String msg(String what, Exception e) {
        String m = e.getMessage();
        return what + (m != null && !m.isEmpty() ? ": " + m : "");
    }
}
