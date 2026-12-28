import { useRef, useState } from 'react';
import { useApp, useProgress } from '../engine/store';
import { ar } from '../engine/numbers';
import { mastery } from '../engine/progress';
import { Btn } from '../stages/kit';
import { Stars } from './icons';
import { toPdf } from './pdf';

export function Certificate() {
  const { student, lesson, leave } = useApp(), p = useProgress(), ref = useRef<HTMLDivElement>(null), [msg, setMsg] = useState(''), stars = p?.stages[lesson.stages[lesson.stages.length - 1].id]?.stars ?? 0;
  const save = async () => { setMsg('نجهّز الملف…'); try { await toPdf(ref.current!, `شهادة ${student!.name}.pdf`, true); setMsg('حُفظت الشهادة في التنزيلات.'); } catch { setMsg('تعذّر حفظ الملف. حاول مرة أخرى.'); } };
  return (
    <div className="veil"><div className="cert-wrap" role="dialog" aria-label="شهادة إكمال الدرس">
      <div className="cert" ref={ref}><div className="frame"><small>الرياضيات · الصف السادس</small><h1>شهادة إكمال الدرس</h1><p>تشهد «رحلتي في عالم الرياضيات» أن</p><h2>{student!.name}</h2><p>أتمّ بنجاح الدرس <bdi dir="ltr">{lesson.code}</bdi> «{lesson.title}»</p><div className="nums"><span><b>{ar(p?.quizBest ?? 0)}٪</b>الاختبار النهائي</span><span><b>{ar(mastery(lesson, p))}٪</b>نسبة الإتقان</span><span><b>{ar(student!.xp)}</b>نقطة خبرة</span></div><Stars n={stars} big /><footer>{new Date(p?.stages[lesson.stages[lesson.stages.length - 1].id]?.at ?? Date.now()).toLocaleDateString('ar-OM-u-nu-arab-ca-gregory', { day: 'numeric', month: 'long', year: 'numeric' })}</footer></div></div>
      <div className="row"><Btn id="cert-pdf" onClick={() => void save()}>حمّل الشهادة PDF</Btn>{!('claude' in window) && <Btn kind="soft" onClick={() => print()}>اطبع</Btn>}<Btn kind="soft" id="cert-close" onClick={() => leave(3)}>إلى الخريطة</Btn></div>{msg && <p className="msg" role="status">{msg}</p>}
    </div></div>
  );
}
