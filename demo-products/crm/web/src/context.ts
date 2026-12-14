// What any page can ask the shell for: the Copilot, the command palette, the
// create dialog, and a drawer of the records behind a number.

import { createContext, useContext } from 'react';
import type { ObjectType } from '../../src/shared/types.ts';

export interface Ui {
  /** Opens the Copilot, optionally asking something straight away. */
  copilot: (prompt?: string, context?: string) => void;
  palette: () => void;
  create: (object: ObjectType, fields?: Record<string, unknown>) => void;
  /** The records behind a chart bar or a number. */
  drill: (title: string, object: string, ids: string[]) => void;
  /** What the Copilot should know the person is looking at. */
  setContext: (context: string | null) => void;
}

export const UiContext = createContext<Ui | null>(null);
export const useUi = () => useContext(UiContext)!;
