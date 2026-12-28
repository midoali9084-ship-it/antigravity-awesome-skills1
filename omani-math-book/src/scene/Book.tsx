import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import { useApp, useProgress, type Spread } from '../engine/store';
import { sfx } from '../engine/audio';
import { ar } from '../engine/numbers';
import { LESSONS } from '../engine/lessons';
import { currentStage, isOpen } from '../engine/progress';
import { contentsPage, coverPage, insidePage, lessonPage, mapPage, nodeAt, type Hot, type Painted } from './pages';
import { Plate, PopUp, toTexture, useCanvasTexture, useHover } from './bits';
import { useModel } from './Model';
import { UI } from './draw';

const W = 3, D = 4, SEG = 26, H = 0.26;
/** سماكة الورق على اليسار واليمين بحسب موضع القراءة. */
const LEFT = [H, H * 0.9, H * 0.62, H * 0.4], RIGHT = [0, 0, H * 0.36, H * 0.58];

/** ورقة تنثني فعليًا: الأمام يُقرأ يسارًا، والخلف يُقرأ يمينًا بعد القلب. */
function makeLeaf(w: number, d: number) {
  const front = new THREE.BufferGeometry(), back = new THREE.BufferGeometry(), n = SEG + 1, pos = new THREE.BufferAttribute(new Float32Array(n * 6), 3), nor = new THREE.BufferAttribute(new Float32Array(n * 6), 3), nob = new THREE.BufferAttribute(new Float32Array(n * 6), 3);
  const uf = new Float32Array(n * 4), ub = new Float32Array(n * 4), fi: number[] = [], bi: number[] = [];
  for (let i = 0; i < n; i++) { const s = i / SEG; uf.set([1 - s, 1, 1 - s, 0], i * 4); ub.set([s, 1, s, 0], i * 4); if (i) { const a = (i - 1) * 2, b = a + 1, c = a + 2, e = a + 3; fi.push(a, c, b, b, c, e); bi.push(a, b, c, b, e, c); } }
  for (const [g, u, x, no] of [[front, uf, fi, nor], [back, ub, bi, nob]] as const) { g.setAttribute('position', pos); g.setAttribute('normal', no); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.setIndex(x); }
  const update = (t: number, y0: number, rigid: boolean, open = 1) => {
    const th = t * Math.PI, curl = rigid ? 0 : Math.sin(th) * 0.95, rest = rigid ? 0 : 0.35 * open * Math.abs(Math.cos(th)); let x = 0, y = y0; const ds = w / SEG;
    for (let i = 0; i < n; i++) {
      const s = i / SEG, a = th + curl * (0.55 - s) * 1.15 + Math.cos(th) * rest * Math.max(0, 1 - s * 3.2) ;
      if (i) { x -= Math.cos(a) * ds; y += Math.sin(a) * ds; }
      const yy = Math.max(y, 0.004); pos.setXYZ(i * 2, x, yy, -d / 2); pos.setXYZ(i * 2 + 1, x, yy, d / 2);
      const nx = Math.sin(a), ny = Math.cos(a); for (const k of [0, 1]) { nor.setXYZ(i * 2 + k, nx, ny, 0); nob.setXYZ(i * 2 + k, -nx, -ny, 0); }
    }
    pos.needsUpdate = nor.needsUpdate = nob.needsUpdate = true; front.computeBoundingSphere(); back.computeBoundingSphere();
  };
  return { front, back, update };
}

const flat = (p: Painted | null) => (p ? toTexture(p.canvas) : null);
function usePages() {
  const { lesson, student, quality, section } = useApp(), k = quality === 'high' ? 1.25 : 0.85, name = student?.name ?? '';
  const inside = useMemo(() => insidePage(k, lesson, name), [k, lesson, name]);
  const fixed = useMemo(() => ({ cover: coverPage(k * 0.75), right: lessonPage(k, lesson, 'right'), left: lessonPage(k, lesson, 'left'), mapR: mapPage(k * 0.8, 'right', lesson.stages.length), mapL: mapPage(k * 0.8, 'left', lesson.stages.length) }), [k, lesson]);
  const marks = JSON.stringify(Object.fromEntries(Object.entries(student?.lessons ?? {}).filter(([id]) => LESSONS[id]).map(([id, p]) => [id, { stars: Object.values(p.stages).reduce((n, x) => n + x.stars, 0), of: LESSONS[id].stages.length * 3 }]))), contents = useMemo(() => contentsPage(k, section, JSON.parse(marks)), [k, section, marks]);
  return useMemo(() => { const all = { ...fixed, inside, contents }; return Object.fromEntries(Object.entries(all).map(([n, p]) => [n, { map: flat(p)!, hot: p.hot }])) as unknown as Record<keyof typeof all, { map: THREE.Texture; hot: Hot[] }>; }, [fixed, inside, contents]);
}

