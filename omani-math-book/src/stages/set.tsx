import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import type { Theme } from '../engine/types';
import { Cutout, PopUp, useCanvasTexture } from '../scene/bits';
import { setStageShot, type Shot } from '../scene/CameraRig';

/** سطح الكتاب المفتوح: كل مرحلة تُبنى فوقه. */
export const FLOOR = 0.235;
export const useCompact = () => useThree((s) => s.size.width < s.size.height);
export function useStageShot(shot: Shot, deps: unknown[] = []) { useEffect(() => { setStageShot(shot); }, deps); useEffect(() => () => setStageShot(null), []); } // eslint-disable-line

const LOOK: Record<Theme, { floor: string; sky: [string, string]; far: string; near: string; flags?: string[] }> = {
  road: { floor: '#e6c88f', sky: ['#8fd0ea', '#fff0cf'], far: '#c08f68', near: '#8dbb5a' },
  lab: { floor: '#dbe9f2', sky: ['#cfe6f3', '#eef7fb'], far: '#9cc7dd', near: '#7fb3cd', flags: ['#c81f5a', '#ffd45c', '#8dc63f', '#005bac'] },
  souq: { floor: '#ead6b4', sky: ['#f7d9a0', '#fdf1d8'], far: '#c99a63', near: '#b47f49', flags: ['#c81f5a', '#fff', '#005bac', '#fff'] },
  gates: { floor: '#d9cfe8', sky: ['#5c6fb1', '#f2c6b0'], far: '#7a6ba8', near: '#a9825f' },
  sea: { floor: '#e9d3a6', sky: ['#8fd3ea', '#e6f7fb'], far: '#4f9fc0', near: '#2f86ad', flags: ['#005bac', '#fff', '#35b8c9', '#ffd45c'] },
  night: { floor: '#cfd6ea', sky: ['#1d2f63', '#6f86c4'], far: '#46589a', near: '#33457f' },
  garden: { floor: '#dcebc4', sky: ['#bfe8f2', '#f4fbe6'], far: '#a5cf86', near: '#74b04e', flags: ['#8dc63f', '#ffd45c', '#ee7fae', '#fff'] },
  podium: { floor: '#d8e6c3', sky: ['#a9dbe8', '#f3f8df'], far: '#8fbf7a', near: '#6fa851', flags: ['#ffd45c', '#c81f5a', '#8dc63f', '#7a4fa0'] },
};
const HILL_FAR: [number, number][] = [[-3, 0.55], [-2.3, 1.15], [-1.7, 0.8], [-0.9, 1.5], [-0.2, 0.85], [0.7, 1.3], [1.5, 0.75], [2.3, 1.22], [3, 0.6]];
const HILL_NEAR: [number, number][] = [[-3, 0.5], [-2.2, 0.62], [-1.2, 0.3], [0, 0.42], [1.1, 0.28], [2.1, 0.6], [3, 0.42]];
const PALM: [number, number][] = [[-0.05, 0], [-0.03, 0.75], [-0.42, 0.6], [-0.2, 0.86], [-0.5, 0.92], [-0.14, 1], [-0.22, 1.24], [0.02, 1.06], [0.24, 1.24], [0.16, 1], [0.5, 0.92], [0.2, 0.86], [0.42, 0.6], [0.04, 0.75], [0.06, 0]];
const TRI: [number, number][] = [[-0.13, 0], [0, -0.26], [0.13, 0]];

