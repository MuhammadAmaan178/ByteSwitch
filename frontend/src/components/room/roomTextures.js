import * as THREE from 'three';

function createCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/**
 * Procedural warm walnut/oak hardwood plank textures (albedo, roughness, bump).
 */
export function createWoodFloorTextures() {
  const size = 512;
  const colorCanvas = createCanvas(size, size);
  const roughCanvas = createCanvas(size, size);
  const bumpCanvas = createCanvas(size, size);

  const cCtx = colorCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');

  const plankRows = 8;
  const plankH = size / plankRows;
  const tones = ['#6e4d34', '#5f412b', '#79563b', '#563a26', '#674730'];

  for (let row = 0; row < plankRows; row++) {
    const y = row * plankH;
    const offset = (row % 2) * (size * 0.5);
    const cols = 2;
    const plankW = size / cols;

    for (let col = -1; col <= cols; col++) {
      const x = col * plankW + offset;
      const tone = tones[(row * 3 + col + 4) % tones.length];

      cCtx.fillStyle = tone;
      cCtx.fillRect(x, y, plankW, plankH);

      // Satin wood roughness (~0.35 => ~90/255)
      const rVal = 82 + ((row * 17 + col * 11) % 24);
      rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      rCtx.fillRect(x, y, plankW, plankH);

      bCtx.fillStyle = 'rgb(145,145,145)';
      bCtx.fillRect(x, y, plankW, plankH);

      // Subtle wood grain streaks
      for (let g = 0; g < 22; g++) {
        const gy = y + ((g * 7 + row * 3) % (plankH - 4)) + 2;
        const alpha = 0.05 + ((g % 5) * 0.02);
        cCtx.fillStyle = g % 2 === 0 ? `rgba(30,18,10,${alpha})` : `rgba(210,165,120,${alpha * 0.6})`;
        cCtx.fillRect(x + 2, gy, plankW - 4, 1.5);

        bCtx.fillStyle = g % 2 === 0 ? 'rgba(110,110,110,0.25)' : 'rgba(175,175,175,0.2)';
        bCtx.fillRect(x + 2, gy, plankW - 4, 1.2);
      }

      // Plank seams
      cCtx.strokeStyle = '#2a1a10';
      cCtx.lineWidth = 2;
      cCtx.strokeRect(x, y, plankW, plankH);

      rCtx.strokeStyle = 'rgb(200,200,200)';
      rCtx.lineWidth = 2;
      rCtx.strokeRect(x, y, plankW, plankH);

      bCtx.strokeStyle = 'rgb(40,40,40)';
      bCtx.lineWidth = 2.5;
      bCtx.strokeRect(x, y, plankW, plankH);
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);

  map.colorSpace = THREE.SRGBColorSpace;
  [map, roughnessMap, bumpMap].forEach((tex) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    tex.needsUpdate = true;
  });

  return { map, roughnessMap, bumpMap };
}

/**
 * Procedural matte painted drywall texture with subtle micro-grain.
 */
export function createDrywallTextures() {
  const size = 256;
  const colorCanvas = createCanvas(size, size);
  const bumpCanvas = createCanvas(size, size);

  const cCtx = colorCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');

  cCtx.fillStyle = '#b4b1aa';
  cCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = 'rgb(128,128,128)';
  bCtx.fillRect(0, 0, size, size);

  // Deterministic micro-grain
  for (let i = 0; i < 3200; i++) {
    const x = (i * 73) % size;
    const y = (i * 137) % size;
    const light = i % 2 === 0;
    cCtx.fillStyle = light ? 'rgba(255,255,255,0.035)' : 'rgba(15,23,42,0.035)';
    cCtx.fillRect(x, y, 2, 2);

    bCtx.fillStyle = light ? 'rgba(165,165,165,0.22)' : 'rgba(95,95,95,0.22)';
    bCtx.fillRect(x, y, 2, 2);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);

  map.colorSpace = THREE.SRGBColorSpace;
  [map, bumpMap].forEach((tex) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 2);
    tex.needsUpdate = true;
  });

  return { map, bumpMap };
}

/**
 * Procedural woven area rug texture.
 */
export function createRugTextures() {
  const size = 256;
  const colorCanvas = createCanvas(size, size);
  const bumpCanvas = createCanvas(size, size);

  const cCtx = colorCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');

  cCtx.fillStyle = '#334155';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = 'rgb(120,120,120)';
  bCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 4) {
    for (let x = 0; x < size; x += 4) {
      const alt = ((x + y) / 4) % 2 === 0;
      cCtx.fillStyle = alt ? 'rgba(148,163,184,0.14)' : 'rgba(15,23,42,0.18)';
      cCtx.fillRect(x, y, 3, 3);
      bCtx.fillStyle = alt ? 'rgb(160,160,160)' : 'rgb(95,95,95)';
      bCtx.fillRect(x, y, 3, 3);
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  [map, bumpMap].forEach((tex) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 4);
    tex.needsUpdate = true;
  });
  return { map, bumpMap };
}

/**
 * Glowing code/telemetry wallpaper for the workstation monitor.
 */
export function createMonitorTexture() {
  const canvas = createCanvas(512, 256);
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 0, 512, 256);

  // Header bar
  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, 512, 28);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 13px monospace';
  ctx.fillText('BITROOM-8086 // TELEMETRY CONSOLE', 14, 19);

  // Code/telemetry lines
  const lines = [
    { color: '#10b981', text: 'MOV AX, DEVICES    ; 8-BIT REGISTER SYNC' },
    { color: '#60a5fa', text: 'SSE STREAM: LIVE   ; 127.0.0.1:5000' },
    { color: '#fbbf24', text: 'MODE: ARCHITECTURAL INTERIOR 3D' },
    { color: '#94a3b8', text: '----------------------------------------' },
    { color: '#38bdf8', text: '[B7] UPS   [B6] WIFI  [B5] CAM  [B4] ALM' },
    { color: '#34d399', text: '[B3] LOCK  [B2] AC    [B1] FAN  [B0] LGT' },
  ];
  ctx.font = '12px monospace';
  lines.forEach((line, i) => {
    ctx.fillStyle = line.color;
    ctx.fillText(line.text, 16, 62 + i * 28);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Vertical alpha gradient for the security camera volumetric scan beam.
 */
export function createScanBeamTexture() {
  const canvas = createCanvas(64, 256);
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, 'rgba(239, 68, 68, 0.28)');
  grad.addColorStop(0.45, 'rgba(239, 68, 68, 0.12)');
  grad.addColorStop(1.0, 'rgba(239, 68, 68, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Crisp digital LED readout texture (used on AC and UPS OLED display).
 */
export function createDigitalDisplayTexture(text, accentColor = '#22d3ee') {
  const canvas = createCanvas(128, 64);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#05080f';
  ctx.fillRect(0, 0, 128, 64);
  ctx.fillStyle = accentColor;
  ctx.font = 'bold 28px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 64, 34);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
