package app.siji.host;

import android.app.DownloadManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.widget.Toast;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

/**
 * Finds a newer Siji Host on the newest GitHub Release, then downloads it and hands it to the
 * Android installer, which installs it over this one (same release key). The check needs the
 * internet, so on a hotspot without it nothing is offered.
 */
final class Updater {
  // The same release the site's download page (/unduh) links to.
  private static final String latestRelease =
      "https://api.github.com/repos/mohamadadithya/siji/releases/latest";
  private static final String latestApk =
      "https://github.com/mohamadadithya/siji/releases/latest/download/siji-host.apk";
  private static final String apkName = "siji-host-update.apk";

  /** The newer version on the release, or null while none is known (main thread only). */
  static String version;

  private static long download = -1;

  private Updater() {}

  /** Asks GitHub once per app start; onFound runs on the main thread when there is a newer one. */
  static void check(Context context, Runnable onFound) {
    String installed = installedVersion(context);
    Handler main = new Handler(Looper.getMainLooper());
    new Thread(
            () -> {
              try {
                String tag = new JSONObject(get(latestRelease)).getString("tag_name");
                String latest = tag.startsWith("v") ? tag.substring(1) : tag;
                if (compare(latest, installed) <= 0) return;
                main.post(
                    () -> {
                      version = latest;
                      onFound.run();
                    });
              } catch (Exception offline) {
                // No internet, or GitHub refused: the app works the same without the check.
              }
            })
        .start();
  }

  /** Downloads the APK with a progress notification, then opens the installer on it. */
  static void start(Context context) {
    if (download != -1) return;
    Context app = context.getApplicationContext();
    DownloadManager downloads = app.getSystemService(DownloadManager.class);
    File old = new File(app.getExternalFilesDir(null), apkName);
    if (old.exists() && !old.delete()) return;
    DownloadManager.Request request =
        new DownloadManager.Request(Uri.parse(latestApk))
            .setTitle(app.getString(R.string.updateDownloading))
            .setMimeType("application/vnd.android.package-archive")
            .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE)
            .setDestinationInExternalFilesDir(app, null, apkName);
    download = downloads.enqueue(request);
    BroadcastReceiver done =
        new BroadcastReceiver() {
          @Override
          public void onReceive(Context context, Intent intent) {
            if (intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1) != download) return;
            app.unregisterReceiver(this);
            Uri apk = downloads.getUriForDownloadedFile(download);
            download = -1;
            if (apk == null) {
              Toast.makeText(app, R.string.updateFailed, Toast.LENGTH_LONG).show();
              return;
            }
            // Android asks once to allow installs from Siji Host, then shows the installer.
            app.startActivity(
                new Intent(Intent.ACTION_VIEW)
                    .setDataAndType(apk, "application/vnd.android.package-archive")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK));
          }
        };
    IntentFilter completed = new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE);
    // The download provider is another app, so the receiver must be exported on Android 13+.
    if (Build.VERSION.SDK_INT >= 33) {
      app.registerReceiver(done, completed, Context.RECEIVER_EXPORTED);
    } else {
      app.registerReceiver(done, completed);
    }
  }

  private static String installedVersion(Context context) {
    try {
      return context.getPackageManager().getPackageInfo(context.getPackageName(), 0).versionName;
    } catch (Exception impossible) {
      return "0";
    }
  }

  /** Compares dotted versions number by number: 1.10 is newer than 1.9. */
  static int compare(String a, String b) {
    String[] left = a.split("\\.");
    String[] right = b.split("\\.");
    for (int i = 0; i < Math.max(left.length, right.length); i++) {
      int difference = part(left, i) - part(right, i);
      if (difference != 0) return difference;
    }
    return 0;
  }

  private static int part(String[] parts, int index) {
    if (index >= parts.length) return 0;
    try {
      return Integer.parseInt(parts[index]);
    } catch (NumberFormatException notNumber) {
      return 0;
    }
  }

  private static String get(String address) throws Exception {
    HttpURLConnection connection = (HttpURLConnection) new URL(address).openConnection();
    connection.setConnectTimeout(5000);
    connection.setReadTimeout(5000);
    connection.setRequestProperty("Accept", "application/vnd.github+json");
    connection.setRequestProperty("User-Agent", "Siji-Host");
    try (InputStream body = connection.getInputStream()) {
      ByteArrayOutputStream bytes = new ByteArrayOutputStream();
      byte[] buffer = new byte[8192];
      for (int read; (read = body.read(buffer)) != -1; ) bytes.write(buffer, 0, read);
      return bytes.toString(StandardCharsets.UTF_8.name());
    } finally {
      connection.disconnect();
    }
  }
}
