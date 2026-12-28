import { segments } from '../engine/rich';
/** نص رياضي في الواجهة: كسر عمودي، عدد كسري (الصحيح يسار الكسر)، أس، سالب. */
export function Rich({ text }: { text: string }) {
  return <>{segments(text).map((s, i) => (s.t === 'text' ? <span key={i}>{s.s}</span> : s.t === 'sup' ? <sup key={i}>{s.s}</sup> : <span key={i} className="mx" dir="ltr">{s.w && <span>{s.w}</span>}<span className="fr"><span>{s.n}</span><span>{s.d}</span></span></span>))}</>;
}
