import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import type { Board, Color, Prop, Task } from '../engine/types';
import { ar } from '../engine/numbers';
import { pourMove, reveal, useT } from '../engine/tasks';
import { solid } from '../engine/solids';
import { sfx } from '../engine/audio';
import { Plate, Spinner as Turn, useCanvasTexture } from '../scene/bits';
import { Fitted } from '../scene/Model';
import { UI } from '../scene/draw';
import { HEX, Mat, richFit, Rod, Tap, Txt, type BoxSize } from './base';

type B<K extends Board['type']> = Extract<Board, { type: K }> & BoxSize & { task: Task | null };
const Cyl = ({ r, r2 = r, h, y = h / 2, c, seg = 28, glow = 0, rough }: { r: number; r2?: number; h: number; y?: number; c: string; seg?: number; glow?: number; rough?: number }) => <mesh position-y={y} castShadow receiveShadow><cylinderGeometry args={[r, r2, h, seg]} /><Mat c={c} glow={glow} rough={rough} /></mesh>;
const Ball = ({ r, p = [0, r, 0], s = [1, 1, 1], c, rough }: { r: number; p?: [number, number, number]; s?: [number, number, number]; c: string; rough?: number }) => <mesh position={p} scale={s} castShadow><sphereGeometry args={[r, 24, 18]} /><Mat c={c} rough={rough} /></mesh>;

