import React from 'react';
import './roomEffects.css';

/**
 * SmartRoomView — 2D Architectural Top-Down Smart Room
 * 
 * Viewbox: 800 x 500 (Landscape 16:10)
 * Realistic walls, light wooden flooring, 2 windows, bottom-right entrance with swing arc.
 * 4 Furniture pieces: Bed, Study Table, Chair, Small Wardrobe.
 * 8 Smart Devices rendered with realistic 2D architectural vectors.
 * No device names displayed inside the room.
 */
export default function SmartRoomView({ deviceStates = {} }) {
  // Extract individual device boolean states (fallback to false if not set)
  const isBackupPowerOn = Boolean(deviceStates.backupPower);
  const isWifiOn = Boolean(deviceStates.wifiRouter);
  const isCameraOn = Boolean(deviceStates.securityCamera);
  const isAlarmOn = Boolean(deviceStates.intruderAlarm);
  const isDoorLocked = Boolean(deviceStates.smartDoorLock);
  const isAcOn = Boolean(deviceStates.ac);
  const isFanOn = Boolean(deviceStates.ceilingFan);
  const isLightsOn = Boolean(deviceStates.roomLights);

  return (
    <div className="w-full h-full flex items-center justify-center select-none overflow-hidden rounded-lg bg-surface-secondary/50 p-2 sm:p-4">
      <svg
        viewBox="0 0 800 500"
        className="w-full h-auto max-h-[540px] drop-shadow-sm transition-all duration-300"
        style={{ aspectRatio: '800 / 500' }}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label="2D Architectural Smart Room Plan"
      >
        <defs>
          {/* Light Wooden Plank Flooring Pattern */}
          <pattern
            id="lightWoodFlooring"
            width="80"
            height="18"
            patternUnits="userSpaceOnUse"
          >
            {/* Base wood plank color */}
            <rect width="80" height="18" fill="#F4EADB" />
            {/* Horizontal plank seam */}
            <line x1="0" y1="18" x2="80" y2="18" stroke="#E2D4BF" strokeWidth="1" />
            {/* Staggered vertical seams */}
            <line x1="40" y1="0" x2="40" y2="18" stroke="#E2D4BF" strokeWidth="0.8" opacity="0.6" />
            <line x1="80" y1="0" x2="80" y2="18" stroke="#E2D4BF" strokeWidth="0.8" opacity="0.6" />
            {/* Subtle wood grain texture lines */}
            <line x1="8" y1="6" x2="32" y2="6" stroke="#EFE3D0" strokeWidth="0.6" strokeDasharray="3 4" />
            <line x1="48" y1="12" x2="72" y2="12" stroke="#EFE3D0" strokeWidth="0.6" strokeDasharray="4 6" />
          </pattern>

          {/* Room Lights ON: Subtle Warm Yellow Ambient Illumination */}
          <radialGradient id="roomLightsGlow" cx="50%" cy="52%" r="62%">
            <stop offset="0%" stopColor="#FBBF24" stopOpacity="0.28" />
            <stop offset="50%" stopColor="#FCD34D" stopOpacity="0.14" />
            <stop offset="85%" stopColor="#FEF3C7" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#FAF9F5" stopOpacity="0" />
          </radialGradient>

          {/* Room Lights OFF: Natural Daylight Wash from Windows */}
          <radialGradient id="windowDaylightTop" cx="28%" cy="10%" r="55%">
            <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.24" />
            <stop offset="60%" stopColor="#E0F2FE" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="windowDaylightLeft" cx="8%" cy="45%" r="50%">
            <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.22" />
            <stop offset="60%" stopColor="#E0F2FE" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </radialGradient>

          {/* AC Airflow Gradient */}
          <linearGradient id="acAirGradient" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#06B6D4" stopOpacity="0.5" />
            <stop offset="60%" stopColor="#22D3EE" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#67E8F9" stopOpacity="0" />
          </linearGradient>

          {/* Camera Surveillance FOV Gradient */}
          <radialGradient id="cameraFovGradient" cx="100%" cy="50%" r="95%">
            <stop offset="0%" stopColor="#EF4444" stopOpacity="0.28" />
            <stop offset="70%" stopColor="#EF4444" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#EF4444" stopOpacity="0" />
          </radialGradient>

          {/* Alarm Alert Ring Gradient */}
          <radialGradient id="alarmPulseGradient" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.6" />
            <stop offset="60%" stopColor="#F59E0B" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
          </radialGradient>

          {/* Soft Furniture Shadow Filter */}
          <filter id="furnitureShadow" x="-5%" y="-5%" width="110%" height="110%">
            <feDropShadow dx="1" dy="1.5" stdDeviation="1.5" floodColor="#26221D" floodOpacity="0.06" />
          </filter>
        </defs>

        {/* ============================================================== */}
        {/* 1. ROOM INTERIOR FLOORING                                      */}
        {/* ============================================================== */}
        {/* Outer floor canvas */}
        <rect
          x="46"
          y="46"
          width="708"
          height="408"
          fill="url(#lightWoodFlooring)"
        />

        {/* ============================================================== */}
        {/* 2. ILLUMINATION LAYERS (Room Lights ON vs Natural Daylight)    */}
        {/* ============================================================== */}
        {isLightsOn ? (
          /* Subtle warm yellow illumination wash */
          <rect
            x="46"
            y="46"
            width="708"
            height="408"
            fill="url(#roomLightsGlow)"
            className="transition-opacity duration-500"
          />
        ) : (
          /* Natural daylight coming softly from both windows */
          <g className="transition-opacity duration-500">
            <rect x="46" y="46" width="708" height="408" fill="url(#windowDaylightTop)" />
            <rect x="46" y="46" width="708" height="408" fill="url(#windowDaylightLeft)" />
          </g>
        )}

        {/* ============================================================== */}
        {/* 3. FURNITURE (Bed, Study Table, Chair, Small Wardrobe)         */}
        {/* ============================================================== */}
        <g id="furniture-layer" filter="url(#furnitureShadow)">
          {/* BED (Top-Left): Headboard, Mattress, Pillows, Duvet */}
          <g id="furniture-bed">
            {/* Wooden Headboard against top wall */}
            <rect x="62" y="46" width="146" height="12" rx="2" fill="#B8A58D" stroke="#9A856D" strokeWidth="1" />
            {/* Bed Mattress Base */}
            <rect x="64" y="58" width="142" height="182" rx="4" fill="#F8F6F0" stroke="#DFD7CA" strokeWidth="1.2" />
            {/* Left & Right Pillows */}
            <rect x="74" y="66" width="54" height="32" rx="5" fill="#FFFFFF" stroke="#D8D0C2" strokeWidth="1" />
            <rect x="142" y="66" width="54" height="32" rx="5" fill="#FFFFFF" stroke="#D8D0C2" strokeWidth="1" />
            {/* Folded Duvet / Bedspread in neutral beige */}
            <path
              d="M 64 112 Q 135 110 206 112 L 206 236 Q 206 240 202 240 L 68 240 Q 64 240 64 236 Z"
              fill="#E5DDD0"
              stroke="#D1C7B7"
              strokeWidth="1"
            />
            {/* Folded duvet edge shadow line */}
            <line x1="64" y1="124" x2="206" y2="124" stroke="#D6CCBA" strokeWidth="1" strokeDasharray="3 3" />
          </g>

          {/* STUDY TABLE (Top-Right): Light Oak Desk with minimalist laptop */}
          <g id="furniture-study-table">
            <rect x="530" y="46" width="155" height="70" rx="3" fill="#DED2BD" stroke="#C5B79F" strokeWidth="1.2" />
            {/* Desk Pad */}
            <rect x="575" y="58" width="65" height="42" rx="2" fill="#5E5951" opacity="0.35" />
            {/* Minimalist Laptop (Top-Down) */}
            <rect x="590" y="64" width="35" height="24" rx="2" fill="#9CA3AF" stroke="#6B7280" strokeWidth="0.8" />
            <rect x="594" y="67" width="27" height="18" rx="1" fill="#D1D5DB" />
          </g>

          {/* CHAIR (At Study Table): Padded Cushion & Curved Backrest */}
          <g id="furniture-chair">
            {/* Chair seat cushion */}
            <rect x="582" y="128" width="50" height="46" rx="8" fill="#ECE5D9" stroke="#CFC5B3" strokeWidth="1" />
            {/* Curved ergonomic backrest */}
            <path
              d="M 586 168 Q 607 176 628 168 Q 632 165 628 162 Q 607 168 586 162 Q 582 165 586 168 Z"
              fill="#8C8476"
              stroke="#726B5D"
              strokeWidth="0.8"
            />
          </g>

          {/* SMALL WARDROBE (Mid-Lower Left Wall) */}
          <g id="furniture-wardrobe">
            <rect x="46" y="265" width="70" height="100" rx="2" fill="#D5C7B0" stroke="#B8A88E" strokeWidth="1.2" />
            {/* Double Door Dividing Line */}
            <line x1="46" y1="315" x2="116" y2="315" stroke="#BAA78C" strokeWidth="1" />
            {/* Door Handles */}
            <rect x="108" y="306" width="3" height="7" rx="1" fill="#4B473F" />
            <rect x="108" y="317" width="3" height="7" rx="1" fill="#4B473F" />
            {/* Internal Shelf Indication */}
            <line x1="52" y1="270" x2="52" y2="360" stroke="#C7B89E" strokeWidth="0.8" strokeDasharray="4 4" />
          </g>
        </g>

        {/* ============================================================== */}
        {/* 4. UTILITY CORNER SHELF (Bottom-Left)                          */}
        {/* ============================================================== */}
        <g id="utility-corner-base">
          {/* Subtle compact wall shelf for Router & UPS */}
          <rect x="46" y="396" width="112" height="58" rx="2" fill="#E6DDD0" stroke="#CDC3B4" strokeWidth="1" opacity="0.8" />
          <line x1="102" y1="396" x2="102" y2="454" stroke="#DDD3C4" strokeWidth="0.8" strokeDasharray="2 2" />
        </g>

        {/* ============================================================== */}
        {/* 5. ARCHITECTURAL WALLS, WINDOWS, & ENTRANCE DOOR               */}
        {/* ============================================================== */}
        <g id="architectural-envelope">
          {/* TOP WALL (broken for Window 1 at x: 170 to 290) */}
          {/* Top Wall Segment A (Left) */}
          <rect x="30" y="30" width="140" height="16" fill="#423E37" stroke="#2B2721" strokeWidth="1" />
          {/* Top Wall Segment B (Right) */}
          <rect x="290" y="30" width="480" height="16" fill="#423E37" stroke="#2B2721" strokeWidth="1" />

          {/* LEFT WALL (broken for Window 2 at y: 135 to 235) */}
          {/* Left Wall Segment A (Top) */}
          <rect x="30" y="46" width="16" height="89" fill="#423E37" stroke="#2B2721" strokeWidth="1" />
          {/* Left Wall Segment B (Bottom) */}
          <rect x="30" y="235" width="16" height="235" fill="#423E37" stroke="#2B2721" strokeWidth="1" />

          {/* RIGHT WALL (Solid continuous wall) */}
          <rect x="754" y="30" width="16" height="440" fill="#423E37" stroke="#2B2721" strokeWidth="1" />

          {/* BOTTOM WALL (broken for Entrance Door at x: 625 to 710) */}
          {/* Bottom Wall Segment A (Left) */}
          <rect x="30" y="454" width="595" height="16" fill="#423E37" stroke="#2B2721" strokeWidth="1" />
          {/* Bottom Wall Segment B (Right Corner) */}
          <rect x="710" y="454" width="60" height="16" fill="#423E37" stroke="#2B2721" strokeWidth="1" />

          {/* ------------------------------------------------------------ */}
          {/* WINDOW 1: Upper Wall (x: 170 to 290, width: 120)             */}
          {/* ------------------------------------------------------------ */}
          <g id="window-1-top">
            {/* Outer Window Sill */}
            <rect x="168" y="28" width="124" height="20" fill="#E8E2D5" stroke="#7A7469" strokeWidth="1" />
            {/* Window Frame Glass Lines */}
            <line x1="170" y1="36" x2="290" y2="36" stroke="#0284C7" strokeWidth="2" opacity="0.75" />
            <line x1="170" y1="40" x2="290" y2="40" stroke="#0284C7" strokeWidth="1.5" opacity="0.6" />
            {/* Window Mullions */}
            <line x1="210" y1="30" x2="210" y2="46" stroke="#7A7469" strokeWidth="1.2" />
            <line x1="250" y1="30" x2="250" y2="46" stroke="#7A7469" strokeWidth="1.2" />
          </g>

          {/* ------------------------------------------------------------ */}
          {/* WINDOW 2: Left Wall (y: 135 to 235, height: 100)             */}
          {/* ------------------------------------------------------------ */}
          <g id="window-2-left">
            {/* Outer Window Sill */}
            <rect x="28" y="133" width="20" height="104" fill="#E8E2D5" stroke="#7A7469" strokeWidth="1" />
            {/* Window Frame Glass Lines */}
            <line x1="36" y1="135" x2="36" y2="235" stroke="#0284C7" strokeWidth="2" opacity="0.75" />
            <line x1="40" y1="135" x2="40" y2="235" stroke="#0284C7" strokeWidth="1.5" opacity="0.6" />
            {/* Window Mullions */}
            <line x1="30" y1="185" x2="46" y2="185" stroke="#7A7469" strokeWidth="1.2" />
          </g>

          {/* ------------------------------------------------------------ */}
          {/* ENTRANCE DOOR: Bottom-Right with Visible Inward Swing Arc   */}
          {/* ------------------------------------------------------------ */}
          <g id="entrance-door-complex">
            {/* Door Threshold / Frame Opening */}
            <rect x="625" y="454" width="85" height="16" fill="#EAE3D5" stroke="#9C9484" strokeWidth="0.8" />
            <line x1="625" y1="454" x2="625" y2="470" stroke="#3E392F" strokeWidth="2" />
            <line x1="710" y1="454" x2="710" y2="470" stroke="#3E392F" strokeWidth="2" />

            {/* Quarter-circle Inward Swing Arc */}
            <path
              d="M 710 454 A 85 85 0 0 0 625 369"
              fill="none"
              stroke="#B3AAA0"
              strokeWidth="1.2"
              strokeDasharray="4 4"
            />

            {/* Open Door Leaf (hinged at x: 625, y: 454, swung inward 90° along wall) */}
            <g id="door-leaf">
              <rect
                x="621"
                y="369"
                width="6"
                height="85"
                rx="1"
                fill="#C4B49C"
                stroke="#6B6253"
                strokeWidth="1"
              />
              {/* Door Hinge */}
              <circle cx="624" cy="454" r="2.5" fill="#4B473F" />
            </g>
          </g>
        </g>

        {/* ============================================================== */}
        {/* 6. EIGHT SMART DEVICES (Architectural vectors & visual states) */}
        {/* ============================================================== */}

        {/* ------------------------------------------------------------ */}
        {/* DEVICE 1: AC (Upper Wall) — ON Color: Cyan                   */}
        {/* ------------------------------------------------------------ */}
        <g id="device-ac" transform="translate(340, 46)">
          {/* AC Unit Body mounted flush against top wall */}
          <rect
            x="0"
            y="0"
            width="120"
            height="26"
            rx="3"
            fill={isAcOn ? '#ECFEFF' : '#E5E0D5'}
            stroke={isAcOn ? '#06B6D4' : '#78716C'}
            strokeWidth={isAcOn ? '1.8' : '1.2'}
            className="transition-colors duration-300"
          />
          {/* Top air intake grille slats */}
          <line x1="12" y1="6" x2="108" y2="6" stroke={isAcOn ? '#0891B2' : '#A8A29E'} strokeWidth="1" strokeDasharray="3 2" />
          <line x1="12" y1="10" x2="108" y2="10" stroke={isAcOn ? '#0891B2' : '#A8A29E'} strokeWidth="1" strokeDasharray="3 2" />
          {/* Lower front louver discharge vent */}
          <rect
            x="14"
            y="17"
            width="92"
            height="5"
            rx="1.5"
            fill={isAcOn ? '#06B6D4' : '#A8A29E'}
            opacity={isAcOn ? '0.9' : '0.5'}
          />
          {/* Sleek status LED indicator on right */}
          <circle
            cx="111"
            cy="19"
            r="2.2"
            fill={isAcOn ? '#06B6D4' : '#78716C'}
          />

          {/* AC ON Visual Effect: Subtle flowing cyan airflow ripples */}
          {isAcOn && (
            <g className="anim-ac-airflow">
              {/* Flowing soft airflow paths */}
              <path
                d="M 22 28 C 30 42, 40 48, 50 56"
                fill="none"
                stroke="url(#acAirGradient)"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <path
                d="M 60 28 C 60 44, 60 52, 60 62"
                fill="none"
                stroke="url(#acAirGradient)"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <path
                d="M 98 28 C 90 42, 80 48, 70 56"
                fill="none"
                stroke="url(#acAirGradient)"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </g>
          )}
        </g>

        {/* ------------------------------------------------------------ */}
        {/* DEVICE 2 & 3: CEILING FAN & ROOM LIGHTS (Central Ceiling)     */}
        {/* ------------------------------------------------------------ */}
        {/* DEVICE 3: Room Lights Fixtures — ON Color: Warm Yellow */}
        <g id="device-room-lights">
          {/* Dual Recessed Flush Ceiling Lighting Fixtures */}
          {/* Left Fixture */}
          <g transform="translate(290, 255)">
            <circle
              cx="0"
              cy="0"
              r="14"
              fill={isLightsOn ? '#FEF3C7' : '#EAE4D8'}
              stroke={isLightsOn ? '#FBBF24' : '#78716C'}
              strokeWidth={isLightsOn ? '2' : '1.2'}
              className="transition-colors duration-300"
            />
            <circle
              cx="0"
              cy="0"
              r="7"
              fill={isLightsOn ? '#FBBF24' : '#A8A29E'}
              opacity={isLightsOn ? '0.9' : '0.4'}
            />
          </g>
          {/* Right Fixture */}
          <g transform="translate(510, 255)">
            <circle
              cx="0"
              cy="0"
              r="14"
              fill={isLightsOn ? '#FEF3C7' : '#EAE4D8'}
              stroke={isLightsOn ? '#FBBF24' : '#78716C'}
              strokeWidth={isLightsOn ? '2' : '1.2'}
              className="transition-colors duration-300"
            />
            <circle
              cx="0"
              cy="0"
              r="7"
              fill={isLightsOn ? '#FBBF24' : '#A8A29E'}
              opacity={isLightsOn ? '0.9' : '0.4'}
            />
          </g>
        </g>

        {/* DEVICE 2: Ceiling Fan — ON Color: Soft Blue */}
        <g id="device-ceiling-fan">
          {/* Rotating Blades Group */}
          <g className={isFanOn ? 'anim-fan-spinning' : ''} style={{ transformOrigin: '400px 255px' }}>
            {/* Blade 1 (North-Up) */}
            <path
              d="M 396 244 C 392 210, 394 185, 400 175 C 406 185, 408 210, 404 244 Z"
              fill={isFanOn ? '#BFDBFE' : '#D6D1C7'}
              stroke={isFanOn ? '#60A5FA' : '#78716C'}
              strokeWidth="1.2"
            />
            {/* Blade 2 (Southeast) */}
            <path
              d="M 405 258 C 435 272, 458 286, 466 288 C 462 296, 442 305, 409 265 Z"
              fill={isFanOn ? '#BFDBFE' : '#D6D1C7'}
              stroke={isFanOn ? '#60A5FA' : '#78716C'}
              strokeWidth="1.2"
            />
            {/* Blade 3 (Southwest) */}
            <path
              d="M 395 258 C 365 272, 342 286, 334 288 C 338 296, 358 305, 391 265 Z"
              fill={isFanOn ? '#BFDBFE' : '#D6D1C7'}
              stroke={isFanOn ? '#60A5FA' : '#78716C'}
              strokeWidth="1.2"
            />
          </g>

          {/* Central Motor Hub (Static Center Mount) */}
          <g transform="translate(400, 255)">
            <circle
              cx="0"
              cy="0"
              r="13"
              fill={isFanOn ? '#EFF6FF' : '#E5E0D5'}
              stroke={isFanOn ? '#60A5FA' : '#78716C'}
              strokeWidth={isFanOn ? '2' : '1.5'}
              className="transition-colors duration-300"
            />
            <circle
              cx="0"
              cy="0"
              r="5"
              fill={isFanOn ? '#3B82F6' : '#78716C'}
            />
          </g>
        </g>

        {/* ------------------------------------------------------------ */}
        {/* DEVICE 4: SECURITY CAMERA (Entrance Area) — ON Color: Red    */}
        {/* ------------------------------------------------------------ */}
        <g id="device-security-camera" transform="translate(734, 385)">
          {/* Subtle FOV surveillance cone angled toward entrance door */}
          {isCameraOn && (
            <path
              d="M 0 10 L -90 40 L -60 110 Z"
              fill="url(#cameraFovGradient)"
              className="anim-cam-fov"
            />
          )}

          {/* Wall mount bracket */}
          <rect x="12" y="2" width="8" height="16" rx="1" fill="#4B473F" />
          {/* Camera housing angled toward door */}
          <ellipse
            cx="6"
            cy="10"
            rx="10"
            ry="8"
            fill={isCameraOn ? '#FEE2E2' : '#E5E0D5'}
            stroke={isCameraOn ? '#EF4444' : '#78716C'}
            strokeWidth={isCameraOn ? '1.8' : '1.2'}
            className="transition-colors duration-300"
          />
          {/* Lens aperture */}
          <circle cx="2" cy="11" r="3.5" fill="#1F2937" />
          {/* Recording Status LED indicator */}
          <circle
            cx="9"
            cy="6"
            r="2"
            fill={isCameraOn ? '#EF4444' : '#78716C'}
            className={isCameraOn ? 'anim-cam-led' : ''}
          />
        </g>

        {/* ------------------------------------------------------------ */}
        {/* DEVICE 5: INTRUDER ALARM (Near Entrance) — ON Color: Amber   */}
        {/* ------------------------------------------------------------ */}
        <g id="device-intruder-alarm" transform="translate(752, 424)">
          {/* Pulsing alert indicator halo */}
          {isAlarmOn && (
            <circle
              cx="7"
              cy="12"
              r="18"
              fill="url(#alarmPulseGradient)"
              className="anim-alarm-pulse"
            />
          )}

          {/* Alarm strobe unit chassis on right wall */}
          <rect
            x="0"
            y="0"
            width="14"
            height="24"
            rx="2"
            fill={isAlarmOn ? '#FEF3C7' : '#E5E0D5'}
            stroke={isAlarmOn ? '#F59E0B' : '#78716C'}
            strokeWidth={isAlarmOn ? '1.8' : '1.2'}
            className="transition-colors duration-300"
          />
          {/* Strobe lens top section */}
          <rect
            x="2"
            y="2"
            width="10"
            height="9"
            rx="1"
            fill={isAlarmOn ? '#F59E0B' : '#A8A29E'}
            opacity={isAlarmOn ? '0.95' : '0.5'}
          />
          {/* Sounder louvers bottom section */}
          <line x1="3" y1="14" x2="11" y2="14" stroke={isAlarmOn ? '#D97706' : '#78716C'} strokeWidth="1" />
          <line x1="3" y1="17" x2="11" y2="17" stroke={isAlarmOn ? '#D97706' : '#78716C'} strokeWidth="1" />
          <line x1="3" y1="20" x2="11" y2="20" stroke={isAlarmOn ? '#D97706' : '#78716C'} strokeWidth="1" />
        </g>

        {/* ------------------------------------------------------------ */}
        {/* DEVICE 6: SMART DOOR LOCK (Entrance Door) — ON Color: Green  */}
        {/* ------------------------------------------------------------ */}
        <g id="device-smart-lock" transform="translate(618, 400)">
          {/* Lock Chassis on door leaf */}
          <rect
            x="0"
            y="0"
            width="12"
            height="22"
            rx="2"
            fill={isDoorLocked ? '#ECFDF5' : '#EAE5DB'}
            stroke={isDoorLocked ? '#10B981' : '#78716C'}
            strokeWidth={isDoorLocked ? '1.8' : '1.2'}
            className="transition-colors duration-300"
          />
          {/* Digital Keypad/RFID Touchplate */}
          <rect
            x="2.5"
            y="3"
            width="7"
            height="8"
            rx="1"
            fill={isDoorLocked ? '#065F46' : '#4B473F'}
          />
          {/* Secure Lock Status Bolt / Indicator */}
          <circle
            cx="6"
            cy="16"
            r="2.5"
            fill={isDoorLocked ? '#10B981' : '#78716C'}
          />
          {/* Visible lock latch tongue engaging frame */}
          <rect
            x="11"
            y="14"
            width="3.5"
            height="4"
            fill={isDoorLocked ? '#10B981' : '#78716C'}
          />
        </g>

        {/* ------------------------------------------------------------ */}
        {/* DEVICE 7: WI-FI ROUTER (Utility Corner) — ON Color: Blue     */}
        {/* ------------------------------------------------------------ */}
        <g id="device-wifi-router" transform="translate(56, 408)">
          {/* Dual Antennas */}
          <line x1="6" y1="4" x2="2" y2="-8" stroke={isWifiOn ? '#2563EB' : '#78716C'} strokeWidth="1.5" strokeLinecap="round" />
          <line x1="26" y1="4" x2="30" y2="-8" stroke={isWifiOn ? '#2563EB' : '#78716C'} strokeWidth="1.5" strokeLinecap="round" />

          {/* Router Body */}
          <rect
            x="0"
            y="4"
            width="32"
            height="20"
            rx="2.5"
            fill={isWifiOn ? '#EFF6FF' : '#E5E0D5'}
            stroke={isWifiOn ? '#3B82F6' : '#78716C'}
            strokeWidth={isWifiOn ? '1.8' : '1.2'}
            className="transition-colors duration-300"
          />

          {/* Front Activity LED Indicators */}
          <circle cx="8" cy="14" r="1.5" fill={isWifiOn ? '#3B82F6' : '#78716C'} />
          <circle cx="16" cy="14" r="1.5" fill={isWifiOn ? '#3B82F6' : '#78716C'} />
          <circle cx="24" cy="14" r="1.5" fill={isWifiOn ? '#60A5FA' : '#78716C'} />

          {/* Wi-Fi Signal Wave Radiating Visual Effect */}
          {isWifiOn && (
            <g className="anim-wifi-wave" transform="translate(16, 0)">
              <path
                d="M -8 -4 A 10 10 0 0 1 8 -4"
                fill="none"
                stroke="#3B82F6"
                strokeWidth="1.4"
                strokeLinecap="round"
                opacity="0.8"
              />
              <path
                d="M -13 -9 A 16 16 0 0 1 13 -9"
                fill="none"
                stroke="#60A5FA"
                strokeWidth="1.2"
                strokeLinecap="round"
                opacity="0.5"
              />
            </g>
          )}
        </g>

        {/* ------------------------------------------------------------ */}
        {/* DEVICE 8: BACKUP POWER (Utility Corner) — ON Color: Green    */}
        {/* ------------------------------------------------------------ */}
        <g id="device-backup-power" transform="translate(108, 404)">
          {/* UPS Battery Enclosure */}
          <rect
            x="0"
            y="0"
            width="36"
            height="28"
            rx="2"
            fill={isBackupPowerOn ? '#ECFDF5' : '#E5E0D5'}
            stroke={isBackupPowerOn ? '#10B981' : '#78716C'}
            strokeWidth={isBackupPowerOn ? '1.8' : '1.2'}
            className="transition-colors duration-300"
          />

          {/* Power Switch & Status LED */}
          <circle
            cx="8"
            cy="8"
            r="2"
            fill={isBackupPowerOn ? '#10B981' : '#78716C'}
            className={isBackupPowerOn ? 'anim-power-glow' : ''}
          />

          {/* Battery Level Segment Gauge Bars */}
          <g transform="translate(6, 15)">
            <rect
              x="0"
              y="0"
              width="5"
              height="8"
              rx="0.8"
              fill={isBackupPowerOn ? '#10B981' : '#78716C'}
              opacity={isBackupPowerOn ? '0.95' : '0.4'}
            />
            <rect
              x="6"
              y="0"
              width="5"
              height="8"
              rx="0.8"
              fill={isBackupPowerOn ? '#10B981' : '#78716C'}
              opacity={isBackupPowerOn ? '0.95' : '0.4'}
            />
            <rect
              x="12"
              y="0"
              width="5"
              height="8"
              rx="0.8"
              fill={isBackupPowerOn ? '#10B981' : '#78716C'}
              opacity={isBackupPowerOn ? '0.95' : '0.4'}
            />
            <rect
              x="18"
              y="0"
              width="5"
              height="8"
              rx="0.8"
              fill={isBackupPowerOn ? '#34D399' : '#78716C'}
              opacity={isBackupPowerOn ? '0.95' : '0.4'}
            />
          </g>
        </g>
      </svg>
    </div>
  );
}
