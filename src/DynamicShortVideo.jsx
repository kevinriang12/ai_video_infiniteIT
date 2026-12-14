import React, { useLayoutEffect } from 'react';
import {
  AbsoluteFill,
  Audio,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
  spring,
} from 'remotion';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';

const FLOOR_Y = -1.65;

// Kamera diatur sebelum draw di setiap render frame
const CameraRig = ({ pos, lookAt }) => {
  const camera = useThree((state) => state.camera);
  useLayoutEffect(() => {
    camera.position.set(pos[0], pos[1], pos[2]);
    camera.lookAt(lookAt[0], lookAt[1], lookAt[2]);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  });
  return null;
};

const PLACE_THEMES = {
  storage_vault: {
    floor: '#e2d9c8',
    wall: '#cbd5e1',
    grid: '#94a3b8',
    accent: '#f59e0b',
    desk: '#334155',
  },
  cyber_cafe: {
    floor: '#d6a87c',
    wall: '#fde68a',
    grid: '#b45309',
    accent: '#ea580c',
    desk: '#78350f',
  },
  cloud_datacenter: {
    floor: '#e2e8f0',
    wall: '#bae6fd',
    grid: '#7dd3fc',
    accent: '#0284c7',
    desk: '#1e293b',
  },
  smartphone_lab: {
    floor: '#d1fae5',
    wall: '#cbd5e1',
    grid: '#6ee7b7',
    accent: '#10b981',
    desk: '#334155',
  },
  modern_studio: {
    floor: '#cbd5e1',
    wall: '#ddd6fe',
    grid: '#a78bfa',
    accent: '#6366f1',
    desk: '#334155',
  },
  neon_cyber_lab: {
    floor: '#1e293b',
    wall: '#0f172a',
    grid: '#38bdf8',
    accent: '#06b6d4',
    desk: '#0f172a',
  },
};

const lerpVal = (a, b, t) => a + (b - a) * t;

