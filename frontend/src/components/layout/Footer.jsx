import React from 'react';

export default function Footer() {
  return (
    <footer className="border-t border-border bg-surface px-6 py-4 mt-8">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between text-xs text-ink-muted gap-2">
        <div>
          <span className="font-semibold text-ink">BitRoom-8086</span> &bull; 8086 Assembly & Python SSE Telemetry Dashboard
        </div>
        <div className="font-mono text-[11px]">
          Phase 1: React Project Setup &bull; Read-Only Architecture
        </div>
      </div>
    </footer>
  );
}
