import React, { useState } from 'react';
import { Home, Eye, Radio } from 'lucide-react';
import SmartRoom3D from './SmartRoom3D';
import { ROOM_PRESETS } from '../../data/roomState';
import { CONNECTION_STATUS } from '../../hooks/useBitRoomTelemetry';

const VIEW_MODES = {
  LIVE: 'LIVE',
  PREVIEW_ON: 'PREVIEW_ON',
  PREVIEW_OFF: 'PREVIEW_OFF',
};

export default function RoomPlaceholder({
  liveDeviceStates = ROOM_PRESETS.ALL_OFF,
  connectionStatus = CONNECTION_STATUS.WAITING_FOR_DOSBOX,
}) {
  // Local view selector: defaults to LIVE hardware telemetry.
  // Preview selections are strictly local visual demonstrations and never alter hardware state.
  const [viewMode, setViewMode] = useState(VIEW_MODES.LIVE);

  const isPreviewMode = viewMode !== VIEW_MODES.LIVE;
  const displayedDeviceStates =
    viewMode === VIEW_MODES.PREVIEW_ON
      ? ROOM_PRESETS.ACTIVE
      : viewMode === VIEW_MODES.PREVIEW_OFF
        ? ROOM_PRESETS.ALL_OFF
        : liveDeviceStates;

  return (
    <div className="border border-border rounded-lg bg-surface p-4 sm:p-5 shadow-card flex flex-col h-full">
      {/* Room Card Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border-subtle">
        <div className="flex items-center gap-2">
          <Home className="h-4 w-4 text-ink-secondary" />
          <h2 className="text-sm font-semibold uppercase tracking-wider text-ink font-mono">
            Main Room Area (3D Isometric Cutaway)
          </h2>
        </div>

        {/* Viewing Mode Selector: Live Hardware vs Local Visual Previews */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-ink-muted font-mono hidden sm:inline-flex items-center gap-1">
            {isPreviewMode ? (
              <Eye className="h-3 w-3 text-ink-muted" />
            ) : (
              <Radio className="h-3 w-3 text-status-active" />
            )}
            Room Visual Preview
          </span>
          <div className="inline-flex flex-wrap rounded border border-border p-0.5 bg-canvas-subtle gap-0.5">
            <button
              type="button"
              onClick={() => setViewMode(VIEW_MODES.LIVE)}
              className={`px-2.5 py-1 text-xs font-mono rounded transition-colors ${
                viewMode === VIEW_MODES.LIVE
                  ? 'bg-surface font-semibold text-ink shadow-subtle border border-border'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              Live Hardware
            </button>
            <button
              type="button"
              onClick={() => setViewMode(VIEW_MODES.PREVIEW_ON)}
              className={`px-2.5 py-1 text-xs font-mono rounded transition-colors ${
                viewMode === VIEW_MODES.PREVIEW_ON
                  ? 'bg-surface font-semibold text-ink shadow-subtle border border-border'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              Preview: All Devices ON
            </button>
            <button
              type="button"
              onClick={() => setViewMode(VIEW_MODES.PREVIEW_OFF)}
              className={`px-2.5 py-1 text-xs font-mono rounded transition-colors ${
                viewMode === VIEW_MODES.PREVIEW_OFF
                  ? 'bg-surface font-semibold text-ink shadow-subtle border border-border'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              Preview: All Systems OFF
            </button>
          </div>
        </div>
      </div>

      {/* 3D Smart Room Isometric Cutaway Canvas */}
      <div className="mt-3 flex-1 min-h-[380px] sm:min-h-[440px] flex items-center justify-center rounded border border-border-subtle bg-slate-950 p-1">
        <SmartRoom3D
          deviceStates={displayedDeviceStates}
          connectionStatus={connectionStatus}
          isPreviewMode={isPreviewMode}
        />
      </div>

      {/* Architectural Meta Bar */}
      <div className="mt-3 flex flex-col gap-1.5 border-t border-border-subtle pt-2.5 text-[11px] font-mono text-ink-muted">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span>Scale: 3D Isometric Cutaway</span>
            <span>&bull;</span>
            <span>Interactive Orbit</span>
          </div>
          <div className="text-right">
            <span>
              Lighting:{' '}
              {displayedDeviceStates.roomLights
                ? isPreviewMode
                  ? 'Warm Ambient (Preview: ON)'
                  : 'Warm Ambient (Live: ON)'
                : isPreviewMode
                  ? 'Natural Daylight (Preview: OFF)'
                  : 'Natural Daylight (Live: OFF)'}
            </span>
          </div>
        </div>

        {isPreviewMode ? (
          <div className="px-2.5 py-1.5 rounded bg-status-warningBg border border-status-warning/30 text-status-warning text-center font-semibold">
            VISUAL PREVIEW ONLY &mdash; Does not control or reflect live DOSBox hardware.
          </div>
        ) : (
          <div className="px-2.5 py-1.5 rounded bg-canvas-subtle border border-border-subtle text-ink-secondary text-center">
            LIVE HARDWARE VIEW &bull; Source: DOSBox Telemetry ({connectionStatus})
          </div>
        )}
      </div>
    </div>
  );
}
