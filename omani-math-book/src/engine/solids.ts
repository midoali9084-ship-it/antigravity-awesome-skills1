import type { SolidName } from './types';
type V3 = [number, number, number];
export interface Solid { verts: V3[]; faces: number[][]; edges: [number, number][] }
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const P = (1 + Math.sqrt(5)) / 2;
const ring = (n: number, y: number, r = 1): V3[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + Math.PI / 2 + (n % 2 ? 0 : Math.PI / n); return [Math.cos(a) * r, y, Math.sin(a) * r]; });
const signs = (f: (a: number, b: number) => V3): V3[] => [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => f(a, b));

function vertices(s: SolidName): V3[] {
  const box = (x: number, y: number, z: number): V3[] => [-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [-1, 1].map((c): V3 => [a * x, b * y, c * z])));
  if (s === 'cube') return box(0.8, 0.8, 0.8);
  if (s === 'cuboid') return box(1.05, 0.6, 0.65);
  if (s === 'tetra') return [[0, 1, 0], ...ring(3, -1 / 3, Math.sqrt(8) / 3)];
  if (s === 'octa') return [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  if (s === 'icosa') return [...signs((a, b) => [0, a, b * P]), ...signs((a, b) => [a, b * P, 0]), ...signs((a, b) => [a * P, 0, b])].map(([x, y, z]): V3 => [x / 1.9, y / 1.9, z / 1.9]);
  if (s === 'dodeca') return [...box(1, 1, 1), ...signs((a, b) => [0, a / P, b * P]), ...signs((a, b) => [a / P, b * P, 0]), ...signs((a, b) => [a * P, 0, b / P])].map(([x, y, z]): V3 => [x / 1.73, y / 1.73, z / 1.73]);
  const n = Number(s.replace(/\D/g, ''));
  return s.startsWith('prism') ? [...ring(n, 0.75, 0.85), ...ring(n, -0.75, 0.85)] : [[0, 0.95, 0], ...ring(n, -0.7, 0.95)];
}
const memo = new Map<string, Solid>();
/** يستخرج أوجه المجسم المحدّب وأحرفه من رؤوسه، فلا تُكتب الأعداد يدويًا. */
export function solid(name: SolidName): Solid {
  const hit = memo.get(name); if (hit) return hit;
  const verts = vertices(name), faces: number[][] = [], seen = new Set<string>();
  for (let i = 0; i < verts.length; i++) for (let j = i + 1; j < verts.length; j++) for (let k = j + 1; k < verts.length; k++) {
    let n = cross(sub(verts[j], verts[i]), sub(verts[k], verts[i])); const L = Math.hypot(...n); if (L < 1e-6) continue; n = [n[0] / L, n[1] / L, n[2] / L];
    const d = verts.map((v) => dot(n, sub(v, verts[i]))); if (d.some((x) => x > 1e-6) && d.some((x) => x < -1e-6)) continue;
    if (d.some((x) => x > 1e-6)) n = [-n[0], -n[1], -n[2]];
    const on = d.flatMap((x, q) => (Math.abs(x) < 1e-6 ? [q] : [])), key = on.join(); if (seen.has(key)) continue; seen.add(key);
    const c: V3 = [0, 1, 2].map((a) => on.reduce((t, q) => t + verts[q][a], 0) / on.length) as V3, u = sub(verts[on[0]], c), w = cross(n, u);
    faces.push(on.sort((a, b) => Math.atan2(dot(w, sub(verts[a], c)), dot(u, sub(verts[a], c))) - Math.atan2(dot(w, sub(verts[b], c)), dot(u, sub(verts[b], c)))));
  }
  const E = new Map<string, [number, number]>(); for (const f of faces) f.forEach((a, i) => { const b = f[(i + 1) % f.length], e: [number, number] = a < b ? [a, b] : [b, a]; E.set(e.join(), e); });
  const r = { verts, faces, edges: [...E.values()] }; memo.set(name, r); return r;
}
export const counts = (name: SolidName) => { const s = solid(name); return { faces: s.faces.length, edges: s.edges.length, verts: s.verts.length }; };
export const adjacent = (s: Solid, a: number, b: number) => s.faces[a].filter((v) => s.faces[b].includes(v)).length >= 2;