export const turning = { busy: false };
export function Book() {
  const pages = usePages(), { spread, stageId } = useApp(), size = useThree((s) => s.size);
  const cover = useMemo(() => makeLeaf(W + 0.08, D + 0.12), []), a = useMemo(() => makeLeaf(W, D), []), b = useMemo(() => makeLeaf(W, D), []), leaves = [cover, a, b];
  const turn = useRef([0, 0, 0]), relax = useRef({ v: 1 }), last = useRef(''), stackL = useRef<THREE.Mesh>(null), stackR = useRef<THREE.Mesh>(null), topL = useRef<THREE.Mesh>(null), board = useRef<THREE.Mesh>(null);
  const edges = useCanvasTexture(64, 256, 'edges', (g) => { g.fillStyle = '#f3ecda'; g.fillRect(0, 0, 64, 256); for (let y = 0; y < 256; y += 3) { g.fillStyle = `rgba(120,95,55,${0.12 + Math.random() * 0.25})`; g.fillRect(0, y, 64, 1); } });
  const drag = useRef(false);
  useEffect(() => {
    turning.busy = true;
    const t = gsap.timeline({ onComplete: () => { turning.busy = false; } });
    const open = turn.current.filter((v) => v > 0.5).length, steps = Math.abs(open - spread);
    turn.current.forEach((v, i) => { const to = i < spread ? 1 : 0; if (Math.abs(v - to) < 0.001) return; const order = to ? i : 2 - i; t.to(turn.current, { [i]: to, duration: i === 0 ? 1.5 : 1.05, ease: 'power2.inOut' }, steps > 1 ? order * 0.16 : 0); });
    return () => { t.kill(); };
  }, [spread]);
  useEffect(() => { gsap.to(relax.current, { v: stageId ? 0 : 1, duration: 0.6, overwrite: true }); }, [stageId]); // تنبسط الصفحات تحت المسرح الورقي
  useFrame(() => {
    const t = turn.current, r = relax.current.v, key = [...t, r].map((v) => v.toFixed(4)).join(); if (key === last.current) return; last.current = key;
    const p = Math.min(3, t[0] + t[1] + t[2]), i = Math.floor(p), f = p - i, at = (z: number[]) => THREE.MathUtils.lerp(z[i], z[Math.min(3, i + 1)], f), hl = at(LEFT), hr = at(RIGHT);
    stackL.current!.scale.y = Math.max(hl, 0.001); stackR.current!.scale.y = Math.max(hr, 0.001); stackR.current!.visible = hr > 0.012; topL.current!.position.y = 0.05 + hl + 0.002;
    const base = (v: number) => 0.05 + THREE.MathUtils.lerp(hl, hr, v);
    // الغلاف يستقر على الطاولة، والأوراق فوق الرزمة بترتيبها
    cover.update(t[0], t[0] < 0.5 ? base(0) + 0.022 : THREE.MathUtils.lerp(base(0) + 0.022, 0.05, (t[0] - 0.5) * 2), true);
    a.update(t[1], base(t[1]) + (t[1] < 0.5 ? 0.012 : 0.004), false, t[0] * r); b.update(t[2], base(t[2]) + (t[2] < 0.5 ? 0.006 : 0.01), false, t[1] * r);
  });

  const press = (side: 'left' | 'right', hot: Hot[]) => (e: ThreeEvent<PointerEvent>) => {
    if (stageId || drag.current) return; e.stopPropagation();
    const sx = e.clientX, id = e.pointerId, uv = e.uv?.clone(), leaf = side === 'left' ? spread : spread - 1, ok = leaf >= 0 && leaf < 3, span = Math.min(size.width, 900) * 0.6; let moved = false; drag.current = true;
    const from = side === 'left' ? 0 : 1;
    const mv = (ev: PointerEvent) => { if (ev.pointerId !== id) return; const d = ev.clientX - sx; if (!moved && Math.abs(d) > 9) { moved = true; if (ok) gsap.killTweensOf(turn.current); } if (moved && ok) turn.current[leaf] = THREE.MathUtils.clamp(from + d / span, 0, 1); };
    const up = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return; removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); drag.current = false;
      const app = useApp.getState();
      if (moved) { if (!ok) return; const v = turn.current[leaf], flip = Math.abs(v - from) > 0.22; if (flip) app.go((side === 'left' ? spread + 1 : spread - 1) as Spread); else gsap.to(turn.current, { [leaf]: from, duration: 0.4 }); return; }
      if (ev.type !== 'pointerup') return;
      if (spread === 0) return app.go(1);
      const h = uv && hot.find((z) => uv.x >= z.x && uv.x <= z.x + z.w && 1 - uv.y >= z.y && 1 - uv.y <= z.y + z.h);
      if (h) tapHot(h); else if (spread === 2) app.focus(app.page === side ? null : side);
    };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  };
  const hover = useHover(!stageId);
  const face = (g: THREE.BufferGeometry, p: { map: THREE.Texture; hot: Hot[] }, side: 'left' | 'right', name: string) => <mesh geometry={g} castShadow receiveShadow name={name} frustumCulled={false} onPointerDown={press(side, p.hot)}><meshStandardMaterial map={p.map} color="#e4e0d8" roughness={0.92} envMapIntensity={0.7} /></mesh>;
  return (
    <group name="book" {...hover.bind}>
      <mesh ref={board} position={[-W / 2 - 0.02, 0.025, 0]} castShadow receiveShadow><boxGeometry args={[W + 0.12, 0.05, D + 0.12]} /><meshStandardMaterial color="#48669f" roughness={0.6} /></mesh>
      <mesh position={[0, 0.02, 0]} receiveShadow><boxGeometry args={[0.16, 0.04, D + 0.12]} /><meshStandardMaterial color="#3a5690" roughness={0.6} /></mesh>
      <Stack r={stackL} x={-W / 2} map={edges} /><Stack r={stackR} x={W / 2} map={edges} />
      <mesh ref={topL} rotation-x={-Math.PI / 2} position-x={-W / 2} receiveShadow name="page_map_left" onPointerDown={press('left', pages.mapL.hot)}><planeGeometry args={[W, D]} /><meshStandardMaterial map={pages.mapL.map} color="#e4e0d8" roughness={0.92} /></mesh>
      {face(cover.front, pages.cover, 'left', 'cover')}{face(cover.back, pages.inside, 'right', 'page_inside')}
      {face(leaves[1].front, pages.contents, 'left', 'page_contents')}{face(leaves[1].back, pages.right, 'right', 'page_right')}
      {face(leaves[2].front, pages.left, 'left', 'page_left')}{face(leaves[2].back, pages.mapR, 'right', 'page_map_right')}
      {spread === 3 && !stageId && <MapNodes />}
    </group>
  );
}
const Stack = ({ r, x, map }: { r: React.RefObject<THREE.Mesh | null>; x: number; map: THREE.Texture }) => <mesh ref={r} position={[x, 0.05, 0]} castShadow receiveShadow><primitive object={useMemo(() => new THREE.BoxGeometry(W - 0.04, 1, D - 0.04).translate(0, 0.5, 0), [])} attach="geometry" /><meshStandardMaterial map={map} roughness={0.95} /></mesh>;

