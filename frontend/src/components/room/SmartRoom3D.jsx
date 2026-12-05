import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  ContactShadows,
  Environment,
  OrbitControls,
  PointerLockControls,
} from '@react-three/drei';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import {
  createDigitalDisplayTexture,
  createDrywallTextures,
  createMonitorTexture,
  createRugTextures,
  createScanBeamTexture,
  createWoodFloorTextures,
} from './roomTextures';
import {
  binaryToHex,
  resolveSystemMode,
  TELEMETRY_DEVICES,
} from '../../utils/telemetry';
import { CONNECTION_STATUS } from '../../hooks/useBitRoomTelemetry';

RectAreaLightUniformsLib.init();

const CAMERA_PRESETS = {
  isometric: {
    label: 'Isometric',
    position: [8.8, 7.2, 8.8],
    target: [0, 1.15, 0],
  },
  door: {
    label: 'Security Door',
    position: [-0.4, 2.2, 5.4],
    target: [-4.7, 1.35, 2.1],
  },
  ceiling: {
    label: 'Ceiling',
    position: [0.3, 8.6, 1.4],
    target: [0, 2.4, -0.4],
  },
};

const POV_EYE_HEIGHT = 1.65;
const POV_ENTRY_POS = new THREE.Vector3(0, POV_EYE_HEIGHT, 2.2);
const POV_ENTRY_LOOK = new THREE.Vector3(0, 1.45, -2.0);
const ZOOM_POV_THRESHOLD = 4.8;

const DEVICE_INFO_BY_ID = Object.fromEntries(
  TELEMETRY_DEVICES.map((dev) => [dev.id, dev])
);

// Furniture AABB colliders in XZ plane (with player radius padding)
const FURNITURE_COLLIDERS = [
  // Bed on left side (center -2.95, -1.6; size 2.35 x 3.1 + padding)
  { minX: -4.6, maxX: -1.3, minZ: -3.6, maxZ: 0.42 },
  // Desk + ergonomic chair + UPS on back-right
  { minX: 0.45, maxX: 4.8, minZ: -3.8, maxZ: -1.42 },
];

function resolvePlayerCollisions(pos) {
  // Clamp inside interior room walls (player radius 0.45)
  pos.x = THREE.MathUtils.clamp(pos.x, -4.55, 4.55);
  pos.z = THREE.MathUtils.clamp(pos.z, -3.55, 3.55);

  for (const box of FURNITURE_COLLIDERS) {
    if (pos.x > box.minX && pos.x < box.maxX && pos.z > box.minZ && pos.z < box.maxZ) {
      const dLeft = pos.x - box.minX;
      const dRight = box.maxX - pos.x;
      const dBack = pos.z - box.minZ;
      const dFront = box.maxZ - pos.z;
      const minD = Math.min(dLeft, dRight, dBack, dFront);

      if (minD === dLeft) pos.x = box.minX;
      else if (minD === dRight) pos.x = box.maxX;
      else if (minD === dBack) pos.z = box.minZ;
      else pos.z = box.maxZ;
    }
  }
}

function findDeviceIdFromObject(obj) {
  let curr = obj;
  while (curr) {
    if (curr.userData && curr.userData.deviceId) {
      return curr.userData.deviceId;
    }
    curr = curr.parent;
  }
  return null;
}

