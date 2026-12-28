import type { Unit, Quantity } from './types';

export const UNIT: Record<Unit, { short: string; long: string; kind: Quantity; base: number }> = {
  g: { short: 'غم', long: 'غرام', kind: 'mass', base: 1 },
  kg: { short: 'كغم', long: 'كيلوغرام', kind: 'mass', base: 1000 },
  ml: { short: 'مل', long: 'مليلتر', kind: 'capacity', base: 1 },
  l: { short: 'لتر', long: 'لتر', kind: 'capacity', base: 1000 },
};
export const KIND: Record<Quantity, string> = { mass: 'الكتلة', capacity: 'السعة' };

const round = (n: number) => Number(n.toFixed(6));

/** ١٢١٤٫٧ — أرقام عربية بالفاصلة العشرية العربية، كما في الكتاب. */
export const ar = (n: number | string) => String(typeof n === 'number' ? round(n) : n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]).replace(/\./g, '٫');
export const measure = (value: number, unit: Unit) => `${ar(value)} ${UNIT[unit].short}`;

/** يقبل ١٣٫٣ و 13.3 و 13,3 والمسافات بين الخانات. يعيد null إن لم يكن عددًا. */
export function parse(s: string): number | null {
  const t = s.trim().replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[\s٬\u00a0\u202f]/g, '').replace(/[٫،,]/g, '.');
  return /^\d*\.?\d+$|^\d+\.$/.test(t) ? Number(t) : null;
}
export const same = (a: number, b: number) => Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b));

export function convert(value: number, from: Unit, to: Unit): number {
  if (UNIT[from].kind !== UNIT[to].kind) throw new Error('لا يمكن التحويل بين الكتلة والسعة');
  return round((value * UNIT[from].base) / UNIT[to].base);
}
export const shuffle = <T,>(a: readonly T[], rnd = Math.random): T[] => {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
};
/** «سؤال واحد، سؤالان، ٣ أسئلة، ١١ سؤالاً» */
export const count = (n: number, [one, two, few, many]: [string, string, string, string]) => (n === 1 ? one : n === 2 ? two : n % 100 >= 3 && n % 100 <= 10 ? `${ar(n)} ${few}` : `${ar(n)} ${many}`);
