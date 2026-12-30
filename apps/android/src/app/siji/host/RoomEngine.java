package app.siji.host;

import android.annotation.SuppressLint;
import android.content.Context;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import org.json.JSONException;
import org.json.JSONObject;
import org.json.JSONTokener;

/**
 * Runs the room rules (apps/lan/dist/room-host.js) in a hidden WebView. The bundle needs no
 * timers, network or crypto: every event carries the time and random bytes it needs. Use it on
 * the main thread only.
 */
final class RoomEngine {
  interface Result {
    /** The result as JSON text, or null when the bundle threw. */
    void accept(String json);
  }

  private final WebView webView;
  private boolean loaded = false;

  @SuppressLint("SetJavaScriptEnabled")
  RoomEngine(Context context, final String bundle, final Runnable ready, final Runnable gone) {
    webView = new WebView(context);
    webView.getSettings().setJavaScriptEnabled(true);
    webView.setWebViewClient(
        new WebViewClient() {
          // Handled, so Android does not kill the app with the renderer. MIUI kills it when the
          // app is swiped out of Recents.
          @Override
          public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            gone.run();
            return true;
          }

          @Override
          public void onPageFinished(WebView view, String url) {
            if (loaded) return;
            loaded = true;
            view.evaluateJavascript(bundle, value -> ready.run());
          }
        });
    webView.loadData("<!doctype html><title>Siji room host</title>", "text/html", "utf-8");
  }

  void dispatch(JSONObject event, final Result result) {
    webView.evaluateJavascript(
        "sijiHost.dispatch(" + event + ")", value -> result.accept(decode(value)));
  }

  void destroy() {
    webView.destroy();
  }

  // evaluateJavascript hands back the returned string as a JSON literal.
  private static String decode(String value) {
    try {
      Object decoded = new JSONTokener(value).nextValue();
      return decoded instanceof String ? (String) decoded : null;
    } catch (JSONException error) {
      return null;
    }
  }
}