function CameraAndPovRig({
  isPov,
  onEnterPov,
  presetKey,
  presetVersion,
  controlsRef,
  pointerLockRef,
  dragLookDeltaRef,
  onInspectDevice,
}) {
  const { camera, scene } = useThree();
  const isTransitioningOrbit = useRef(false);
  const isEnteringPov = useRef(false);
  const desiredPos = useRef(new THREE.Vector3(...CAMERA_PRESETS.isometric.position));
  const desiredTarget = useRef(new THREE.Vector3(...CAMERA_PRESETS.isometric.target));
  const desiredQuat = useRef(new THREE.Quaternion());
  const keysRef = useRef(new Set());
  const bobTimerRef = useRef(0);
  const raycasterRef = useRef(new THREE.Raycaster());
  const lastRayTimeRef = useRef(0);
  const lastInspectedRef = useRef(null);

  const forwardVec = useRef(new THREE.Vector3());
  const rightVec = useRef(new THREE.Vector3());
  const moveVec = useRef(new THREE.Vector3());
  const upVec = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const euler = useMemo(() => new THREE.Euler(0, 0, 0, 'YXZ'), []);

  // Track WASD and Arrow keys for POV movement
  useEffect(() => {
    const onKeyDown = (e) => {
      keysRef.current.add(e.code);
    };
    const onKeyUp = (e) => {
      keysRef.current.delete(e.code);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Orbit preset transitions
  useEffect(() => {
    if (isPov) return;
    const preset = CAMERA_PRESETS[presetKey] || CAMERA_PRESETS.isometric;
    desiredPos.current.set(...preset.position);
    desiredTarget.current.set(...preset.target);
    isTransitioningOrbit.current = true;
    isEnteringPov.current = false;
  }, [presetKey, presetVersion, isPov]);

  // Enter POV transition
  useEffect(() => {
    if (!isPov) {
      if (lastInspectedRef.current !== null) {
        lastInspectedRef.current = null;
        onInspectDevice(null);
      }
      return;
    }
    isTransitioningOrbit.current = false;
    isEnteringPov.current = true;
    const lookMatrix = new THREE.Matrix4().lookAt(POV_ENTRY_POS, POV_ENTRY_LOOK, upVec);
    desiredQuat.current.setFromRotationMatrix(lookMatrix);
  }, [isPov, onInspectDevice, upVec]);

  useFrame(({ clock }, delta) => {
    // 1. Cutaway Orbit Mode
    if (!isPov) {
      if (isTransitioningOrbit.current && controlsRef.current) {
        const alpha = Math.min(1, delta * 5.2);
        camera.position.lerp(desiredPos.current, alpha);
        controlsRef.current.target.lerp(desiredTarget.current, alpha);
        controlsRef.current.update();

        if (
          camera.position.distanceTo(desiredPos.current) < 0.03 &&
          controlsRef.current.target.distanceTo(desiredTarget.current) < 0.03
        ) {
          camera.position.copy(desiredPos.current);
          controlsRef.current.target.copy(desiredTarget.current);
          controlsRef.current.update();
          isTransitioningOrbit.current = false;
        }
      } else if (controlsRef.current) {
        const dist = camera.position.distanceTo(controlsRef.current.target);
        if (dist < ZOOM_POV_THRESHOLD) {
          onEnterPov();
        }
      }
      return;
    }

    // 2. Smooth Entry Lerp into POV
    if (isEnteringPov.current) {
      const alpha = Math.min(1, delta * 5.5);
      camera.position.lerp(POV_ENTRY_POS, alpha);
      camera.quaternion.slerp(desiredQuat.current, alpha);

      if (camera.position.distanceTo(POV_ENTRY_POS) < 0.03) {
        camera.position.copy(POV_ENTRY_POS);
        camera.quaternion.copy(desiredQuat.current);
        isEnteringPov.current = false;
      }
      return;
    }

    // 3. Fallback click-and-drag look when PointerLock is not active
    if (
      dragLookDeltaRef.current.dx !== 0 ||
      dragLookDeltaRef.current.dy !== 0
    ) {
      euler.setFromQuaternion(camera.quaternion, 'YXZ');
      euler.y -= dragLookDeltaRef.current.dx * 0.0032;
      euler.x -= dragLookDeltaRef.current.dy * 0.0032;
      euler.x = THREE.MathUtils.clamp(euler.x, -Math.PI / 2 + 0.12, Math.PI / 2 - 0.12);
      camera.quaternion.setFromEuler(euler);
      dragLookDeltaRef.current.dx = 0;
      dragLookDeltaRef.current.dy = 0;
    }

    // 4. First-Person WASD / Arrow Movement + Head-Bob + Collision
    const keys = keysRef.current;
    const moveZ =
      (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) -
      (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    const moveX =
      (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) -
      (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);

    if (moveZ !== 0 || moveX !== 0) {
      camera.getWorldDirection(forwardVec.current);
      forwardVec.current.y = 0;
      if (forwardVec.current.lengthSq() > 0.0001) {
        forwardVec.current.normalize();
      }
      rightVec.current.crossVectors(forwardVec.current, upVec).normalize();

      moveVec.current
        .set(0, 0, 0)
        .addScaledVector(forwardVec.current, moveZ)
        .addScaledVector(rightVec.current, moveX)
        .normalize()
        .multiplyScalar(3.2 * delta);

      camera.position.add(moveVec.current);
      resolvePlayerCollisions(camera.position);

      bobTimerRef.current += delta * 10;
      camera.position.y = POV_EYE_HEIGHT + Math.sin(bobTimerRef.current) * 0.032;
    } else {
      camera.position.y = THREE.MathUtils.lerp(
        camera.position.y,
        POV_EYE_HEIGHT,
        Math.min(1, delta * 8)
      );
    }

    // 5. Center-Screen Raycast Inspection (throttled ~12Hz)
    const now = clock.getElapsedTime();
    if (now - lastRayTimeRef.current > 0.08) {
      lastRayTimeRef.current = now;
      raycasterRef.current.setFromCamera({ x: 0, y: 0 }, camera);
      raycasterRef.current.far = 12;
      const hits = raycasterRef.current.intersectObjects(scene.children, true);
      let foundId = null;
      for (const hit of hits) {
        const id = findDeviceIdFromObject(hit.object);
        if (id) {
          foundId = id;
          break;
        }
        // Stop raycast at solid walls/furniture so we don't inspect through objects
        if (hit.object.isMesh && hit.object.material && !hit.object.material.transparent) {
          break;
        }
      }
      if (foundId !== lastInspectedRef.current) {
        lastInspectedRef.current = foundId;
        onInspectDevice(foundId);
      }
    }
  });

  return isPov ? (
    <PointerLockControls ref={pointerLockRef} selector="#pov-canvas-container" />
  ) : (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.075}
      minPolarAngle={0.18}
      maxPolarAngle={Math.PI / 2 - 0.08}
      minDistance={3.6}
      maxDistance={20}
      onStart={() => {
        isTransitioningOrbit.current = false;
      }}
    />
  );
}

function RoomArchitecture({ roomLights, isPov }) {
  const woodFloor = useMemo(() => createWoodFloorTextures(), []);
  const drywall = useMemo(() => createDrywallTextures(), []);
  const rugTex = useMemo(() => createRugTextures(), []);
  const monitorTex = useMemo(() => createMonitorTexture(), []);

  return (
    <group>
      {/* Satin Hardwood Floor Slab */}
      <mesh position={[0, -0.14, 0]} receiveShadow>
        <boxGeometry args={[10.4, 0.28, 8.4]} />
        <meshStandardMaterial
          map={woodFloor.map}
          roughnessMap={woodFloor.roughnessMap}
          bumpMap={woodFloor.bumpMap}
          bumpScale={0.018}
          roughness={0.35}
          metalness={0.06}
        />
      </mesh>

      {/* Architectural Cutaway Slab Skirt */}
      <mesh position={[0, -0.31, 0]}>
        <boxGeometry args={[10.44, 0.08, 8.44]} />
        <meshStandardMaterial color="#0f172a" roughness={0.7} metalness={0.2} />
      </mesh>

      {/* Back Wall (z = -4.1) */}
      <mesh position={[0, 2.0, -4.1]} receiveShadow castShadow>
        <boxGeometry args={[10.4, 4.0, 0.22]} />
        <meshStandardMaterial
          map={drywall.map}
          bumpMap={drywall.bumpMap}
          bumpScale={0.012}
          roughness={0.92}
        />
      </mesh>

      {/* Left Wall (x = -5.1) */}
      <mesh position={[-5.1, 2.0, 0]} receiveShadow castShadow>
        <boxGeometry args={[0.22, 4.0, 8.2]} />
        <meshStandardMaterial
          map={drywall.map}
          bumpMap={drywall.bumpMap}
          bumpScale={0.012}
          roughness={0.92}
        />
      </mesh>

      {/* Charcoal Architectural Baseboards */}
      <mesh position={[0, 0.09, -3.97]} receiveShadow>
        <boxGeometry args={[10.0, 0.18, 0.05]} />
        <meshStandardMaterial color="#1e293b" roughness={0.45} />
      </mesh>
      <mesh position={[-4.97, 0.09, 0]} receiveShadow>
        <boxGeometry args={[0.05, 0.18, 8.0]} />
        <meshStandardMaterial color="#1e293b" roughness={0.45} />
      </mesh>

      {/* Crisp White Crown Molding */}
      <mesh position={[0, 3.92, -3.94]}>
        <boxGeometry args={[10.0, 0.16, 0.12]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.55} />
      </mesh>
      <mesh position={[-4.94, 3.92, 0]}>
        <boxGeometry args={[0.12, 0.16, 8.0]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.55} />
      </mesh>

      {/* Enclosing Front Wall, Right Wall & Full Ceiling ONLY in First-Person POV */}
      {isPov ? (
        <group>
          {/* Front Wall (z = +4.1) */}
          <mesh position={[0, 2.0, 4.1]} receiveShadow castShadow>
            <boxGeometry args={[10.4, 4.0, 0.22]} />
            <meshStandardMaterial
              map={drywall.map}
              bumpMap={drywall.bumpMap}
              bumpScale={0.012}
              roughness={0.92}
            />
          </mesh>
          {/* Right Wall (x = +5.1) */}
          <mesh position={[5.1, 2.0, 0]} receiveShadow castShadow>
            <boxGeometry args={[0.22, 4.0, 8.2]} />
            <meshStandardMaterial
              map={drywall.map}
              bumpMap={drywall.bumpMap}
              bumpScale={0.012}
              roughness={0.92}
            />
          </mesh>
          {/* Front & Right Baseboards */}
          <mesh position={[0, 0.09, 3.97]} receiveShadow>
            <boxGeometry args={[10.0, 0.18, 0.05]} />
            <meshStandardMaterial color="#1e293b" roughness={0.45} />
          </mesh>
          <mesh position={[4.97, 0.09, 0]} receiveShadow>
            <boxGeometry args={[0.05, 0.18, 8.0]} />
            <meshStandardMaterial color="#1e293b" roughness={0.45} />
          </mesh>
          {/* Front & Right Crown Molding */}
          <mesh position={[0, 3.92, 3.94]}>
            <boxGeometry args={[10.0, 0.16, 0.12]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.55} />
          </mesh>
          <mesh position={[4.94, 3.92, 0]}>
            <boxGeometry args={[0.12, 0.16, 8.0]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.55} />
          </mesh>
          {/* Full Ceiling Slab */}
          <mesh position={[0, 4.08, 0]} receiveShadow>
            <boxGeometry args={[10.4, 0.18, 8.4]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.9} />
          </mesh>
        </group>
      ) : (
        <group>
          {/* Cutaway Front & Right Low Plinth Edges */}
          <mesh position={[0, 0.07, 4.1]} receiveShadow>
            <boxGeometry args={[10.4, 0.14, 0.2]} />
            <meshStandardMaterial color="#1e293b" roughness={0.6} />
          </mesh>
          <mesh position={[5.1, 0.07, 0]} receiveShadow>
            <boxGeometry args={[0.2, 0.14, 8.2]} />
            <meshStandardMaterial color="#1e293b" roughness={0.6} />
          </mesh>
        </group>
      )}

      {/* Recessed Double-Pane Window with Venetian Blinds on Left Wall */}
      <group position={[-4.97, 2.2, -1.35]}>
        <mesh>
          <boxGeometry args={[0.14, 1.75, 2.3]} />
          <meshStandardMaterial color="#1e293b" roughness={0.45} metalness={0.2} />
        </mesh>
        <mesh position={[0.02, 0, 0]}>
          <boxGeometry args={[0.04, 1.55, 2.1]} />
          <meshStandardMaterial
            color={roomLights ? '#bae6fd' : '#1e3a5f'}
            emissive={roomLights ? '#7dd3fc' : '#1d4ed8'}
            emissiveIntensity={roomLights ? 0.25 : 0.65}
            roughness={0.12}
            metalness={0.15}
          />
        </mesh>
        <mesh position={[0.04, 0, 0]}>
          <boxGeometry args={[0.05, 1.58, 0.07]} />
          <meshStandardMaterial color="#0f172a" roughness={0.4} />
        </mesh>
        {Array.from({ length: 8 }).map((_, idx) => (
          <mesh
            key={idx}
            position={[0.06, 0.62 - idx * 0.18, 0]}
            rotation={[0, 0, -0.35]}
          >
            <boxGeometry args={[0.06, 0.015, 2.06]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.4} />
          </mesh>
        ))}
        <spotLight
          position={[-0.2, 0.3, 0]}
          angle={0.68}
          penumbra={0.85}
          intensity={roomLights ? 3 : 8}
          distance={10}
          color={roomLights ? '#e0f2fe' : '#60a5fa'}
          castShadow
        />
      </group>

      {/* Modern Bed on Left Side */}
      <group position={[-2.95, 0, -1.6]}>
        <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.35, 0.36, 3.1]} />
          <meshStandardMaterial color="#334155" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.78, -1.48]} castShadow receiveShadow>
          <boxGeometry args={[2.4, 1.15, 0.16]} />
          <meshStandardMaterial color="#1e293b" roughness={0.88} />
        </mesh>
        <mesh position={[0, 0.48, 0.05]} castShadow receiveShadow>
          <boxGeometry args={[2.16, 0.24, 2.84]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.92} />
        </mesh>
        <mesh position={[0, 0.51, 0.72]} castShadow receiveShadow>
          <boxGeometry args={[2.2, 0.25, 1.48]} />
          <meshStandardMaterial color="#475569" roughness={0.9} />
        </mesh>
        {[-0.54, 0.54].map((xPos, idx) => (
          <mesh key={idx} position={[xPos, 0.65, -1.06]} rotation={[0.14, 0, 0]} castShadow>
            <boxGeometry args={[0.84, 0.16, 0.52]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.9} />
          </mesh>
        ))}
      </group>

      {/* Woven Textured Area Rug with Beveled Trim in Center */}
      <group position={[0.45, 0.02, 1.05]}>
        <mesh receiveShadow>
          <boxGeometry args={[4.1, 0.03, 2.9]} />
          <meshStandardMaterial
            map={rugTex.map}
            bumpMap={rugTex.bumpMap}
            bumpScale={0.02}
            roughness={0.95}
          />
        </mesh>
        <mesh position={[0, -0.004, 0]}>
          <boxGeometry args={[4.22, 0.02, 3.02]} />
          <meshStandardMaterial color="#1e293b" roughness={0.9} />
        </mesh>
      </group>

      {/* Detailed Wooden/Metal Workstation Desk on Back-Right */}
      <group position={[2.25, 0, -2.95]}>
        <mesh position={[0, 0.86, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.9, 0.07, 1.25]} />
          <meshStandardMaterial
            map={woodFloor.map}
            roughnessMap={woodFloor.roughnessMap}
            roughness={0.38}
          />
        </mesh>
        {[
          [-1.32, 0.42, -0.5],
          [1.32, 0.42, -0.5],
          [-1.32, 0.42, 0.5],
          [1.32, 0.42, 0.5],
        ].map((pos, idx) => (
          <mesh key={idx} position={pos} castShadow>
            <boxGeometry args={[0.07, 0.84, 0.07]} />
            <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
          </mesh>
        ))}
        <mesh position={[-0.35, 1.28, -0.32]} castShadow>
          <boxGeometry args={[1.28, 0.66, 0.045]} />
          <meshStandardMaterial color="#0f172a" roughness={0.35} metalness={0.4} />
        </mesh>
        <mesh position={[-0.35, 1.28, -0.295]}>
          <planeGeometry args={[1.2, 0.58]} />
          <meshStandardMaterial
            map={monitorTex}
            emissive="#38bdf8"
            emissiveMap={monitorTex}
            emissiveIntensity={0.75}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[-0.35, 0.94, -0.34]}>
          <boxGeometry args={[0.1, 0.2, 0.06]} />
          <meshStandardMaterial color="#475569" metalness={0.8} roughness={0.25} />
        </mesh>
        <mesh position={[-0.35, 0.9, -0.28]}>
          <boxGeometry args={[0.42, 0.02, 0.22]} />
          <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.3} />
        </mesh>
        <mesh position={[-0.35, 0.91, 0.14]} castShadow>
          <boxGeometry args={[0.56, 0.022, 0.18]} />
          <meshStandardMaterial color="#1e293b" roughness={0.5} />
        </mesh>
        <mesh position={[0.14, 0.91, 0.15]} castShadow>
          <boxGeometry args={[0.09, 0.026, 0.14]} />
          <meshStandardMaterial color="#1e293b" roughness={0.4} />
        </mesh>

        {/* Ergonomic Chair */}
        <group position={[-0.35, 0, 0.95]}>
          <mesh position={[0, 0.48, 0]} castShadow>
            <boxGeometry args={[0.64, 0.08, 0.6]} />
            <meshStandardMaterial color="#1e293b" roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.88, 0.27]} rotation={[-0.1, 0, 0]} castShadow>
            <boxGeometry args={[0.58, 0.72, 0.08]} />
            <meshStandardMaterial color="#334155" roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.26, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 0.42, 12]} />
            <meshStandardMaterial color="#64748b" metalness={0.85} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.06, 0]}>
            <cylinderGeometry args={[0.32, 0.32, 0.04, 5]} />
            <meshStandardMaterial color="#0f172a" metalness={0.6} roughness={0.35} />
          </mesh>
        </group>
      </group>

      {/* Recessed Architectural Ceiling Coffers */}
      <group position={[0, 3.92, -0.3]}>
        <mesh castShadow>
          <boxGeometry args={[5.8, 0.16, 0.65]} />
          <meshStandardMaterial color="#1e293b" roughness={0.65} />
        </mesh>
        <mesh position={[0, 0.02, -1.75]} castShadow>
          <boxGeometry args={[0.45, 0.14, 3.6]} />
          <meshStandardMaterial color="#1e293b" roughness={0.65} />
        </mesh>
      </group>
    </group>
  );
}

