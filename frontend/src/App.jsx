import React from 'react';
import Header from './components/layout/Header';
import Footer from './components/layout/Footer';
import RoomPlaceholder from './components/room/RoomPlaceholder';
import DevicePanelPlaceholder from './components/devices/DevicePanelPlaceholder';
import RegisterSectionPlaceholder from './components/register/RegisterSectionPlaceholder';
import ActivityTimelinePlaceholder from './components/activity/ActivityTimelinePlaceholder';
import { useBitRoomTelemetry } from './hooks/useBitRoomTelemetry';

export default function App() {
  const {
    binary,
    hex,
    decimal,
    mode,
    deviceStates,
    connectionStatus,
    lastUpdatedAt,
    changedBits,
    activityEvents,
  } = useBitRoomTelemetry();

  return (
    <div className="min-h-screen bg-canvas flex flex-col font-sans">
      {/* Top Header with live connection status, mode, and architecture badges */}
      <Header
        connectionStatus={connectionStatus}
        mode={mode}
        lastUpdatedAt={lastUpdatedAt}
      />

      {/* Main Responsive Grid Layout */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Top Section: Room Visual Canvas + Hardware Device Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <RoomPlaceholder
              liveDeviceStates={deviceStates}
              connectionStatus={connectionStatus}
            />
          </div>
          <div className="lg:col-span-1">
            <DevicePanelPlaceholder
              deviceStates={deviceStates}
              connectionStatus={connectionStatus}
            />
          </div>
        </div>

        {/* Lower Section: 8086 Register Telemetry + Activity Timeline */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <RegisterSectionPlaceholder
            binary={binary}
            hex={hex}
            decimal={decimal}
            lastUpdatedAt={lastUpdatedAt}
            changedBits={changedBits}
          />
          <ActivityTimelinePlaceholder
            events={activityEvents}
            connectionStatus={connectionStatus}
          />
        </div>
      </main>

      {/* Footer */}
      <Footer />
    </div>
  );
}
