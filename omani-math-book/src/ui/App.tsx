import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import '@fontsource/almarai/400.css'; import '@fontsource/almarai/700.css'; import '@fontsource/almarai/800.css';
import '@fontsource/noto-naskh-arabic/400.css'; import '@fontsource/noto-naskh-arabic/700.css';
import './styles.css';
import { useApp, useProgress, type Spread } from '../engine/store';
import { ar, convert, KIND, measure, UNIT } from '../engine/numbers';
import { itemOf, stageOf, toolOf } from '../engine/lessons';
import { isOpen, LEVEL_XP, levelOf } from '../engine/progress';
import { StagePanel } from '../stages';
import { Btn, Lens } from '../stages/kit';
import { headAt } from '../scene/Assistant';
import { picked } from '../scene/Book';
import type { Hot } from '../scene/pages';
import { Icon, Stars } from './icons';
import { Certificate } from './Certificate';

const World = lazy(() => import('../scene/World'));

export function App() {
  const { boot, ready, student, stageId, reward, certificate, badges } = useApp(), [card, setCard] = useState<Hot | null>(null), spread = useApp((s) => s.spread);
  useEffect(() => { void boot(); }, [boot]);
  useEffect(() => { picked.set = setCard; return () => { picked.set = null; }; }, []);
  useEffect(() => setCard(null), [spread, stageId]);
  useInsets();
  return (
    <main className={stageId ? 'in-stage' : ''}>
      <div className="world"><Suspense fallback={<div className="loader"><h1>رحلتي في عالم الرياضيات</h1></div>}><World /></Suspense></div>
      {ready && !student && <Login />}
      {student && <><Hud />{stageId ? <Panel /> : <BookNav />}{card && !stageId && <Card hot={card} close={() => setCard(null)} />}{!reward && !certificate && <Bubble />}</>}
      {student && reward && <Reward />}{student && badges && <Badges />}{student && certificate && <Certificate />}<Toast />
    </main>
  );
}

/** يقيس اللوحات الظاهرة ليبقى المشهد دائمًا في المساحة الخالية منها. */
function useInsets() {
  const { stageId, student, spread } = useApp();
  useLayoutEffect(() => {
    const run = () => {
      const p = document.querySelector('.panel')?.getBoundingClientRect(), h = document.querySelector('.hud')?.getBoundingClientRect(), n = document.querySelector('.nav')?.getBoundingClientRect(), l = document.querySelector('.login')?.getBoundingClientRect(), side = innerWidth >= 860 || innerWidth > innerHeight;
      const card = p ?? l, next = { top: h ? h.bottom : 0, right: 0, bottom: card && !side ? innerHeight - card.top : n ? innerHeight - n.top : 0, left: card && side ? card.right : 0 };
      if (JSON.stringify(next) !== JSON.stringify(useApp.getState().insets)) useApp.setState({ insets: next });
    };
    run(); const o = new ResizeObserver(run); document.querySelectorAll('.panel,.hud,.nav,.login').forEach((x) => o.observe(x)); addEventListener('resize', run); addEventListener('animationend', run);
    return () => { o.disconnect(); removeEventListener('resize', run); removeEventListener('animationend', run); };
  }, [stageId, !!student, spread]); // eslint-disable-line
}

function Login() {
  const { signIn, repo } = useApp(), fb = repo?.mode === 'firebase', [create, setCreate] = useState(true), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const f = new FormData(e.currentTarget), v = (k: string) => String(f.get(k) ?? '').trim(); setBusy(true); setErr('');
    try { await signIn({ name: v('name').slice(0, 60), section: v('section').slice(0, 20), email: v('email'), password: v('password'), create }); } catch (x) { setErr((x as Error).message); setBusy(false); }
  };
  return (
    <form className="login" onSubmit={submit}>
      <h1>رحلتي في عالم الرياضيات</h1><p>كتاب الصف السادس يفتح أمامك، وصفحاته تخرج إليك.</p>
      {fb && <div className="tabs"><button type="button" aria-pressed={create} onClick={() => setCreate(true)}>حساب جديد</button><button type="button" aria-pressed={!create} onClick={() => setCreate(false)}>لدي حساب</button></div>}
      {(!fb || create) && <><label>اسم الطالب<input name="name" required minLength={2} autoComplete="name" /></label><label>الشعبة<input name="section" placeholder="مثال: ٦/١" /></label></>}
      {fb && <><label>البريد الإلكتروني<input name="email" type="email" required dir="ltr" autoComplete="email" /></label><label>كلمة المرور<input name="password" type="password" required minLength={6} dir="ltr" autoComplete={create ? 'new-password' : 'current-password'} /></label></>}
      {err && <p className="hint">{err}</p>}<button className="btn main" data-id="login" disabled={busy}>{busy ? 'لحظة…' : 'ابدأ الرحلة'}</button>
      <small>{fb ? 'يُحفظ تقدمك في حسابك.' : 'يُحفظ تقدمك على هذا الجهاز. اكتب الاسم نفسه لتكمل من حيث توقفت.'}</small><a href="./teacher.html">دخول المعلم</a>
    </form>
  );
}

