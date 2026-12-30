import {
  airportFor,
  deviceTimeZone,
  diversionAt,
  journeyTotals,
  milesFlownAt,
  nearestAirport,
  pausedPastRollover,
  secondsFlownAt,
  touchdownTime,
  type Airport,
  type FlightPlan,
  type Place,
  type SyncRow,
} from "@daybreak/core";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  DEFAULT_LAYERS,
  pauseCafe,
  setCafeLayers,
  startCafe,
  stopCafe,
  type CafeLayers,
} from "./cafeSound";
import { flightNow } from "./clock";
import {
  enginePower,
  pauseSound,
  playChime,
  setEnginePower,
  startSound,
  stopSound,
} from "./flightSound";
import { newId } from "./id";
import {
  journeyColumns,
  toJourney,
  type Journey,
  type Mode,
} from "./journey-rows";
import { readJson, writeJson } from "./storage";
import { useTable } from "./sync";
import { currentPosition } from "./weather";

export type { Journey, Mode } from "./journey-rows";

/** What a new Journey needs to take off. */
export interface Takeoff {
  /** A flight when left out. */
  mode?: Mode;
  plan: FlightPlan;
  focus: string;
  /** Where he really is, when the screen knows. */
  position: Place | null;
}

interface Journeys {
  /** False until the Journeys have been read at least once. */
  ready: boolean;
  /** The Journey in the air or paused, if there is one. */
  active: Journey | null;
  /** A Journey that has ended and whose summary has not been seen here. */
  summary: Journey | null;
  /** The newest Journey of all, in any status. */
  latest: Journey | null;
  totals: { miles: number; airports: number; minutes: number };
  /** Headings of the most recent Round Trips, newest first. */
  recentHeadings: number[];
  /** How many changes are waiting for a connection. */
  waiting: number;
  takeOff: (takeoff: Takeoff) => void;
  pause: () => void;
  resume: () => void;
  /** Ends the flight now, by the Diversion rule. */
  endEarly: () => void;
  dismissSummary: () => void;
  /** True while this screen is playing the Journey's sound. */
  soundOn: boolean;
  toggleSound: () => void;
  /** The coffee shop's sound layers, as chosen on this screen. */
  cafeLayers: CafeLayers;
  toggleCafeLayer: (name: keyof CafeLayers) => void;
  airportStatus: "idle" | "loading" | "ready" | "pick";
  airport: Airport | null;
  chooseAirport: (airport: Airport) => void;
  /** Starts finding the Current Airport, if that has not begun. */
  findAirport: () => void;
}

const JourneyContext = createContext<Journeys | null>(null);

const SEEN = "daybreak.journey.seen";
const MUTED = "daybreak.journey.muted";
const LAYERS = "daybreak.journey.cafeLayers";

/** Starts the sound that goes with a Mode. True when sound is available. */
const startSoundFor = (mode: Mode) =>
  mode === "coffee_shop" ? startCafe() : startSound();
/** A summary is only worth showing for this long after the landing. */
const SUMMARY_HOURS = 18;

/** The plan a saved Journey is flying, or null if its airports are gone. */
export function planOf(journey: Journey): FlightPlan | null {
  const origin = airportFor(journey.origin);
  const destination = journey.destination
    ? airportFor(journey.destination)
    : null;
  if (!origin || destination === undefined) return null;
  return {
    origin,
    destination,
    outboundHeading: journey.outboundHeading,
    plannedSeconds: journey.plannedSeconds,
    plannedMiles: journey.plannedMiles,
  };
}

const inProgress = (journey: Journey) =>
  journey.status === "flying" || journey.status === "paused";

const toAirport = (row: SyncRow) =>
  airportFor((row.current_airport as string) ?? "") ?? null;

/**
 * Journeys for the whole app: the one in the air, the totals, the Current
 * Airport and the flight's sound. Every screen reads the same rows, and
 * time left is worked out from them, so nothing ticks in the database.
 */