/** مجسمات بسيطة تُبنى بالكود، ارتفاعها نحو وحدة وقاعدتها عند الصفر. */
export function PropMesh({ prop, color = 'red' }: { prop: Prop; color?: Color }) {
  const c = HEX[color];
  switch (prop) {
    case 'mushroom': return <group><Cyl r={0.15} r2={0.19} h={0.5} c="#f3e6cf" /><mesh position-y={0.45} scale-y={0.75} castShadow><sphereGeometry args={[0.42, 28, 14, 0, 6.3, 0, Math.PI / 2]} /><meshStandardMaterial color="#c89f72" roughness={0.6} side={2} /></mesh><Cyl r={0.4} h={0.03} y={0.45} c="#ead6b8" /></group>;
    case 'leek': return <group rotation-z={-0.15}><Cyl r={0.1} r2={0.13} h={0.55} c="#f4f3e2" /><Cyl r={0.13} r2={0.1} h={0.25} y={0.67} c="#b9d98a" />{[-0.45, -0.15, 0.2, 0.5].map((a, i) => <mesh key={a} position={[a * 0.3, 0.98, i % 2 ? 0.05 : -0.05]} rotation-z={-a * 0.9} castShadow><boxGeometry args={[0.12, 0.55, 0.03]} /><Mat c={i % 2 ? '#4c9a3f' : '#3c8233'} /></mesh>)}</group>;
    case 'garlic': return <group>{[0, 1, 2, 3, 4, 5].map((i) => <Ball key={i} r={0.24} p={[Math.cos(i * 1.047) * 0.15, 0.28, Math.sin(i * 1.047) * 0.15]} s={[0.8, 1.2, 0.8]} c="#f6efe4" />)}<Cyl r={0.03} r2={0.13} h={0.35} y={0.66} c="#efe2cf" /></group>;
    case 'egg': return <group><Ball r={0.32} p={[0, 0.42, 0]} s={[1, 1.3, 1]} c="#f0d9bd" rough={0.4} /><Cyl r={0.2} r2={0.26} h={0.14} c="#8fb7d9" /></group>;
    case 'can': return <group><Cyl r={0.4} h={0.8} c="#c9d1d8" rough={0.3} /><Cyl r={0.41} h={0.5} y={0.4} c={c} /><Cyl r={0.36} h={0.02} y={0.81} c={c} glow={0.1} /><mesh position-y={0.8} rotation-x={0.25}><torusGeometry args={[0.4, 0.018, 8, 40, Math.PI]} /><Mat c="#7c8790" /></mesh></group>;
    case 'butter': return <group><mesh position-y={0.2} castShadow><boxGeometry args={[0.95, 0.4, 0.5]} /><Mat c="#ffe27a" /></mesh><mesh position={[0.2, 0.2, 0]} castShadow><boxGeometry args={[0.6, 0.43, 0.53]} /><Mat c="#e8f0f6" rough={0.35} /></mesh></group>;
    case 'coin': return <group><mesh position-y={0.42} rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[0.42, 0.42, 0.08, 40]} /><meshStandardMaterial color={color === 'brown' ? '#b8763a' : '#c9d0d6'} metalness={0.75} roughness={0.3} /></mesh><mesh position={[0, 0.42, 0.045]}><torusGeometry args={[0.35, 0.02, 8, 40]} /><meshStandardMaterial color={color === 'brown' ? '#8c5423' : '#9aa4ac'} metalness={0.7} roughness={0.35} /></mesh></group>;
    case 'marble': return <Ball r={0.3} c={c} rough={0.12} />;
    case 'flour': return <group><mesh position-y={0.42} castShadow><boxGeometry args={[0.6, 0.84, 0.38]} /><Mat c="#f4ead6" /></mesh><mesh position={[0, 0.44, 0.195]}><planeGeometry args={[0.45, 0.4]} /><Mat c="#d6a23f" /></mesh><mesh position-y={0.88} castShadow><boxGeometry args={[0.6, 0.08, 0.2]} /><Mat c="#e6d6b5" /></mesh></group>;
    case 'milk': return <group><Cyl r={0.27} h={0.62} c="#fdfdfb" rough={0.25} /><Cyl r={0.12} r2={0.27} h={0.2} y={0.72} c="#fdfdfb" rough={0.25} /><Cyl r={0.13} h={0.12} y={0.88} c="#2f86d6" /></group>;
    case 'purse': return <group><Ball r={0.42} p={[0, 0.36, 0]} s={[1, 0.85, 0.7]} c={c} /><Cyl r={0.2} r2={0.16} h={0.16} y={0.76} c={c} /><mesh position-y={0.69} rotation-x={Math.PI / 2}><torusGeometry args={[0.17, 0.03, 8, 30]} /><Mat c="#ffd45c" /></mesh></group>;
    case 'book': return <group><mesh position-y={0.45} castShadow><boxGeometry args={[0.65, 0.9, 0.16]} /><Mat c={c} /></mesh><mesh position={[0.02, 0.45, 0]}><boxGeometry args={[0.64, 0.85, 0.12]} /><Mat c="#fff" /></mesh></group>;
    case 'phone': return <group><mesh position-y={0.45} castShadow><boxGeometry args={[0.45, 0.9, 0.06]} /><Mat c="#22303c" /></mesh><mesh position={[0, 0.45, 0.032]}><planeGeometry args={[0.39, 0.76]} /><Mat c="#9fe0f0" glow={0.5} /></mesh></group>;
    case 'dice': return <Dice c={c} />;
    case 'gallon': return <group><Cyl r={0.34} h={0.62} c={c} rough={0.3} /><Cyl r={0.12} r2={0.34} h={0.2} y={0.72} c={c} rough={0.3} /><Cyl r={0.12} h={0.1} y={0.87} c="#fff" /><mesh position={[0.27, 0.66, 0]} rotation-z={-0.5}><torusGeometry args={[0.13, 0.035, 8, 24]} /><Mat c={c} /></mesh></group>;
    case 'watch': return <group><Cyl r={0.36} h={0.12} y={0.5} c="#22303c" /><mesh position-y={0.42} rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[0.36, 0.36, 0.12, 40]} /><Mat c="#ffd45c" /></mesh><mesh position={[0, 0.42, 0.065]}><circleGeometry args={[0.3, 40]} /><Mat c="#fff" glow={0.2} /></mesh><mesh position={[0, 0.5, 0.08]}><boxGeometry args={[0.03, 0.2, 0.02]} /><Mat c="#c81f5a" /></mesh><Cyl r={0.05} h={0.12} y={0.84} c="#22303c" /></group>;
    case 'runner': return <group><Ball r={0.14} p={[0, 0.9, 0]} c="#c99266" /><mesh position-y={0.58} rotation-z={0.12} castShadow><capsuleGeometry args={[0.13, 0.26, 6, 16]} /><Mat c={c} /></mesh>{[[0.12, 0.7], [-0.12, -0.7]].map(([x, r]) => <group key={x}><mesh position={[x * 1.6, 0.22, 0]} rotation-z={r} castShadow><capsuleGeometry args={[0.055, 0.36, 6, 12]} /><Mat c="#22303c" /></mesh><mesh position={[-x * 1.7, 0.6, 0.08]} rotation-z={r * 1.3} castShadow><capsuleGeometry args={[0.04, 0.26, 6, 12]} /><Mat c="#c99266" /></mesh></group>)}</group>;
    case 'fish': return <group position-y={0.35}><Ball r={0.3} p={[0, 0, 0]} s={[1.5, 0.8, 0.5]} c={c} rough={0.3} /><mesh position-x={0.52} rotation-z={Math.PI / 2} castShadow><coneGeometry args={[0.22, 0.28, 4]} /><Mat c={c} /></mesh><Ball r={0.04} p={[-0.3, 0.07, 0.12]} c="#16212b" /></group>;
  }
}
function Dice({ c }: { c: string }) { const P: [number, number, number][] = [[0, 0.7, 0.36], [0, 1.06 - 0.35, 0], [0.18, 0.18, 0.36], [-0.18, 0.52, 0.36], [0.18, 0.52, 0.36], [-0.18, 0.18, 0.36]]; return <group><mesh position-y={0.35} castShadow><boxGeometry args={[0.7, 0.7, 0.7]} /><Mat c={c} /></mesh>{P.slice(2).map((p, i) => <mesh key={i} position={p} scale={[1, 1, 0.3]}><sphereGeometry args={[0.07, 14, 10]} /><Mat c="#fff" /></mesh>)}<mesh position={[0, 0.7, 0]} scale={[1, 0.3, 1]}><sphereGeometry args={[0.09, 14, 10]} /><Mat c="#fff" /></mesh></group>; }