function Hud() {
  const { student, muted, quality, set, signOut, saveError, badges, lesson, stageId, leave } = useApp(), p = useProgress(), lv = levelOf(student!.xp), stars = lesson.stages.reduce((n, s) => n + (p?.stages[s.id]?.stars ?? 0), 0);
  return (
    <header className="hud">
      <div className="who"><b className="lvl" title="المستوى">{ar(lv.level)}</b><div><strong>{student!.name}</strong><div className="xp" title={`${ar(student!.xp)} نقطة خبرة`}><i style={{ width: `${(100 * lv.into) / LEVEL_XP}%` }} /><span data-id="xp">{ar(student!.xp)} نقطة</span></div></div></div>
      <div className="tools">
        <span className="count"><Icon n="star" />{ar(stars)}<em>/{ar(lesson.stages.length * 3)}</em></span>
        <button data-id="badges" aria-label="الشارات" onClick={() => set({ badges: !badges })}><Icon n="crown" /><span>{ar(student!.badges.length)}</span></button>
        {stageId && <button data-id="to-map" aria-label="خريطة المغامرة" onClick={() => leave(3)}><Icon n="map" /></button>}
        <button data-id="mute" aria-label={muted ? 'شغّل الصوت' : 'اكتم الصوت'} aria-pressed={muted} onClick={() => set({ muted: !muted })}><Icon n={muted ? 'mute' : 'sound'} /></button>
        <button data-id="quality" aria-label={quality === 'high' ? 'جودة عالية: اضغط للأداء الأسرع' : 'أداء أسرع: اضغط للجودة العالية'} onClick={() => set({ quality: quality === 'high' ? 'low' : 'high', toast: quality === 'high' ? 'وضع الأداء الأسرع' : 'وضع الجودة العالية' })}><Icon n={quality === 'high' ? 'spark' : 'bolt'} /></button>
        <button data-id="logout" aria-label="تبديل الطالب" onClick={() => void signOut()}><Icon n="exit" /></button>
      </div>
      {saveError && <p className="save-error" role="alert">لم يُحفظ آخر تقدم. تحقق من الاتصال بالإنترنت.</p>}
    </header>
  );
}

