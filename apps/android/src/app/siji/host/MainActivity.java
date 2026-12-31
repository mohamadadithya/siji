package app.siji.host;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.ConnectivityManager;
import android.net.LinkProperties;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.NetworkRequest;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

/**
 * Starts the server and shows the app's own screen, the web app's /host page: the address and
 * QR for the other phones, and buttons to play in the browser or stop the server. The host plays
 * in the browser like everyone else; this screen never shows the game.
 */
public final class MainActivity extends Activity {
  private static final int hotspotRequest = 1;
  private static final String hotspotPermission =
      Build.VERSION.SDK_INT >= 33
          ? "android.permission.NEARBY_WIFI_DEVICES"
          : "android.permission.ACCESS_FINE_LOCATION";

  private WebView page;
  private String loadedUrl;

  // Joining or leaving a Wi-Fi changes the address on the page, and whether it offers a hotspot.
  private final ConnectivityManager.NetworkCallback wifiChanges =
      new ConnectivityManager.NetworkCallback() {
        @Override
        public void onLinkPropertiesChanged(Network network, LinkProperties link) {
          runOnUiThread(MainActivity.this::show);
        }

        @Override
        public void onLost(Network network) {
          runOnUiThread(MainActivity.this::show);
        }
      };

  @SuppressLint("SetJavaScriptEnabled")
  @Override
  protected void onCreate(Bundle state) {
    super.onCreate(state);
    if (Build.VERSION.SDK_INT >= 33) {
      requestPermissions(new String[] {"android.permission.POST_NOTIFICATIONS"}, 0);
    }
    page = new WebView(this);
    page.setBackgroundColor(getColor(R.color.warung));
    page.setVerticalScrollBarEnabled(false);
    page.getSettings().setJavaScriptEnabled(true);
    page.getSettings().setDomStorageEnabled(true); // the web app reads its settings at load
    page.setWebViewClient(
        new WebViewClient() {
          @Override
          public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            return follow(request.getUrl());
          }

          // Handled, so Android does not kill the app and its server with the renderer.
          @Override
          public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            if (!isFinishing()) recreate();
            return true;
          }
        });
    setContentView(page);
    getSystemService(ConnectivityManager.class)
        .registerNetworkCallback(
            new NetworkRequest.Builder().addTransportType(NetworkCapabilities.TRANSPORT_WIFI).build(),
            wifiChanges);
    if (HostService.status != HostService.Status.RUNNING) HostService.start(this);
    if (Updater.version == null) Updater.check(this, this::show);
  }

  @Override
  protected void onResume() {
    super.onResume();
    // Stopped from the notification while this screen was in the background: opening it again
    // starts the server, like opening the app.
    if (HostService.status == HostService.Status.STOPPED) {
      loadedUrl = null;
      HostService.start(this);
    }
    HostService.onChange = this::show;
    show();
  }

  @Override
  protected void onPause() {
    HostService.onChange = null;
    super.onPause();
  }

  @Override
  protected void onDestroy() {
    getSystemService(ConnectivityManager.class).unregisterNetworkCallback(wifiChanges);
    page.destroy();
    super.onDestroy();
  }

  private void show() {
    switch (HostService.status) {
      case RUNNING:
        String url = hostUrl();
        if (url.equals(loadedUrl)) return;
        loadedUrl = url;
        page.loadUrl(url);
        break;
      case FAILED:
        toast(R.string.failed);
        finish();
        break;
      case STOPPED:
        // From the notification, with this screen open behind it.
        finishAndRemoveTask();
        break;
      default:
        break;
    }
  }

  /**
   * The page at the address the other phones open, so it shows the link and QR they can use:
   * the hotspot's address while it is on, with its name and password for the Wi-Fi QR, else the
   * Wi-Fi's. Without either the page gets 127.0.0.1 and offers the hotspot. A newer version on
   * the release adds update=<version>, and the page offers it; version=<version> is this one.
   */
  private String hostUrl() {
    String address = Hotspot.address != null ? Hotspot.address : HostService.wifiAddress(this);
    Uri.Builder url =
        Uri.parse("http://" + (address == null ? "127.0.0.1" : address) + ":" + HostService.port + "/host")
            .buildUpon();
    if (Hotspot.name != null) {
      url.appendQueryParameter("wifi", Hotspot.name).appendQueryParameter("security", Hotspot.security);
      if (Hotspot.password != null) url.appendQueryParameter("password", Hotspot.password);
    }
    url.appendQueryParameter("version", Updater.installedVersion(this));
    if (Updater.version != null) url.appendQueryParameter("update", Updater.version);
    return url.build().toString();
  }

  // The page's buttons: siji-host:copy copies the address, siji-host:hotspot and siji-host:wifi
  // turn the hotspot on and off, siji-host:update downloads and installs a newer version,
  // siji-host:stop stops the server and closes the app; any other
  // address is the game, which opens in the browser.
  private boolean follow(Uri link) {
    if (!"siji-host".equals(link.getScheme())) {
      startActivity(new Intent(Intent.ACTION_VIEW, link));
      return true;
    }
    switch (link.getSchemeSpecificPart()) {
      case "copy":
        copyAddress();
        break;
      case "hotspot":
        startHotspot();
        break;
      case "wifi":
        Hotspot.stop();
        break;
      case "update":
        Updater.start(this);
        toast(R.string.updateDownloading);
        break;
      default:
        HostService.stop(this);
        finishAndRemoveTask();
        break;
    }
    return true;
  }

  private void copyAddress() {
    ClipboardManager clipboard = getSystemService(ClipboardManager.class);
    String address =
        page.getUrl() == null
            ? ""
            : Uri.parse(page.getUrl()).buildUpon().path("/").clearQuery().build().toString();
    clipboard.setPrimaryClip(ClipData.newPlainText(getString(R.string.appName), address));
  }

  private void startHotspot() {
    if (checkSelfPermission(hotspotPermission) == PackageManager.PERMISSION_GRANTED) {
      Hotspot.start(this, () -> toast(R.string.hotspotFailed));
      return;
    }
    requestPermissions(new String[] {hotspotPermission}, hotspotRequest);
  }

  @Override
  public void onRequestPermissionsResult(int request, String[] permissions, int[] results) {
    if (request != hotspotRequest) return;
    if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) {
      Hotspot.start(this, () -> toast(R.string.hotspotFailed));
      return;
    }
    toast(R.string.hotspotPermission);
  }

  private void toast(int text) {
    Toast.makeText(this, text, Toast.LENGTH_LONG).show();
  }
}
