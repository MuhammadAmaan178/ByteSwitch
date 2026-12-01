"""
BitRoom-8086 Python State Bridge (Phase 3B)

Reads the 8-bit ASCII state file produced by DOSBox (C:\\coal\\bitroom\\STATE.TXT)
and exposes read-only HTTP and Server-Sent Events (SSE) endpoints for the React dashboard.

Strictly read-only: never writes to STATE.TXT and never accepts state-mutation requests.
"""

from datetime import datetime
import json
import os
import queue
import threading
import time
from flask import Flask, Response, jsonify
from flask_cors import CORS

DEFAULT_STATE_FILE = r"C:\coal\bitroom\STATE.TXT"
DEFAULT_BINARY = "00000000"
ALLOWED_ORIGINS = ["http://localhost:5173"]

# Index 0 in the 8-char binary string is Bit 7 (MSB); index 7 is Bit 0 (LSB).
DEVICE_NAMES = [
    "Backup Power",     # Bit 7 (index 0)
    "Wi-Fi Router",     # Bit 6 (index 1)
    "Security Camera",  # Bit 5 (index 2)
    "Intruder Alarm",   # Bit 4 (index 3)
    "Smart Door Lock",  # Bit 3 (index 4)
    "AC",               # Bit 2 (index 5)
    "Ceiling Fan",      # Bit 1 (index 6)
    "Room Lights",      # Bit 0 (index 7)
]


def is_valid_binary(value):
    """Return True only when value is an exact 8-character string of '0' and '1'."""
    return isinstance(value, str) and len(value) == 8 and all(ch in ("0", "1") for ch in value)


def resolve_mode(binary):
    """Map an 8-bit binary string to its BitRoom system mode label."""
    if binary == "00000000":
        return "ALL SYSTEMS OFF"
    if binary == "00111000":
        return "SECURITY MODE"
    if binary == "11111111":
        return "FULL LOAD"
    return "CUSTOM CONFIGURATION"


def build_devices_dict(binary):
    """Map an 8-bit binary string (Bit 7 -> Bit 0) to device ON/OFF strings."""
    return {
        name: ("ON" if binary[idx] == "1" else "OFF")
        for idx, name in enumerate(DEVICE_NAMES)
    }


def format_state_payload(binary, updated_at):
    """Build the standardized JSON state dictionary."""
    return {
        "binary": binary,
        "mode": resolve_mode(binary),
        "devices": build_devices_dict(binary),
        "updated_at": updated_at,
    }