/** معروضات على منصات: السحب يدوّر، واللمس يقفز. */
export function Items({ items, w, h, task }: B<'items'>) {
  const right = useT((s) => s.right), shown = useT((s) => s.shown), n = items.length, per = n > 5 ? Math.ceil(n / 2) : n, rows = Math.ceil(n / per), cw = Math.min(1.5, w / per), rh = h / rows, s = Math.min(cw * 0.8, rh - 0.5);
  return <>{items.map((it, i) => { const r = Math.floor(i / per), inRow = Math.min(per, n - r * per), k = it.n ?? 1; return (
    <group key={i} position={[((inRow - 1) / 2 - (i % per)) * cw, h / 2 - rh * (r + 1), -r * 0.05 + (rows > 1 && r ? 0.35 : 0)]}>
      <Cyl r={cw * 0.4} r2={cw * 0.44} h={0.1} y={0.35} c="#fffaf0" />
      <group position-y={0.4} scale={k > 1 ? 0.8 : 1}><Turn name={`item_${i}`} auto={0.35} start={i * 0.4} onTap={() => sfx('pop')}>{Array.from({ length: Math.min(k, 12) }, (_, q) => { const a = (q / Math.min(k, 12)) * 6.283, d = k > 1 ? s * 0.28 : 0; return <group key={q} position={[Math.cos(a) * d, 0, Math.sin(a) * d]} scale={k > 6 ? 0.36 : k > 1 ? 0.5 : 1}>{it.model ? <Fitted name={it.model} size={s} /> : <group scale={s}><PropMesh prop={it.prop!} color={it.color} /></group>}</group>; })}</Turn></group>
      <Txt text={reveal(it.label, task, { right, shown })} size={Math.min(0.17, cw * 0.17)} max={cw * 0.98} bg="#fff" position={[0, 0.14, cw * 0.46]} />
    </group>); })}</>;
}

