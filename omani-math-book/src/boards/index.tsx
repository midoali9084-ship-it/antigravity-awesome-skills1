import type { FC } from 'react';
import type { Board, Task } from '../engine/types';
import type { BoxSize } from './base';
import { Bars, Graph, Lines, Pies, Protractor } from './charts';
import { Cards, Clocks, Frac, Grid, Plan, Table, WorldMap } from './flat';
import { Bags, Balance, Items, Jars, Pour, Solids, Spinners } from './objects';

/** سجل اللوحات: كل نوع في بيانات الدرس يقابله مجسّم واحد هنا. */
const KIT = { items: Items, cards: Cards, table: Table, clock: Clocks, map: WorldMap, lines: Lines, graph: Graph, bars: Bars, pie: Pies, frac: Frac, grid: Grid, plan: Plan, bags: Bags, spinner: Spinners, balance: Balance, jars: Jars, pour: Pour, solid: Solids, protractor: Protractor } as unknown as Record<Board['type'], FC<Board & BoxSize & { task: Task | null; dial?: { step: number } }>>;
export function BoardView({ board, task = null, w, h }: { board: Board; task?: Task | null } & BoxSize) {
  const C = KIT[board.type]; return <C {...board} w={w} h={h} task={task} dial={task?.input.type === 'dial' ? { step: task.input.step } : undefined} />;
}