/** مسرح ورقي ينتصب من صفحتي الكتاب: خلفية وتلال ونخيل أو أعلام. */
export function PaperSet({ theme, plain = false }: { theme: Theme; plain?: boolean }) {
  const L = LOOK[theme];
  const sky = useCanvasTexture(1024, 440, `sky${theme}`, (g) => {
    const l = g.createLinearGradient(0, 0, 0, 440); l.addColorStop(0, L.sky[0]); l.addColorStop(1, L.sky[1]); g.fillStyle = l; g.fillRect(0, 0, 1024, 440);
    if (theme === 'road' || theme === 'podium' || theme === 'garden') { g.fillStyle = '#ffcf4d'; g.beginPath(); g.arc(800, 120, 56, 0, 7); g.fill(); g.strokeStyle = '#ffcf4d'; g.lineWidth = 9; for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; g.beginPath(); g.moveTo(800 + Math.cos(a) * 72, 120 + Math.sin(a) * 72); g.lineTo(800 + Math.cos(a) * 96, 120 + Math.sin(a) * 96); g.stroke(); } g.fillStyle = 'rgba(255,255,255,.9)'; for (const [x, y, s] of [[190, 100, 1], [470, 70, 0.7]]) for (const [a, b, r] of [[0, 0, 32], [34, -14, 38], [72, 0, 30]]) { g.beginPath(); g.arc(x + a * s, y + b * s, r * s, 0, 7); g.fill(); } }
    if (theme === 'sea') { for (let k = 0; k < 5; k++) { g.fillStyle = `rgba(47,134,173,${0.18 + k * 0.1})`; g.beginPath(); g.moveTo(0, 440); for (let x = 0; x <= 1024; x += 16) g.lineTo(x, 300 + k * 30 + Math.sin(x * 0.03 + k * 1.7) * 9); g.lineTo(1024, 440); g.fill(); } }
    if (theme === 'gates' || theme === 'night') { g.fillStyle = '#fff6d0'; for (let i = 0; i < 40; i++) { g.beginPath(); g.arc((i * 263) % 1024, (i * 97) % 230, 1.5 + (i % 3), 0, 7); g.fill(); } }
    if (theme === 'lab') { g.strokeStyle = 'rgba(0,91,172,.16)'; g.lineWidth = 2; for (let x = 0; x < 1024; x += 40) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 440); g.stroke(); } for (let y = 0; y < 440; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); } }
    if (theme === 'souq') for (let i = 0; i < 6; i++) { const x = 85 + i * 171; g.fillStyle = i % 2 ? '#e8b977' : '#dca35c'; g.beginPath(); g.moveTo(x - 66, 440); g.lineTo(x - 66, 220); g.quadraticCurveTo(x - 60, 120, x, 92); g.quadraticCurveTo(x + 60, 120, x + 66, 220); g.lineTo(x + 66, 440); g.fill(); }
  });
  return (
    <group>
      <PopUp delay={0}><mesh position={[0, 0.0, 0]} receiveShadow><boxGeometry args={[6.02, 0.03, 4.02]} /><meshStandardMaterial color={L.floor} roughness={0.95} /></mesh></PopUp>
      <PopUp fold delay={0.15} position={[0, 0.01, -1.94]}><mesh position-y={1.3} castShadow receiveShadow><boxGeometry args={[6, 2.6, 0.05]} /><meshStandardMaterial color="#fbf7ec" roughness={1} /></mesh><mesh position={[0, 1.3, 0.028]} receiveShadow><planeGeometry args={[5.92, 2.52]} /><meshStandardMaterial map={sky} roughness={1} /></mesh>
        {L.flags && Array.from({ length: 15 }, (_, i) => <Cutout key={i} points={TRI} curve={false} color={L.flags![i % L.flags!.length]} depth={0.02} position={[-2.75 + i * 0.393, 2.52 - Math.sin(((i % 7.5) / 7.5) * Math.PI) * 0.2, 0.09]} />)}
      </PopUp>
      {!plain && theme !== 'lab' && theme !== 'souq' && <PopUp fold delay={0.35} position={[0, 0.01, -1.72]}><Cutout points={HILL_FAR} color={L.far} /></PopUp>}
      {!plain && theme !== 'lab' && theme !== 'souq' && <PopUp fold delay={0.5} position={[0, 0.01, -1.5]}><Cutout points={HILL_NEAR} color={L.near} /></PopUp>}
      {theme === 'road' && [[-2.5, 1], [2.55, 1.1], [-1.75, 0.75]].map(([x, s], i) => <PopUp key={x} fold delay={0.65 + i * 0.1} position={[x, 0.01, -1.32]} scale={s}><Cutout points={PALM} curve={false} color="#4c9a3f" /></PopUp>)}
    </group>
  );
}
/** منصة خشبية مستديرة تحت المعروضات. */
export const Pedestal = ({ r = 0.5, h = 0.12, color = '#fffaf0' }: { r?: number; h?: number; color?: string }) => <mesh position-y={h / 2} castShadow receiveShadow><cylinderGeometry args={[r, r * 1.06, h, 48]} /><meshStandardMaterial color={color} roughness={0.75} /></mesh>;
