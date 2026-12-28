/** مدن خريطة المناطق الزمنية في الكتاب، وفرقها عن توقيت غرينتش كما يُقرأ من خريطة الكتاب التقريبية ص ٢٠ (لا كما هو رسميًّا اليوم). */
export interface City { lat: number; lon: number; off?: number }
export const CITIES: Record<string, City> = {
  'أنكوريج': { lat: 61.2, lon: -149.9, off: -10 }, 'نيويورك': { lat: 40.7, lon: -74, off: -5 }, 'أكابولكو': { lat: 16.9, lon: -99.9, off: -7 }, 'كيتو': { lat: -0.2, lon: -78.5, off: -5 },
  'ريو دي جانيرو': { lat: -22.9, lon: -43.2, off: -3 }, 'مونتيفيديو': { lat: -34.9, lon: -56.2, off: -4 }, 'لشبونة': { lat: 38.7, lon: -6.9, off: 0 }, 'نواكشوط': { lat: 18.1, lon: -15.9, off: -1 },
  'لاغوس': { lat: 6.5, lon: 3.4, off: 0 }, 'كيب تاون': { lat: -33.9, lon: 18.4, off: 1 }, 'أنقرة': { lat: 39.9, lon: 32.9, off: 2 }, 'مسقط': { lat: 23.6, lon: 58.4, off: 4 },
  'أومسك': { lat: 55, lon: 73.4, off: 5 }, 'كولومبو': { lat: 6.9, lon: 78.5, off: 5 }, 'أولان باتور': { lat: 47.9, lon: 106.9, off: 7 }, 'مانيلا': { lat: 14.6, lon: 121, off: 8 },
  'بورت مورسبي': { lat: -9.4, lon: 147.2, off: 10 }, 'سيدني': { lat: -33.9, lon: 150.5, off: 10 },
  // مدن الدرسين ٣٠-٢ و ٣١-١ (فروقها في بيانات الدرس نفسه)
  'كاياو': { lat: -12, lon: -77.1 }, 'ساو باولو': { lat: -23.5, lon: -46.6 }, 'كراتشي': { lat: 24.9, lon: 67 }, 'طوكيو': { lat: 35.7, lon: 139.7 }, 'أديلايد': { lat: -34.9, lon: 138.6 },
  'باريس': { lat: 48.9, lon: 2.4 }, 'برشلونة': { lat: 41.4, lon: 2.2 }, 'جينيف': { lat: 46.2, lon: 6.1 }, 'روما': { lat: 41.9, lon: 12.5 }, 'براغ': { lat: 50.1, lon: 14.4 }, 'برلين': { lat: 52.5, lon: 13.4 },
};
export type View = [number, number, number, number];
/** يقص مضلع اليابسة [طول، عرض، …] على مستطيل العرض. */
export function clipLand(p: number[], [x0, y0, x1, y1]: View): number[] {
  let P = Array.from({ length: p.length / 2 }, (_, i) => [p[2 * i], p[2 * i + 1]]);
  for (const [a, v, s] of [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]]) P = P.flatMap((q, i) => { const r = P[(i + P.length - 1) % P.length], q1 = (q[a] - v) * s >= 0, r1 = (r[a] - v) * s >= 0, t = (v - r[a]) / (q[a] - r[a]), c = [r[0] + t * (q[0] - r[0]), r[1] + t * (q[1] - r[1])]; return q1 ? (r1 ? [q] : [c, q]) : r1 ? [c] : []; });
  return P.flat();
}
