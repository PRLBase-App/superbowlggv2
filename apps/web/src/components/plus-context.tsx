"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";

const PlusContext = createContext({ active: false, open: false });

/** Whether the signed-in visitor has SBGG+, and whether SBGG+ can be bought yet (set once by the root layout). */
export function PlusProvider({ active, open, children }: { active: boolean; open: boolean; children: ReactNode }) {
  const value = useMemo(() => ({ active, open }), [active, open]);
  return <PlusContext.Provider value={value}>{children}</PlusContext.Provider>;
}

/** SBGG+ members see no partner offers or ads. */
export function usePlus(): boolean {
  return useContext(PlusContext).active;
}

/** SBGG+ teasers only show once checkout works. */
export function usePlusSalesOpen(): boolean {
  return useContext(PlusContext).open;
}
