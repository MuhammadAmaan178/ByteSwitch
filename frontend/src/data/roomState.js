/**
 * Local frontend state definitions for BitRoom-8086 smart devices.
 * Phase 2: Frontend-only visual telemetry model.
 * 
 * Bit mapping (Bit 7 to Bit 0):
 * - Bit 7: Backup Power (Green)
 * - Bit 6: Wi-Fi Router (Blue)
 * - Bit 5: Security Camera (Red)
 * - Bit 4: Intruder Alarm (Amber)
 * - Bit 3: Smart Door Lock (Green)
 * - Bit 2: AC (Cyan)
 * - Bit 1: Ceiling Fan (Soft blue)
 * - Bit 0: Room Lights (Warm yellow)
 */

export const DEVICE_METADATA = [
  { bit: 7, id: 'backupPower', name: 'Backup Power', onColor: '#10B981', offColor: '#78716C' },
  { bit: 6, id: 'wifiRouter', name: 'Wi-Fi Router', onColor: '#3B82F6', offColor: '#78716C' },
  { bit: 5, id: 'securityCamera', name: 'Security Camera', onColor: '#EF4444', offColor: '#78716C' },
  { bit: 4, id: 'intruderAlarm', name: 'Intruder Alarm', onColor: '#F59E0B', offColor: '#78716C' },
  { bit: 3, id: 'smartDoorLock', name: 'Smart Door Lock', onColor: '#10B981', offColor: '#78716C' },
  { bit: 2, id: 'ac', name: 'AC', onColor: '#06B6D4', offColor: '#78716C' },
  { bit: 1, id: 'ceilingFan', name: 'Ceiling Fan', onColor: '#60A5FA', offColor: '#78716C' },
  { bit: 0, id: 'roomLights', name: 'Room Lights', onColor: '#FBBF24', offColor: '#78716C' },
];

/**
 * Standard test presets for visual evaluation without modifying backend:
 */
export const ROOM_PRESETS = {
  // Balanced active state demonstrating all devices in action
  ACTIVE: {
    backupPower: true,
    wifiRouter: true,
    securityCamera: true,
    intruderAlarm: true,
    smartDoorLock: true,
    ac: true,
    ceilingFan: true,
    roomLights: true,
  },
  // All devices off - demonstrating neutral styling, natural daylight, stopped animations
  ALL_OFF: {
    backupPower: false,
    wifiRouter: false,
    securityCamera: false,
    intruderAlarm: false,
    smartDoorLock: false,
    ac: false,
    ceilingFan: false,
    roomLights: false,
  },
};
