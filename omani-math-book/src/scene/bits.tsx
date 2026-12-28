import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import { box, canvas, UI, wrap } from './draw';
import { useModel } from './Model';

export function toTexture(c: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
/** خامة قماشية تُعاد رسمًا عند تغيّر المفتاح. */
/** glb: لوجه داخل نموذج GLB، حيث محور V مقلوب عن المعتاد في three. */
export function useCanvasTexture(w: number, h: number, key: string, paint: (g: CanvasRenderingContext2D) => void, glb = false) {
  const t = useMemo(() => { const [c, g] = canvas(w, h); paint(g); const x = toTexture(c); x.flipY = !glb; return x; }, [w, h, key]); // eslint-disable-line
  useEffect(() => () => t.dispose(), [t]);
  return t;
}

interface PlateProps { text: string; width?: number; height?: number; bg?: string; fg?: string; border?: string; size?: number; onClick?: () => void; position?: [number, number, number]; rotation?: [number, number, number]; name?: string; thick?: number; glow?: number }
/** لافتة ورقية ذات سماكة، نصها عربي. النص يُصغَّر حتى يتسع. */
export function Plate({ text, width = 1.4, height = 0.4, bg = '#fff', fg = '#0a3f73', border = '#005bac', size = 0.55, onClick, thick = 0.04, glow = 0, ...p }: PlateProps) {
  const H = 256, W = Math.round((H * width) / height);
  const tex = useCanvasTexture(W, H, [text, bg, fg, border, size].join('|'), (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, W, H); box(g, 10, 10, W - 20, H - 20, 34, undefined, border, 9);
    let f = H * size, lines: string[] = [];
    for (; f > 20; f -= 4) { g.font = `800 ${f}px ${UI}`; lines = text.split('\n').flatMap((l) => wrap(g, l, W - 60)); if (lines.length * f * 1.3 <= H - 24 && lines.every((l) => g.measureText(l).width <= W - 56)) break; }
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; lines.forEach((l, i) => g.fillText(l, W / 2, H / 2 + (i - (lines.length - 1) / 2) * f * 1.3 + f * 0.04));
  });
  const ref = useRef<THREE.Group>(null), hover = useHover(!!onClick);
  useFrame((_, dt) => { if (ref.current) { const s = THREE.MathUtils.damp(ref.current.scale.x, hover.on ? 1.07 : 1, 12, dt); ref.current.scale.setScalar(s); } });
  return (
    <group {...p}><group ref={ref} {...hover.bind} onClick={onClick && ((e) => { e.stopPropagation(); onClick(); })}>
      <mesh castShadow receiveShadow><boxGeometry args={[width, height, thick]} /><meshStandardMaterial color={border} roughness={0.7} /></mesh>
      <mesh position-z={thick / 2 + 0.004}><planeGeometry args={[width, height]} /><meshStandardMaterial map={tex} roughness={0.75} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={0.18 + glow} /></mesh>
    </group></group>
  );
}

export function useHover(enabled: boolean) {
  const [on, set] = useState(false);
  useEffect(() => { if (!on || !enabled) return; document.body.style.cursor = 'pointer'; return () => { document.body.style.cursor = ''; }; }, [on, enabled]);
  return { on: on && enabled, bind: enabled ? { onPointerOver: (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); set(true); }, onPointerOut: () => set(false) } : {} };
}

/** مؤقتات gsap تُلغى تلقائيًا عند إزالة المكوّن. */
export function useGsap(run: () => void, deps: unknown[]) {
  useEffect(() => { const c = gsap.context(run); return () => c.revert(); }, deps); // eslint-disable-line
}

