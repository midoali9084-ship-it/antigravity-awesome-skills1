import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import type { Board, LineRow, Pt } from '../engine/types';
import { ar } from '../engine/numbers';
import { arText } from '../engine/rich';
import { useT } from '../engine/tasks';
import { sfx } from '../engine/audio';
import { UI } from '../scene/draw';
import { HEX, inkOn, Mat, Panel3, richFit, Rod, Slab, Tap, Txt, useGrab, type BoxSize } from './base';

type B<K extends Board['type']> = Extract<Board, { type: K }> & BoxSize;
const COLS = ['blue', 'orange', 'green', 'purple', 'pink', 'cyan', 'red', 'yellow'] as const;
const ticks = (r: LineRow) => Array.from({ length: Math.round((r.max - r.min) / r.step) + 1 }, (_, i) => r.min + i * r.step);
const big = (r: LineRow, i: number) => i % (r.every ?? 1) === 0;
const name = (r: LineRow, i: number, v: number) => r.names?.[i] ?? ar(v).replace('-', '−');

/** ورقة مربعات بمحورين. تعيد دوال التحويل من القيم إلى مواضع اللوح. */
function axes(w: number, h: number, x: LineRow | null, y: LineRow) {
  const L = 0.62, Bt = 0.52, R = 0.16, T = 0.3, px = (v: number) => -w / 2 + L + ((v - (x?.min ?? 0)) / ((x?.max ?? 1) - (x?.min ?? 0))) * (w - L - R), py = (v: number) => -h / 2 + Bt + ((v - y.min) / (y.max - y.min)) * (h - Bt - T);
  const draw = (g: CanvasRenderingContext2D, W: number, H: number) => {
    const X = (u: number) => ((u + w / 2) / w) * W, Y = (u: number) => ((h / 2 - u) / h) * H, u = W / w; g.textBaseline = 'middle';
    ticks(y).forEach((v, i) => { const b = big(y, i); g.strokeStyle = b ? '#b9c6d2' : '#e3e9ee'; g.lineWidth = b ? 2.5 : 1.2; g.beginPath(); g.moveTo(X(px(x?.min ?? 0)), Y(py(v))); g.lineTo(X(w / 2 - R), Y(py(v))); g.stroke(); if (b) { g.fillStyle = '#22303c'; g.font = `700 ${u * 0.14}px ${UI}`; g.textAlign = 'right'; g.fillText(name(y, i, v), X(-w / 2 + L - 0.07), Y(py(v))); } });
    if (x) ticks(x).forEach((v, i) => { const b = big(x, i); g.strokeStyle = b ? '#b9c6d2' : '#e3e9ee'; g.lineWidth = b ? 2.5 : 1.2; g.beginPath(); g.moveTo(X(px(v)), Y(py(y.min))); g.lineTo(X(px(v)), Y(h / 2 - T)); g.stroke(); if (b) { g.fillStyle = '#22303c'; g.font = `700 ${u * 0.14}px ${UI}`; g.textAlign = 'center'; g.fillText(name(x, i, v), X(px(v)), Y(-h / 2 + Bt - 0.13)); } });
    g.strokeStyle = '#22303c'; g.lineWidth = 5; g.beginPath(); g.moveTo(X(-w / 2 + L), Y(h / 2 - T + 0.06)); g.lineTo(X(-w / 2 + L), Y(py(y.min))); g.lineTo(X(w / 2 - R), Y(py(y.min))); g.stroke();
    g.fillStyle = '#c81f5a'; g.font = `800 ${u * 0.145}px ${UI}`; if (y.label) { g.textAlign = 'left'; g.fillText(arText(y.label), X(-w / 2 + 0.08), Y(h / 2 - 0.14)); } if (x?.label) { g.textAlign = 'center'; g.fillText(arText(x.label), X(0.2), Y(-h / 2 + 0.13)); }
  };
  return { px, py, draw };
}
const at = (pts: Pt[], x: number) => { for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [a, b] = [pts[i - 1], pts[i]]; return a[1] + ((x - a[0]) / (b[0] - a[0] || 1)) * (b[1] - a[1]); } return pts[pts.length - 1][1]; };

