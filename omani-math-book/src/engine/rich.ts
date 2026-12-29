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
export const spoken = (src: string) => src.replace(/\{(?:([^\s{}/]+) )?([^/}]+)\/([^}]+)\}/g, (_, w, n, d) => `${w ? `${w} و ` : ''}${NAMES[`${n}/${d}`] ?? `${n} على ${d}`}`).replace(/(?<![ء-ي])سم\^2/g, 'سنتيمتر مربع').replace(/م\^2/g, 'متر مربع').replace(/\^2/g, ' مربع').replace(/(^|[\s(])-(?=\d)/g, '$1سالب ').replace(/(\d{1,2}):(\d\d)(?!\d)/g, (_, h, m) => `${+h}${+m ? ` و ${+m} دقيقة` : ''}`).replace(/(\d) : (?=\d)/g, '$1 إلى ').replace(/= ؟|؟ =|…/g, ' كم ').replace(/=/g, ' يساوي ').replace(/\+/g, ' زائد ').replace(/[−]/g, ' ناقص ').replace(/°/g, ' درجة ').replace(/(?<![ء-ي])سم(?![ء-ي\u064b-\u0652])/g, 'سنتيمتر').replace(/(?<![ء-ي])كغم/g, 'كيلوغرام').replace(/ملم/g, 'مليمتر').replace(/كم\/ساعة/g, 'كيلومتر في الساعة').replace(/×/g, ' ضرب ').replace(/÷/g, ' تقسيم ').replace(/(?<![ء-ي])مل(?![ء-ي])/g, 'مليلتر').replace(/(?<![ء-ي])غم(?![ء-ي])/g, 'غرام').replace(/[▲■\u200f«»]/g, ' ').replace(/%/g, ' بالمئة ').replace(/(\d)\.(\d)/g, '$1 فاصلة $2').replace(/ {2,}/g, ' ').replace(/\.{2}(?!\.)/g, '.').replace(/ ([.،؟!])/g, '$1').trim();

/** مفتاح المقطع الصوتي: بصمة النص المنطوق، فلا يلزم ترقيم يدوي. */
export const voiceKey = (t: string) => { let h = 2166136261; for (const c of t.trim()) h = Math.imul(h ^ c.codePointAt(0)!, 16777619); return (h >>> 0).toString(36); };
