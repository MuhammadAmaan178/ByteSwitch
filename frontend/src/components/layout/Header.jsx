import React from 'react';
import { Cpu, Terminal, Radio, Shield } from 'lucide-react';
import { CONNECTION_STATUS } from '../../hooks/useBitRoomTelemetry';

function getStatusBadgeStyle(status) {
  switch (status) {
    case CONNECTION_STATUS.LIVE:
      return {
        dotClass: 'text-status-active',
        textClass: 'text-status-active font-semibold',
        bgClass: 'border-status-active/30 bg-status-activeBg',
      };
    case CONNECTION_STATUS.WAITING_FOR_DOSBOX:
      return {
        dotClass: 'text-status-warning',
        textClass: 'text-status-warning font-semibold',
        bgClass: 'border-status-warning/30 bg-status-warningBg',
      };
    case CONNECTION_STATUS.RECONNECTING:
    case CONNECTION_STATUS.CONNECTING:
      return {
        dotClass: 'text-status-warning animate-pulse',
        textClass: 'text-status-warning font-medium',
        bgClass: 'border-border bg-surface-secondary',
      };
    case CONNECTION_STATUS.OFFLINE:
    default:
      return {
        dotClass: 'text-status-alert',
        textClass: 'text-status-alert font-semibold',
        bgClass: 'border-status-alert/30 bg-status-alertBg',
      };
  }
}

function getModeTextClass(mode) {
  if (mode === 'SECURITY MODE') return 'text-status-warning font-semibold';
  if (mode === 'FULL LOAD') return 'text-status-active font-semibold';
  if (mode === 'CUSTOM CONFIGURATION') return 'text-ink font-semibold';
  return 'text-ink font-medium';
}

export default function Header({
  connectionStatus = CONNECTION_STATUS.WAITING_FOR_DOSBOX,
  mode = 'ALL SYSTEMS OFF',
  lastUpdatedAt = null,
}) {
  const statusStyle = getStatusBadgeStyle(connectionStatus);

  return (
    <header className="border-b border-border bg-surface px-6 py-4 shadow-subtle">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        {/* Project Branding */}
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded border border-border bg-canvas-subtle flex items-center justify-center text-ink shadow-subtle">
            <Cpu className="h-5 w-5 text-ink-secondary" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-ink font-mono">
                BitRoom-8086
              </h1>
              <span className="text-xs px-2 py-0.5 rounded-full border border-border bg-canvas-subtle text-ink-secondary font-mono">
                v1.0 (Live)
              </span>
            </div>
            <p className="text-xs text-ink-secondary mt-0.5">
              Live 8-Bit Smart Room & Security Controller &bull; Telemetry Dashboard
            </p>
          </div>
        </div>

        {/* Global Status Indicators */}
        <div className="flex flex-wrap items-center gap-3 text-xs">
          {/* Live Connection Status */}
          <div
            className={`flex items-center gap-2 px-3 py-1.5 rounded border shadow-subtle ${statusStyle.bgClass}`}
          >
            <Radio className={`h-3.5 w-3.5 ${statusStyle.dotClass}`} />
            <span className="text-ink-muted">Connection:</span>
            <span className={`font-mono ${statusStyle.textClass}`}>{connectionStatus}</span>
            {lastUpdatedAt && (
              <span className="font-mono text-[11px] text-ink-muted pl-1 border-l border-border">
                {lastUpdatedAt}
              </span>
            )}
          </div>

          {/* Live System Mode */}
          <div className="flex items-center gap-2 px-3 py-1.5 rounded border border-border bg-surface-secondary shadow-subtle">
            <Shield className="h-3.5 w-3.5 text-ink-secondary" />
            <span className="text-ink-muted">System Mode:</span>
            <span className={`font-mono ${getModeTextClass(mode)}`}>{mode}</span>
          </div>

          {/* Architecture Badge: Read-Only */}
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-border bg-canvas-muted text-ink-secondary">
            <Terminal className="h-3.5 w-3.5" />
            <span className="font-medium">READ-ONLY TELEMETRY</span>
          </div>
        </div>
      </div>
    </header>
  );
}