function BookNav() {
  const { spread, go, page, focus, lesson, enter } = useApp(), p = useProgress(), portrait = usePortrait(), side = page ?? (spread === 1 ? 'left' : 'right');
  const turn = (d: 1 | -1) => { if (portrait && (spread === 1 || spread === 2)) { if (d === 1 && side === 'right') return focus('left'); if (d === -1 && side === 'left') return focus('right'); } go(Math.max(0, Math.min(3, spread + d)) as Spread); };
  if (spread === 0) return <nav className="nav solo"><Btn id="open-book" onClick={() => go(1)}>افتح الكتاب</Btn></nav>;
  return (
    <nav className={`nav ${spread === 3 ? 'map' : ''}`}>
      {spread === 3 && <ul className="stages">{lesson.stages.map((s, i) => { const open = isOpen(lesson, p, s.id); return <li key={s.id}><button data-id={`stage-${s.id}`} className={open ? '' : 'locked'} onClick={() => enter(s.id)}><b>{open ? ar(i + 1) : <Icon n="lock" />}</b><span>{s.title}<small>{ar(s.minutes)} د · {['سهل', 'متوسط', 'تحدٍّ'][s.difficulty - 1]} · {ar(s.xp)} نقطة</small></span><Stars n={p?.stages[s.id]?.stars ?? 0} /></button></li>; })}</ul>}
      <div className="turns"><button data-id="prev" aria-label="الصفحة السابقة" onClick={() => turn(-1)}><Icon n="right" /></button>
        <button data-id="contents" aria-pressed={spread === 1} onClick={() => go(1)}>الفهرس</button><button data-id="lesson" aria-pressed={spread === 2} onClick={() => go(2)}>الدرس</button><button data-id="map" aria-pressed={spread === 3} onClick={() => go(3)}>المغامرة</button>
        {!portrait && spread === 2 && <button data-id="zoom-page" onClick={() => focus(page ? null : 'right')}><Icon n="zoom" />{page ? 'الصفحتان' : 'كبّر الصفحة'}</button>}{!portrait && page && <button data-id="other-page" onClick={() => focus(page === 'right' ? 'left' : 'right')}>الصفحة المقابلة</button>}
        <button data-id="next-page" aria-label="الصفحة التالية" disabled={spread === 3} onClick={() => turn(1)}><Icon n="left" /></button></div>
    </nav>
  );
}
export function usePortrait() { const [p, set] = useState(innerWidth < innerHeight); useEffect(() => { const f = () => set(innerWidth < innerHeight); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []); return p; }

/** لوحة المرحلة بأسلوب صفحات الكتاب. */
function Panel() {
  const { lesson, stageId, run, leave } = useApp(), stage = stageOf(lesson, stageId!), body = useRef<HTMLDivElement>(null);
  useEffect(() => { body.current?.scrollTo(0, 0); }, [stageId, run]);
  return <aside className="panel" aria-label={stage.title}><header><h2>{stage.title}</h2><button data-id="leave" aria-label="ارجع إلى الخريطة" onClick={() => leave(3)}><Icon n="close" /></button></header><div className="body" ref={body}><StagePanel key={`${stageId}${run}`} stage={stage} /></div></aside>;
}

function Card({ hot, close }: { hot: Hot; close(): void }) {
  const { lesson, sayItem, enter } = useApp(), p = useProgress();
  if (hot.type === 'item') { const it = itemOf(lesson, hot.id), t = it.unit === 'kg' ? 'g' : it.unit === 'l' ? 'ml' : null; return <aside className="card" role="dialog" aria-label={it.name}><button className="x" aria-label="أغلق" onClick={close}><Icon n="close" /></button><h3>{it.name}</h3><p>{KIND[it.kind]}: <b>{measure(it.value, it.unit)}</b>{t && <> = {measure(convert(it.value, it.unit, t), t)}</>}</p><p>وحدة القياس: {UNIT[it.unit].long}</p><div className="row"><Btn kind="soft" onClick={() => sayItem(it.id)}>اسمع</Btn>{isOpen(lesson, p, 'lab') && <Btn onClick={() => enter('lab')}>إلى المختبر</Btn>}</div></aside>; }
  if (hot.type !== 'tool') return null;
  const t = toolOf(lesson, hot.id);
  return <aside className="card" role="dialog" aria-label={`الأداة ${t.letter}`}><button className="x" aria-label="أغلق" onClick={close}><Icon n="close" /></button><h3>الأداة {t.letter}: {t.type === 'scale' ? 'ميزان' : 'مخبار مدرّج'}</h3><Lens tool={t} liquid={lesson.items.find((i) => i.tool === t.id)?.liquid} /><p>التدريج بوحدة {UNIT[t.unit].long}. كم تقرأ؟</p></aside>;
}

function Bubble() {
  const { bubble, hush, say, tell, lesson, insets, stageId } = useApp(), ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!bubble) return; const t = setTimeout(hush, 4500 + bubble.text.length * 95); return () => clearTimeout(t); }, [bubble, hush]);
  useEffect(() => {
    if (!bubble) return; let id = 0; const el = ref.current!;
    const f = () => { // تتبع رأس سالم إن كان ظاهرًا، وإلا تبقى أسفل الشريط العلوي
      const w = el.offsetWidth, h = el.offsetHeight, wide = innerWidth >= 860, on = headAt.on && wide, tail = on && !stageId, side = wide && !on && !stageId, L = insets.left + 12, R = innerWidth - insets.right - 12, T = insets.top + 8, mid = (insets.left + innerWidth - insets.right) / 2;
      const x = on ? Math.min(Math.max(headAt.x - w / 2, L), R - w) : side ? L : mid - w / 2, y = tail ? Math.min(Math.max(headAt.y - h - 16, T), innerHeight - insets.bottom - h - 12) : T;
      el.style.transform = `translate(${x}px,${y}px)`; el.classList.toggle('side', side); el.classList.toggle('tail', tail); el.style.setProperty('--tail', on ? `${Math.min(Math.max(headAt.x - x, 28), w - 28)}px` : '0px'); id = requestAnimationFrame(f);
    }; f(); return () => cancelAnimationFrame(id);
  }, [bubble, insets, stageId]);
  if (!bubble) return null;
  const again = () => { const k = bubble.path?.split('/').pop(); if (!k) return tell(bubble.text); if (k.startsWith('concept_')) return useApp.getState().sayConcept(k.slice(8)); void lesson; say(k); };
  return <div className="bubble" ref={ref} role="status"><b>سالم</b><p>{bubble.text}</p><div><button aria-label="أعد السماع" onClick={again}><Icon n="sound" /></button><button aria-label="أغلق" onClick={hush}><Icon n="close" /></button></div></div>;
}