// ===========================================================================
// DEKORASI LINGKUNGAN 3D PER LOKASI (menempel tepat di FLOOR_Y = -1.65)
// ===========================================================================
const PlaceEnvironmentProps = ({ place = 'modern_studio', frame = 0, accent = '#38bdf8' }) => {
  if (place === 'storage_vault') {
    const rackH = 3.1;
    return (
      <group>
        {[-2.25, 2.25].map((rx, idx) => (
          <group key={idx} position={[rx, 0, -2.55]}>
            <mesh position={[0, FLOOR_Y + rackH / 2, 0]}>
              <boxGeometry args={[0.92, rackH, 0.72]} />
              <meshStandardMaterial color="#1e293b" metalness={0.55} roughness={0.35} />
            </mesh>
            {[-1.05, -0.45, 0.15, 0.75, 1.25].map((dy, bIdx) => (
              <group key={bIdx} position={[0, FLOOR_Y + rackH / 2 + dy, 0.37]}>
                <mesh>
                  <boxGeometry args={[0.74, 0.34, 0.03]} />
                  <meshStandardMaterial color="#0f172a" />
                </mesh>
                <mesh position={[-0.26, 0, 0.02]}>
                  <sphereGeometry args={[0.028, 8, 8]} />
                  <meshStandardMaterial
                    color={accent}
                    emissive={accent}
                    emissiveIntensity={Math.sin(frame / 5 + bIdx + idx) > 0 ? 1.2 : 0.25}
                  />
                </mesh>
              </group>
            ))}
          </group>
        ))}
        <mesh position={[0, 1.45, -3.55]} rotation={[0, 0, frame * 0.012]}>
          <torusGeometry args={[1.35, 0.06, 12, 36]} />
          <meshStandardMaterial color="#64748b" metalness={0.75} roughness={0.25} />
        </mesh>
      </group>
    );
  }

  if (place === 'cyber_cafe') {
    const potH = 0.44;
    return (
      <group>
        {/* Tanaman hias di pot lantai */}
        <group position={[-2.15, 0, -2.1]}>
          <mesh position={[0, FLOOR_Y + potH / 2, 0]}>
            <cylinderGeometry args={[0.26, 0.2, potH, 16]} />
            <meshStandardMaterial color="#9a3412" roughness={0.6} />
          </mesh>
          {[
            [0, 0.32, 0, 0.28],
            [-0.16, 0.24, 0.1, 0.2],
            [0.16, 0.26, -0.08, 0.21],
          ].map(([lx, ly, lz, lr], i) => (
            <mesh key={i} position={[lx, FLOOR_Y + potH + ly, lz]}>
              <sphereGeometry args={[lr, 14, 14]} />
              <meshStandardMaterial color="#15803d" roughness={0.65} />
            </mesh>
          ))}
        </group>

        {/* Lampu gantung kafe hangat */}
        {[-1.5, 1.5].map((lx, i) => (
          <group key={i} position={[lx, 2.55, -2.1]}>
            <mesh position={[0, 0.65, 0]}>
              <cylinderGeometry args={[0.015, 0.015, 1.3, 8]} />
              <meshStandardMaterial color="#1e293b" />
            </mesh>
            <mesh>
              <coneGeometry args={[0.28, 0.24, 20]} />
              <meshStandardMaterial color="#78350f" />
            </mesh>
            <mesh position={[0, -0.11, 0]}>
              <sphereGeometry args={[0.09, 12, 12]} />
              <meshStandardMaterial color="#fef08a" emissive="#facc15" emissiveIntensity={1.1} />
            </mesh>
          </group>
        ))}
      </group>
    );
  }

  if (place === 'cloud_datacenter') {
    const baseH = 0.12;
    const colH = 3.0;
    return (
      <group>
        {[-2.3, 2.3].map((px, idx) => (
          <group key={idx} position={[px, 0, -2.55]}>
            <mesh position={[0, FLOOR_Y + baseH / 2, 0]}>
              <boxGeometry args={[0.75, baseH, 0.75]} />
              <meshStandardMaterial color="#0f172a" metalness={0.6} />
            </mesh>
            <mesh position={[0, FLOOR_Y + baseH + colH / 2, 0]}>
              <cylinderGeometry args={[0.26, 0.26, colH, 20]} />
              <meshStandardMaterial color="#e0f2fe" metalness={0.3} roughness={0.25} />
            </mesh>
            <mesh position={[0, FLOOR_Y + baseH + colH / 2, 0.25]}>
              <boxGeometry args={[0.06, colH - 0.3, 0.04]} />
              <meshStandardMaterial color="#0284c7" emissive="#38bdf8" emissiveIntensity={0.95} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 2.1, -3.2]} rotation={[Math.PI / 3, 0, frame * 0.02]}>
          <torusGeometry args={[1.6, 0.025, 10, 48]} />
          <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.8} />
        </mesh>
      </group>
    );
  }

  if (place === 'smartphone_lab') {
    const legH = 0.85;
    const topH = 0.08;
    const scopeH = 0.42;
    return (
      <group>
        {/* Meja diagnosa latar */}
        <group position={[-2.1, 0, -2.35]} rotation={[0, 0.35, 0]}>
          {[-0.45, 0.45].map((lx, i) => (
            <mesh key={i} position={[lx, FLOOR_Y + legH / 2, 0]}>
              <boxGeometry args={[0.08, legH, 0.5]} />
              <meshStandardMaterial color="#1e293b" metalness={0.5} />
            </mesh>
          ))}
          <mesh position={[0, FLOOR_Y + legH + topH / 2, 0]}>
            <boxGeometry args={[1.15, topH, 0.62]} />
            <meshStandardMaterial color="#334155" />
          </mesh>
          <mesh position={[0, FLOOR_Y + legH + topH + scopeH / 2, 0]}>
            <boxGeometry args={[0.62, scopeH, 0.32]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
          <mesh position={[0, FLOOR_Y + legH + topH + scopeH / 2, 0.17]}>
            <boxGeometry args={[0.48, 0.28, 0.01]} />
            <meshStandardMaterial color="#10b981" emissive="#10b981" emissiveIntensity={0.85} />
          </mesh>
        </group>
      </group>
    );
  }

  // modern_studio & neon_cyber_lab
  const standBaseH = 0.06;
  const poleH = 2.6;
  return (
    <group>
      {[-2.25, 2.25].map((sx, idx) => (
        <group key={idx} position={[sx, 0, -2.35]}>
          <mesh position={[0, FLOOR_Y + standBaseH / 2, 0]}>
            <cylinderGeometry args={[0.24, 0.28, standBaseH, 16]} />
            <meshStandardMaterial color="#0f172a" metalness={0.6} />
          </mesh>
          <mesh position={[0, FLOOR_Y + standBaseH + poleH / 2, 0]}>
            <cylinderGeometry args={[0.032, 0.032, poleH, 12]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
          <mesh position={[0, FLOOR_Y + standBaseH + poleH * 0.55, 0.03]}>
            <boxGeometry args={[0.06, 1.55, 0.04]} />
            <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.1} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

const SKIN = '#f0b48c';
const SKIN_SHADE = '#e19f78';
const HOODIE = '#2a4a9c';
const HOODIE_DARK = '#1e3770';
const HAIR = '#0b0b10';

// Tabel pose: l/r = [bahu depan(x), bahu samping(z), siku(x), siku samping(z)], head = [x, y, z]
const POSES = {
  stand_explain: { l: [-0.18, 0.14, -0.32, 0], r: [-0.58, -0.26, -0.74, 0], head: [0, 0, 0], expr: 'talk' },
  point_side: { l: [-0.85, 0.62, -0.18, 0], r: [-0.22, -0.16, -0.35, 0], head: [0, -0.28, 0], expr: 'talk', lFinger: true },
  sit_typing: { l: [-0.82, 0.12, -0.78, 0], r: [-0.82, -0.08, -0.78, 0], head: [0.22, 0, 0], expr: 'talk' },
  hold_phone: { l: [-0.2, 0.15, -0.35, 0], r: [-0.92, -0.15, -1.12, 0], head: [0.16, 0, 0], expr: 'talk' },
  think: { l: [-0.22, 0.12, -0.4, 0], r: [-2.25, -0.35, -1.95, 0], head: [0.05, 0.22, 0.12], expr: 'confused' },
  cheer: { l: [-2.6, -0.35, -0.25, 0], r: [-2.6, 0.35, -0.25, 0], head: [-0.08, 0, 0], expr: 'proud' },
  present: { l: [-0.35, -0.9, -0.3, 0], r: [-0.35, 0.9, -0.3, 0], head: [0, 0, 0], expr: 'talk' },
  shocked_alert: { l: [-0.95, 0.28, -0.82, 0], r: [-0.95, -0.28, -0.82, 0], head: [-0.05, 0, 0], expr: 'shock' },
  thumbs_up: { l: [0.0, -0.62, -0.2, 1.5], r: [-0.72, 0.3, -1.35, 0], head: [0, -0.12, 0.06], expr: 'proud', rThumb: true },
};

const HAIR_CLUMPS = [
  [0, 0.4, -0.04, 0.3],
  [-0.22, 0.34, 0.08, 0.25],
  [0.22, 0.34, 0.08, 0.25],
  [-0.36, 0.2, -0.04, 0.24],
  [0.36, 0.2, -0.04, 0.24],
  [-0.4, 0.02, -0.12, 0.2],
  [0.4, 0.02, -0.12, 0.2],
  [0, 0.28, -0.3, 0.34],
  [-0.24, 0.16, -0.32, 0.26],
  [0.24, 0.16, -0.32, 0.26],
  [0, 0.05, -0.4, 0.3],
  [-0.12, 0.45, 0.12, 0.2],
  [0.12, 0.47, 0.1, 0.2],
  [0.0, 0.5, 0.0, 0.22],
  [-0.3, 0.42, -0.1, 0.2],
  [0.3, 0.42, -0.1, 0.2],
];

const MascotCharacter = ({
  position = [0, 0, 0],
  rotationY = 0,
  posture = 'standing',
  pose = 'stand_explain',
  prevPose = null,
  poseBlend = 1,
  isTalking = false,
  talkWave = 0,
  lipData = false,
  mouthWide = 0.5,
  emph = 0,
  eyeScaleY = 1,
  frame = 0,
  accentColor = '#38bdf8',
}) => {
  const PB = POSES[pose] || POSES.stand_explain;
  const PA = POSES[prevPose] || PB;
  const t = Math.min(1, Math.max(0, poseBlend));
  const mix = (a, b) => a + (b - a) * t;
  const mixArr = (a, b) => a.map((v, i) => mix(v, b[i]));

  const isShocked = pose === 'shocked_alert';
  const isTyping = posture === 'sitting' && pose === 'sit_typing';
  const isHoldingPhone = pose === 'hold_phone';
  const expr = PB.expr;

  const breatheY = Math.sin(frame / 12) * 0.012;
  const breatheScale = 1 + Math.sin(frame / 12) * 0.012;
  const jumpY = pose === 'cheer' || isShocked ? Math.abs(Math.sin(frame * 0.35)) * 0.07 : 0;
  // squash & stretch saat berganti pose dan saat menekankan kata
  const transitionPop = Math.sin(t * Math.PI) * 0.045;
  const talkBeat = isTalking ? talkWave * 0.018 + emph * 0.03 : 0;
  const squash = 1 - transitionPop - talkBeat;
  const stretch = 1 + transitionPop * 0.6 + talkBeat * 0.5;
  const sway = Math.sin(frame / 38) * 0.025;
  const weightShift = Math.sin(frame / 38) * 0.035;

  const typeL = isTyping ? Math.sin(frame * 1.15) * 0.07 : 0;
  const typeR = isTyping ? Math.cos(frame * 1.15) * 0.07 : 0;
  const idleL = isTyping ? 0 : Math.sin(frame / 21) * 0.04;
  const idleR = isTyping ? 0 : Math.sin(frame / 21 + 1.7) * 0.04;
  const gesture = pose === 'stand_explain' || pose === 'present' ? Math.sin(frame * 0.2) * 0.06 + emph * 0.22 : 0;

  const L = mixArr(PA.l, PB.l);
  const R = mixArr(PA.r, PB.r);
  const H = mixArr(PA.head, PB.head);
  const lShX = L[0];
  const lShZ = L[1];
  const lElX = L[2];
  const lElZ = L[3];
  const rShX = R[0];
  const rShZ = R[1];
  const rElX = R[2];
  const rElZ = R[3];

  const torsoY = posture === 'standing' ? -0.34 + breatheY : -0.44 + breatheY;
  const headNod = isTalking ? talkWave * 0.035 + emph * 0.11 : 0;
  const headRot = [H[0] + headNod, H[1] + Math.sin(frame / 17) * 0.05, H[2] + Math.sin(frame / 29) * 0.03];
  const hairBounce = Math.sin(frame / 9) * 0.015 + jumpY * 0.6 + (isTalking ? talkWave * 0.012 : 0);

  const seatHeight = 0.12;
  const seatTopY = -0.94;
  const seatCenterY = seatTopY - seatHeight / 2;
  const seatBottomY = seatTopY - seatHeight;
  const casterWheelR = 0.035;
  const hubHeight = 0.07;
  const hubCenterY = FLOOR_Y + casterWheelR * 1.6 + hubHeight / 2;
  const pistonHeight = seatBottomY - (hubCenterY + hubHeight / 2);
  const pistonCenterY = seatBottomY - pistonHeight / 2;

  const thighR = 0.11;
  const thighY = seatTopY + thighR;
  const kneeZ = 0.34;
  const shoeSoleH = 0.04;
  const shoeUpperH = 0.10;
  const ankleTopY = FLOOR_Y + shoeSoleH + shoeUpperH;
  const shinHeight = thighY - ankleTopY;
  const shinCenterY = ankleTopY + shinHeight / 2;

  const standHipY = -0.74;
  const standLegH = standHipY - ankleTopY;
  const standLegCenterY = ankleTopY + standLegH / 2;

  return (
    <group position={[position[0], position[1] + jumpY, position[2]]} rotation={[0, rotationY, 0]}>
      {posture === 'sitting' && (
        <>
          <group>
            {[0, 1, 2, 3, 4].map((i) => {
              const angle = (i * Math.PI * 2) / 5;
              const wx = Math.sin(angle) * 0.40;
              const wz = Math.cos(angle) * 0.40;
              return (
                <group key={i}>
                  <mesh position={[wx, FLOOR_Y + casterWheelR, wz]}>
                    <sphereGeometry args={[casterWheelR, 12, 12]} />
                    <meshStandardMaterial color="#0f172a" />
                  </mesh>
                  <mesh position={[wx * 0.52, FLOOR_Y + 0.065, wz * 0.52]} rotation={[0, angle, 0]}>
                    <boxGeometry args={[0.06, 0.045, 0.40]} />
                    <meshStandardMaterial color="#1e293b" metalness={0.6} />
                  </mesh>
                </group>
              );
            })}
            <mesh position={[0, hubCenterY, 0]}>
              <cylinderGeometry args={[0.09, 0.11, hubHeight, 16]} />
              <meshStandardMaterial color="#0f172a" />
            </mesh>
            <mesh position={[0, pistonCenterY, 0]}>
              <cylinderGeometry args={[0.055, 0.055, pistonHeight, 16]} />
              <meshStandardMaterial color="#334155" metalness={0.75} />
            </mesh>
            <mesh position={[0, seatCenterY, 0]}>
              <boxGeometry args={[0.86, seatHeight, 0.82]} />
              <meshStandardMaterial color="#1e293b" roughness={0.5} />
            </mesh>
            <mesh position={[0, -0.68, -0.43]}>
              <boxGeometry args={[0.14, 0.62, 0.06]} />
              <meshStandardMaterial color="#0f172a" />
            </mesh>
            <mesh position={[0, -0.46, -0.40]} rotation={[-0.08, 0, 0]}>
              <boxGeometry args={[0.78, 0.76, 0.11]} />
              <meshStandardMaterial color="#1e293b" roughness={0.5} />
            </mesh>
          </group>

          {[-0.19, 0.19].map((legX, idx) => (
            <group key={idx} position={[legX, 0, 0]}>
              <mesh position={[0, thighY, 0.14]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[thighR, thighR, 0.40, 16]} />
                <meshStandardMaterial color="#14213d" roughness={0.75} />
              </mesh>
              <mesh position={[0, thighY, kneeZ]}>
                <sphereGeometry args={[thighR, 16, 16]} />
                <meshStandardMaterial color="#14213d" roughness={0.75} />
              </mesh>
              <mesh position={[0, shinCenterY, kneeZ]}>
                <cylinderGeometry args={[0.105, 0.092, shinHeight, 16]} />
                <meshStandardMaterial color="#14213d" roughness={0.75} />
              </mesh>
              <mesh position={[0, FLOOR_Y + shoeSoleH / 2, kneeZ + 0.06]}>
                <boxGeometry args={[0.22, shoeSoleH, 0.34]} />
                <meshStandardMaterial color="#e5e7eb" />
              </mesh>
              <mesh position={[0, FLOOR_Y + shoeSoleH + shoeUpperH / 2, kneeZ + 0.06]}>
                <boxGeometry args={[0.21, shoeUpperH, 0.33]} />
                <meshStandardMaterial color="#1e293b" roughness={0.5} />
              </mesh>
            </group>
          ))}
        </>
      )}

      {posture === 'standing' && (
        <group>
          {[-0.18, 0.18].map((legX, idx) => (
            <group key={idx} position={[legX, 0, 0]}>
              <mesh position={[0, standLegCenterY, 0]}>
                <cylinderGeometry args={[0.125, 0.105, standLegH, 16]} />
                <meshStandardMaterial color="#14213d" roughness={0.75} />
              </mesh>
              <mesh position={[0, FLOOR_Y + shoeSoleH / 2, 0.06]}>
                <boxGeometry args={[0.23, shoeSoleH, 0.36]} />
                <meshStandardMaterial color="#e5e7eb" />
              </mesh>
              <mesh position={[0, FLOOR_Y + shoeSoleH + shoeUpperH / 2, 0.06]}>
                <boxGeometry args={[0.22, shoeUpperH, 0.35]} />
                <meshStandardMaterial color="#1e293b" roughness={0.5} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      <group position={[weightShift, torsoY, -0.02]} rotation={[0, 0, sway * 0.4]} scale={[stretch, squash * breatheScale, stretch]}>
        {/* Hoodie */}
        <mesh>
          <cylinderGeometry args={[0.35, 0.43, 0.84, 28]} />
          <meshStandardMaterial color={HOODIE} roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.0, 0.02]} scale={[1.02, 1, 1.02]}>
          <cylinderGeometry args={[0.352, 0.432, 0.06, 28]} />
          <meshStandardMaterial color={HOODIE_DARK} roughness={0.8} />
        </mesh>
        {/* Tudung di belakang leher */}
        <mesh position={[0, 0.44, -0.12]} scale={[1.1, 0.7, 0.8]}>
          <sphereGeometry args={[0.27, 18, 18]} />
          <meshStandardMaterial color={HOODIE_DARK} roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.43, 0.03]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.25, 0.07, 12, 26]} />
          <meshStandardMaterial color={HOODIE_DARK} roughness={0.85} />
        </mesh>
        {/* Tali hoodie */}
        {[-0.1, 0.1].map((tx, i) => (
          <group key={i}>
            <mesh position={[tx, 0.2, 0.355]}>
              <cylinderGeometry args={[0.014, 0.014, 0.34, 8]} />
              <meshStandardMaterial color="#e5e7eb" />
            </mesh>
            <mesh position={[tx, 0.02, 0.36]}>
              <sphereGeometry args={[0.024, 8, 8]} />
              <meshStandardMaterial color="#e5e7eb" />
            </mesh>
          </group>
        ))}
        {/* Kantong kanguru */}
        <mesh position={[0, -0.18, 0.4]} rotation={[-0.08, 0, 0]}>
          <boxGeometry args={[0.5, 0.2, 0.05]} />
          <meshStandardMaterial color={HOODIE_DARK} roughness={0.85} />
        </mesh>

        {/* Lengan kiri */}
        <group position={[-0.4, 0.3, 0.06]} rotation={[lShX + typeL + idleL, 0.12, lShZ]}>
          <mesh position={[0, -0.17, 0]}>
            <capsuleGeometry args={[0.12, 0.22, 6, 14]} />
            <meshStandardMaterial color={HOODIE} roughness={0.8} />
          </mesh>
          <group position={[0, -0.34, 0]} rotation={[lElX - typeL * 0.6, 0, lElZ - 0.08]}>
            <mesh position={[0, -0.15, 0]}>
              <capsuleGeometry args={[0.105, 0.18, 6, 14]} />
              <meshStandardMaterial color={HOODIE} roughness={0.8} />
            </mesh>
            <mesh position={[0, -0.3, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.095, 0.03, 8, 16]} />
              <meshStandardMaterial color={HOODIE_DARK} />
            </mesh>
            <mesh position={[0, -0.4, 0]}>
              <sphereGeometry args={[0.115, 16, 16]} />
              <meshStandardMaterial color={SKIN} roughness={0.5} />
            </mesh>
            {PB.lFinger && (
              <mesh position={[0, -0.54, 0]}>
                <capsuleGeometry args={[0.03, 0.12, 4, 8]} />
                <meshStandardMaterial color={SKIN} roughness={0.5} />
              </mesh>
            )}
          </group>
        </group>

        {/* Lengan kanan */}
        <group position={[0.4, 0.3, 0.06]} rotation={[rShX + typeR + idleR, -0.12, rShZ + gesture]}>
          <mesh position={[0, -0.17, 0]}>
            <capsuleGeometry args={[0.12, 0.22, 6, 14]} />
            <meshStandardMaterial color={HOODIE} roughness={0.8} />
          </mesh>
          <group position={[0, -0.34, 0]} rotation={[rElX - typeR * 0.6, 0, rElZ + 0.08]}>
            <mesh position={[0, -0.15, 0]}>
              <capsuleGeometry args={[0.105, 0.18, 6, 14]} />
              <meshStandardMaterial color={HOODIE} roughness={0.8} />
            </mesh>
            <mesh position={[0, -0.3, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.095, 0.03, 8, 16]} />
              <meshStandardMaterial color={HOODIE_DARK} />
            </mesh>
            <mesh position={[0, -0.4, 0]}>
              <sphereGeometry args={[0.115, 16, 16]} />
              <meshStandardMaterial color={SKIN} roughness={0.5} />
            </mesh>
            {PB.rThumb && (
              <mesh position={[0, -0.42, 0.13]} rotation={[0, 0, 0]}>
                <capsuleGeometry args={[0.04, 0.1, 4, 8]} />
                <meshStandardMaterial color={SKIN} roughness={0.5} />
              </mesh>
            )}

            {isHoldingPhone && (
              <group position={[-0.08, -0.44, 0.14]} rotation={[0.35, -0.25, 0]}>
                <mesh>
                  <boxGeometry args={[0.24, 0.44, 0.03]} />
                  <meshStandardMaterial color="#0f172a" metalness={0.6} />
                </mesh>
                <mesh position={[0, 0, -0.018]}>
                  <boxGeometry args={[0.2, 0.38, 0.01]} />
                  <meshStandardMaterial color={accentColor} emissive={accentColor} emissiveIntensity={0.85} />
                </mesh>
              </group>
            )}
          </group>
        </group>

        {/* Kepala */}
        <group position={[0, 0.88, 0.02]} rotation={headRot}>
          <mesh scale={[1.04, 0.97, 1]}>
            <sphereGeometry args={[0.46, 32, 32]} />
            <meshStandardMaterial color={SKIN} roughness={0.55} />
          </mesh>
          {/* Telinga */}
          {[-1, 1].map((sd) => (
            <mesh key={`ear${sd}`} position={[sd * 0.46, -0.02, 0]} scale={[0.5, 1, 0.8]}>
              <sphereGeometry args={[0.09, 12, 12]} />
              <meshStandardMaterial color={SKIN_SHADE} roughness={0.6} />
            </mesh>
          ))}
          {/* Pipi merah */}
          {[-1, 1].map((sd) => (
            <mesh key={`bl${sd}`} position={[sd * 0.27, -0.1, 0.4]} rotation={[0, sd * -0.5, 0]} scale={[1.2, 0.8, 1]}>
              <circleGeometry args={[0.1, 20]} />
              <meshStandardMaterial color="#f87171" transparent opacity={0.55} />
            </mesh>
          ))}
          {/* Hidung */}
          <mesh position={[0, -0.05, 0.45]}>
            <sphereGeometry args={[0.04, 10, 10]} />
            <meshStandardMaterial color={SKIN_SHADE} />
          </mesh>

          {/* Mata */}
          {[-1, 1].map((sd) => {
            const big = expr === 'shock' ? 1.22 : 1;
            const lookUp = expr === 'confused' ? 0.03 : 0;
            const lookX = sd * 0.0 + Math.sin(frame / 41) * 0.008;
            return (
              <group key={`eye${sd}`} position={[sd * 0.16, 0.04, 0.4]}>
                {expr === 'proud' && !(isTalking && talkWave > 0.5) ? (
                  <mesh position={[0, -0.01, 0.02]} rotation={[0, 0, 0]}>
                    <torusGeometry args={[0.06, 0.016, 8, 14, Math.PI]} />
                    <meshStandardMaterial color="#1b1b22" />
                  </mesh>
                ) : (
                  <group scale={[big, eyeScaleY * big, 1]}>
                    <mesh scale={[1, 1.12, 0.55]}>
                      <sphereGeometry args={[0.085, 18, 18]} />
                      <meshStandardMaterial color="#ffffff" roughness={0.3} />
                    </mesh>
                    <mesh position={[lookX, lookUp, 0.04]} scale={[1, 1, 0.5]}>
                      <sphereGeometry args={[expr === 'shock' ? 0.032 : 0.05, 14, 14]} />
                      <meshStandardMaterial color="#0b0b10" />
                    </mesh>
                    <mesh position={[lookX + 0.016, lookUp + 0.018, 0.062]}>
                      <sphereGeometry args={[0.014, 8, 8]} />
                      <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={0.6} />
                    </mesh>
                  </group>
                )}
                {/* Alis tebal */}
                <mesh
                  position={[0, expr === 'shock' ? 0.17 : 0.13 + (isTalking ? talkWave * 0.012 + emph * 0.05 : 0) + (expr === 'confused' && sd === -1 ? 0.04 : 0), 0.04]}
                  rotation={[0, 0, Math.PI / 2 + (expr === 'shock' ? sd * 0.18 : expr === 'confused' ? (sd === -1 ? 0.3 : -0.25) : sd * 0.08)]}
                >
                  <capsuleGeometry args={[0.018, 0.1, 4, 8]} />
                  <meshStandardMaterial color="#14141a" />
                </mesh>
              </group>
            );
          })}

          {/* Mulut: mengikuti volume (buka/tutup), bunyi (bulat/lebar) dan jeda dari suara asli */}
          {(() => {
            const talking = isTalking && (lipData || talkWave > 0.12);
            if (talking && lipData) {
              const o = Math.min(1, Math.max(0, talkWave));
              const w = Math.min(1, Math.max(0, mouthWide));
              const sx = (0.72 + w * 0.95) * (1 - o * 0.12);
              const sy = (0.08 + o * 1.3) * (1 - w * 0.28);
              const showTeeth = o > 0.35 && w > 0.45;
              return (
                <group position={[0, -0.2, 0.41]}>
                  <mesh scale={[sx, sy, 0.4]}>
                    <sphereGeometry args={[0.075, 16, 16]} />
                    <meshStandardMaterial color="#7f1d1d" />
                  </mesh>
                  {showTeeth && (
                    <mesh position={[0, sy * 0.045, 0.014]} scale={[sx * 0.82, 0.18, 0.3]}>
                      <sphereGeometry args={[0.06, 12, 12]} />
                      <meshStandardMaterial color="#ffffff" />
                    </mesh>
                  )}
                  {o > 0.5 && (
                    <mesh position={[0, -sy * 0.04, 0.012]} scale={[sx * 0.6, 0.3, 0.3]}>
                      <sphereGeometry args={[0.06, 12, 12]} />
                      <meshStandardMaterial color="#e11d48" />
                    </mesh>
                  )}
                </group>
              );
            }
            const wide = 0.9 + 0.35 * Math.abs(Math.sin(frame * 0.33));
            if (expr === 'shock') {
              return (
                <mesh position={[0, -0.2, 0.41]} scale={[0.85, 1.2, 0.45]}>
                  <sphereGeometry args={[0.075, 16, 16]} />
                  <meshStandardMaterial color="#7f1d1d" />
                </mesh>
              );
            }
            if (talking) {
              return (
                <group position={[0, -0.2, 0.41]}>
                  <mesh scale={[wide * (0.85 + talkWave * 0.3), 0.3 + talkWave * 0.85, 0.4]}>
                    <sphereGeometry args={[0.075, 16, 16]} />
                    <meshStandardMaterial color="#7f1d1d" />
                  </mesh>
                  <mesh position={[0, -0.02 - talkWave * 0.02, 0.012]} scale={[0.7, 0.35, 0.3]}>
                    <sphereGeometry args={[0.06, 12, 12]} />
                    <meshStandardMaterial color="#e11d48" />
                  </mesh>
                </group>
              );
            }
            if (expr === 'proud') {
              return (
                <group position={[0, -0.2, 0.41]}>
                  <mesh scale={[1.3, 0.62, 0.4]}>
                    <sphereGeometry args={[0.085, 16, 16]} />
                    <meshStandardMaterial color="#7f1d1d" />
                  </mesh>
                  <mesh position={[0, 0.03, 0.02]} scale={[1.05, 0.28, 0.3]}>
                    <sphereGeometry args={[0.08, 14, 14]} />
                    <meshStandardMaterial color="#ffffff" />
                  </mesh>
                </group>
              );
            }
            if (expr === 'confused') {
              return (
                <mesh position={[0.02, -0.2, 0.42]} rotation={[0, 0, 0.12]}>
                  <torusGeometry args={[0.05, 0.015, 8, 14, Math.PI]} />
                  <meshStandardMaterial color="#7f1d1d" />
                </mesh>
              );
            }
            return (
              <mesh position={[0, -0.17, 0.42]} rotation={[0, 0, Math.PI]}>
                <torusGeometry args={[0.07, 0.016, 8, 18, Math.PI]} />
                <meshStandardMaterial color="#7f1d1d" />
              </mesh>
            );
          })()}

          {/* Tetes keringat saat kaget */}
          {expr === 'shock' && (
            <mesh position={[0.34, 0.2 - ((frame % 24) / 24) * 0.12, 0.3]} scale={[0.7, 1.2, 0.7]}>
              <sphereGeometry args={[0.035, 10, 10]} />
              <meshStandardMaterial color="#7dd3fc" emissive="#38bdf8" emissiveIntensity={0.5} />
            </mesh>
          )}

          {/* Rambut keriting */}
          <group position={[0, hairBounce, 0]}>
            {HAIR_CLUMPS.map(([hx, hy, hz, hr], idx) => (
              <mesh key={idx} position={[hx, hy, hz]} scale={[1, 0.95 + (idx % 3) * 0.04, 1]}>
                <sphereGeometry args={[hr, 14, 14]} />
                <meshStandardMaterial color={HAIR} roughness={0.7} />
              </mesh>
            ))}
            {/* Poni keriting di dahi */}
            {[-0.2, -0.07, 0.08, 0.21].map((fx, idx) => (
              <mesh key={`f${idx}`} position={[fx, 0.3 - (idx % 2) * 0.02, 0.33 - Math.abs(fx) * 0.35]}>
                <sphereGeometry args={[0.1 + (idx % 2) * 0.02, 12, 12]} />
                <meshStandardMaterial color={HAIR} roughness={0.7} />
              </mesh>
            ))}
          </group>
        </group>
      </group>
    </group>
  );
};

// ---------------------------------------------------------------------------
// 26 PROPERTI 3D BERAGAM PER ADEGAN
// ---------------------------------------------------------------------------
// Helper kecil untuk membangun properti 3D
const PB = ({ p = [0, 0, 0], s = [1, 1, 1], c = '#ffffff', e, ei = 0.8, m = 0.3, r = 0.5, rot = [0, 0, 0] }) => (
  <mesh position={p} rotation={rot}>
    <boxGeometry args={s} />
    <meshStandardMaterial color={c} emissive={e || '#000000'} emissiveIntensity={e ? ei : 0} metalness={m} roughness={r} />
  </mesh>
);
const PCy = ({ p = [0, 0, 0], a = [0.3, 0.3, 0.5, 20], c = '#ffffff', e, ei = 0.8, m = 0.3, r = 0.5, rot = [0, 0, 0] }) => (
  <mesh position={p} rotation={rot}>
    <cylinderGeometry args={a} />
    <meshStandardMaterial color={c} emissive={e || '#000000'} emissiveIntensity={e ? ei : 0} metalness={m} roughness={r} />
  </mesh>
);
const PSp = ({ p = [0, 0, 0], r = 0.3, c = '#ffffff', e, ei = 0.8, m = 0.3 }) => (
  <mesh position={p}>
    <sphereGeometry args={[r, 24, 24]} />
    <meshStandardMaterial color={c} emissive={e || '#000000'} emissiveIntensity={e ? ei : 0} metalness={m} roughness={0.4} />
  </mesh>
);
const PTor = ({ p = [0, 0, 0], a = [0.3, 0.03, 10, 24], c = '#ffffff', e, ei = 0.8, m = 0.3, rot = [0, 0, 0] }) => (
  <mesh position={p} rotation={rot}>
    <torusGeometry args={a} />
    <meshStandardMaterial color={c} emissive={e || '#000000'} emissiveIntensity={e ? ei : 0} metalness={m} roughness={0.4} />
  </mesh>
);

const SceneProp = ({ prop = 'cube', frame = 0, accent = '#38bdf8', alert = false }) => {
  const glow = alert ? '#ef4444' : accent;
  const dark = '#0f172a';

  switch (prop) {
    case 'router':
      return (
        <group>
          <mesh>
            <boxGeometry args={[0.95, 0.16, 0.55]} />
            <meshStandardMaterial color={dark} metalness={0.5} roughness={0.3} />
          </mesh>
          {[-0.36, 0.36].map((ax, i) => (
            <mesh key={i} position={[ax, 0.36, -0.15]} rotation={[0, 0, ax * 0.35]}>
              <cylinderGeometry args={[0.025, 0.025, 0.62, 8]} />
              <meshStandardMaterial color="#1e293b" />
            </mesh>
          ))}
          {[-0.25, -0.08, 0.09, 0.26].map((lx, i) => (
            <mesh key={`l${i}`} position={[lx, 0.09, 0.2]}>
              <sphereGeometry args={[0.03, 8, 8]} />
              <meshStandardMaterial
                color={glow}
                emissive={glow}
                emissiveIntensity={Math.sin(frame / 4 + i) > 0 ? 1.2 : 0.3}
              />
            </mesh>
          ))}
          {[0.28, 0.46].map((r, i) => (
            <mesh key={`w${i}`} position={[0, 0.55, 0.05]}>
              <torusGeometry args={[r, 0.012, 8, 24, Math.PI]} />
              <meshStandardMaterial
                color={glow}
                emissive={glow}
                emissiveIntensity={0.5 + 0.5 * Math.sin(frame / 6 - i * 1.4)}
                transparent
                opacity={0.8}
              />
            </mesh>
          ))}
        </group>
      );

    case 'padlock':
      return (
        <group>
          <mesh position={[0, -0.12, 0]}>
            <boxGeometry args={[0.62, 0.5, 0.26]} />
            <meshStandardMaterial
              color={alert ? '#ef4444' : '#f59e0b'}
              metalness={0.6}
              roughness={0.3}
              emissive={glow}
              emissiveIntensity={0.25}
            />
          </mesh>
          <mesh position={[0, 0.13, 0]}>
            <torusGeometry args={[0.2, 0.05, 10, 20, Math.PI]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.2} />
          </mesh>
          <mesh position={[0, -0.12, 0.14]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.05, 0.05, 0.02, 12]} />
            <meshStandardMaterial color={dark} />
          </mesh>
        </group>
      );

    case 'cloud':
      return (
        <group>
          {[
            [0, 0.08, 0, 0.3],
            [-0.3, -0.02, 0.02, 0.22],
            [0.3, -0.02, 0.02, 0.24],
            [0.12, 0.2, 0, 0.22],
          ].map(([x, y, z, r], i) => (
            <mesh key={i} position={[x, y, z]}>
              <sphereGeometry args={[r, 16, 16]} />
              <meshStandardMaterial color="#f8fafc" emissive={glow} emissiveIntensity={0.2} roughness={0.5} />
            </mesh>
          ))}
          <mesh position={[0, -0.1, 0]}>
            <boxGeometry args={[0.8, 0.14, 0.34]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.5} />
          </mesh>
        </group>
      );

    case 'battery': {
      const level = 0.25 + (Math.sin(frame / 20) * 0.5 + 0.5) * 0.7;
      const low = level < 0.4 || alert;
      return (
        <group>
          <mesh>
            <boxGeometry args={[0.5, 0.9, 0.2]} />
            <meshStandardMaterial color="#1e293b" metalness={0.4} />
          </mesh>
          <mesh position={[0, 0.52, 0]}>
            <boxGeometry args={[0.2, 0.1, 0.14]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.7} />
          </mesh>
          <mesh position={[0, -0.38 + (0.76 * level) / 2, 0.11]}>
            <boxGeometry args={[0.38, 0.76 * level, 0.02]} />
            <meshStandardMaterial
              color={low ? '#ef4444' : '#22c55e'}
              emissive={low ? '#ef4444' : '#22c55e'}
              emissiveIntensity={0.9}
            />
          </mesh>
        </group>
      );
    }

    case 'qr': {
      const cells = [
        [-0.18, 0.06],
        [0.02, -0.04],
        [0.2, 0.1],
        [-0.06, -0.2],
        [0.18, -0.18],
        [0.06, 0.24],
      ];
      return (
        <group>
          <mesh>
            <boxGeometry args={[0.85, 0.85, 0.06]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.5} />
          </mesh>
          {[
            [-0.27, 0.27],
            [0.27, 0.27],
            [-0.27, -0.27],
          ].map(([x, y], i) => (
            <group key={i} position={[x, y, 0.04]}>
              <mesh>
                <boxGeometry args={[0.24, 0.24, 0.03]} />
                <meshStandardMaterial color={dark} />
              </mesh>
              <mesh position={[0, 0, 0.02]}>
                <boxGeometry args={[0.1, 0.1, 0.02]} />
                <meshStandardMaterial color="#f8fafc" />
              </mesh>
            </group>
          ))}
          {cells.map(([x, y], i) => (
            <mesh key={`c${i}`} position={[x, y, 0.04]}>
              <boxGeometry args={[0.09, 0.09, 0.03]} />
              <meshStandardMaterial color={dark} />
            </mesh>
          ))}
          <mesh position={[0, Math.sin(frame / 10) * 0.38, 0.08]}>
            <boxGeometry args={[0.85, 0.025, 0.01]} />
            <meshStandardMaterial color={glow} emissive={glow} emissiveIntensity={1.2} />
          </mesh>
        </group>
      );
    }

    case 'key':
      return (
        <group rotation={[0, 0, -0.5]}>
          <mesh position={[-0.3, 0, 0]}>
            <torusGeometry args={[0.16, 0.045, 12, 24]} />
            <meshStandardMaterial color="#facc15" metalness={0.8} roughness={0.25} emissive={glow} emissiveIntensity={0.15} />
          </mesh>
          <mesh position={[0.08, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.04, 0.04, 0.6, 10]} />
            <meshStandardMaterial color="#facc15" metalness={0.8} roughness={0.25} />
          </mesh>
          {[0.28, 0.14].map((tx, i) => (
            <mesh key={i} position={[tx, -0.08, 0]}>
              <boxGeometry args={[0.07, 0.12, 0.06]} />
              <meshStandardMaterial color="#facc15" metalness={0.8} roughness={0.25} />
            </mesh>
          ))}
        </group>
      );

    case 'magnifier':
      return (
        <group rotation={[0, 0, 0.6]}>
          <mesh>
            <torusGeometry args={[0.3, 0.05, 12, 28]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.7} roughness={0.25} />
          </mesh>
          <mesh>
            <circleGeometry args={[0.28, 28]} />
            <meshStandardMaterial color={glow} transparent opacity={0.28} emissive={glow} emissiveIntensity={0.4} />
          </mesh>
          <mesh position={[0, -0.55, 0]}>
            <cylinderGeometry args={[0.045, 0.055, 0.42, 10]} />
            <meshStandardMaterial color="#334155" />
          </mesh>
        </group>
      );

    case 'chip':
      return (
        <group rotation={[-0.35, 0, 0]}>
          <mesh>
            <boxGeometry args={[0.62, 0.62, 0.09]} />
            <meshStandardMaterial color="#1e293b" metalness={0.5} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0, 0.055]}>
            <boxGeometry args={[0.34, 0.34, 0.02]} />
            <meshStandardMaterial color={glow} emissive={glow} emissiveIntensity={0.7 + Math.sin(frame / 6) * 0.25} />
          </mesh>
          {[-0.2, 0, 0.2].flatMap((p, i) => [
            <mesh key={`t${i}`} position={[p, 0.4, 0]}>
              <boxGeometry args={[0.07, 0.14, 0.04]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.8} />
            </mesh>,
            <mesh key={`b${i}`} position={[p, -0.4, 0]}>
              <boxGeometry args={[0.07, 0.14, 0.04]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.8} />
            </mesh>,
            <mesh key={`l${i}`} position={[-0.4, p, 0]}>
              <boxGeometry args={[0.14, 0.07, 0.04]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.8} />
            </mesh>,
            <mesh key={`r${i}`} position={[0.4, p, 0]}>
              <boxGeometry args={[0.14, 0.07, 0.04]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.8} />
            </mesh>,
          ])}
        </group>
      );

    case 'shield':
      return (
        <group>
          <mesh rotation={[Math.PI / 2, Math.PI / 6, 0]}>
            <cylinderGeometry args={[0.58, 0.58, 0.12, 6]} />
            <meshStandardMaterial color="#10b981" emissive="#059669" emissiveIntensity={0.65} />
          </mesh>
          <mesh position={[0, 0, 0.065]} rotation={[Math.PI / 2, Math.PI / 6, 0]}>
            <cylinderGeometry args={[0.46, 0.46, 0.03, 6]} />
            <meshStandardMaterial color="#064e3b" emissive="#10b981" emissiveIntensity={0.25} />
          </mesh>
          <mesh position={[-0.13, -0.06, 0.1]} rotation={[0, 0, 0.78]}>
            <boxGeometry args={[0.11, 0.3, 0.05]} />
            <meshStandardMaterial color="#f8fafc" emissive="#ffffff" emissiveIntensity={0.5} />
          </mesh>
          <mesh position={[0.1, 0.02, 0.1]} rotation={[0, 0, -0.72]}>
            <boxGeometry args={[0.11, 0.55, 0.05]} />
            <meshStandardMaterial color="#f8fafc" emissive="#ffffff" emissiveIntensity={0.5} />
          </mesh>
          <mesh rotation={[0, 0, frame * 0.035]}>
            <torusGeometry args={[0.72, 0.032, 12, 32]} />
            <meshStandardMaterial color="#4ade80" emissive="#22c55e" emissiveIntensity={0.9} />
          </mesh>
        </group>
      );

    case 'phone':
      return (
        <group>
          <mesh>
            <boxGeometry args={[0.56, 1.02, 0.09]} />
            <meshStandardMaterial color="#1e293b" metalness={0.5} />
          </mesh>
          <mesh position={[0, 0, 0.052]}>
            <boxGeometry args={[0.48, 0.9, 0.015]} />
            <meshStandardMaterial
              color={alert ? '#ef4444' : '#0284c7'}
              emissive={alert ? '#ef4444' : '#38bdf8'}
              emissiveIntensity={0.85}
            />
          </mesh>
        </group>
      );

    // --- 7 PROPERTI BARU ---
    case 'server_rack':
      return (
        <group>
          <mesh>
            <boxGeometry args={[0.62, 0.96, 0.46]} />
            <meshStandardMaterial color="#1e293b" metalness={0.55} roughness={0.3} />
          </mesh>
          {[-0.3, -0.1, 0.1, 0.3].map((sy, i) => (
            <group key={i} position={[0, sy, 0.24]}>
              <mesh>
                <boxGeometry args={[0.5, 0.13, 0.02]} />
                <meshStandardMaterial color={dark} />
              </mesh>
              <mesh position={[-0.18, 0, 0.015]}>
                <sphereGeometry args={[0.024, 8, 8]} />
                <meshStandardMaterial
                  color={glow}
                  emissive={glow}
                  emissiveIntensity={Math.sin(frame / 4 + i * 1.2) > 0 ? 1.3 : 0.2}
                />
              </mesh>
            </group>
          ))}
        </group>
      );

    case 'satellite':
      return (
        <group rotation={[0.25, 0, -0.35]}>
          <mesh>
            <cylinderGeometry args={[0.16, 0.16, 0.42, 16]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.75} roughness={0.25} />
          </mesh>
          {[-0.48, 0.48].map((wx, i) => (
            <mesh key={i} position={[wx, 0, 0]}>
              <boxGeometry args={[0.52, 0.26, 0.025]} />
              <meshStandardMaterial color="#1d4ed8" emissive={glow} emissiveIntensity={0.45} metalness={0.5} />
            </mesh>
          ))}
          <mesh position={[0, -0.28, 0]}>
            <coneGeometry args={[0.2, 0.16, 16]} />
            <meshStandardMaterial color={glow} emissive={glow} emissiveIntensity={0.8} />
          </mesh>
        </group>
      );

    case 'usb_cable':
      return (
        <group rotation={[0, 0, -0.35]} scale={1.15}>
          {/* Colokan USB-A: cangkang logam + lubang + lidah hitam */}
          <PB p={[0.42, 0, 0]} s={[0.42, 0.26, 0.11]} c="#d1d5db" m={0.9} r={0.2} />
          <PB p={[0.46, 0, 0]} s={[0.3, 0.17, 0.115]} c="#020617" />
          <PB p={[0.49, -0.0, 0]} s={[0.24, 0.05, 0.12]} c="#e5e7eb" m={0.8} />
          {/* Badan plastik + panah USB */}
          <PB p={[0.1, 0, 0]} s={[0.36, 0.34, 0.18]} c="#1f2937" m={0.2} r={0.45} />
          <PB p={[0.1, 0, 0.1]} s={[0.12, 0.05, 0.01]} c={glow} e={glow} ei={1.1} />
          <PB p={[0.1, 0.04, 0.1]} s={[0.05, 0.12, 0.01]} c={glow} e={glow} ei={1.1} />
          {/* Kabel melengkung */}
          <PCy p={[-0.2, 0, 0]} a={[0.05, 0.05, 0.3, 12]} c="#334155" rot={[0, 0, Math.PI / 2]} />
          <PTor p={[-0.38, -0.16, 0]} a={[0.18, 0.05, 10, 20, Math.PI * 1.1]} c="#334155" rot={[0, 0, Math.PI * 0.5]} />
          <PCy p={[-0.62, -0.34, 0]} a={[0.05, 0.05, 0.42, 12]} c="#334155" rot={[0, 0, Math.PI / 2]} />
          {/* Cincin denyut data */}
          <PTor p={[0.68, 0, 0]} a={[0.2 + Math.sin(frame / 5) * 0.03, 0.02, 10, 24]} c={glow} e={glow} ei={1.1} rot={[0, Math.PI / 2, 0]} />
        </group>
      );

    case 'cctv_eye':
      return (
        <group rotation={[0.15, Math.sin(frame / 14) * 0.45, 0]}>
          <mesh>
            <sphereGeometry args={[0.34, 24, 24]} />
            <meshStandardMaterial color="#f8fafc" metalness={0.4} roughness={0.3} />
          </mesh>
          <mesh position={[0, -0.04, 0.3]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.16, 0.18, 0.12, 20]} />
            <meshStandardMaterial color={dark} metalness={0.7} />
          </mesh>
          <mesh position={[0, -0.04, 0.36]}>
            <sphereGeometry args={[0.1, 16, 16]} />
            <meshStandardMaterial color={glow} emissive={glow} emissiveIntensity={1.2} />
          </mesh>
        </group>
      );

    case 'bug_bot':
      return (
        <group>
          <mesh>
            <sphereGeometry args={[0.28, 20, 20]} />
            <meshStandardMaterial color={alert ? '#dc2626' : '#64748b'} metalness={0.3} emissive={alert ? '#7f1d1d' : '#1e3a5f'} emissiveIntensity={0.5} />
          </mesh>
          {[-0.1, 0.1].map((ex, i) => (
            <mesh key={i} position={[ex, 0.06, 0.25]}>
              <sphereGeometry args={[0.05, 12, 12]} />
              <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={1.4} />
            </mesh>
          ))}
          {[-0.16, 0, 0.16].flatMap((lz, i) => [
            <mesh key={`bl${i}`} position={[-0.34, -0.08, lz]} rotation={[0, 0, 0.55 + Math.sin(frame / 4 + i) * 0.2]}>
              <cylinderGeometry args={[0.025, 0.02, 0.34, 8]} />
              <meshStandardMaterial color={glow} emissive={glow} emissiveIntensity={0.6} />
            </mesh>,
            <mesh key={`br${i}`} position={[0.34, -0.08, lz]} rotation={[0, 0, -0.55 - Math.sin(frame / 4 + i) * 0.2]}>
              <cylinderGeometry args={[0.025, 0.02, 0.34, 8]} />
              <meshStandardMaterial color={glow} emissive={glow} emissiveIntensity={0.6} />
            </mesh>,
          ])}
        </group>
      );

    case 'warning_cone':
      return (
        <group>
          <mesh position={[0, 0.04, 0]}>
            <coneGeometry args={[0.42, 0.72, 3]} />
            <meshStandardMaterial
              color={alert ? '#ef4444' : '#f59e0b'}
              emissive={alert ? '#ef4444' : '#f59e0b'}
              emissiveIntensity={0.45}
            />
          </mesh>
          <mesh position={[0, 0.08, 0.18]}>
            <boxGeometry args={[0.07, 0.26, 0.05]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
          <mesh position={[0, -0.14, 0.18]}>
            <sphereGeometry args={[0.045, 10, 10]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
        </group>
      );

    case 'brain_ai':
      return (
        <group>
          <mesh>
            <icosahedronGeometry args={[0.32, 1]} />
            <meshStandardMaterial color={glow} emissive={glow} emissiveIntensity={0.85} wireframe />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.2, 16, 16]} />
            <meshStandardMaterial color="#f8fafc" emissive={glow} emissiveIntensity={0.5} />
          </mesh>
          <mesh rotation={[0.7, frame * 0.04, 0]}>
            <torusGeometry args={[0.48, 0.02, 10, 32]} />
            <meshStandardMaterial color={glow} emissive={glow} emissiveIntensity={1.0} />
          </mesh>
          <mesh rotation={[-0.7, -frame * 0.04, 0.5]}>
            <torusGeometry args={[0.48, 0.02, 10, 32]} />
            <meshStandardMaterial color="#facc15" emissive="#facc15" emissiveIntensity={0.85} />
          </mesh>
        </group>
      );

    case 'keyboard':
      return (
        <group rotation={[1.05, 0, 0]} scale={1.2}>
          <mesh>
            <boxGeometry args={[0.95, 0.07, 0.38]} />
            <meshStandardMaterial color="#334155" metalness={0.4} roughness={0.5} />
          </mesh>
          {[0, 1, 2].flatMap((r) =>
            [0, 1, 2, 3, 4, 5, 6].map((c) => {
              const on = Math.sin(frame / 5 + r * 2 + c * 1.3) > 0.55;
              return (
                <mesh key={`k${r}${c}`} position={[-0.39 + c * 0.13, 0.06, -0.12 + r * 0.12]}>
                  <boxGeometry args={[0.1, 0.04, 0.09]} />
                  <meshStandardMaterial
                    color={on ? glow : '#e2e8f0'}
                    emissive={on ? glow : '#94a3b8'}
                    emissiveIntensity={on ? 1.1 : 0.15}
                  />
                </mesh>
              );
            })
          )}
        </group>
      );

    case 'mouse':
      return (
        <group rotation={[0.55, 0.3, 0]} scale={1.5}>
          <mesh scale={[0.62, 0.38, 1]}>
            <sphereGeometry args={[0.36, 24, 18]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.3} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.1, -0.05]}>
            <boxGeometry args={[0.02, 0.01, 0.2]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
          <mesh position={[0, 0.08, 0.02]}>
            <cylinderGeometry args={[0.035, 0.035, 0.05, 12]} />
            <meshStandardMaterial color={glow} emissive={glow} emissiveIntensity={1.0} />
          </mesh>
          <mesh position={[0, -0.03, 0.25]}>
            <torusGeometry args={[0.1, 0.012, 8, 20]} />
            <meshStandardMaterial color={glow} emissive={glow} emissiveIntensity={0.9} />
          </mesh>
        </group>
      );

    case 'drone': {
      const spin = frame * 1.4;
      return (
        <group rotation={[0.18, 0, Math.sin(frame / 18) * 0.1]}>
          <mesh>
            <boxGeometry args={[0.34, 0.1, 0.34]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.4} />
          </mesh>
          <mesh position={[0, -0.02, 0.19]}>
            <sphereGeometry args={[0.06, 12, 12]} />
            <meshStandardMaterial color={glow} emissive={glow} emissiveIntensity={1.3} />
          </mesh>
          {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz], i) => (
            <group key={i} position={[sx * 0.34, 0.03, sz * 0.34]}>
              <mesh position={[-sx * 0.17, -0.02, -sz * 0.17]} rotation={[0, Math.atan2(sx, sz) + Math.PI / 2, 0]}>
                <boxGeometry args={[0.36, 0.03, 0.03]} />
                <meshStandardMaterial color="#334155" />
              </mesh>
              <mesh position={[0, 0.04, 0]} rotation={[0, spin * (i % 2 ? 1 : -1), 0]}>
                <boxGeometry args={[0.36, 0.012, 0.045]} />
                <meshStandardMaterial color={glow} emissive={glow} emissiveIntensity={0.6} transparent opacity={0.85} />
              </mesh>
            </group>
          ))}
        </group>
      );
    }

    case 'headphone':
      return (
        <group>
          <mesh rotation={[0, 0, 0]}>
            <torusGeometry args={[0.36, 0.045, 12, 28, Math.PI]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.4} />
          </mesh>
          {[-0.36, 0.36].map((hx, i) => (
            <group key={i} position={[hx, 0, 0]}>
              <mesh rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.15, 0.15, 0.14, 20]} />
                <meshStandardMaterial color="#64748b" metalness={0.4} />
              </mesh>
              <mesh position={[hx > 0 ? 0.08 : -0.08, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
                <torusGeometry args={[0.1, 0.012, 8, 20]} />
                <meshStandardMaterial
                  color={glow}
                  emissive={glow}
                  emissiveIntensity={0.6 + 0.5 * Math.sin(frame / 3 + i)}
                />
              </mesh>
            </group>
          ))}
          {[0, 1].map((i) => (
            <mesh key={`n${i}`} position={[0.62 + i * 0.1, 0.22 + i * 0.12, 0]}>
              <sphereGeometry args={[0.03, 8, 8]} />
              <meshStandardMaterial color="#facc15" emissive="#facc15" emissiveIntensity={0.9 * (0.5 + 0.5 * Math.sin(frame / 4 - i))} />
            </mesh>
          ))}
        </group>
      );

    case 'camera':
      return (
        <group>
          <mesh>
            <boxGeometry args={[0.7, 0.42, 0.3]} />
            <meshStandardMaterial color="#475569" metalness={0.5} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.25, -0.02]}>
            <boxGeometry args={[0.28, 0.1, 0.18]} />
            <meshStandardMaterial color="#334155" />
          </mesh>
          <mesh position={[0, 0, 0.2]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.16, 0.18, 0.14, 24]} />
            <meshStandardMaterial color="#0f172a" metalness={0.7} />
          </mesh>
          <mesh position={[0, 0, 0.275]}>
            <circleGeometry args={[0.11, 24]} />
            <meshStandardMaterial color={glow} emissive={glow} emissiveIntensity={0.9} />
          </mesh>
          <mesh position={[0.26, 0.16, 0.16]}>
            <sphereGeometry args={[0.03, 8, 8]} />
            <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={Math.sin(frame / 6) > 0 ? 1.4 : 0.2} />
          </mesh>
        </group>
      );

    case 'clock':
      return (
        <group>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.4, 0.4, 0.1, 32]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.3} />
          </mesh>
          <mesh position={[0, 0, 0.056]}>
            <circleGeometry args={[0.35, 32]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
          <mesh position={[0, 0, 0.058]} rotation={[0, 0, 0]}>
            <torusGeometry args={[0.35, 0.012, 8, 40]} />
            <meshStandardMaterial color={glow} emissive={glow} emissiveIntensity={0.9} />
          </mesh>
          {[0, 1, 2, 3].map((i) => (
            <mesh key={i} position={[Math.sin((i * Math.PI) / 2) * 0.3, Math.cos((i * Math.PI) / 2) * 0.3, 0.07]}>
              <boxGeometry args={[0.03, 0.03, 0.02]} />
              <meshStandardMaterial color="#f8fafc" />
            </mesh>
          ))}
          <group position={[0, 0, 0.08]} rotation={[0, 0, -frame * 0.09]}>
            <mesh position={[0, 0.14, 0]}>
              <boxGeometry args={[0.028, 0.3, 0.02]} />
              <meshStandardMaterial color={glow} emissive={glow} emissiveIntensity={1.0} />
            </mesh>
          </group>
          <group position={[0, 0, 0.075]} rotation={[0, 0, -frame * 0.0075]}>
            <mesh position={[0, 0.09, 0]}>
              <boxGeometry args={[0.04, 0.2, 0.02]} />
              <meshStandardMaterial color="#f8fafc" />
            </mesh>
          </group>
        </group>
      );

    case 'laptop':
      return (
        <group>
          <mesh position={[0, -0.12, 0]}>
            <boxGeometry args={[0.85, 0.05, 0.58]} />
            <meshStandardMaterial color="#475569" metalness={0.5} />
          </mesh>
          <group position={[0, -0.1, -0.28]} rotation={[-0.22, 0, 0]}>
            <mesh position={[0, 0.3, 0]}>
              <boxGeometry args={[0.85, 0.58, 0.04]} />
              <meshStandardMaterial color="#334155" metalness={0.5} />
            </mesh>
            <mesh position={[0, 0.3, 0.025]}>
              <boxGeometry args={[0.75, 0.48, 0.01]} />
              <meshStandardMaterial color={glow} emissive={glow} emissiveIntensity={0.7} />
            </mesh>
            {[0, 1, 2].map((i) => (
              <mesh key={i} position={[-0.12 + (i % 2) * 0.05, 0.42 - i * 0.12, 0.034]}>
                <boxGeometry args={[0.4 - i * 0.07, 0.04, 0.005]} />
                <meshStandardMaterial color="#f8fafc" emissive="#f8fafc" emissiveIntensity={0.4} />
              </mesh>
            ))}
          </group>
        </group>
      );

    case 'moth': {
      const flap = Math.sin(frame / 2.2) * 0.38;
      const wingMat = (
        <meshStandardMaterial color="#d6c3a0" emissive="#f5e6c4" emissiveIntensity={0.25} side={2} roughness={0.9} />
      );
      return (
        <group rotation={[-0.25, 0, 0]} scale={1.25}>
          <mesh>
            <capsuleGeometry args={[0.07, 0.34, 6, 12]} />
            <meshStandardMaterial color="#5b4636" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.27, 0.02]}>
            <sphereGeometry args={[0.085, 14, 14]} />
            <meshStandardMaterial color="#6b5440" />
          </mesh>
          {[-0.035, 0.035].map((ex, i) => (
            <mesh key={`e${i}`} position={[ex, 0.29, 0.085]}>
              <sphereGeometry args={[0.02, 8, 8]} />
              <meshStandardMaterial color="#fde047" emissive="#fde047" emissiveIntensity={1.2} />
            </mesh>
          ))}
          {[-1, 1].map((sd) => (
            <mesh key={`a${sd}`} position={[sd * 0.07, 0.43, 0]} rotation={[0, 0, -sd * 0.5]}>
              <cylinderGeometry args={[0.008, 0.008, 0.2, 6]} />
              <meshStandardMaterial color="#3b2f25" />
            </mesh>
          ))}
          {[-1, 1].map((sd) => (
            <group key={`w${sd}`} position={[sd * 0.06, 0.08, 0]} rotation={[0, sd * (0.45 + flap), 0]}>
              <mesh position={[sd * 0.24, 0.07, 0]} scale={[1, 0.8, 0.12]}>
                <sphereGeometry args={[0.26, 18, 14]} />
                {wingMat}
              </mesh>
              <mesh position={[sd * 0.2, -0.13, 0]} scale={[0.85, 0.7, 0.12]}>
                <sphereGeometry args={[0.2, 16, 12]} />
                {wingMat}
              </mesh>
              <mesh position={[sd * 0.27, 0.09, 0.02]}>
                <sphereGeometry args={[0.05, 10, 10]} />
                <meshStandardMaterial color="#3b2f25" />
              </mesh>
            </group>
          ))}
        </group>
      );
    }

    // ======== PROPERTI BARU (bentuk jelas & mudah dikenali) ========
    case 'charger':
      return (
        <group rotation={[0.15, -0.55, 0]}>
          <PB s={[0.62, 0.62, 0.34]} c="#f8fafc" m={0.1} r={0.45} />
          <PB p={[0, 0, 0.18]} s={[0.5, 0.5, 0.02]} c="#e2e8f0" m={0.1} />
          {/* dua kaki colokan menghadap kamera */}
          <PB p={[-0.15, 0.02, 0.3]} s={[0.07, 0.3, 0.26]} c="#e5e7eb" m={0.9} r={0.2} />
          <PB p={[0.15, 0.02, 0.3]} s={[0.07, 0.3, 0.26]} c="#e5e7eb" m={0.9} r={0.2} />
          <PB p={[0, 0.0, 0.2]} s={[0.5, 0.5, 0.04]} c="#e2e8f0" m={0.1} />
          <PB p={[0, -0.36, 0]} s={[0.4, 0.1, 0.3]} c="#e2e8f0" />
          <PB p={[0, 0.22, -0.18]} s={[0.12, 0.05, 0.02]} c={glow} e={glow} ei={1.2} />
          <PCy p={[0, -0.6, -0.05]} a={[0.05, 0.05, 0.5, 12]} c="#334155" />
        </group>
      );

    case 'power_bank':
      return (
        <group rotation={[0, 0, 0.12]}>
          <PB s={[0.58, 1.0, 0.24]} c="#1e293b" m={0.5} r={0.3} />
          <PB p={[0, 0.5, 0]} s={[0.46, 0.08, 0.18]} c="#0f172a" />
          {[0, 1, 2, 3].map((i) => (
            <PB key={i} p={[-0.18 + i * 0.12, 0.28, 0.13]} s={[0.08, 0.09, 0.02]} c="#22c55e" e="#22c55e" ei={i < 3 ? 1.1 : 0.15} />
          ))}
          <PB p={[0, -0.12, 0.13]} s={[0.22, 0.34, 0.02]} c={glow} e={glow} ei={0.5} />
          <PB p={[0.02, -0.06, 0.15]} s={[0.07, 0.2, 0.02]} c="#facc15" e="#facc15" rot={[0, 0, 0.45]} />
          <PB p={[-0.03, -0.18, 0.15]} s={[0.07, 0.2, 0.02]} c="#facc15" e="#facc15" rot={[0, 0, 0.45]} />
        </group>
      );

    case 'charging_station':
      return (
        <group scale={0.82}>
          <PB p={[0, -0.05, 0]} s={[0.95, 1.7, 0.5]} c="#1e293b" m={0.55} r={0.3} />
          <PB p={[0, 0.5, 0.26]} s={[0.78, 0.56, 0.02]} c="#0c4a6e" e="#38bdf8" ei={0.75} />
          <PB p={[0.02, 0.52, 0.28]} s={[0.1, 0.34, 0.02]} c="#facc15" e="#facc15" ei={1.2} rot={[0, 0, 0.5]} />
          <PB p={[-0.06, 0.4, 0.28]} s={[0.1, 0.26, 0.02]} c="#facc15" e="#facc15" ei={1.2} rot={[0, 0, 0.5]} />
          {[0, 1, 2, 3].map((i) => (
            <group key={i} position={[-0.3 + i * 0.2, -0.1, 0.26]}>
              <PB s={[0.14, 0.09, 0.02]} c="#020617" />
              <PB p={[0, -0.09, 0]} s={[0.04, 0.04, 0.02]} c={i % 2 ? '#22c55e' : glow} e={i % 2 ? '#22c55e' : glow} ei={1.2} />
            </group>
          ))}
          <PB p={[0, -0.55, 0.26]} s={[0.6, 0.16, 0.02]} c="#facc15" />
          <PB p={[0, -0.9, 0]} s={[1.1, 0.1, 0.62]} c="#0f172a" m={0.6} />
        </group>
      );

    case 'usb_stick':
      return (
        <group rotation={[0, 0, -0.5]}>
          <PB p={[0.34, 0, 0]} s={[0.36, 0.2, 0.09]} c="#d1d5db" m={0.9} r={0.2} />
          <PB p={[0.38, 0.0, 0.0]} s={[0.26, 0.1, 0.1]} c="#020617" />
          <PB p={[-0.08, 0, 0]} s={[0.62, 0.3, 0.16]} c="#2563eb" m={0.3} r={0.35} />
          <PB p={[-0.1, 0, 0.09]} s={[0.4, 0.14, 0.02]} c="#1d4ed8" />
          <PB p={[-0.3, 0.08, 0.09]} s={[0.07, 0.07, 0.02]} c="#22c55e" e="#22c55e" ei={1.3} />
          <PTor p={[-0.46, 0, 0]} a={[0.08, 0.02, 10, 20]} c="#94a3b8" m={0.8} />
        </group>
      );

    case 'wifi':
      return (
        <group>
          {[0.22, 0.46, 0.7].map((r, i) => (
            <mesh key={i} position={[0, -0.28, 0]} rotation={[0, 0, Math.PI / 2 - Math.PI / 4]}>
              <torusGeometry args={[r, 0.055, 12, 36, Math.PI / 2]} />
              <meshStandardMaterial color={glow} emissive={glow} emissiveIntensity={0.6 + 0.5 * Math.max(0, Math.sin(frame / 6 - i * 0.9))} />
            </mesh>
          ))}
          <PSp p={[0, -0.28, 0]} r={0.09} c={glow} e={glow} ei={1.3} />
        </group>
      );

    case 'credit_card':
      return (
        <group rotation={[0.2, 0, -0.18]}>
          <PB s={[1.0, 0.64, 0.04]} c="#4f46e5" m={0.4} r={0.3} />
          <PB p={[0, 0.14, 0.025]} s={[1.0, 0.1, 0.01]} c="#0f172a" />
          <PB p={[-0.3, -0.02, 0.025]} s={[0.18, 0.14, 0.01]} c="#fbbf24" m={0.8} r={0.25} />
          <PB p={[0.02, -0.2, 0.025]} s={[0.7, 0.04, 0.01]} c="#e2e8f0" />
          <PB p={[0.02, -0.26, 0.025]} s={[0.4, 0.03, 0.01]} c="#94a3b8" />
          <PSp p={[0.32, -0.16, 0.03]} r={0.07} c="#ef4444" />
          <PSp p={[0.4, -0.16, 0.03]} r={0.07} c="#f59e0b" />
        </group>
      );

    case 'envelope':
      return (
        <group rotation={[0.1, 0, 0.08]}>
          <PB s={[1.0, 0.66, 0.1]} c="#f1f5f9" r={0.5} m={0.05} />
          <PB p={[-0.25, 0.1, 0.06]} s={[0.62, 0.04, 0.02]} c="#94a3b8" rot={[0, 0, -0.55]} />
          <PB p={[0.25, 0.1, 0.06]} s={[0.62, 0.04, 0.02]} c="#94a3b8" rot={[0, 0, 0.55]} />
          <PSp p={[0.42, 0.28, 0.1]} r={0.15} c="#ef4444" e="#ef4444" ei={0.9} />
          <PB p={[0.42, 0.3, 0.24]} s={[0.04, 0.12, 0.02]} c="#ffffff" />
          <PB p={[0.42, 0.2, 0.24]} s={[0.04, 0.04, 0.02]} c="#ffffff" />
        </group>
      );

    case 'folder':
      return (
        <group rotation={[0.1, 0, 0]}>
          <PB p={[-0.22, 0.34, 0]} s={[0.46, 0.12, 0.14]} c="#d97706" />
          <PB s={[1.0, 0.7, 0.14]} c="#f59e0b" r={0.5} m={0.1} />
          <PB p={[0, 0.08, 0.09]} s={[0.86, 0.5, 0.02]} c="#fbbf24" />
          <PB p={[0.02, 0.18, 0.0]} s={[0.84, 0.5, 0.05]} c="#ffffff" />
          <PB p={[-0.2, 0.0, 0.11]} s={[0.4, 0.04, 0.01]} c="#92400e" />
        </group>
      );

    case 'globe':
      return (
        <group rotation={[0.3, frame / 40, 0]}>
          <PSp r={0.55} c="#0369a1" e="#0ea5e9" ei={0.25} />
          {[[0.2, 0.2, 0.35], [-0.25, 0.1, 0.38], [0.05, -0.3, 0.37], [0.35, -0.15, -0.3]].map(([x, y, z], i) => (
            <PSp key={i} p={[x * 1.05, y * 1.05, z * 1.05]} r={0.17} c="#22c55e" />
          ))}
          <PTor a={[0.6, 0.012, 8, 40]} c={glow} e={glow} ei={0.8} />
          <PTor a={[0.6, 0.012, 8, 40]} c={glow} e={glow} ei={0.8} rot={[Math.PI / 2, 0, 0]} />
        </group>
      );

    case 'database':
      return (
        <group>
          {[0.32, 0, -0.32].map((y, i) => (
            <group key={i} position={[0, y, 0]}>
              <PCy a={[0.5, 0.5, 0.26, 28]} c="#1e293b" m={0.6} r={0.3} />
              <PTor p={[0, 0.0, 0]} a={[0.505, 0.018, 8, 36]} c={i === 0 ? glow : '#38bdf8'} e={i === 0 ? glow : '#38bdf8'} ei={1} rot={[Math.PI / 2, 0, 0]} />
              <PSp p={[0.34, 0, 0.36]} r={0.03} c="#22c55e" e="#22c55e" ei={1.3} />
            </group>
          ))}
        </group>
      );

    case 'fingerprint':
      return (
        <group>
          <PB s={[0.9, 0.9, 0.08]} c="#0f172a" m={0.5} />
          {[0.1, 0.19, 0.28, 0.37].map((r, i) => (
            <mesh key={i} position={[0, 0, 0.05]} rotation={[0, 0, i * 0.7]}>
              <torusGeometry args={[r, 0.016, 8, 30, Math.PI * 1.55]} />
              <meshStandardMaterial color={glow} emissive={glow} emissiveIntensity={0.9} />
            </mesh>
          ))}
          <PB p={[0, 0.0 + Math.sin(frame / 8) * 0.3, 0.07]} s={[0.84, 0.03, 0.01]} c="#22c55e" e="#22c55e" ei={1.4} />
        </group>
      );

    case 'bell':
      return (
        <group rotation={[0, 0, Math.sin(frame / 5) * 0.22]}>
          <PSp p={[0, 0.1, 0]} r={0.4} c="#fbbf24" m={0.7} />
          <PCy p={[0, -0.12, 0]} a={[0.3, 0.52, 0.38, 24]} c="#fbbf24" m={0.7} r={0.25} />
          <PTor p={[0, -0.3, 0]} a={[0.52, 0.04, 8, 30]} c="#f59e0b" rot={[Math.PI / 2, 0, 0]} />
          <PSp p={[0, -0.4, 0]} r={0.1} c="#92400e" />
          <PSp p={[0.34, 0.4, 0.1]} r={0.16} c="#ef4444" e="#ef4444" ei={0.9} />
        </group>
      );

    case 'trash_bin':
      return (
        <group>
          <PCy p={[0, -0.05, 0]} a={[0.42, 0.34, 0.8, 20]} c="#475569" m={0.4} r={0.4} />
          {[-0.2, -0.07, 0.07, 0.2].map((x, i) => (
            <PB key={i} p={[x, -0.05, 0.37]} s={[0.04, 0.6, 0.02]} c="#334155" rot={[0, 0, x * -0.15]} />
          ))}
          <PCy p={[0, 0.42, 0]} a={[0.48, 0.46, 0.08, 24]} c="#64748b" m={0.4} />
          <PB p={[0.1, 0.55, 0]} s={[0.22, 0.04, 0.04]} c="#64748b" />
          <PB p={[-0.12, 0.62, 0.0]} s={[0.3, 0.38, 0.02]} c="#f8fafc" rot={[0, 0, 0.3]} />
        </group>
      );

    case 'contacts':
      return (
        <group>
          <PB s={[0.62, 1.04, 0.09]} c="#1e293b" m={0.5} />
          <PB p={[0, 0, 0.055]} s={[0.54, 0.94, 0.012]} c="#0c4a6e" e="#38bdf8" ei={0.5} />
          {[0.28, 0.0, -0.28].map((y, i) => (
            <group key={i} position={[0, y, 0.07]}>
              <PSp p={[-0.17, 0.03, 0]} r={0.065} c="#f8fafc" />
              <PB p={[-0.17, -0.07, 0]} s={[0.15, 0.06, 0.01]} c="#f8fafc" />
              <PB p={[0.1, 0.04, 0]} s={[0.26, 0.04, 0.01]} c="#e2e8f0" />
              <PB p={[0.06, -0.04, 0]} s={[0.18, 0.03, 0.01]} c="#7dd3fc" />
            </group>
          ))}
        </group>
      );

    case 'money':
      return (
        <group>
          {[0, 1, 2, 3].map((i) => (
            <PCy key={i} p={[-0.2, -0.3 + i * 0.1, 0]} a={[0.3, 0.3, 0.085, 24]} c="#fbbf24" m={0.85} r={0.25} />
          ))}
          <PCy p={[0.34, -0.1, 0.1]} a={[0.3, 0.3, 0.085, 24]} c="#fcd34d" m={0.85} r={0.25} rot={[Math.PI / 2 - 0.15, 0, 0.2]} />
          <PTor p={[0.34, -0.1, 0.16]} a={[0.2, 0.02, 8, 24]} c="#b45309" m={0.6} rot={[-0.15, 0, 0.2]} />
        </group>
      );

    case 'speech_bubble':
      return (
        <group>
          <PB s={[1.0, 0.62, 0.12]} c="#f8fafc" r={0.4} m={0.05} />
          <PB p={[-0.25, -0.38, 0]} s={[0.2, 0.2, 0.1]} c="#f8fafc" rot={[0, 0, Math.PI / 4]} />
          {[-0.22, 0, 0.22].map((x, i) => (
            <PSp key={i} p={[x, 0.0 + Math.max(0, Math.sin(frame / 5 - i)) * 0.06, 0.08]} r={0.065} c="#0f172a" />
          ))}
        </group>
      );

    case 'gear':
      return (
        <group rotation={[0, 0, frame / 30]}>
          <PCy a={[0.4, 0.4, 0.16, 28]} c="#64748b" m={0.7} r={0.3} rot={[Math.PI / 2, 0, 0]} />
          {Array.from({ length: 8 }).map((_, i) => {
            const a = (i / 8) * Math.PI * 2;
            return <PB key={i} p={[Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0]} s={[0.2, 0.2, 0.16]} c="#64748b" m={0.7} rot={[0, 0, a]} />;
          })}
          <PCy a={[0.16, 0.16, 0.2, 20]} c="#0f172a" rot={[Math.PI / 2, 0, 0]} />
        </group>
      );

    case 'flame': {
      const fl = 1 + Math.sin(frame / 3) * 0.07;
      return (
        <group scale={[1, fl, 1]}>
          <PSp p={[0, -0.22, 0]} r={0.36} c="#dc2626" e="#b91c1c" ei={0.7} />
          <mesh position={[-0.22, 0.05, 0]} rotation={[0, 0, 0.35]}>
            <coneGeometry args={[0.14, 0.5, 14]} />
            <meshStandardMaterial color="#ea580c" emissive="#c2410c" emissiveIntensity={0.7} />
          </mesh>
          <mesh position={[0.24, 0.0, 0]} rotation={[0, 0, -0.4]}>
            <coneGeometry args={[0.14, 0.44, 14]} />
            <meshStandardMaterial color="#ea580c" emissive="#c2410c" emissiveIntensity={0.7} />
          </mesh>
          <mesh position={[0.02, 0.28, 0]} rotation={[0, 0, -0.12]}>
            <coneGeometry args={[0.3, 0.8, 20]} />
            <meshStandardMaterial color="#dc2626" emissive="#b91c1c" emissiveIntensity={0.7} />
          </mesh>
          <PSp p={[0.02, -0.26, 0.1]} r={0.25} c="#f97316" e="#f97316" ei={1} />
          <mesh position={[0.04, 0.12, 0.08]} rotation={[0, 0, 0.1]}>
            <coneGeometry args={[0.2, 0.6, 18]} />
            <meshStandardMaterial color="#f97316" emissive="#f97316" emissiveIntensity={1} />
          </mesh>
          <PSp p={[0.02, -0.3, 0.18]} r={0.14} c="#fde047" e="#fde047" ei={1.3} />
          <mesh position={[0.02, -0.08, 0.16]}>
            <coneGeometry args={[0.11, 0.38, 16]} />
            <meshStandardMaterial color="#fde047" emissive="#fde047" emissiveIntensity={1.3} />
          </mesh>
        </group>
      );
    }

    default:
      return (
        <group>
          <mesh>
            <boxGeometry args={[0.74, 0.74, 0.74]} />
            <meshStandardMaterial color="#0f172a" metalness={0.6} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0, 0.38]}>
            <boxGeometry args={[0.56, 0.56, 0.02]} />
            <meshStandardMaterial color={glow} emissive={glow} emissiveIntensity={0.85} />
          </mesh>
        </group>
      );
  }
};