/** أكياس شفافة فيها كرات: لمس الكيس يسحب كرة عشوائيًا ويعيدها، ويسجّل عدد السحبات. */
export function Bags({ bags, w, h }: B<'bags'>) {
  const n = bags.length, per = n > 4 ? Math.ceil(n / 2) : n, rows = Math.ceil(n / per), cw = Math.min(1.5, w / per), rh = h / rows, R = Math.min(cw * 0.4, (rh - 0.4) / 2.2);
  return <>{bags.map((b, i) => <group key={i} position={[((per - 1) / 2 - (i % per)) * cw, ((rows - 1) / 2 - Math.floor(i / per)) * rh, 0]}><Bag {...b} R={R} id={i} /></group>)}</>;
}
function Bag({ label, beads, R, id }: { label: string; beads: Partial<Record<Color, number>>; R: number; id: number }) {
  const list = useMemo(() => Object.entries(beads).flatMap(([c, n]) => Array(n).fill(c) as Color[]), [beads]), [got, set] = useState<Color[]>([]), ball = useRef<THREE.Group>(null), r = R * Math.min(0.27, 0.62 / Math.sqrt(list.length)), last = got[got.length - 1];
  const spot = useMemo(() => list.map((_, i) => { const per = Math.max(3, Math.floor((R * 1.3) / (r * 2))), row = Math.floor(i / per), k = i % per; return [(k - (per - 1) / 2) * r * 2.05 + (row % 2 ? r * 0.5 : 0), -R * 0.55 + row * r * 1.9, (i % 2 ? 1 : -1) * r * 0.5] as [number, number, number]; }), [list, R, r]);
  const draw = () => { const c = list[Math.floor(Math.random() * list.length)]; sfx('pick'); set([...got.slice(-29), c]); const o = ball.current!; o.visible = true; gsap.timeline().fromTo(o.position, { y: 0, z: 0 }, { y: R * 1.25, z: R * 0.6, duration: 0.5, ease: 'back.out(1.6)' }).to(o.position, { y: 0, z: 0, duration: 0.5, delay: 0.9 }).set(o, { visible: false }); };
  return (
    <group name={`bag_${id}`} onClick={(e) => { e.stopPropagation(); if (e.delta < 8) draw(); }}>
      <mesh scale={[1, 1, 0.8]}><sphereGeometry args={[R, 32, 24]} /><meshStandardMaterial color="#dff1fb" transparent opacity={0.3} roughness={0.1} depthWrite={false} /></mesh><mesh position-y={R * 0.98} rotation-x={Math.PI / 2}><torusGeometry args={[R * 0.32, R * 0.06, 8, 30]} /><Mat c="#a9774a" /></mesh>
      {list.map((c, i) => <mesh key={i} position={spot[i]} castShadow><sphereGeometry args={[r, 20, 14]} /><Mat c={HEX[c]} rough={0.2} /></mesh>)}
      <group ref={ball} visible={false}><mesh castShadow><sphereGeometry args={[r * 1.35, 20, 14]} /><Mat c={HEX[last ?? 'white']} rough={0.2} glow={0.2} /></mesh></group>
      <Txt text={got.length ? `${label}\nسُحبت ${got.length}` : label} size={0.15} max={R * 2.4} bg="#fff" position={[0, -R - 0.1, R * 0.6]} />
    </group>
  );
}

