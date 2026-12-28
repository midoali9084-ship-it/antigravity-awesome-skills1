/**
 * ترميز بسيط للنصوص الرياضية في ملفات الدروس (تُكتب الأرقام لاتينية وتظهر عربية):
 *   {3/4} كسر عمودي · {2 3/4} عدد كسري (العدد الصحيح يسار الكسر) · سم^2 أس · -5 سالب · 2.5 فاصلة عشرية · % نسبة
 */
export type Seg = { t: 'text'; s: string } | { t: 'sup'; s: string } | { t: 'frac'; w?: string; n: string; d: string };

const DIG = '٠١٢٣٤٥٦٧٨٩';
/** يحوّل الأرقام والفاصلة والنسبة والسالب، ولا يمس علامات الترقيم. */
export const arText = (s: string) => s.replace(/(\d)\.(?=\d)/g, '$1٫').replace(/(^|[\s(،\n])-(?=[\d؟سن])/g, '$1−').replace(/ - /g, ' − ').replace(/%/g, '٪').replace(/\d/g, (d) => DIG[+d]);

export function segments(src: string): Seg[] {
  const out: Seg[] = [];
  for (const p of src.split(/(\{[^}]*\}|\^\d+)/)) {
    if (!p) continue;
    const m = /^\{(?:(\S+) )?([^/}]+)\/([^}]+)\}$/.exec(p);
    if (m) out.push({ t: 'frac', w: m[1] && arText(m[1]), n: arText(m[2]), d: arText(m[3]) });
    else if (/^\^\d+$/.test(p)) out.push({ t: 'sup', s: arText(p.slice(1)) });
    else out.push({ t: 'text', s: arText(p) });
  }
  return out;
}
/** نص عادي بلا ترميز، للسجلات ولوحة المعلم. */
export const plain = (src: string) => segments(src).map((x) => (x.t === 'frac' ? `${x.w ? `${x.w} و` : ''}(${x.n} على ${x.d})` : x.t === 'sup' ? (x.s === '٢' ? ' مربع' : ` أس ${x.s}`) : x.s)).join('');

const NAMES: Record<string, string> = { '1/2': 'نصف', '1/3': 'ثلث', '2/3': 'ثلثين', '1/4': 'ربع', '3/4': 'ثلاثة أرباع', '1/5': 'خمس', '2/5': 'خمسين', '3/5': 'ثلاثة أخماس', '4/5': 'أربعة أخماس', '1/10': 'عشر' };
/** صيغة للنطق. */
export const spoken = (src: string) => src.replace(/\{(?:([^\s{}/]+) )?([^/}]+)\/([^}]+)\}/g, (_, w, n, d) => `${w ? `${w} و ` : ''}${NAMES[`${n}/${d}`] ?? `${n} على ${d}`}`).replace(/سم\^2/g, 'سنتيمتر مربع').replace(/م\^2/g, 'متر مربع').replace(/\^2/g, ' مربع').replace(/(^|\s)-(?=\d)/g, '$1سالب ').replace(/×/g, ' في ').replace(/÷/g, ' على ').replace(/%/g, ' بالمئة ').replace(/(\d)\.(\d)/g, '$1 فاصلة $2');