/** ينبثق من الصفحة مسطحًا ثم ينتصب، كعناصر الكتب المجسّمة. */
export function PopUp({ delay = 0, children, fold = false, ...p }: { delay?: number; children: ReactNode; fold?: boolean; position?: [number, number, number]; rotation?: [number, number, number]; scale?: number; name?: string }) {
  const r = useRef<THREE.Group>(null);
  useEffect(() => {
    const g = r.current!;
    const t = fold
      ? gsap.fromTo(g.rotation, { x: -Math.PI / 2 + 0.02 }, { x: 0, duration: 0.95, delay, ease: 'back.out(1.5)' })
      : gsap.fromTo(g.scale, { x: 0.6, y: 0.001, z: 0.6 }, { x: 1, y: 1, z: 1, duration: 0.8, delay, ease: 'back.out(1.7)' });
    return () => { t.kill(); };
  }, []); // eslint-disable-line
  return <group {...p}><group ref={r}>{children}</group></group>;
}

/** قصاصة ورقية بسماكة وحافة بيضاء. shape بوحدات المشهد. */
export function Cutout({ points, color, edge = '#fbf7ec', depth = 0.05, curve = true, ...p }: { points: [number, number][]; color: string; edge?: string; depth?: number; curve?: boolean; position?: [number, number, number]; rotation?: [number, number, number]; scale?: number }) {
  const geo = useMemo(() => {
    const s = new THREE.Shape(), v = points.map(([x, y]) => new THREE.Vector2(x, y));
    if (curve) { s.moveTo(v[0].x, 0); s.lineTo(v[0].x, v[0].y); s.splineThru(v.slice(1)); s.lineTo(v[v.length - 1].x, 0); } else s.setFromPoints(v);
    s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1, curveSegments: 10 });
  }, [points, depth, curve]);
  useEffect(() => () => geo.dispose(), [geo]);
  return <mesh geometry={geo} castShadow receiveShadow {...p}><meshStandardMaterial attach="material-0" color={color} roughness={0.95} /><meshStandardMaterial attach="material-1" color={edge} roughness={1} /></mesh>;
}

const V = new THREE.Vector3(), PL = new THREE.Plane(), RC = new THREE.Raycaster(), N2 = new THREE.Vector2();
export interface DragHandlers { enabled?: boolean; onStart?(): void; onTap?(): void; onDrop?(screen: { x: number; y: number }, near: (o: THREE.Object3D | THREE.Vector3 | null, px?: number) => number): boolean | void; onMove?(screen: { x: number; y: number }): void }
/** سحب بالفأرة أو اللمس على مستوى يواجه الكاميرا. onDrop يعيد true إن قُبل الإفلات، وإلا عاد العنصر إلى مكانه. */
export function useDrag(ref: RefObject<THREE.Object3D | null>, h: DragHandlers) {
  const { camera, gl } = useThree(), live = useRef(h); live.current = h;
  const busy = useRef(false);
  return {
    onPointerDown(e: ThreeEvent<PointerEvent>) {
      if (live.current.enabled === false || busy.current) return;
      e.stopPropagation(); busy.current = true;
      const o = ref.current!, home = o.position.clone(), id = e.pointerId, sx = e.clientX, sy = e.clientY; let moved = false;
      const grab = e.point.clone(), world = o.getWorldPosition(new THREE.Vector3()), off = world.clone().sub(grab);
      PL.setFromNormalAndCoplanarPoint(camera.getWorldDirection(V).negate(), grab); const plane = PL.clone();
      const at = (ev: PointerEvent) => { const r = gl.domElement.getBoundingClientRect(); N2.set(((ev.clientX - r.left) / r.width) * 2 - 1, 1 - ((ev.clientY - r.top) / r.height) * 2); RC.setFromCamera(N2, camera); return RC.ray.intersectPlane(plane, V); };
      const move = (ev: PointerEvent) => {
        if (ev.pointerId !== id) return;
        if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 7) { moved = true; document.body.style.cursor = 'grabbing'; gsap.killTweensOf(o.position); live.current.onStart?.(); }
        if (!moved) return;
        const p = at(ev); if (p) { p.add(off); o.parent!.worldToLocal(p); o.position.copy(p); live.current.onMove?.({ x: ev.clientX, y: ev.clientY }); }
      };
      const end = (ev: PointerEvent) => {
        if (ev.pointerId !== id) return;
        removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); document.body.style.cursor = ''; busy.current = false;
        if (!moved) { if (ev.type === 'pointerup') live.current.onTap?.(); return; }
        const screen = { x: ev.clientX, y: ev.clientY };
        const near = (t: THREE.Object3D | THREE.Vector3 | null) => { if (!t) return 1e9; const w = t instanceof THREE.Vector3 ? t.clone() : t.getWorldPosition(new THREE.Vector3()); w.project(camera); const r = gl.domElement.getBoundingClientRect(); return Math.hypot(r.left + ((w.x + 1) / 2) * r.width - screen.x, r.top + ((1 - w.y) / 2) * r.height - screen.y); };
        if (ev.type !== 'pointerup' || !live.current.onDrop?.(screen, near)) gsap.to(o.position, { x: home.x, y: home.y, z: home.z, duration: 0.55, ease: 'back.out(1.3)' });
      };
      addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
    },
  };
}
export const shake = (o: THREE.Object3D | null) => { if (o) gsap.fromTo(o.rotation, { z: -0.16 }, { z: 0, duration: 0.7, ease: 'elastic.out(1.3,.22)' }); };