/* Bit 0: Room Lights — Unlit frosted glass when OFF, smooth 0.4s warm ramp when ON */
function RoomLightsUnit({ isOn }) {
  const pointRef = useRef(null);
  const rectRef = useRef(null);
  const matRefs = useRef([]);

  useFrame((_, delta) => {
    const step = Math.min(1, delta * 7.5);
    if (pointRef.current) {
      pointRef.current.intensity = THREE.MathUtils.lerp(
        pointRef.current.intensity,
        isOn ? 14 : 0,
        step
      );
    }
    if (rectRef.current) {
      rectRef.current.intensity = THREE.MathUtils.lerp(
        rectRef.current.intensity,
        isOn ? 2.6 : 0,
        step
      );
    }
    matRefs.current.forEach((mat) => {
      if (!mat) return;
      mat.emissiveIntensity = THREE.MathUtils.lerp(
        mat.emissiveIntensity,
        isOn ? 1.55 : 0,
        step
      );
    });
  });

  return (
    <group userData={{ deviceId: 'roomLights' }}>
      {[-1.85, 1.85].map((xPos, idx) => (
        <group key={idx} position={[xPos, 3.83, -0.3]}>
          <mesh>
            <boxGeometry args={[1.25, 0.04, 0.44]} />
            <meshStandardMaterial color="#0f172a" roughness={0.4} metalness={0.5} />
          </mesh>
          <mesh position={[0, -0.02, 0]}>
            <boxGeometry args={[1.14, 0.02, 0.34]} />
            <meshStandardMaterial
              ref={(el) => {
                matRefs.current[idx] = el;
              }}
              color={isOn ? '#ffedd5' : '#1e293b'}
              emissive="#ffedd5"
              emissiveIntensity={0}
              roughness={0.35}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}

      <pointLight
        ref={pointRef}
        position={[0, 3.45, -0.2]}
        color="#ffedd5"
        intensity={0}
        distance={18}
        decay={1.6}
        castShadow
      />
      <rectAreaLight
        ref={rectRef}
        position={[0, 3.78, -0.3]}
        rotation={[-Math.PI / 2, 0, 0]}
        width={4.2}
        height={1.6}
        color="#ffedd5"
        intensity={0}
      />
    </group>
  );
}

/* Bit 1: Ceiling Fan — Smooth motor inertia & realistic rotational drag deceleration */
function CeilingFanUnit({ isOn }) {
  const rotorRef = useRef(null);
  const speedRef = useRef(0);

  useFrame((_, delta) => {
    if (isOn) {
      speedRef.current = THREE.MathUtils.lerp(speedRef.current, 9.5, Math.min(1, delta * 1.8));
    } else {
      speedRef.current *= Math.exp(-1.15 * delta);
      if (speedRef.current < 0.01) speedRef.current = 0;
    }
    if (rotorRef.current && speedRef.current > 0) {
      rotorRef.current.rotation.y += speedRef.current * delta;
    }
  });

  return (
    <group position={[0, 3.58, -0.3]} userData={{ deviceId: 'ceilingFan' }}>
      <mesh position={[0, 0.24, 0]}>
        <cylinderGeometry args={[0.1, 0.14, 0.06, 20]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.22} />
      </mesh>
      <mesh position={[0, 0.12, 0]}>
        <cylinderGeometry args={[0.035, 0.035, 0.24, 16]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.18} />
      </mesh>

      <group ref={rotorRef}>
        <mesh castShadow>
          <cylinderGeometry args={[0.2, 0.22, 0.14, 24]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.22} />
        </mesh>
        <mesh position={[0, -0.072, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.14, 0.012, 8, 24]} />
          <meshStandardMaterial
            color={isOn ? '#60a5fa' : '#1e293b'}
            emissive={isOn ? '#3b82f6' : '#000000'}
            emissiveIntensity={isOn ? 1.5 : 0}
            toneMapped={false}
          />
        </mesh>

        {[0, 1, 2, 3].map((i) => (
          <group key={i} rotation={[0, (i * Math.PI) / 2, 0]}>
            <mesh position={[0.2, 0, 0]}>
              <boxGeometry args={[0.16, 0.025, 0.06]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.25} />
            </mesh>
            <mesh position={[0.78, 0, 0]} rotation={[0.16, 0, 0]} castShadow>
              <boxGeometry args={[1.1, 0.024, 0.22]} />
              <meshStandardMaterial color="#785032" roughness={0.42} metalness={0.05} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

/* Bit 2: Air Conditioner — Dark unlit panel & flush louver when OFF; 0.8s open + fade-in mist when ON */
function AirConditionerUnit({ isOn }) {
  const louverRef = useRef(null);
  const mistRefs = useRef([]);
  const mistStrengthRef = useRef(0);
  const displayMatRef = useRef(null);
  const tempTex = useMemo(() => createDigitalDisplayTexture('22°C', '#22d3ee'), []);

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    if (louverRef.current) {
      const targetAngle = isOn ? 0.52 + Math.sin(t * 1.4) * 0.2 : 0;
      louverRef.current.rotation.x = THREE.MathUtils.lerp(
        louverRef.current.rotation.x,
        targetAngle,
        Math.min(1, delta * 3.8)
      );
    }

    if (displayMatRef.current) {
      displayMatRef.current.emissiveIntensity = THREE.MathUtils.lerp(
        displayMatRef.current.emissiveIntensity,
        isOn ? 1.6 : 0,
        Math.min(1, delta * 6)
      );
    }

    mistStrengthRef.current = THREE.MathUtils.lerp(
      mistStrengthRef.current,
      isOn ? 1 : 0,
      Math.min(1, delta * 3.5)
    );

    mistRefs.current.forEach((mesh, idx) => {
      if (!mesh) return;
      if (mistStrengthRef.current < 0.01) {
        mesh.visible = false;
        return;
      }
      mesh.visible = true;
      const phase = (t * 0.55 + idx * 0.2) % 1;
      mesh.position.y = -0.2 - phase * 1.35;
      mesh.position.z = 0.24 + phase * 1.35;
      mesh.scale.x = 1 + phase * 0.6;
      mesh.material.opacity = Math.sin(phase * Math.PI) * 0.12 * mistStrengthRef.current;
    });
  });

  return (
    <group position={[-0.35, 3.22, -3.86]} userData={{ deviceId: 'ac' }}>
      <mesh castShadow>
        <boxGeometry args={[1.8, 0.48, 0.34]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.32} metalness={0.08} />
      </mesh>
      <mesh position={[0, 0.04, 0.16]} rotation={[0.18, 0, 0]}>
        <boxGeometry args={[1.78, 0.36, 0.06]} />
        <meshStandardMaterial color="#f1f5f9" roughness={0.25} metalness={0.1} />
      </mesh>

      {/* Dark matte glass when OFF; crisp cyan 22°C LED when ON */}
      <mesh position={[0.62, 0.04, 0.205]}>
        <planeGeometry args={[0.24, 0.11]} />
        <meshStandardMaterial
          ref={displayMatRef}
          color={isOn ? '#090d16' : '#0f172a'}
          map={isOn ? tempTex : null}
          emissive="#22d3ee"
          emissiveMap={isOn ? tempTex : null}
          emissiveIntensity={0}
          roughness={0.2}
          toneMapped={false}
        />
      </mesh>

      <group position={[0, -0.19, 0.16]} ref={louverRef}>
        <mesh position={[0, 0, 0.04]}>
          <boxGeometry args={[1.52, 0.035, 0.11]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.35} />
        </mesh>
      </group>

      {[-0.55, -0.28, 0, 0.28, 0.55].map((xOffset, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            mistRefs.current[idx] = el;
          }}
          visible={false}
          position={[xOffset, -0.3, 0.3]}
          rotation={[0.72, 0, 0]}
        >
          <planeGeometry args={[0.16, 0.72]} />
          <meshBasicMaterial
            color="#a5f3fc"
            transparent
            opacity={0}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}

/* Bit 3: Smart Door Lock — Hinged door swings ajar (0.18 rad) & deadbolt retracts when UNLOCKED */
function SecurityDoorUnit({ isLocked }) {
  const statusColor = isLocked ? '#10b981' : '#f59e0b';
  const doorPivotRef = useRef(null);
  const boltRef = useRef(null);

  useFrame((_, delta) => {
    const step = Math.min(1, delta * 5.5);
    if (doorPivotRef.current) {
      const targetRot = isLocked ? 0 : 0.18;
      doorPivotRef.current.rotation.y = THREE.MathUtils.lerp(
        doorPivotRef.current.rotation.y,
        targetRot,
        step
      );
    }
    if (boltRef.current) {
      // Slide bolt into doorframe (z = -0.68) when locked, retract (z = -0.56) when unlocked
      const targetZ = isLocked ? -0.68 : -0.56;
      boltRef.current.position.z = THREE.MathUtils.lerp(
        boltRef.current.position.z,
        targetZ,
        Math.min(1, delta * 8)
      );
    }
  });

  return (
    <group position={[-4.96, 1.38, 2.15]} userData={{ deviceId: 'smartDoorLock' }}>
      {/* Thick Dark Door Frame */}
      <mesh castShadow>
        <boxGeometry args={[0.16, 2.76, 1.48]} />
        <meshStandardMaterial color="#0f172a" roughness={0.5} />
      </mesh>

      {/* Hinged Door Pivot on Right Edge (z = +0.66) */}
      <group ref={doorPivotRef} position={[0.04, -0.02, 0.66]}>
        <group position={[0, 0, -0.66]}>
          {/* Panel-Molded Wooden Door */}
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.08, 2.6, 1.32]} />
            <meshStandardMaterial color="#5c3d28" roughness={0.5} />
          </mesh>
          {[0.58, -0.62].map((yPos, idx) => (
            <mesh key={idx} position={[0.05, yPos, 0]}>
              <boxGeometry args={[0.02, 0.88, 0.92]} />
              <meshStandardMaterial color="#4a301e" roughness={0.55} />
            </mesh>
          ))}
          {/* Brushed Steel Handle */}
          <mesh position={[0.09, -0.08, -0.46]}>
            <boxGeometry args={[0.08, 0.045, 0.19]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.18} />
          </mesh>
          {/* Keypad Deadbolt Housing */}
          <mesh position={[0.07, 0.16, -0.49]}>
            <boxGeometry args={[0.06, 0.25, 0.13]} />
            <meshStandardMaterial color="#0f172a" metalness={0.5} roughness={0.3} />
          </mesh>
          {/* Motorized Deadbolt Latch */}
          <mesh ref={boltRef} position={[0.02, 0.16, -0.68]}>
            <boxGeometry args={[0.04, 0.06, 0.14]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.2} />
          </mesh>
          {/* Glowing Status Ring */}
          <mesh position={[0.105, 0.19, -0.49]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.036, 0.009, 10, 24]} />
            <meshStandardMaterial
              color={statusColor}
              emissive={statusColor}
              emissiveIntensity={2.6}
              toneMapped={false}
            />
          </mesh>
          <pointLight position={[0.4, 0.19, -0.49]} color={statusColor} intensity={1.4} distance={2.4} />
        </group>
      </group>
    </group>
  );
}

/* Bit 4: Intruder Alarm — Dark polycarbonate dome when OFF; spinning reflector + red strobe when ON */
function IntruderAlarmUnit({ isOn }) {
  const strobeMatRef = useRef(null);
  const reflectorRef = useRef(null);
  const spotRef = useRef(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (isOn) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 11);
      if (strobeMatRef.current) {
        strobeMatRef.current.emissiveIntensity = 1.4 + pulse * 3.0;
      }
      if (reflectorRef.current) {
        reflectorRef.current.rotation.y = t * 8.5;
      }
      if (spotRef.current) {
        spotRef.current.intensity = 4.5 + pulse * 7.5;
      }
    } else {
      if (strobeMatRef.current) strobeMatRef.current.emissiveIntensity = 0;
      if (spotRef.current) spotRef.current.intensity = 0;
    }
  });

  return (
    <group position={[1.45, 3.08, -3.9]} userData={{ deviceId: 'intruderAlarm' }}>
      <mesh>
        <boxGeometry args={[0.3, 0.3, 0.07]} />
        <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.4} />
      </mesh>
      <mesh position={[0, 0, 0.1]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.085, 0.11, 0.14, 20]} />
        <meshStandardMaterial
          ref={strobeMatRef}
          color={isOn ? '#ef4444' : '#1e293b'}
          emissive="#ef4444"
          emissiveIntensity={0}
          roughness={0.18}
          transparent
          opacity={isOn ? 0.92 : 0.7}
          toneMapped={false}
        />
      </mesh>
      {/* Internal Beacon Reflector + Pulsing Red Strobe Light */}
      <group ref={reflectorRef} position={[0, 0, 0.14]}>
        <mesh position={[0.04, 0, 0]}>
          <boxGeometry args={[0.03, 0.07, 0.03]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.15} />
        </mesh>
        <pointLight ref={spotRef} position={[0.25, 0, 0.25]} color="#ef4444" intensity={0} distance={7} />
      </group>
    </group>
  );
}

