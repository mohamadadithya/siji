package app.siji.host;

import android.content.res.AssetManager;
import android.os.Handler;
import android.os.Looper;
import android.webkit.MimeTypeMap;
import fi.iki.elonen.NanoWSD;
import java.io.DataInputStream;
import java.io.IOException;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Serves the web app from assets/web and speaks the same HTTP and WebSocket protocol as the
 * Cloudflare Worker and the Node LAN server. Like apps/lan/src/server.ts, it only carries out the
 * commands of the room host; every rule decision is made in the bundle by {@link RoomEngine}.
 */
final class HostServer extends NanoWSD {
  private static final Pattern roomPath = Pattern.compile("^/parties/room/([^/]+)$");
  private static final int maxBodyLength = 10_000;

  private final AssetManager assets;
  private final RoomEngine engine;
  private final Handler main = new Handler(Looper.getMainLooper());
  // Socket writes are network I/O, so they leave the main thread, in order.
  private final ExecutorService output = Executors.newSingleThreadExecutor();
  private final Map<Integer, Connection> connections = new ConcurrentHashMap<>();
  private final Map<String, Runnable> alarms = new HashMap<>(); // main thread only
  private final AtomicInteger lastConnection = new AtomicInteger();
  private final SecureRandom random = new SecureRandom();
  private final Map<String, JSONObject> savedRooms;

  /**
   * {@code savedRooms} holds the state of every room by its code, kept up to date from the
   * bundle's save commands (main thread only). It outlives this server: a new server given the
   * same map brings the rooms back, and the players return to their seats.
   */
  HostServer(int port, AssetManager assets, RoomEngine engine, Map<String, JSONObject> savedRooms) {
    super(port);
    this.assets = assets;
    this.engine = engine;
    this.savedRooms = savedRooms;
  }

  /** No read timeout, or idle WebSockets would close after a few seconds. */
  void startServing() throws IOException {
    // Posted before the first connection can be, so the rooms are back before anyone asks.
    if (!savedRooms.isEmpty()) dispatch(event("restore", "rooms", new JSONObject(savedRooms)));
    start(0, false);
  }

  void stopServing() {
    stop();
    output.shutdownNow();
    main.post(
        () -> {
          for (Runnable alarm : alarms.values()) main.removeCallbacks(alarm);
          alarms.clear();
        });
  }

  @Override
  protected Response serveHttp(IHTTPSession session) {
    if (session.getUri().equals("/api/host/rooms")) return listRooms(session);
    if (!session.getUri().equals("/api/rooms")) return serveAsset(session.getUri());
    if (session.getMethod() != Method.POST) return text(Response.Status.METHOD_NOT_ALLOWED, "Method not allowed");
    try {
      return createRoom(session);
    } catch (Exception error) {
      return text(Response.Status.INTERNAL_ERROR, "Server error");
    }
  }

  // Anything that is not a file of the web app gets the app itself, which shows the page.
  private Response serveAsset(String uri) {
    String path = uri.equals("/") || uri.contains("..") ? "index.html" : uri.substring(1);
    try {
      return newChunkedResponse(Response.Status.OK, contentType(path), assets.open("web/" + path));
    } catch (IOException missing) {
      try {
        return newChunkedResponse(Response.Status.OK, "text/html", assets.open("web/index.html"));
      } catch (IOException error) {
        return text(Response.Status.INTERNAL_ERROR, "Server error");
      }
    }
  }

  private static String contentType(String path) {
    String extension = MimeTypeMap.getFileExtensionFromUrl(path);
    if (extension.equals("webmanifest")) return "application/manifest+json";
    String type = MimeTypeMap.getSingleton().getMimeTypeFromExtension(extension);
    return type == null ? "application/octet-stream" : type;
  }

  private Response createRoom(IHTTPSession session) throws Exception {
    String length = session.getHeaders().get("content-length");
    int size = length == null ? -1 : Integer.parseInt(length.trim());
    if (size < 0 || size > maxBodyLength) return text(Response.Status.BAD_REQUEST, "Bad request");
    byte[] body = new byte[size];
    new DataInputStream(session.getInputStream()).readFully(body);

    String text = new String(body, StandardCharsets.UTF_8);
    JSONObject event = event("create", "body", text, "random", randomBytes(64));
    CompletableFuture<String> result = new CompletableFuture<>();
    main.post(() -> engine.dispatch(event, result::complete));
    String json = result.get(5, TimeUnit.SECONDS);
    if (json == null) return text(Response.Status.INTERNAL_ERROR, "Server error");

    JSONObject created = new JSONObject(json);
    if (!created.getBoolean("ok")) return text(Response.Status.BAD_REQUEST, "Bad request");
    String commands = created.getJSONArray("commands").toString();
    main.post(() -> run(commands));
    String code = new JSONObject().put("code", created.getString("code")).toString();
    return newFixedLengthResponse(Response.Status.CREATED, "application/json", code);
  }

