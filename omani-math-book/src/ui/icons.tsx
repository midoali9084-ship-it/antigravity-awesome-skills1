const P: Record<string, string> = {
  star: 'M12 2.5l2.9 6.1 6.6.9-4.8 4.6 1.2 6.6L12 17.5l-5.9 3.2 1.2-6.6L2.5 9.5l6.6-.9z',
  crown: 'M3 7l4.5 4L12 4l4.500 7L21 7l-2 11H5zM5 20h14v1.500H5z', map: 'M9 3L3 5.500v15.500l6-2.500 6 2.500 6-2.500V3l-6 2.500zM9 5v11.500M15 7v11.500',
  sound: 'M4 9v6h4l5 4.500V4.500L8 9zM16 8.500a5 5 0 010 7M18.500 6a8.500 8.500 0 010 12', mute: 'M4 9v6h4l5 4.500V4.500L8 9zM16.500 9.500l5 5M21.500 9.500l-5 5',
  spark: 'M12 2l2 7 7 3-7 3-2 7-2-7-7-3 7-3z', bolt: 'M13 2L5 13.500h6L10 22l9-12h-6.500z', exit: 'M14 4H5v16h9M10 12h11M17.500 8l3.500 4-3.500 4', lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 017 0v3',
  close: 'M6 6l12 12M18 6L6 18', right: 'M9 5l7 7-7 7', left: 'M15 5l-7 7 7 7', zoom: 'M10.500 4a6.500 6.500 0 100 13 6.500 6.500 0 000-13zM15.500 15.500L21 21M10.500 7.500v6M7.500 10.500h6',
  book: 'M12 6C9 4 5.500 4 3 5v14c2.500-1 6-1 9 1 3-2 6.500-2 9-1V5c-2.500-1-6-1-9 1zM12 6v14', car: 'M3 15v-3l2.500-1L8 7h7l3 4 3 1v3zM7 17.500a2 2 0 100-4 2 2 0 000 4zM17 17.500a2 2 0 100-4 2 2 0 000 4z',
  flask: 'M9 3h6M10 3v6l-5.500 9.500A1.700 1.700 0 006 21h12a1.700 1.700 0 001.500-2.500L14 9V3M7.500 15h9', gauge: 'M12 21a9 9 0 110-18 9 9 0 010 18zM12 12l4-5M12 5v1.500M5 12h1.500M17.500 12H19', swap: 'M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4',
};
const FILL = new Set(['star', 'crown', 'spark', 'bolt']);
export const Icon = ({ n }: { n: string }) => <svg viewBox="0 0 24 24" className="ic" aria-hidden="true" fill={FILL.has(n) ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={FILL.has(n) ? 0 : 2} strokeLinecap="round" strokeLinejoin="round"><path d={P[n] ?? ''} /></svg>;
export const Stars = ({ n, big }: { n: number; big?: boolean }) => <span className={`stars ${big ? 'big' : ''}`} role="img" aria-label={`${n} من 3 نجوم`}>{[0, 1, 2].map((i) => <i key={i} className={i < n ? 'on' : ''}><Icon n="star" /></i>)}</span>;
