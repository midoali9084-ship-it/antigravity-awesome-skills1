/** المقاييس الإحصائية تُحسب من بيانات الكتاب مباشرة، فلا تُكتب إجابة يدويًا. */
export const mean = (d: number[]) => d.reduce((a, b) => a + b, 0) / d.length;
export const median = (d: number[]) => { const s = [...d].sort((a, b) => a - b), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
export const range = (d: number[]) => Math.max(...d) - Math.min(...d);
export const modes = (d: number[]) => { const n = (x: number) => d.filter((y) => y === x).length, m = Math.max(...d.map(n)); return [...new Set(d.filter((x) => n(x) === m))].sort((a, b) => a - b); };
