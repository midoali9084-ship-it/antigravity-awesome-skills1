import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import type { Board, Color, Pt, Task } from '../engine/types';
import { ar } from '../engine/numbers';
import { CITIES, clipLand, type View } from '../engine/cities';
import { reveal, useT } from '../engine/tasks';
import { sfx } from '../engine/audio';
import { Plate, useCanvasTexture } from '../scene/bits';
import { UI } from '../scene/draw';
import LAND from '../scene/land.json';
import { HEX, inkOn, Mat, Panel3, richFit, Rod, Slab, Tap, Txt, useGrab, type BoxSize } from './base';

type B<K extends Board['type']> = Extract<Board, { type: K }> & BoxSize & { task: Task | null };
const useReveal = (t: Task | null) => { const right = useT((s) => s.right), shown = useT((s) => s.shown); return (x: string) => reveal(x, t, { right, shown }); };

/** جدول على لوح: لمس صف يبرزه، والخانة المجهولة بطاقة بارزة تكشف جوابها بعد حلّه. */
export function Table({ head, rows, title, w, h, task }: B<'table'>) {
  const all = head ? [head, ...rows] : rows, cols = Math.max(...all.map((r) => r.length)), T = title ? 0.34 : 0, rh = Math.min(0.42, (h - T) / all.length), H = rh * all.length + T, cw = w / cols, show = useReveal(task), [hot, set] = useState<number | null>(null), Y = (r: number) => H / 2 - T - rh * (r + 0.5), X = (c: number) => w / 2 - cw * (c + 0.5);
  return (
    <group>
      <Panel3 name="table" w={w} h={H} k={JSON.stringify([all, title])} onPick={(_, y) => { const r = Math.floor((H / 2 - T - y) / rh); if (r >= (head ? 1 : 0)) { sfx('tap'); set(hot === r ? null : r); } }} draw={(g, W, HH) => {
        const u = W / w; if (title) { g.fillStyle = '#0a3f73'; g.fillRect(0, 0, W, T * u); richFit(g, title, W / 2, (T * u) / 2, W * 0.95, T * u * 0.9, T * u * 0.55, { weight: 800, color: '#fff' }); }
        all.forEach((r, i) => { const hd = head && i === 0; g.fillStyle = hd ? '#2f8fa3' : i % 2 ? '#eef5fb' : '#fffdf6'; g.fillRect(0, (H / 2 - Y(i) - rh / 2) * u, W, rh * u); r.forEach((c, k) => { if (/؟\d/.test(c)) return; richFit(g, c, (X(k) + w / 2) * u, (H / 2 - Y(i)) * u, (cw - 0.06) * u, rh * u * 0.94, rh * u * (/\{/.test(c) ? 0.42 : 0.5), { weight: hd || k === 0 ? 800 : 700, color: hd ? '#fff' : '#22303c' }); }); });
        g.strokeStyle = '#9fb4c6'; g.lineWidth = 2.5; for (let c = 1; c < cols; c++) { g.beginPath(); g.moveTo(cw * c * u, T * u); g.lineTo(cw * c * u, HH); g.stroke(); } for (let i = 1; i < all.length; i++) { const yy = (T + rh * i) * u; g.beginPath(); g.moveTo(0, yy); g.lineTo(W, yy); g.stroke(); }
      }} />
      {hot !== null && hot < all.length && <mesh position={[0, Y(hot), 0.012]}><planeGeometry args={[w, rh]} /><meshBasicMaterial color="#ffd45c" transparent opacity={0.4} depthWrite={false} /></mesh>}
      {all.flatMap((r, i) => r.map((c, k) => { if (!/؟\d/.test(c)) return null; const s = show(c), ok = s !== '؟' && !s.includes('؟'); return <Plate key={`${i}-${k}`} text={s} width={cw * 0.92} height={rh * 0.86} thick={0.09} position={[X(k), Y(i), 0.05]} bg={ok ? '#8dc63f' : '#ffd45c'} fg={ok ? '#fff' : '#4a3300'} border={ok ? '#5f9e1f' : '#e09a1a'} size={0.6} />; }))}
    </group>
  );
}

/** بطاقات قائمة: لمس البطاقة يقرّبها. */
export function Cards({ cards, per, w, h, task }: B<'cards'>) {
  const show = useReveal(task), n = cards.length, k = per ?? (n <= 5 ? n : Math.ceil(n / 2)), rows = Math.ceil(n / k), cw = w / k, rh = Math.min(rows === 1 ? 1.1 : 1.3, h / rows), [hot, set] = useState<number | null>(null), short = cards.every((c) => c.length < 7);
  return <>{cards.map((c, i) => { const r = Math.floor(i / k), inRow = Math.min(k, n - r * k), s = show(c), unk = /؟\d/.test(c), ok = unk && !s.includes('؟'), W = Math.min(cw * 0.9, short ? rh * 0.95 : 9); return <Tap key={i} name={`card_${i}`} position={[((inRow - 1) / 2 - (i % k)) * Math.min(cw, short ? rh * 1.12 : 9), ((rows - 1) / 2 - r) * rh, hot === i ? 0.35 : 0]} onTap={() => { sfx('tap'); set(hot === i ? null : i); }}><Plate text={s} width={W} height={rh * 0.88} thick={0.08} size={short ? 0.5 : 0.36} bg={ok ? '#8dc63f' : unk ? '#ffd45c' : '#fff'} fg={ok ? '#fff' : unk ? '#4a3300' : '#0a3f73'} border={['#005bac', '#c81f5a', '#5f9e1f', '#f28c28', '#7a4fa0'][i % 5]} /></Tap>; })}</>;
}

/** ساعات بعقارب تُدار باليد للاستكشاف، ثم تعود إلى الوقت المعطى بلمسها. */
export function Clocks({ clocks, w, h }: B<'clock'>) {
  const n = clocks.length, per = n > 3 ? Math.ceil(n / 2) : n, rows = Math.ceil(n / per), cw = w / per, rh = h / rows, R = Math.min(cw * 0.44, (rh - 0.36) / 2);
  return <>{clocks.map((c, i) => <group key={i} position={[((per - 1) / 2 - (i % per)) * cw, ((rows - 1) / 2 - Math.floor(i / per)) * rh + (c.label ? 0.13 : 0), 0]}><Clock {...c} R={R} id={i} />{c.label && <Txt text={c.label} size={Math.min(0.2, R * 0.3)} max={cw * 0.95} bg="#fff" position={[0, -R - 0.17, 0.05]} />}</group>)}</>;
}
function Clock({ h, m, R, id }: { h: number; m: number; R: number; id: number }) {
  const [t, set] = useState(h * 60 + m), g = useRef<THREE.Group>(null), last = useRef(0);
  const face = useCanvasTexture(512, 512, 'clock', (c) => { c.fillStyle = '#fffdf6'; c.fillRect(0, 0, 512, 512); c.textAlign = 'center'; c.textBaseline = 'middle'; for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2, b = i % 5 === 0; c.strokeStyle = '#22303c'; c.lineWidth = b ? 9 : 3.5; c.beginPath(); c.moveTo(256 + Math.sin(a) * 246, 256 - Math.cos(a) * 246); c.lineTo(256 + Math.sin(a) * (b ? 218 : 232), 256 - Math.cos(a) * (b ? 218 : 232)); c.stroke(); if (b) { c.fillStyle = '#16212b'; c.font = `800 52px ${UI}`; c.fillText(ar(i / 5 || 12), 256 + Math.sin(a) * 180, 262 - Math.cos(a) * 180); } } });
  const grab = useGrab(g, (p) => { const mm = Math.round(((Math.atan2(p.x, p.y) / (Math.PI * 2)) * 60 + 60) % 60) % 60; set((o) => { let d = mm - (((o % 60) + 60) % 60); if (d > 30) d -= 60; if (d < -30) d += 60; if (d && performance.now() - last.current > 60) { last.current = performance.now(); sfx('tap'); } return (o + d + 720) % 720; }); });
  const a = (-t / 60) * Math.PI * 2, b = (-t / 720) * Math.PI * 2;
  return (
    <group ref={g} rotation-x={-0.08}>
      <mesh rotation-x={Math.PI / 2} position-z={-0.05} castShadow receiveShadow><cylinderGeometry args={[R * 1.12, R * 1.12, 0.14, 56]} /><Mat c="#005bac" /></mesh><mesh position-z={0.025} name={`clock_${id}`} onClick={(e) => { e.stopPropagation(); if (e.delta < 8) { sfx('tap'); set(h * 60 + m); } }}><circleGeometry args={[R, 56]} /><meshStandardMaterial map={face} roughness={0.6} emissive="#fff" emissiveMap={face} emissiveIntensity={0.15} /></mesh>
      <group rotation-z={b} position-z={0.06}><mesh position-y={R * 0.24} castShadow><boxGeometry args={[R * 0.075, R * 0.56, 0.03]} /><Mat c="#22303c" /></mesh></group>
      <group rotation-z={a} position-z={0.1} name={`hand_${id}`} {...grab}><mesh position-y={R * 0.36} castShadow><boxGeometry args={[R * 0.05, R * 0.84, 0.03]} /><Mat c="#c81f5a" /></mesh><mesh position-y={R * 0.5}><boxGeometry args={[R * 0.32, R * 0.8, 0.02]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh></group>
      <mesh position-z={0.12} rotation-x={Math.PI / 2}><cylinderGeometry args={[R * 0.06, R * 0.06, 0.05, 20]} /><Mat c="#ffd45c" /></mesh>
    </group>
  );
}

/** خريطة العالم بأشرطة المناطق الزمنية: لمس المدينة يظهر فرقها عن توقيت غرينتش. */
export function WorldMap({ cities, view, route, plain, w: W0, h }: B<'map'>) {
  const V: View = view ?? [-180, -56, 180, 78], [x0, y0, x1, y1] = V, w = view ? Math.min(W0, ((x1 - x0) / (y1 - y0)) * 0.7 * h) : W0, H = view ? h : Math.min(h, w * 0.47), X = (lon: number) => ((lon - (x0 + x1) / 2) / (x1 - x0)) * w, Y = (lat: number) => ((lat - (y0 + y1) / 2) / (y1 - y0)) * (H - (view ? 0 : 0.3)) + (view ? 0 : 0.12), [on, set] = useState<string[]>([]);
  const land = useMemo(() => { const g = (LAND as number[][]).map((p) => (view ? clipLand(p, V) : p)).filter((p) => p.length > 5).map((p) => { const s = new THREE.Shape(); for (let i = 0; i < p.length; i += 2) s[i ? 'lineTo' : 'moveTo'](X(p[i]), Y(view ? p[i + 1] : Math.max(y0 - 1, Math.min(y1 + 1, p[i + 1])))); return s; }); return new THREE.ExtrudeGeometry(g, { depth: 0.05, bevelEnabled: false }); }, [w, H]); // eslint-disable-line
  useEffect(() => () => land.dispose(), [land]);
  return (
    <group>
      <Panel3 w={w} h={H} k={`map${view}`} frame="#005bac" draw={(g, W, HH) => { if (view || plain) { g.fillStyle = '#cfeaf5'; g.fillRect(0, 0, W, HH); return; } for (let i = -12; i <= 12; i++) { const s = W / 25, c = (i + 12.5) * s; g.fillStyle = i % 2 ? '#bfe3f2' : '#d6eef7'; g.fillRect(c - s / 2, 0, s, HH); g.fillStyle = i === 0 ? '#c81f5a' : '#0a3f73'; g.fillRect(c - s / 2, HH - 0.21 * (W / w), s, 0.21 * (W / w)); g.fillStyle = '#fff'; g.font = `800 ${0.12 * (W / w)}px ${UI}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ar(Math.abs(i)) + (i < 0 ? '−' : ''), c, HH - 0.1 * (W / w)); } }} />
      <mesh geometry={land} position-z={0.005} castShadow receiveShadow><Mat c="#8fbf6a" rough={0.85} /></mesh>
      {route && cities.slice(1).map((c, i) => { const a = CITIES[cities[i]], b = CITIES[c]; return <Rod key={c} a={[X(a.lon), Y(a.lat), 0.075]} b={[X(b.lon), Y(b.lat), 0.075]} r={0.018} color="#c81f5a" />; })}
      {cities.map((c) => { const k = CITIES[c], sel = on.includes(c); return <Tap key={c} name={`city_${c}`} position={[X(k.lon), Y(k.lat), 0.06]} onTap={() => { sfx('pop'); set(sel ? on.filter((x) => x !== c) : [...on.slice(-1), c]); }}><mesh position-z={0.06} rotation-x={Math.PI / 2} castShadow><coneGeometry args={[0.045, 0.13, 12]} /><Mat c={sel ? '#c81f5a' : '#e2572b'} glow={sel ? 0.6 : 0.2} /></mesh><mesh><sphereGeometry args={[0.13, 8, 6]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>{sel ? <Txt text={plain || k.off === undefined ? c : `${c}\n${k.off === 0 ? 'توقيت غرينتش' : `${k.off > 0 ? '+' : '−'}${k.off} س`}`} size={0.15} bg="#fff" border="#c81f5a" position={[0, 0.28, 0.2]} /> : cities.length < 7 && <Txt text={c} size={0.14} bg="#ffffffdd" position={[0, 0.15, 0.12]} />}</Tap>; })}
    </group>
  );
}

/** كسور بالأشرطة أو الدوائر. عند سؤال التلوين يلمس الطالب الأجزاء. */
export function Frac({ shape, items, w, h, task }: B<'frac'>) {
  const shade = useT((s) => s.shade), ask = task?.input.type === 'shade', show = useReveal(task), n = items.length;
  const color = (i: number, k: number, it: (typeof items)[number]) => (ask ? (shade[`${i}/${k}`] ? HEX[shade[`${i}/${k}`]] : '#fbf8ee') : k < it.n ? HEX[it.color ?? 'blue'] : '#fbf8ee');
  if (shape === 'bar') { const rh = Math.min(0.6, h / n); return <>{items.map((it, i) => { const lw = it.label ? 0.75 : 0, L = w - lw - 0.1, c = L / it.d; return <group key={i} position={[0, ((n - 1) / 2 - i) * rh, 0]}>{it.label && <Txt text={show(it.label)} size={rh * 0.55} max={0.7} bg="#fff" position={[w / 2 - 0.35, 0, 0.1]} />}{Array.from({ length: it.d }, (_, k) => <Part key={k} name={`part_${i}_${k}`} id={`${i}/${k}`} ask={ask} position={[w / 2 - lw - c * (k + 0.5), 0, 0]}><mesh castShadow receiveShadow><boxGeometry args={[c * 0.95, rh * 0.8, 0.14]} /><Mat c={color(i, k, it)} /></mesh></Part>)}</group>; })}</>; }
  const per = n > 5 ? Math.ceil(n / 2) : n, rw = Math.ceil(n / per), cw = w / per, ch = h / rw, R = Math.min(cw * 0.44, (ch - (items[0].label ? 0.32 : 0.05)) / 2);
  return <>{items.map((it, i) => <group key={i} position={[((per - 1) / 2 - (i % per)) * cw, ((rw - 1) / 2 - Math.floor(i / per)) * ch + (it.label ? 0.14 : 0), 0]} rotation-x={-0.15}><mesh rotation-x={Math.PI / 2} position-z={-0.04} receiveShadow><cylinderGeometry args={[R * 1.08, R * 1.08, 0.05, 48]} /><Mat c="#e8dcc0" /></mesh>
    {Array.from({ length: it.d }, (_, k) => { const a0 = Math.PI / 2 - (k / it.d) * Math.PI * 2, da = (Math.PI * 2) / it.d, g = 0.025, N = Math.max(3, Math.ceil(da / 0.12)), mid = a0 - da / 2, pts: Pt[] = [[0, 0], ...Array.from({ length: N + 1 }, (_, q): Pt => { const a = a0 - da + g + ((da - 2 * g) * q) / N; return [Math.cos(a) * R, Math.sin(a) * R]; })]; return <Part key={k} name={`part_${i}_${k}`} id={`${i}/${k}`} ask={ask} position={[Math.cos(mid) * 0.02, Math.sin(mid) * 0.02, 0]}><Slab pts={pts} depth={0.13} color={color(i, k, it)} /></Part>; })}
    {it.label && <Txt text={show(it.label)} size={0.2} max={cw} bg="#fff" position={[0, -R - 0.17, 0.05]} />}</group>)}</>;
}
function Part({ id, ask, children, name, position }: { id: string; ask: boolean; children: React.ReactNode; name: string; position: [number, number, number] }) {
  return <Tap name={name} position={position} onTap={() => { const s = useT.getState(); if (!ask || s.solved || s.shown || s.locked) return sfx('tap'); const n = { ...s.shade }; if (n[id] === s.brush) delete n[id]; else n[id] = s.brush; sfx('place'); useT.setState({ shade: n }); }}>{children}</Tap>;
}

const CH: Record<string, Color> = { r: 'red', b: 'blue', g: 'green', y: 'yellow', o: 'orange', p: 'purple', k: 'pink', c: 'cyan', n: 'brown', x: 'gray' };
/** شبكة مربعات مجسّمة: مساحات، أنماط، تلوين، أو مستوى إحداثي توضع عليه النقاط. الأصل أسفل اليسار. */
export function Grid({ cols, rows, cells, polys, axes, points, mirror, w, h, task }: B<'grid'>) {
  const m = axes ? 0.3 : 0.06, u = Math.min((w - m * 2) / cols, (h - m * 2) / rows), W = u * cols, H = u * rows, ox = axes?.[0] ?? 0, oy = axes?.[1] ?? 0, X = (x: number) => -W / 2 + (x + ox) * u, Y = (y: number) => -H / 2 + (y + oy) * u, t = task?.input.type, { shade, pts, solved, shown, locked } = useT(), free = !(solved || shown || locked);
  const pick = (px: number, py: number) => {
    const s = useT.getState(); if (!free) return;
    if (t === 'shade') { const c = Math.floor((px + W / 2) / u), r = rows - 1 - Math.floor((py + H / 2) / u); if (c < 0 || r < 0 || c >= cols || r >= rows || (cells && cells[r][c] === '#')) return; const n = { ...s.shade }, id = `${r}/${c}`; if (n[id] === s.brush) delete n[id]; else n[id] = s.brush; sfx('place'); useT.setState({ shade: n }); }
    if (t === 'points') { const x = Math.round((px + W / 2) / u) - ox, y = Math.round((py + H / 2) / u) - oy; if (x < -ox || y < -oy || x > cols - ox || y > rows - oy) return; const has = s.pts.some(([a, b]) => a === x && b === y); sfx('pop'); useT.setState({ pts: has ? s.pts.filter(([a, b]) => a !== x || b !== y) : [...s.pts, [x, y]] }); }
  };
  return (
    <group>
      <Panel3 name="grid" w={W + m * 2} h={H + m * 2} k={JSON.stringify([cols, rows, axes, u, mirror, cells])} onPick={pick} draw={(g, PW) => {
        const k = PW / (W + m * 2), gx = (x: number) => (X(x) + W / 2 + m) * k, gy = (y: number) => (H / 2 + m - Y(y)) * k; g.textBaseline = 'middle'; g.textAlign = 'center';
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (!cells || cells[r][c] !== '#') { g.strokeStyle = '#b5c7d6'; g.lineWidth = 2.5; g.strokeRect((m + c * u) * k, (m + r * u) * k, u * k, u * k); }
        if (axes) { g.strokeStyle = '#22303c'; g.lineWidth = 6; g.beginPath(); g.moveTo(gx(-ox), gy(0)); g.lineTo(gx(cols - ox), gy(0)); g.moveTo(gx(0), gy(-oy)); g.lineTo(gx(0), gy(rows - oy)); g.stroke(); g.fillStyle = '#0a3f73'; g.font = `800 ${Math.min(0.17, u * 0.42) * k}px ${UI}`; const f = (n: number) => (n < 0 ? '−' : '') + ar(Math.abs(n)); for (let x = -ox; x <= cols - ox; x++) if (x || (!ox && !oy)) g.fillText(f(x), gx(x) - (x < 0 ? 0 : 0), gy(0) + 0.13 * k); for (let y = -oy; y <= rows - oy; y++) if (y) g.fillText(f(y), gx(0) - 0.14 * k, gy(y)); }
        if (mirror !== undefined) { g.strokeStyle = '#c81f5a'; g.lineWidth = 7; g.setLineDash([18, 14]); g.beginPath(); if (mirror === 'x') { g.moveTo(gx(-ox), gy(0)); g.lineTo(gx(cols - ox), gy(0)); } else { const x = mirror === 'y' ? 0 : mirror; g.moveTo(gx(x), gy(-oy)); g.lineTo(gx(x), gy(rows - oy)); } g.stroke(); g.setLineDash([]); }
      }} />
      {cells?.flatMap((r, i) => [...r].map((c, j) => CH[c] && <mesh key={`${i}/${j}`} position={[-W / 2 + (j + 0.5) * u, H / 2 - (i + 0.5) * u, 0.04]} castShadow receiveShadow><boxGeometry args={[u * 0.94, u * 0.94, 0.08]} /><Mat c={HEX[CH[c]]} /></mesh>))}
      {Object.entries(shade).map(([k, c]) => { const [r, cc] = k.split('/').map(Number); return <mesh key={k} position={[-W / 2 + (cc + 0.5) * u, H / 2 - (r + 0.5) * u, 0.045]} castShadow onClick={(e) => { e.stopPropagation(); pick(-W / 2 + (cc + 0.5) * u, H / 2 - (r + 0.5) * u); }}><boxGeometry args={[u * 0.92, u * 0.92, 0.09]} /><Mat c={HEX[c]} glow={0.1} /></mesh>; })}
      {polys?.map((p, i) => <group key={i}><Lift name={`poly_${i}`}><Slab pts={p.pts.map(([x, y]): Pt => [X(x), Y(y)])} depth={0.05} color={HEX[p.color]} /></Lift>{p.label && <Txt text={p.label} size={Math.min(0.2, u * 0.8)} color={inkOn(p.color)} position={[X(p.pts.reduce((a, q) => a + q[0], 0) / p.pts.length), Y(p.pts.reduce((a, q) => a + q[1], 0) / p.pts.length), 0.075]} />}</group>)}
      {points?.map((p, i) => <group key={i} position={[X(p.x), Y(p.y), 0.05]}><mesh castShadow><sphereGeometry args={[Math.min(0.07, u * 0.2), 16, 12]} /><Mat c="#005bac" /></mesh>{p.label && <Txt text={p.label} size={0.16} bg="#ffffffdd" position={[0.17, 0.16, 0.06]} />}</group>)}
      {pts.length > 2 && (t === 'points') && solved && <Outline pts={pts.map(([x, y]): Pt => [X(x), Y(y)])} />}
      {pts.map(([x, y]) => <mesh key={`${x},${y}`} position={[X(x), Y(y), 0.07]} castShadow onClick={(e) => { e.stopPropagation(); pick(X(x), Y(y)); }}><sphereGeometry args={[Math.min(0.085, u * 0.26), 16, 12]} /><Mat c="#c81f5a" glow={0.35} /></mesh>)}
    </group>
  );
}
function Outline({ pts }: { pts: Pt[] }) { const c = pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length], [0, 0]), s = [...pts].sort((a, b) => Math.atan2(a[1] - c[1], a[0] - c[0]) - Math.atan2(b[1] - c[1], b[0] - c[0])); return <>{s.map((p, i) => { const q = s[(i + 1) % s.length]; return <Rod key={i} a={[p[0], p[1], 0.07]} b={[q[0], q[1], 0.07]} r={0.02} color="#c81f5a" />; })}</>; }
function Lift({ children, name }: { children: React.ReactNode; name: string }) {
  const r = useRef<THREE.Group>(null), [on, set] = useState(false); useEffect(() => { const t = gsap.to(r.current!.position, { z: on ? 0.16 : 0, duration: 0.35, ease: 'back.out(2)' }); return () => { t.kill(); }; }, [on]);
  return <group ref={r} name={name} onClick={(e) => { if (useT.getState().id && ['points', 'shade'].includes(curInput())) return; e.stopPropagation(); if (e.delta < 8) { sfx('pick'); set(!on); } }}>{children}</group>;
}
export const curTask: { t: Task | null } = { t: null };
const curInput = () => curTask.t?.input.type ?? '';

/** مخطط أشكال بأبعادها أو زواياها: لمس الشكل يرفعه عن اللوح لتمييزه. */
export function Plan({ shapes, w, h, task }: B<'plan'>) {
  const xs = shapes.flatMap((s) => s.pts.map((p) => p[0])), ys = shapes.flatMap((s) => s.pts.map((p) => p[1])), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), k = Math.min((w - 0.7) / (x1 - x0), (h - 0.55) / (y1 - y0)), X = (x: number) => (x - (x0 + x1) / 2) * k, Y = (y: number) => (y - (y0 + y1) / 2) * k, show = useReveal(task);
  return (
    <group rotation-x={-0.06}>
      <mesh position-z={-0.06} receiveShadow castShadow><boxGeometry args={[Math.min(w, (x1 - x0) * k + 0.75), Math.min(h, (y1 - y0) * k + 0.6), 0.05]} /><Mat c="#fbf7ec" rough={0.95} /></mesh>
      {shapes.map((s, i) => {
        const P = s.pts.map(([x, y]): Pt => [X(x), Y(y)]), c = centroid(P);
        return <group key={i} position-z={i * 0.012}><Lift name={`shape_${i}`}><Slab pts={P} depth={0.07} color={HEX[s.color]} />{s.label && <Txt text={show(s.label)} size={Math.min(0.24, Math.abs(area(P)) ** 0.5 * 0.3)} max={Math.max(0.35, Math.min(Math.abs(area(P)) ** 0.5 * 0.95, (Math.max(...P.map((q) => q[0])) - Math.min(...P.map((q) => q[0]))) * 0.92))} color={inkOn(s.color)} position={[c[0], c[1], 0.095]} />}
          {s.corners?.map((t, j) => { if (!t) return null; const p = P[j], a = P[(j + P.length - 1) % P.length], b = P[(j + 1) % P.length], u1 = unit(a, p), u2 = unit(b, p), d = unit([u1[0] + u2[0], u1[1] + u2[1]], [0, 0]), half = Math.acos(Math.max(-1, Math.min(1, u1[0] * u2[0] + u1[1] * u2[1]))) / 2, r = Math.min(0.55, Math.max(0.2, 0.115 / Math.max(0.2, Math.sin(half)))); return <Txt key={j} text={show(t)} size={0.155} color="#7a0f34" bg="#ffffffcc" position={[p[0] + d[0] * r, p[1] + d[1] * r, 0.1]} />; })}</Lift>
          {s.dims?.map((d, j) => { const a = P[d.i], b = P[(d.i + 1) % P.length], n = unit([b[1] - a[1], a[0] - b[0]], [0, 0]), g = area(P) > 0 ? 1 : -1; return <Txt key={j} text={show(d.text)} size={0.17} color="#7a0f34" bg="#fff6ddee" position={[(a[0] + b[0]) / 2 + n[0] * 0.15 * g, (a[1] + b[1]) / 2 + n[1] * 0.12 * g, 0.12]} />; })}</group>;
      })}
    </group>
  );
}
const unit = (a: number[], b: number[]): Pt => { const x = a[0] - b[0], y = a[1] - b[1], L = Math.hypot(x, y) || 1; return [x / L, y / L]; };
export const area = (p: Pt[]) => p.reduce((s, [x, y], i) => { const [a, b] = p[(i + 1) % p.length]; return s + (x * b - a * y) / 2; }, 0);
export const centroid = (p: Pt[]): Pt => { const A = area(p) || 1e-9; let x = 0, y = 0; p.forEach(([a, b], i) => { const [c, d] = p[(i + 1) % p.length], k = a * d - c * b; x += (a + c) * k; y += (b + d) * k; }); return [x / (6 * A), y / (6 * A)]; };

