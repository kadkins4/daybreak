import {
  setClockStyle,
  type ClockStyle,
  type TemperatureUnit,
} from "@daybreak/core";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { readJson, writeJson } from "./storage";

const KEY = "daybreak.settings";

/** How this screen shows things. Each screen keeps its own. */
export interface DisplaySettings {
  clock: ClockStyle;
  temperature: TemperatureUnit;
}

const DEFAULTS: DisplaySettings = { clock: 12, temperature: "F" };

interface Settings extends DisplaySettings {
  change: (patch: Partial<DisplaySettings>) => void;
}

const SettingsContext = createContext<Settings | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  // Null until what was saved has been read, so times never show one way
  // and then the other.
  const [saved, setSaved] = useState<DisplaySettings | null>(null);
  useEffect(() => {
    let cancelled = false;
    void readJson<Partial<DisplaySettings>>(KEY).then((kept) => {
      if (cancelled) return;
      setSaved({
        clock: kept?.clock === 24 ? 24 : 12,
        temperature: kept?.temperature === "C" ? "C" : "F",
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const shown = saved ?? DEFAULTS;
  // Set while rendering, so everything drawn below already uses it.
  setClockStyle(shown.clock);

  const value = useMemo<Settings>(
    () => ({
      ...shown,
      change: (patch) => {
        const next = { ...shown, ...patch };
        setSaved(next);
        void writeJson(KEY, next);
      },
    }),
    [shown]
  );
  if (!saved) return null;
  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings(): Settings {
  const value = useContext(SettingsContext);
  if (!value) {
    throw new Error("useSettings must be used inside SettingsProvider");
  }
  return value;
}