/** رسم بياني خطي مجسّم، ومؤشر يُسحب ليُقرأ مقابله على المحورين. */
export function Graph({ x, y, series, w, h }: B<'graph'>) {
  const a = useMemo(() => axes(w, h, x, y), [w, h, x, y]), g = useRef<THREE.Group>(null), [cur, set] = useState(x.min + (x.max - x.min) / 2), snap = x.step / (x.names ? 1 : 2);
  const grab = useGrab(g, (p) => { const v = x.min + ((p.x - a.px(x.min)) / (a.px(x.max) - a.px(x.min))) * (x.max - x.min); set(Math.min(x.max, Math.max(x.min, Math.round(v / snap) * snap))); }, () => sfx('place'));
  return (
    <group ref={g}><Panel3 w={w} h={h} k={JSON.stringify([x, y])} draw={a.draw} />
      {series.map((s, i) => <group key={i}>{s.pts.slice(1).map((p, k) => <Rod key={k} a={[a.px(s.pts[k][0]), a.py(s.pts[k][1]), 0.07]} b={[a.px(p[0]), a.py(p[1]), 0.07]} r={0.028} color={HEX[s.color]} />)}{s.pts.map((p, k) => <mesh key={k} position={[a.px(p[0]), a.py(p[1]), 0.07]} castShadow><sphereGeometry args={[s.pts.length > 12 ? 0.035 : 0.05, 16, 12]} /><Mat c={HEX[s.color]} /></mesh>)}{s.label && <Txt text={s.label} size={0.15} color="#fff" bg={HEX[s.color]} position={[a.px(s.pts[s.pts.length - 1][0]) - 0.45, a.py(s.pts[s.pts.length - 1][1]) + 0.02, 0.13]} />}
        {cur >= s.pts[0][0] && cur <= s.pts[s.pts.length - 1][0] && <><Rod a={[a.px(x.min), a.py(at(s.pts, cur)), 0.05]} b={[a.px(cur), a.py(at(s.pts, cur)), 0.05]} r={0.011} color={HEX[s.color]} /><mesh position={[a.px(cur), a.py(at(s.pts, cur)), 0.07]}><sphereGeometry args={[0.065, 16, 12]} /><Mat c="#c81f5a" glow={0.5} /></mesh></>}</group>)}
      <Rod a={[a.px(cur), a.py(y.min), 0.05]} b={[a.px(cur), h / 2 - 0.3, 0.05]} r={0.012} color="#c81f5a" />
      <group name="cursor" position={[a.px(cur), a.py(y.min) - 0.02, 0.12]} {...grab}><mesh castShadow rotation-z={Math.PI / 4}><boxGeometry args={[0.17, 0.17, 0.12]} /><Mat c="#c81f5a" glow={0.25} /></mesh><mesh><sphereGeometry args={[0.24, 8, 6]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh></group>
    </group>
  );
}

/** أعمدة مجسّمة: يُقرأ العمود بلمسه، أو تُبنى الأعمدة بسحب رؤوسها. */
export function Bars({ y, bars, title, w, h }: B<'bars'>) {
  const input = useT((s) => s.bars), build = input.length > 0, solved = useT((s) => s.solved || s.shown || s.locked), a = useMemo(() => axes(w, h, null, y), [w, h, y]), g = useRef<THREE.Group>(null), [hot, setHot] = useState<number | null>(null);
  const W = w - 0.78, bw = W / bars.length, x = (i: number) => w / 2 - 0.16 - bw * (i + 0.5), val = (i: number) => (build ? input[i] ?? y.min : bars[i].v);
  return (
    <group ref={g}><Panel3 w={w} h={h} k={JSON.stringify([y, title])} draw={(c, WW, HH) => { a.draw(c, WW, HH); if (title) richFit(c, title, WW * 0.55, HH * 0.055, WW * 0.75, HH * 0.1, HH * 0.075, { weight: 800, color: '#0a3f73' }); }} />
      {bars.map((b, i) => { const v = val(i), H = Math.max(0.012, a.py(v) - a.py(y.min)), c = HEX[b.color ?? COLS[i % COLS.length]]; return (
        <group key={i} position={[x(i), a.py(y.min), 0]}>
          <Bar name={`bar_${i}`} H={H} w={bw * 0.6} c={c} hot={hot === i} grab={g} live={build && !solved} tap={() => setHot(hot === i ? null : i)} set={(py) => { const st = stepOf(), n = Math.round((y.min + ((py - a.py(y.min)) / (a.py(y.max) - a.py(y.min))) * (y.max - y.min)) / st) * st; setBar(i, Math.min(y.max, Math.max(y.min, Number(n.toFixed(4))))); }} />
          <Txt text={b.label} size={0.125} max={bw * 0.98} color="#22303c" position={[0, -0.16, 0.06]} />
          {hot === i && !build && <Rod a={[a.px(0) - x(i), H, 0.24]} b={[0, H, 0.24]} r={0.012} color="#c81f5a" />}
        </group>); })}
    </group>
  );
}
const stepOf = () => stepRef.v;
export const stepRef = { v: 1 };
const setBar = (i: number, v: number) => { const b = [...useT.getState().bars]; if (b[i] === v) return; b[i] = v; useT.setState({ bars: b }); sfx('tap'); };
function Bar({ H, w, c, hot, live, grab, set, tap, name }: { H: number; w: number; c: string; hot: boolean; live: boolean; grab: React.RefObject<THREE.Group | null>; set(y: number): void; tap(): void; name: string }) {
  const m = useRef<THREE.Mesh>(null); const pull = useGrab(grab, (p) => set(p.y), undefined, live);
  useEffect(() => { const t = gsap.to(m.current!.scale, { y: H, duration: live ? 0.12 : 0.8, ease: 'power2.out' }); return () => { t.kill(); }; }, [H, live]);
  return <group name={name} {...(live ? pull : { onClick: (e: { stopPropagation(): void }) => { e.stopPropagation(); sfx('tap'); tap(); } })}><mesh ref={m} scale-y={0.01} castShadow><primitive attach="geometry" object={useMemo(() => new THREE.BoxGeometry(w, 1, 0.22).translate(0, 0.5, 0.11), [w])} /><Mat c={c} glow={hot ? 0.35 : 0.05} /></mesh>{live && <mesh name={`${name}_top`} position={[0, H + 0.04, 0.16]} castShadow><boxGeometry args={[w * 1.12, 0.1, 0.3]} /><Mat c="#c81f5a" glow={0.2} /></mesh>}</group>;
}

/** دوائر مجسّمة: لمس القطاع يخرجه من الدائرة لمقارنته. تصلح أيضًا للزوايا حول نقطة. */
export function Pies({ pies, w, h }: B<'pie'>) {
  const n = pies.length, cw = w / n, title = pies.some((p) => p.title), R = Math.min(cw * 0.42, (h - (title ? 0.4 : 0.1)) / 2);
  return <>{pies.map((p, i) => <group key={i} position={[(n - 1) / 2 * cw - i * cw, title ? -0.17 : 0, 0]}><OnePie p={p} R={R} id={i} />{p.title && <Txt text={p.title} size={0.2} max={cw} position={[0, R + 0.24, 0.05]} bg="#fff" />}</group>)}</>;
}
function OnePie({ p, R, id }: { p: B<'pie'>['pies'][number]; R: number; id: number }) {
  const [out, set] = useState<number | null>(null), sum = p.parts.reduce((a, b) => a + b.v, 0); let a0 = ((p.from ?? 90) * Math.PI) / 180;
  return (
    <group rotation-x={-0.12}><mesh position-z={-0.03} rotation-x={Math.PI / 2} receiveShadow><cylinderGeometry args={[R * 1.07, R * 1.07, 0.05, 64]} /><Mat c="#fbf7ec" rough={0.9} /></mesh>
      {p.parts.map((s, i) => {
        const da = (s.v / sum) * Math.PI * 2, from = a0 - da, mid = a0 - da / 2; a0 = from; const k = Math.max(3, Math.ceil(da / 0.09)), pts: Pt[] = da > 6.28 ? Array.from({ length: 64 }, (_, q) => [Math.cos((q / 64) * 6.2832) * R, Math.sin((q / 64) * 6.2832) * R]) : [[0, 0], ...Array.from({ length: k + 1 }, (_, q): Pt => [Math.cos(from + (da * q) / k) * R, Math.sin(from + (da * q) / k) * R])];
        const pop = out === i, lr = da < 0.6 ? R * 0.8 : R * 0.62;
        return <Slice key={i} name={`slice_${id}_${i}`} pop={pop} dir={[Math.cos(mid), Math.sin(mid)]} tap={() => { sfx('pop'); set(pop ? null : i); }}><Slab pts={pts} depth={0.2} color={HEX[s.color]} glow={pop ? 0.2 : 0.04} />{s.label && <Txt text={s.label} size={Math.min(0.19, R * 0.2)} max={Math.min(R * 0.95, Math.max(0.3, da * lr * 1.05))} color={inkOn(s.color)} position={[Math.cos(mid) * lr, Math.sin(mid) * lr, 0.225]} />}</Slice>;
      })}
    </group>
  );
}
function Slice({ pop, dir, tap, children, name }: { pop: boolean; dir: Pt; tap(): void; children: React.ReactNode; name: string }) {
  const r = useRef<THREE.Group>(null); useEffect(() => { const t = gsap.to(r.current!.position, { x: pop ? dir[0] * 0.17 : 0, y: pop ? dir[1] * 0.17 : 0, z: pop ? 0.14 : 0, duration: 0.45, ease: 'back.out(2)' }); return () => { t.kill(); }; }, [pop, dir[0]]); // eslint-disable-line
  return <group ref={r} name={name} onClick={(e) => { e.stopPropagation(); tap(); }}>{children}</group>;
}

/** مساطر متقابلة (محوّلة) مع مؤشر يُسحب فيربط بين القيم. تصلح خط أعداد وخط احتمال ونسبة مئوية. */
export function Lines({ rows, marks, at: start, w, h, dial }: B<'lines'> & { dial?: { step: number } }) {
  const r0 = rows[0], L = w - 0.7, x = (f: number) => -L / 2 + f * L, v = useT((s) => s.dial), [own, setOwn] = useState(start ?? r0.min), solved = useT((s) => s.solved || s.shown || s.locked), cur = dial ? v : own, f = (cur - r0.min) / (r0.max - r0.min), g = useRef<THREE.Group>(null), st = dial?.step ?? r0.step / 2;
  const grab = useGrab(g, (p) => { const n = Math.min(r0.max, Math.max(r0.min, Number((Math.round((r0.min + ((p.x + L / 2) / L) * (r0.max - r0.min)) / st) * st).toFixed(4)))); if (dial) useT.setState({ dial: n }); else setOwn(n); }, () => sfx('place'), !(dial && solved));
  const gap = Math.min(0.72, (h - 0.5) / rows.length), y = (i: number) => ((rows.length - 1) / 2 - i) * gap;
  return (
    <group ref={g}>
      <Panel3 w={w} h={Math.min(h, rows.length * gap + 0.75)} k={JSON.stringify([rows, w])} draw={(c, W, H) => {
        const HH = Math.min(h, rows.length * gap + 0.75), u = W / w; c.textBaseline = 'middle';
        rows.forEach((r, i) => {
          const Y = (HH / 2 - y(i)) * u, T = ticks(r), names = r.names ? T : T.filter((_, k) => big(r, k)), fs = Math.min(0.17, (L / names.length) * 0.62) * u; c.fillStyle = HEX[COLS[i % 8]]; c.globalAlpha = 0.16; c.fillRect((x(0) + w / 2) * u, Y, L * u, 0.12 * u); c.globalAlpha = 1; c.strokeStyle = c.fillStyle = '#22303c'; c.lineWidth = 5; c.beginPath(); c.moveTo((x(0) + w / 2) * u, Y); c.lineTo((x(1) + w / 2) * u, Y); c.stroke();
          T.forEach((t, k) => { const b = big(r, k), X = (x((t - r.min) / (r.max - r.min)) + w / 2) * u; c.lineWidth = b ? 4.5 : 2; c.beginPath(); c.moveTo(X, Y - (b ? 0.09 : 0.05) * u); c.lineTo(X, Y + (b ? 0.11 : 0.05) * u); c.stroke(); if (b) { const nm = name(r, k / 1, t); richFit(c, r.names ? r.names[k] ?? '' : nm, X, Y + 0.24 * u, (L / names.length) * 0.98 * u, 0.26 * u, fs, { weight: 700 }); } });
          if (r.label) { c.fillStyle = HEX[COLS[i % 8]]; c.font = `800 ${0.15 * u}px ${UI}`; c.textAlign = 'right'; c.fillText(arText(r.label), (w - 0.12) * u, Y - 0.2 * u); }
        });
      }} />
      {marks?.map((m, i) => <group key={i} position={[x((m.v - r0.min) / (r0.max - r0.min)), y(0), 0.05]}><Rod a={[0, 0, 0]} b={[0, 0.17, 0]} r={0.013} color="#005bac" /><Txt text={m.label} size={0.16} bg="#ffd45c" color="#4a3300" position={[0, 0.27, 0.02]} /></group>)}
      <Rod a={[x(f), y(0) + 0.16, 0.06]} b={[x(f), y(rows.length - 1) - 0.12, 0.06]} r={0.014} color="#c81f5a" />
      <group name="cursor" position={[x(f), y(rows.length - 1) - 0.2, 0.1]} {...grab}><mesh castShadow rotation-z={Math.PI / 4}><boxGeometry args={[0.2, 0.2, 0.12]} /><Mat c="#c81f5a" glow={0.25} /></mesh><mesh><sphereGeometry args={[0.27, 8, 6]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh></group>
    </group>
  );
}
export { Tap };

/** منقلة نصف دائرية: صفرها على اليمين، وذراعها يُسحب. تُستعمل لقياس قطعة أو لرسم زاوية. */
export function Protractor({ piece, label, w, h, dial }: B<'protractor'> & { dial?: { step: number } }) {
  const v = useT((s) => s.dial), solved = useT((s) => s.solved || s.shown || s.locked), [own, setOwn] = useState(60), cur = dial ? v : own, st = dial?.step ?? 5, R = Math.min(w / 2 - 0.35, h - 0.75), r = R * 0.62, y0 = -Math.min(h, R + 0.7) / 2 + 0.36, g = useRef<THREE.Group>(null);
  const dir = (a: number): Pt => [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)], [cx, cy] = dir(cur);
  const grab = useGrab(g, (p) => { let a = (Math.atan2(p.y - y0, p.x) * 180) / Math.PI; if (a < 0) a = p.x < 0 ? 180 : 0; const n = Math.max(0, Math.min(180, Math.round(a / st) * st)); if (dial) useT.setState({ dial: n }); else setOwn(n); }, () => sfx('place'), !(dial && solved));
  const clay = useMemo((): Pt[] | null => { if (piece === undefined) return null; const n = 9; return [[0, 0], ...Array.from({ length: n + 1 }, (_, i): Pt => { const a = (piece * i) / n, k = r * (i === 0 || i === n ? 0.98 : 0.8 + ((i * 7) % 5) * 0.045), d = dir(a); return [d[0] * k, d[1] * k]; })]; }, [piece, r]);
  const fan = useMemo(() => new THREE.CircleGeometry(r * 0.34, 40, 0, Math.max(0.001, (cur * Math.PI) / 180)), [cur, r]);
  return (
    <group ref={g}>
      <Panel3 w={Math.min(w, 2 * R + 0.6)} h={Math.min(h, R + 0.7)} k={`${R}`} draw={(c, W, H) => {
        const u = W / Math.min(w, 2 * R + 0.6), X = W / 2, Y = H - 0.36 * u; c.fillStyle = '#dff1fb'; c.beginPath(); c.arc(X, Y, R * u, Math.PI, 0); c.fill(); c.strokeStyle = '#0a3f73'; c.lineWidth = 5; c.stroke(); c.beginPath(); c.moveTo(X - R * u, Y); c.lineTo(X + R * u, Y); c.stroke(); c.fillStyle = '#0a3f73'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 ${0.15 * u}px ${UI}`;
        for (let a = 0; a <= 180; a += 2) { const [x, y] = dir(a), k = a % 10 ? 0.07 : 0.14; c.lineWidth = a % 10 ? 2 : 4; c.beginPath(); c.moveTo(X + x * R * u, Y - y * R * u); c.lineTo(X + x * (R - k) * u, Y - y * (R - k) * u); c.stroke(); if (a % 20 === 0) c.fillText(ar(a), X + x * (R - 0.27) * u, Y - y * (R - 0.27) * u - (a % 180 ? 0 : 0.1 * u)); }
      }} />
      <group position={[0, y0, 0]}>
        {clay && <Slab pts={clay} depth={0.07} color="#c19256" />}
        <mesh geometry={fan} position-z={0.1}><meshBasicMaterial color="#ffd45c" transparent opacity={0.55} /></mesh>
        <Rod a={[0, 0, 0.1]} b={[R * 0.98, 0, 0.1]} r={0.02} color="#005bac" />
        <Rod a={[0, 0, 0.11]} b={[cx * R * 0.98, cy * R * 0.98, 0.11]} r={0.02} color="#c81f5a" />
        <mesh position-z={0.12}><sphereGeometry args={[0.055, 16, 12]} /><Mat c="#22303c" /></mesh>
        <group name="cursor" position={[cx * R * 0.86, cy * R * 0.86, 0.14]} {...grab}><mesh castShadow><sphereGeometry args={[0.11, 20, 14]} /><Mat c="#c81f5a" glow={0.25} /></mesh><mesh><sphereGeometry args={[0.27, 8, 6]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh></group>
        {label && <Txt text={label} size={0.19} bg="#ffd45c" color="#4a3300" position={[0, -0.21, 0.1]} />}
      </group>
    </group>
  );
}
