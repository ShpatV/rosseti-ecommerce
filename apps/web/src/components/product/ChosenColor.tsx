'use client';

import { createContext, useContext, useMemo, useState } from 'react';

interface ChosenColor {
  color?: string;
  setColor: (color: string) => void;
}
const Context = createContext<ChosenColor>({ setColor: () => undefined });

/** Lets the colour picker tell the photo gallery which colour was chosen. */
export function ChosenColorProvider({ children }: { children: React.ReactNode }) {
  const [color, setColor] = useState<string>();
  const value = useMemo(() => ({ color, setColor }), [color]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export const useChosenColor = () => useContext(Context);
