import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import type { Slot, Task, TaskInput } from '../engine/types';
import { shuffle } from '../engine/numbers';
import { useT } from '../engine/tasks';
import { sfx } from '../engine/audio';
import { Plate, PopUp, useDrag, useHover } from '../scene/bits';
import { HEX, Rod, Txt } from '../boards/base';
import { richFit } from '../scene/draw';

type In = Extract<TaskInput, { type: 'place' }>;
type P3 = [number, number, number];
const goals: (THREE.Object3D | null)[] = [];
export const free = () => { const s = useT.getState(); return !(s.solved || s.shown || s.locked); };
/** يضع بطاقة في خانة؛ الخانة المفردة تعيد بطاقتها السابقة إلى الرف. */
export function putCard(card: number, slot: number | null, many: boolean) {
  if (!free()) return; const p = { ...useT.getState().put };
  if (slot === null) delete p[card]; else { if (!many) for (const k of Object.keys(p)) if (p[+k] === slot) delete p[+k]; p[card] = slot; }
  sfx('place'); useT.setState({ put: p, sel: null });
}

/** توزيع الخانات والبطاقات على المسرح. y بالنسبة لسطح الكتاب. */
function layout(i: In, W: number, board: boolean) {
  const n = i.slots.length, custom = i.slots.some((s) => s.at), bins = i.slots.some((s) => s.many), text = i.slots.some((s) => s.text), longest = Math.max(...i.cards.map((c) => c.replace(/\{([^}]*)\}/g, 'كس').length)), nc = i.cards.length;
  const cPer = nc <= 6 ? nc : Math.ceil(nc / (nc > 14 ? 3 : 2)), slotRows = board || n <= 5 || i.expr !== undefined ? 1 : n > 10 ? 3 : 2, per = Math.ceil(n / slotRows), sw = custom ? 0.62 : Math.min(bins ? 2.3 : 1.5, (W - 0.1) / per);
  const pts = i.slots.flatMap((s) => (s.at ? [s.at] : [])), near = Math.min(0.56, ...pts.flatMap((a, p) => pts.slice(p + 1).map((b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])))));
  const cw = custom ? near - 0.06 : i.tiny ? 0.5 : i.expr !== undefined ? Math.min(0.5, sw * 0.92) : Math.min(bins ? 1.3 : sw - 0.08, (W - 0.1) / cPer - 0.06, longest < 5 ? 0.72 : longest < 11 ? 1.05 : 1.5), ch = custom ? cw * 0.92 : Math.min(cw * (longest < 5 ? 0.78 : 0.5), 0.56), rowH = (board ? 0 : slotRows > 1 ? 1.02 : 1.2);
  const pos: P3[] = i.slots.map((s, k) => { if (s.at) return [s.at[0], s.at[1] + (board ? 0.9 : 1.35), -0.72]; const r = Math.floor(k / per), inRow = Math.min(per, n - r * per); return [((inRow - 1) / 2 - (k % per)) * sw, board ? (bins ? 0.78 : 0.52) : bins ? 0.98 : (slotRows === 1 ? 1.45 : slotRows === 2 ? 1.92 : 2.08) - r * (slotRows === 3 ? 0.74 : rowH), board ? -0.1 : -0.72 + r * 0.12]; });
  const back = Math.ceil(nc / cPer) - 1, tray = (k: number): P3 => { const r = Math.floor(k / cPer), inRow = Math.min(cPer, nc - r * cPer), up = back - r; return [((inRow - 1) / 2 - (k % cPer)) * (cw + 0.07), 0.16 + up * 0.2, (back ? 1.15 : 1.0) - up * 0.5]; };
  return { pos, tray, sw, cw, ch, text, bins, per };
}
export function PlaceScene({ task, input: i, W, board }: { task: Task; input: In; W: number; board: boolean }) {
  const L = useMemo(() => layout(i, W, board), [i, W, board]), order = useMemo(() => shuffle(i.cards.map((_, k) => k)), [i]), put = useT((s) => s.put), binH = L.bins ? 1.25 : 0;
  const spot = (c: number): P3 | null => {
    const s = put[c]; if (s === undefined || !L.pos[s]) return null; const [x, y, z] = L.pos[s]; if (!i.slots[s].many) return [x, y, z + 0.06];
    const mates = Object.keys(put).filter((k) => put[+k] === s).map(Number), k = mates.indexOf(c), per = Math.max(1, Math.floor((L.sw - 0.15) / (L.cw + 0.04))); return [x + ((Math.min(per, mates.length) - 1) / 2 - (k % per)) * (L.cw + 0.04), y + binH / 2 - L.ch * 0.65 - Math.floor(k / per) * (L.ch + 0.05), z + 0.1 + k * 0.002];
  };
  return (
    <group>
      {i.lines && <Wires i={i} pos={L.pos} />}
      {i.fixed?.map((f, k) => <PopUp key={k} delay={0.3} position={[f.at[0], f.at[1] + 1.35, -0.72]}><Plate text={f.text} width={Math.max(0.5, f.text.length * 0.14)} height={0.46} size={0.6} bg="#ffd45c" fg="#4a3300" border="#e09a1a" /></PopUp>)}
      {i.slots.map((s, k) => <SlotView key={k} k={k} s={s} pos={L.pos[k]} w={L.bins ? L.sw - 0.12 : L.cw + 0.06} h={L.bins ? binH : L.ch + 0.05} tw={L.sw - 0.06} />)}
      {order.map((c, k) => <Card key={c} c={c} text={i.cards[c]} home={L.tray(k)} at={spot(c)} w={L.cw} h={L.ch} delay={0.5 + k * 0.05} i={i} task={task} />)}
    </group>
  );
}
function Wires({ i, pos }: { i: In; pos: P3[] }) { return <>{i.lines!.map((l, k) => l.path ? l.path.slice(1).map((b, q) => <Rod key={`${k}${q}`} a={[l.path![q][0], l.path![q][1] + 1.35, -0.78]} b={[b[0], b[1] + 1.35, -0.78]} r={0.022} color="#e2572b" />) : l.w ? null : l.slots.slice(1).map((b, q) => { const a = pos[l.slots[q]], c = pos[b]; return a && c && <Rod key={`${k}${q}`} a={[a[0], a[1], a[2] - 0.05]} b={[c[0], c[1], c[2] - 0.05]} r={0.022} color={['#005bac', '#c81f5a', '#5f9e1f', '#f28c28', '#7a4fa0', '#2f8fa3'][k % 6]} />; }))}</>; }
function SlotView({ k, s, pos, w, h, tw }: { k: number; s: Slot; pos: P3; w: number; h: number; tw: number }) {
  const sel = useT((x) => x.sel), right = useT((x) => x.right[k]), shown = useT((x) => x.solved || x.shown), hover = useHover(sel !== null), tint = s.color ? HEX[s.color] : '#fff6dd';
  return (
    <PopUp delay={0.25 + k * 0.05} position={pos}>
      <group name={`slot_${k}`} ref={(o) => { goals[k] = o; }} {...hover.bind} onClick={(e) => { e.stopPropagation(); const c = useT.getState().sel; if (c !== null) putCard(c, k, !!s.many); }}>
        <mesh receiveShadow castShadow><boxGeometry args={[w + 0.06, h + 0.06, 0.05]} /><meshStandardMaterial color={shown ? (right ? '#8dc63f' : '#e88aa0') : hover.on ? '#ffd45c' : '#a9774a'} roughness={0.7} /></mesh>
        <mesh position-z={0.027}><planeGeometry args={[w - 0.02, h - 0.02]} /><meshStandardMaterial color={tint} roughness={0.95} /></mesh>
      </group>
      {s.text && <Txt text={s.text} size={Math.min(0.19, tw * 0.17)} max={tw} bg="#fff" border="#c9d8e6" position={[0, h / 2 + 0.17, 0.06]} />}
    </PopUp>
  );
}
function Card({ c, text, home, at, w, h, delay, i }: { c: number; text: string; home: P3; at: P3 | null; w: number; h: number; delay: number; i: In; task: Task }) {
  const ref = useRef<THREE.Group>(null), tilt = useRef<THREE.Group>(null), sel = useT((s) => s.sel === c), lock = useT((s) => s.solved || s.shown || s.locked), done = useT((s) => s.solved || s.shown), slot = useT((s) => s.put[c]), hover = useHover(!lock);
  const drag = useDrag(ref, { enabled: !lock, onStart: () => sfx('pick'), onTap: () => { const s = useT.getState().sel; if (s !== null && s !== c && slot !== undefined) return putCard(s, slot, !!i.slots[slot].many); sfx('tap'); useT.setState({ sel: sel ? null : c }); }, onDrop: (_, near) => { const b = i.slots.map((__, k) => [near(goals[k]), k] as const).sort((x, y) => x[0] - y[0])[0], lim = Math.min(innerWidth, innerHeight) * (i.slots.some((s) => s.many) ? 0.24 : 0.16); if (b && b[0] < lim) { putCard(c, b[1], !!i.slots[b[1]].many); return slot !== b[1]; } if (at) { putCard(c, null, false); return true; } return false; } });
  const to = at ?? home, key = to.join(); const ok = done && slot !== undefined && (i.lines || i.expr !== undefined ? useT.getState().solved : i.slots[slot]?.accept.includes(text));
  useEffect(() => { const t = gsap.to(ref.current!.position, { x: to[0], y: to[1], z: to[2], duration: 0.5, ease: 'back.out(1.3)' }), r = gsap.to(tilt.current!.rotation, { x: at ? 0 : -0.75, duration: 0.4 }); return () => { t.kill(); r.kill(); }; }, [key]); // eslint-disable-line
  useEffect(() => { const s = sel ? 1.16 : 1; gsap.to(ref.current!.scale, { x: s, y: s, z: s, duration: 0.2 }); }, [sel]);
  return <group ref={ref} position={home} name={`card_${c}`} {...hover.bind} {...drag}><group ref={tilt} rotation-x={-0.75}><PopUp delay={delay}><Plate text={text} width={w} height={h} size={0.52} thick={0.06} bg={done && slot !== undefined ? (ok ? '#8dc63f' : '#f6c9d3') : sel ? '#ffd45c' : '#fff'} fg={ok ? '#fff' : '#0a3f73'} border={done && slot !== undefined ? (ok ? '#5f9e1f' : '#c81f5a') : '#005bac'} /></PopUp></group></group>;
}
export { richFit };