/** قرص دوّار يتوقف عشوائيًا عند لمسه. */
export function Spinners({ spinners, w, h }: B<'spinner'>) { const n = spinners.length, cw = w / n, R = Math.min(cw * 0.4, h / 2 - 0.25); return <>{spinners.map((s, i) => <group key={i} position={[((n - 1) / 2 - i) * cw, 0.12, 0]}><Wheel parts={s.parts} R={R} id={i} />{s.label && <Txt text={s.label} size={0.18} bg="#fff" position={[0, -R - 0.16, 0.1]} />}</group>)}</>; }
function Wheel({ parts, R, id }: { parts: string[]; R: number; id: number }) {
  const g = useRef<THREE.Group>(null), busy = useRef(false), [res, set] = useState<string | null>(null), n = parts.length, C = ['#2f86d6', '#ffc928', '#5cab35', '#f28c28', '#8a5cc0', '#ee7fae'];
  const face = useCanvasTexture(512, 512, parts.join(), (c) => { c.textAlign = 'center'; c.textBaseline = 'middle'; const uniq = [...new Set(parts)]; parts.forEach((p, i) => { const a = (i / n) * Math.PI * 2 - Math.PI / 2, d = (Math.PI * 2) / n; c.fillStyle = C[uniq.indexOf(p) % 6]; c.beginPath(); c.moveTo(256, 256); c.arc(256, 256, 256, a - d / 2, a + d / 2); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 6; c.stroke(); c.fillStyle = '#16212b'; c.font = `800 80px ${UI}`; c.fillText(ar(p), 256 + Math.cos(a) * 165, 256 + Math.sin(a) * 165); }); });
  const go = () => { if (busy.current) return; busy.current = true; set(null); sfx('gears'); const k = Math.floor(Math.random() * n), o = g.current!, turn = Math.PI * 2, now = o.rotation.z, to = Math.ceil(now / turn) * turn + turn * 3 + (k / n) * turn; gsap.to(o.rotation, { z: to, duration: 2.2, ease: 'power3.out', onComplete: () => { busy.current = false; set(parts[k]); sfx('place'); } }); };
  return <group name={`wheel_${id}`} onClick={(e) => { e.stopPropagation(); go(); }}><mesh position-z={-0.08} rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[R * 1.08, R * 1.08, 0.08, n > 8 ? 48 : n * 8]} /><Mat c="#a9774a" /></mesh><group ref={g}><mesh><circleGeometry args={[R, 64]} /><meshStandardMaterial map={face} roughness={0.5} emissive="#fff" emissiveMap={face} emissiveIntensity={0.1} /></mesh></group><mesh position={[0, R * 1.02, 0.06]} rotation-z={Math.PI} castShadow><coneGeometry args={[0.09, 0.24, 4]} /><Mat c="#c81f5a" /></mesh><mesh position-z={0.03}><sphereGeometry args={[R * 0.1, 20, 14]} /><Mat c="#fff" /></mesh>{res && <Txt text={`توقف عند ${res}`} size={0.17} bg="#8dc63f" color="#fff" position={[0, -R * 0.45, 0.12]} />}</group>;
}

