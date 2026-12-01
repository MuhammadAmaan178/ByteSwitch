import { DEVICE_METADATA } from '../data/roomState.js';

export const DEFAULT_BINARY = '00000000';

export const APPROVED_MODES = new Set([
  'ALL SYSTEMS OFF',
  'SECURITY MODE',
  'FULL LOAD',
  'CUSTOM CONFIGURATION',
]);

// Ordered MSB (index 0 = Bit 7) to LSB (index 7 = Bit 0)
export const TELEMETRY_DEVICES = [
  { bit: 7, key: '7', id: 'backupPower', name: 'Backup Power', shortLabel: 'BKP' },
  { bit: 6, key: '6', id: 'wifiRouter', name: 'Wi-Fi Router', shortLabel: 'WIFI' },
  { bit: 5, key: '5', id: 'securityCamera', name: 'Security Camera', shortLabel: 'CAM' },
  { bit: 4, key: '4', id: 'intruderAlarm', name: 'Intruder Alarm', shortLabel: 'ALARM' },
  { bit: 3, key: '3', id: 'smartDoorLock', name: 'Smart Door Lock', shortLabel: 'LOCK' },
  { bit: 2, key: '2', id: 'ac', name: 'AC', shortLabel: 'AC' },
  { bit: 1, key: '1', id: 'ceilingFan', name: 'Ceiling Fan', shortLabel: 'FAN' },
  { bit: 0, key: '0', id: 'roomLights', name: 'Room Lights', shortLabel: 'LIGHT' },
];

export function isValidBinary(value) {
  return typeof value === 'string' && /^[01]{8}$/.test(value);
}

export function resolveSystemMode(binary, backendMode) {
  if (typeof backendMode === 'string' && APPROVED_MODES.has(backendMode)) {
    return backendMode;
  }
  if (binary === '00000000') return 'ALL SYSTEMS OFF';
  if (binary === '00111000') return 'SECURITY MODE';
  if (binary === '11111111') return 'FULL LOAD';
  return 'CUSTOM CONFIGURATION';
}

export function binaryToDeviceStates(binary) {
  const safeBinary = isValidBinary(binary) ? binary : DEFAULT_BINARY;
  const result = {};
  TELEMETRY_DEVICES.forEach((dev, idx) => {
    result[dev.id] = safeBinary[idx] === '1';
  });
  return result;
}

export function binaryToHex(binary) {
  const safeBinary = isValidBinary(binary) ? binary : DEFAULT_BINARY;
  const num = parseInt(safeBinary, 2);
  return `0x${num.toString(16).toUpperCase().padStart(2, '0')}`;
}

export function binaryToDecimal(binary) {
  const safeBinary = isValidBinary(binary) ? binary : DEFAULT_BINARY;
  return parseInt(safeBinary, 2);
}

export function formatTimestamp(rawTimestamp) {
  if (rawTimestamp) {
    const parsed = new Date(rawTimestamp);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      });
    }
  }
  return new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

/**
 * Validate and normalize an incoming backend payload from /api/state or /api/stream.
 * Returns null if binary is missing or invalid so caller can safely retain last valid state.
 */
export function parseBridgePayload(payload) {
  if (!payload || typeof payload !== 'object') return null;
  if (!isValidBinary(payload.binary)) return null;

  const binary = payload.binary;
  const mode = resolveSystemMode(binary, payload.mode);
  const deviceStates = binaryToDeviceStates(binary);
  const updatedAt = typeof payload.updated_at === 'string' ? payload.updated_at : null;

  return {
    binary,
    mode,
    deviceStates,
    updatedAt,
  };
}

/**
 * Compute changed bit indices (7 down to 0) between two valid 8-bit binary strings.
 */
export function getChangedBits(prevBinary, nextBinary) {
  if (!isValidBinary(prevBinary) || !isValidBinary(nextBinary)) return [];
  const changed = [];
  TELEMETRY_DEVICES.forEach((dev, idx) => {
    if (prevBinary[idx] !== nextBinary[idx]) {
      changed.push(dev.bit);
    }
  });
  return changed;
}

/**
 * Build up to 5 latest activity timeline events when hardware binary changes.
 * Uses a single group event for SECURITY MODE and ALL SYSTEMS OFF presets,
 * and individual changed-device events for custom transitions.
 */
export function createTransitionEvents(prevBinary, nextBinary, mode, rawTimestamp) {
  if (!isValidBinary(prevBinary) || !isValidBinary(nextBinary) || prevBinary === nextBinary) {
    return [];
  }

  const timeLabel = formatTimestamp(rawTimestamp);
  const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  if (nextBinary === '00111000') {
    return [
      {
        id: `evt-sec-${uniqueSuffix}`,
        timestamp: timeLabel,
        type: 'PRESET',
        deviceName: 'Security Mode',
        transition: 'ON',
        key: '8',
        bit: 'B5,B4,B3',
        message: 'SECURITY MODE activated (Camera, Alarm, Door Lock ON)',
      },
    ];
  }

  if (nextBinary === '00000000') {
    return [
      {
        id: `evt-off-${uniqueSuffix}`,
        timestamp: timeLabel,
        type: 'PRESET',
        deviceName: 'All Systems',
        transition: 'OFF',
        key: '9',
        bit: 'B7-B0',
        message: 'ALL SYSTEMS OFF activated (All 8 devices OFF)',
      },
    ];
  }

  const events = [];
  TELEMETRY_DEVICES.forEach((dev, idx) => {
    if (prevBinary[idx] !== nextBinary[idx]) {
      const nextState = nextBinary[idx] === '1' ? 'ON' : 'OFF';
      events.push({
        id: `evt-${dev.bit}-${uniqueSuffix}-${idx}`,
        timestamp: timeLabel,
        type: nextState,
        deviceName: dev.name,
        transition: nextState,
        key: dev.key,
        bit: `D${dev.bit}`,
        message: `${dev.name} turned ${nextState} (Key ${dev.key} • Bit ${dev.bit})`,
      });
    }
  });

  // Preserve metadata reference alignment
  void DEVICE_METADATA;
  return events;
}
