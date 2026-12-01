import React from 'react';
import { Binary, Database } from 'lucide-react';
import { DEFAULT_BINARY, TELEMETRY_DEVICES } from '../../utils/telemetry';

export default function RegisterSectionPlaceholder({
  binary = DEFAULT_BINARY,
  hex = '0x00',
  decimal = 0,
  lastUpdatedAt = null,
  changedBits = [],
}) {
  const changedSet = new Set(changedBits);

  return (
    <div className="border border-border rounded-lg bg-surface p-5 shadow-card">
      <div className="flex items-center justify-between pb-3 border-b border-border-subtle">
        <div className="flex items-center gap-2">
          <Binary className="h-4 w-4 text-ink-secondary" />
          <h2 className="text-sm font-semibold uppercase tracking-wider text-ink font-mono">
            8086 Register & Port Telemetry
          </h2>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono text-ink-muted">
          <Database className="h-3.5 w-3.5" />
          <span>DEVICES (1-Byte)</span>
        </div>
      </div>

      <div className="mt-4 space-y-4">
        {/* Register Values Bar */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="p-3 rounded border border-border-subtle bg-surface-secondary">
            <span className="text-[10px] uppercase font-mono text-ink-muted block">AL / HEX</span>
            <span className="text-base font-mono font-semibold text-ink">{hex}</span>
          </div>
          <div className="p-3 rounded border border-border-subtle bg-surface-secondary">
            <span className="text-[10px] uppercase font-mono text-ink-muted block">Decimal</span>
            <span className="text-base font-mono font-semibold text-ink">{decimal}</span>
          </div>
          <div className="p-3 rounded border border-border-subtle bg-surface-secondary">
            <span className="text-[10px] uppercase font-mono text-ink-muted block">Binary Pattern</span>
            <span className="text-base font-mono font-semibold text-ink tracking-widest">
              {binary}
            </span>
          </div>
          <div className="p-3 rounded border border-border-subtle bg-surface-secondary">
            <span className="text-[10px] uppercase font-mono text-ink-muted block">Last Update</span>
            <span className="text-base font-mono font-semibold text-ink">
              {lastUpdatedAt || 'IDLE'}
            </span>
          </div>
        </div>

        {/* 8-Bit Visual Breakdown */}
        <div>
          <div className="text-[11px] font-mono text-ink-muted mb-2 flex justify-between">
            <span>Bit 7 (MSB)</span>
            <span>Bit 0 (LSB)</span>
          </div>
          <div className="grid grid-cols-8 gap-1.5 text-center font-mono">
            {TELEMETRY_DEVICES.map((device, idx) => {
              const bitVal = binary[idx] === '1' ? 1 : 0;
              const isChanged = changedSet.has(device.bit);

              return (
                <div
                  key={device.bit}
                  className={`p-2 rounded border flex flex-col items-center transition-colors duration-300 ${
                    isChanged
                      ? 'border-status-warning bg-status-warningBg ring-1 ring-status-warning/40'
                      : bitVal === 1
                        ? 'border-status-active/40 bg-status-activeBg'
                        : 'border-border-subtle bg-canvas-subtle'
                  }`}
                >
                  <span className="text-[10px] text-ink-muted">b{device.bit}</span>
                  <span
                    className={`text-sm font-semibold my-0.5 ${
                      bitVal === 1 ? 'text-status-active' : 'text-ink'
                    }`}
                  >
                    {bitVal}
                  </span>
                  <span
                    className="text-[9px] text-ink-secondary truncate w-full"
                    title={device.name}
                  >
                    {device.shortLabel}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