/* Bit 5: Security Camera — Parked sleep angle & hidden cone when OFF; active sweep & blinking LED when ON */
function SecurityCameraUnit({ isOn }) {
  const headRef = useRef(null);
  const ledRef = useRef(null);
  const coneRef = useRef(null);
  const coneMatRef = useRef(null);
  const beamTex = useMemo(() => createScanBeamTexture(), []);

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    if (headRef.current) {
      if (isOn) {
        headRef.current.rotation.x = THREE.MathUtils.lerp(
          headRef.current.rotation.x,
          0.45,
          Math.min(1, delta * 4)
        );
        headRef.current.rotation.y = Math.sin(t * 0.7) * 0.45 + 0.78;
      } else {
        // Tilt downward into sleep/parked angle
        headRef.current.rotation.x = THREE.MathUtils.lerp(
          headRef.current.rotation.x,
          0.88,
          Math.min(1, delta * 3.5)
        );
        headRef.current.rotation.y = THREE.MathUtils.lerp(
          headRef.current.rotation.y,
          0.78,
          Math.min(1, delta * 3.5)
        );
      }
    }
    if (ledRef.current) {
      ledRef.current.emissiveIntensity = isOn && Math.sin(t * 6) > 0 ? 3.2 : 0;
    }
    if (coneRef.current && coneMatRef.current) {
      coneRef.current.visible = isOn;
      if (isOn) {
        coneMatRef.current.opacity = THREE.MathUtils.lerp(
          coneMatRef.current.opacity,
          0.55,
          Math.min(1, delta * 4)
        );
      } else {
        coneMatRef.current.opacity = 0;
      }
    }
  });

  return (
    <group position={[-4.7, 3.38, -3.65]} userData={{ deviceId: 'securityCamera' }}>
      <mesh>
        <boxGeometry args={[0.16, 0.16, 0.16]} />
        <meshStandardMaterial color="#0f172a" roughness={0.4} metalness={0.5} />
      </mesh>

      <group ref={headRef} rotation={[0.88, 0.78, 0]}>
        <mesh position={[0, 0, 0.22]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.1, 0.11, 0.38, 20]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.3} metalness={0.35} />
        </mesh>
        <mesh position={[0, 0, 0.42]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.085, 0.085, 0.04, 20]} />
          <meshStandardMaterial color="#020617" metalness={0.9} roughness={0.1} />
        </mesh>
        <mesh position={[0.055, 0.055, 0.435]}>
          <sphereGeometry args={[0.016, 10, 10]} />
          <meshStandardMaterial
            ref={ledRef}
            color={isOn ? '#ef4444' : '#1e293b'}
            emissive="#ef4444"
            emissiveIntensity={0}
            toneMapped={false}
          />
        </mesh>

        <mesh ref={coneRef} visible={false} position={[0, 0, 2.35]} rotation={[-Math.PI / 2, 0, 0]}>
          <coneGeometry args={[1.15, 3.85, 28, 1, true]} />
          <meshBasicMaterial
            ref={coneMatRef}
            map={beamTex}
            transparent
            opacity={0}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      </group>
    </group>
  );
}

