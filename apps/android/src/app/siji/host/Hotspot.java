package app.siji.host;

import android.content.Context;
import android.net.wifi.SoftApConfiguration;
import android.net.wifi.WifiConfiguration;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import java.util.List;

/**
 * The phone's own local-only hotspot, for when there is no Wi-Fi to share: a network with a
 * random name and password and no internet, so the other phones reach the server without data.
 * Read and changed on the main thread.
 */
final class Hotspot {
  private static final Handler main = new Handler(Looper.getMainLooper());
  private static final int addressTries = 20;
  private static final long addressInterval = 250;

  /** Null while the hotspot is off or still getting its address. */
  static String name;

  static String password;
  static String security;
  static String address;

  private static WifiManager.LocalOnlyHotspotReservation reservation;

  private Hotspot() {}

  /** Needs the nearby devices (Android 13 and later) or location permission. */
  static void start(Context context, Runnable onFail) {
    if (reservation != null) return;
    // The hotspot's address is the one that was not there before it started.
    List<String> before = HostService.networkAddresses();
    WifiManager wifi = context.getApplicationContext().getSystemService(WifiManager.class);
    try {
      wifi.startLocalOnlyHotspot(
          new WifiManager.LocalOnlyHotspotCallback() {
            @Override
            public void onStarted(WifiManager.LocalOnlyHotspotReservation started) {
              reservation = started;
              waitForAddress(started, before, addressTries);
            }

            @Override
            public void onStopped() {
              clear();
              HostService.changed();
            }

            @Override
            public void onFailed(int reason) {
              onFail.run();
            }
          },
          main);
    } catch (SecurityException | IllegalStateException error) {
      // Location is off (Android 12 and earlier), or a request is already pending.
      onFail.run();
    }
  }

  static void stop() {
    if (reservation == null) return;
    reservation.close();
    clear();
    HostService.changed();
  }

  private static void waitForAddress(
      WifiManager.LocalOnlyHotspotReservation started, List<String> before, int triesLeft) {
    if (reservation != started) return; // stopped while waiting
    for (String candidate : HostService.networkAddresses()) {
      if (!before.contains(candidate)) {
        show(started, candidate);
        return;
      }
    }
    if (triesLeft > 0) {
      main.postDelayed(() -> waitForAddress(started, before, triesLeft - 1), addressInterval);
      return;
    }
    // shortcut: no new address after 5 s means the hotspot reuses an interface we already had;
    // the first address may then be the wrong one, so check here if a phone ever shows that.
    show(started, HostService.networkAddress());
  }

  @SuppressWarnings("deprecation") // the only API for the name and password before Android 11
  private static void show(WifiManager.LocalOnlyHotspotReservation started, String found) {
    if (Build.VERSION.SDK_INT >= 30) {
      SoftApConfiguration config = started.getSoftApConfiguration();
      name = config.getSsid();
      password = config.getPassphrase();
      security = config.getSecurityType() == SoftApConfiguration.SECURITY_TYPE_WPA3_SAE ? "SAE" : "WPA";
    } else {
      WifiConfiguration config = started.getWifiConfiguration();
      name = config.SSID;
      password = config.preSharedKey;
      security = "WPA";
    }
    address = found;
    HostService.changed();
  }

  private static void clear() {
    reservation = null;
    name = null;
    password = null;
    security = null;
    address = null;
  }
}