class StateBridge:
    """Watches STATE.TXT in read-only mode and broadcasts valid updates to SSE clients."""

    def __init__(self, state_file=None, poll_interval=0.15, heartbeat_interval=15.0):
        self.state_file = state_file or os.environ.get("BITROOM_STATE_FILE", DEFAULT_STATE_FILE)
        self.poll_interval = poll_interval
        self.heartbeat_interval = heartbeat_interval

        self._lock = threading.Lock()
        self._binary = DEFAULT_BINARY
        self._updated_at = None
        self._valid_state_received = False
        self._clients = []
        self._stop_event = threading.Event()
        self._watcher_thread = None

        # Perform one initial read on startup without modifying the file.
        self.poll_once()

    def get_snapshot(self):
        """Return a thread-safe copy of the current state payload."""
        with self._lock:
            return format_state_payload(self._binary, self._updated_at)

    def get_health(self):
        """Return bridge health and file-status metadata."""
        with self._lock:
            return {
                "status": "ok",
                "running": True,
                "state_file": self.state_file,
                "state_file_exists": os.path.exists(self.state_file),
                "valid_state_received": self._valid_state_received,
                "binary": self._binary,
                "updated_at": self._updated_at,
            }

    def poll_once(self):
        """Read STATE.TXT once; update and notify SSE clients only if valid and changed."""
        try:
            with open(self.state_file, "r", encoding="ascii") as handle:
                content = handle.read(16)
        except (OSError, UnicodeDecodeError):
            return False

        if not is_valid_binary(content):
            return False

        payload_to_broadcast = None
        with self._lock:
            first_valid = not self._valid_state_received
            changed = content != self._binary

            if first_valid or changed:
                self._binary = content
                self._valid_state_received = True
                self._updated_at = datetime.now().astimezone().isoformat(timespec="seconds")
                if changed:
                    payload_to_broadcast = format_state_payload(self._binary, self._updated_at)
                elif first_valid and self._clients:
                    payload_to_broadcast = format_state_payload(self._binary, self._updated_at)

            clients_snapshot = list(self._clients) if payload_to_broadcast is not None else []

        for client_queue in clients_snapshot:
            try:
                client_queue.put_nowait(payload_to_broadcast)
            except queue.Full:
                # Drop oldest buffered event if a client falls behind, keeping the latest state.
                try:
                    client_queue.get_nowait()
                    client_queue.put_nowait(payload_to_broadcast)
                except (queue.Empty, queue.Full):
                    pass

        return True

    def register_client(self):
        """Register a new SSE subscriber queue and return (queue, initial_payload)."""
        client_queue = queue.Queue(maxsize=32)
        with self._lock:
            self._clients.append(client_queue)
            initial_payload = format_state_payload(self._binary, self._updated_at)
        return client_queue, initial_payload

    def unregister_client(self, client_queue):
        """Remove an SSE subscriber queue when disconnected."""
        with self._lock:
            if client_queue in self._clients:
                self._clients.remove(client_queue)

    def start_watcher(self):
        """Start the background file-polling daemon thread if not already running."""
        if self._watcher_thread is not None and self._watcher_thread.is_alive():
            return
        self._stop_event.clear()
        self._watcher_thread = threading.Thread(target=self._watch_loop, daemon=True)
        self._watcher_thread.start()

    def stop_watcher(self):
        """Signal the background polling thread to stop."""
        self._stop_event.set()
        if self._watcher_thread is not None:
            self._watcher_thread.join(timeout=2.0)

    def _watch_loop(self):
        while not self._stop_event.is_set():
            self.poll_once()
            self._stop_event.wait(self.poll_interval)


def create_app(state_file=None, poll_interval=0.15, heartbeat_interval=15.0, start_watcher=True):
    """Create and configure the read-only Flask application."""
    app = Flask(__name__)
    app.json.sort_keys = False
    CORS(app, resources={r"/api/*": {"origins": ALLOWED_ORIGINS}})

    bridge = StateBridge(
        state_file=state_file,
        poll_interval=poll_interval,
        heartbeat_interval=heartbeat_interval,
    )
    app.config["STATE_BRIDGE"] = bridge

    if start_watcher:
        bridge.start_watcher()

    @app.route("/api/state", methods=["GET"])
    def get_state():
        return jsonify(bridge.get_snapshot())

    @app.route("/api/health", methods=["GET"])
    def get_health():
        return jsonify(bridge.get_health())

    @app.route("/api/stream", methods=["GET"])
    def stream_state():
        client_queue, initial_payload = bridge.register_client()

        def event_stream():
            try:
                yield f"data: {json.dumps(initial_payload)}\n\n"
                while True:
                    try:
                        payload = client_queue.get(timeout=bridge.heartbeat_interval)
                        yield f"data: {json.dumps(payload)}\n\n"
                    except queue.Empty:
                        yield ": heartbeat\n\n"
            finally:
                bridge.unregister_client(client_queue)

        return Response(
            event_stream(),
            mimetype="text/event-stream",
            headers={
                "Cache-Control": "no-cache",
                "Connection": "keep-alive",
                "X-Accel-Buffering": "no",
            },
        )

    return app


if __name__ == "__main__":
    app = create_app()
    port = int(os.environ.get("BITROOM_BRIDGE_PORT", "5000"))
    print(f"BitRoom-8086 Python State Bridge listening on http://127.0.0.1:{port}")
    print(f"Watching state file: {app.config['STATE_BRIDGE'].state_file}")
    app.run(host="127.0.0.1", port=port, debug=False, threaded=True)