/* Bit 6: Wi-Fi Router — Dark LEDs & no rings when OFF; sequential boot blink & rings when ON */
function WifiRouterUnit({ isOn }) {
  const ringsRef = useRef([]);
  const pwrLedRef = useRef(null);
  const wanLedRef = useRef(null);
  const wifiLedRef = useRef(null);
  const onTimeRef = useRef(0);

  useEffect(() => {
    onTimeRef.current = 0;
  }, [isOn]);

  useFrame(({ clock }, delta) => {
    if (!isOn) {
      if (pwrLedRef.current) pwrLedRef.current.emissiveIntensity = 0;
      if (wanLedRef.current) wanLedRef.current.emissiveIntensity = 0;
      if (wifiLedRef.current) wifiLedRef.current.emissiveIntensity = 0;
      return;
    }

    onTimeRef.current += delta;
    const elapsed = onTimeRef.current;

    // Sequential boot-up LED blink followed by steady glow
    if (pwrLedRef.current) {
      pwrLedRef.current.emissiveIntensity = 2.5;
    }
    if (wanLedRef.current) {
      wanLedRef.current.emissiveIntensity =
        elapsed < 0.35 ? 0 : elapsed < 0.7 ? (Math.sin(elapsed * 24) > 0 ? 2.5 : 0) : 2.5;
    }
    if (wifiLedRef.current) {
      wifiLedRef.current.emissiveIntensity =
        elapsed < 0.7 ? 0 : elapsed < 1.1 ? (Math.sin(elapsed * 24) > 0 ? 2.8 : 0) : 2.8;
    }

    const t = clock.getElapsedTime();
    ringsRef.current.forEach((ring, idx) => {
      if (!ring) return;
      const phase = (t * 0.65 + idx * 0.33) % 1;
      const scale = 0.22 + phase * 1.1;
      ring.scale.set(scale, scale, 1);
      ring.position.y = 0.2 + phase * 0.6;
      ring.material.opacity = elapsed > 0.7 ? (1 - phase) * 0.32 : 0;
    });
  });

  return (
    <group position={[3.1, 0.94, -2.95]} userData={{ deviceId: 'wifiRouter' }}>
      <mesh castShadow>
        <boxGeometry args={[0.42, 0.08, 0.26]} />
        <meshStandardMaterial color="#0f172a" roughness={0.45} metalness={0.2} />
      </mesh>
      {[-0.14, 0.14].map((xPos, idx) => (
        <mesh key={idx} position={[xPos, 0.15, -0.08]}>
          <cylinderGeometry args={[0.012, 0.014, 0.24, 10]} />
          <meshStandardMaterial color="#1e293b" roughness={0.4} />
        </mesh>
      ))}

      {/* PWR, WAN, 5G Pinpoint LEDs */}
      <mesh position={[-0.1, 0.01, 0.133]}>
        <sphereGeometry args={[0.013, 8, 8]} />
        <meshStandardMaterial
          ref={pwrLedRef}
          color={isOn ? '#10b981' : '#1e293b'}
          emissive="#10b981"
          emissiveIntensity={0}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[-0.02, 0.01, 0.133]}>
        <sphereGeometry args={[0.013, 8, 8]} />
        <meshStandardMaterial
          ref={wanLedRef}
          color={isOn ? '#10b981' : '#1e293b'}
          emissive="#10b981"
          emissiveIntensity={0}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0.06, 0.01, 0.133]}>
        <sphereGeometry args={[0.013, 8, 8]} />
        <meshStandardMaterial
          ref={wifiLedRef}
          color={isOn ? '#3b82f6' : '#1e293b'}
          emissive="#3b82f6"
          emissiveIntensity={0}
          toneMapped={false}
        />
      </mesh>

      {isOn &&
        [0, 1, 2].map((idx) => (
          <mesh
            key={idx}
            ref={(el) => {
              ringsRef.current[idx] = el;
            }}
            position={[0, 0.2, 0]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <torusGeometry args={[0.36, 0.008, 8, 32]} />
            <meshBasicMaterial color="#60a5fa" transparent opacity={0.28} depthWrite={false} />
          </mesh>
        ))}
    </group>
  );
}

