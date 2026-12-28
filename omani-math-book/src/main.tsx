import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import { LESSONS, validate } from './engine/lessons';

if (import.meta.env.DEV) for (const l of Object.values(LESSONS)) validate(l).forEach((e) => console.error(`[${l.id}] ${e}`));
createRoot(document.getElementById('root')!).render(<App />);
