package app.siji.host;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.net.ConnectivityManager;
import android.net.LinkAddress;
import android.net.LinkProperties;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.os.Build;
import android.os.IBinder;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.SocketException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.json.JSONObject;

/**
 * Keeps the room server running while the host plays in the browser: a foreground service with
 * a notification, so Android does not stop it in the background.
 */
public final class HostService extends Service {
  static final int port = 3000;
  private static final String channel = "server";
  private static final String stopAction = "stop";

  enum Status {
    STOPPED,
    STARTING,
    RUNNING,
    FAILED
  }

  /** Read and changed on the main thread; MainActivity shows it. */
  static Status status = Status.STOPPED;

  static Runnable onChange;

  private RoomEngine engine;
  private HostServer server;
  // Every room's state, so the rooms survive the WebView that runs the rules; main thread only.
  private final Map<String, JSONObject> savedRooms = new HashMap<>();

  static void start(Context context) {
    // Set now, so a screen opened right after an earlier failure does not read it as this one.
    if (status != Status.RUNNING) setStatus(Status.STARTING);
    Intent intent = new Intent(context, HostService.class);
    if (Build.VERSION.SDK_INT >= 26) context.startForegroundService(intent);
    else context.startService(intent);
  }

  static void stop(Context context) {
    context.stopService(new Intent(context, HostService.class));
  }

  /** The phone's IPv4 address on the Wi-Fi it joined, or null when it has not joined one. */
  @SuppressWarnings("deprecation") // getAllNetworks is the one call that lists them right now
  static String wifiAddress(Context context) {
    ConnectivityManager connectivity = context.getSystemService(ConnectivityManager.class);
    for (Network network : connectivity.getAllNetworks()) {
      NetworkCapabilities capabilities = connectivity.getNetworkCapabilities(network);
      LinkProperties link = connectivity.getLinkProperties(network);
      if (capabilities == null || link == null) continue;
      if (!capabilities.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) continue;
      for (LinkAddress address : link.getLinkAddresses()) {
        if (address.getAddress() instanceof Inet4Address) return address.getAddress().getHostAddress();
      }
    }
    return null;
  }

  /** The first private IPv4 address of the phone, on any network. */
  static String networkAddress() {
    List<String> addresses = networkAddresses();
    return addresses.isEmpty() ? null : addresses.get(0);
  }

  /** Every private IPv4 address of the phone: its Wi-Fi, and its hotspot while that is on. */
  static List<String> networkAddresses() {
    List<String> found = new ArrayList<>();
    try {
      for (NetworkInterface network : Collections.list(NetworkInterface.getNetworkInterfaces())) {
        if (!network.isUp() || network.isLoopback()) continue;
        for (InetAddress address : Collections.list(network.getInetAddresses())) {
          if (address instanceof Inet4Address && address.isSiteLocalAddress()) {
            found.add(address.getHostAddress());
          }
        }
      }
    } catch (SocketException ignored) {
      // No network.
    }
    return found;
  }

  @Override
  public void onCreate() {
    super.onCreate();
    showNotification();
    setStatus(Status.STARTING);
    startEngine();
  }

  private void startEngine() {
    try {
      engine = new RoomEngine(this, readAsset("room-host.js"), this::serve, this::restart);
    } catch (IOException error) {
      fail();
    }
  }

  // The renderer that ran the rules died: serve again from a new one, with the saved rooms.
  private void restart() {
    if (server != null) server.stopServing();
    server = null;
    engine.destroy();
    setStatus(Status.STARTING);
    startEngine();
  }

  @Override
  public int onStartCommand(Intent intent, int flags, int startId) {
    if (stopAction.equals(intent.getAction())) stopSelf();
    return START_NOT_STICKY;
  }

  private void serve() {
    server = new HostServer(port, getAssets(), engine, savedRooms);
    try {
      server.startServing();
      setStatus(Status.RUNNING);
    } catch (IOException error) {
      fail();
    }
  }

  private void fail() {
    setStatus(Status.FAILED);
    stopSelf();
  }

  @Override
  public void onDestroy() {
    Hotspot.stop();
    if (server != null) server.stopServing();
    if (engine != null) engine.destroy();
    if (status != Status.FAILED) setStatus(Status.STOPPED);
    super.onDestroy();
  }

  @Override
  public IBinder onBind(Intent intent) {
    return null;
  }

  private static void setStatus(Status next) {
    status = next;
    changed();
  }

  /** Tells the open screen that the server or the hotspot changed. */
  static void changed() {
    if (onChange != null) onChange.run();
  }

  private void showNotification() {
    NotificationManager notifications = getSystemService(NotificationManager.class);
    notifications.createNotificationChannel(
        new NotificationChannel(
            channel, getString(R.string.notificationChannel), NotificationManager.IMPORTANCE_LOW));
    PendingIntent open =
        PendingIntent.getActivity(
            this, 0, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
    PendingIntent stop =
        PendingIntent.getService(
            this,
            0,
            new Intent(this, HostService.class).setAction(stopAction),
            PendingIntent.FLAG_IMMUTABLE);
    Notification notification =
        new Notification.Builder(this, channel)
            .setSmallIcon(R.drawable.ic_notification)
            .setContentTitle(getString(R.string.appName))
            .setContentText(getString(R.string.notificationText))
            .setContentIntent(open)
            .addAction(
                new Notification.Action.Builder(null, getString(R.string.stop), stop).build())
            .setOngoing(true)
            .build();
    if (Build.VERSION.SDK_INT >= 34) {
      startForeground(1, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
    } else {
      startForeground(1, notification);
    }
  }

  private String readAsset(String name) throws IOException {
    try (InputStream input = getAssets().open(name)) {
      ByteArrayOutputStream bytes = new ByteArrayOutputStream();
      byte[] buffer = new byte[8192];
      for (int read; (read = input.read(buffer)) != -1; ) bytes.write(buffer, 0, read);
      return new String(bytes.toByteArray(), StandardCharsets.UTF_8);
    }
  }
}
