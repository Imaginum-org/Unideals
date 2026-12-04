import { createContext, useContext } from "react";

/**
 * Shared by every Night Mart screen (NightLayout provides it): status,
 * server clock, and the sheets (post, pick block, rules) so any page or the
 * header can open them.
 */
export const NightContext = createContext(null);

export const useNight = () => {
  const ctx = useContext(NightContext);
  if (!ctx) throw new Error("useNight must be used inside NightLayout");
  return ctx;
};
