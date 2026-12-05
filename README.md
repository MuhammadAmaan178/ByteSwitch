# BitRoom-8086 — Live 8-Bit Smart Room & Security Controller

![Assembly](https://img.shields.io/badge/Assembly-8086%20(TASM%20%2F%20TLINK)-blue.svg)
![Emulator](https://img.shields.io/badge/Emulator-DOSBox%200.74-green.svg)
![Backend](https://img.shields.io/badge/Backend-Python%203.12%20%7C%20Flask-lightgrey.svg)
![Frontend](https://img.shields.io/badge/Frontend-React%2018%20%7C%20Vite%20%7C%20Tailwind-61DAFB.svg)

---

## 1. Project Overview

**BitRoom-8086** is a real-time, 8-bit smart room and security controller combining low-level **16-bit Intel 8086 Assembly** with a live, **read-only React telemetry dashboard**.

Inside **DOSBox**, the 8086 assembly program packs the `ON`/`OFF` states of eight smart room appliances into a single 8-bit byte (`DEVICES DB 00000000B`) and manipulates them using bitwise `XOR` and `MOV` instructions. Every time the register initializes or changes, the telemetry-enabled assembly program exports the exact 8-bit state to a shared `STATE.TXT` file. A lightweight **Python Flask bridge** monitors `STATE.TXT` and streams validated updates over **Server-Sent Events (SSE)** to the **React dashboard**, which visualizes the room, device channels, 8086 register bits, system mode, and recent transitions in real time.

---

## 2. Features

### Implemented Features
- **Eight Individually Controlled Devices:** Bit-aligned `XOR` toggles for Backup Power, Wi-Fi Router, Security Camera, Intruder Alarm, Smart Door Lock, AC, Ceiling Fan, and Room Lights.
- **System Mode Presets:**
  - **Security Mode (`8`):** Atomically sets `00111000B` (Security Camera, Intruder Alarm, and Smart Door Lock `ON`; all other devices `OFF`).
  - **All Systems OFF (`9`):** Atomically clears all 8 bits (`00000000B`).
  - **Full Load (`11111111`):** Automatically detected when all 8 devices are toggled `ON`.
  - **Custom Configuration:** Any other valid 8-bit combination.
- **Real-Time Dashboard Synchronization:** Automatic updates via Server-Sent Events (`EventSource`) with initial state fetch (`GET /api/state`), health checking (`GET /api/health`), automatic reconnection, and last-valid-state retention during connection drops.
- **Interactive 3D Smart Room & First-Person POV Mode:**
  - **Photorealistic 3D Isometric Cutaway:** Built with Three.js (`@react-three/fiber`, `@react-three/drei`, `@react-three/postprocessing`) featuring procedural PBR textures (hardwood floor, drywall, woven rug), ACES Filmic tone mapping, `<Environment>`, `<ContactShadows>`, and optical `<Bloom>` effects, plus smooth camera presets (`Isometric`, `Security Door`, `Ceiling`) and an isolated local **Room Visual Preview** selector.
  - **First-Person Character POV Mode:** Triggered via the `Enter Room (POV)` button or by zooming inside the room; encloses all four walls and ceiling and supports `WASD` / Arrow-key walking with furniture collision, `PointerLockControls` mouse look, center-screen raycast device inspection, and a live corner glassmorphic HUD panel.
  - **Realistic Physical ON/OFF Appliance States:** Motorized AC louver & `22°C` LED display with wispy airflow, ceiling fan inertia spin-up/down, door deadbolt latch & hinged door opening, PTZ camera patrol sweep & volumetric scan beam, spinning alarm strobe, sequential router boot LEDs, and UPS OLED/battery charge bars & baseboard power pulse.
- **Device Status & Register Telemetry:** Live `ON`/`OFF` status cards (Bit 7 to Bit 0), HEX (`0x00`–`0xFF`), decimal (`0`–`255`), 8-bit binary pattern, ~1-second changed-bit highlight, and a session-only Activity Timeline (latest 5 transitions).
- **Strict Read-Only Telemetry:** The React dashboard and Flask bridge never mutate hardware states; DOSBox is the sole control interface.

### Possible Future Enhancements *(Not Currently Implemented)*
- Persistent database logging for long-term activity history.
- Production WSGI server deployment configuration.
- Hardware serial/parallel port or microcontroller bridge beyond `STATE.TXT`.

---

## 3. Technology Stack

| Layer | Technologies & Verified Versions |
|---|---|
| **Low-Level Controller** | 16-bit Intel 8086 Assembly (`.MODEL SMALL`), Borland Turbo Assembler (`TASM.EXE` 4.1) & Turbo Linker (`TLINK.EXE` 7.1), DOSBox `0.74` |
| **State Bridge Backend** | Python `3.12+` (verified on `3.12.10`), Flask (`>=3.0.0,<4.0.0`), Flask-Cors (`>=4.0.0,<5.0.0`) |
| **Frontend Dashboard** | React (`^18.3.1`), React DOM (`^18.3.1`), Vite (`^6.0.3`), Three.js (`0.169.0`), `@react-three/fiber` (`^8.17.10`), `@react-three/drei` (`^9.117.3`), `@react-three/postprocessing` (`^2.16.3`), Tailwind CSS (`^3.4.16`), Lucide React (`^1.16.0`) |

---

## 4. Architecture

BitRoom-8086 uses a strict **one-way telemetry pipeline**:

```text
8086 Assembly (DOSBox)
    ↓
STATE.TXT
    ↓
Python Flask Bridge
    ↓
React Dashboard
```

```mermaid
flowchart TD
    A["8086 Assembly (DOSBox)"] -->|"Writes 8 ASCII bits via INT 21H (3CH/40H/3EH)"| B["STATE.TXT (8-byte binary file)"]
    B -->|"Polled read-only (every 0.15s)"| C["Python Flask Bridge (127.0.0.1:5000)"]
    C -->|"GET /api/state & /api/health"| D["React Dashboard (localhost:5173)"]
    C -->|"SSE GET /api/stream (EventSource)"| D
```

### Component Responsibilities
1. **8086 Assembly in DOSBox (`BRLIVE.EXE`):** Accepts keyboard commands (`0`–`9`, `Q`), updates the 8-bit `DEVICES` byte, displays binary status in the DOS console, and exports `E:\STATE.TXT` using DOS `INT 21H` file interrupts.
2. **`STATE.TXT`:** Shared 8-byte ASCII file on a local Windows folder mounted as DOSBox drive `E:`. Acts as the single handoff point between DOSBox and Python.
3. **Python Flask Bridge (`backend/bridge.py`):** Polls `STATE.TXT` read-only, validates exact 8-character binary strings, preserves the last valid state on corrupt/missing reads, and serves read-only JSON and SSE streams.
4. **React Dashboard (`frontend/`):** Fetches the initial snapshot, subscribes to `/api/stream` via `EventSource`, synchronizes all UI panels from a single shared state hook, and displays connection health (`LIVE`, `WAITING FOR DOSBOX`, `CONNECTING`, `RECONNECTING`, `OFFLINE`).

---

## 5. Project Structure

```text
BitRoom/
├── .gitignore
├── README.md
├── bitroom.asm                          # Original standalone 8086 assembly controller (no file export)
├── integration/
│   └── bitroom_live.asm                 # Telemetry-enabled 8086 assembly source (writes E:\STATE.TXT)
├── backend/
│   ├── bridge.py                        # Read-only Flask + SSE state bridge
│   ├── requirements.txt                 # Flask and Flask-Cors dependencies
│   └── test_bridge.py                   # Unit and SSE integration tests (uses temp files)
└── frontend/
    ├── .env.example                     # Example environment file (VITE_API_BASE_URL)
    ├── index.html                       # HTML entry point & Google Fonts (Inter, JetBrains Mono)
    ├── package.json                     # Frontend dependencies & scripts (dev, build, preview)
    ├── package-lock.json
    ├── postcss.config.js
    ├── tailwind.config.js               # Warm beige architectural theme tokens
    ├── vite.config.js                   # Vite dev server config (port 5173)
    ├── public/
    │   └── vite.svg
    └── src/
        ├── App.jsx                      # Root layout wired to shared telemetry hook
        ├── index.css                    # Global Tailwind base styles
        ├── main.jsx                     # React root mount
        ├── data/
        │   └── roomState.js             # Device metadata (Bit 7–0) & local preview presets
        ├── hooks/
        │   └── useBitRoomTelemetry.js   # Shared state hook (fetch + EventSource + reconnect)
        ├── services/
        │   └── bridgeApi.js             # Read-only HTTP & EventSource client
        ├── utils/
        │   ├── telemetry.js             # Binary validation, mode resolution, HEX/dec, activity events
        │   └── telemetry.test.js        # Node unit tests for telemetry utilities
        └── components/
            ├── activity/ActivityTimelinePlaceholder.jsx
            ├── devices/DevicePanelPlaceholder.jsx
            ├── layout/Header.jsx
            ├── layout/Footer.jsx
            ├── register/RegisterSectionPlaceholder.jsx
            └── room/
                ├── RoomPlaceholder.jsx  # Hosts live 3D room view & isolated Room Visual Preview
                ├── SmartRoom3D.jsx      # Interactive 3D isometric & first-person POV smart room
                ├── roomTextures.js      # Procedural HTML5 Canvas PBR textures
                ├── SmartRoomView.jsx    # Legacy 2D architectural top-down SVG smart room
                └── roomEffects.css      # CSS animations & reduced-motion media query
```

> **Runtime files (not committed to Git):** When you assemble and run the integration program locally, your runtime directory (for example, `C:\BitRoomRuntime` or `C:\coal\bitroom`) will hold `BRLIVE.ASM`, `BRLIVE.OBJ`, `BRLIVE.EXE`, `BRLIVE.MAP`, and `STATE.TXT`. These build and runtime files are excluded by `.gitignore`.

---

## 6. Prerequisites (Windows 10 / 11)

Install the following tools on your Windows machine before setting up the project:

1. **Git:** For cloning the repository.
2. **Python 3.10+ (tested on Python 3.12.10):** Must include `pip` and `venv`. Ensure Python is added to your Windows `PATH`.
3. **Node.js (v18+ / v20+ LTS or newer; tested on v24.14.0) & npm:** Required for the Vite + React frontend and running `node --test`.
4. **DOSBox 0.74 (or compatible version):** Required to run 16-bit DOS executables (`TASM.EXE`, `TLINK.EXE`, `BRLIVE.EXE`) on 64-bit Windows.
5. **Borland Turbo Assembler (`TASM.EXE`) & Turbo Linker (`TLINK.EXE`):** Required to assemble `integration/bitroom_live.asm` into `BRLIVE.EXE`.

> **Note:** DOSBox, `TASM.EXE`, and `TLINK.EXE` are external tools and are **not** bundled inside this repository. You must install/place them separately on your machine.

---

## 7. Clone the Repository

1. Open the repository page on GitHub and click the **Code** button to copy the repository's HTTPS (or SSH) clone URL.
2. Open **Command Prompt** or **PowerShell** and run:

```bash
git clone <REPOSITORY_URL>
cd <REPOSITORY_FOLDER>
```

---

## 8. Backend Setup (Python Flask Bridge)

The Python bridge reads `STATE.TXT` in read-only mode and exposes `/api/state`, `/api/stream`, and `/api/health` on port `5000` by default.

1. Open a terminal in the repository root and create/activate a virtual environment:

```bat
cd backend
python -m venv .venv
.venv\Scripts\activate
```

*(In PowerShell, if script execution is restricted, you can run `.venv\Scripts\Activate.ps1` or invoke `.venv\Scripts\python.exe` directly.)*

2. Install dependencies:

```bash
pip install -r requirements.txt
```

3. Configure the state file path (recommended):
   - `backend/bridge.py` defaults to `C:\coal\bitroom\STATE.TXT`.
   - Override this path to match your own local DOSBox runtime directory using the `BITROOM_STATE_FILE` environment variable (and optionally `BITROOM_BRIDGE_PORT`, which defaults to `5000`).

   **PowerShell:**
   ```powershell
   $env:BITROOM_STATE_FILE = "C:\BitRoomRuntime\STATE.TXT"
   python bridge.py
   ```

   **Command Prompt (`cmd.exe`):**
   ```bat
   set BITROOM_STATE_FILE=C:\BitRoomRuntime\STATE.TXT
   python bridge.py
   ```

4. **Expected successful startup output:**
   ```text
   BitRoom-8086 Python State Bridge listening on http://127.0.0.1:5000
   Watching state file: C:\BitRoomRuntime\STATE.TXT
   ```

---

## 9. Frontend Setup (React + Vite)

1. Open a second terminal window in the repository root and navigate to `frontend`:

```bash
cd frontend
npm install
```

2. Configure the backend URL (optional if using the default `http://127.0.0.1:5000`):
   - Copy `.env.example` to `.env`:
     ```bat
     copy .env.example .env
     ```
   - Edit `frontend/.env` if your bridge runs on a different host/port:
     ```env
     VITE_API_BASE_URL=http://127.0.0.1:5000
     ```

3. Start the Vite development server:

```bash
npm run dev
```

*(Note for Windows PowerShell users: if `npm.ps1` is blocked by execution policy, use `npm.cmd run dev`.)*

4. **Expected successful startup output:**
   ```text
     VITE v6.x.x  ready in ... ms

     ➜  Local:   http://localhost:5173/
     ➜  Network: http://<your-ip>:5173/
   ```
   > **Important:** Open **`http://localhost:5173/`** in your browser (not `127.0.0.1:5173`), because the bridge's CORS allowlist is configured specifically for `http://localhost:5173`.

---

## 10. DOSBox and Assembly Setup

Because `BRLIVE.EXE` is not committed to the repository, you must assemble `integration/bitroom_live.asm` locally using `TASM.EXE` and `TLINK.EXE` inside DOSBox.

### Step 1: Prepare Local Folders
1. Verify where your `TASM.EXE` and `TLINK.EXE` binaries are stored (for example, `C:\TASM\BIN`).
2. Create a short, non-OneDrive local runtime folder on your machine (for example, `C:\BitRoomRuntime`) so DOSBox and Python do not encounter OneDrive sync file locks.
3. Copy `integration\bitroom_live.asm` into your runtime folder using an **8.3 DOS-safe filename** (`BRLIVE.ASM`):
   ```bat
   mkdir C:\BitRoomRuntime
   copy integration\bitroom_live.asm C:\BitRoomRuntime\BRLIVE.ASM
   ```
   *(Using an 8-character base name prevents DOSBox `~1` filename truncation.)*

### Step 2: Mount, Build, and Run in DOSBox
Launch **DOSBox 0.74** and run the following commands, adjusting the Windows paths to match your own machine:

```dos
mount C "C:\TASM\BIN"
mount E "C:\BitRoomRuntime"
E:
C:\TASM.EXE BRLIVE.ASM
C:\TLINK.EXE BRLIVE.OBJ
BRLIVE.EXE
```

- `C:` maps to your TASM/TLINK directory (`C:\TASM\BIN` in this example).
- `E:` maps to your runtime folder (`C:\BitRoomRuntime`), which must match `BITROOM_STATE_FILE` (`C:\BitRoomRuntime\STATE.TXT`) set in the Python bridge.
- `BRLIVE.ASM` writes to **`E:\STATE.TXT`**, so mounting your runtime folder as **`E:`** is required.
- Once built, `BRLIVE.EXE` stays in `C:\BitRoomRuntime`, so on future runs you only need to mount `C:` (optional) and `E:`, switch to `E:`, and run `BRLIVE.EXE`.

---

## 11. Running the Complete Project

Keep **three separate windows** running simultaneously:

1. **Terminal 1 — Start Python Bridge:**
   ```powershell
   cd backend
   .venv\Scripts\activate
   $env:BITROOM_STATE_FILE = "C:\BitRoomRuntime\STATE.TXT"
   python bridge.py
   ```
2. **Terminal 2 — Start React/Vite Frontend:**
   ```bash
   cd frontend
   npm run dev
   ```
3. **Browser — Open Dashboard:**
   Navigate to **`http://localhost:5173/`**. Initially, the dashboard displays `WAITING FOR DOSBOX` (if `STATE.TXT` does not exist yet) or `LIVE` (if a valid `STATE.TXT` already exists).
4. **DOSBox — Run Assembly Controller:**
   ```dos
   mount C "C:\TASM\BIN"
   mount E "C:\BitRoomRuntime"
   E:
   BRLIVE.EXE
   ```
   Press keys `0`–`9` inside DOSBox and watch the dashboard synchronize in real time.

---

## 12. Device Key Mapping

Pressing keys `0`–`7` inside DOSBox toggles the corresponding device bit (`0 ↔ 1`) using `XOR DEVICES, <mask>`. Keys `8` and `9` apply full-byte presets:

| Key | Device / Action | Bit Index | Binary Mask |
|---|---|---|---|
| `7` | Backup Power | Bit 7 (MSB) | `10000000B` |
| `6` | Wi-Fi Router | Bit 6 | `01000000B` |
| `5` | Security Camera | Bit 5 | `00100000B` |
| `4` | Intruder Alarm | Bit 4 | `00010000B` |
| `3` | Smart Door Lock | Bit 3 | `00001000B` |
| `2` | AC | Bit 2 | `00000100B` |
| `1` | Ceiling Fan | Bit 1 | `00000010B` |
| `0` | Room Lights | Bit 0 (LSB) | `00000001B` |
| `8` | **Security Mode** (Camera, Alarm, Door Lock ON; others OFF) | — | `00111000B` |
| `9` | **All Systems OFF** | — | `00000000B` |
| `Q` / `q` | Exit `BRLIVE.EXE` | — | — |

*(Note: Root `bitroom.asm` is preserved as the original standalone reference program without `STATE.TXT` export; `integration/bitroom_live.asm` contains the aligned menu labels and `E:\STATE.TXT` export logic.)*

---

## 13. Binary State Format

`STATE.TXT` strictly follows this contract:
- **Length:** Exactly **8 ASCII bytes** (no newline, carriage return, or extra whitespace).
- **Allowed characters:** Only `'0'` (`OFF`) and `'1'` (`ON`).
- **Bit order (MSB to LSB):** Leftmost character (index `0`) is **Bit 7** (`Backup Power`); rightmost character (index `7`) is **Bit 0** (`Room Lights`).
- **Initial state:** `00000000` (written on `BRLIVE.EXE` startup).

### System Mode Mapping

| Binary (`STATE.TXT`) | Hex | Decimal | Dashboard System Mode |
|---|---|---|---|
| `00000000` | `0x00` | `0` | `ALL SYSTEMS OFF` |
| `00111000` | `0x38` | `56` | `SECURITY MODE` |
| `11111111` | `0xFF` | `255` | `FULL LOAD` |
| Any other valid 8-bit value | `0x01`–`0xFE` | `1`–`254` | `CUSTOM CONFIGURATION` |

---

## 14. Backend API

All endpoints are **strictly read-only (`GET` only)**. `POST`, `PUT`, `PATCH`, and `DELETE` requests are not implemented and return HTTP `405 Method Not Allowed`. The React frontend never sends hardware control commands to the backend.

### `GET /api/state`
Returns the latest validated hardware state snapshot as JSON:

```json
{
  "binary": "00111000",
  "mode": "SECURITY MODE",
  "devices": {
    "Backup Power": "OFF",
    "Wi-Fi Router": "OFF",
    "Security Camera": "ON",
    "Intruder Alarm": "ON",
    "Smart Door Lock": "ON",
    "AC": "OFF",
    "Ceiling Fan": "OFF",
    "Room Lights": "OFF"
  },
  "updated_at": "2026-12-01T13:26:40+05:00"
}
```
*(If no valid `STATE.TXT` has been read since startup, `binary` defaults to `"00000000"`, `mode` is `"ALL SYSTEMS OFF"`, and `updated_at` is `null`.)*

### `GET /api/stream`
Server-Sent Events (`Content-Type: text/event-stream`) endpoint consumed by `EventSource`:
- Immediately sends `data: <JSON state>\n\n` upon client connection.
- Broadcasts `data: <JSON state>\n\n` to all connected clients whenever a valid state change occurs in `STATE.TXT`.
- Sends `: heartbeat\n\n` comments every `15` seconds during idle periods to keep connections alive.
- Ignores corrupt or incomplete file reads and preserves the last valid state.

### `GET /api/health`
Returns bridge availability and `STATE.TXT` status:

```json
{
  "status": "ok",
  "running": true,
  "state_file": "C:\\BitRoomRuntime\\STATE.TXT",
  "state_file_exists": true,
  "valid_state_received": true,
  "binary": "00000000",
  "updated_at": "2026-12-01T13:26:40+05:00"
}
```

---

## 15. Testing

### Backend Unit & SSE Tests
Uses isolated temporary files (`tempfile.TemporaryDirectory`) and never touches your runtime `STATE.TXT`:

```bash
cd backend
python -m unittest -v test_bridge.py
```
Validates initial default state, `ALL SYSTEMS OFF`, `SECURITY MODE`, `FULL LOAD`, `CUSTOM CONFIGURATION`, exact Bit 7→0 mapping, invalid length/character rejection, last-valid-state preservation on corrupt/missing files, CORS headers, read-only `405` enforcement, and live multi-client SSE streaming + heartbeats.

### Frontend Unit Tests
Uses Node's built-in test runner (`node --test`):

```bash
cd frontend
node --test src/utils/telemetry.test.js
```
Validates strict 8-bit binary checks, mode resolution, HEX/decimal formatting, Bit 7→0 device mapping, invalid payload rejection, and preset vs. custom activity timeline event generation.

### Frontend Production Build
```bash
cd frontend
npm run build
```
Compiles and bundles the React + Tailwind application into `frontend/dist/` via `vite build` to verify there are zero syntax or bundling errors.

---

## 16. Troubleshooting

| Issue | Cause & Solution |
|---|---|
| **`python` is not recognized** | Install Python 3.10+ with **"Add Python to PATH"** checked, or invoke the full `python.exe` path / `py -3`. |
| **Port `5000` already in use** | Set a different port via `$env:BITROOM_BRIDGE_PORT = "5001"` (PowerShell) or `set BITROOM_BRIDGE_PORT=5001` (cmd) before running `python bridge.py`, and update `VITE_API_BASE_URL` in `frontend/.env` to match. |
| **Port `5173` already in use** | Stop the existing process using port `5173`, or run `npm run dev -- --port 5174` (note: `ALLOWED_ORIGINS` in `backend/bridge.py` defaults to `http://localhost:5173`). |
| **Flask bridge unavailable (`OFFLINE`)** | Ensure `python bridge.py` is running in Terminal 1 and listening on the exact URL set in `VITE_API_BASE_URL` (default `http://127.0.0.1:5000`). |
| **Dashboard stays on `WAITING FOR DOSBOX`** | Check `/api/health` (`http://127.0.0.1:5000/api/health`). Confirm `state_file` matches the Windows folder mounted as `E:` in DOSBox, and verify `BRLIVE.EXE` has been launched so `E:\STATE.TXT` is created. |
| **DOSBox `mount` error** | Ensure the Windows directories exist before mounting (`mkdir C:\BitRoomRuntime`), wrap paths with spaces in double quotes, and ensure `E:` is mounted before running `BRLIVE.EXE`. |
| **`TASM` or `TLINK` command not found in DOSBox** | Mount your actual TASM `BIN` directory as `C:` (`mount C "C:\TASM\BIN"`) and invoke `C:\TASM.EXE` / `C:\TLINK.EXE` (or run `SET PATH=C:\;%PATH%`). |
| **`BRLIVE.EXE` not found in DOSBox** | `BRLIVE.EXE` is excluded from Git and must be compiled first inside DOSBox (`C:\TASM.EXE BRLIVE.ASM` then `C:\TLINK.EXE BRLIVE.OBJ`). |
| **Dashboard unable to connect / CORS error** | Open `http://localhost:5173/` rather than `http://127.0.0.1:5173/`, as `backend/bridge.py` allows `http://localhost:5173`. |
| **Invalid or incomplete binary state** | Do not edit `STATE.TXT` manually with newlines or extra spaces. `bridge.py` rejects any payload not matching exactly 8 `'0'`/`'1'` characters and keeps the last valid state. |
| **SSE `RECONNECTING` / connection drops** | If the Python bridge restarts, the frontend retains the last valid hardware state and automatically retries `/api/stream` and re-fetches `/api/state` every `2.5` seconds. Confirm no firewall or browser extension is blocking `http://127.0.0.1:5000/api/stream`. |

---

## 17. Project Limitations and Security

- **Local Development Only:** BitRoom-8086 is designed as an independent local project for single-machine Windows workflows.
- **Flask Development Server:** `bridge.py` uses Flask's built-in development server (`app.run(...)`), which is not hardened for production traffic. Do not expose port `5000` or `5173` to untrusted networks without proper reverse proxying, TLS, and access controls.
- **Read-Only Telemetry Model:** The React dashboard cannot trigger DOSBox actions; hardware states only change inside DOSBox via `BRLIVE.EXE`.
- **File-Based Polling:** The Python bridge reads `STATE.TXT` at 150ms intervals rather than hooking DOSBox memory directly. Placing the runtime folder outside OneDrive-synced directories prevents file-locking contention.

---

## 18. Future Improvements

Potential enhancements for future phases (not yet implemented):
- Direct serial/named-pipe or DOSBox socket bridge to eliminate file polling.
- Production WSGI server (e.g., Waitress) for running the bridge continuously.
- Persistent event log storage (SQLite or JSON log rotation) across browser refreshes.
- Configurable multi-room floorplans and sensor threshold alerts.