/** يدوّر محتواه بالسحب الأفقي مع قصور ذاتي، ويقبل النقر. */
export function Spinner({ children, onTap, auto = 0, start = 0, name, spinRef }: { children: ReactNode; onTap?: () => void; auto?: number; start?: number; name?: string; spinRef?: RefObject<{ v: number; hold: boolean } | null> }) {
  const g = useRef<THREE.Group>(null), s = useRef({ v: 0, hold: false, idle: 9 }), gl = useThree((x) => x.gl), hover = useHover(true);
  if (spinRef) spinRef.current = s.current;
  useFrame((_, dt) => { const k = s.current; if (k.hold) return; k.idle += dt; g.current!.rotation.y += (k.v + (k.idle > 2.5 ? auto : 0)) * dt; k.v *= Math.exp(-3 * dt); });
  return (
    <group ref={g} rotation-y={start} name={name} {...hover.bind} onPointerDown={(e) => {
      e.stopPropagation(); let x = e.clientX, moved = 0; const id = e.pointerId, k = s.current, y0 = g.current!; k.hold = true; k.v = 0;
      const mv = (ev: PointerEvent) => { if (ev.pointerId !== id) return; const d = ev.clientX - x; x = ev.clientX; moved += Math.abs(d); y0.rotation.y += d * (6 / gl.domElement.clientWidth); k.v = d * 0.35; };
      const up = (ev: PointerEvent) => { if (ev.pointerId !== id) return; removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); k.hold = false; k.idle = 0; if (moved < 7) { k.v = 0; if (ev.type === 'pointerup') onTap?.(); } };
      addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    }}>{children}</group>
  );
}

/** نافورة نجوم تنطلق عند تغيّر key. */
export function StarBurst({ position = [0, 0.3, 0] as [number, number, number], count = 14, power = 1 }) {
  const star = useModel('star'), g = useRef<THREE.Group>(null), t = useRef(0);
  const parts = useMemo(() => Array.from({ length: count }, (_, i) => { const a = (i / count) * Math.PI * 2 + Math.random(), r = 0.7 + Math.random() * 0.9; return { v: new THREE.Vector3(Math.cos(a) * r, 3 + Math.random() * 1.6, Math.sin(a) * r * 0.6 + 0.3).multiplyScalar(power), s: 0.1 + Math.random() * 0.1, w: 4 + Math.random() * 5, o: star.clone() }; }), []); // eslint-disable-line
  useFrame((_, dt) => { t.current += Math.min(dt, 0.05); const k = t.current; parts.forEach((p, i) => { const c = g.current!.children[i]; c.visible = k < 1.9; c.position.set(p.v.x * k, Math.max(0.05, p.v.y * k - 4.2 * k * k), p.v.z * k); c.rotation.set(0, p.w * k, 0); c.scale.setScalar(p.s * Math.min(1, k * 6, (1.9 - k) * 4)); }); });
  return <group ref={g} position={position}>{parts.map((p, i) => <primitive key={i} object={p.o} />)}</group>;
}
