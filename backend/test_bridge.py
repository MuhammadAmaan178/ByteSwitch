"""
Unit and SSE integration tests for BitRoom-8086 Python State Bridge.
Uses isolated temporary files; never modifies C:\\coal\\bitroom\\STATE.TXT.
"""

import http.client
import json
import os
import tempfile
import threading
import time
import unittest
from werkzeug.serving import make_server

from bridge import DEVICE_NAMES, StateBridge, create_app


class TestBridgeCore(unittest.TestCase):
    def setUp(self):
        self.tmpdir = tempfile.TemporaryDirectory()
        self.state_path = os.path.join(self.tmpdir.name, "STATE.TXT")

    def tearDown(self):
        self.tmpdir.cleanup()

    def write_state(self, content):
        with open(self.state_path, "w", encoding="ascii", newline="") as handle:
            handle.write(content)

    def test_01_initial_default_state_when_file_missing(self):
        app = create_app(state_file=self.state_path, start_watcher=False)
        client = app.test_client()

        resp = client.get("/api/state")
        self.assertEqual(resp.status_code, 200)
        data = resp.get_json()

        self.assertEqual(data["binary"], "00000000")
        self.assertEqual(data["mode"], "ALL SYSTEMS OFF")
        self.assertIsNone(data["updated_at"])
        self.assertEqual(list(data["devices"].keys()), DEVICE_NAMES)
        for name in DEVICE_NAMES:
            self.assertEqual(data["devices"][name], "OFF")

        health = client.get("/api/health").get_json()
        self.assertTrue(health["running"])
        self.assertFalse(health["state_file_exists"])
        self.assertFalse(health["valid_state_received"])

    def test_02_all_systems_off(self):
        self.write_state("00000000")
        app = create_app(state_file=self.state_path, start_watcher=False)
        data = app.test_client().get("/api/state").get_json()

        self.assertEqual(data["binary"], "00000000")
        self.assertEqual(data["mode"], "ALL SYSTEMS OFF")
        self.assertIsNotNone(data["updated_at"])
        self.assertTrue(all(v == "OFF" for v in data["devices"].values()))

    def test_03_security_mode(self):
        self.write_state("00111000")
        app = create_app(state_file=self.state_path, start_watcher=False)
        data = app.test_client().get("/api/state").get_json()

        self.assertEqual(data["binary"], "00111000")
        self.assertEqual(data["mode"], "SECURITY MODE")
        expected_on = {"Security Camera", "Intruder Alarm", "Smart Door Lock"}
        for name, val in data["devices"].items():
            self.assertEqual(val, "ON" if name in expected_on else "OFF")

    def test_04_full_load(self):
        self.write_state("11111111")
        app = create_app(state_file=self.state_path, start_watcher=False)
        data = app.test_client().get("/api/state").get_json()

        self.assertEqual(data["binary"], "11111111")
        self.assertEqual(data["mode"], "FULL LOAD")
        self.assertTrue(all(v == "ON" for v in data["devices"].values()))

    def test_05_custom_configuration(self):
        self.write_state("10000001")
        app = create_app(state_file=self.state_path, start_watcher=False)
        data = app.test_client().get("/api/state").get_json()

        self.assertEqual(data["binary"], "10000001")
        self.assertEqual(data["mode"], "CUSTOM CONFIGURATION")
        self.assertEqual(data["devices"]["Backup Power"], "ON")
        self.assertEqual(data["devices"]["Room Lights"], "ON")
        self.assertEqual(data["devices"]["AC"], "OFF")

    def test_06_exact_bit_to_device_mapping(self):
        expected_order = [
            "Backup Power",     # Bit 7 (index 0)
            "Wi-Fi Router",     # Bit 6 (index 1)
            "Security Camera",  # Bit 5 (index 2)
            "Intruder Alarm",   # Bit 4 (index 3)
            "Smart Door Lock",  # Bit 3 (index 4)
            "AC",               # Bit 2 (index 5)
            "Ceiling Fan",      # Bit 1 (index 6)
            "Room Lights",      # Bit 0 (index 7)
        ]
        bridge = StateBridge(state_file=self.state_path)
        for idx, expected_name in enumerate(expected_order):
            bits = ["0"] * 8
            bits[idx] = "1"
            self.write_state("".join(bits))
            self.assertTrue(bridge.poll_once())
            snapshot = bridge.get_snapshot()
            for name, state in snapshot["devices"].items():
                self.assertEqual(state, "ON" if name == expected_name else "OFF")

    def test_07_reject_invalid_length(self):
        self.write_state("00111000")
        bridge = StateBridge(state_file=self.state_path)

        for bad in ["", "0000000", "000000000", "11111111\n", "00111000\r\n"]:
            self.write_state(bad)
            self.assertFalse(bridge.poll_once(), f"Should reject {bad!r}")
            self.assertEqual(bridge.get_snapshot()["binary"], "00111000")

    def test_08_reject_non_binary_characters(self):
        self.write_state("10101010")
        bridge = StateBridge(state_file=self.state_path)

        for bad in ["10101012", "1010A010", "0000 000", "abcdefgh"]:
            self.write_state(bad)
            self.assertFalse(bridge.poll_once(), f"Should reject {bad!r}")
            self.assertEqual(bridge.get_snapshot()["binary"], "10101010")

    def test_09_preserve_last_valid_state_on_missing_or_corrupt_file(self):
        self.write_state("00111000")
        bridge = StateBridge(state_file=self.state_path)
        first_timestamp = bridge.get_snapshot()["updated_at"]

        # Corrupt content
        self.write_state("BAD")
        self.assertFalse(bridge.poll_once())
        self.assertEqual(bridge.get_snapshot()["binary"], "00111000")
        self.assertEqual(bridge.get_snapshot()["updated_at"], first_timestamp)

        # Missing/deleted file
        os.remove(self.state_path)
        self.assertFalse(bridge.poll_once())
        self.assertEqual(bridge.get_snapshot()["binary"], "00111000")
        self.assertEqual(bridge.get_snapshot()["updated_at"], first_timestamp)

    def test_10_api_state_cors_env_and_read_only_methods(self):
        self.write_state("01000010")
        old_env = os.environ.get("BITROOM_STATE_FILE")
        os.environ["BITROOM_STATE_FILE"] = self.state_path
        try:
            app = create_app(start_watcher=False)
            client = app.test_client()

            resp = client.get("/api/state", headers={"Origin": "http://localhost:5173"})
            self.assertEqual(resp.status_code, 200)
            self.assertEqual(resp.headers.get("Access-Control-Allow-Origin"), "http://localhost:5173")
            payload = resp.get_json()
            self.assertEqual(set(payload.keys()), {"binary", "mode", "devices", "updated_at"})
            self.assertEqual(payload["binary"], "01000010")

            # Verify read-only enforcement (no state-mutating methods)
            for method in ("post", "put", "patch", "delete"):
                r = getattr(client, method)("/api/state", json={"binary": "11111111"})
                self.assertEqual(r.status_code, 405)
        finally:
            if old_env is None:
                os.environ.pop("BITROOM_STATE_FILE", None)
            else:
                os.environ["BITROOM_STATE_FILE"] = old_env


