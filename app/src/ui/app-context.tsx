import { createContext, useContext } from "react";
import type { Content } from "../content/types";

export interface AppActions {
  content: Content;
  bookmarks: Set<string>;
  toggleBookmark: (cardId: string) => void;
  openFocus: (conceptId: string, cardId?: string) => void;
  openSheet: (cardId: string) => void;
  openFlag: (cardId: string) => void;
  toast: (text: string) => void;
}

export const AppContext = createContext<AppActions | null>(null);

export function useApp(): AppActions {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp outside AppContext");
  return ctx;
}