/** ميزان مقارنة: يبقى متوازنًا حتى تُحل المهمة ثم يميل نحو الأكبر. */
export function Balance({ right, left, heavy, w, h, task }: B<'balance'>) {
  const solved = useT((s) => s.solved || s.shown), rs = useT((s) => s.right), beam = useRef<THREE.Group>(null), p = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)], show = (x: string) => reveal(x, task, { right: rs, shown: solved }), L = w * 0.29;
  useEffect(() => { const to = !solved ? 0 : heavy === 'right' ? -0.17 : heavy === 'left' ? 0.17 : 0, k = { a: beam.current!.rotation.z }; const t = gsap.to(k, { a: to, duration: 1.3, ease: 'elastic.out(1,.45)', onUpdate: () => { beam.current!.rotation.z = k.a; p.forEach((r) => { if (r.current) r.current.rotation.z = -k.a; }); } }); return () => { t.kill(); }; }, [solved, heavy]); // eslint-disable-line
  return (
    <group position-y={-h / 2} name="balance" onClick={(e) => { e.stopPropagation(); if (solved) return; sfx('tap'); const o = beam.current!; gsap.fromTo(o.rotation, { z: 0.05 }, { z: 0, duration: 1, ease: 'elastic.out(1.2,.3)' }); }}>
      <Cyl r={0.55} r2={0.62} h={0.1} c="#a9774a" /><Cyl r={0.05} r2={0.08} h={h * 0.78} c="#c08a55" /><Ball r={0.1} p={[0, h * 0.8, 0]} c="#ffd45c" />
      <group ref={beam} position-y={h * 0.78}><mesh castShadow><boxGeometry args={[L * 2 + 0.2, 0.08, 0.1]} /><Mat c="#ffd45c" /></mesh>
        {([[1, right], [-1, left]] as const).map(([s, t], i) => <group key={s} position={[s * L, 0, 0]} ref={p[i]}>{[-0.5, 0.5].map((q) => <Rod key={q} a={[0, 0, 0]} b={[q * w * 0.34, -h * 0.48, 0]} r={0.011} color="#7c8790" />)}<mesh position-y={-h * 0.5} castShadow receiveShadow><cylinderGeometry args={[w * 0.2, w * 0.14, 0.09, 40]} /><Mat c="#c9a15b" rough={0.35} /></mesh><Plate text={show(t)} width={w * 0.36} height={h * 0.3} position={[0, -h * 0.29, 0.08]} thick={0.1} bg={i ? '#e3f0fc' : '#fff2f2'} border={i ? '#005bac' : '#c81f5a'} fg="#22303c" size={0.42} /></group>)}
      </group>
    </group>
  );
}

/** أوعية زجاجية بطبقات ملوّنة تبيّن النسب، ولمسها يخلط الطبقات ثم يعيدها. */
export function Jars({ jars, w, h, task }: B<'jars'>) {
  const n = jars.length, cw = Math.min(1.5, w / n), H = h - 0.55, right = useT((s) => s.right), shown = useT((s) => s.shown);
  return <>{jars.map((j, i) => <group key={i} position={[((n - 1) / 2 - i) * cw, -h / 2 + 0.42, 0]}><Jar j={j} R={Math.min(0.42, cw * 0.36)} H={H} id={i} /><Txt text={reveal(j.label, task, { right, shown })} size={0.16} max={cw * 0.97} bg="#fff" position={[0, -0.2, 0.3]} /></group>)}</>;
}
function Jar({ j, R, H, id }: { j: B<'jars'>['jars'][number]; R: number; H: number; id: number }) {
  const [mix, set] = useState(false), sum = j.parts.reduce((a, p) => a + p.v, 0); let y = 0; const col = useMemo(() => { const c = new THREE.Color(0, 0, 0); j.parts.forEach((p) => c.add(new THREE.Color(HEX[p.color]).multiplyScalar(p.v / (sum || 1)))); return `#${c.getHexString()}`; }, [j, sum]);
  return <group name={`jar_${id}`} onClick={(e) => { e.stopPropagation(); if (e.delta < 8) { sfx('pour'); set(!mix); } }}><mesh position-y={H / 2}><cylinderGeometry args={[R * 1.06, R * 1.06, H, 40, 1, true]} /><meshStandardMaterial color="#dff1fb" transparent opacity={0.32} roughness={0.05} side={2} depthWrite={false} /></mesh><Cyl r={R * 1.06} h={0.04} y={-0.02} c="#b9d3e0" />
    {j.parts.map((p, i) => { const hh = (p.v / j.max) * H, y0 = y; y += hh; return hh > 0.004 && <group key={i} position-y={y0}><Cyl r={R} h={hh} c={mix ? col : HEX[p.color]} rough={0.15} glow={0.08} />{p.label && !mix && <Txt text={p.label} size={Math.min(0.15, hh * 0.8)} max={R * 1.8} color="#22303c" bg="#ffffffcc" position={[0, hh / 2, R + 0.03]} />}</group>; })}
    {Array.from({ length: Math.min(12, Math.round(j.max)) - 1 }, (_, i) => <mesh key={i} position={[R * 0.75, ((i + 1) / Math.min(12, Math.round(j.max))) * H, R * 0.78]}><boxGeometry args={[0.12, 0.012, 0.012]} /><Mat c="#22303c" /></mesh>)}</group>;
}