// ---------------------------------------------------------------------------
// SUDUT KAMERA (shot) YANG DIPILIH PER ADEGAN
// ---------------------------------------------------------------------------
function applyShot(setup, shot, progress) {
  const cam = [...setup.cam];
  const look = [...setup.look];
  const p = Math.min(1, Math.max(0, Number(progress) || 0));

  if (shot === 'close_up') {
    const k = 0.95 - 0.05 * p;
    cam[0] = look[0] + (cam[0] - look[0]) * k;
    cam[1] = look[1] + (cam[1] - look[1]) * k;
    cam[2] = look[2] + (cam[2] - look[2]) * k;
    look[1] += 0.14;
    look[0] -= 0.22;
  } else if (shot === 'low_angle') {
    cam[1] -= 0.52;
    look[1] += 0.1;
  } else if (shot === 'high_angle') {
    cam[1] += 0.9;
    cam[2] -= 0.3;
    look[1] -= 0.1;
  } else if (shot === 'orbit') {
    const ang = (p - 0.5) * 0.7;
    const dx = cam[0] - look[0];
    const dz = cam[2] - look[2];
    cam[0] = look[0] + dx * Math.cos(ang) + dz * Math.sin(ang);
    cam[2] = look[2] - dx * Math.sin(ang) + dz * Math.cos(ang);
  }

  return { ...setup, cam, look };
}

