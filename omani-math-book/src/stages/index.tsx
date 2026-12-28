import type { FC } from 'react';
import type { Stage, StageOf } from '../engine/types';
import { IntroPanel, IntroScene } from './Intro';
import { ProblemPanel, ProblemScene } from './Problem';
import { LabPanel, LabScene } from './Lab';
import { MatchPanel, MatchScene } from './Match';
import { ConvertPanel, ConvertScene } from './Convert';
import { ActivityPanel, ActivityScene } from './Activity';
import { QuizPanel, QuizScene } from './Quiz';

/** سجل أنواع المراحل: كل نوع له مشهد ثلاثي الأبعاد ولوحة تحكم. نوع جديد = سطر واحد هنا. */
type Kit = { [K in Stage['kind']]: { Scene: FC<{ stage: StageOf<K> }>; Panel: FC<{ stage: StageOf<K> }> } };
const KIT: Kit = {
  intro: { Scene: IntroScene, Panel: IntroPanel },
  wordProblem: { Scene: ProblemScene, Panel: ProblemPanel },
  lab: { Scene: LabScene, Panel: LabPanel },
  match: { Scene: MatchScene, Panel: MatchPanel },
  convert: { Scene: ConvertScene, Panel: ConvertPanel },
  activity: { Scene: ActivityScene, Panel: ActivityPanel },
  quiz: { Scene: QuizScene, Panel: QuizPanel },
};
export const StageScene = ({ stage }: { stage: Stage }) => { const C = KIT[stage.kind].Scene as FC<{ stage: Stage }>; return <C stage={stage} />; };
export const StagePanel = ({ stage }: { stage: Stage }) => { const C = KIT[stage.kind].Panel as FC<{ stage: Stage }>; return <C stage={stage} />; };