/** لغز الصبّ: المس وعاءً ثم آخر، فيُصبّ حتى يمتلئ الثاني أو يفرغ الأول. */
export function Pour({ caps, unit, w, h }: B<'pour'>) {
  const { vols, sel, solved } = useT(), n = caps.length, cw = Math.min(1.7, w / n), top = Math.max(...caps), H = h - 0.6;
  return <>{caps.map((c, i) => { const hh = (c / top) * H, R = Math.min(0.55, cw * 0.36); return <Tap key={i} name={`vessel_${i}`} position={[((n - 1) / 2 - i) * cw, -h / 2 + 0.45, sel === i ? 0.35 : 0]} onTap={() => tapVessel(caps, i)}>
    <mesh position-y={hh / 2}><cylinderGeometry args={[R * 1.05, R * 0.98, hh, 40, 1, true]} /><meshStandardMaterial color={sel === i ? '#ffe9a8' : '#dff1fb'} transparent opacity={0.4} roughness={0.05} side={2} depthWrite={false} /></mesh><Cyl r={R} h={0.04} y={-0.02} c={sel === i ? '#f28c28' : '#8fb0c2'} /><Level R={R * 0.95} y={(vols[i] / c) * hh} />
    {Array.from({ length: c }, (_, k) => <mesh key={k} position={[R * 0.72, ((k + 1) / c) * hh, R * 0.74]}><boxGeometry args={[0.14, 0.014, 0.014]} /><Mat c="#22303c" /></mesh>)}
    <Txt text={`سعته ${c} ${unit}\nفيه ${ar(vols[i] ?? 0)}`} size={0.16} bg={solved ? '#dff3c4' : '#fff'} position={[0, -0.2, R + 0.05]} /></Tap>; })}</>;
}
function Level({ R, y }: { R: number; y: number }) { const m = useRef<THREE.Mesh>(null); useFrame((_, dt) => { const o = m.current!; o.scale.y = THREE.MathUtils.damp(o.scale.y, Math.max(0.001, y), 6, dt); o.visible = o.scale.y > 0.004; o.position.y = o.scale.y / 2; }); return <mesh ref={m} castShadow><cylinderGeometry args={[R, R * 0.95, 1, 40]} /><Mat c="#4ab0e0" rough={0.1} glow={0.1} /></mesh>; }
export function tapVessel(caps: number[], i: number) {
  const s = useT.getState(); if (s.solved || s.shown || s.locked) return;
  if (s.sel === null) { if (s.vols[i]) { sfx('pick'); useT.setState({ sel: i }); } else sfx('wrong'); return; }
  if (s.sel === i) return useT.setState({ sel: null });
  const v = pourMove(caps, s.vols, s.sel, i); if (v.every((x, k) => x === s.vols[k])) { sfx('wrong'); return useT.setState({ sel: null }); }
  sfx('pour'); useT.setState({ vols: v, past: [...s.past, s.vols], sel: null });
}