function standingPose(action) {
  switch (action) {
    case 'hacker_spy':
      return 'shocked_alert';
    case 'shield_protect':
      return 'cheer';
    case 'hidden_data':
      return 'think';
    case 'intro_hook':
      return 'present';
    default:
      return 'point_side';
  }
}

const HighlightedText = ({ text, highlight }) => {
  const full = String(text || '');
  const h = String(highlight || '').trim();
  const idx = h ? full.toLowerCase().indexOf(h.toLowerCase()) : -1;
  if (idx < 0) return <span>{full}</span>;
  return (
    <span>
      {full.slice(0, idx)}
      <span style={{ color: '#facc15' }}>{full.slice(idx, idx + h.length)}</span>
      {full.slice(idx + h.length)}
    </span>
  );
};

function resolveStageSetup(stageMode, action, isOutro) {
  if (stageMode === 'presenter_stage') {
    if (isOutro || action === 'intro_hook' || action === 'outro_cta') {
      return {
        cam: [0.0, 0.42, 6.25],
        look: [0.0, -0.22, 0.0],
        charPos: [0.0, 0, 0.25],
        charRot: 0.0,
        posture: 'standing',
        pose: isOutro || action === 'outro_cta' ? 'thumbs_up' : 'present',
      };
    }
    return {
      cam: [0.0, 0.55, 7.35],
      look: [0.0, -0.22, 0.0],
      charPos: [0.56, 0, 0.20],
      charRot: -0.24,
      posture: 'standing',
      pose: standingPose(action),
    };
  }

  if (stageMode === 'holo_console') {
    return {
      cam: [0.0, 0.62, 7.45],
      look: [0.0, -0.22, 0.0],
      charPos: [0.60, 0, 0.24],
      charRot: -0.28,
      posture: 'standing',
      pose: action === 'shield_protect' ? 'cheer' : action === 'hacker_spy' ? 'shocked_alert' : 'point_side',
    };
  }

  if (stageMode === 'smartphone_giant') {
    return {
      cam: [0.0, 0.55, 7.65],
      look: [0.0, -0.22, 0.0],
      charPos: [0.62, 0, 0.25],
      charRot: -0.30,
      posture: 'standing',
      pose: standingPose(action),
    };
  }

  if (stageMode === 'cafe_table') {
    return {
      cam: [0.0, 1.05, 7.55],
      look: [0.0, -0.25, 0.0],
      charPos: [0.74, 0, 0.25],
      charRot: -0.45,
      posture: 'sitting',
      pose:
        action === 'hacker_spy'
          ? 'shocked_alert'
          : action === 'shield_protect'
            ? 'cheer'
            : action === 'hidden_data'
              ? 'think'
              : 'hold_phone',
    };
  }

  if (stageMode === 'hacker_desk') {
    const shocked = action === 'hacker_spy';
    return {
      cam: [1.85, 1.05, 6.35],
      look: [0.85, -0.30, 0.10],
      charPos: [0.30, 0, 0.25],
      charRot: shocked ? 0.55 : 1.15,
      posture: 'sitting',
      pose: shocked ? 'shocked_alert' : 'sit_typing',
    };
  }

  return resolveStageSetup('presenter_stage', action, isOutro);
}