/* Bit 7: Backup Power UPS — Unlit when OFF; sequential charge bars & traveling cable pulse when ON */
function BackupPowerUnit({ isOn }) {
  const oledTex = useMemo(() => createDigitalDisplayTexture('100%', '#10b981'), []);
  const oledMatRef = useRef(null);
  const barRefs = useRef([]);
  const cableMatRef = useRef(null);
  const pulseRef = useRef(null);
  const onTimeRef = useRef(0);

  useEffect(() => {
    onTimeRef.current = 0;
  }, [isOn]);

  useFrame(({ clock }, delta) => {
    if (!isOn) {
      if (oledMatRef.current) oledMatRef.current.emissiveIntensity = 0;
      if (cableMatRef.current) cableMatRef.current.emissiveIntensity = 0;
      barRefs.current.forEach((mat) => {
        if (mat) mat.emissiveIntensity = 0;
      });
      if (pulseRef.current) pulseRef.current.visible = false;
      return;
    }

    onTimeRef.current += delta;
    const elapsed = onTimeRef.current;

    if (oledMatRef.current) {
      oledMatRef.current.emissiveIntensity = THREE.MathUtils.lerp(
        oledMatRef.current.emissiveIntensity,
        1.8,
        Math.min(1, delta * 6)
      );
    }

    // Sequential bottom-to-top battery bar illumination
    barRefs.current.forEach((mat, idx) => {
      if (!mat) return;
      const target = elapsed >= idx * 0.14 ? 2.2 : 0;
      mat.emissiveIntensity = THREE.MathUtils.lerp(
        mat.emissiveIntensity,
        target,
        Math.min(1, delta * 10)
      );
    });

    if (cableMatRef.current) {
      cableMatRef.current.emissiveIntensity = 0.85;
    }

    // Traveling power pulse along the baseboard cable toward the desk
    if (pulseRef.current) {
      pulseRef.current.visible = true;
      const phase = (clock.getElapsedTime() * 0.75) % 1;
      pulseRef.current.position.x = THREE.MathUtils.lerp(4.2, 2.3, phase);
    }
  });

  return (
    <group userData={{ deviceId: 'backupPower' }}>
      <group position={[4.25, 0.44, -3.2]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.58, 0.88, 0.64]} />
          <meshStandardMaterial color="#0f172a" roughness={0.38} metalness={0.35} />
        </mesh>
        {/* Front OLED Display */}
        <mesh position={[0, 0.24, 0.324]}>
          <planeGeometry args={[0.32, 0.14]} />
          <meshStandardMaterial
            ref={oledMatRef}
            color={isOn ? '#05080f' : '#090d16'}
            map={isOn ? oledTex : null}
            emissive="#10b981"
            emissiveMap={isOn ? oledTex : null}
            emissiveIntensity={0}
            roughness={0.2}
            toneMapped={false}
          />
        </mesh>
        {/* 4 Battery Charge Bars (Bottom to Top) */}
        {[0, 1, 2, 3].map((idx) => (
          <mesh key={idx} position={[0, -0.24 + idx * 0.1, 0.324]}>
            <boxGeometry args={[0.32, 0.045, 0.015]} />
            <meshStandardMaterial
              ref={(el) => {
                barRefs.current[idx] = el;
              }}
              color={isOn ? '#10b981' : '#1e293b'}
              emissive="#10b981"
              emissiveIntensity={0}
              toneMapped={false}
            />
          </mesh>
        ))}
      </group>

      {/* Baseboard Power Cable */}
      <mesh position={[3.25, 0.03, -3.88]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.022, 0.022, 1.9, 10]} />
        <meshStandardMaterial
          ref={cableMatRef}
          color={isOn ? '#059669' : '#1e293b'}
          emissive="#10b981"
          emissiveIntensity={0}
          roughness={0.6}
          toneMapped={false}
        />
      </mesh>

      {/* Traveling Power Pulse Bead */}
      <mesh ref={pulseRef} visible={false} position={[4.2, 0.03, -3.88]}>
        <sphereGeometry args={[0.042, 10, 10]} />
        <meshStandardMaterial
          color="#6ee7b7"
          emissive="#10b981"
          emissiveIntensity={2.8}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