/** مجسمات تُدار باليد، وتُبرَز أوجهها أو أحرفها أو رؤوسها، وتُلوَّن في مهام التلوين. */
export const view = { mode: 'faces' as 'faces' | 'edges' | 'verts' | 'open' };
export function Solids({ solids, w, h, task }: B<'solid'>) {
  const n = solids.length, fit = (per: number) => { const rows = Math.ceil(n / per), cw = Math.min(2.4, w / per), rh = h / rows; return { per, rows, cw, rh, R: Math.min(cw * 0.46, (rh - (solids[0].label ? 0.42 : 0.1)) / 2.1) }; }, a = fit(n), b = fit(Math.ceil(n / 2)), { per, rows, cw, rh, R } = b.R > a.R ? b : a;
  return <>{solids.map((s, i) => <group key={i} position={[((per - 1) / 2 - (i % per)) * cw, ((rows - 1) / 2 - Math.floor(i / per)) * rh + (s.label ? 0.16 : 0), 0]}><group scale={R}><Turn name={`solid_${i}`} auto={task?.input.type === 'paint' ? 0 : 0.35} start={0.5}><group rotation-x={0.2}><SolidMesh s={s} id={i} paint={task?.input.type === 'paint'} /></group></Turn></group>{s.label && <Txt text={s.label} size={0.18} max={cw * 0.95} bg="#fff" position={[0, -R * 1.02 - 0.16, 0.15]} />}</group>)}</>;
}
export const useView = () => { const [v, set] = useState(view.mode); useEffect(() => { const f = () => set(view.mode); subs.add(f); return () => { subs.delete(f); }; }, []); return v; };
const subs = new Set<() => void>(); export const setView = (m: typeof view.mode) => { view.mode = m; subs.forEach((f) => f()); };
const TINT: Color[] = ['blue', 'yellow', 'green', 'orange', 'pink', 'cyan'];
function SolidMesh({ s, id, paint }: { s: B<'solid'>['solids'][number]; id: number; paint: boolean }) {
  const S = useMemo(() => solid(s.shape), [s.shape]), mode = useView(), shade = useT((x) => x.shade), thin = mode === 'edges' || mode === 'verts';
  const faces = useMemo(() => S.faces.map((f) => { const v = f.map((i) => new THREE.Vector3(...S.verts[i])), c = v.reduce((a, b) => a.add(b), new THREE.Vector3()).divideScalar(v.length), n = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])).normalize(); if (n.dot(c) < 0) { n.negate(); v.reverse(); } const g = new THREE.BufferGeometry(), p: number[] = []; for (let i = 1; i < v.length - 1; i++) p.push(...v[0].toArray(), ...v[i].toArray(), ...v[i + 1].toArray()); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return { g, n }; }), [S]);
  return (
    <group>
      {faces.map((f, i) => { const key = `${id}/${i}`, c = paint ? (shade[key] ? HEX[shade[key]] : '#fbf8ee') : s.color ? HEX[s.color] : HEX[TINT[i % 6]]; return <Face key={i} name={`face_${id}_${i}`} geo={f.g} n={f.n} out={mode === 'open' ? 0.38 : 0} color={c} fade={thin} tap={() => { const st = useT.getState(); if (!paint || st.solved || st.shown || st.locked) return sfx('tap'); const n = { ...st.shade }; if (n[key] === st.brush) delete n[key]; else n[key] = st.brush; sfx('place'); useT.setState({ shade: n }); }} />; })}
      {mode !== 'open' && S.edges.map(([a, b], i) => <Rod key={i} a={S.verts[a]} b={S.verts[b]} r={mode === 'edges' ? 0.045 : 0.014} color={mode === 'edges' ? '#c81f5a' : '#22303c'} />)}
      {mode === 'verts' && S.verts.map((v, i) => <mesh key={i} position={v} castShadow><sphereGeometry args={[0.1, 16, 12]} /><Mat c="#c81f5a" glow={0.3} /></mesh>)}
    </group>
  );
}
function Face({ geo, n, out, color, fade, tap, name }: { geo: THREE.BufferGeometry; n: THREE.Vector3; out: number; color: string; fade: boolean; tap(): void; name: string }) {
  const r = useRef<THREE.Mesh>(null); useEffect(() => { const t = gsap.to(r.current!.position, { x: n.x * out, y: n.y * out, z: n.z * out, duration: 0.8, ease: 'back.out(1.4)' }); return () => { t.kill(); }; }, [out, n]);
  return <mesh ref={r} name={name} geometry={geo} castShadow={!fade} onClick={(e) => { if (e.delta > 8) return; e.stopPropagation(); tap(); }}><meshStandardMaterial key={fade ? 'f' : 's'} color={color} roughness={0.5} side={2} transparent={fade} opacity={fade ? 0.35 : 1} depthWrite={!fade} emissive={color} emissiveIntensity={0.08} /></mesh>;
}
export { richFit };
