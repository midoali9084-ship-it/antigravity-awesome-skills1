import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { Tool, Unit } from '../engine/types';
import { ar, parse, UNIT } from '../engine/numbers';
import { sfx } from '../engine/audio';
import { canvas, drawTool } from '../scene/draw';

export const Btn = ({ children, onClick, kind = 'main', disabled, id, title }: { children: ReactNode; onClick?: () => void; kind?: 'main' | 'soft' | 'ghost'; disabled?: boolean; id?: string; title?: string }) =>
  <button type="button" className={`btn ${kind}`} data-id={id} title={title} aria-label={title} disabled={disabled} onClick={() => { sfx('tap'); onClick?.(); }}>{children}</button>;

/** خانة إجابة رقمية تقبل الأرقام العربية والإنجليزية. */
export function NumberForm({ suffix, button = 'تحقّق', onSubmit, resetKey, label = 'اكتب إجابتك' }: { suffix?: string; button?: string; onSubmit(n: number, raw: string): void; resetKey: string | number; label?: string }) {
  const [v, set] = useState(''), [bad, setBad] = useState(false), ref = useRef<HTMLInputElement>(null);
  useEffect(() => { set(''); setBad(false); }, [resetKey]);
  const go = (e: FormEvent) => { e.preventDefault(); const n = parse(v); if (n === null) { setBad(true); ref.current?.focus(); return; } setBad(false); onSubmit(n, v); };
  return (
    <form className="numform" onSubmit={go}>
      <label className={bad ? 'bad' : ''}><input ref={ref} data-id="answer" inputMode="decimal" autoComplete="off" value={v} aria-label={label} placeholder={label} onChange={(e) => set(ar(e.target.value.replace(',', '.')))} />{suffix && <b>{suffix}</b>}</label>
      <button className="btn main" data-id="check" type="submit" onClick={() => sfx('tap')}>{button}</button>
      {bad && <small>اكتب عددًا، مثل ٢٫٥</small>}
    </form>
  );
}
/** عدسة مكبّرة لتدريج الأداة. */
export function Lens({ tool, reading = tool.reading, liquid }: { tool: Tool; reading?: number | null; liquid?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { const [c, g] = canvas(640, 680); drawTool(g, tool, 20, 20, 600, 640, liquid ?? '#7cc6e0', reading); c.setAttribute('role', 'img'); c.setAttribute('aria-label', `تدريج الأداة ${tool.letter} بوحدة ${UNIT[tool.unit].long}`); ref.current!.replaceChildren(c); }, [tool, reading, liquid]);
  return <div className="lens" ref={ref} />;
}
export const Hint = ({ children }: { children: ReactNode }) => <p className="hint" role="status">{children}</p>;
export const Pips = ({ n, at, done }: { n: number; at: number; done?: (i: number) => boolean | undefined }) => <div className="pips">{Array.from({ length: n }, (_, i) => { const d = done?.(i); return <i key={i} className={d === true ? 'ok' : d === false ? 'no' : i === at ? 'now' : ''} />; })}</div>;
export function UnitPick({ units, value, onPick, name }: { units: Unit[]; value: Unit | null; onPick(u: Unit): void; name: string }) {
  return <div className="units" role="group" aria-label={name}><span>{name}</span>{units.map((u) => <button type="button" key={u} data-id={`${name === 'من' ? 'from' : 'to'}-${u}`} aria-pressed={value === u} onClick={() => { sfx('tap'); onPick(u); }}>{UNIT[u].long}</button>)}</div>;
}
export const useSeconds = () => { const t = useRef(performance.now()); return () => (performance.now() - t.current) / 1000; };
/** زمن بدء المرحلة ونتيجتها من عدد الأخطاء. */
export const starsFor = (mistakes: number, three: number, two: number) => (mistakes <= three ? 3 : mistakes <= two ? 2 : 1);
