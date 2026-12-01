import React from 'react';
import { Sliders, Zap, Wifi, Video, Siren, Lock, Snowflake, Fan, Lightbulb } from 'lucide-react';
import { CONNECTION_STATUS } from '../../hooks/useBitRoomTelemetry';

const APPROVED_DEVICES = [
  { id: 'backupPower', name: 'Backup Power', bit: 'D7', key: '7', icon: Zap, onColor: '#10B981' },
  { id: 'wifiRouter', name: 'Wi-Fi Router', bit: 'D6', key: '6', icon: Wifi, onColor: '#3B82F6' },
  { id: 'securityCamera', name: 'Security Camera', bit: 'D5', key: '5', icon: Video, onColor: '#EF4444' },
  { id: 'intruderAlarm', name: 'Intruder Alarm', bit: 'D4', key: '4', icon: Siren, onColor: '#F59E0B' },
  { id: 'smartDoorLock', name: 'Smart Door Lock', bit: 'D3', key: '3', icon: Lock, onColor: '#10B981' },
  { id: 'ac', name: 'AC', bit: 'D2', key: '2', icon: Snowflake, onColor: '#06B6D4' },
  { id: 'ceilingFan', name: 'Ceiling Fan', bit: 'D1', key: '1', icon: Fan, onColor: '#60A5FA' },
  { id: 'roomLights', name: 'Room Lights', bit: 'D0', key: '0', icon: Lightbulb, onColor: '#FBBF24' },
];

function getHardwareBadgeColor(status) {
  if (status === CONNECTION_STATUS.LIVE) {
    return 'text-status-active border-status-active/30 bg-status-activeBg';
  }
  if (status === CONNECTION_STATUS.OFFLINE) {
    return 'text-status-alert border-status-alert/30 bg-status-alertBg';
  }
  return 'text-status-warning border-border bg-surface';
}

export default function DevicePanelPlaceholder({
  deviceStates = {},
  connectionStatus = CONNECTION_STATUS.WAITING_FOR_DOSBOX,
}) {
  return (
    <div className="border border-border rounded-lg bg-surface p-5 shadow-card">
      <div className="flex items-center justify-between pb-3 border-b border-border-subtle">
        <div className="flex items-center gap-2">
          <Sliders className="h-4 w-4 text-ink-secondary" />
          <h2 className="text-sm font-semibold uppercase tracking-wider text-ink font-mono">
            Device Status Panel
          </h2>
        </div>
        <span className="text-xs text-ink-muted font-mono">8 Devices</span>
      </div>

      <div className="mt-3 flex items-center justify-between px-3 py-2 rounded border border-border bg-canvas-subtle">
        <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-ink-secondary">
          HARDWARE STATUS
        </span>
        <span
          className={`text-[11px] font-mono font-medium px-2 py-0.5 rounded border ${getHardwareBadgeColor(
            connectionStatus
          )}`}
        >
          {connectionStatus}
        </span>
      </div>

      <div className="mt-3 space-y-2">
        {APPROVED_DEVICES.map((device) => {
          const Icon = device.icon;
          const isOn = Boolean(deviceStates[device.id]);

          return (
            <div
              key={device.id}
              className={`flex items-center justify-between p-2.5 rounded border transition-colors ${
                isOn
                  ? 'border-border bg-surface shadow-subtle'
                  : 'border-border-subtle bg-surface-secondary'
              }`}
            >
              <div className="flex items-center gap-3">
                <div
                  className="p-1.5 rounded bg-surface border border-border transition-colors"
                  style={
                    isOn
                      ? {
                          color: device.onColor,
                          borderColor: device.onColor,
                        }
                      : undefined
                  }
                >
                  <Icon className={`h-4 w-4 ${isOn ? '' : 'text-ink-secondary'}`} />
                </div>
                <div>
                  <div className="text-xs font-medium text-ink">{device.name}</div>
                  <div className="text-[11px] text-ink-muted font-mono">
                    Bit {device.bit} &bull; Key {device.key}
                  </div>
                </div>
              </div>

              {/* Read-Only Status Indicator */}
              <div className="text-right">
                <span
                  className={`inline-block px-2 py-0.5 text-[11px] font-mono rounded border font-medium ${
                    isOn
                      ? 'bg-status-activeBg border-status-active/30 text-status-active'
                      : 'bg-canvas-subtle border-border text-ink-secondary'
                  }`}
                >
                  {isOn ? 'ON' : 'OFF'}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-4 p-2.5 rounded bg-canvas-subtle border border-border-subtle text-[11px] text-ink-muted text-center font-mono">
        Telemetry only &bull; Device control handled exclusively via DOSBox
      </div>
    </div>
  );
}