class TestBridgeSSE(unittest.TestCase):
    def setUp(self):
        self.tmpdir = tempfile.TemporaryDirectory()
        self.state_path = os.path.join(self.tmpdir.name, "STATE.TXT")
        with open(self.state_path, "w", encoding="ascii", newline="") as handle:
            handle.write("00000000")

        self.app = create_app(
            state_file=self.state_path,
            poll_interval=0.05,
            heartbeat_interval=0.35,
            start_watcher=True,
        )
        self.server = make_server("127.0.0.1", 0, self.app, threaded=True)
        self.port = self.server.server_port
        self.server_thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.server_thread.start()

    def tearDown(self):
        self.app.config["STATE_BRIDGE"].stop_watcher()
        self.server.shutdown()
        self.server.server_close()
        self.tmpdir.cleanup()

    def _read_sse_line(self, response):
        while True:
            line = response.readline().decode("utf-8")
            if line == "":
                return None
            stripped = line.rstrip("\r\n")
            if stripped:
                return stripped

    def test_11_sse_initial_update_heartbeat_and_multi_client(self):
        conn1 = http.client.HTTPConnection("127.0.0.1", self.port, timeout=5)
        conn2 = http.client.HTTPConnection("127.0.0.1", self.port, timeout=5)
        try:
            conn1.request("GET", "/api/stream")
            resp1 = conn1.getresponse()
            self.assertEqual(resp1.status, 200)
            self.assertIn("text/event-stream", resp1.getheader("Content-Type"))

            conn2.request("GET", "/api/stream")
            resp2 = conn2.getresponse()
            self.assertEqual(resp2.status, 200)

            # Both clients receive initial state
            line1 = self._read_sse_line(resp1)
            line2 = self._read_sse_line(resp2)
            self.assertTrue(line1.startswith("data: "))
            self.assertTrue(line2.startswith("data: "))
            self.assertEqual(json.loads(line1[6:])["binary"], "00000000")
            self.assertEqual(json.loads(line2[6:])["binary"], "00000000")

            # Trigger invalid write first (must be ignored without corrupt event)
            with open(self.state_path, "w", encoding="ascii", newline="") as handle:
                handle.write("BAD")
            time.sleep(0.15)

            # Trigger valid state change to SECURITY MODE
            with open(self.state_path, "w", encoding="ascii", newline="") as handle:
                handle.write("00111000")

            # Read next data event (skipping any heartbeat comment that may arrive first)
            def next_data_event(resp):
                for _ in range(10):
                    line = self._read_sse_line(resp)
                    if line and line.startswith("data: "):
                        return json.loads(line[6:])
                self.fail("Did not receive SSE data event")

            ev1 = next_data_event(resp1)
            ev2 = next_data_event(resp2)
            self.assertEqual(ev1["binary"], "00111000")
            self.assertEqual(ev1["mode"], "SECURITY MODE")
            self.assertEqual(ev2["binary"], "00111000")

            # Wait for heartbeat comment when idle
            hb_line = self._read_sse_line(resp1)
            self.assertEqual(hb_line, ": heartbeat")
        finally:
            conn1.close()
            conn2.close()


if __name__ == "__main__":
    unittest.main()