function Reward() {
  const { reward, lesson, closeReward, restart } = useApp(), r = reward!, st = stageOf(lesson, r.stageId), quiz = st.kind === 'quiz', cert = quiz && r.result.score >= st.data.certificatePercent;
  return (
    <div className="veil"><section className="reward" role="dialog" aria-label="نتيجة المرحلة">
      <h2>{r.stars ? 'أحسنت!' : 'محاولة جيدة'}</h2><p>{st.title}</p><Stars n={r.stars} big />
      {quiz && <p className="big">{ar(r.result.score)}٪</p>}{!r.stars && <p>تحتاج إلى {ar((st.data as { passPercent: number }).passPercent)}٪ لاجتياز الاختبار. راجع المفردات ثم حاول من جديد.</p>}
      <p className="xpwin">{r.xp ? `+${ar(r.xp)} نقطة خبرة` : 'نتيجتك السابقة محفوظة'}{r.levelUp && ' · مستوى جديد!'}</p>
      {r.badges.map((b) => { const x = lesson.badges.find((k) => k.id === b)!; return <div className="won" key={b}><Icon n={x.icon} /><span><b>شارة {x.title}</b>{x.text}</span></div>; })}
      <div className="row"><Btn id="continue" onClick={() => closeReward(true)}>{quiz ? (cert ? 'اعرض الشهادة' : 'إلى الخريطة') : 'المرحلة التالية'}</Btn><Btn kind="soft" id="again" onClick={restart}>أعد المرحلة</Btn>{!quiz && <Btn kind="ghost" id="reward-map" onClick={() => closeReward(false)}>الخريطة</Btn>}</div>
    </section></div>
  );
}
function Badges() {
  const { lesson, student, set } = useApp(), p = useProgress(), cert = (p?.quizBest ?? 0) >= 60;
  return <div className="veil" onClick={() => set({ badges: false })}><section className="reward" role="dialog" aria-label="الشارات" onClick={(e) => e.stopPropagation()}><h2>شاراتي</h2><ul className="badges">{lesson.badges.map((b) => <li key={b.id} className={student!.badges.includes(`${lesson.id}/${b.id}`) ? 'got' : ''}><Icon n={b.icon} /><b>{b.title}</b><small>{b.text}</small></li>)}</ul><div className="row">{cert && <Btn id="my-certificate" onClick={() => set({ badges: false, certificate: true })}>شهادتي</Btn>}<Btn kind="soft" id="close-badges" onClick={() => set({ badges: false })}>أغلق</Btn></div></section></div>;
}
function Toast() { const { toast, set } = useApp(); useEffect(() => { if (!toast) return; const t = setTimeout(() => set({ toast: null }), 3200); return () => clearTimeout(t); }, [toast, set]); return toast ? <div className="toast" role="status">{toast}</div> : null; }
