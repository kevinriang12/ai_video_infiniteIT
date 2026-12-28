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
  think: { l: [-0.22, 0.12, -0.4, 0], r: [-2.05, -0.05, -2.15, 0.4], head: [0.05, 0.22, 0.12], expr: 'confused' },
  cheer: { l: [-2.6, -0.35, -0.25, 0], r: [-2.6, 0.35, -0.25, 0], head: [-0.08, 0, 0], expr: 'proud' },
  present: { l: [-0.35, -0.9, -0.3, 0], r: [-0.35, 0.9, -0.3, 0], head: [0, 0, 0], expr: 'talk' },
  shocked_alert: { l: [-0.95, 0.28, -0.82, 0], r: [-0.95, -0.28, -0.82, 0], head: [-0.05, 0, 0], expr: 'shock' },
  thumbs_up: { l: [0.0, -0.62, -0.2, 1.5], r: [-0.72, 0.3, -1.35, 0], head: [0, -0.12, 0.06], expr: 'proud', rThumb: true },
  wave: { l: [-0.18, 0.14, -0.32, 0], r: [-2.0, -0.2, -0.45, 0.1], head: [0, -0.1, 0.05], expr: 'happy' },
  sad: { l: [0.05, 0.1, -0.1, 0], r: [0.05, -0.1, -0.1, 0], head: [0.38, 0, 0], expr: 'sad' },
  angry: { l: [-0.8, 0.2, -1.55, 0], r: [-0.8, -0.2, -1.55, 0], head: [0.1, 0, 0], expr: 'angry' },
  panic: { l: [-2.1, -0.8, -0.9, 0], r: [-2.1, 0.8, -0.9, 0], head: [-0.1, 0, 0], expr: 'scared' },
  hands_hips: { l: [-0.2, 0.75, -0.2, 0.0], r: [-0.2, -0.75, -0.2, 0.0], head: [0, 0, 0], expr: 'proud' },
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

// ---------------------------------------------------------------------------
// KARAKTER PARAMETRIK: tampilan (look), ekspresi emosi, topi/rambut/aksesori
// ---------------------------------------------------------------------------
const DEFAULT_LOOK = {
  skin: '#f0b48c', skinShade: '#e19f78', top: '#2a4a9c', topDark: '#1e3770', hair: '#0b0b10', pants: '#14213d',
  hairStyle: 'curly', hat: null, hatColor: '#111827', glasses: false, shades: false, facial: null, hoodie: true,
  dress: null, apron: null, tie: null, lanyard: null, stripe: null, collar: null, brow: null, headScale: 1, bodyScale: 1,
};

function shadeHex(hex, k) {
  const h = String(hex || '#888888').replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  const r = Math.max(0, Math.min(255, Math.round(((n >> 16) & 255) * k)));
  const g = Math.max(0, Math.min(255, Math.round(((n >> 8) & 255) * k)));
  const b = Math.max(0, Math.min(255, Math.round((n & 255) * k)));
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

// emosi (kata dari cerita) -> ekspresi wajah
const EMO_EXPR = {
  netral: 'talk', biasa: 'talk', senang: 'happy', gembira: 'happy', bangga: 'proud', kaget: 'shock', terkejut: 'shock',
  takut: 'scared', panik: 'scared', marah: 'angry', kesal: 'angry', sedih: 'sad', nangis: 'sad', bingung: 'confused',
  curiga: 'confused', khawatir: 'worried', cemas: 'worried', licik: 'evil', jahat: 'evil', cinta: 'happy', ide: 'happy',
  semangat: 'happy', lega: 'happy', kaya: 'happy',
};
const EMO_EMOTE = {
  kaget: 'alert', terkejut: 'alert', takut: 'sweat', panik: 'sweat', marah: 'anger', kesal: 'anger', sedih: 'sad',
  nangis: 'sad', bingung: 'question', curiga: 'question', khawatir: 'sweat', cemas: 'sweat', cinta: 'heart', ide: 'idea',
  senang: 'sparkle', gembira: 'sparkle', semangat: 'sparkle', kaya: 'coin', bangga: 'sparkle', lega: 'sparkle',
};
const BROWS = {
  shock: { y: 0.17, a: -0.15 }, scared: { y: 0.19, a: -0.4 }, angry: { y: 0.095, a: 0.5 }, sad: { y: 0.135, a: -0.42 },
  worried: { y: 0.15, a: -0.32 }, happy: { y: 0.16, a: 0.0 }, proud: { y: 0.15, a: 0.05 }, evil: { y: 0.1, a: 0.4 },
};

const HeadGear = ({ lk, hairBounce = 0, HAIRC, TOPD }) => {
  const hs = lk.hairStyle;
  const hat = lk.hat;
  const hatC = lk.hatColor || '#111827';
  const clump = (arr) =>
    arr.map(([hx, hy, hz, hr], idx) => (
      <mesh key={idx} position={[hx, hy, hz]} scale={[1, 0.95 + (idx % 3) * 0.04, 1]}>
        <sphereGeometry args={[hr, 14, 14]} />
        <meshStandardMaterial color={HAIRC} roughness={0.7} />
      </mesh>
    ));
  const SHORT_IDX = [0, 1, 2, 3, 4, 7, 8, 9, 10];
  const shortSet = SHORT_IDX.map((i) => HAIR_CLUMPS[i]);
  const hasHairTop = hs !== 'bald' && hs !== 'tufts';
  return (
    <group>
      <group position={[0, hairBounce, 0]}>
        {hs === 'curly' && (
          <>
            {clump(HAIR_CLUMPS)}
            {[-0.2, -0.07, 0.08, 0.21].map((fx, idx) => (
              <mesh key={`f${idx}`} position={[fx, 0.3 - (idx % 2) * 0.02, 0.33 - Math.abs(fx) * 0.35]}>
                <sphereGeometry args={[0.1 + (idx % 2) * 0.02, 12, 12]} />
                <meshStandardMaterial color={HAIRC} roughness={0.7} />
              </mesh>
            ))}
          </>
        )}
        {(hs === 'short' || hs === 'long' || hs === 'bun' || hs === 'pony') && (
          <>
            <mesh position={[0, 0.02, -0.03]} rotation={[-0.5, 0, 0]}>
              <sphereGeometry args={[0.5, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
              <meshStandardMaterial color={HAIRC} roughness={0.7} />
            </mesh>
            <mesh position={[0, 0.1, -0.1]} scale={[1.0, 0.95, 0.9]}>
              <sphereGeometry args={[0.47, 20, 16]} />
              <meshStandardMaterial color={HAIRC} roughness={0.7} />
            </mesh>
            {[[-0.2, 0.46, 0.06], [0.0, 0.52, 0.02], [0.2, 0.46, 0.06], [-0.1, 0.5, -0.16], [0.13, 0.5, -0.14], [-0.34, 0.3, 0.0], [0.34, 0.3, 0.0]].map(([tx, ty, tz], idx) => (
              <mesh key={`tt${idx}`} position={[tx, ty, tz]} scale={[1, 0.75, 1]} rotation={[0, 0, (idx - 3) * 0.12]}>
                <sphereGeometry args={[0.12 + (idx % 2) * 0.02, 10, 10]} />
                <meshStandardMaterial color={shadeHex(HAIRC, 1 + (idx % 3) * 0.12)} roughness={0.75} />
              </mesh>
            ))}
            {[-1, 1].map((sd) => (
              <mesh key={`sb${sd}`} position={[sd * 0.43, -0.04, 0.08]} scale={[0.5, 1.4, 0.8]}>
                <sphereGeometry args={[0.07, 8, 8]} />
                <meshStandardMaterial color={HAIRC} roughness={0.8} />
              </mesh>
            ))}
            {[-0.2, -0.07, 0.08, 0.2].map((fx, idx) => (
              <mesh key={`sf${idx}`} position={[fx, 0.3 - (idx % 2) * 0.015, 0.31 - Math.abs(fx) * 0.35]} scale={[1.1, 0.7, 0.8]}>
                <sphereGeometry args={[0.1, 12, 12]} />
                <meshStandardMaterial color={HAIRC} roughness={0.7} />
              </mesh>
            ))}
          </>
        )}
        {hs === 'long' && (
          <>
            <mesh position={[0, -0.22, -0.28]} scale={[1.0, 1.55, 0.55]}>
              <sphereGeometry args={[0.44, 18, 18]} />
              <meshStandardMaterial color={HAIRC} roughness={0.7} />
            </mesh>
            {[-1, 1].map((sd) => (
              <mesh key={`ls${sd}`} position={[sd * 0.4, -0.15, -0.02]} scale={[0.45, 1.5, 0.7]}>
                <sphereGeometry args={[0.2, 14, 14]} />
                <meshStandardMaterial color={HAIRC} roughness={0.7} />
              </mesh>
            ))}
          </>
        )}
        {hs === 'bun' && (
          <>
            <mesh position={[0, 0.56, -0.12]}>
              <sphereGeometry args={[0.17, 14, 14]} />
              <meshStandardMaterial color={HAIRC} roughness={0.7} />
            </mesh>
            <mesh position={[0, 0.46, -0.1]} scale={[1.4, 0.4, 1.4]}>
              <sphereGeometry args={[0.12, 12, 12]} />
              <meshStandardMaterial color={HAIRC} roughness={0.7} />
            </mesh>
          </>
        )}
        {hs === 'pony' && (
          <>
            <mesh position={[0, 0.02, -0.5]} scale={[0.7, 1.6, 0.7]}>
              <sphereGeometry args={[0.15, 12, 12]} />
              <meshStandardMaterial color={HAIRC} roughness={0.7} />
            </mesh>
            <mesh position={[0, 0.34, -0.38]}>
              <sphereGeometry args={[0.1, 10, 10]} />
              <meshStandardMaterial color="#ef4444" />
            </mesh>
          </>
        )}
        {hs === 'tufts' &&
          [-1, 1].map((sd) => (
            <mesh key={`tf${sd}`} position={[sd * 0.4, 0.06, -0.1]} scale={[0.8, 1.2, 1]}>
              <sphereGeometry args={[0.12, 12, 12]} />
              <meshStandardMaterial color={HAIRC} roughness={0.8} />
            </mesh>
          ))}
      </group>

      {/* Topi / penutup kepala */}
      {hat === 'cap' && (
        <group position={[0, hairBounce * 0.5, 0]}>
          <mesh position={[0, 0.17, -0.03]} rotation={[-0.2, 0, 0]}>
            <sphereGeometry args={[0.49, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.45]} />
            <meshStandardMaterial color={hatC} roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.27, 0.46]} rotation={[0.15, 0, 0]} scale={[1, 0.12, 0.6]}>
            <cylinderGeometry args={[0.3, 0.3, 0.3, 24]} />
            <meshStandardMaterial color={hatC} roughness={0.6} />
          </mesh>
        </group>
      )}
      {hat === 'helmet' && (
        <group>
          <mesh position={[0, 0.14, -0.04]} rotation={[-0.25, 0, 0]}>
            <sphereGeometry args={[0.52, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
            <meshStandardMaterial color={hatC} roughness={0.3} metalness={0.2} />
          </mesh>
          <mesh position={[0, 0.3, 0.46]} scale={[1, 0.2, 0.4]}>
            <cylinderGeometry args={[0.28, 0.28, 0.3, 20]} />
            <meshStandardMaterial color="#0f172a" roughness={0.2} metalness={0.5} />
          </mesh>
        </group>
      )}
      {hat === 'hood' && (
        <group>
          <mesh position={[0, 0.0, -0.06]} rotation={[-0.5, 0, 0]}>
            <sphereGeometry args={[0.53, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.6]} />
            <meshStandardMaterial color={hatC} roughness={0.85} side={2} />
          </mesh>
          <mesh position={[0, -0.12, -0.22]} scale={[1.0, 1.0, 0.75]}>
            <sphereGeometry args={[0.5, 22, 18]} />
            <meshStandardMaterial color={hatC} roughness={0.85} />
          </mesh>
        </group>
      )}
      {hat === 'peci' && (
        <group position={[0, 0.0, 0]}>
          <mesh position={[0, 0.43, -0.02]} rotation={[-0.12, 0, 0]}>
            <cylinderGeometry args={[0.27, 0.32, 0.2, 22]} />
            <meshStandardMaterial color="#111111" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.34, 0.0]} rotation={[-0.12, 0, 0]}>
            <cylinderGeometry args={[0.325, 0.33, 0.035, 22]} />
            <meshStandardMaterial color="#ca8a04" metalness={0.5} />
          </mesh>
        </group>
      )}
      {hat === 'hijab' && (
        <group>
          <mesh position={[0, 0.02, -0.12]} scale={[1.0, 1.05, 1.0]}>
            <sphereGeometry args={[0.52, 26, 22]} />
            <meshStandardMaterial color={hatC} roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.0, 0.3]}>
            <torusGeometry args={[0.37, 0.07, 12, 32]} />
            <meshStandardMaterial color={shadeHex(hatC, 0.85)} roughness={0.8} />
          </mesh>
          <mesh position={[0, -0.4, -0.02]} scale={[1.0, 0.7, 0.95]}>
            <sphereGeometry args={[0.36, 18, 14]} />
            <meshStandardMaterial color={hatC} roughness={0.8} />
          </mesh>
        </group>
      )}

      {/* Aksesori wajah */}
      {lk.glasses && (
        <group position={[0, 0.04, 0.455]}>
          {[-1, 1].map((sd) => (
            <mesh key={`gl${sd}`} position={[sd * 0.16, 0, 0]}>
              <torusGeometry args={[0.105, 0.014, 8, 24]} />
              <meshStandardMaterial color="#111827" metalness={0.4} />
            </mesh>
          ))}
          <mesh position={[0, 0.01, 0]} rotation={[0, 0, Math.PI / 2]}>
            <capsuleGeometry args={[0.01, 0.1, 4, 6]} />
            <meshStandardMaterial color="#111827" />
          </mesh>
        </group>
      )}
      {lk.shades && (
        <group position={[0, 0.04, 0.455]}>
          {[-1, 1].map((sd) => (
            <group key={`sh${sd}`} position={[sd * 0.16, 0, 0]}>
              <mesh rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.8]}>
                <cylinderGeometry args={[0.115, 0.115, 0.03, 20]} />
                <meshStandardMaterial color="#020617" metalness={0.6} roughness={0.2} />
              </mesh>
              <mesh position={[0.03, 0.03, 0.02]}>
                <sphereGeometry args={[0.014, 8, 8]} />
                <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={1} />
              </mesh>
            </group>
          ))}
          <mesh position={[0, 0.01, 0]} rotation={[0, 0, Math.PI / 2]}>
            <capsuleGeometry args={[0.012, 0.1, 4, 6]} />
            <meshStandardMaterial color="#020617" />
          </mesh>
        </group>
      )}
      {lk.facial === 'mustache' && (
        <group position={[0, -0.115, 0.435]}>
          {[-1, 1].map((sd) => (
            <mesh key={`mu${sd}`} position={[sd * 0.055, 0, 0]} rotation={[0, 0, Math.PI / 2 + sd * 0.25]}>
              <capsuleGeometry args={[0.022, 0.08, 4, 8]} />
              <meshStandardMaterial color={HAIRC} />
            </mesh>
          ))}
        </group>
      )}
      {lk.facial === 'beard' && (
        <mesh position={[0, -0.3, 0.18]} scale={[0.95, 0.55, 0.75]}>
          <sphereGeometry args={[0.32, 18, 18]} />
          <meshStandardMaterial color={HAIRC} roughness={0.85} />
        </mesh>
      )}
    </group>
  );
};