export default function SmartRoom3D({
  deviceStates = {},
  connectionStatus = CONNECTION_STATUS.WAITING_FOR_DOSBOX,
  isPreviewMode = false,
}) {
  const [activePreset, setActivePreset] = useState('isometric');
  const [presetVersion, setPresetVersion] = useState(0);
  const [isPov, setIsPov] = useState(false);
  const [inspectedDeviceId, setInspectedDeviceId] = useState(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const containerRef = useRef(null);
  const controlsRef = useRef(null);
  const pointerLockRef = useRef(null);
  const isDraggingRef = useRef(false);
  const lastMouseRef = useRef({ x: 0, y: 0 });
  const dragLookDeltaRef = useRef({ dx: 0, dy: 0 });

  const binary = useMemo(
    () => TELEMETRY_DEVICES.map((d) => (deviceStates[d.id] ? '1' : '0')).join(''),
    [deviceStates]
  );
  const formattedBinary = `${binary.slice(0, 4)} ${binary.slice(4)}`;
  const hexValue = useMemo(() => binaryToHex(binary), [binary]);
  const modeLabel = useMemo(() => resolveSystemMode(binary), [binary]);

  const enterPov = useCallback(() => {
    setIsPov(true);
  }, []);

  const exitPov = useCallback(() => {
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
    setIsPov(false);
    setActivePreset('isometric');
    setPresetVersion((v) => v + 1);
  }, []);

  // ESC key handler to exit POV mode
  useEffect(() => {
    if (!isPov) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        exitPov();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isPov, exitPov]);

  // Fullscreen toggle
  const toggleFullscreen = useCallback(() => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleSelectPreset = (key) => {
    if (isPov) {
      if (document.pointerLockElement) document.exitPointerLock();
      setIsPov(false);
    }
    setActivePreset(key);
    setPresetVersion((v) => v + 1);
  };

  // Fallback drag-to-look handlers when PointerLock is not active
  const handleMouseDown = (e) => {
    if (!isPov || document.pointerLockElement) return;
    isDraggingRef.current = true;
    lastMouseRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleMouseMove = (e) => {
    if (!isPov || !isDraggingRef.current || document.pointerLockElement) return;
    dragLookDeltaRef.current.dx += e.clientX - lastMouseRef.current.x;
    dragLookDeltaRef.current.dy += e.clientY - lastMouseRef.current.y;
    lastMouseRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleMouseUp = () => {
    isDraggingRef.current = false;
  };

  const inspectedDevice = inspectedDeviceId ? DEVICE_INFO_BY_ID[inspectedDeviceId] : null;
  const inspectedIsOn = inspectedDevice ? Boolean(deviceStates[inspectedDevice.id]) : false;

  const bgStyle = useMemo(
    () => ({
      background: deviceStates.roomLights
        ? 'radial-gradient(circle at 50% 35%, #1e293b 0%, #0f172a 75%, #020617 100%)'
        : 'radial-gradient(circle at 50% 35%, #0f172a 0%, #060b16 75%, #020617 100%)',
    }),
    [deviceStates.roomLights]
  );

  return (
    <div
      ref={containerRef}
      id="pov-canvas-container"
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      className={`relative w-full rounded overflow-hidden select-none ${
        isFullscreen ? 'h-screen' : 'h-[380px] sm:h-[440px]'
      }`}
      style={bgStyle}
    >
      {/* Top-Left Camera & POV Mode Toolbar */}
      <div className="absolute top-2.5 left-2.5 z-20 flex flex-wrap items-center gap-1.5">
        {Object.entries(CAMERA_PRESETS).map(([key, preset]) => (
          <button
            key={key}
            type="button"
            onClick={() => handleSelectPreset(key)}
            className={`px-2.5 py-1 text-[11px] font-mono rounded border transition-colors backdrop-blur-sm ${
              !isPov && activePreset === key
                ? 'bg-slate-800/90 text-amber-300 border-amber-400/60 font-semibold'
                : 'bg-slate-900/75 text-slate-300 border-slate-700 hover:text-white hover:border-slate-500'
            }`}
          >
            {preset.label}
          </button>
        ))}

        {!isPov ? (
          <button
            type="button"
            onClick={enterPov}
            className="px-2.5 py-1 text-[11px] font-mono rounded border bg-emerald-950/85 text-emerald-300 border-emerald-500/50 hover:bg-emerald-900/90 hover:text-white transition-colors backdrop-blur-sm font-semibold"
          >
            Enter Room (POV)
          </button>
        ) : (
          <button
            type="button"
            onClick={exitPov}
            className="px-2.5 py-1 text-[11px] font-mono rounded border bg-rose-950/85 text-rose-200 border-rose-500/60 hover:bg-rose-900/90 hover:text-white transition-colors backdrop-blur-sm font-semibold"
          >
            Exit to Cutaway (ESC)
          </button>
        )}

        <button
          type="button"
          onClick={toggleFullscreen}
          className="px-2 py-1 text-[11px] font-mono rounded border bg-slate-900/75 text-slate-300 border-slate-700 hover:text-white hover:border-slate-500 transition-colors backdrop-blur-sm"
        >
          {isFullscreen ? 'Exit Full' : 'Fullscreen'}
        </button>
      </div>

      {/* Center Crosshair & Raycast Device Inspection Tag (POV Mode) */}
      {isPov && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
          <div className="relative flex items-center justify-center">
            <div
              className={`h-2 w-2 rounded-full border transition-transform ${
                inspectedDevice
                  ? 'scale-150 bg-emerald-400 border-white shadow-[0_0_8px_#34d399]'
                  : 'bg-white/80 border-slate-900/80'
              }`}
            />
            {inspectedDevice && (
              <div className="absolute top-5 whitespace-nowrap rounded-md backdrop-blur-md bg-slate-950/80 border border-white/20 px-2.5 py-1.5 shadow-xl text-left">
                <div className="flex items-center gap-2 text-[11px] font-mono">
                  <span className="font-semibold text-white">{inspectedDevice.name}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${
                      inspectedIsOn
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                        : 'bg-slate-800 text-slate-400 border border-slate-600/50'
                    }`}
                  >
                    {inspectedIsOn ? 'ON' : 'OFF'}
                  </span>
                </div>
                <div className="mt-0.5 text-[10px] font-mono text-slate-300">
                  Bit D{inspectedDevice.bit} &bull; DOSBox Key {inspectedDevice.key}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Corner Glassmorphic Device Status HUD (In-Game Overlay in POV Mode) */}
      {isPov && (
        <div className="pointer-events-none absolute top-2.5 right-2.5 z-20 w-60 rounded-lg backdrop-blur-md bg-slate-950/75 border border-white/15 p-2.5 text-slate-100 shadow-2xl">
          <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
            <div className="flex items-center gap-1.5 text-[10px] font-mono">
              <span
                className={`h-2 w-2 rounded-full ${
                  isPreviewMode
                    ? 'bg-amber-400'
                    : connectionStatus === CONNECTION_STATUS.LIVE
                      ? 'bg-emerald-400 animate-pulse'
                      : 'bg-slate-400'
                }`}
              />
              <span className="font-semibold tracking-wide text-slate-200">
                {isPreviewMode
                  ? 'PREVIEW'
                  : connectionStatus === CONNECTION_STATUS.LIVE
                    ? 'LIVE DOSBOX'
                    : connectionStatus}
              </span>
            </div>
            <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9px] font-mono text-sky-300">
              {modeLabel}
            </span>
          </div>

          <div className="mt-1.5 flex items-center justify-between text-[11px] font-mono text-slate-300 border-b border-white/10 pb-1.5">
            <span>REG: {formattedBinary}</span>
            <span className="text-amber-300 font-semibold">{hexValue}</span>
          </div>

          <div className="mt-1.5 space-y-1">
            {TELEMETRY_DEVICES.map((dev) => {
              const isOn = Boolean(deviceStates[dev.id]);
              return (
                <div
                  key={dev.id}
                  className="flex items-center justify-between text-[10px] font-mono"
                >
                  <span className="text-slate-300 truncate">
                    <span className="text-slate-500">[{dev.key}]</span> D{dev.bit} {dev.name}
                  </span>
                  <span
                    className={`px-1.5 py-0.2 rounded text-[9px] font-semibold ${
                      isOn
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                        : 'bg-white/5 text-slate-500 border border-white/10'
                    }`}
                  >
                    {isOn ? 'ON' : 'OFF'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Bottom Controls Hint Pill */}
      {isPov ? (
        <div className="pointer-events-none absolute bottom-2.5 left-2.5 z-20 px-2.5 py-1 rounded backdrop-blur-md bg-slate-950/75 border border-white/15 text-[10px] font-mono text-slate-300">
          WASD: Move &bull; Mouse: Look &bull; Look at device to inspect &bull; ESC: Exit POV
        </div>
      ) : (
        <div className="pointer-events-none absolute bottom-2.5 right-2.5 z-20 px-2 py-0.5 rounded bg-slate-900/70 border border-slate-700/80 text-[10px] font-mono text-slate-400">
          Drag to orbit &bull; Scroll in close to enter room
        </div>
      )}

      <Canvas
        shadows
        dpr={[1, 2]}
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
        }}
        camera={{ position: CAMERA_PRESETS.isometric.position, fov: 42, near: 0.1, far: 100 }}
      >
        <Environment preset="apartment" background={false} />

        {/* Calibrated ambient & directional light so walls retain detail when lights are ON */}
        <ambientLight
          intensity={deviceStates.roomLights ? 0.38 : 0.18}
          color={deviceStates.roomLights ? '#ffedd5' : '#1e293b'}
        />
        <directionalLight
          position={[7, 11, 6]}
          intensity={deviceStates.roomLights ? 0.55 : 0.35}
          color={deviceStates.roomLights ? '#ffedd5' : '#64748b'}
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
        />

        <CameraAndPovRig
          isPov={isPov}
          onEnterPov={enterPov}
          presetKey={activePreset}
          presetVersion={presetVersion}
          controlsRef={controlsRef}
          pointerLockRef={pointerLockRef}
          dragLookDeltaRef={dragLookDeltaRef}
          onInspectDevice={setInspectedDeviceId}
        />

        <RoomArchitecture roomLights={Boolean(deviceStates.roomLights)} isPov={isPov} />
        <RoomLightsUnit isOn={Boolean(deviceStates.roomLights)} />
        <CeilingFanUnit isOn={Boolean(deviceStates.ceilingFan)} />
        <AirConditionerUnit isOn={Boolean(deviceStates.ac)} />
        <SecurityDoorUnit isLocked={Boolean(deviceStates.smartDoorLock)} />
        <IntruderAlarmUnit isOn={Boolean(deviceStates.intruderAlarm)} />
        <SecurityCameraUnit isOn={Boolean(deviceStates.securityCamera)} />
        <WifiRouterUnit isOn={Boolean(deviceStates.wifiRouter)} />
        <BackupPowerUnit isOn={Boolean(deviceStates.backupPower)} />

        <ContactShadows position={[0, 0.01, 0]} opacity={0.65} scale={14} blur={2.2} far={4} />

        <EffectComposer>
          <Bloom mipmapBlur luminanceThreshold={1.15} intensity={0.5} />
        </EffectComposer>
      </Canvas>
    </div>
  );
}