  /**
   * Who is in which room, for the host's own screen. Room codes let anyone join, so only a
   * request from this phone itself gets them, not other devices on the network.
   */
  private Response listRooms(IHTTPSession session) {
    if (!fromThisPhone(session.getRemoteIpAddress())) {
      return text(Response.Status.FORBIDDEN, "Forbidden");
    }
    try {
      CompletableFuture<String> result = new CompletableFuture<>();
      main.post(() -> engine.dispatch(event("rooms"), result::complete));
      String json = result.get(5, TimeUnit.SECONDS);
      if (json == null) return text(Response.Status.INTERNAL_ERROR, "Server error");
      Response response = newFixedLengthResponse(Response.Status.OK, "application/json", json);
      response.addHeader("Cache-Control", "no-store");
      return response;
    } catch (Exception error) {
      return text(Response.Status.INTERNAL_ERROR, "Server error");
    }
  }

  private static boolean fromThisPhone(String remote) {
    try {
      InetAddress address = InetAddress.getByName(remote);
      return address.isLoopbackAddress() || NetworkInterface.getByInetAddress(address) != null;
    } catch (IOException error) {
      return false;
    }
  }

  @Override
  protected WebSocket openWebSocket(IHTTPSession session) {
    return new Connection(session);
  }

  private void dispatch(JSONObject event) {
    main.post(() -> engine.dispatch(event, json -> run(json)));
  }

  // Main thread: carries out the commands of host.ts.
  private void run(String json) {
    if (json == null) return;
    try {
      JSONArray commands = new JSONArray(json);
      for (int index = 0; index < commands.length(); index++) {
        JSONObject command = commands.getJSONObject(index);
        int connection = command.optInt("connection");
        switch (command.getString("type")) {
          case "save":
            String saved = command.getString("room");
            if (command.isNull("record")) savedRooms.remove(saved);
            else savedRooms.put(saved, command.getJSONObject("record"));
            break;
          case "send":
            String message = command.getJSONObject("message").toString();
            output.execute(() -> sendTo(connection, message));
            break;
          case "close":
            int code = command.getInt("code");
            String reason = command.getString("reason");
            output.execute(() -> closeConnection(connection, code, reason));
            break;
          case "alarm":
            String room = command.getString("room");
            setAlarm(room, command.isNull("at") ? null : command.getLong("at"));
            break;
        }
      }
    } catch (JSONException ignored) {
      // The bundle only returns commands, so this cannot happen without a bug there.
    }
  }

  private void sendTo(int id, String message) {
    Connection connection = connections.get(id);
    if (connection == null || !connection.isOpen()) return;
    try {
      connection.send(message);
    } catch (IOException ignored) {
      // The socket is closing; its onClose tells the room.
    }
  }

  private void closeConnection(int id, int code, String reason) {
    Connection connection = connections.get(id);
    if (connection == null) return;
    try {
      connection.close(WebSocketFrame.CloseCode.find(code), reason, false);
    } catch (IOException ignored) {
      // Already closed.
    }
  }

  // The turn timer and the cleanup of an empty room, as the Durable Object alarm does.
  private void setAlarm(String room, Long at) {
    Runnable previous = alarms.remove(room);
    if (previous != null) main.removeCallbacks(previous);
    if (at == null) return;
    Runnable ring =
        () -> {
          alarms.remove(room);
          dispatch(event("alarm", "room", room, "random", randomBytes(16)));
        };
    alarms.put(room, ring);
    main.postDelayed(ring, Math.max(0, at - System.currentTimeMillis()));
  }

  /** An event for the bundle: its type, the time, then field names and values in turn. */
  private static JSONObject event(String type, Object... fields) {
    try {
      JSONObject event = new JSONObject().put("type", type).put("now", System.currentTimeMillis());
      for (int index = 0; index < fields.length; index += 2) {
        event.put((String) fields[index], fields[index + 1]);
      }
      return event;
    } catch (JSONException error) {
      throw new IllegalArgumentException(error);
    }
  }

  private JSONArray randomBytes(int count) {
    byte[] bytes = new byte[count];
    random.nextBytes(bytes);
    JSONArray array = new JSONArray();
    for (byte value : bytes) array.put(value & 0xff);
    return array;
  }

  private static Response text(Response.Status status, String body) {
    return newFixedLengthResponse(status, "text/plain; charset=utf-8", body);
  }

  private final class Connection extends WebSocket {
    private final int id = lastConnection.incrementAndGet();
    private final String code;

    Connection(IHTTPSession session) {
      super(session);
      Matcher match = roomPath.matcher(session.getUri());
      code = match.matches() ? match.group(1) : null;
    }

    @Override
    protected void onOpen() {
      connections.put(id, this);
      if (code == null) {
        output.execute(() -> closeConnection(id, 1008, "not a room"));
        return;
      }
      dispatch(event("open", "connection", id, "code", code));
    }

    @Override
    protected void onMessage(WebSocketFrame frame) {
      String text = frame.getTextPayload();
      dispatch(event("receive", "connection", id, "text", text, "random", randomBytes(32)));
    }

    @Override
    protected void onClose(WebSocketFrame.CloseCode closeCode, String reason, boolean remote) {
      connections.remove(id);
      dispatch(event("close", "connection", id));
    }

    @Override
    protected void onPong(WebSocketFrame frame) {}

    @Override
    protected void onException(IOException error) {
      // onClose follows.
    }
  }
}