// Sifat tiap karakter memengaruhi tempo napas/goyang, besar gerak tangan, energi bicara, getar gugup, dan kemiringan kepala.
const TRAIT_DIALS = {
  ceria: { tempo: 1.4, amp: 1.3, talk: 1.2, jitter: 0, tilt: -0.04 },
  panikan: { tempo: 1.8, amp: 1.8, talk: 1.25, jitter: 0.035, tilt: 0 },
  kritis: { tempo: 1.0, amp: 0.7, talk: 0.95, jitter: 0, tilt: 0.09 },
  skeptis: { tempo: 0.9, amp: 0.6, talk: 0.85, jitter: 0, tilt: 0.15 },
  santai: { tempo: 0.6, amp: 1.2, talk: 0.8, jitter: 0, tilt: -0.05 },
  tegas: { tempo: 0.85, amp: 0.45, talk: 1.1, jitter: 0, tilt: 0 },
  cerewet: { tempo: 1.25, amp: 1.3, talk: 1.6, jitter: 0.01, tilt: -0.03 },
  sabar: { tempo: 0.6, amp: 0.8, talk: 0.8, jitter: 0, tilt: 0.05 },
  polos: { tempo: 1.0, amp: 1.0, talk: 1.0, jitter: 0, tilt: 0.07 },
  licik: { tempo: 0.8, amp: 0.6, talk: 0.9, jitter: 0, tilt: -0.1 },
  serius: { tempo: 0.8, amp: 0.4, talk: 0.9, jitter: 0, tilt: 0 },
  impulsif: { tempo: 1.5, amp: 1.5, talk: 1.3, jitter: 0.015, tilt: 0.03 },
};
const ROLE_TRAIT = {
  host: 'ceria', ibu: 'cerewet', ibu_hijab: 'sabar', bapak: 'tegas', kakek: 'sabar', nenek: 'polos', anak: 'ceria',
  remaja_cewek: 'ceria', remaja_cowok: 'impulsif', bos: 'tegas', karyawan: 'sabar', pedagang: 'cerewet', kurir: 'santai',
  hacker: 'licik', penipu: 'licik', polisi: 'tegas', cs: 'sabar', dewi: 'impulsif', rara: 'kritis', maya: 'serius',
  nadia: 'sabar', putri: 'santai', budi: 'polos', raka: 'panikan', bima: 'tegas', dimas: 'skeptis', eko: 'santai',
};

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
  look = null,
  emotion = null,
  bodyScale = 1,
  trait = 'ceria',
}) => {
  const TD = TRAIT_DIALS[trait] || TRAIT_DIALS.ceria;
  const fr = frame * TD.tempo; // frame berskala tempo sifat (untuk gerak idle)
  const lk = look ? { ...DEFAULT_LOOK, ...look } : DEFAULT_LOOK;
  const SK = lk.skin;
  const SKS = lk.skinShade || shadeHex(lk.skin, 0.88);
  const TOP = lk.top;
  const TOPD = lk.topDark || shadeHex(lk.top, 0.72);
  const HAIRC = lk.hair;
  const PANTS = lk.pants;
  const PB = POSES[pose] || POSES.stand_explain;
  const PA = POSES[prevPose] || PB;
  const rawT = Math.min(1, Math.max(0, poseBlend));
  const t = rawT * rawT * (3 - 2 * rawT);
  const mix = (a, b) => a + (b - a) * t;
  const mixArr = (a, b) => a.map((v, i) => mix(v, b[i]));

  const expr = EMO_EXPR[emotion] || PB.expr;
  const isShocked = pose === 'shocked_alert' || expr === 'shock' || expr === 'scared';
  const isTyping = posture === 'sitting' && pose === 'sit_typing';
  const isHoldingPhone = pose === 'hold_phone';

  const breatheY = Math.sin(fr / 12) * 0.012 * TD.amp;
  const breatheScale = 1 + Math.sin(fr / 12) * 0.012 * TD.amp;
  const jumpY = pose === 'cheer' ? (Math.sin(frame * 0.16) * 0.5 + 0.5) * 0.03 : 0;
  // squash & stretch saat berganti pose dan saat menekankan kata
  const transitionPop = Math.sin(t * Math.PI) * 0.012;
  const talkBeat = isTalking ? talkWave * 0.008 + emph * 0.012 : 0;
  const squash = 1 - transitionPop - talkBeat;
  const stretch = 1 + transitionPop * 0.6 + talkBeat * 0.5;
  const sway = Math.sin(fr / 38) * 0.025 * TD.amp;
  const weightShift = Math.sin(fr / 38) * 0.035 * TD.amp;

  const typeL = isTyping ? Math.sin(frame * 1.15) * 0.07 : 0;
  const typeR = isTyping ? Math.cos(frame * 1.15) * 0.07 : 0;
  const idleL = isTyping ? 0 : Math.sin(fr / 21) * 0.04 * TD.amp;
  const idleR = isTyping ? 0 : Math.sin(fr / 21 + 1.7) * 0.04 * TD.amp;
  const gesture = pose === 'stand_explain' || pose === 'present' ? Math.sin(frame * 0.2) * 0.06 + emph * 0.22 : 0;
  // gestur bicara dua tangan (kiri-kanan tidak sama) supaya tidak kaku saat tokoh berbicara
  const talkEnergy = isTalking ? (0.45 + Math.min(1, talkWave) * 0.55 + emph * 0.5) * TD.talk : 0;
  const allowTalkArms = !isTyping && pose !== 'wave' && pose !== 'hold_phone' && pose !== 'panic' && pose !== 'cheer';
  const tgl = allowTalkArms ? Math.sin(frame * 0.23) * 0.13 * talkEnergy : 0;
  const tgr = allowTalkArms ? Math.sin(frame * 0.23 + 2.4) * 0.15 * talkEnergy : 0;
  const tel = allowTalkArms ? -Math.abs(Math.sin(frame * 0.23 + 0.7)) * 0.25 * talkEnergy : 0;
  const ter = allowTalkArms ? -Math.abs(Math.sin(frame * 0.23 + 3.0)) * 0.3 * talkEnergy : 0;
  const waveR = pose === 'wave' ? Math.sin(frame * 0.5) * 0.5 : 0;
  const shake = (pose === 'panic' || pose === 'angry' ? Math.sin(frame * 1.7) * 0.05 : 0) + Math.sin(frame * 2.3) * TD.jitter;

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
  const headRot = [H[0] + headNod, H[1] + Math.sin(fr / 17) * 0.05, H[2] + TD.tilt + Math.sin(fr / 29) * 0.03];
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
    <group position={[position[0], position[1] + jumpY + FLOOR_Y * (1 - bodyScale), position[2]]} rotation={[0, rotationY, 0]} scale={bodyScale}>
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
                <meshStandardMaterial color={PANTS} roughness={0.75} />
              </mesh>
              <mesh position={[0, thighY, kneeZ]}>
                <sphereGeometry args={[thighR, 16, 16]} />
                <meshStandardMaterial color={PANTS} roughness={0.75} />
              </mesh>
              <mesh position={[0, shinCenterY, kneeZ]}>
                <cylinderGeometry args={[0.105, 0.092, shinHeight, 16]} />
                <meshStandardMaterial color={PANTS} roughness={0.75} />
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
                <meshStandardMaterial color={PANTS} roughness={0.75} />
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

      {lk.dress && posture === 'standing' && (
        <mesh position={[0, -1.02, 0]}>
          <cylinderGeometry args={[0.43, 0.58, 0.62, 28]} />
          <meshStandardMaterial color={lk.dress} roughness={0.8} />
        </mesh>
      )}

      <group position={[weightShift, torsoY, -0.02]} rotation={[0, 0, sway * 0.4]} scale={[stretch, squash * breatheScale, stretch]}>
        {/* Hoodie */}
        <mesh>
          <cylinderGeometry args={[0.35, 0.43, 0.84, 28]} />
          <meshStandardMaterial color={TOP} roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.0, 0.02]} scale={[1.02, 1, 1.02]}>
          <cylinderGeometry args={[0.352, 0.432, 0.06, 28]} />
          <meshStandardMaterial color={TOPD} roughness={0.8} />
        </mesh>
        {/* Tudung di belakang leher (hanya untuk hoodie) / kerah untuk kemeja */}
        {!lk.hoodie && (
          <mesh position={[0, 0.42, 0.02]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.2, 0.045, 10, 24]} />
            <meshStandardMaterial color={lk.collar || TOPD} roughness={0.8} />
          </mesh>
        )}
        {lk.hoodie && (<>
        <mesh position={[0, 0.44, -0.12]} scale={[1.1, 0.7, 0.8]}>
          <sphereGeometry args={[0.27, 18, 18]} />
          <meshStandardMaterial color={TOPD} roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.43, 0.03]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.25, 0.07, 12, 26]} />
          <meshStandardMaterial color={TOPD} roughness={0.85} />
        </mesh>
        </>)}
        {/* Tali hoodie */}
        {lk.hoodie && [-0.1, 0.1].map((tx, i) => (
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
        {lk.hoodie && (
        <mesh position={[0, -0.18, 0.4]} rotation={[-0.08, 0, 0]}>
          <boxGeometry args={[0.5, 0.2, 0.05]} />
          <meshStandardMaterial color={TOPD} roughness={0.85} />
        </mesh>
        )}
        {lk.apron && (
          <group>
            <mesh position={[0, -0.08, 0.375]} rotation={[-0.05, 0, 0]}>
              <boxGeometry args={[0.52, 0.62, 0.04]} />
              <meshStandardMaterial color={lk.apron} roughness={0.8} />
            </mesh>
            <mesh position={[0, 0.3, 0.37]}>
              <boxGeometry args={[0.2, 0.12, 0.03]} />
              <meshStandardMaterial color={lk.apron} roughness={0.8} />
            </mesh>
          </group>
        )}
        {lk.tie && (
          <group position={[0, 0.1, 0.4]}>
            <mesh position={[0, 0.2, 0]}><boxGeometry args={[0.09, 0.08, 0.04]} /><meshStandardMaterial color={lk.tie} /></mesh>
            <mesh position={[0, 0, 0.005]} rotation={[0, 0, Math.PI / 4]} scale={[0.7, 1, 0.3]}>
              <boxGeometry args={[0.14, 0.34, 0.04]} /><meshStandardMaterial color={lk.tie} />
            </mesh>
          </group>
        )}
        {lk.lanyard && (
          <group position={[0, 0.02, 0.4]}>
            <mesh position={[0, 0.22, 0]}><boxGeometry args={[0.03, 0.4, 0.02]} /><meshStandardMaterial color={lk.lanyard} /></mesh>
            <mesh position={[0, -0.02, 0.01]}><boxGeometry args={[0.13, 0.17, 0.02]} /><meshStandardMaterial color="#ffffff" /></mesh>
          </group>
        )}
        {lk.stripe && (
          <mesh position={[0, 0.02, 0]} scale={[1.03, 1, 1.03]}>
            <cylinderGeometry args={[0.37, 0.4, 0.1, 28]} />
            <meshStandardMaterial color={lk.stripe} roughness={0.7} />
          </mesh>
        )}

        {/* Lengan kiri */}
        <group position={[-0.4, 0.3, 0.06]} rotation={[lShX + typeL + idleL + tgl, 0.12, lShZ + shake + tgl * 0.4]}>
          <mesh position={[0, -0.17, 0]}>
            <capsuleGeometry args={[0.12, 0.22, 6, 14]} />
            <meshStandardMaterial color={TOP} roughness={0.8} />
          </mesh>
          <group position={[0, -0.34, 0]} rotation={[lElX - typeL * 0.6 + tel, 0, lElZ - 0.08]}>
            <mesh position={[0, -0.15, 0]}>
              <capsuleGeometry args={[0.105, 0.18, 6, 14]} />
              <meshStandardMaterial color={TOP} roughness={0.8} />
            </mesh>
            <mesh position={[0, -0.3, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.095, 0.03, 8, 16]} />
              <meshStandardMaterial color={TOPD} />
            </mesh>
            <mesh position={[0, -0.4, 0]}>
              <sphereGeometry args={[0.115, 16, 16]} />
              <meshStandardMaterial color={SK} roughness={0.5} />
            </mesh>
            {PB.lFinger && (
              <mesh position={[0, -0.54, 0]}>
                <capsuleGeometry args={[0.03, 0.12, 4, 8]} />
                <meshStandardMaterial color={SK} roughness={0.5} />
              </mesh>
            )}
          </group>
        </group>

        {/* Lengan kanan */}
        <group position={[0.4, 0.3, 0.06]} rotation={[rShX + typeR + idleR + tgr * 0.6, -0.12, rShZ + gesture + shake + tgr * 0.4]}>
          <mesh position={[0, -0.17, 0]}>
            <capsuleGeometry args={[0.12, 0.22, 6, 14]} />
            <meshStandardMaterial color={TOP} roughness={0.8} />
          </mesh>
          <group position={[0, -0.34, 0]} rotation={[rElX - typeR * 0.6 + ter, 0, rElZ + 0.08 + waveR]}>
            <mesh position={[0, -0.15, 0]}>
              <capsuleGeometry args={[0.105, 0.18, 6, 14]} />
              <meshStandardMaterial color={TOP} roughness={0.8} />
            </mesh>
            <mesh position={[0, -0.3, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.095, 0.03, 8, 16]} />
              <meshStandardMaterial color={TOPD} />
            </mesh>
            <mesh position={[0, -0.4, 0]}>
              <sphereGeometry args={[0.115, 16, 16]} />
              <meshStandardMaterial color={SK} roughness={0.5} />
            </mesh>
            {PB.rThumb && (
              <mesh position={[0, -0.42, 0.13]} rotation={[0, 0, 0]}>
                <capsuleGeometry args={[0.04, 0.1, 4, 8]} />
                <meshStandardMaterial color={SK} roughness={0.5} />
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
        <group position={[0, 0.88 + (lk.headScale - 1) * 0.2, 0.02]} rotation={headRot} scale={lk.headScale}>
          <mesh scale={[1.04, 0.97, 1]}>
            <sphereGeometry args={[0.46, 32, 32]} />
            <meshStandardMaterial color={SK} roughness={0.55} />
          </mesh>
          {/* Telinga */}
          {[-1, 1].map((sd) => (
            <mesh key={`ear${sd}`} position={[sd * 0.46, -0.02, 0]} scale={[0.5, 1, 0.8]}>
              <sphereGeometry args={[0.09, 12, 12]} />
              <meshStandardMaterial color={SKS} roughness={0.6} />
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
            <meshStandardMaterial color={SKS} />
          </mesh>

          {/* Mata */}
          {[-1, 1].map((sd) => {
            const big = expr === 'shock' || expr === 'scared' ? 1.22 : 1;
            const lid = expr === 'sad' ? 0.78 : expr === 'angry' || expr === 'evil' ? 0.82 : expr === 'worried' ? 0.9 : 1;
            const lookUp = expr === 'confused' ? 0.03 : 0;
            const lookX = sd * 0.0 + Math.sin(frame / 41) * 0.008;
            return (
              <group key={`eye${sd}`} position={[sd * 0.16, 0.04, 0.4]}>
                {(expr === 'proud' || expr === 'happy') && !(isTalking && talkWave > 0.85) ? (
                  <mesh position={[0, -0.01, 0.02]} rotation={[0, 0, 0]}>
                    <torusGeometry args={[0.06, 0.016, 8, 14, Math.PI]} />
                    <meshStandardMaterial color="#1b1b22" />
                  </mesh>
                ) : (
                  <group scale={[big, eyeScaleY * big * lid, 1]}>
                    <mesh scale={[1, 1.12, 0.55]}>
                      <sphereGeometry args={[0.085, 18, 18]} />
                      <meshStandardMaterial color="#ffffff" roughness={0.3} />
                    </mesh>
                    <mesh position={[lookX, lookUp, 0.04]} scale={[1, 1, 0.5]}>
                      <sphereGeometry args={[expr === 'shock' || expr === 'scared' ? 0.03 : expr === 'angry' ? 0.045 : 0.05, 14, 14]} />
                      <meshStandardMaterial color="#0b0b10" />
                    </mesh>
                    <mesh position={[lookX + 0.016, lookUp + 0.018, 0.062]}>
                      <sphereGeometry args={[0.014, 8, 8]} />
                      <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={0.6} />
                    </mesh>
                  </group>
                )}
                {/* Alis tebal (bentuknya mengikuti emosi) */}
                {(() => {
                  const bw = BROWS[expr] || null;
                  const by = bw ? bw.y : 0.13 + (expr === 'confused' && sd === -1 ? 0.04 : 0);
                  const ba = bw ? sd * bw.a : expr === 'confused' ? (sd === -1 ? 0.3 : -0.25) : sd * 0.08;
                  const talkLift = isTalking ? talkWave * 0.012 + emph * 0.05 : 0;
                  return (
                    <mesh position={[0, by + talkLift, 0.04]} rotation={[0, 0, Math.PI / 2 + ba]}>
                      <capsuleGeometry args={[0.018, 0.1, 4, 8]} />
                      <meshStandardMaterial color={lk.brow || '#14141a'} />
                    </mesh>
                  );
                })()}
              </group>
            );
          })}

          {/* Mulut: mengikuti volume (buka/tutup), bunyi (bulat/lebar) dan jeda dari suara asli */}
          {(() => {
            const talking = isTalking && (lipData || talkWave > 0.12);
            if (talking && lipData) {
              const o = Math.min(1, Math.max(0, talkWave));
              const w = Math.min(1, Math.max(0, mouthWide));
              const mScaleX = expr === 'happy' || expr === 'proud' ? 1.15 : expr === 'shock' || expr === 'scared' ? 0.82 : 1;
              const mY = expr === 'sad' || expr === 'angry' || expr === 'worried' ? -0.025 : expr === 'happy' || expr === 'proud' ? 0.015 : 0;
              const mTilt = expr === 'evil' ? 0.18 : expr === 'worried' || expr === 'confused' ? -0.1 : 0;
              const sx = (0.72 + w * 0.95) * (1 - o * 0.12) * mScaleX;
              const sy = (0.08 + o * 1.3) * (1 - w * 0.28) * (expr === 'shock' ? 1.18 : 1);
              const showTeeth = (o > 0.35 && w > 0.45) || (o > 0.3 && (expr === 'angry' || expr === 'happy'));
              return (
                <group position={[0, -0.2 + mY, 0.41]} rotation={[0, 0, mTilt]}>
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
            if (expr === 'angry') {
              return (
                <group position={[0, -0.23, 0.42]}>
                  <mesh scale={[1.25, 0.5, 0.4]}>
                    <sphereGeometry args={[0.07, 14, 14]} />
                    <meshStandardMaterial color="#7f1d1d" />
                  </mesh>
                  <mesh position={[0, 0.012, 0.02]} scale={[1.1, 0.22, 0.3]}>
                    <sphereGeometry args={[0.07, 12, 12]} />
                    <meshStandardMaterial color="#ffffff" />
                  </mesh>
                </group>
              );
            }
            if (expr === 'sad' || expr === 'worried') {
              return (
                <mesh position={[expr === 'worried' ? 0.015 : 0, -0.25, 0.42]} rotation={[0, 0, expr === 'worried' ? 0.18 : 0]}>
                  <torusGeometry args={[expr === 'worried' ? 0.045 : 0.06, 0.016, 8, 16, Math.PI]} />
                  <meshStandardMaterial color="#7f1d1d" />
                </mesh>
              );
            }
            if (expr === 'scared') {
              return (
                <mesh position={[0, -0.22, 0.41]} scale={[1.0 + Math.sin(frame * 0.9) * 0.12, 0.8 + Math.abs(Math.sin(frame * 0.6)) * 0.35, 0.45]}>
                  <sphereGeometry args={[0.07, 16, 16]} />
                  <meshStandardMaterial color="#7f1d1d" />
                </mesh>
              );
            }
            if (expr === 'evil') {
              return (
                <mesh position={[0.03, -0.16, 0.42]} rotation={[0, 0, Math.PI + 0.28]}>
                  <torusGeometry args={[0.075, 0.017, 8, 18, Math.PI]} />
                  <meshStandardMaterial color="#7f1d1d" />
                </mesh>
              );
            }
            if (expr === 'proud' || expr === 'happy') {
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
          {(expr === 'shock' || expr === 'scared' || expr === 'worried') && (
            <mesh position={[0.34, 0.2 - ((frame % 24) / 24) * 0.12, 0.3]} scale={[0.7, 1.2, 0.7]}>
              <sphereGeometry args={[0.035, 10, 10]} />
              <meshStandardMaterial color="#7dd3fc" emissive="#38bdf8" emissiveIntensity={0.5} />
            </mesh>
          )}
          {expr === 'sad' && [-1, 1].map((sd) => (
            <mesh key={`tear${sd}`} position={[sd * 0.17, -0.06 - ((frame + (sd > 0 ? 9 : 0)) % 28) / 28 * 0.2, 0.42]} scale={[0.7, 1.3, 0.7]}>
              <sphereGeometry args={[0.03, 10, 10]} />
              <meshStandardMaterial color="#7dd3fc" emissive="#38bdf8" emissiveIntensity={0.5} />
            </mesh>
          ))}


          {/* Rambut, topi, aksesori (bergantung pada karakter) */}
          <HeadGear lk={lk} hairBounce={hairBounce} HAIRC={HAIRC} TOPD={TOPD} />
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

// ===========================================================================
// MODE CERITA: BANYAK KARAKTER + BANYAK LOKASI + EMOTE
// ===========================================================================
const CAST_LOOKS = {
  host: { ...DEFAULT_LOOK },
  ibu: { skin: '#e8b08a', top: '#ec4899', dress: '#db2777', hairStyle: 'bun', hair: '#1f1410', hoodie: false, pants: '#7c2d12' },
  ibu_hijab: { skin: '#eeb892', top: '#a78bfa', dress: '#7c3aed', hairStyle: 'short', hat: 'hijab', hatColor: '#6d28d9', hoodie: false },
  bapak: { skin: '#d9a074', top: '#b08d57', hairStyle: 'short', hair: '#111111', facial: 'mustache', hoodie: false, pants: '#1e293b' },
  kakek: { skin: '#e0b08a', top: '#92400e', hairStyle: 'tufts', hair: '#e5e7eb', glasses: true, hat: 'peci', facial: 'beard', hoodie: false, pants: '#3f3f46' },
  nenek: { skin: '#e5b793', top: '#16a34a', dress: '#15803d', hairStyle: 'bun', hair: '#e5e7eb', glasses: true, hoodie: false },
  anak: { skin: '#f2b78f', top: '#facc15', hairStyle: 'short', hair: '#1f1410', hoodie: false, pants: '#2563eb', headScale: 1.28, bodyScale: 0.74 },
  remaja_cewek: { skin: '#f0b48c', top: '#14b8a6', hairStyle: 'long', hair: '#3b1d0e', hoodie: true, pants: '#1e3a8a' },
  remaja_cowok: { skin: '#e8a97e', top: '#f97316', hairStyle: 'short', hair: '#0b0b10', hat: 'cap', hatColor: '#ef4444', hoodie: true, pants: '#1f2937' },
  bos: { skin: '#e0b08a', top: '#111827', tie: '#dc2626', collar: '#f8fafc', hairStyle: 'short', hair: '#222222', glasses: true, hoodie: false, pants: '#111827', bodyScale: 1.05 },
  karyawan: { skin: '#d9a074', top: '#e5e7eb', tie: '#2563eb', lanyard: '#f59e0b', collar: '#ffffff', hairStyle: 'short', hair: '#0b0b10', hoodie: false, pants: '#334155' },
  pedagang: { skin: '#cf9a6c', top: '#fef3c7', apron: '#dc2626', hat: 'cap', hatColor: '#16a34a', hairStyle: 'short', facial: 'mustache', hair: '#111111', hoodie: false, pants: '#374151' },
  kurir: { skin: '#d9a074', top: '#16a34a', stripe: '#f8fafc', hat: 'helmet', hatColor: '#16a34a', hairStyle: 'short', hoodie: false, pants: '#1f2937' },
  hacker: { skin: '#c9a98e', top: '#111827', topDark: '#030712', hat: 'hood', hatColor: '#0f172a', shades: true, hairStyle: 'bald', hoodie: true, pants: '#0f172a', brow: '#020617' },
  penipu: { skin: '#cf9a6c', top: '#1f2937', hat: 'cap', hatColor: '#1f2937', shades: true, facial: 'mustache', hairStyle: 'short', hair: '#0b0b10', hoodie: false, pants: '#111827', tie: '#facc15', collar: '#e5e7eb' },
  polisi: { skin: '#d9a074', top: '#1e3a8a', hat: 'cap', hatColor: '#1e3a8a', stripe: '#facc15', facial: 'mustache', hairStyle: 'short', hair: '#111111', hoodie: false, pants: '#172554' },
  cs: { skin: '#f0b48c', top: '#0ea5e9', collar: '#f8fafc', lanyard: '#0369a1', hairStyle: 'bun', hair: '#78350f', hoodie: false, pants: '#0f172a' },
  // ---- 10 karakter tambahan (5 cewek, 5 cowok) ----
  dewi: { skin: '#f2b78f', top: '#f8fafc', hairStyle: 'pony', hair: '#7c2d12', hoodie: true, pants: '#be185d' },
  rara: { skin: '#f0b48c', top: '#84cc16', dress: '#65a30d', hairStyle: 'long', hair: '#0b0b10', glasses: true, hoodie: false, pants: '#1f2937' },
  maya: { skin: '#e8b08a', top: '#4338ca', collar: '#f8fafc', lanyard: '#f59e0b', hairStyle: 'bun', hair: '#1f1410', glasses: true, hoodie: false, pants: '#1e1b4b' },
  nadia: { skin: '#eeb892', top: '#be185d', hat: 'hijab', hatColor: '#fef3c7', glasses: true, hairStyle: 'short', hoodie: false, pants: '#334155' },
  putri: { skin: '#c68c64', top: '#8b5cf6', hat: 'cap', hatColor: '#facc15', hairStyle: 'pony', hair: '#92400e', hoodie: true, pants: '#111827' },
  budi: { skin: '#cf9a6c', top: '#16a34a', hairStyle: 'bald', facial: 'beard', hair: '#1f1410', hoodie: false, pants: '#1f2937', bodyScale: 1.04 },
  raka: { skin: '#f0b48c', top: '#7f1d1d', hairStyle: 'tufts', hair: '#0b0b10', hoodie: true, pants: '#0f172a' },
  bima: { skin: '#b9855c', top: '#f8fafc', stripe: '#ef4444', hairStyle: 'short', hair: '#111111', facial: 'mustache', hoodie: false, pants: '#374151', bodyScale: 1.1 },
  dimas: { skin: '#f2b78f', top: '#a16207', collar: '#ffffff', lanyard: '#22c55e', hairStyle: 'tufts', hair: '#4a2c17', glasses: true, hoodie: false, pants: '#27272a' },
  eko: { skin: '#d9a074', top: '#7c2d12', collar: '#fde68a', hat: 'peci', hatColor: '#111827', facial: 'mustache', hairStyle: 'short', hair: '#111111', hoodie: false, pants: '#44403c' },
};
const CAST_ROLE_IDS = Object.keys(CAST_LOOKS);
const SLOT_X = { L: -0.98, CL: -0.66, C: 0, CR: 0.66, R: 0.98 };

function normalizeCast(rawCast) {
  const list = Array.isArray(rawCast) ? rawCast.slice(0, 4) : [];
  const out = [];
  const n = list.length;
  const auto = n === 1 ? ['C'] : n === 2 ? ['CL', 'CR'] : n === 3 ? ['L', 'C', 'R'] : ['L', 'CL', 'CR', 'R'];
  list.forEach((c, i) => {
    const role = CAST_LOOKS[c?.role] ? c.role : 'host';
    const slot = SLOT_X[c?.slot] !== undefined ? c.slot : auto[i] || 'C';
    // pose yang melebarkan lengan diganti saat ramai, supaya tangan tidak menembus tokoh di sebelahnya
    let pose = POSES[c?.pose] ? c.pose : 'stand_explain';
    if (n >= 2 && pose === 'present') pose = 'stand_explain';
    if (n >= 3 && pose === 'panic') pose = 'shocked_alert';
    out.push({
      role,
      slot,
      x: SLOT_X[slot] * (n >= 3 ? 0.93 : 1),
      pose,
      emotion: c?.emotion ? String(c.emotion).toLowerCase() : null,
      emote: c?.emote ? String(c.emote).toLowerCase() : null,
    });
  });
  return out;
}

// ---- Emote melayang di atas kepala (tanda seru, tanda tanya, hati, bohlam, dst.) ----
const Emote = ({ type, frame, age }) => {
  const pop = Math.min(1, age / 7);
  const s = (0.3 + 0.7 * pop) * (1 + Math.sin(age * 0.5) * 0.04 * (1 - pop) + 0.0);
  const bob = Math.sin(frame / 7) * 0.05;
  const mat = (c, ei = 0.7) => <meshStandardMaterial color={c} emissive={c} emissiveIntensity={ei} />;
  let body = null;
  if (type === 'alert') {
    body = (
      <>
        <mesh position={[0, 0.12, 0]}><boxGeometry args={[0.13, 0.42, 0.08]} />{mat('#ef4444')}</mesh>
        <mesh position={[0, -0.16, 0]}><sphereGeometry args={[0.075, 12, 12]} />{mat('#ef4444')}</mesh>
      </>
    );
  } else if (type === 'question') {
    body = (
      <>
        <mesh position={[0, 0.14, 0]} rotation={[0, 0, -0.5]}><torusGeometry args={[0.13, 0.04, 8, 20, Math.PI * 1.45]} />{mat('#38bdf8')}</mesh>
        <mesh position={[0.02, -0.06, 0]}><boxGeometry args={[0.06, 0.09, 0.06]} />{mat('#38bdf8')}</mesh>
        <mesh position={[0.02, -0.2, 0]}><sphereGeometry args={[0.05, 10, 10]} />{mat('#38bdf8')}</mesh>
      </>
    );
  } else if (type === 'sweat') {
    body = (
      <>
        {[[-0.18, 0.1, 0.09], [0.16, 0.0, 0.07]].map(([x, y, r], i) => (
          <mesh key={i} position={[x, y - ((age + i * 10) % 24) * 0.006, 0]} scale={[0.75, 1.3, 0.75]}><sphereGeometry args={[r, 10, 10]} />{mat('#7dd3fc', 0.5)}</mesh>
        ))}
      </>
    );
  } else if (type === 'anger') {
    const pulse = 1 + Math.sin(frame * 0.8) * 0.12;
    body = (
      <group scale={pulse}>
        {[-1, 1].map((sd) => (
          <group key={sd}>
            <mesh position={[sd * 0.05, 0, 0]} rotation={[0, 0, 0.0]}><boxGeometry args={[0.05, 0.3, 0.05]} />{mat('#ef4444')}</mesh>
          </group>
        ))}
        {[-1, 1].map((sd) => (
          <mesh key={`h${sd}`} position={[0, sd * 0.05, 0]}><boxGeometry args={[0.3, 0.05, 0.05]} />{mat('#ef4444')}</mesh>
        ))}
      </group>
    );
  } else if (type === 'heart') {
    body = (
      <group scale={1 + Math.sin(frame * 0.4) * 0.1}>
        {[-1, 1].map((sd) => (
          <mesh key={sd} position={[sd * 0.085, 0.06, 0]}><sphereGeometry args={[0.1, 14, 14]} />{mat('#fb7185')}</mesh>
        ))}
        <mesh position={[0, -0.07, 0]} rotation={[0, 0, Math.PI]}><coneGeometry args={[0.19, 0.24, 14]} />{mat('#fb7185')}</mesh>
      </group>
    );
  } else if (type === 'sparkle') {
    body = (
      <>
        {[[-0.18, 0.0, 0.1], [0.14, 0.12, 0.13], [0.02, -0.14, 0.08]].map(([x, y, r], i) => (
          <mesh key={i} position={[x, y, 0]} rotation={[0, frame * 0.08 + i, frame * 0.05]} scale={1 + Math.sin(frame * 0.3 + i * 2) * 0.25}>
            <octahedronGeometry args={[r, 0]} />{mat('#fde047', 0.9)}
          </mesh>
        ))}
      </>
    );
  } else if (type === 'idea') {
    body = (
      <>
        <mesh position={[0, 0.04, 0]}><sphereGeometry args={[0.16, 16, 16]} />{mat('#fde047', 1.0)}</mesh>
        <mesh position={[0, -0.14, 0]}><cylinderGeometry args={[0.07, 0.07, 0.1, 12]} /><meshStandardMaterial color="#94a3b8" metalness={0.5} /></mesh>
        {[0, 1, 2, 3, 4].map((i) => {
          const a = (-0.2 + i * 0.6) * 1.0 + 0.4;
          return <mesh key={i} position={[Math.cos(a) * 0.27, 0.04 + Math.sin(a) * 0.27, 0]} rotation={[0, 0, a]}><boxGeometry args={[0.08, 0.025, 0.025]} />{mat('#fde047', 0.9)}</mesh>;
        })}
      </>
    );
  } else if (type === 'coin') {
    body = (
      <group rotation={[0, frame * 0.1, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.17, 0.17, 0.05, 24]} />{mat('#facc15', 0.7)}</mesh>
        <mesh position={[0, 0, 0.03]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.1, 0.012, 6, 18]} />{mat('#a16207', 0.2)}</mesh>
      </group>
    );
  } else if (type === 'sad') {
    body = (
      <>
        {[[-0.1, 0, 0.12], [0.06, 0.06, 0.15], [0.2, -0.01, 0.1]].map(([x, y, r], i) => (
          <mesh key={i} position={[x, y, 0]}><sphereGeometry args={[r, 12, 12]} /><meshStandardMaterial color="#94a3b8" /></mesh>
        ))}
        {[-0.08, 0.08, 0.2].map((x, i) => (
          <mesh key={`d${i}`} position={[x, -0.14 - ((age + i * 8) % 24) * 0.008, 0]} scale={[0.6, 1.4, 0.6]}><sphereGeometry args={[0.04, 8, 8]} />{mat('#38bdf8', 0.5)}</mesh>
        ))}
      </>
    );
  }
  if (!body) return null;
  return <group position={[0, bob, 0]} scale={s * 1.0}>{body}</group>;
};

const EMOTE_TYPES = ['alert', 'question', 'sweat', 'anger', 'heart', 'sparkle', 'idea', 'coin', 'sad'];

// Meja kerja kecil di depan karakter yang duduk
const SeatDesk = ({ x = 0, accent = '#38bdf8' }) => (
  <group position={[x, 0, 0.78]}>
    <PB p={[0, -0.58, 0]} s={[1.25, 0.08, 0.62]} c="#a16207" r={0.5} m={0.1} />
    {[-0.55, 0.55].map((lx) => (
      <PB key={lx} p={[lx, FLOOR_Y / 2 - 0.29, 0.2]} s={[0.07, -0.58 - FLOOR_Y - 0.04, 0.07]} c="#475569" />
    ))}
    <group position={[0.36, -0.54, 0.02]} rotation={[0, Math.PI - 0.5, 0]}>
      <PB p={[0, 0.01, 0]} s={[0.5, 0.03, 0.36]} c="#cbd5e1" m={0.6} />
      <group position={[0, 0.02, -0.17]} rotation={[-0.5, 0, 0]}>
        <PB p={[0, 0.15, 0]} s={[0.5, 0.3, 0.03]} c="#334155" m={0.5} />
        <PB p={[0, 0.15, 0.02]} s={[0.44, 0.25, 0.01]} c="#0f172a" e={accent} ei={0.7} />
      </group>
    </group>
  </group>
);

// ---------------------------------------------------------------------------
// LOKASI CERITA
// ---------------------------------------------------------------------------
const FY = FLOOR_Y;
const STORY_SETS = {
  ruang_tamu: { floor: '#c08a5a', wall: '#fde7c8', accent: '#f59e0b' },
  kamar: { floor: '#d6c3a5', wall: '#c7d2fe', accent: '#818cf8' },
  warung: { floor: '#9ca3af', wall: '#fde68a', accent: '#ef4444' },
  kantor: { floor: '#94a3b8', wall: '#e2e8f0', accent: '#2563eb' },
  jalan: { floor: '#475569', wall: '#bae6fd', accent: '#f97316' },
  rumah_luar: { floor: '#86efac', wall: '#bae6fd', accent: '#16a34a' },
  kafe: { floor: '#a16207', wall: '#fed7aa', accent: '#ea580c' },
  toko_online: { floor: '#d6d3d1', wall: '#fef3c7', accent: '#f97316' },
  atm: { floor: '#cbd5e1', wall: '#e0f2fe', accent: '#0284c7' },
  taman: { floor: '#86efac', wall: '#bae6fd', accent: '#22c55e' },
  studio: { floor: '#cbd5e1', wall: '#ddd6fe', accent: '#6366f1' },
};
const STORY_SET_IDS = Object.keys(STORY_SETS);

const Tree = ({ p = [0, 0, 0], s = 1, c = '#22c55e' }) => (
  <group position={p} scale={s}>
    <PCy p={[0, FY + 0.5, 0]} a={[0.1, 0.14, 1.0, 10]} c="#92400e" m={0} r={0.8} />
    <PSp p={[0, FY + 1.3, 0]} r={0.62} c={c} m={0} />
    <PSp p={[0.35, FY + 1.05, 0.1]} r={0.4} c={shadeHex(c, 0.9)} m={0} />
    <PSp p={[-0.33, FY + 1.1, -0.05]} r={0.42} c={shadeHex(c, 1.08)} m={0} />
  </group>
);
const Cloud = ({ p = [0, 0, 0], s = 1 }) => (
  <group position={p} scale={s}>
    <PSp p={[0, 0, 0]} r={0.3} c="#ffffff" m={0} />
    <PSp p={[0.3, -0.04, 0]} r={0.24} c="#ffffff" m={0} />
    <PSp p={[-0.3, -0.05, 0]} r={0.22} c="#ffffff" m={0} />
  </group>
);
const WinFrame = ({ p, w = 0.8, h = 0.9, glass = '#bae6fd', e }) => (
  <group position={p}>
    <PB s={[w + 0.12, h + 0.12, 0.05]} c="#f8fafc" m={0} />
    <PB p={[0, 0, 0.03]} s={[w, h, 0.02]} c={glass} e={e} ei={0.5} m={0.1} r={0.2} />
    <PB p={[0, 0, 0.05]} s={[0.03, h, 0.02]} c="#f8fafc" m={0} />
    <PB p={[0, 0, 0.05]} s={[w, 0.03, 0.02]} c="#f8fafc" m={0} />
  </group>
);
const Plant = ({ p, s = 1, c = '#16a34a' }) => (
  <group position={p} scale={s}>
    <PCy p={[0, FY + 0.2, 0]} a={[0.2, 0.15, 0.4, 14]} c="#c2410c" m={0} r={0.8} />
    {[[-0.12, 0.62, 0], [0.12, 0.72, 0.05], [0, 0.9, -0.05], [0.0, 0.55, 0.14]].map(([x, y, z], i) => (
      <PSp key={i} p={[x, FY + y, z]} r={0.2 + (i % 2) * 0.05} c={shadeHex(c, 0.9 + i * 0.07)} m={0} />
    ))}
  </group>
);

// ---------------------------------------------------------------------------
// LINGKUNGAN KREATIF: waktu (pagi/siang/sore/malam), langit, awan bergerak, bokeh,
// lokasi tambahan, dan elemen yang bergerak (mobil lewat, burung, uap kopi, kupu-kupu, ombak)
// ---------------------------------------------------------------------------
function hueShift(hex, deg) {
  const h = String(hex || '#888888').replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  let r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  let hh = 0, s = 0; const l = (mx + mn) / 2;
  if (mx !== mn) {
    const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    hh = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; hh /= 6;
  }
  hh = (hh + deg / 360 + 1) % 1;
  const f = (p, q, t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const to = (v) => Math.round(v * 255).toString(16).padStart(2, '0');
  return s === 0 ? hex : '#' + to(f(p, q, hh + 1 / 3)) + to(f(p, q, hh)) + to(f(p, q, hh - 1 / 3));
}

const TOD = {
  pagi: { sky: '#bfe6ff', amb: 1.0, tint: '#fff4d6', body: 'sun', bodyC: '#fff3b0', bodyP: [-1.7, 2.2], dark: 1.0 },
  siang: { sky: '#7cc8ff', amb: 1.1, tint: '#ffffff', body: 'sun', bodyC: '#fde047', bodyP: [1.4, 3.0], dark: 1.0 },
  sore: { sky: '#fdba74', amb: 0.95, tint: '#ffcf9f', body: 'sun', bodyC: '#fb923c', bodyP: [1.6, 1.3], dark: 0.92 },
  malam: { sky: '#101a46', amb: 0.9, tint: '#c7d2fe', body: 'moon', bodyC: '#f1f5f9', bodyP: [-1.5, 2.8], dark: 0.7 },
};

const SkyBody = ({ tod, frame }) => {
  if (tod.body === 'moon') {
    return (
      <group>
        <mesh position={[tod.bodyP[0], tod.bodyP[1], -3.45]}><sphereGeometry args={[0.34, 20, 20]} /><meshStandardMaterial color={tod.bodyC} emissive={tod.bodyC} emissiveIntensity={0.8} /></mesh>
        <mesh position={[tod.bodyP[0] + 0.12, tod.bodyP[1] + 0.06, -3.35]}><sphereGeometry args={[0.3, 20, 20]} /><meshStandardMaterial color={tod.sky} /></mesh>
        {Array.from({ length: 16 }, (_, i) => {
          const x = ((i * 1.37) % 6) - 3; const y = 1.2 + ((i * 0.83) % 2.4);
          return <mesh key={i} position={[x, y, -3.5]}><sphereGeometry args={[0.025, 6, 6]} /><meshStandardMaterial color="#fef9c3" emissive="#fef9c3" emissiveIntensity={0.4 + 0.6 * Math.abs(Math.sin(frame / 20 + i))} /></mesh>;
        })}
      </group>
    );
  }
  return (
    <group position={[tod.bodyP[0], tod.bodyP[1], -3.45]}>
      <mesh><sphereGeometry args={[0.36, 24, 24]} /><meshStandardMaterial color={tod.bodyC} emissive={tod.bodyC} emissiveIntensity={0.95} /></mesh>
      <mesh rotation={[0, 0, frame * 0.004]}>
        <torusGeometry args={[0.55, 0.015, 6, 40]} /><meshStandardMaterial color={tod.bodyC} emissive={tod.bodyC} emissiveIntensity={0.6} transparent opacity={0.5} />
      </mesh>
    </group>
  );
};

const DriftClouds = ({ frame, night }) => (
  <group>
    {[[-2.8, 2.9, 1.1, 0.012], [0.2, 3.4, 0.9, 0.008], [2.2, 2.6, 1.3, 0.016], [-1.0, 3.7, 0.8, 0.01]].map(([x, y, s, sp], i) => {
      const xx = ((x + 4 + frame * sp) % 9) - 4.5;
      return (
        <group key={i} position={[xx, y, -3.4]} scale={s}>
          {[[0, 0, 0.3], [0.3, -0.04, 0.24], [-0.3, -0.05, 0.22]].map(([cx, cy, r], k) => (
            <mesh key={k} position={[cx, cy, 0]}><sphereGeometry args={[r, 12, 12]} /><meshStandardMaterial color={night ? '#334155' : '#ffffff'} roughness={1} /></mesh>
          ))}
        </group>
      );
    })}
  </group>
);

// lingkaran cahaya (bokeh) melayang pelan di depan dinding supaya latar tidak mati
const Bokeh = ({ frame, color = '#ffffff', seed = 0, z = -3.45 }) => (
  <group>
    {Array.from({ length: 9 }, (_, i) => {
      const a = i * 2.1 + seed;
      const x = Math.sin(a * 1.7) * 2.4 + Math.sin(frame / (90 + i * 13) + a) * 0.25;
      const y = 0.4 + ((Math.cos(a * 1.3) + 1) * 1.3) + Math.sin(frame / (70 + i * 9) + a) * 0.18;
      return (
        <mesh key={i} position={[x, y, z]}>
          <circleGeometry args={[0.16 + (i % 3) * 0.1, 24]} />
          <meshBasicMaterial color={color} transparent opacity={0.1 + (i % 3) * 0.04} />
        </mesh>
      );
    })}
  </group>
);

const Car = ({ x, z = -1.0, c = '#ef4444', dir = 1 }) => (
  <group position={[x, FY, z]} rotation={[0, dir > 0 ? 0 : Math.PI, 0]}>
    <PB p={[0, 0.3, 0]} s={[1.3, 0.34, 0.56]} c={c} m={0.3} r={0.4} />
    <PB p={[-0.05, 0.56, 0]} s={[0.7, 0.26, 0.5]} c={c} m={0.3} r={0.4} />
    <PB p={[-0.05, 0.57, 0]} s={[0.62, 0.18, 0.52]} c="#bae6fd" m={0.5} r={0.1} />
    {[-0.42, 0.42].map((wx) => [-0.28, 0.28].map((wz) => (<PCy key={`${wx}${wz}`} p={[wx, 0.14, wz]} a={[0.14, 0.14, 0.1, 14]} c="#111827" rot={[Math.PI / 2, 0, 0]} />)))}
    <PSp p={[0.66, 0.32, 0.18]} r={0.05} c="#fef08a" e="#fef08a" ei={1} />
    <PSp p={[0.66, 0.32, -0.18]} r={0.05} c="#fef08a" e="#fef08a" ei={1} />
  </group>
);
const Bird = ({ x, y, frame, ph = 0 }) => {
  const fl = Math.sin(frame * 0.5 + ph) * 0.6;
  return (
    <group position={[x, y, -3.3]}>
      <PB p={[-0.07, 0, 0]} s={[0.16, 0.025, 0.04]} c="#1f2937" m={0} rot={[0, 0, fl]} />
      <PB p={[0.07, 0, 0]} s={[0.16, 0.025, 0.04]} c="#1f2937" m={0} rot={[0, 0, -fl]} />
    </group>
  );
};

// elemen bergerak untuk lokasi lama
const SetMotion = ({ id, frame, outdoor, night }) => {
  if (id === 'jalan') {
    const x1 = ((frame * 0.045) % 9) - 4.5;
    const x2 = 4.5 - ((frame * 0.03 + 3) % 9);
    return (<group><Car x={x1} c="#f97316" dir={1} z={-1.15} /><Car x={x2} c="#3b82f6" dir={-1} z={-0.35} /><Bird x={((frame * 0.02) % 7) - 3.5} y={3.0} frame={frame} /><Bird x={((frame * 0.02 + 1.2) % 7) - 3.2} y={3.3} frame={frame} ph={1.5} /></group>);
  }
  if (id === 'rumah_luar' || id === 'taman') {
    return (
      <group>
        <Bird x={((frame * 0.017) % 7) - 3.5} y={3.1} frame={frame} />
        <Bird x={((frame * 0.017 + 1.0) % 7) - 3.3} y={2.8} frame={frame} ph={2} />
        {Array.from({ length: 3 }, (_, i) => {
          const a = frame / 25 + i * 2.2;
          return (
            <group key={i} position={[-1.3 + Math.cos(a) * 0.8 + i * 1.0, FY + 0.9 + Math.sin(a * 1.3) * 0.25, -0.9 + Math.sin(a) * 0.3]}>
              <PB p={[-0.04, 0, 0]} s={[0.07, 0.07, 0.005]} c={['#f472b6', '#fbbf24', '#60a5fa'][i]} m={0} rot={[0, Math.sin(frame * 0.7 + i) * 0.9, 0]} />
              <PB p={[0.04, 0, 0]} s={[0.07, 0.07, 0.005]} c={['#f472b6', '#fbbf24', '#60a5fa'][i]} m={0} rot={[0, -Math.sin(frame * 0.7 + i) * 0.9, 0]} />
            </group>
          );
        })}
      </group>
    );
  }
  if (id === 'kafe') {
    return (
      <group>
        {[0.2, 0.55, 0.9].map((x, i) => [0, 1, 2].map((k) => {
          const ph = ((frame * 0.012 + k / 3 + i * 0.3) % 1);
          return <mesh key={`${i}${k}`} position={[-0.0 + x, FY + 1.5 + ph * 0.6, -2.9]} scale={0.6 + ph}><sphereGeometry args={[0.05, 8, 8]} /><meshStandardMaterial color="#ffffff" transparent opacity={0.45 * (1 - ph)} /></mesh>;
        }))}
      </group>
    );
  }
  if (id === 'kantor') {
    return (
      <group>
        <PB p={[1.4 + Math.sin(frame * 0.02) * 0.0, 2.4, -3.45]} s={[0.025, 0.15, 0.01]} c="#ef4444" m={0} rot={[0, 0, -frame * 0.02]} />
        <PB p={[-0.2, 0.9, -3.5]} s={[1.9, 0.03, 0.01]} c="#22c55e" m={0} />
      </group>
    );
  }
  if (id === 'ruang_tamu') {
    const hue = (frame * 1.2) % 360;
    return <PB p={[1.0, FY + 1.1, -3.0]} s={[1.38, 0.7, 0.005]} c="#0f172a" e={`hsl(${hue},70%,50%)`} ei={0.55} />;
  }
  return null;
};

const NEW_SET_THEMES = {
  pantai: { floor: '#f3d9a4', wall: '#7cc8ff', accent: '#06b6d4', outdoor: true, tod: 'sore' },
  rooftop_malam: { floor: '#334155', wall: '#101a46', accent: '#ec4899', outdoor: true, tod: 'malam' },
  pasar: { floor: '#a8a29e', wall: '#fde68a', accent: '#f97316' },
  kelas: { floor: '#d6b98c', wall: '#d9f99d', accent: '#16a34a' },
  sawah: { floor: '#86efac', wall: '#bfe6ff', accent: '#65a30d', outdoor: true },
  hutan_sungai: { floor: '#86d36a', wall: '#a5e4ff', accent: '#22c55e', outdoor: true },
};

const NewSet = ({ id, frame, accent }) => {
  if (id === 'pantai') {
    return (
      <group>
        <PB p={[0, FY + 0.01, -2.3]} s={[16, 0.02, 3.6]} c="#22b8cf" m={0.2} r={0.3} />
        {[0, 1, 2, 3].map((i) => (<PB key={i} p={[((frame * 0.012 + i * 2.2) % 9) - 4.5, FY + 0.03, -1.0 - i * 0.35]} s={[1.6, 0.02, 0.07]} c="#e0f7fa" m={0} />))}
        {[[-2.4, -3.0, 0.2], [2.6, -3.2, -0.2]].map(([x, z, tilt], i) => (
          <group key={i} position={[x, FY, z]} rotation={[0, 0, tilt]}>
            <PCy p={[0, 1.3, 0]} a={[0.08, 0.14, 2.6, 10]} c="#92400e" />
            {[0, 1, 2, 3, 4, 5].map((k) => (
              <PB key={k} p={[Math.cos(k * 1.05) * 0.55, 2.65 - Math.abs(Math.sin(k * 1.05)) * 0.12, Math.sin(k * 1.05) * 0.55]} s={[1.1, 0.04, 0.28]} c="#16a34a" m={0} rot={[0, -k * 1.05, -0.35 + Math.sin(frame / 30 + k) * 0.05]} />
            ))}
          </group>
        ))}
        <group position={[1.5, FY, -1.4]}>
          <PCy p={[0, 0.8, 0]} a={[0.025, 0.025, 1.6, 6]} c="#f8fafc" />
          <mesh position={[0, 1.6, 0]}><coneGeometry args={[0.8, 0.35, 16]} /><meshStandardMaterial color="#ef4444" /></mesh>
          <mesh position={[0, 1.6, 0]} rotation={[0, 0.5, 0]}><coneGeometry args={[0.805, 0.34, 4]} /><meshStandardMaterial color="#f8fafc" /></mesh>
        </group>
        <group position={[-1.5, FY, -1.2]} rotation={[0, 0.5, 0]}>
          <PB p={[0, 0.25, 0]} s={[0.5, 0.06, 0.9]} c="#f59e0b" m={0} rot={[0.2, 0, 0]} />
          <PB p={[0, 0.5, -0.42]} s={[0.5, 0.5, 0.06]} c="#f59e0b" m={0} rot={[-0.3, 0, 0]} />
        </group>
        <PB p={[2.6, FY + 0.5, -0.8]} s={[0.1, 1.0, 0.04]} c="#06b6d4" m={0.3} rot={[0, 0, 0.12]} />
      </group>
    );
  }
  if (id === 'rooftop_malam') {
    return (
      <group>
        {[[-3, 1.8, 1.0], [-2, 2.8, 0.9], [-0.9, 2.2, 1.1], [0.4, 3.4, 0.9], [1.5, 2.4, 1.2], [2.8, 3.0, 1.0]].map(([x, h, w], i) => (
          <group key={i} position={[x, FY + h * 0.5 + 0.5, -3.4]}>
            <PB s={[w, h, 0.5]} c={['#1e293b', '#172554', '#1f2937', '#312e81'][i % 4]} m={0.2} />
            {[0, 1, 2, 3, 4].map((r) => [-0.25, 0.25].map((dx, k) => (
              <PB key={`${r}${k}`} p={[dx * w, -h / 2 + 0.3 + r * 0.45, 0.26]} s={[0.12, 0.16, 0.01]} c="#fde047" e="#fde047" ei={Math.sin(frame / 40 + i + r * 1.7 + k * 3) > -0.2 ? 0.8 : 0.05} m={0} />
            )))}
          </group>
        ))}
        <PB p={[-2.2, 1.9, -3.0]} s={[1.0, 0.25, 0.05]} c="#ec4899" e="#ec4899" ei={0.5 + 0.5 * Math.abs(Math.sin(frame / 12))} m={0} />
        <PB p={[2.3, 1.4, -3.0]} s={[0.7, 0.25, 0.05]} c="#22d3ee" e="#22d3ee" ei={0.8} m={0} />
        <PB p={[0, FY + 0.5, -1.5]} s={[8, 0.05, 0.05]} c="#94a3b8" />
        {[-3, -1.5, 0, 1.5, 3].map((x) => (<PB key={x} p={[x, FY + 0.25, -1.5]} s={[0.05, 0.5, 0.05]} c="#94a3b8" />))}
        {Array.from({ length: 12 }, (_, i) => (<PSp key={i} p={[-3 + i * 0.55, 1.4 + Math.sin(i * 0.9) * 0.25, -1.2]} r={0.055} c="#fde68a" e="#fde68a" ei={0.9} />))}
      </group>
    );
  }
  if (id === 'pasar') {
    const aw = ['#ef4444', '#22c55e', '#3b82f6', '#f59e0b'];
    return (
      <group>
        {[-1.6, 0, 1.6].map((x, i) => (
          <group key={i} position={[x, 0, -2.8]}>
            <PB p={[0, FY + 0.5, 0]} s={[1.4, 1.0, 0.7]} c="#92400e" m={0} />
            {[-0.5, 0, 0.5].map((dx, k) => (<PSp key={k} p={[dx, FY + 1.1, 0.05]} r={0.17} c={['#f97316', '#ef4444', '#84cc16', '#facc15'][(i + k) % 4]} m={0} />))}
            {[-0.65, 0.65].map((dx) => (<PB key={dx} p={[dx, FY + 1.45, 0.3]} s={[0.05, 2.0, 0.05]} c="#78350f" />))}
            {[0, 1, 2, 3, 4].map((k) => (<PB key={k} p={[-0.6 + k * 0.3, 2.55 + Math.sin(frame / 25 + k + i) * 0.02, 0.35]} s={[0.3, 0.05, 0.9]} c={k % 2 ? '#ffffff' : aw[i % 4]} m={0} rot={[0.25, 0, 0]} />))}
            <PSp p={[0.0, 2.1, 0.5]} r={0.07} c="#fef08a" e="#fef08a" ei={0.9} />
          </group>
        ))}
        {[[-0.8, -1.7], [0.8, -1.6]].map(([x, z], i) => (<PB key={i} p={[x, FY + 0.2, z]} s={[0.5, 0.4, 0.4]} c="#c08a4a" m={0} />))}
      </group>
    );
  }
  if (id === 'kelas') {
    return (
      <group>
        <PB p={[0, 1.2, -3.58]} s={[2.8, 1.5, 0.06]} c="#14532d" m={0} />
        <PB p={[0, 0.42, -3.5]} s={[2.9, 0.06, 0.12]} c="#a16207" m={0} />
        {[0.3, 0.05, -0.2].map((dy, i) => (<PB key={i} p={[-0.5 + i * 0.3, 1.2 + dy, -3.54]} s={[1.3 - i * 0.2, 0.03, 0.01]} c="#f8fafc" m={0} />))}
        <PSp p={[0.9, 1.5, -3.54]} r={0.12} c="#fde047" m={0} />
        {[-1.3, 0, 1.3].map((x, i) => (
          <group key={i} position={[x, 0, -2.4]}>
            <PB p={[0, FY + 0.7, 0]} s={[0.9, 0.06, 0.55]} c="#d97706" m={0} />
            <PB p={[0, FY + 0.35, 0.0]} s={[0.06, 0.7, 0.4]} c="#475569" />
            <PB p={[0.0, FY + 0.8, 0]} s={[0.35, 0.04, 0.25]} c={['#ef4444', '#3b82f6', '#f59e0b'][i]} m={0} />
          </group>
        ))}
        <group position={[2.0, 0, -3.0]}>
          <PCy p={[0, FY + 0.5, 0]} a={[0.03, 0.03, 1.0, 8]} c="#475569" />
          <PSp p={[0, FY + 1.2, 0]} r={0.28} c="#38bdf8" m={0.2} />
          <PTor p={[0, FY + 1.2, 0]} a={[0.33, 0.015, 8, 24]} c="#fbbf24" rot={[0.3, 0, 0.3]} />
        </group>
        <PCy p={[-2.3, 2.3, -3.5]} a={[0.22, 0.22, 0.05, 24]} c="#f8fafc" rot={[Math.PI / 2, 0, 0]} />
        <PB p={[-2.3, 2.33, -3.47]} s={[0.025, 0.16, 0.01]} c="#111827" m={0} rot={[0, 0, -frame * 0.02]} />
      </group>
    );
  }
  if (id === 'hutan_sungai') {
    const pines = [[-3.4, -3.6, 1.5], [-2.6, -3.1, 1.2], [-1.9, -3.9, 1.7], [-0.6, -3.5, 1.3], [0.7, -3.9, 1.6], [1.8, -3.3, 1.2], [2.7, -3.8, 1.5], [3.5, -3.2, 1.3], [-3.1, -2.4, 1.0], [3.2, -2.3, 1.1]];
    const rounds = [[-2.2, -2.6, 0.9], [2.3, -2.7, 1.0], [0.1, -4.4, 1.2], [-1.2, -4.3, 1.0]];
    return (
      <group>
        <mesh position={[-2.6, FY - 0.2, -5.2]} scale={[3.4, 1.7, 1.4]}><sphereGeometry args={[1, 20, 14]} /><meshStandardMaterial color="#4ca33a" roughness={1} /></mesh>
        <mesh position={[2.4, FY - 0.3, -5.6]} scale={[3.8, 2.1, 1.4]}><sphereGeometry args={[1, 20, 14]} /><meshStandardMaterial color="#5fb946" roughness={1} /></mesh>
        <mesh position={[0, FY - 0.4, -6.2]} scale={[5, 2.6, 1.4]}><sphereGeometry args={[1, 20, 14]} /><meshStandardMaterial color="#3f8f33" roughness={1} /></mesh>
        {pines.map(([x, z, h], i) => (
          <group key={i} position={[x, FY, z]} scale={h * 0.75}>
            <PCy p={[0, 0.3, 0]} a={[0.07, 0.09, 0.6, 7]} c="#7c4a21" />
            {[0, 1, 2].map((k) => (<mesh key={k} position={[0, 0.8 + k * 0.5, 0]} rotation={[0, i + k, 0]}><coneGeometry args={[0.62 - k * 0.14, 0.8, 7]} /><meshStandardMaterial color={['#2f8f3a', '#3ba84a', '#47b856'][(i + k) % 3]} flatShading roughness={1} /></mesh>))}
          </group>
        ))}
        {rounds.map(([x, z, h], i) => (
          <group key={i} position={[x, FY, z]} scale={h * 0.8}>
            <PCy p={[0, 0.5, 0]} a={[0.1, 0.13, 1.0, 8]} c="#8b5a2b" />
            <PSp p={[0, 1.35, 0]} r={0.62} c="#4cb050" m={0} />
            <PSp p={[0.35, 1.1, 0.1]} r={0.42} c="#5ec45f" m={0} />
            <PSp p={[-0.33, 1.15, -0.05]} r={0.45} c="#3fa046" m={0} />
          </group>
        ))}
        <PB p={[0, FY + 0.02, -1.55]} s={[16, 0.03, 1.2]} c="#5cc8f2" m={0.2} r={0.25} />
        {[0, 1, 2, 3, 4].map((i) => (<PB key={i} p={[((frame * 0.03 + i * 1.9) % 9) - 4.5, FY + 0.05, -1.55 + Math.sin(i * 2.1) * 0.35]} s={[0.9, 0.012, 0.045]} c="#ffffff" m={0} />))}
        {[[-3.0, -1.2, 0.34], [-2.2, -1.9, 0.26], [2.9, -1.3, 0.38], [3.4, -1.8, 0.24], [0.6, -2.0, 0.2]].map(([x, z, r], i) => (<mesh key={i} position={[x, FY + r * 0.55, z]} scale={[1.3, 0.8, 1]}><dodecahedronGeometry args={[r, 0]} /><meshStandardMaterial color={['#a8a29e', '#8d8780', '#b8b2a7'][i % 3]} flatShading roughness={1} /></mesh>))}
        {Array.from({ length: 16 }, (_, i) => (<PSp key={i} p={[-3.6 + (i * 0.47) % 7.2, FY + 0.06, 0.3 - ((i * 37) % 10) * 0.16]} r={0.045} c={['#fde047', '#f472b6', '#ffffff', '#fb923c'][i % 4]} m={0} />))}
        {[0, 1, 2].map((i) => (<Bird key={i} x={((frame * 0.018 + i * 1.7) % 8) - 4} y={3.0 + i * 0.25} frame={frame} ph={i} />))}
      </group>
    );
  }
  if (id === 'sawah') {
    return (
      <group>
        {[[0, -3.2, 7, 0.5, '#65a30d'], [0, -2.7, 6, 0.35, '#84cc16'], [0, -2.2, 5, 0.22, '#a3e635'], [0, -1.7, 4, 0.12, '#bef264']].map(([x, z, w, h, c], i) => (<PB key={i} p={[x, FY + h / 2, z]} s={[w, h, 0.5]} c={c} m={0} />))}
        <mesh position={[-2.2, 1.0, -3.5]}><coneGeometry args={[1.6, 2.6, 4]} /><meshStandardMaterial color="#4d7c0f" /></mesh>
        <mesh position={[1.8, 0.8, -3.5]}><coneGeometry args={[1.3, 2.2, 4]} /><meshStandardMaterial color="#3f6212" /></mesh>
        {[-2.6, 2.7].map((x, i) => (
          <group key={x} position={[x, FY, -2.2]}>
            <PCy p={[0, 1.1, 0]} a={[0.07, 0.11, 2.2, 8]} c="#92400e" />
            {[0, 1, 2, 3, 4].map((k) => (<PB key={k} p={[Math.cos(k * 1.3) * 0.5, 2.25, Math.sin(k * 1.3) * 0.5]} s={[1.0, 0.04, 0.25]} c="#15803d" m={0} rot={[0, -k * 1.3, -0.3 + Math.sin(frame / 28 + k + i) * 0.06]} />))}
          </group>
        ))}
        <group position={[0.9, 0, -2.0]}>
          {[-0.4, 0.4].map((x) => [-0.3, 0.3].map((z) => (<PCy key={`${x}${z}`} p={[x, FY + 0.5, z]} a={[0.04, 0.04, 1.0, 6]} c="#78350f" />)))}
          <PB p={[0, FY + 1.0, 0]} s={[1.1, 0.06, 0.8]} c="#a16207" m={0} />
          <mesh position={[0, FY + 1.35, 0]}><coneGeometry args={[0.95, 0.6, 4]} /><meshStandardMaterial color="#ca8a04" /></mesh>
        </group>
        {[0, 1, 2].map((i) => (<Bird key={i} x={((frame * 0.015 + i * 1.4) % 7) - 3.5} y={2.9 + i * 0.2} frame={frame} ph={i} />))}
      </group>
    );
  }
  return null;
};

// Pengisi sisi kiri-kanan supaya ruangan terasa lega & penuh pada kamera lebar
const SetFillers = ({ outdoor, wall, accent, setId }) => {
  if (outdoor) {
    return (
      <group>
        <Tree p={[-2.9, 0, -3.0]} s={1.3} c="#16a34a" />
        <Tree p={[3.0, 0, -3.2]} s={1.2} c="#4ade80" />
        {[-2.6, 2.7].map((x, i) => (
          <group key={x} position={[x, FY, -1.9]}>
            <PSp p={[0, 0.18, 0]} r={0.3} c="#15803d" m={0} />
            <PSp p={[0.25, 0.14, 0.1]} r={0.22} c="#16a34a" m={0} />
            <PSp p={[0.0, 0.34, 0.0]} r={0.06} c={['#f472b6', '#facc15'][i]} m={0} />
          </group>
        ))}
      </group>
    );
  }
  const shelfC = shadeHex(wall, 0.72);
  return (
    <group>
      {[-1, 1].map((sd) => (
        <group key={sd} position={[sd * 2.75, 0, -3.3]}>
          <PB p={[0, FY + 1.2, 0]} s={[0.9, 2.4, 0.4]} c={shelfC} m={0} r={0.8} />
          {[0.35, 0.95, 1.55, 2.1].map((y, r) => (
            <group key={y}>
              <PB p={[0, FY + y, 0.2]} s={[0.84, 0.04, 0.12]} c={shadeHex(shelfC, 0.7)} m={0} />
              {[-0.25, 0, 0.25].map((x, k) => (
                <PB key={x} p={[x, FY + y + 0.14, 0.2]} s={[0.16, 0.24, 0.1]} c={['#ef4444', '#3b82f6', '#f59e0b', '#10b981', '#a855f7', '#06b6d4'][(r * 3 + k + (sd > 0 ? 2 : 0)) % 6]} m={0} />
              ))}
            </group>
          ))}
        </group>
      ))}
      <PB p={[-1.5, 2.35, -3.58]} s={[0.55, 0.4, 0.03]} c={accent} m={0} />
      <PB p={[1.6, 2.4, -3.58]} s={[0.4, 0.55, 0.03]} c="#fcd34d" m={0} />
    </group>
  );
};

const StorySet = ({ id, frame = 0, accent = '#38bdf8' }) => {
  const glow = 0.55 + Math.sin(frame / 20) * 0.1;
  if (id === 'ruang_tamu') {
    return (
      <group>
        <PB p={[0, FY + 0.01, -0.6]} s={[3.4, 0.02, 2.2]} c="#e11d48" m={0} r={0.9} />
        <group position={[-0.95, 0, -2.7]}>
          <PB p={[0, FY + 0.28, 0]} s={[1.8, 0.5, 0.85]} c="#0f766e" m={0} r={0.8} />
          <PB p={[0, FY + 0.78, -0.33]} s={[1.8, 0.7, 0.22]} c="#0d9488" m={0} r={0.8} />
          {[-0.95, 0.95].map((ax) => (<PB key={ax} p={[ax, FY + 0.52, 0]} s={[0.18, 0.62, 0.85]} c="#115e59" m={0} />))}
          <PB p={[-0.45, FY + 0.62, 0.05]} s={[0.4, 0.4, 0.14]} c="#fbbf24" m={0} rot={[-0.2, 0.2, 0.2]} />
          <PB p={[0.4, FY + 0.62, 0.05]} s={[0.4, 0.4, 0.14]} c="#f472b6" m={0} rot={[-0.2, -0.2, -0.15]} />
        </group>
        <group position={[1.0, 0, -3.3]}>
          <PB p={[0, FY + 0.2, 0.1]} s={[1.6, 0.4, 0.5]} c="#78350f" m={0.1} />
          <PB p={[0, FY + 1.1, 0.25]} s={[1.5, 0.85, 0.06]} c="#0f172a" m={0.5} r={0.2} />
          <PB p={[0, FY + 1.1, 0.29]} s={[1.4, 0.76, 0.01]} c="#1e293b" e={accent} ei={glow} />
        </group>
        <Plant p={[1.75, 0, -2.6]} s={1.2} />
        <group position={[-1.9, 0, -1.8]}>
          <PCy p={[0, FY + 0.9, 0]} a={[0.03, 0.03, 1.8, 8]} c="#475569" />
          <PCy p={[0, FY + 1.85, 0]} a={[0.16, 0.26, 0.4, 16]} c="#fde68a" e="#fde68a" ei={0.7} />
        </group>
        <PB p={[-0.2, 1.2, -3.6]} s={[0.7, 0.5, 0.04]} c="#fcd34d" m={0} />
        <PB p={[-0.2, 1.2, -3.58]} s={[0.6, 0.4, 0.02]} c="#60a5fa" m={0} />
        <PB p={[-1.5, 0.9, -3.6]} s={[0.4, 0.55, 0.04]} c="#f472b6" m={0} />
      </group>
    );
  }
  if (id === 'kamar') {
    return (
      <group>
        <group position={[-0.85, 0, -2.6]}>
          <PB p={[0, FY + 0.22, 0]} s={[1.7, 0.36, 2.0]} c="#6366f1" m={0} />
          <PB p={[0, FY + 0.46, 0.1]} s={[1.6, 0.14, 1.8]} c="#e0e7ff" m={0} />
          <PB p={[0, FY + 0.56, 0.5]} s={[1.6, 0.1, 1.0]} c="#818cf8" m={0} />
          <PB p={[-0.4, FY + 0.6, -0.65]} s={[0.55, 0.14, 0.3]} c="#ffffff" m={0} />
          <PB p={[0.4, FY + 0.6, -0.65]} s={[0.55, 0.14, 0.3]} c="#fde68a" m={0} />
          <PB p={[0, FY + 0.8, -1.0]} s={[1.8, 1.1, 0.08]} c="#92400e" m={0} />
        </group>
        <group position={[1.15, 0, -3.1]}>
          <PB p={[0, FY + 1.0, 0]} s={[1.3, 0.07, 0.65]} c="#a16207" m={0.1} />
          {[-0.58, 0.58].map((lx) => (<PB key={lx} p={[lx, FY + 0.5, 0]} s={[0.07, 1.0, 0.6]} c="#78350f" m={0} />))}
          <PB p={[0, FY + 1.5, -0.1]} s={[0.9, 0.55, 0.05]} c="#0f172a" />
          <PB p={[0, FY + 1.5, -0.07]} s={[0.82, 0.47, 0.01]} c="#020617" e={accent} ei={glow} />
          <PB p={[0, FY + 1.06, 0.1]} s={[0.55, 0.03, 0.18]} c="#334155" />
          <PCy p={[-0.52, FY + 1.3, 0.1]} a={[0.03, 0.03, 0.5, 8]} c="#475569" />
          <PCy p={[-0.52, FY + 1.58, 0.1]} a={[0.1, 0.15, 0.16, 14]} c="#f97316" e="#f97316" ei={0.6} />
        </group>
        <WinFrame p={[-0.1, 1.2, -3.58]} w={0.9} h={1.0} glass="#1e3a8a" e="#3b82f6" />
        <PSp p={[-0.3, 1.35, -3.5]} r={0.02} c="#fef08a" e="#fef08a" />
        <PSp p={[0.1, 1.05, -3.5]} r={0.02} c="#fef08a" e="#fef08a" />
        <PB p={[1.0, 2.0, -3.6]} s={[0.55, 0.75, 0.03]} c="#ec4899" m={0} />
        <PB p={[1.75, 1.0, -3.6]} s={[0.4, 0.55, 0.03]} c="#22d3ee" m={0} />
      </group>
    );
  }
  if (id === 'warung') {
    return (
      <group>
        <group position={[0, 0, -3.3]}>
          <PB p={[0, FY + 1.1, 0]} s={[3.6, 2.2, 0.3]} c="#f59e0b" m={0} />
          {[0.5, 1.15, 1.8].map((y, ri) => (
            <group key={y}>
              <PB p={[0, FY + y, 0.2]} s={[3.4, 0.05, 0.3]} c="#78350f" m={0} />
              {[-1.4, -0.9, -0.4, 0.1, 0.6, 1.1, 1.5].map((x, i) => (
                <PB key={x} p={[x, FY + y + 0.17, 0.22]} s={[0.3, 0.3, 0.2]} c={['#ef4444', '#3b82f6', '#22c55e', '#a855f7', '#f97316', '#06b6d4', '#eab308'][(i + ri * 2) % 7]} m={0} />
              ))}
            </group>
          ))}
        </group>
        <group position={[0, 0, -2.0]}>
          <PB p={[0, FY + 0.5, 0]} s={[3.0, 1.0, 0.7]} c="#92400e" m={0} r={0.7} />
          <PB p={[0, FY + 1.03, 0]} s={[3.1, 0.07, 0.8]} c="#b45309" m={0.1} />
          <group position={[0.9, FY + 1.07, 0]}>
            <PB p={[0, 0.1, 0]} s={[0.5, 0.2, 0.4]} c="#1e293b" />
            <PB p={[0, 0.33, -0.1]} s={[0.4, 0.28, 0.05]} c="#0f172a" />
            <PB p={[0, 0.33, -0.07]} s={[0.34, 0.22, 0.01]} c="#065f46" e="#10b981" ei={0.7} />
          </group>
          <group position={[-0.1, FY + 1.07, 0.05]}>
            <PB p={[0, 0.18, 0]} s={[0.34, 0.46, 0.04]} c="#ffffff" m={0} />
            {[[-0.08, 0.28], [0.08, 0.28], [-0.08, 0.1], [0.04, 0.16], [0.09, 0.08], [-0.02, 0.22]].map(([x, y], i) => (
              <PB key={i} p={[x, y, 0.025]} s={[0.07, 0.07, 0.01]} c="#0f172a" m={0} />
            ))}
          </group>
          {[-1.1, -0.75].map((x, i) => (
            <PCy key={x} p={[x, FY + 1.28, 0]} a={[0.13, 0.13, 0.4, 14]} c="#e2e8f0" m={0.1} r={0.2} />
          ))}
          <PB p={[-1.3, FY + 1.17, 0.15]} s={[0.4, 0.18, 0.2]} c="#facc15" m={0} />
        </group>
        <group position={[0, 0, -1.55]}>
          {[-1.5, -0.75, 0, 0.75, 1.5].map((x, i) => (
            <PB key={x} p={[x, 1.95 + Math.sin(frame / 12 + i) * 0.01, 0]} s={[0.75, 0.04, 1.6]} c={i % 2 ? '#ffffff' : '#ef4444'} m={0} rot={[0.0, 0, 0]} />
          ))}
        </group>
        <PB p={[0, 2.12, -3.1]} s={[2.4, 0.5, 0.1]} c="#dc2626" m={0} />
        <PB p={[0, 2.12, -3.04]} s={[2.1, 0.3, 0.02]} c="#fef9c3" m={0} />
      </group>
    );
  }
  if (id === 'kantor') {
    return (
      <group>
        <PB p={[0, 1.2, -3.6]} s={[1.9, 1.15, 0.05]} c="#f8fafc" m={0.1} r={0.2} />
        {[0.3, 0.1, -0.1, -0.28].map((dy, i) => (
          <PB key={i} p={[-0.2 + (i % 2) * 0.1, 1.2 + dy, -3.57]} s={[1.1 - i * 0.12, 0.05, 0.01]} c={['#2563eb', '#ef4444', '#16a34a', '#f59e0b'][i]} m={0} />
        ))}
        <PCy p={[1.4, 2.4, -3.55]} a={[0.22, 0.22, 0.05, 24]} c="#f8fafc" rot={[Math.PI / 2, 0, 0]} />
        <PB p={[1.4, 2.43, -3.52]} s={[0.025, 0.16, 0.01]} c="#111827" m={0} />
        {[-1.15, 1.15].map((dx, i) => (
          <group key={dx} position={[dx, 0, -2.5]}>
            <PB p={[0, FY + 1.0, 0]} s={[1.5, 0.07, 0.75]} c="#e2e8f0" m={0.2} />
            <PB p={[0, FY + 0.5, 0]} s={[1.4, 1.0, 0.7]} c="#cbd5e1" m={0.1} />
            <PB p={[0, FY + 1.55, -0.2]} s={[0.8, 0.5, 0.04]} c="#0f172a" />
            <PB p={[0, FY + 1.55, -0.17]} s={[0.72, 0.42, 0.01]} c="#0b1224" e={i ? '#22c55e' : accent} ei={glow} />
            <PB p={[0, FY + 1.32, -0.2]} s={[0.1, 0.3, 0.05]} c="#334155" />
            <PB p={[0, FY + 1.06, 0.1]} s={[0.5, 0.03, 0.16]} c="#475569" />
          </group>
        ))}
        <Plant p={[0, 0, -3.1]} s={1.4} />
        <PB p={[-1.9, FY + 0.45, -3.2]} s={[0.4, 0.9, 0.4]} c="#38bdf8" m={0.2} r={0.3} />
      </group>
    );
  }
  if (id === 'jalan') {
    const bl = [
      [-1.7, 1.6, 1.25, '#fca5a5'], [-0.55, 1.2, 1.1, '#a5b4fc'], [0.65, 1.9, 1.2, '#fcd34d'], [1.8, 1.4, 1.2, '#86efac'],
    ];
    return (
      <group>
        <PB p={[0, FY + 0.005, -0.6]} s={[10, 0.01, 1.5]} c="#334155" m={0} />
        {[-3, -1.8, -0.6, 0.6, 1.8, 3].map((x) => (<PB key={x} p={[x, FY + 0.015, -0.6]} s={[0.7, 0.01, 0.1]} c="#f8fafc" m={0} />))}
        <PB p={[0, FY + 0.07, -2.5]} s={[10, 0.14, 1.3]} c="#cbd5e1" m={0} />
        {bl.map(([x, h, w, c], i) => (
          <group key={i} position={[x, FY + h, -3.2]}>
            <PB s={[w, h * 2, 0.6]} c={c} m={0} />
            {[0.3, -0.3, -0.9].map((dy, r) => [-0.3, 0.3].map((dx, k) => (
              <PB key={`${r}${k}`} p={[dx * (w / 1.2), dy * (h / 1.3) + h * 0.35, 0.31]} s={[0.22, 0.28, 0.02]} c="#e0f2fe" e={(i + r + k) % 3 === 0 ? '#fde047' : undefined} ei={0.5} m={0.1} />
            )))}
          </group>
        ))}
        <group position={[1.75, 0, -2.2]}>
          <PCy p={[0, FY + 1.3, 0]} a={[0.05, 0.07, 2.6, 10]} c="#475569" />
          <PB p={[-0.2, FY + 2.62, 0]} s={[0.55, 0.06, 0.12]} c="#475569" />
          <PSp p={[-0.45, FY + 2.55, 0]} r={0.13} c="#fef08a" e="#fef08a" ei={0.9} />
        </group>
        <group position={[-1.55, 0, -1.9]} rotation={[0, 0.35, 0]}>
          {[-0.5, 0.5].map((wz) => (<PTor key={wz} p={[0, FY + 0.28, wz]} a={[0.26, 0.07, 10, 20]} c="#111827" rot={[0, Math.PI / 2, 0]} m={0} />))}
          <PB p={[0, FY + 0.55, 0]} s={[0.28, 0.35, 0.9]} c="#ef4444" m={0.3} />
          <PB p={[0, FY + 0.78, -0.05]} s={[0.3, 0.1, 0.5]} c="#1f2937" m={0} />
          <PB p={[0, FY + 0.95, 0.42]} s={[0.55, 0.05, 0.05]} c="#94a3b8" m={0.6} />
          <PB p={[0, FY + 0.7, 0.45]} s={[0.1, 0.4, 0.1]} c="#334155" />
        </group>
        <Tree p={[-2.1, 0, -2.3]} s={1.1} />
      </group>
    );
  }
  if (id === 'rumah_luar') {
    return (
      <group>
        <PB p={[0, FY + 0.005, -0.5]} s={[1.0, 0.01, 4]} c="#e7e5e4" m={0} />
        <group position={[0.2, 0, -3.0]}>
          <PB p={[0, FY + 0.95, 0]} s={[3.0, 1.9, 1.5]} c="#fde68a" m={0} />
          <mesh position={[0, FY + 2.35, 0]} rotation={[Math.PI / 2, 0, Math.PI / 2]}>
            <cylinderGeometry args={[1.05, 1.05, 3.4, 3]} />
            <meshStandardMaterial color="#b91c1c" roughness={0.7} />
          </mesh>
          <PB p={[0.0, FY + 0.65, 0.76]} s={[0.6, 1.3, 0.05]} c="#78350f" m={0} />
          <PSp p={[0.2, FY + 0.65, 0.8]} r={0.04} c="#facc15" />
          <WinFrame p={[-0.95, FY + 1.1, 0.78]} w={0.6} h={0.6} e="#fde047" />
          <WinFrame p={[0.95, FY + 1.1, 0.78]} w={0.6} h={0.6} />
        </group>
        {[-1.6, -1.1, -0.6, 0.6, 1.1, 1.6].map((x) => (<PB key={x} p={[x, FY + 0.28, -1.6]} s={[0.1, 0.56, 0.06]} c="#f8fafc" m={0} />))}
        <PB p={[-1.1, FY + 0.38, -1.6]} s={[1.2, 0.07, 0.05]} c="#f8fafc" m={0} />
        <PB p={[1.1, FY + 0.38, -1.6]} s={[1.2, 0.07, 0.05]} c="#f8fafc" m={0} />
        <Tree p={[-2.0, 0, -2.4]} s={1.2} />
        <Tree p={[2.1, 0, -2.6]} s={1.0} c="#16a34a" />
        <group position={[1.55, 0, -1.2]}>
          <PCy p={[0, FY + 0.45, 0]} a={[0.03, 0.03, 0.9, 8]} c="#475569" />
          <PB p={[0, FY + 0.95, 0]} s={[0.3, 0.2, 0.2]} c="#ef4444" m={0.3} />
        </group>
      </group>
    );
  }
  if (id === 'kafe') {
    return (
      <group>
        <group position={[0, 0, -3.0]}>
          <PB p={[0, FY + 0.55, 0]} s={[3.4, 1.1, 0.7]} c="#78350f" m={0.1} />
          <PB p={[0, FY + 1.13, 0.0]} s={[3.5, 0.07, 0.8]} c="#451a03" m={0.2} />
          <group position={[-0.9, FY + 1.17, 0]}>
            <PB p={[0, 0.25, 0]} s={[0.7, 0.5, 0.45]} c="#1f2937" m={0.5} />
            <PCy p={[0.0, 0.58, 0]} a={[0.05, 0.05, 0.14, 8]} c="#9ca3af" />
            <PB p={[0, 0.1, 0.24]} s={[0.1, 0.04, 0.1]} c="#ef4444" e="#ef4444" />
          </group>
          {[0.2, 0.55, 0.9].map((x, i) => (<PCy key={x} p={[x, FY + 1.3, 0.1]} a={[0.09, 0.07, 0.2, 12]} c={['#fef3c7', '#fecaca', '#bfdbfe'][i]} m={0.1} />))}
        </group>
        <PB p={[0.2, 1.7, -3.6]} s={[1.5, 1.0, 0.06]} c="#14532d" m={0} />
        {[0.28, 0.08, -0.12, -0.3].map((dy, i) => (<PB key={i} p={[0.2 - 0.3 + (i % 2) * 0.3, 1.7 + dy, -3.56]} s={[0.9 - i * 0.1, 0.03, 0.01]} c="#f8fafc" m={0} />))}
        {[-1.4, 0.0, 1.4].map((x, i) => (
          <group key={x} position={[x, 2.45, -2.4]}>
            <PCy p={[0, 0.3, 0]} a={[0.01, 0.01, 0.6, 4]} c="#475569" />
            <PCy p={[0, 0, 0]} a={[0.05, 0.28, 0.3, 16]} c={['#f97316', '#fbbf24', '#ef4444'][i]} />
            <PSp p={[0, -0.18, 0]} r={0.09} c="#fef08a" e="#fef08a" ei={0.9} />
          </group>
        ))}
        {[-1.6, 1.6].map((x) => (
          <group key={x} position={[x, 0, -1.7]}>
            <PCy p={[0, FY + 0.7, 0]} a={[0.4, 0.4, 0.06, 20]} c="#92400e" />
            <PCy p={[0, FY + 0.35, 0]} a={[0.04, 0.04, 0.7, 8]} c="#334155" />
            <PCy p={[0.1, FY + 0.82, 0.05]} a={[0.07, 0.05, 0.12, 12]} c="#ffffff" />
          </group>
        ))}
      </group>
    );
  }
  if (id === 'toko_online') {
    return (
      <group>
        <group position={[-1.1, 0, -3.2]}>
          <PB p={[0, FY + 1.1, 0]} s={[1.7, 2.2, 0.5]} c="#64748b" m={0.3} />
          {[0.3, 0.95, 1.6].map((y, r) => [-0.5, 0.0, 0.5].map((x, k) => (
            <group key={`${r}${k}`}>
              <PB p={[x, FY + y, 0.3]} s={[0.42, 0.45, 0.2]} c="#c08a4a" m={0} />
              <PB p={[x, FY + y, 0.405]} s={[0.1, 0.45, 0.01]} c="#f5e6c8" m={0} />
            </group>
          )))}
        </group>
        <group position={[0.6, 0, -2.5]}>
          <PB p={[0, FY + 1.0, 0]} s={[1.8, 0.07, 0.8]} c="#e5e7eb" m={0.2} />
          {[-0.8, 0.8].map((x) => (<PB key={x} p={[x, FY + 0.5, 0]} s={[0.07, 1.0, 0.7]} c="#94a3b8" />))}
          <PB p={[-0.5, FY + 1.1, 0]} s={[0.5, 0.14, 0.4]} c="#c08a4a" m={0} />
          <PB p={[0.1, FY + 1.1, 0.1]} s={[0.5, 0.03, 0.35]} c="#cbd5e1" m={0.6} />
          <PB p={[0.1, FY + 1.32, -0.08]} s={[0.5, 0.4, 0.03]} c="#334155" rot={[-0.2, 0, 0]} e={accent} ei={0.35} />
          <PTor p={[0.7, FY + 1.13, 0.2]} a={[0.09, 0.035, 8, 14]} c="#ef4444" m={0} />
        </group>
        <group position={[1.75, 0, -1.7]}>
          <PCy p={[0, FY + 0.7, 0]} a={[0.03, 0.03, 1.4, 8]} c="#111827" />
          <PTor p={[0, FY + 1.45, 0]} a={[0.2, 0.03, 8, 24]} c="#f8fafc" e="#fef08a" ei={0.9} />
          <PB p={[0, FY + 1.45, 0.02]} s={[0.1, 0.18, 0.02]} c="#0f172a" />
        </group>
        {[[-0.4, 0, -1.7, '#c08a4a'], [-0.05, 0, -1.7, '#d4a15f'], [-0.25, 0.4, -1.7, '#b8793a']].map(([x, y, z, c], i) => (
          <group key={i}>
            <PB p={[x - 1.45, FY + 0.2 + y, z]} s={[0.5, 0.4, 0.4]} c={c} m={0} />
            <PB p={[x - 1.45, FY + 0.2 + y, z + 0.21]} s={[0.1, 0.4, 0.01]} c="#f5e6c8" m={0} />
          </group>
        ))}
      </group>
    );
  }
  if (id === 'atm') {
    return (
      <group>
        <PB p={[0, 1.6, -3.6]} s={[4.5, 0.7, 0.05]} c="#0369a1" m={0} />
        <group position={[0.85, 0, -2.6]}>
          <PB p={[0, FY + 1.1, 0]} s={[1.2, 2.2, 0.8]} c="#e2e8f0" m={0.4} r={0.3} />
          <PB p={[0, FY + 1.7, 0.42]} s={[0.8, 0.6, 0.03]} c="#0f172a" />
          <PB p={[0, FY + 1.7, 0.44]} s={[0.72, 0.5, 0.01]} c="#0c4a6e" e="#38bdf8" ei={0.8} />
          <PB p={[0, FY + 1.0, 0.43]} s={[0.55, 0.3, 0.03]} c="#334155" />
          {[-0.18, 0, 0.18].map((x) => [0.04, -0.04, -0.12].map((y) => (<PB key={`${x}${y}`} p={[x, FY + 1.0 + y + 0.05, 0.455]} s={[0.1, 0.05, 0.02]} c="#94a3b8" />)))}
          <PB p={[0.3, FY + 0.62, 0.42]} s={[0.4, 0.05, 0.04]} c="#020617" />
          <PB p={[0, FY + 0.35, 0.43]} s={[0.6, 0.08, 0.04]} c="#16a34a" e="#22c55e" ei={0.6} />
        </group>
        <PB p={[-1.5, FY + 0.5, -2.5]} s={[0.1, 1.0, 0.1]} c="#475569" />
        <PB p={[-1.5, FY + 1.05, -2.5]} s={[0.7, 0.3, 0.05]} c="#facc15" m={0} />
        <PB p={[-0.2, 2.9, -2.0]} s={[2.2, 0.08, 0.5]} c="#f8fafc" e="#f8fafc" ei={0.6} />
      </group>
    );
  }
  if (id === 'taman') {
    return (
      <group>
        <PB p={[0, FY + 0.005, -1.6]} s={[1.2, 0.01, 3]} c="#e7e5e4" m={0} />
        <Tree p={[-1.9, 0, -2.6]} s={1.4} />
        <Tree p={[1.9, 0, -3.0]} s={1.6} c="#15803d" />
        <Tree p={[0.1, 0, -3.4]} s={1.1} c="#4ade80" />
        <group position={[1.0, 0, -1.8]} rotation={[0, -0.25, 0]}>
          <PB p={[0, FY + 0.45, 0]} s={[1.2, 0.07, 0.4]} c="#a16207" m={0} />
          <PB p={[0, FY + 0.75, -0.18]} s={[1.2, 0.35, 0.05]} c="#a16207" m={0} />
          {[-0.5, 0.5].map((x) => (<PB key={x} p={[x, FY + 0.22, 0]} s={[0.06, 0.45, 0.35]} c="#334155" />))}
        </group>
        {[[-1.2, -1.4], [-0.5, -1.2], [-1.6, -1.1]].map(([x, z], i) => (
          <group key={i} position={[x, FY, z]}>
            <PCy p={[0, 0.1, 0]} a={[0.01, 0.01, 0.2, 4]} c="#16a34a" />
            <PSp p={[0, 0.22, 0]} r={0.06} c={['#f472b6', '#facc15', '#fb923c'][i]} m={0} />
          </group>
        ))}
      </group>
    );
  }
  // studio / tempat lama
  if (PLACE_THEMES[id]) return <PlaceEnvironmentProps place={id} frame={frame} accent={accent} />;
  return <PlaceEnvironmentProps place="modern_studio" frame={frame} accent={accent} />;
};

// ---- Kamera untuk mode cerita ----
function storyCamFor(shot, progress, n, spX) {
  const dist = n >= 3 ? 8.0 : n === 2 ? 6.6 : 5.9;
  let cam = [0, 0.5, dist];
  let look = [0, -0.2, 0];
  const p = Math.min(1, Math.max(0, progress || 0));
  if (shot === 'close_up') {
    cam = [spX * 0.8, 0.5, dist * 0.84];
    look = [spX * 0.85, 0.0, 0];
  } else if (shot === 'wide') {
    cam = [0, 0.95, dist * 1.16];
    look = [0, -0.3, 0];
  } else if (shot === 'low_angle') {
    cam = [0, -0.25, dist * 0.96];
    look = [0, 0.1, 0];
  } else if (shot === 'high_angle') {
    cam = [0, 1.7, dist * 0.98];
    look = [0, -0.45, 0];
  } else if (shot === 'orbit') {
    const ang = (p - 0.5) * 0.6;
    cam = [Math.sin(ang) * dist, 0.6, Math.cos(ang) * dist];
  }
  return { cam, look };
}

const StoryScene3D = ({
  sec, voiceEndSec, isOutro = false, activeStep, prevStep, sceneProgress = 0, mouthOpen = [], mouthWide = [], mouthEmph = [], seed = 0,
}) => {
  const frame = useCurrentFrame();
  const { fps, width: vw, height: vh } = useVideoConfig();
  const wideK = vw > vh ? 1.9 : 1; // landscape: tokoh disebar lebih lebar
  const lastSet = activeStep?.set;
  const setId = STORY_SETS[lastSet] || NEW_SET_THEMES[lastSet] || PLACE_THEMES[lastSet] ? lastSet : 'studio';
  const baseTheme = STORY_SETS[setId] || NEW_SET_THEMES[setId] || PLACE_THEMES[setId] || STORY_SETS.studio;
  const outdoor = !!(baseTheme.outdoor || setId === 'jalan' || setId === 'rumah_luar' || setId === 'taman');
  const todKey = baseTheme.tod || (TOD[activeStep?.waktu] ? activeStep.waktu : 'siang');
  const tod = TOD[todKey];
  const vShift = ((Math.abs(Number(seed) || 0) % 7) - 3) * 11;
  const theme = {
    ...baseTheme,
    wall: outdoor ? tod.sky : shadeHex(hueShift(baseTheme.wall, vShift), todKey === 'malam' ? 0.72 : 1),
    floor: shadeHex(outdoor && baseTheme.floor ? baseTheme.floor : hueShift(baseTheme.floor || '#cbd5e1', vShift), tod.dark),
    accent: hueShift(baseTheme.accent || '#38bdf8', vShift * 2),
  };

  const castNow = isOutro ? [{ role: 'host', slot: 'C', x: 0, pose: 'thumbs_up', emotion: 'senang', emote: null }] : normalizeCast(activeStep?.cast).map((c) => ({ ...c, x: c.x * wideK }));
  const castPrev = normalizeCast(prevStep?.cast).map((c) => ({ ...c, x: c.x * wideK }));
  const prevSame = prevStep && prevStep !== activeStep;
  const n = castNow.length;

  let spIdx = castNow.findIndex((c) => c.role === activeStep?.speaker);
  if (spIdx < 0 && !activeStep?.speaker) spIdx = castNow.length ? 0 : -1;
  if (spIdx < 0 && activeStep?.speaker && activeStep.speaker !== 'narator') spIdx = castNow.findIndex((c) => c.role === 'host');
  const spX = spIdx >= 0 ? castNow[spIdx].x : 0;
  const prevSpIdx = castPrev.findIndex((c) => c.role === prevStep?.speaker);
  const prevSpX = prevSpIdx >= 0 ? castPrev[prevSpIdx].x : 0;

  const stepStart = Number(activeStep?.start) || 0;
  const elapsedFrames = Math.max(0, Math.floor((sec - stepStart) * fps)) || 0;
  const blend = spring({ frame: elapsedFrames, fps, config: { damping: 32, stiffness: 42, mass: 1.1 } });

  const stepEndSec = Number(activeStep?.end) || stepStart + 4;
  const sceneFrames = Math.max(20, Math.round((stepEndSec - stepStart) * fps));
  const nBeats = Math.max(2, Math.round(sceneFrames / (fps * 3.2)));
  const beatLen = sceneFrames / nBeats;
  const beatIdx = isOutro ? 0 : Math.min(nBeats - 1, Math.floor(elapsedFrames / beatLen));
  const beat2 = beatIdx >= 1;
  const beatFrames = Math.max(0, Math.floor(elapsedFrames - beatIdx * beatLen));
  const beatCur = beatIdx % 2;
  const beatPrev = beatIdx > 0 ? (beatIdx - 1) % 2 : 0;
  const beatSpr = beat2 ? spring({ frame: beatFrames, fps, config: { damping: 20, stiffness: 110, mass: 1 } }) : 0;
  const beatS = 0; // kamera tidak lagi berayun tiap beat (lebih santai & halus)
  const beatDir = (Math.round(stepStart * 10) + beatIdx) % 2 === 0 ? 1 : -1;
  const hopFn = (f, len, amp) => (f >= 0 && f < len ? amp * 4 * (f / len) * (1 - f / len) : 0);

  const shotNow = isOutro ? 'standard' : activeStep?.shot === 'close_up' && activeStep?.ui?.type ? 'standard' : activeStep?.shot;
  const shotPrev = prevStep?.shot === 'close_up' && prevStep?.ui?.type ? 'standard' : prevStep?.shot;
  const cNow0 = storyCamFor(shotNow, sceneProgress, n, spX);
  // potongan kedua di tengah adegan panjang: sudut berbeda agar ritme visual tidak statis
  const altShot = { standard: 'close_up', close_up: 'standard', wide: 'standard', low_angle: 'standard', high_angle: 'standard', orbit: 'standard' }[shotNow];
  const cutAt = Math.round(sceneFrames * 0.56);
  const canCut = !isOutro && n <= 2 && !activeStep?.ui?.type && sceneFrames >= 5 * fps && altShot;
  const cutK = canCut ? Math.min(1, Math.max(0, (elapsedFrames - cutAt) / 7)) : 0;
  const cutE = cutK * cutK * (3 - 2 * cutK);
  const cAlt = canCut ? storyCamFor(altShot, sceneProgress, n, spX) : cNow0;
  const cNow = { cam: cNow0.cam.map((v, i) => v + (cAlt.cam[i] - v) * cutE), look: cNow0.look.map((v, i) => v + (cAlt.look[i] - v) * cutE) };
  const cPrev = prevSame ? storyCamFor(shotPrev, 1, castPrev.length || 1, prevSpX) : cNow;
  const punch = interpolate(elapsedFrames, [0, 26], [0.1, 0], { extrapolateRight: 'clamp' });
  const driftZoom = interpolate(sceneProgress, [0, 1], [0.2, -0.32], { extrapolateRight: 'clamp' });
  const camX = lerpVal(cPrev.cam[0], cNow.cam[0], blend) + Math.sin(sec * 0.35) * 0.16 + beatS * (0.14 * beatDir + spX * 0.15);
  const camY = lerpVal(cPrev.cam[1], cNow.cam[1], blend) + Math.cos(frame / 60) * 0.02 + beatS * 0.06;
  const camZ = lerpVal(cPrev.cam[2], cNow.cam[2], blend) + driftZoom - punch - beatS * 0.55;
  const lookX = lerpVal(cPrev.look[0], cNow.look[0], blend) + beatS * (0.1 * beatDir + spX * 0.2);
  const lookY = lerpVal(cPrev.look[1], cNow.look[1], blend);
  const lookZ = 0;

  const blinkPhase = (sec % 3.2) / 3.2;
  const lipData = Array.isArray(mouthOpen) && mouthOpen.length > 0;
  const mIdx = Math.max(0, Math.min(frame, (mouthOpen || []).length - 1));
  const talkingNow = sec < voiceEndSec;
  const rawWave = lipData ? Number(mouthOpen[mIdx]) || 0 : Math.abs(Math.sin(frame * 0.72) * 0.65 + Math.sin(frame * 1.25) * 0.35);
  const mouthWideNow = lipData ? Number((mouthWide || [])[mIdx]) || 0.5 : 0.5;
  const emphNow = lipData && talkingNow ? Number((mouthEmph || [])[mIdx]) || 0 : 0;

  const accent = theme.accent;
  const hasSeated = castNow.some((c) => c.pose === 'sit_typing');
  const propName = activeStep?.prop && !isOutro ? activeStep.prop : null;
  const freeX = [-1.0 * wideK, 1.0 * wideK].find((x) => castNow.every((c) => Math.abs(c.x - x) > 0.75));
  const popScale =
    1.0 + interpolate(elapsedFrames, [0, 14, 26], [-0.4, 0.06, 0], { extrapolateRight: 'clamp' });

  return (
    <ThreeCanvas width={vw} height={vh} camera={{ fov: 46 }}>
      <CameraRig pos={[camX, camY, camZ]} lookAt={[lookX, lookY, lookZ]} />
      <ambientLight intensity={(outdoor ? 1.1 : 0.95) * tod.amb} color={tod.tint} />
      <directionalLight position={[5, 11, 8]} intensity={1.35 * (0.6 + 0.4 * tod.amb)} color={tod.tint} />
      <directionalLight position={[-6, 7, 4]} intensity={0.7} color="#fde68a" />
      <pointLight position={[1.5, 1.5, 1.5]} intensity={0.8} color={accent} />

      <mesh position={[0, FLOOR_Y, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[40, 40]} />
        <meshStandardMaterial color={theme.floor} roughness={0.8} />
      </mesh>
      {!outdoor && <gridHelper args={[18, 18, shadeHex(theme.floor, 0.85), shadeHex(theme.floor, 0.85)]} position={[0, FLOOR_Y + 0.002, 0]} />}
      <mesh position={[0, 3.35, -3.8]}>
        <boxGeometry args={[40, 14, 0.3]} />
        <meshStandardMaterial color={theme.wall} roughness={0.85} />
      </mesh>
      {!outdoor && <PB p={[0, FLOOR_Y + 0.12, -3.62]} s={[40, 0.24, 0.04]} c={shadeHex(theme.wall, 0.8)} m={0} />}

      {outdoor && <SkyBody tod={tod} frame={frame} />}
      {outdoor && <DriftClouds frame={frame} night={todKey === 'malam'} />}
      {!outdoor && <Bokeh frame={frame} color={shadeHex(accent, 1.25)} seed={Number(seed) % 13} />}
      {NEW_SET_THEMES[setId] ? <NewSet id={setId} frame={frame} accent={accent} /> : <StorySet id={setId} frame={frame} accent={accent} />}
      <SetMotion id={setId} frame={frame} outdoor={outdoor} night={todKey === 'malam'} />
      <SetFillers outdoor={outdoor} wall={theme.wall} accent={accent} setId={setId} />

      {propName && (PROP_LABELS[propName] || propName === 'cube' || propName === 'phone') && (() => {
        const px = freeX !== undefined ? freeX : 0;
        const py = freeX !== undefined ? -0.05 : 1.6;
        const ps = freeX !== undefined ? 0.8 : 0.42;
        return (
          <group position={[px, py + Math.sin(frame / 10) * 0.06, 0.3]} scale={ps}>
            <group rotation={[0, Math.sin(frame / 28) * 0.6, 0]}>
              <group scale={popScale}><SceneProp prop={propName} frame={frame} accent={accent} alert={false} /></group>
            </group>
          </group>
        );
      })()}

      {castNow.map((c, i) => {
        const look = CAST_LOOKS[c.role] || CAST_LOOKS.host;
        const pv = prevSame ? castPrev.find((q) => q.role === c.role) : null;
        const enterX = c.x + (c.x < 0 ? -1.7 : 1.7);
        const fromX = pv ? pv.x : prevSame ? enterX : c.x;
        const x = lerpVal(fromX, c.x, blend);
        const appear = pv || !prevSame ? 1 : Math.min(1, blend * 1.4);
        const isSpeaker = i === spIdx && talkingNow;
        const sitting = c.pose === 'sit_typing';
        const bs = (look.bodyScale || 1) * (n >= 3 ? 0.88 : 1);
        const rotY = -x * 0.38;
        const hop = c.pose === 'cheer' || c.pose === 'thumbs_up' ? (Math.sin(frame / 9) * 0.5 + 0.5) * 0.035 : 0;
        const emoteType = EMOTE_TYPES.includes(c.emote) ? c.emote : isSpeaker || n === 1 ? EMO_EMOTE[c.emotion] : null;
        const headTop = 1.55 * bs + (look.headScale > 1 ? 0.25 : 0) + (look.hat === 'hijab' || look.hairStyle === 'bun' ? 0.1 : 0);
        const eyeScaleY = blinkPhase > 0.94 && blinkPhase < 0.985 ? 0.12 : 1.0;
        return (
          <group key={`${c.role}-${i}`}>
            <mesh position={[x, FLOOR_Y + 0.012, 0.0]} rotation={[-Math.PI / 2, 0, 0]} scale={[bs * Math.max(0.5, 1 - hop * 0.9) * appear, bs * Math.max(0.5, 1 - hop * 0.9) * appear, 1]}>
              <circleGeometry args={[0.5, 28]} />
              <meshBasicMaterial color="#000000" transparent opacity={Math.max(0.12, 0.36 - hop * 0.6)} />
            </mesh>
            {sitting && <SeatDesk x={x} accent={accent} />}
            <group scale={appear}>
              <MascotCharacter
                position={[x, sitting ? 0 : 0 + hop, 0]}
                rotationY={sitting ? 0 : rotY}
                posture={sitting ? 'sitting' : 'standing'}
                pose={c.pose}
                prevPose={pv ? pv.pose : c.pose}
                poseBlend={blend}
                isTalking={isSpeaker}
                talkWave={isSpeaker ? rawWave : 0}
                lipData={lipData && isSpeaker}
                mouthWide={mouthWideNow}
                emph={isSpeaker ? emphNow : 0}
                eyeScaleY={eyeScaleY}
                frame={frame + i * 7}
                accentColor={accent}
                look={look}
                emotion={c.emotion}
                bodyScale={bs}
                trait={ROLE_TRAIT[c.role] || 'ceria'}
              />
            </group>
            {emoteType && !isOutro && (
              <group position={[x + (c.x >= 0 ? 0.62 : -0.62) * bs, 0.95 * bs + 0.12 + hop, 0.35]}>
                <Emote type={emoteType} frame={frame} age={elapsedFrames} />
              </group>
            )}
          </group>
        );
      })}
    </ThreeCanvas>
  );
};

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
    if (cur.length >= 5 || len >= 30 || (/[.,!?;:…]$/.test(w) && cur.length >= 3) || (/[.!?…]$/.test(w) && cur.length >= 2)) flush();
  }
  flush();
  // gabungkan potongan 1 kata pendek ke tetangganya
  for (let i = chunks.length - 1; i > 0; i--) {
    if (chunks[i].length <= 2 && chunks[i].join(' ').length <= 12 && chunks[i - 1].length < 5) {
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
  const { width: vw, height: vh } = useVideoConfig();
  const wide = vw > vh;
  const age = Math.max(0, frame - from);
  const pop = interpolate(age, [0, 3, 7], [0.78, 1.08, 1], { extrapolateRight: 'clamp' });
  const hl = String(highlight || '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const parts = String(text).split(' ');
  return (
    <div
      style={{
        position: 'absolute',
        bottom: wide ? 52 : 470,
        left: wide ? 120 : 40,
        right: wide ? 120 : 150,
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
          padding: wide ? '10px 30px 12px' : '14px 34px 18px',
          textAlign: 'center',
          fontSize: wide ? 56 : 78,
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
  const { width: vw, height: vh } = useVideoConfig();
  const wide = vw > vh;
  if (!label) return null;
  const age = Math.max(0, frame - from);
  const pop = interpolate(age, [0, 5, 10], [0, 1.12, 1], { extrapolateRight: 'clamp' });
  return (
    <div style={{ position: 'absolute', left: wide ? 70 : 48, bottom: wide ? 190 : 700, zIndex: 24, transform: `scale(${pop}) rotate(-3deg)`, transformOrigin: 'left center' }}>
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
  seriesName = '',
  place = 'modern_studio',
  stageMode = 'presenter_stage',
  scenes = [],
  subtitles = [],
  mouthOpen = [],
  mouthWide = [],
  mouthEmph = [],
  hookText = '',
  thumbTitle = '',
  thumbRibbon = '',
  outroTitle = 'Simpan Video Ini Biar Gak Salah Paham Lagi!',
  outroDesc = 'Follow akun INFINITE IT untuk edukasi teknologi singkat dan mudah dipahami.',
}) => {
  const frame = useCurrentFrame();
  const { fps, width: vw, height: vh } = useVideoConfig();
  const wide = vw > vh;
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

  const storySeed = Array.from(String(hookText || '') + String(topicBadge || '')).reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) % 100003, 7);
  const storyMode = timeline.some((s) => Array.isArray(s.cast) && s.cast.length > 0);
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
        {storyMode ? (
          <StoryScene3D
            sec={sec}
            voiceEndSec={voiceEndSec}
            mouthOpen={mouthOpen}
            mouthWide={mouthWide}
            mouthEmph={mouthEmph}
            isOutro={isOutro}
            activeStep={activeStep}
            prevStep={prevStep}
            sceneProgress={sceneProgress}
            seed={storySeed}
          />
        ) : (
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
        )}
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
          opacity: thumbTitle ? 0 : 1,
          position: 'absolute',
          top: wide ? 22 : 68,
          left: 0,
          right: 0,
          transform: wide ? 'scale(0.72)' : undefined,
          transformOrigin: 'top center',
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
      {showHook && !thumbTitle && (
        <div
          style={{
            position: 'absolute',
            top: wide ? 150 : 235,
            left: wide ? 300 : 50,
            right: wide ? 300 : 50,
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
              fontSize: wide ? 50 : 58,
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

      {/* Kartu judul seri (3 detik pertama) */}
      {seriesName && sec < 3.6 && !thumbTitle && (
        <div style={{ position: 'absolute', top: wide ? 128 : 150, left: 0, right: 0, display: 'flex', justifyContent: 'center', zIndex: 29, opacity: interpolate(sec, [0, 0.35, 2.9, 3.5], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }), transform: `translateY(${interpolate(hookPop, [0, 1], [-24, 0])}px)` }}>
          <div style={{ background: 'linear-gradient(180deg,#14532d,#052e16)', border: '4px solid #fde047', borderRadius: 20, padding: '8px 30px', textAlign: 'center', boxShadow: '0 10px 30px rgba(0,0,0,.45)' }}>
            <div style={{ color: '#fde047', fontSize: 22, fontWeight: 900, letterSpacing: 4 }}>SERI</div>
            <div style={{ color: '#fff', fontSize: 38, fontWeight: 900, lineHeight: 1.05 }}>{String(seriesName).toUpperCase()}</div>
          </div>
        </div>
      )}

      {/* Kartu UI Interaktif */}
      {hasInteractiveUI && (
        <div
          style={{
            position: 'absolute',
            top: wide ? 120 : 225,
            left: wide ? 420 : 52,
            right: wide ? 420 : 52,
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
            padding: wide ? '0 420px' : '0 55px',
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

      {/* Thumbnail video panjang (landscape): judul besar di kiri */}
      {thumbTitle && (
        <AbsoluteFill style={{ zIndex: 60, background: 'linear-gradient(90deg, rgba(8,12,28,0.88) 0%, rgba(8,12,28,0.55) 42%, rgba(8,12,28,0) 68%)' }}>
          <div style={{ position: 'absolute', left: 70, top: 120, width: 960, display: 'flex', flexDirection: 'column', gap: 22 }}>
            <div style={{ alignSelf: 'flex-start', background: '#ef4444', color: '#fff', fontSize: 40, fontWeight: 900, letterSpacing: 3, padding: '6px 26px', borderRadius: 999 }}>
              {String(resolvedBadge)}
            </div>
            <div style={{ color: '#facc15', fontSize: wide ? 150 : 110, fontWeight: 900, lineHeight: 1.0, textTransform: 'uppercase', WebkitTextStroke: '10px #0b1020', paintOrder: 'stroke fill', textShadow: '0 12px 34px rgba(0,0,0,0.7)' }}>
              {String(thumbTitle)}
            </div>
            {thumbRibbon ? (
              <div style={{ alignSelf: 'flex-start', background: '#ffffff', color: '#0f172a', fontSize: 62, fontWeight: 900, padding: '8px 30px', borderRadius: 18, transform: 'rotate(-2deg)', textTransform: 'uppercase' }}>
                {String(thumbRibbon)}
              </div>
            ) : null}
          </div>
          <div style={{ position: 'absolute', right: 40, top: 28, background: '#0f172a', border: '3px solid #38bdf8', color: '#fff', fontSize: 40, fontWeight: 900, padding: '8px 26px', borderRadius: 999 }}>
            INFINITE <span style={{ color: '#38bdf8' }}>IT</span>
          </div>
        </AbsoluteFill>
      )}

      {/* Label benda + subtitle pendek (2-3 kata) yang ikut ritme suara */}
      {!isOutro && activeStep && !thumbTitle && (() => {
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

// ============================================================================
// THUMBNAIL (cadangan otomatis bila model gambar Gemini tidak tersedia).
// Dirender sebagai gambar diam lewat composition "Thumbnail".
// ============================================================================
const splitTitleLines = (t) => {
  const w = String(t || '').trim().split(/\s+/).filter(Boolean);
  if (w.length <= 1) return [w.join(' ')];
  if (w.length === 2) return w;
  let best = 0;
  let bestDiff = 1e9;
  for (let i = 1; i < w.length; i++) {
    const a = w.slice(0, i).join(' ').length;
    const b = w.slice(i).join(' ').length;
    if (Math.abs(a - b) < bestDiff) { bestDiff = Math.abs(a - b); best = i; }
  }
  return [w.slice(0, best).join(' '), w.slice(best).join(' ')];
};

export const ThumbnailCover = ({ title = '', ribbon = '', badge = '', brand = 'INFINITE IT', scene = null, seed = 7, refMode = false }) => {
  const base = scene || {};
  const cast0 = Array.isArray(base.cast) && base.cast.length ? base.cast.slice(0, 2) : [{ role: 'host', slot: 'C' }];
  const cast = cast0.map((c, i) => ({
    ...c,
    slot: cast0.length === 1 ? 'C' : i === 0 ? 'CL' : 'CR',
    pose: refMode ? 'stand_explain' : i === 0 ? 'shocked_alert' : c.pose && c.pose !== 'present' ? c.pose : 'think',
    emotion: refMode ? 'senang' : i === 0 ? 'kaget' : c.emotion || 'bingung',
    emote: refMode ? null : i === 0 ? 'alert' : c.emote || null,
  }));
  const step = {
    ...base,
    cast: refMode ? [{ role: 'host', slot: 'C', pose: 'stand_explain', emotion: 'senang' }] : cast,
    set: refMode ? 'studio' : base.set || 'ruang_tamu',
    waktu: 'siang',
    start: 0, end: 6, shot: 'standard', speaker: null, ui: null, subtitle: '', highlight: '',
  };
  const lines = splitTitleLines(String(title).toUpperCase());
  const maxLen = Math.max(4, ...lines.map((l) => l.length));
  const fs = Math.max(90, Math.min(150, Math.floor(960 / (maxLen * 0.8))));
  const stroke = { color: '#fde047', WebkitTextStroke: '16px #7f1d1d', paintOrder: 'stroke fill', textShadow: '0 10px 0 #450a0a, 0 22px 40px rgba(0,0,0,.55)', whiteSpace: 'nowrap' };
  return (
    <AbsoluteFill style={{ backgroundColor: '#0f172a', fontFamily: 'Impact, "Arial Black", "DejaVu Sans", sans-serif' }}>
      <AbsoluteFill style={{ transform: refMode ? 'none' : 'translateY(150px)' }}>
        <StoryScene3D sec={2.4} voiceEndSec={30} mouthOpen={[]} mouthWide={[]} mouthEmph={[]} isOutro={false}
          activeStep={step} prevStep={null} sceneProgress={0.5} seed={seed} />
      </AbsoluteFill>
      {!refMode && (
        <>
          <AbsoluteFill style={{ background: 'linear-gradient(180deg, #0f172a 0%, rgba(15,23,42,.88) 8%, rgba(15,23,42,.35) 24%, rgba(2,6,23,0) 36%, rgba(2,6,23,0) 70%, rgba(2,6,23,.6) 100%)' }} />
          <div style={{ position: 'absolute', top: 70, left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
            <div style={{ background: '#0b1220', border: '5px solid #38bdf8', color: '#fff', fontWeight: 900, fontSize: 52, padding: '8px 44px', borderRadius: 999, letterSpacing: 3, boxShadow: '0 8px 30px rgba(56,189,248,.45)' }}>
              {brand.replace(/\s+IT$/i, '')} <span style={{ color: '#38bdf8' }}>IT</span>
            </div>
            {badge ? (
              <div style={{ background: '#dc2626', color: '#fff', fontWeight: 900, fontSize: 34, padding: '6px 30px', borderRadius: 999, border: '3px solid #fecaca' }}>{String(badge).toUpperCase()}</div>
            ) : null}
          </div>
          <div style={{ position: 'absolute', top: 280, left: 20, right: 20, textAlign: 'center', transform: 'rotate(-2deg)' }}>
            {lines.map((l, i) => (
              <div key={i} style={{ fontSize: fs, lineHeight: 1.02, fontWeight: 900, ...stroke }}>{l}</div>
            ))}
          </div>
          {ribbon ? (
            <div style={{ position: 'absolute', left: 40, right: 40, bottom: 90, transform: 'rotate(-3deg)', background: 'linear-gradient(180deg,#ef4444,#b91c1c)', border: '8px solid #fff', borderRadius: 30, padding: '24px 30px', textAlign: 'center', boxShadow: '0 20px 50px rgba(0,0,0,.6)' }}>
              <div style={{ color: '#fff', fontWeight: 900, fontSize: Math.min(105, Math.floor(880 / (Math.max(...splitTitleLines(ribbon).map((l) => l.length), 6) * 0.78))), lineHeight: 1.02, fontStyle: 'italic', whiteSpace: 'nowrap', textShadow: '0 6px 0 #7f1d1d' }}>
                {splitTitleLines(String(ribbon).toUpperCase()).map((l, i) => <div key={i} style={i === 1 ? { color: '#fde047' } : null}>{l}</div>)}
              </div>
            </div>
          ) : null}
        </>
      )}
    </AbsoluteFill>
  );
};