const StoryWorld3D = ({
  sec,
  voiceEndSec,
  isOutro = false,
  place = 'modern_studio',
  stageMode = 'presenter_stage',
  activeStep,
  prevStep,
  sceneProgress = 0,
  mouthOpen = [],
  mouthWide = [],
  mouthEmph = [],
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const palette = PLACE_THEMES[place] || PLACE_THEMES.modern_studio;
  const activeAction = activeStep?.action || 'intro_hook';
  const currProp =
    activeAction === 'shield_protect'
      ? 'shield'
      : activeStep?.prop || (place === 'smartphone_lab' ? 'phone' : 'cube');

  const currStage = isOutro || activeAction === 'outro_cta' ? 'presenter_stage' : activeStep?.stage || stageMode;
  const prevStage = prevStep?.stage || currStage;

  const prevSetup = applyShot(
    resolveStageSetup(prevStage, prevStep?.action || 'intro_hook', false),
    prevStep?.shot === 'close_up' && prevStep?.ui?.type ? 'standard' : prevStep?.shot,
    1
  );
  const rawShot = activeStep?.shot;
  const currShot =
    isOutro || activeAction === 'outro_cta' || (rawShot === 'close_up' && activeStep?.ui?.type)
      ? 'standard'
      : rawShot;
  const currSetup = applyShot(resolveStageSetup(currStage, activeAction, isOutro), currShot, sceneProgress);

  const stepStart = Number(activeStep?.start) || 0;
  const elapsedFrames = Math.max(0, Math.floor((sec - stepStart) * fps)) || 0;

  const blend = spring({
    frame: elapsedFrames,
    fps,
    config: { damping: 24, stiffness: 90, mass: 1.0 },
  });

  // --- Dua "beat" per adegan: di tengah adegan kamera pindah sudut + hentakan + karakter melompat ---
  const stepEndSec = Number(activeStep?.end) || stepStart + 4;
  const sceneFrames = Math.max(20, Math.round((stepEndSec - stepStart) * fps));
  // Adegan panjang dipecah jadi beberapa beat (kira-kira tiap 3,2 detik) supaya selalu ada gerakan baru
  const nBeats = Math.max(2, Math.round(sceneFrames / (fps * 3.2)));
  const beatLen = sceneFrames / nBeats;
  const beatIdx = isOutro ? 0 : Math.min(nBeats - 1, Math.floor(elapsedFrames / beatLen));
  const beat2 = beatIdx >= 1;
  const beatFrames = Math.max(0, Math.floor(elapsedFrames - beatIdx * beatLen));
  const beatCur = beatIdx % 2;
  const beatPrev = beatIdx > 0 ? (beatIdx - 1) % 2 : 0;
  const beatSpr = beat2 ? spring({ frame: beatFrames, fps, config: { damping: 20, stiffness: 110, mass: 1 } }) : 0;
  const beatS = beat2 ? beatPrev + (beatCur - beatPrev) * beatSpr : 0;
  const beatDir = (Math.round(stepStart * 10) + beatIdx) % 2 === 0 ? 1 : -1;
  const beatPunch = beat2 ? interpolate(beatFrames, [0, 8], [0.3, 0], { extrapolateRight: 'clamp' }) : 0;
  const hopFn = (f, len, amp) => (f >= 0 && f < len ? amp * 4 * (f / len) * (1 - f / len) : 0);
  const standingNow = currSetup.posture === 'standing';
  const celebrate = currSetup.pose === 'cheer' || currSetup.pose === 'thumbs_up';
  const hopY =
    (hopFn(elapsedFrames, 16, standingNow ? 0.28 : 0.07) +
      (beat2 ? hopFn(beatFrames, 14, standingNow ? 0.16 : 0.04) : 0) +
      (celebrate ? Math.abs(Math.sin(frame / 5.5)) * 0.14 : 0) +
      (currSetup.pose === 'shocked_alert' ? hopFn(elapsedFrames - 3, 10, 0.18) : 0)) *
    1;
  const popScale =
    1.15 +
    interpolate(elapsedFrames, [0, 5, 12], [-0.55, 0.22, 0], { extrapolateRight: 'clamp' }) +
    (beat2 ? interpolate(beatFrames, [0, 5, 12], [0.0, 0.2, 0], { extrapolateRight: 'clamp' }) : 0);
  const driftZoom = interpolate(sceneProgress, [0, 1], [0.2, -0.32], { extrapolateRight: 'clamp' });
  const driftPan = interpolate(sceneProgress, [0, 1], [-0.05, 0.05], { extrapolateRight: 'clamp' });

  const camX = lerpVal(prevSetup.cam[0], currSetup.cam[0], blend) + driftPan + beatS * 0.14 * beatDir;
  const camY = lerpVal(prevSetup.cam[1], currSetup.cam[1], blend) + Math.cos(frame / 60) * 0.02 + beatS * 0.06;
  const punch = interpolate(elapsedFrames, [0, 9], [0.32, 0], { extrapolateRight: 'clamp' });
  const camZ = lerpVal(prevSetup.cam[2], currSetup.cam[2], blend) + driftZoom - punch - beatS * 0.55 - beatPunch;

  const lookX = lerpVal(prevSetup.look[0], currSetup.look[0], blend) + beatS * 0.12 * beatDir;
  const lookY = lerpVal(prevSetup.look[1], currSetup.look[1], blend);
  const lookZ = lerpVal(prevSetup.look[2], currSetup.look[2], blend);

  const charX = lerpVal(prevSetup.charPos[0], currSetup.charPos[0], blend);
  const charY = lerpVal(prevSetup.charPos[1], currSetup.charPos[1], blend);
  // (hop ditambahkan di bawah setelah hopY dihitung)
  const charZ = lerpVal(prevSetup.charPos[2], currSetup.charPos[2], blend);
  const charRot = lerpVal(prevSetup.charRot, currSetup.charRot, blend);

  const isShocked = currSetup.pose === 'shocked_alert';
  const blinkPhase = (sec % 3.2) / 3.2;
  const eyeScaleY = blinkPhase > 0.94 && blinkPhase < 0.985 ? 0.12 : 1.0;
  // Lip-sync: jika data dari suara tersedia, mulut mengikuti suara asli (termasuk jeda)
  const lipData = Array.isArray(mouthOpen) && mouthOpen.length > 0;
  const mIdx = Math.max(0, Math.min(frame, (mouthOpen || []).length - 1));
  const isTalking = sec < voiceEndSec && (lipData ? true : !isShocked);
  const talkWave = lipData
    ? isTalking
      ? Number(mouthOpen[mIdx]) || 0
      : 0
    : isTalking
      ? Math.abs(Math.sin(frame * 0.72) * 0.65 + Math.sin(frame * 1.25) * 0.35)
      : 0;
  const mouthWideNow = lipData ? Number((mouthWide || [])[mIdx]) || 0.5 : 0.5;
  const emphNow = lipData && isTalking ? Number((mouthEmph || [])[mIdx]) || 0 : 0;

  return (
    <ThreeCanvas width={1080} height={1920} camera={{ fov: 38 }}>
      <CameraRig pos={[camX, camY, camZ]} lookAt={[lookX, lookY, lookZ]} />

      <ambientLight intensity={0.95} />
      <directionalLight position={[5, 11, 8]} intensity={1.35} color="#ffffff" />
      <directionalLight position={[-6, 7, 4]} intensity={0.75} color="#bae6fd" />
      <pointLight position={[1.5, 1.5, 0.5]} intensity={1.0} color={palette.accent} />
      <pointLight
        position={[-1.8, 1.8, 0.2]}
        intensity={isShocked ? 1.35 : 0.75}
        color={isShocked ? '#ef4444' : palette.accent}
      />

      {/* Lantai & Dinding */}
      <mesh position={[0, FLOOR_Y, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[30, 30]} />
        <meshStandardMaterial color={palette.floor} roughness={0.78} />
      </mesh>
      <gridHelper args={[18, 18, palette.grid, palette.grid]} position={[0, FLOOR_Y + 0.002, 0]} />
      <mesh position={[0, 3.35, -3.8]}>
        <boxGeometry args={[30, 14, 0.3]} />
        <meshStandardMaterial color={palette.wall} roughness={0.85} />
      </mesh>

      {/* Dekorasi 3D sesuai [PLACE] */}
      <PlaceEnvironmentProps place={place} frame={frame} accent={palette.accent} />

      {/* Stage 1: presenter_stage */}
      {currStage === 'presenter_stage' && !isOutro && activeAction !== 'intro_hook' && activeAction !== 'outro_cta' && (
        <group position={[-0.62, 0, -0.10]} rotation={[0, 0.32, 0]}>
          <mesh position={[0, FLOOR_Y + 0.06, 0]}>
            <cylinderGeometry args={[0.68, 0.76, 0.12, 32]} />
            <meshStandardMaterial color="#0f172a" metalness={0.5} />
          </mesh>
          <mesh position={[0, FLOOR_Y + 0.13, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.64, 0.022, 12, 36]} />
            <meshStandardMaterial color={palette.accent} emissive={palette.accent} emissiveIntensity={0.9} />
          </mesh>

          <group position={[0, -0.45 + Math.sin(frame / 8) * 0.05, 0]} rotation={[0, Math.sin(frame / 28) * 0.65, 0]}>
            <group scale={popScale}><SceneProp prop={currProp} frame={frame} accent={palette.accent} alert={isShocked} /></group>
          </group>
        </group>
      )}

      {/* Stage 2: holo_console (konsol holografik presisi menempel di FLOOR_Y) */}
      {currStage === 'holo_console' && !isOutro && (
        <group position={[-0.62, 0, -0.05]} rotation={[0, 0.30, 0]}>
          {/* Alas bawah (tinggi 0.10) */}
          <mesh position={[0, FLOOR_Y + 0.05, 0]}>
            <boxGeometry args={[1.25, 0.10, 0.82]} />
            <meshStandardMaterial color="#0f172a" metalness={0.65} />
          </mesh>
          {/* Tiang tengah (tinggi 0.86) */}
          <mesh position={[0, FLOOR_Y + 0.10 + 0.43, 0]}>
            <cylinderGeometry args={[0.16, 0.22, 0.86, 20]} />
            <meshStandardMaterial color="#1e293b" metalness={0.6} />
          </mesh>
          {/* Meja emitter konsol (tinggi 0.08, top di -0.61) */}
          <mesh position={[0, FLOOR_Y + 0.96 + 0.04, 0]}>
            <boxGeometry args={[1.32, 0.08, 0.86]} />
            <meshStandardMaterial color="#0f172a" metalness={0.7} />
          </mesh>
          <mesh position={[0, FLOOR_Y + 1.045, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.42, 0.02, 10, 32]} />
            <meshStandardMaterial color={palette.accent} emissive={palette.accent} emissiveIntensity={1.1} />
          </mesh>
          {/* Layar holo samping */}
          {[-0.58, 0.58].map((hx, idx) => (
            <mesh key={idx} position={[hx, -0.22, 0.05]} rotation={[0, idx === 0 ? 0.32 : -0.32, 0]}>
              <boxGeometry args={[0.38, 0.56, 0.015]} />
              <meshStandardMaterial
                color={palette.accent}
                emissive={palette.accent}
                emissiveIntensity={0.55}
                transparent
                opacity={0.42}
              />
            </mesh>
          ))}
          {/* Properti 3D melayang tepat di atas emitter */}
          <group position={[0, -0.05 + Math.sin(frame / 8) * 0.05, 0]} rotation={[0, Math.sin(frame / 26) * 0.65, 0]}>
            <group scale={popScale}><SceneProp prop={currProp} frame={frame} accent={palette.accent} alert={isShocked} /></group>
          </group>
        </group>
      )}

      {/* Stage 3: smartphone_giant */}
      {currStage === 'smartphone_giant' && (
        <group position={[-0.60, 0, -0.05]} rotation={[0, 0.32, 0]}>
          <mesh position={[0, FLOOR_Y + 0.04, 0]}>
            <boxGeometry args={[1.10, 0.08, 0.85]} />
            <meshStandardMaterial color="#1e293b" metalness={0.6} />
          </mesh>
          <mesh position={[0, FLOOR_Y + 0.08 + 0.24, -0.05]}>
            <cylinderGeometry args={[0.11, 0.14, 0.48, 16]} />
            <meshStandardMaterial color="#334155" metalness={0.5} />
          </mesh>
          <group position={[0, FLOOR_Y + 0.52 + 1.15, 0]}>
            <mesh>
              <boxGeometry args={[1.22, 2.26, 0.16]} />
              <meshStandardMaterial color="#0f172a" metalness={0.6} roughness={0.25} />
            </mesh>
            <mesh position={[0, 0, 0.09]}>
              <boxGeometry args={[1.06, 2.00, 0.02]} />
              <meshStandardMaterial
                color={isShocked ? '#7f1d1d' : activeAction === 'shield_protect' ? '#064e3b' : '#0f172a'}
                emissive={isShocked ? '#ef4444' : activeAction === 'shield_protect' ? '#10b981' : '#0284c7'}
                emissiveIntensity={0.55}
              />
            </mesh>
            {[0.56, 0.18, -0.20, -0.58].map((by, idx) => (
              <mesh key={idx} position={[0, by, 0.105]}>
                <boxGeometry args={[0.84, 0.22, 0.01]} />
                <meshStandardMaterial
                  color={isShocked && idx < 2 ? '#ef4444' : '#38bdf8'}
                  emissive={isShocked && idx < 2 ? '#ef4444' : '#38bdf8'}
                  emissiveIntensity={0.8}
                />
              </mesh>
            ))}
          </group>
        </group>
      )}

      {/* Stage 4: cafe_table */}
      {currStage === 'cafe_table' && (
        <group position={[-0.72, 0, 0.15]}>
          <mesh position={[0, FLOOR_Y + 0.03, 0]}>
            <cylinderGeometry args={[0.42, 0.46, 0.06, 24]} />
            <meshStandardMaterial color="#0f172a" metalness={0.5} />
          </mesh>
          <mesh position={[0, FLOOR_Y + 0.06 + 0.48, 0]}>
            <cylinderGeometry args={[0.08, 0.09, 0.96, 16]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
          <mesh position={[0, FLOOR_Y + 1.02 + 0.05, 0]}>
            <cylinderGeometry args={[0.82, 0.82, 0.10, 28]} />
            <meshStandardMaterial color="#78350f" roughness={0.4} />
          </mesh>
          <mesh position={[0.26, FLOOR_Y + 1.12 + 0.12, 0.18]}>
            <cylinderGeometry args={[0.12, 0.09, 0.24, 18]} />
            <meshStandardMaterial color="#ffffff" />
          </mesh>
          <group position={[-0.28, FLOOR_Y + 1.12 + 0.08, -0.16]}>
            <mesh>
              <boxGeometry args={[0.56, 0.16, 0.32]} />
              <meshStandardMaterial color="#0f172a" />
            </mesh>
            {[0.38, 0.65].map((r, i) => (
              <mesh key={i} position={[0, 0.24 + i * 0.18, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[r * 0.38, 0.026, 10, 24, Math.PI]} />
                <meshStandardMaterial color="#f97316" emissive="#ea580c" emissiveIntensity={0.85} />
              </mesh>
            ))}
          </group>
        </group>
      )}

      {/* Stage 5: hacker_desk */}
      {currStage === 'hacker_desk' && (
        <group position={[1.62, 0, 0.12]} rotation={[0, -0.58, 0]}>
          <mesh position={[0, -0.58, 0]}>
            <boxGeometry args={[2.10, 0.10, 1.15]} />
            <meshStandardMaterial color={palette.desk} roughness={0.4} />
          </mesh>
          {[
            [-0.92, -0.44],
            [0.92, -0.44],
            [-0.92, 0.44],
            [0.92, 0.44],
          ].map(([lx, lz], idx) => (
            <group key={idx} position={[lx, 0, lz]}>
              <mesh position={[0, FLOOR_Y + 0.02, 0]}>
                <cylinderGeometry args={[0.07, 0.07, 0.04, 16]} />
                <meshStandardMaterial color="#0f172a" />
              </mesh>
              <mesh position={[0, FLOOR_Y + 0.04 + 0.49, 0]}>
                <cylinderGeometry args={[0.045, 0.045, 0.98, 16]} />
                <meshStandardMaterial color="#1e293b" metalness={0.5} />
              </mesh>
            </group>
          ))}

          <group position={[0.42, -0.53, -0.20]}>
            <mesh position={[0, 0.015, 0]}>
              <boxGeometry args={[0.44, 0.03, 0.28]} />
              <meshStandardMaterial color="#1e293b" metalness={0.5} />
            </mesh>
            <mesh position={[0, 0.03 + 0.22, -0.04]}>
              <boxGeometry args={[0.13, 0.44, 0.09]} />
              <meshStandardMaterial color="#1e293b" />
            </mesh>
            <group position={[0, 0.78, 0.02]}>
              <mesh>
                <boxGeometry args={[1.24, 0.78, 0.08]} />
                <meshStandardMaterial color="#0f172a" roughness={0.3} />
              </mesh>
              <mesh position={[0, 0, 0.045]}>
                <boxGeometry args={[1.14, 0.68, 0.02]} />
                <meshStandardMaterial color="#020617" />
              </mesh>
              {[0.20, 0.05, -0.10, -0.25].map((ry, idx) => (
                <mesh key={idx} position={[-0.06, ry, 0.06]}>
                  <boxGeometry args={[0.85, 0.06, 0.01]} />
                  <meshStandardMaterial
                    color={isShocked && idx < 2 ? '#ef4444' : palette.accent}
                    emissive={isShocked && idx < 2 ? '#ef4444' : palette.accent}
                    emissiveIntensity={0.9}
                  />
                </mesh>
              ))}
            </group>
          </group>

          <group position={[-0.28, -0.53, 0.16]}>
            <mesh position={[0, 0.02, 0.14]}>
              <boxGeometry args={[0.82, 0.04, 0.54]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.65} roughness={0.25} />
            </mesh>
            <mesh position={[0, 0.042, 0.14]}>
              <boxGeometry args={[0.72, 0.01, 0.36]} />
              <meshStandardMaterial color="#0f172a" />
            </mesh>
            <group position={[0, 0.04, -0.14]} rotation={[-0.26, 0, 0]}>
              <mesh position={[0, 0.27, 0]}>
                <boxGeometry args={[0.82, 0.54, 0.035]} />
                <meshStandardMaterial color="#1e1b4b" metalness={0.6} roughness={0.3} />
              </mesh>
              <mesh position={[0, 0.27, 0.022]}>
                <boxGeometry args={[0.74, 0.46, 0.01]} />
                <meshStandardMaterial color="#1e293b" emissive={palette.accent} emissiveIntensity={0.65} />
              </mesh>
            </group>
          </group>
        </group>
      )}

      {/* Properti 3D melayang di titik fokus kamera untuk cafe_table & hacker_desk */}
      {!isOutro &&
        (currStage === 'cafe_table' || currStage === 'hacker_desk') &&
        activeAction !== 'hacker_spy' &&
        activeAction !== 'intro_hook' &&
        activeAction !== 'outro_cta' && (
          <group
            position={currStage === 'cafe_table' ? [-0.62, 0.32, 0.25] : [0.15, 0.52, 0.18]}
            scale={0.95}
          >
            <group position={[0, Math.sin(frame / 10) * 0.05, 0]} rotation={[0, Math.sin(frame / 28) * 0.6, 0]}>
              <group scale={popScale}><SceneProp prop={currProp} frame={frame} accent={palette.accent} alert={isShocked} /></group>
            </group>
          </group>
        )}

      {activeAction === 'hacker_spy' && (
        <group position={[-1.05, 0, -0.35]} rotation={[0, 0.65, 0]}>
          <mesh position={[0, FLOOR_Y + 0.90, 0]}>
            <cylinderGeometry args={[0.32, 0.38, 1.80, 20]} />
            <meshStandardMaterial color="#1e293b" roughness={0.45} />
          </mesh>
          <group position={[0, FLOOR_Y + 2.15, 0]}>
            <mesh>
              <sphereGeometry args={[0.38, 24, 24]} />
              <meshStandardMaterial color="#fed7aa" roughness={0.45} />
            </mesh>
            <mesh position={[0, 0.04, 0.34]}>
              <boxGeometry args={[0.46, 0.13, 0.09]} />
              <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.85} />
            </mesh>
          </group>
        </group>
      )}

      <mesh position={[charX, FLOOR_Y + 0.012, charZ]} rotation={[-Math.PI / 2, 0, 0]} scale={[Math.max(0.5, 1 - hopY * 0.9), Math.max(0.5, 1 - hopY * 0.9), 1]}>
        <circleGeometry args={[0.52, 28]} />
        <meshBasicMaterial color="#000000" transparent opacity={Math.max(0.12, 0.38 - hopY * 0.6)} />
      </mesh>

      <MascotCharacter
        position={[charX, charY + hopY, charZ]}
        rotationY={charRot}
        posture={currSetup.posture}
        pose={currSetup.pose}
        prevPose={prevSetup.pose}
        poseBlend={blend}
        isTalking={isTalking}
        talkWave={talkWave}
        lipData={lipData}
        mouthWide={mouthWideNow}
        emph={emphNow}
        eyeScaleY={eyeScaleY}
        frame={frame}
        accentColor={palette.accent}
      />
    </ThreeCanvas>
  );
};

const InteractiveCardOverlay = ({ ui, progress, frame }) => {
  if (!ui || !ui.type) return null;

  const items = Array.isArray(ui.items) ? ui.items.map((x) => String(x)) : [];
  const activeIdx = items.length > 0 ? Math.min(items.length - 1, Math.floor(progress * items.length)) : 0;

  if (ui.type === 'terminal') {
    const totalChars = items.reduce((s, line) => s + line.length, 0);
    const typedLimit = Math.floor(Math.min(1, progress * 1.18) * totalChars);
    let charBudget = typedLimit;

    return (
      <div
        style={{
          width: '100%',
          backgroundColor: 'rgba(9, 13, 22, 0.96)',
          border: '3px solid #334155',
          borderRadius: 24,
          overflow: 'hidden',
          boxShadow: '0 28px 65px rgba(0, 0, 0, 0.72)',
        }}
      >
        <div
          style={{
            backgroundColor: '#1e293b',
            padding: '14px 22px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid #334155',
          }}
        >
          <div style={{ display: 'flex', gap: 10 }}>
            <span style={{ width: 15, height: 15, borderRadius: '50%', backgroundColor: '#ef4444' }} />
            <span style={{ width: 15, height: 15, borderRadius: '50%', backgroundColor: '#facc15' }} />
            <span style={{ width: 15, height: 15, borderRadius: '50%', backgroundColor: '#22c55e' }} />
          </div>
          <span style={{ color: '#94a3b8', fontSize: 21, fontFamily: 'monospace', fontWeight: 700 }}>
            {ui.title || 'root@server:~'}
          </span>
          <span style={{ width: 45 }} />
        </div>

        <div style={{ padding: '24px 26px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          {items.map((line, idx) => {
            const visibleCount = Math.max(0, Math.min(line.length, charBudget));
            charBudget -= line.length;
            if (visibleCount === 0 && idx > 0) return null;
            const visibleText = line.slice(0, visibleCount);
            const showCursor = visibleCount < line.length && Math.floor(frame / 4) % 2 === 0;
            const isWarn = /rm -rf|passwd|drop|kill|sudo|chmod 777/i.test(line);

            return (
              <div
                key={idx}
                style={{
                  fontFamily: 'monospace',
                  fontSize: 30,
                  fontWeight: 800,
                  color: isWarn ? '#fb7185' : '#4ade80',
                  lineHeight: 1.35,
                  wordBreak: 'break-word',
                }}
              >
                <span style={{ color: '#38bdf8', marginRight: 10 }}>$</span>
                {visibleText}
                {showCursor && <span style={{ color: '#facc15' }}>▌</span>}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (ui.type === 'log') {
    return (
      <div
        style={{
          width: '100%',
          backgroundColor: 'rgba(15, 23, 42, 0.96)',
          border: '3px solid #38bdf8',
          borderRadius: 24,
          padding: '22px 24px',
          boxShadow: '0 28px 65px rgba(0, 0, 0, 0.72)',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 16,
            paddingBottom: 12,
            borderBottom: '1px solid #334155',
          }}
        >
          <span style={{ fontSize: 22, fontWeight: 900, color: '#38bdf8', fontFamily: 'monospace' }}>
            {ui.title || 'SYSTEM AUDIT LOG'}
          </span>
          <span
            style={{
              backgroundColor: 'rgba(239, 68, 68, 0.2)',
              color: '#f87171',
              padding: '4px 12px',
              borderRadius: 999,
              fontSize: 18,
              fontWeight: 800,
            }}
          >
            LIVE TRACE
          </span>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
          {items.map((token, idx) => {
            const isHighlighted = idx === activeIdx;
            const parts = token.split(':');
            const hasLabel = parts.length > 1;
            const label = hasLabel ? parts[0].trim() : `FIELD ${idx + 1}`;
            const val = hasLabel ? parts.slice(1).join(':').trim() : token;

            return (
              <div
                key={idx}
                style={{
                  flex: '1 1 44%',
                  backgroundColor: isHighlighted ? 'rgba(250, 204, 21, 0.18)' : '#090d16',
                  border: isHighlighted ? '3px solid #facc15' : '2px solid #1e293b',
                  borderRadius: 16,
                  padding: '12px 16px',
                  transform: isHighlighted ? 'scale(1.04)' : 'scale(1)',
                }}
              >
                <div
                  style={{
                    fontSize: 17,
                    fontWeight: 800,
                    color: isHighlighted ? '#facc15' : '#64748b',
                    marginBottom: 4,
                    fontFamily: 'monospace',
                  }}
                >
                  {label.toUpperCase()}
                </div>
                <div
                  style={{
                    fontSize: 26,
                    fontWeight: 900,
                    color: /failed|invalid|alert|drop|hack|palsu|bocor|panas/i.test(val)
                      ? '#fb7185'
                      : isHighlighted
                        ? '#ffffff'
                        : '#cbd5e1',
                    fontFamily: 'monospace',
                  }}
                >
                  {val}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (ui.type === 'metric') {
    const currentStep = items[activeIdx] || 'STATUS: 100%';
    const numMatch = currentStep.match(/(\d+)\s*%/);
    const pct = numMatch ? Math.min(100, Math.max(5, Number(numMatch[1]))) : 85;
    const isPositive = /aman|keamanan|perlindungan|sehat|terlindungi|hemat|cepat|sukses/i.test(
      `${ui.title || ''} ${currentStep}`
    );
    const isDanger = isPositive
      ? pct <= 35 || /rendah|lemah|rentan|mati/i.test(currentStep)
      : pct >= 70 || /tinggi|penuh|bahaya|naik|100|panas|bocor/i.test(currentStep);

    return (
      <div
        style={{
          width: '100%',
          backgroundColor: 'rgba(15, 23, 42, 0.96)',
          border: `3px solid ${isDanger ? '#ef4444' : '#10b981'}`,
          borderRadius: 24,
          padding: '24px 28px',
          boxShadow: '0 28px 65px rgba(0, 0, 0, 0.72)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <span style={{ fontSize: 23, fontWeight: 900, color: '#e2e8f0' }}>
            {ui.title || 'MONITOR SISTEM'}
          </span>
          <span
            style={{
              fontSize: 24,
              fontWeight: 900,
              color: isDanger ? '#f87171' : '#4ade80',
              fontFamily: 'monospace',
            }}
          >
            {currentStep}
          </span>
        </div>

        <div
          style={{
            width: '100%',
            height: 28,
            backgroundColor: '#090d16',
            borderRadius: 999,
            overflow: 'hidden',
            border: '2px solid #334155',
          }}
        >
          <div
            style={{
              width: `${pct}%`,
              height: '100%',
              backgroundColor: isDanger ? '#ef4444' : '#10b981',
              borderRadius: 999,
            }}
          />
        </div>
      </div>
    );
  }

  const badgeText = items[activeIdx] || ui.title || 'TERDETEKSI';
  const isSafe = /aman|beres|terlindungi|sukses|aktif|sehat/i.test(badgeText);

  return (
    <div
      style={{
        width: '100%',
        backgroundColor: 'rgba(15, 23, 42, 0.95)',
        border: `3px solid ${isSafe ? '#10b981' : '#f59e0b'}`,
        borderRadius: 24,
        padding: '24px 28px',
        textAlign: 'center',
        boxShadow: '0 28px 65px rgba(0, 0, 0, 0.72)',
      }}
    >
      {ui.title && (
        <div style={{ fontSize: 22, fontWeight: 800, color: '#94a3b8', marginBottom: 10 }}>
          {ui.title}
        </div>
      )}
      <div
        style={{
          display: 'inline-block',
          padding: '10px 30px',
          borderRadius: 16,
          border: `4px solid ${isSafe ? '#4ade80' : '#facc15'}`,
          color: isSafe ? '#4ade80' : '#facc15',
          fontSize: 38,
          fontWeight: 900,
          letterSpacing: 2,
          transform: 'rotate(-2deg)',
        }}
      >
        {badgeText.toUpperCase()}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// LABEL BENDA (stiker kecil agar penonton langsung tahu itu benda apa)
// ---------------------------------------------------------------------------
const PROP_LABELS = {
  router: 'ROUTER WI-FI', padlock: 'GEMBOK', cloud: 'CLOUD', battery: 'BATERAI', qr: 'KODE QR', key: 'KUNCI',
  magnifier: 'KACA PEMBESAR', chip: 'CHIP', shield: 'PERISAI', phone: 'PONSEL', server_rack: 'SERVER', satellite: 'SATELIT',
  usb_cable: 'KABEL USB', cctv_eye: 'CCTV', bug_bot: 'MALWARE', warning_cone: 'PERINGATAN', brain_ai: 'AI',
  keyboard: 'KEYBOARD', mouse: 'MOUSE', drone: 'DRONE', headphone: 'HEADPHONE', camera: 'KAMERA', clock: 'WAKTU',
  laptop: 'LAPTOP', moth: 'NGENGAT (BUG PERTAMA)', charger: 'CHARGER', power_bank: 'POWER BANK',
  charging_station: 'STASIUN PENGISIAN UMUM', usb_stick: 'FLASHDISK', wifi: 'SINYAL WI-FI', credit_card: 'KARTU KREDIT',
  envelope: 'EMAIL', folder: 'FILE / FOLDER', globe: 'INTERNET', database: 'DATABASE', fingerprint: 'SIDIK JARI',
  bell: 'NOTIFIKASI', trash_bin: 'TONG SAMPAH', contacts: 'DAFTAR KONTAK', money: 'UANG', speech_bubble: 'PESAN / CHAT',
  gear: 'PENGATURAN', flame: 'PANAS',
};

// Pecah teks adegan jadi potongan 2-3 kata (gaya Shorts) dan atur waktunya mengikuti ENERGI SUARA asli
function buildCaptionChunks(text) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const chunks = [];
  let cur = [];
  const flush = () => { if (cur.length) { chunks.push(cur); cur = []; } };
  for (const w of words) {
    cur.push(w);
    const len = cur.join(' ').length;
    if (/[.,!?;:…]$/.test(w) || cur.length >= 3 || len >= 20) flush();
  }
  flush();
  // gabungkan potongan 1 kata pendek ke tetangganya
  for (let i = chunks.length - 1; i > 0; i--) {
    if (chunks[i].length === 1 && chunks[i][0].length <= 4 && chunks[i - 1].length < 4) {
      chunks[i - 1] = chunks[i - 1].concat(chunks[i]);
      chunks.splice(i, 1);
    }
  }
  return chunks.map((c) => c.join(' '));
}

function chunkTimeline(chunks, startSec, endSec, fps, mouthOpen) {
  const f0 = Math.max(0, Math.floor(startSec * fps));
  const f1 = Math.max(f0 + 1, Math.floor(endSec * fps));
  const total = chunks.reduce((a, c) => a + c.length + 3, 0);
  const useLip = Array.isArray(mouthOpen) && mouthOpen.length > f1 - 1;
  let bounds = [];
  if (useLip) {
    const cum = [0];
    for (let f = f0; f < f1; f++) cum.push(cum[cum.length - 1] + 0.06 + (Number(mouthOpen[f]) || 0));
    const E = cum[cum.length - 1] || 1;
    let acc = 0;
    let f = 0;
    for (let i = 0; i < chunks.length; i++) {
      acc += chunks[i].length + 3;
      const target = (acc / total) * E;
      while (f < cum.length - 1 && cum[f] < target) f++;
      bounds.push(f0 + f);
    }
  } else {
    let acc = 0;
    for (let i = 0; i < chunks.length; i++) {
      acc += chunks[i].length + 3;
      bounds.push(Math.round(f0 + (acc / total) * (f1 - f0)));
    }
  }
  bounds[bounds.length - 1] = f1;
  return chunks.map((t, i) => ({ text: t, from: i === 0 ? f0 : bounds[i - 1], to: bounds[i] }));
}

const CaptionChunk = ({ text, highlight, frame, from }) => {
  const age = Math.max(0, frame - from);
  const pop = interpolate(age, [0, 3, 7], [0.78, 1.08, 1], { extrapolateRight: 'clamp' });
  const hl = String(highlight || '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const parts = String(text).split(' ');
  return (
    <div
      style={{
        position: 'absolute',
        bottom: 470,
        left: 40,
        right: 150,
        display: 'flex',
        justifyContent: 'center',
        zIndex: 25,
      }}
    >
      <div
        style={{
          transform: `scale(${pop})`,
          background: 'rgba(8, 14, 30, 0.82)',
          border: '3px solid rgba(56,189,248,0.55)',
          borderRadius: 26,
          padding: '14px 34px 18px',
          textAlign: 'center',
          fontSize: 78,
          fontWeight: 900,
          lineHeight: 1.12,
          textTransform: 'uppercase',
          letterSpacing: 1,
          color: '#ffffff',
          boxShadow: '0 12px 30px rgba(0,0,0,0.5)',
          WebkitTextStroke: '2px rgba(0,0,0,0.55)',
          paintOrder: 'stroke fill',
        }}
      >
        {parts.map((w, i) => {
          const key = w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
          const isHl = hl && key && (key === hl || hl.includes(key) || key.includes(hl));
          return (
            <span key={i} style={{ color: isHl ? '#facc15' : '#ffffff' }}>
              {w}
              {i < parts.length - 1 ? ' ' : ''}
            </span>
          );
        })}
      </div>
    </div>
  );
};

const PropLabelSticker = ({ prop, frame, from }) => {
  const label = PROP_LABELS[prop];
  if (!label) return null;
  const age = Math.max(0, frame - from);
  const pop = interpolate(age, [0, 5, 10], [0, 1.12, 1], { extrapolateRight: 'clamp' });
  return (
    <div style={{ position: 'absolute', left: 48, bottom: 700, zIndex: 24, transform: `scale(${pop}) rotate(-3deg)`, transformOrigin: 'left center' }}>
      <div
        style={{
          background: '#facc15',
          color: '#0f172a',
          fontSize: 38,
          fontWeight: 900,
          padding: '8px 22px',
          borderRadius: 14,
          letterSpacing: 1,
          boxShadow: '0 8px 20px rgba(0,0,0,0.45)',
        }}
      >
        {label}
      </div>
    </div>
  );
};

export const DynamicShortVideo = ({
  audioFile = 'voiceover-incognito.mp3',
  bgmFile = '',
  sfxFile = '',
  durationInSeconds = 30,
  voiceDurationSec = 0,
  topic = '',
  topicBadge = 'EDUKASI IT',
  place = 'modern_studio',
  stageMode = 'presenter_stage',
  scenes = [],
  subtitles = [],
  mouthOpen = [],
  mouthWide = [],
  mouthEmph = [],
  hookText = '',
  outroTitle = 'Simpan Video Ini Biar Gak Salah Paham Lagi!',
  outroDesc = 'Follow akun INFINITE IT untuk edukasi teknologi singkat dan mudah dipahami.',
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const safeFps = Number(fps) || 30;
  const sec = frame / safeFps;

  const safeDuration = Math.max(3, Number(durationInSeconds) || 30);
  const totalFrames = Math.round(safeDuration * safeFps);
  const explicitVoiceEnd =
    Number(voiceDurationSec) > 0
      ? Math.min(safeDuration - 0.5, Number(voiceDurationSec))
      : Math.max(3, safeDuration - 1.2);

  const resolvedBadge = (topic || topicBadge || 'EDUKASI IT').toUpperCase();

  const rawList =
    scenes.length > 0
      ? scenes
      : subtitles.length > 0
        ? subtitles
        : [{ start: 0, end: explicitVoiceEnd, action: 'intro_hook', subtitle: '' }];

  const weights = rawList.map((item) => {
    const caption = String(item.text || item.subtitle || '');
    return Math.max(12, caption.length);
  });
  const totalWeight = weights.reduce((acc, w) => acc + w, 0) || 1;

  let cursorSec = 0;
  const timeline = rawList.map((item, idx) => {
    const hasExplicitTiming = typeof item.start === 'number' && typeof item.end === 'number';
    const sliceDur = (weights[idx] / totalWeight) * explicitVoiceEnd;
    const start = hasExplicitTiming ? item.start : cursorSec;
    const end = hasExplicitTiming
      ? item.end
      : idx === rawList.length - 1
        ? explicitVoiceEnd
        : cursorSec + sliceDur;
    cursorSec = end;

    let normalizedUi = item.ui || null;
    if (normalizedUi && !Array.isArray(normalizedUi.items)) {
      if (normalizedUi.type === 'metric') {
        const rawVal = String(normalizedUi.value || '');
        const hasPercentAlready = /\d+\s*%/.test(rawVal);
        normalizedUi = {
          ...normalizedUi,
          items: [hasPercentAlready ? rawVal : `${rawVal} (${normalizedUi.percent ?? 85}%)`.trim()],
        };
      } else if (normalizedUi.detail) {
        normalizedUi = {
          ...normalizedUi,
          items: [normalizedUi.detail],
        };
      }
    }

    return {
      ...item,
      start,
      end,
      text: item.text || item.subtitle || '',
      ui: normalizedUi,
    };
  });

  const stepIndexRaw = timeline.findIndex((s) => sec >= s.start && sec < s.end);
  const stepIndex = stepIndexRaw === -1 ? timeline.length - 1 : stepIndexRaw;
  const activeStep = timeline[stepIndex];
  const prevStep = stepIndex > 0 ? timeline[stepIndex - 1] : activeStep;
  const activeSub =
    subtitles.find((s) => typeof s.start === 'number' && sec >= s.start && sec < s.end) || activeStep;

  const stepStart = Number(activeStep?.start) || 0;
  const stepEnd = Number(activeStep?.end) || explicitVoiceEnd;
  const sceneDur = Math.max(0.25, stepEnd - stepStart);
  const sceneProgress = Math.min(1, Math.max(0, (sec - stepStart) / sceneDur));

  const lastTimelineEnd = timeline[timeline.length - 1]?.end || explicitVoiceEnd;
  const voiceEndSec = Math.min(safeDuration, lastTimelineEnd);

  const isOutro = sec >= voiceEndSec;
  const hasInteractiveUI = !isOutro && activeStep && activeStep.ui && activeStep.ui.type;
  const sceneElapsedFrames = Math.max(0, Math.floor((sec - stepStart) * safeFps)) || 0;

  const targetDim = isOutro ? 0.45 : hasInteractiveUI ? 0.30 : 0.0;
  const dimSpring = spring({
    frame: sceneElapsedFrames,
    fps: safeFps,
    config: { damping: 22, stiffness: 110 },
  });
  const bgDimOpacity = targetDim * dimSpring;

  const hudPop = spring({
    frame: sceneElapsedFrames,
    fps: safeFps,
    config: { damping: 20, stiffness: 130 },
  });

  const outroElapsedFrames = Math.max(0, Math.floor((sec - voiceEndSec) * safeFps)) || 0;
  const outroPop = spring({
    frame: outroElapsedFrames,
    fps: safeFps,
    config: { damping: 18, stiffness: 140 },
  });

  const hookPop = spring({ frame, fps: safeFps, config: { damping: 12, stiffness: 160 } });
  const hookFade = interpolate(sec, [1.9, 2.45], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const showHook = Boolean(hookText) && sec < 2.45;

  const bgmFadeOutStart = Math.max(16, totalFrames - Math.round(1.5 * safeFps));
  const bgmVolume = (f) =>
    interpolate(f, [0, 15, bgmFadeOutStart, Math.max(bgmFadeOutStart + 1, totalFrames)], [0, 0.11, 0.11, 0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });

  return (
    <AbsoluteFill style={{ backgroundColor: '#94a3b8', fontFamily: 'sans-serif' }}>
      {audioFile && <Audio src={staticFile(audioFile)} />}
      {bgmFile && <Audio src={staticFile(bgmFile)} volume={bgmVolume} loop />}

      {sfxFile &&
        [...timeline.slice(1).map((s) => s.start), voiceEndSec]
          .filter((t) => t > 0.2 && t < safeDuration)
          .map((triggerSec, idx) => (
            <Sequence
              key={`sfx-${idx}`}
              from={Math.max(0, Math.round(triggerSec * safeFps))}
              durationInFrames={Math.max(1, Math.round(0.35 * safeFps))}
            >
              <Audio src={staticFile(sfxFile)} volume={0.16} />
            </Sequence>
          ))}

      <AbsoluteFill
        style={{
          filter: isOutro ? 'blur(7px) brightness(0.78)' : hasInteractiveUI ? 'brightness(0.82)' : 'none',
        }}
      >
        <StoryWorld3D
          sec={sec}
          voiceEndSec={voiceEndSec}
          mouthOpen={mouthOpen}
          mouthWide={mouthWide}
          mouthEmph={mouthEmph}
          isOutro={isOutro}
          place={place}
          stageMode={stageMode}
          activeStep={activeStep}
          prevStep={prevStep}
          sceneProgress={sceneProgress}
        />
      </AbsoluteFill>

      {bgDimOpacity > 0.01 && (
        <AbsoluteFill
          style={{
            backgroundColor: `rgba(9, 13, 22, ${bgDimOpacity.toFixed(2)})`,
            zIndex: 10,
          }}
        />
      )}

      {/* Header Branding & Topic Badge */}
      <div
        style={{
          position: 'absolute',
          top: 68,
          left: 0,
          right: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 10,
          zIndex: 20,
        }}
      >
        <div
          style={{
            backgroundColor: '#0f172a',
            border: '2px solid #38bdf8',
            color: '#ffffff',
            padding: '10px 30px',
            borderRadius: 999,
            fontSize: 34,
            fontWeight: 900,
            letterSpacing: 1.5,
            boxShadow: '0 8px 24px rgba(2, 132, 199, 0.35)',
          }}
        >
          INFINITE <span style={{ color: '#38bdf8' }}>IT</span>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <div
            style={{
              backgroundColor: '#ef4444',
              color: '#ffffff',
              padding: '4px 18px',
              borderRadius: 999,
              fontSize: 20,
              fontWeight: 800,
              letterSpacing: 1,
            }}
          >
            {resolvedBadge}
          </div>

          {!isOutro && activeStep && activeStep.timeBadge && (
            <div
              style={{
                backgroundColor: '#facc15',
                color: '#0f172a',
                padding: '4px 18px',
                borderRadius: 999,
                fontSize: 20,
                fontWeight: 900,
                letterSpacing: 0.8,
              }}
            >
              ⏱ {activeStep.timeBadge.toUpperCase()}
            </div>
          )}
        </div>
      </div>

      {/* Banner Hook di area atas agar tidak menutupi maskot atau bertumpuk dengan subtitle */}
      {showHook && (
        <div
          style={{
            position: 'absolute',
            top: 235,
            left: 50,
            right: 50,
            zIndex: 30,
            display: 'flex',
            justifyContent: 'center',
            opacity: hookFade,
            transform: `scale(${0.65 + hookPop * 0.35}) rotate(${(1 - hookPop) * -3}deg)`,
          }}
        >
          <div
            style={{
              backgroundColor: '#facc15',
              color: '#0f172a',
              padding: '20px 32px',
              borderRadius: 24,
              fontSize: 58,
              fontWeight: 900,
              lineHeight: 1.12,
              textAlign: 'center',
              border: '5px solid #0f172a',
              boxShadow: '0 18px 50px rgba(0, 0, 0, 0.55)',
            }}
          >
            {String(hookText).toUpperCase()}
          </div>
        </div>
      )}

      {/* Kartu UI Interaktif */}
      {hasInteractiveUI && (
        <div
          style={{
            position: 'absolute',
            top: 225,
            left: 52,
            right: 52,
            transform: `translateY(${interpolate(hudPop, [0, 1], [18, 0])}px) scale(${0.95 + hudPop * 0.05})`,
            opacity: hudPop,
            zIndex: 19,
          }}
        >
          <InteractiveCardOverlay ui={activeStep.ui} progress={sceneProgress} frame={frame} />
        </div>
      )}

      {/* Kartu Penutup (Outro) */}
      {isOutro && (
        <AbsoluteFill
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '0 55px',
            zIndex: 22,
          }}
        >
          <div
            style={{
              width: '100%',
              background: 'linear-gradient(145deg, #0f172a 0%, #1e293b 100%)',
              border: '4px solid #38bdf8',
              borderRadius: 32,
              padding: '42px 36px',
              boxShadow: '0 30px 70px rgba(0, 0, 0, 0.65)',
              transform: `scale(${0.9 + outroPop * 0.1})`,
              opacity: outroPop,
              textAlign: 'center',
            }}
          >
            <div
              style={{
                display: 'inline-block',
                backgroundColor: 'rgba(56, 189, 248, 0.18)',
                border: '2px solid #38bdf8',
                color: '#38bdf8',
                padding: '8px 22px',
                borderRadius: 999,
                fontSize: 24,
                fontWeight: 800,
                marginBottom: 22,
              }}
            >
              ⚡ RINGKASAN SINGKAT
            </div>
            <div style={{ fontSize: 38, fontWeight: 900, color: '#ffffff', lineHeight: 1.3, marginBottom: 20 }}>
              {outroTitle}
            </div>
            <div style={{ fontSize: 25, color: '#cbd5e1', lineHeight: 1.5, marginBottom: 32 }}>
              {outroDesc}
            </div>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 18 }}>
              <div
                style={{
                  backgroundColor: '#facc15',
                  color: '#0f172a',
                  padding: '16px 32px',
                  borderRadius: 18,
                  fontSize: 28,
                  fontWeight: 900,
                  transform: `scale(${1 + Math.sin(frame / 4) * 0.04})`,
                }}
              >
                🔖 SAVE VIDEO
              </div>
              <div
                style={{
                  backgroundColor: '#2563eb',
                  color: '#ffffff',
                  padding: '16px 28px',
                  borderRadius: 18,
                  fontSize: 28,
                  fontWeight: 800,
                }}
              >
                + FOLLOW
              </div>
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* Label benda + subtitle pendek (2-3 kata) yang ikut ritme suara */}
      {!isOutro && activeStep && (() => {
        const sStart = Number(activeStep.start) || 0;
        const sEnd = Number(activeStep.end) || sStart + 3;
        const chunks = buildCaptionChunks(activeStep.text);
        const tl = chunkTimeline(chunks, sStart, sEnd, safeFps, mouthOpen);
        const cur = tl.find((c) => frame >= c.from && frame < c.to) || tl[tl.length - 1];
        const propName = activeStep.action === 'shield_protect' ? 'shield' : activeStep.prop;
        return (
          <>
            {propName &&
              !['intro_hook', 'outro_cta', 'hacker_spy'].includes(activeStep.action) &&
              (activeStep.stage || stageMode) !== 'smartphone_giant' && (
              <PropLabelSticker prop={propName} frame={frame} from={Math.round(sStart * safeFps)} />
            )}
            {cur && <CaptionChunk text={cur.text} highlight={activeStep.highlight} frame={frame} from={cur.from} />}
          </>
        );
      })()}
    </AbsoluteFill>
  );
};