export function JourneyProvider({
  userId,
  children,
}: {
  userId: string;
  children: ReactNode;
}) {
  const { status, waiting, items, sync } = useTable("journeys", toJourney);
  const settings = useTable("settings", toAirport);
  const { sync: settingsSync, status: settingsStatus } = settings;
  const [seen, setSeen] = useState<string | null | undefined>(undefined);
  // Whether a screen needs the Current Airport, and whether to ask for it.
  const [wanted, setWanted] = useState(false);
  const [pick, setPick] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const [cafeLayers, setLayers] = useState<CafeLayers>(DEFAULT_LAYERS);
  const savedMuted = useRef(false);

  const journeys = useMemo(
    () => Object.values(items).sort((a, b) => b.tookOffAt - a.tookOffAt),
    [items]
  );

  // What was chosen and seen on this screen.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [lastSeen, muted, layers] = await Promise.all([
        readJson<string>(SEEN),
        readJson<boolean>(MUTED),
        readJson<Partial<CafeLayers>>(LAYERS),
      ]);
      if (cancelled) return;
      if (layers) {
        const chosen = { ...DEFAULT_LAYERS, ...layers };
        setLayers(chosen);
        setCafeLayers(chosen);
      }
      savedMuted.current = muted === true;
      setSeen(lastSeen);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  /** Changes a Journey, but only while it is in one of these statuses. */
  const apply = useCallback(
    (id: string, patch: Partial<Journey>, onlyWhile: Journey["status"][]) => {
      const now = sync.getState().rows[id]?.status as Journey["status"];
      if (onlyWhile.includes(now)) sync.save(id, journeyColumns(patch));
    },
    [sync]
  );

  const moveTo = useCallback(
    (next: Airport) =>
      settingsSync.save(userId, { current_airport: next.code }),
    [settingsSync, userId]
  );

  // The first time, the Current Airport is the one nearest to where he is.
  const airport = settings.items[userId] ?? null;
  const lost = wanted && !airport && settingsStatus !== "loading";
  useEffect(() => {
    if (!lost) return;
    let cancelled = false;
    (async () => {
      // With no connection there may be one saved already, so none is guessed.
      const position =
        settingsStatus === "ready" ? await currentPosition() : null;
      if (cancelled) return;
      if (position) moveTo(nearestAirport(position));
      else setPick(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [lost, settingsStatus, moveTo]);
  const airportStatus: Journeys["airportStatus"] = airport
    ? "ready"
    : pick
      ? "pick"
      : wanted
        ? "loading"
        : "idle";

  /** Ends a Journey: where it came down and what it earned. */
  const ending = useRef(new Set<string>());
  const end = useCallback(
    (
      journey: Journey,
      status: "landed" | "diverted",
      at: number,
      landing: { airport: Airport; miles: number },
      flownSeconds: number
    ) => {
      if (ending.current.has(journey.id)) return;
      ending.current.add(journey.id);
      // The airport first, so a screen that hears about the landing finds
      // the Current Airport already moved. The coffee shop goes nowhere.
      // A Journey saved on this screen before Modes existed is a flight.
      if (journey.mode !== "coffee_shop") moveTo(landing.airport);
      apply(
        journey.id,
        {
          status,
          endedAt: at,
          resumedAt: null,
          pausedAt: null,
          flownSeconds,
          landedAt: landing.airport.code,
          milesEarned: landing.miles,
        },
        ["flying", "paused"]
      );
    },
    [apply, moveTo]
  );

  const active = useMemo(() => journeys.find(inProgress) ?? null, [journeys]);

  const divert = useCallback(
    (journey: Journey) => {
      const plan = planOf(journey);
      if (!plan) return;
      const now = flightNow();
      const flown = secondsFlownAt(journey, now);
      end(
        journey,
        "diverted",
        now,
        journey.mode === "coffee_shop"
          ? { airport: plan.origin, miles: 0 }
          : diversionAt(plan, milesFlownAt(flown, plan)),
        flown
      );
    },
    [end]
  );

  // Landing is automatic: at touchdown, or as soon as a screen opens after
  // it. A Journey left paused is ended once the day rolls over.
  useEffect(() => {
    if (!active) return;
    const plan = planOf(active);
    if (!plan) return;
    if (active.status === "paused") {
      const check = () => {
        if (
          active.pausedAt !== null &&
          pausedPastRollover(
            new Date(active.pausedAt),
            new Date(),
            deviceTimeZone()
          )
        ) {
          divert(active);
        }
      };
      check();
      const timer = setInterval(check, 60_000);
      return () => clearInterval(timer);
    }
    const touchdown = touchdownTime(active);
    if (touchdown === null) return;
    const land = () =>
      end(
        active,
        "landed",
        touchdown,
        {
          airport: plan.destination ?? plan.origin,
          miles: plan.plannedMiles,
        },
        plan.plannedSeconds
      );
    const wait = touchdown - flightNow();
    if (wait <= 0) {
      land();
      return;
    }
    // Check often rather than trust one long timer: a sleeping screen or a
    // sped-up test clock would both throw a single timer off.
    const timer = setInterval(() => {
      if (flightNow() >= touchdown) land();
    }, 500);
    return () => clearInterval(timer);
  }, [active, end, divert]);

  // The Journey's sound follows the Journey on this screen.
  const activeId = active?.id ?? null;
  const activeMode = active ? (active.mode ?? "airplane") : null;
  const flying = active?.status === "flying";
  const activeRef = useRef(active);
  activeRef.current = active;
  const hadFlight = useRef<string | null>(null);
  useEffect(() => {
    if (!soundOn) return;
    if (!activeId) {
      // Touchdown, or the Journey was ended: a chime for a flight, then
      // quiet.
      if (hadFlight.current === "airplane") playChime("landing");
      hadFlight.current = null;
      stopSound(5);
      stopCafe(4);
      setSoundOn(false);
      return;
    }
    hadFlight.current = activeMode;
    if (!flying) {
      pauseSound();
      pauseCafe();
      return;
    }
    if (activeMode === "coffee_shop") {
      startCafe();
      return;
    }
    startSound();
    let nextChime: number | null = null;
    const tick = () => {
      const journey = activeRef.current;
      if (!journey) return;
      const flown = secondsFlownAt(journey, flightNow());
      setEnginePower(enginePower(flown, journey.plannedSeconds));
      // One chime as the climb ends, then one every few minutes.
      if (nextChime === null) {
        nextChime = flown < 50 ? 50 : flown + 240 + Math.random() * 300;
      }
      if (flown >= nextChime && journey.plannedSeconds - flown > 90) {
        playChime("cabin");
        nextChime = flown + 240 + Math.random() * 300;
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [soundOn, activeId, activeMode, flying]);
  useEffect(
    () => () => {
      stopSound(0);
      stopCafe(0);
    },
    []
  );

  const value = useMemo<Journeys>(() => {
    const latest = journeys[0] ?? null;
    const ended = journeys.find((journey) => journey.endedAt !== null) ?? null;
    const summary =
      ended &&
      !active &&
      seen !== undefined &&
      ended.id !== seen &&
      flightNow() - (ended.endedAt ?? 0) < SUMMARY_HOURS * 3_600_000
        ? ended
        : null;
    return {
      ready: status !== "loading",
      active,
      summary,
      latest,
      totals: journeyTotals(journeys),
      recentHeadings: journeys
        .filter((journey) => journey.outboundHeading !== null)
        .slice(0, 4)
        .map((journey) => journey.outboundHeading as number),
      waiting,
      takeOff: ({ mode = "airplane", plan, focus, position }) => {
        if (
          Object.values(sync.getState().rows).map(toJourney).some(inProgress)
        ) {
          return;
        }
        const now = flightNow();
        const journey: Journey = {
          id: newId(),
          mode,
          origin: plan.origin.code,
          destination: plan.destination?.code ?? null,
          outboundHeading: plan.outboundHeading,
          plannedSeconds: plan.plannedSeconds,
          plannedMiles: plan.plannedMiles,
          focus: focus.trim() || null,
          status: "flying",
          tookOffAt: now,
          flownSeconds: 0,
          resumedAt: now,
          pausedAt: null,
          endedAt: null,
          landedAt: null,
          milesEarned: null,
          takeoff: position,
        };
        // The punch is a tap, which is what lets a browser start sound.
        if (!savedMuted.current && startSoundFor(mode)) setSoundOn(true);
        sync.save(journey.id, journeyColumns(journey));
      },
      pause: () => {
        if (active?.status !== "flying") return;
        const now = flightNow();
        apply(
          active.id,
          {
            status: "paused",
            flownSeconds: Math.round(secondsFlownAt(active, now)),
            resumedAt: null,
            pausedAt: now,
          },
          ["flying"]
        );
      },
      resume: () => {
        if (active?.status !== "paused") return;
        apply(
          active.id,
          { status: "flying", resumedAt: flightNow(), pausedAt: null },
          ["paused"]
        );
      },
      endEarly: () => {
        if (active) divert(active);
      },
      dismissSummary: () => {
        if (!summary) return;
        setSeen(summary.id);
        void writeJson(SEEN, summary.id);
      },
      soundOn,
      toggleSound: () => {
        const next = !soundOn;
        savedMuted.current = !next;
        void writeJson(MUTED, !next);
        if (next) setSoundOn(startSoundFor(active?.mode ?? "airplane"));
        else {
          stopSound(0.4);
          stopCafe(0.4);
          setSoundOn(false);
        }
      },
      cafeLayers,
      toggleCafeLayer: (name) => {
        const next = { ...cafeLayers, [name]: !cafeLayers[name] };
        setLayers(next);
        setCafeLayers(next);
        void writeJson(LAYERS, next);
      },
      airportStatus,
      airport,
      chooseAirport: moveTo,
      findAirport: () => setWanted(true),
    };
  }, [
    journeys,
    status,
    active,
    seen,
    soundOn,
    cafeLayers,
    airportStatus,
    airport,
    waiting,
    sync,
    apply,
    divert,
    moveTo,
  ]);

  return (
    <JourneyContext.Provider value={value}>{children}</JourneyContext.Provider>
  );
}

export function useJourneys(): Journeys {
  const value = useContext(JourneyContext);
  if (!value) throw new Error("useJourneys needs a JourneyProvider");
  return value;
}

/**
 * The Current Airport: where the next Journey takes off. The first time, it
 * is the airport nearest to where he really is. After that it is wherever
 * he last landed.
 */
export function useCurrentAirport() {
  const { airportStatus, airport, chooseAirport, findAirport } = useJourneys();
  useEffect(findAirport, [findAirport]);
  return {
    status: airportStatus === "idle" ? ("loading" as const) : airportStatus,
    airport,
    choose: chooseAirport,
  };
}
