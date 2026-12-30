package app.siji.host;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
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
  private WebView page;
  private boolean loaded = false;

  @SuppressLint("SetJavaScriptEnabled")
  @Override
  protected void onCreate(Bundle state) {
    super.onCreate(state);
    if (Build.VERSION.SDK_INT >= 33) {
      requestPermissions(new String[] {"android.permission.POST_NOTIFICATIONS"}, 0);
    }
    page = new WebView(this);
    page.setBackgroundColor(getColor(R.color.kunyit));
    page.setVerticalScrollBarEnabled(false);
    page.getSettings().setJavaScriptEnabled(true);
    page.getSettings().setDomStorageEnabled(true); // the web app reads its settings at load
    page.setWebViewClient(
        new WebViewClient() {
          @Override
          public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            return follow(request.getUrl());
          }
        });
    setContentView(page);
    if (HostService.status != HostService.Status.RUNNING) HostService.start(this);
  }

  @Override
  protected void onResume() {
    super.onResume();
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
    page.destroy();
    super.onDestroy();
  }

  private void show() {
    switch (HostService.status) {
      case RUNNING:
        if (loaded) return;
        loaded = true;
        // The network address, so the page shows the link and QR the other phones can open.
        String address = HostService.networkAddress();
        String host = address == null ? "127.0.0.1" : address;
        page.loadUrl("http://" + host + ":" + HostService.port + "/host");
        break;
      case FAILED:
        Toast.makeText(this, R.string.failed, Toast.LENGTH_LONG).show();
        finish();
        break;
      default:
        break;
    }
  }

  // The page's buttons: siji-host:copy copies the address, siji-host:stop stops the server and
  // closes the app; any other address is the game, which opens in the browser.
  private boolean follow(Uri link) {
    if ("siji-host".equals(link.getScheme())) {
      if ("copy".equals(link.getSchemeSpecificPart())) {
        ClipboardManager clipboard = getSystemService(ClipboardManager.class);
        String address = page.getUrl() == null ? "" : Uri.parse(page.getUrl()).buildUpon().path("/").build().toString();
        clipboard.setPrimaryClip(ClipData.newPlainText(getString(R.string.appName), address));
        return true;
      }
      HostService.stop(this);
      finishAndRemoveTask();
      return true;
    }
    startActivity(new Intent(Intent.ACTION_VIEW, link));
    return true;
  }
}
