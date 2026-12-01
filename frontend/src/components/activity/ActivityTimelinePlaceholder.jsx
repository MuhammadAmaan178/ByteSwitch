import React from 'react';
import { Clock, Activity } from 'lucide-react';
import { CONNECTION_STATUS } from '../../hooks/useBitRoomTelemetry';

function getEventBadgeStyle(type) {
  if (type === 'ON') {
    return 'bg-status-activeBg border-status-active/30 text-status-active';
  }
  if (type === 'PRESET') {
    return 'bg-status-warningBg border-status-warning/30 text-status-warning';
  }
  return 'bg-canvas-subtle border-border-subtle text-ink-secondary';
}

export default function ActivityTimelinePlaceholder({
  events = [],
  connectionStatus = CONNECTION_STATUS.WAITING_FOR_DOSBOX,
}) {
  return (
    <div className="border border-border rounded-lg bg-surface p-5 shadow-card">
      <div className="flex items-center justify-between pb-3 border-b border-border-subtle">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-ink-secondary" />
          <h2 className="text-sm font-semibold uppercase tracking-wider text-ink font-mono">
            Activity Timeline
          </h2>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-ink-muted font-mono">
          <Activity className="h-3.5 w-3.5" />
          <span>Latest 5 Events</span>
        </div>
      </div>

      <div className="mt-4 space-y-2">
        {events.length === 0 ? (
          <div className="p-3 rounded border border-border-subtle bg-surface-secondary text-xs text-ink-secondary font-mono">
            Session started ({connectionStatus}). Waiting for hardware state transitions from DOSBox...
          </div>
        ) : (
          events.map((item) => (
            <div
              key={item.id}
              className="flex items-start gap-2.5 p-2.5 rounded border border-border-subtle bg-surface-secondary text-xs"
            >
              <span className="font-mono text-ink-muted whitespace-nowrap text-[11px]">
                [{item.timestamp}]
              </span>
              <span
                className={`px-1.5 py-0.5 rounded border font-mono text-[10px] font-semibold whitespace-nowrap ${getEventBadgeStyle(
                  item.type
                )}`}
              >
                {item.transition}
              </span>
              <div className="flex-1 min-w-0">
                <span className="text-ink font-medium">{item.deviceName}</span>
                <span className="text-ink-secondary ml-1.5">
                  ({item.bit} &bull; Key {item.key})
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
