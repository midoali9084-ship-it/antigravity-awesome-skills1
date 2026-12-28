import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import '@fontsource/almarai/400.css'; import '@fontsource/almarai/700.css'; import '@fontsource/almarai/800.css';
import '../ui/styles.css'; import './teacher.css';
import type { Lesson, StudentRecord } from '../engine/types';
import { LESSONS, stageOf } from '../engine/lessons';
import { ar } from '../engine/numbers';
import { completion, mastery, missed, skillStats } from '../engine/progress';
import { getRepo, type Repo } from '../engine/repo';
import { Stars } from '../ui/icons';
import { toPdf } from '../ui/pdf';

const day = (t: number) => new Date(t).toLocaleDateString('ar-OM-u-nu-arab-ca-gregory', { day: 'numeric', month: 'long', year: 'numeric' });
const level = (m: number) => (m >= 80 ? ['متقن', 'good'] : m >= 60 ? ['يقترب من الإتقان', 'mid'] : ['يحتاج إلى دعم', 'low']);
const Meter = ({ v }: { v: number }) => <span className={`meter ${level(v)[1]}`}><i><b style={{ width: `${v}%` }} /></i>{ar(v)}٪</span>;

export function Dashboard() {
  const [repo, setRepo] = useState<Repo | null>(null), [auth, setAuth] = useState<boolean | null>(null), [rows, setRows] = useState<StudentRecord[] | null>(null), [lid, setLid] = useState(Object.keys(LESSONS)[0]), [pick, setPick] = useState<string | null>(null), [err, setErr] = useState(''), [q, setQ] = useState(''), [msg, setMsg] = useState('');
  const l = LESSONS[lid], report = useRef<HTMLDivElement>(null);
  useEffect(() => { void getRepo().then(async (r) => { setRepo(r); setAuth(r.teacherReady ? await r.teacherReady() : true); }); }, []);
  const load = () => { setErr(''); repo!.list().then(setRows, () => setErr('تعذّر تحميل سجلات الطلاب. تحقق من الاتصال ثم حدّث القائمة.')); };
  useEffect(() => { if (repo && auth) load(); }, [repo, auth]); // eslint-disable-line
  const list = useMemo(() => (rows ?? []).filter((r) => `${r.name} ${r.section}`.includes(q.trim())).sort((a, b) => a.name.localeCompare(b.name, 'ar')), [rows, q]), one = list.find((r) => r.id === pick);
  if (auth === null) return <p className="t-wait">نفتح لوحة المعلم…</p>;
  if (!auth) return <SignIn repo={repo!} done={() => setAuth(true)} />;
  const pdf = async () => { setMsg('نجهّز التقرير…'); try { await toPdf(report.current!, one ? `تقرير ${one.name}.pdf` : `تقرير الصف - الدرس ${l.id}.pdf`); setMsg('حُفظ التقرير في التنزيلات.'); } catch { setMsg('تعذّر إنشاء التقرير. حاول مرة أخرى.'); } };
  return (
    <div className="teacher">
      <header className="t-head"><div><h1>لوحة المعلم</h1><a href="./index.html">إلى الكتاب</a></div>
        <div className="t-tools"><label>الدرس<select value={lid} onChange={(e) => setLid(e.target.value)}>{Object.values(LESSONS).map((x) => <option key={x.id} value={x.id}>{x.code} {x.title}</option>)}</select></label><label>بحث<input type="search" value={q} onChange={(e) => { setQ(e.target.value); setPick(null); }} placeholder="اسم أو شعبة" /></label><button className="btn soft" data-id="reload" onClick={load}>حدّث</button><button className="btn main" data-id="pdf" disabled={!list.length} onClick={() => void pdf()}>صدّر التقرير PDF</button></div></header>
      {repo!.mode === 'local' && <p className="t-note">تعرض هذه اللوحة الطلاب الذين لعبوا على هذا الجهاز. لجمع نتائج كل الأجهزة، اربط المشروع بـ Firebase كما في ملف README.</p>}
      {(err || msg) && <p className="t-note" role="status">{err || msg}</p>}
      <div ref={report} className="report">{rows && !list.length ? <section className="t-card"><h2>{rows.length ? 'لا نتائج لهذا البحث' : 'لا يوجد طلاب بعد'}</h2><p>{rows.length ? 'جرّب اسمًا آخر.' : 'يظهر الطالب هنا بعد أن يسجّل اسمه ويفتح الكتاب.'}</p></section> : one ? <One r={one} l={l} back={() => setPick(null)} /> : rows && <Class rows={list} l={l} open={setPick} />}</div>
    </div>
  );
}
function SignIn({ repo, done }: { repo: Repo; done(): void }) {
  const [err, setErr] = useState(''); const go = async (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const f = new FormData(e.currentTarget); try { await repo.teacherSignIn!(String(f.get('email')), String(f.get('password'))); done(); } catch (x) { setErr((x as Error).message); } };
  return <div className="teacher"><form className="t-card t-login" onSubmit={go}><h1>دخول المعلم</h1><label>البريد الإلكتروني<input name="email" type="email" dir="ltr" required /></label><label>كلمة المرور<input name="password" type="password" dir="ltr" required /></label>{err && <p className="hint">{err}</p>}<button className="btn main">دخول</button></form></div>;
}
function Class({ rows, l, open }: { rows: StudentRecord[]; l: Lesson; open(id: string): void }) {
  const ps = rows.map((r) => r.lessons[l.id]), avg = (f: (i: number) => number) => Math.round(rows.reduce((n, _, i) => n + f(i), 0) / Math.max(1, rows.length));
  const skills = Object.entries(l.skills).map(([id, title]) => { const s = ps.map((p) => skillStats(l, p).find((x) => x.id === id)!), total = s.reduce((n, x) => n + x.total, 0), ok = s.reduce((n, x) => n + x.ok, 0); return { id, title, v: total ? Math.round((100 * ok) / total) : null }; });
  const hard = useMemo(() => { const m = new Map<string, { label: string; stage: string; who: number; wrong: number }>(); ps.forEach((p) => missed(p).forEach((x) => { const e = m.get(x.q) ?? { label: x.label, stage: x.stage, who: 0, wrong: 0 }; e.who++; e.wrong += x.wrong; m.set(x.q, e); })); return [...m.values()].sort((a, b) => b.who - a.who || b.wrong - a.wrong).slice(0, 8); }, [rows, l]); // eslint-disable-line
  return (
    <>
      <section className="t-card"><h2>الدرس <bdi dir="ltr">{l.code}</bdi>: {l.title}</h2><p className="t-sub">{day(Date.now())}</p><div className="t-stats"><p><b>{ar(rows.length)}</b>عدد الطلاب</p><p><b>{ar(avg((i) => completion(l, ps[i])))}٪</b>متوسط الإنجاز</p><p><b>{ar(avg((i) => mastery(l, ps[i])))}٪</b>متوسط الإتقان</p><p><b>{ar(ps.filter((p) => (p?.quizBest ?? 0) >= 60).length)}</b>اجتازوا الاختبار</p></div></section>
      <section className="t-card wide"><h2>الطلاب</h2><table><thead><tr><th>الطالب</th><th>الشعبة</th>{l.stages.map((s) => <th key={s.id}>{s.short}</th>)}<th>أفضل اختبار</th><th>الإتقان</th></tr></thead><tbody>{rows.map((r, i) => <tr key={r.id} data-id="student"><td><button onClick={() => open(r.id)}>{r.name}</button></td><td>{r.section || '—'}</td>{l.stages.map((s) => <td key={s.id}>{ps[i]?.stages[s.id] ? <Stars n={ps[i]!.stages[s.id].stars} /> : '—'}</td>)}<td>{ps[i]?.quizTries ? `${ar(ps[i]!.quizBest)}٪` : '—'}</td><td><Meter v={mastery(l, ps[i])} /></td></tr>)}</tbody></table></section>
      <div className="t-two"><section className="t-card"><h2>دقة الإجابات حسب المهارة</h2><ul className="t-skills">{skills.map((s) => <li key={s.id}><span>{s.title}</span>{s.v === null ? <em>لا إجابات بعد</em> : <Meter v={s.v} />}</li>)}</ul></section>
        <section className="t-card"><h2>أكثر الأسئلة إخفاقًا</h2>{hard.length ? <ul className="t-miss">{hard.map((h) => <li key={h.label}><b>{h.label}</b><span>{stageOf(l, h.stage).short} · أخطأ فيه {ar(h.who)} من {ar(rows.length)}</span></li>)}</ul> : <p>لم تُسجَّل إجابات خاطئة.</p>}</section></div>
    </>
  );
}
function One({ r, l, back }: { r: StudentRecord; l: Lesson; back(): void }) {
  const p = r.lessons[l.id], m = mastery(l, p), miss = missed(p), mins = (n: number) => (n < 60 ? `${ar(Math.round(n))} ث` : `${ar(Math.round(n / 60))} د`);
  return (
    <>
      <section className="t-card"><button className="btn ghost" data-id="back" data-html2canvas-ignore onClick={back}>كل الطلاب</button><h2>{r.name} <small>{r.section}</small></h2><p className="t-sub">الدرس <bdi dir="ltr">{l.code}</bdi>: {l.title} · آخر نشاط {day(r.updatedAt)}</p>
        <div className="t-stats"><p><b>{ar(m)}٪</b>الإتقان: {level(m)[0]}</p><p><b>{ar(completion(l, p))}٪</b>الإنجاز</p><p><b>{ar(p?.quizBest ?? 0)}٪</b>أفضل اختبار ({ar(p?.quizTries ?? 0)} محاولة)</p><p><b>{ar(r.xp)}</b>نقطة خبرة، {ar(r.badges.length)} شارات</p></div></section>
      <section className="t-card wide"><h2>درجات الأنشطة</h2><table><thead><tr><th>النشاط</th><th>النجوم</th><th>الدرجة</th><th>المحاولات</th><th>الأخطاء</th><th>الزمن</th></tr></thead><tbody>{l.stages.map((s) => { const x = p?.stages[s.id]; return <tr key={s.id}><td>{s.title}</td><td>{x ? <Stars n={x.stars} /> : 'لم يبدأ'}</td><td>{x ? `${ar(x.score)}٪` : '—'}</td><td>{x ? ar(x.attempts) : '—'}</td><td>{x ? ar(x.mistakes) : '—'}</td><td>{x ? mins(x.seconds) : '—'}</td></tr>; })}</tbody></table></section>
      <div className="t-two"><section className="t-card"><h2>المهارات</h2><ul className="t-skills">{skillStats(l, p).map((s) => <li key={s.id}><span>{s.title}</span>{s.percent === null ? <em>لا إجابات بعد</em> : <Meter v={s.percent} />}</li>)}</ul></section>
        <section className="t-card"><h2>الأسئلة التي أخفق فيها</h2>{miss.length ? <ul className="t-miss">{miss.map((x) => <li key={x.q}><b>{x.label}</b><span>آخر إجابة خاطئة: {x.last} · الأخطاء: {ar(x.wrong)} · {x.fixed ? 'صحّحها لاحقًا' : 'لم يصحّحها بعد'}</span></li>)}</ul> : <p>لا توجد أخطاء مسجّلة.</p>}</section></div>
    </>
  );
}