/** ما يحدث عند لمس عنصر مطبوع. */
export const picked: { set: ((h: Hot | null) => void) | null } = { set: null };
function tapHot(h: Hot) {
  const app = useApp.getState();
  if (h.type === 'lesson') return app.openLesson(h.id);
  if (h.type === 'section') { sfx('page'); return app.set({ section: Number(h.id) }); }
  if (h.type === 'soon') { sfx('wrong'); return app.tell('هذا الدرس لم يُضَف بعد.'); }
  if (h.type === 'stage') return app.enter(app.student?.lessons[app.lesson.id]?.stages[app.lesson.stages[0].id] ? h.id : app.lesson.stages[0].id);
  sfx('pop');
  if (h.type === 'concept') { app.sayConcept(h.id); picked.set?.(null); return; }
  if (h.type === 'item') app.sayItem(h.id);
  picked.set?.(h);
}

function MapNodes() {
  const lesson = useApp((s) => s.lesson), p = useProgress(), cur = currentStage(lesson, p).id;
  return <>{lesson.stages.map((s, i) => { const [x, y] = nodeAt(i, lesson.stages.length); return <PopUp key={s.id} delay={0.75 + i * 0.09} position={[(x / 2400) * 6 - 3, 0.05 + H * 0.6 + 0.02, (y / 1600) * 4 - 2]}><Node id={s.id} n={i + 1} label={s.short} open={isOpen(lesson, p, s.id)} stars={p?.stages[s.id]?.stars ?? 0} now={s.id === cur && !p?.stages[s.id]?.stars} /></PopUp>; })}</>;
}
function Node({ id, n, label, open, stars, now }: { id: string; n: number; label: string; open: boolean; stars: number; now: boolean }) {
  const g = useRef<THREE.Group>(null), hover = useHover(true), color = !open ? '#a9a294' : stars ? '#8dc63f' : '#ffb02e';
  const tex = useCanvasTexture(256, 256, `${n}${open}${color}`, (c) => {
    c.fillStyle = color; c.fillRect(0, 0, 256, 256); c.strokeStyle = '#fff'; c.lineWidth = 16; c.beginPath(); c.arc(128, 128, 104, 0, 7); c.stroke(); c.fillStyle = '#fff'; c.textAlign = 'center';
    if (open) { c.font = `800 150px ${UI}`; c.fillText(ar(n), 128, 182); } else { c.beginPath(); c.roundRect(78, 116, 100, 80, 14); c.fill(); c.lineWidth = 15; c.beginPath(); c.arc(128, 116, 33, Math.PI, 0); c.stroke(); }
  });
  useFrame(({ clock }, dt) => { if (g.current) { const s = THREE.MathUtils.damp(g.current.scale.x, hover.on ? 1.16 : 1, 12, dt); g.current.scale.setScalar(s); g.current.position.y = now ? Math.abs(Math.sin(clock.elapsedTime * 2.4)) * 0.12 : 0; } });
  return (
    <group name={`node_${id}`} {...hover.bind} onClick={(e) => { e.stopPropagation(); useApp.getState().enter(id); }}>
      <group ref={g}>
        <mesh castShadow position-y={0.06}><cylinderGeometry args={[0.31, 0.34, 0.12, 40]} /><meshStandardMaterial color={open ? '#fff' : '#d8d3c6'} roughness={0.6} /></mesh>
        <mesh position-y={0.125} rotation-x={-Math.PI / 2}><circleGeometry args={[0.28, 40]} /><meshStandardMaterial map={tex} roughness={0.55} emissive="#fff" emissiveMap={tex} emissiveIntensity={now ? 0.4 : 0.12} /></mesh>
        {stars > 0 && <group position={[0, 0.16, -0.36]} rotation-x={-0.7}>{[0, 1, 2].map((i) => <NodeStar key={i} x={(1 - i) * 0.2} on={i < stars} />)}</group>}
      </group>
      <Plate text={label} width={0.86} height={0.24} position={[0, 0.06, 0.48]} rotation={[-1.1, 0, 0]} bg={open ? '#fff' : '#ece7db'} fg={open ? '#0a3f73' : '#857f70'} border={color} size={0.62} />
    </group>
  );
}
function NodeStar({ x, on }: { x: number; on: boolean }) {
  const o = useModel('star', ['star']); useEffect(() => { if (!on) o.traverse((m) => { if (m instanceof THREE.Mesh) m.material = new THREE.MeshStandardMaterial({ color: '#c9c1ae', roughness: 1 }); }); }, [o, on]);
  return <primitive object={o} position={[x, 0, 0]} scale={0.105} />;
}
