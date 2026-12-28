import { useThree, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type ReactNode, type RefObject } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import type { Color, Pt } from '../engine/types';
import { canvas, richFit, richHeight, rich } from '../scene/draw';
import { toTexture, useHover } from '../scene/bits';

export const HEX: Record<Color, string> = { red: '#d6303f', blue: '#2f86d6', green: '#5cab35', yellow: '#ffc928', orange: '#f28c28', purple: '#8a5cc0', pink: '#ee7fae', cyan: '#35b8c9', brown: '#a26a3c', white: '#fbf8ee', gray: '#a9b2ba' };
export const inkOn = (c: Color) => (['yellow', 'white', 'pink', 'gray', 'cyan', 'orange'].includes(c) ? '#22303c' : '#fff');
export interface BoxSize { w: number; h: number }

/** نص على سطح شفاف. size ارتفاع السطر بوحدات المشهد، max أقصى عرض. */
export function Txt({ text, size = 0.2, max = 3, color = '#0a3f73', bg, border, ...p }: { text: string; size?: number; max?: number; color?: string; bg?: string; border?: string; position?: [number, number, number]; rotation?: [number, number, number] }) {
  const t = useMemo(() => {
    const px = 64, [, m] = canvas(4, 4), o = { size: px, weight: 800, color }; let W = 0;
    const lim = (max / size) * px; let H = richHeight(m, text, lim, o); m.font = `800 ${px}px Almarai, sans-serif`;
    // عرض النص الفعلي: يُرسم على لوحة واسعة ثم يُقاس
    const [c0, g0] = canvas(Math.min(4096, Math.ceil(lim) + 20), Math.ceil(H)); rich(g0, text, c0.width / 2, 0, lim, { ...o, align: 'center' });
    const d = g0.getImageData(0, 0, c0.width, c0.height).data; let a = c0.width, b = 0; for (let x = 0; x < c0.width; x += 2) for (let y = 0; y < c0.height; y += 3) if (d[(y * c0.width + x) * 4 + 3] > 30) { a = Math.min(a, x); b = Math.max(b, x); break; }
    const pad = bg ? 34 : 8; W = Math.max(8, b - a) + pad * 2; H += bg ? 14 : 0; const [c, g] = canvas(W, H);
    if (bg) { g.beginPath(); g.roundRect(3, 3, W - 6, H - 6, 26); g.fillStyle = bg; g.fill(); if (border) { g.strokeStyle = border; g.lineWidth = 6; g.stroke(); } }
    g.drawImage(c0, a, 0, Math.max(1, b - a + 2), c0.height, pad, bg ? 7 : 0, Math.max(1, b - a + 2), c0.height);
    return { map: toTexture(c), w: (W / px) * size, h: (H / px) * size };
  }, [text, size, max, color, bg, border]);
  useEffect(() => () => t.map.dispose(), [t]);
  const k = Math.min(1, max / t.w);
  return <mesh {...p} scale={k} renderOrder={3}><planeGeometry args={[t.w, t.h]} /><meshBasicMaterial map={t.map} transparent depthWrite={false} toneMapped={false} polygonOffset polygonOffsetFactor={-2} /></mesh>;
}
/** لوح مؤطّر بخامة مرسومة. px دقة الوحدة الواحدة. */
export function Panel3({ w, h, draw, k, frame = '#a9774a', px = 230, children, onPick, name }: { w: number; h: number; draw(g: CanvasRenderingContext2D, W: number, H: number): void; k: string; frame?: string; px?: number; children?: ReactNode; onPick?(x: number, y: number): void; name?: string }) {
  const map = useMemo(() => { const [c, g] = canvas(Math.round(w * px), Math.round(h * px)); g.fillStyle = '#fffdf6'; g.fillRect(0, 0, c.width, c.height); draw(g, c.width, c.height); return toTexture(c); }, [k, w, h]); // eslint-disable-line
  useEffect(() => () => map.dispose(), [map]);
  return (
    <group>
      <mesh position-z={-0.045} castShadow receiveShadow><boxGeometry args={[w + 0.14, h + 0.14, 0.07]} /><meshStandardMaterial color={frame} roughness={0.7} /></mesh>
      <mesh name={name} receiveShadow onClick={onPick && ((e) => { e.stopPropagation(); if (e.uv) onPick((e.uv.x - 0.5) * w, (e.uv.y - 0.5) * h); })}><planeGeometry args={[w, h]} /><meshStandardMaterial map={map} roughness={0.85} emissive="#fff" emissiveMap={map} emissiveIntensity={0.16} /></mesh>
      {children}
    </group>
  );
}
export const Mat = ({ c, glow = 0, rough = 0.55 }: { c: string; glow?: number; rough?: number }) => <meshStandardMaterial color={c} roughness={rough} emissive={c} emissiveIntensity={glow} />;

