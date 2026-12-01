import test from 'node:test';
import assert from 'node:assert/strict';
import {
  binaryToDecimal,
  binaryToDeviceStates,
  binaryToHex,
  createTransitionEvents,
  getChangedBits,
  isValidBinary,
  parseBridgePayload,
  resolveSystemMode,
} from './telemetry.js';

test('validates 8-bit binary strings strictly', () => {
  assert.equal(isValidBinary('00000000'), true);
  assert.equal(isValidBinary('11111111'), true);
  assert.equal(isValidBinary('00111000'), true);
  assert.equal(isValidBinary('0011100'), false);
  assert.equal(isValidBinary('001110001'), false);
  assert.equal(isValidBinary('00111002'), false);
  assert.equal(isValidBinary(null), false);
});

test('maps modes and computes HEX/decimal accurately', () => {
  assert.equal(resolveSystemMode('00000000'), 'ALL SYSTEMS OFF');
  assert.equal(resolveSystemMode('00111000'), 'SECURITY MODE');
  assert.equal(resolveSystemMode('11111111'), 'FULL LOAD');
  assert.equal(resolveSystemMode('10000001'), 'CUSTOM CONFIGURATION');
  assert.equal(binaryToHex('00111000'), '0x38');
  assert.equal(binaryToDecimal('00111000'), 56);
  assert.equal(binaryToHex('11111111'), '0xFF');
  assert.equal(binaryToDecimal('11111111'), 255);
});

test('maps Bit 7 (MSB) through Bit 0 (LSB) to exact device keys', () => {
  const onlyBit7 = binaryToDeviceStates('10000000');
  assert.equal(onlyBit7.backupPower, true);
  assert.equal(onlyBit7.roomLights, false);

  const onlyBit0 = binaryToDeviceStates('00000001');
  assert.equal(onlyBit0.roomLights, true);
  assert.equal(onlyBit0.backupPower, false);

  const security = binaryToDeviceStates('00111000');
  assert.equal(security.securityCamera, true);
  assert.equal(security.intruderAlarm, true);
  assert.equal(security.smartDoorLock, true);
  assert.equal(security.ac, false);
});

test('ignores invalid bridge payloads cleanly', () => {
  assert.equal(parseBridgePayload(null), null);
  assert.equal(parseBridgePayload({ binary: 'INVALID' }), null);
  assert.equal(parseBridgePayload({ binary: '0011100' }), null);

  const valid = parseBridgePayload({
    binary: '00111000',
    mode: 'SECURITY MODE',
    updated_at: '2026-12-01T13:30:00+05:00',
  });
  assert.equal(valid.binary, '00111000');
  assert.equal(valid.mode, 'SECURITY MODE');
  assert.equal(valid.deviceStates.securityCamera, true);
});

test('generates group events for presets and individual events for custom transitions', () => {
  assert.deepEqual(getChangedBits('00000000', '00111000'), [5, 4, 3]);

  const secEvents = createTransitionEvents('00000000', '00111000', 'SECURITY MODE', null);
  assert.equal(secEvents.length, 1);
  assert.equal(secEvents[0].deviceName, 'Security Mode');

  const offEvents = createTransitionEvents('00111000', '00000000', 'ALL SYSTEMS OFF', null);
  assert.equal(offEvents.length, 1);
  assert.equal(offEvents[0].deviceName, 'All Systems');

  const customEvents = createTransitionEvents('00000000', '10000001', 'CUSTOM CONFIGURATION', null);
  assert.equal(customEvents.length, 2);
  assert.equal(customEvents[0].deviceName, 'Backup Power');
  assert.equal(customEvents[0].transition, 'ON');
  assert.equal(customEvents[1].deviceName, 'Room Lights');
  assert.equal(customEvents[1].transition, 'ON');

  // Identical repeated state emits no events
  assert.equal(createTransitionEvents('10000001', '10000001', 'CUSTOM CONFIGURATION', null).length, 0);
});
