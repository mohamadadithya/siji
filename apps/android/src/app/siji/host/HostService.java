package app.siji.host;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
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
import java.util.Collections;

/**
 * Keeps the room server running while the host plays in the browser: a foreground service with
 * a notification, so Android does not stop it in the background.
 */
public final class HostService extends Service {
  static final int port = 3000;
  private static final String channel = "server";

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

  /** The address the other phones open: the phone's private IPv4 address on the Wi-Fi. */
  static String networkAddress() {
    try {
      for (NetworkInterface network : Collections.list(NetworkInterface.getNetworkInterfaces())) {
        if (!network.isUp() || network.isLoopback()) continue;
        for (InetAddress address : Collections.list(network.getInetAddresses())) {
          if (address instanceof Inet4Address && address.isSiteLocalAddress()) {
            return address.getHostAddress();
          }
        }
      }
    } catch (SocketException ignored) {
      // No network.
    }
    return null;
  }

  @Override
  public void onCreate() {
    super.onCreate();
    showNotification();
    setStatus(Status.STARTING);
    try {
      engine = new RoomEngine(this, readAsset("room-host.js"), this::serve);
    } catch (IOException error) {
      fail();
    }
  }

  @Override
  public int onStartCommand(Intent intent, int flags, int startId) {
    return START_NOT_STICKY;
  }

  private void serve() {
    server = new HostServer(port, getAssets(), engine);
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
    Notification notification =
        new Notification.Builder(this, channel)
            .setSmallIcon(R.drawable.ic_notification)
            .setContentTitle(getString(R.string.appName))
            .setContentText(getString(R.string.notificationText))
            .setContentIntent(open)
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