/** مضلع مجسّم من نقاط، بحواف مشطوفة خفيفة. */
export function Slab({ pts, depth = 0.08, color, holes, glow = 0, ...p }: { pts: Pt[]; depth?: number; color: string; holes?: Pt[][]; glow?: number; position?: [number, number, number]; onClick?(e: ThreeEvent<MouseEvent>): void; name?: string }) {
  const key = JSON.stringify([pts, holes, depth]);
  const geo = useMemo(() => { const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))); holes?.forEach((h) => s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))))); return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.008, bevelSegments: 1 }); }, [key]); // eslint-disable-line
  useEffect(() => () => geo.dispose(), [geo]);
  return <mesh geometry={geo} castShadow receiveShadow {...p}><Mat c={color} glow={glow} /></mesh>;
}
/** أنبوب بين نقطتين. */
export function Rod({ a, b, r = 0.018, color = '#22303c', name }: { a: [number, number, number]; b: [number, number, number]; r?: number; color?: string; name?: string }) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length(); if (L < 1e-5) return null;
  return <mesh name={name} position={A.add(B).multiplyScalar(0.5)} quaternion={new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())} castShadow><cylinderGeometry args={[r, r, L, 10]} /><Mat c={color} /></mesh>;
}
/** يرتفع قليلًا عند المرور ويقفز عند اللمس. */
export function Tap({ onTap, children, name, on = true, ...p }: { onTap(): void; children: ReactNode; name?: string; on?: boolean; position?: [number, number, number]; rotation?: [number, number, number]; scale?: number }) {
  const r = useRef<THREE.Group>(null), h = useHover(on);
  useEffect(() => { const s = h.on ? 1.05 : 1; const t = gsap.to(r.current!.scale, { x: s, y: s, z: s, duration: 0.2 }); return () => { t.kill(); }; }, [h.on]);
  return <group {...p}><group ref={r} name={name} {...h.bind} onClick={(e) => { if (e.delta > 8) return; e.stopPropagation(); if (!on) return; gsap.fromTo(r.current!.position, { y: 0.12 }, { y: 0, duration: 0.45, ease: 'bounce.out' }); onTap(); }}>{children}</group></group>;
}
const PL = new THREE.Plane(), RC = new THREE.Raycaster(), N2 = new THREE.Vector2();
/** سحب يعيد موضع الإصبع في إحداثيات المجموعة ref، على مستوى سطحها. */
export function useGrab(ref: RefObject<THREE.Object3D | null>, move: (p: THREE.Vector3) => void, end?: () => void, on = true) {
  const { camera, gl } = useThree(), live = useRef({ move, end }); live.current = { move, end }; const h = useHover(on);
  return {
    ...h.bind,
    onPointerDown(e: ThreeEvent<PointerEvent>) {
      if (!on) return; e.stopPropagation(); const o = ref.current!, id = e.pointerId, n = new THREE.Vector3(0, 0, 1).transformDirection(o.matrixWorld);
      PL.setFromNormalAndCoplanarPoint(n, e.point); const plane = PL.clone();
      const at = (ev: PointerEvent) => { if (ev.pointerId !== id) return; const r = gl.domElement.getBoundingClientRect(); N2.set(((ev.clientX - r.left) / r.width) * 2 - 1, 1 - ((ev.clientY - r.top) / r.height) * 2); RC.setFromCamera(N2, camera); const p = RC.ray.intersectPlane(plane, new THREE.Vector3()); if (p) live.current.move(o.worldToLocal(p)); };
      const up = (ev: PointerEvent) => { if (ev.pointerId !== id) return; removeEventListener('pointermove', at); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); live.current.end?.(); };
      addEventListener('pointermove', at); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    },
  };
}
export { richFit };
