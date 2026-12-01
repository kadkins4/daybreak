import {
  airportFor,
  deviceTimeZone,
  diversionAt,
  journeyTotals,
  milesFlownAt,
  nearestAirport,
  pausedPastRollover,
  replay,
  secondsFlownAt,
  touchdownTime,
  wasRefused,
  type Airport,
  type FlightClock,
  type FlightPlan,
  type Place,
  type QueuedChange,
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
import { Platform } from "react-native";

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
import { readJson, writeJson } from "./storage";
import { supabase } from "./supabase";
import { currentPosition } from "./weather";

export type Mode = "airplane" | "coffee_shop";

/** One Journey, as every screen sees it. Times are in milliseconds. */
export interface Journey extends FlightClock {
  id: string;
  /** A flight, or a stay at the coffee shop, which goes nowhere. */
  mode: Mode;
  origin: string;
  /** Null for a Round Trip. */
  destination: string | null;
  outboundHeading: number | null;
  plannedMiles: number;
  focus: string | null;
  tookOffAt: number;
  pausedAt: number | null;
  endedAt: number | null;
  /** The airport it came down at. Null while it is in the air. */
  landedAt: string | null;
  milesEarned: number | null;
  /** Where he really was at takeoff, when the screen shared it. */
  takeoff: Place | null;
}

/** Where Journeys and the Current Airport are kept. */
export interface JourneyStore {
  /** Every Journey, newest first. */
  list: () => Promise<Journey[]>;
  add: (journey: Journey) => Promise<void>;
  /** Changes a Journey, but only while it is in one of these statuses. */
  change: (
    id: string,
    patch: Partial<Journey>,
    onlyWhile: Journey["status"][]
  ) => Promise<void>;
  currentAirport: () => Promise<string | null>;
  setCurrentAirport: (code: string) => Promise<void>;
  /** Calls back when another screen changes a Journey. */
  watch: (onChange: () => void) => () => void;
}

interface Row {
  id: string;
  mode: Mode;
  origin: string;
  destination: string | null;
  outbound_heading: number | null;
  planned_seconds: number;
  planned_miles: number;
  focus: string | null;
  status: Journey["status"];
  took_off_at: string;
  flown_seconds: number;
  resumed_at: string | null;
  paused_at: string | null;
  ended_at: string | null;
  landed_at: string | null;
  miles_earned: number | null;
  takeoff_latitude: number | null;
  takeoff_longitude: number | null;
}

const time = (value: string | null) => (value ? Date.parse(value) : null);
const stamp = (value: number | null | undefined) =>
  value == null ? null : new Date(value).toISOString();

function fromRow(row: Row): Journey {
  return {
    id: row.id,
    mode: row.mode ?? "airplane",
    origin: row.origin,
    destination: row.destination,
    outboundHeading: row.outbound_heading,
    plannedSeconds: row.planned_seconds,
    plannedMiles: row.planned_miles,
    focus: row.focus,
    status: row.status,
    tookOffAt: Date.parse(row.took_off_at),
    flownSeconds: row.flown_seconds,
    resumedAt: time(row.resumed_at),
    pausedAt: time(row.paused_at),
    endedAt: time(row.ended_at),
    landedAt: row.landed_at,
    milesEarned: row.miles_earned,
    takeoff:
      row.takeoff_latitude !== null && row.takeoff_longitude !== null
        ? { latitude: row.takeoff_latitude, longitude: row.takeoff_longitude }
        : null,
  };
}

/** Only the columns that are being changed. */
function toRow(journey: Partial<Journey>): Partial<Row> {
  const row: Partial<Row> = {};
  if ("id" in journey) row.id = journey.id;
  if ("mode" in journey) row.mode = journey.mode;
  if ("origin" in journey) row.origin = journey.origin;
  if ("destination" in journey) row.destination = journey.destination;
  if ("outboundHeading" in journey) {
    row.outbound_heading = journey.outboundHeading;
  }
  if ("plannedSeconds" in journey) row.planned_seconds = journey.plannedSeconds;
  if ("plannedMiles" in journey) row.planned_miles = journey.plannedMiles;
  if ("focus" in journey) row.focus = journey.focus;
  if ("status" in journey) row.status = journey.status;
  if (journey.tookOffAt !== undefined) {
    row.took_off_at = new Date(journey.tookOffAt).toISOString();
  }
  if (journey.flownSeconds !== undefined) {
    row.flown_seconds = Math.round(journey.flownSeconds);
  }
  if ("resumedAt" in journey) row.resumed_at = stamp(journey.resumedAt);
  if ("pausedAt" in journey) row.paused_at = stamp(journey.pausedAt);
  if ("endedAt" in journey) row.ended_at = stamp(journey.endedAt);
  if ("landedAt" in journey) row.landed_at = journey.landedAt;
  if ("milesEarned" in journey) row.miles_earned = journey.milesEarned;
  if ("takeoff" in journey) {
    row.takeoff_latitude = journey.takeoff?.latitude ?? null;
    row.takeoff_longitude = journey.takeoff?.longitude ?? null;
  }
  return row;
}

const COLUMNS =
  "id, mode, origin, destination, outbound_heading, planned_seconds, " +
  "planned_miles, focus, status, took_off_at, flown_seconds, resumed_at, " +
  "paused_at, ended_at, landed_at, miles_earned, takeoff_latitude, " +
  "takeoff_longitude";

/** Journeys in the database, shared by every screen he is signed in on. */
export function databaseStore(userId: string): JourneyStore {
  return {
    async list() {
      const { data, error } = await supabase
        .from("journeys")
        .select(COLUMNS)
        .order("took_off_at", { ascending: false });
      if (error) throw error;
      return (data as unknown as Row[]).map(fromRow);
    },
    async add(journey) {
      const { error } = await supabase
        .from("journeys")
        .insert({ ...toRow(journey), user_id: userId });
      if (error) throw error;
    },
    async change(id, patch, onlyWhile) {
      const { error } = await supabase
        .from("journeys")
        .update(toRow(patch))
        .eq("id", id)
        .in("status", onlyWhile);
      if (error) throw error;
    },
    async currentAirport() {
      const { data, error } = await supabase
        .from("settings")
        .select("current_airport")
        .maybeSingle();
      if (error) throw error;
      return data?.current_airport ?? null;
    },
    async setCurrentAirport(code) {
      const { error } = await supabase
        .from("settings")
        .upsert(
          { user_id: userId, current_airport: code },
          { onConflict: "user_id" }
        );
      if (error) throw error;
    },
    watch(onChange) {
      let subscribedBefore = false;
      const channel = supabase
        .channel(`journeys-${userId}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "journeys" },
          onChange
        )
        .subscribe((state) => {
          if (state !== "SUBSCRIBED") return;
          // After a dropped connection, catch up on anything missed.
          if (subscribedBefore) onChange();
          subscribedBefore = true;
        });
      return () => {
        void supabase.removeChannel(channel);
      };
    },
  };
}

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

const SAVED_AIRPORT = "daybreak.currentAirport";
const SEEN = "daybreak.journey.seen";
const MUTED = "daybreak.journey.muted";
const LAYERS = "daybreak.journey.cafeLayers";

/** Starts the sound that goes with a Mode. True when sound is available. */
const startSoundFor = (mode: Mode) =>
  mode === "coffee_shop" ? startCafe() : startSound();
/** How long to wait before trying again to send what is waiting. */
const RETRY_MS = 5000;

/** One change that has not reached the store yet. */
type Waiting = QueuedChange<Journey> | { kind: "airport"; code: string };

const journeyChanges = (queue: Waiting[]) =>
  queue.filter(
    (change): change is QueuedChange<Journey> => change.kind !== "airport"
  );

/** The Current Airport still waiting to be saved, if there is one. */
const waitingAirport = (queue: Waiting[]) => {
  for (let index = queue.length - 1; index >= 0; index -= 1) {
    const change = queue[index];
    if (change.kind === "airport") return change.code;
  }
  return null;
};
/** A summary is only worth showing for this long after the landing. */
const SUMMARY_HOURS = 18;

function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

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

/**
 * Journeys for the whole app: the one in the air, the totals, the Current
 * Airport and the flight's sound. Every screen reads the same rows, and
 * time left is worked out from them, so nothing ticks in the database.
 */
export function JourneyProvider({
  store,
  cacheKey,
  children,
}: {
  store: JourneyStore;
  /** Names this user's saved copy on this screen. */
  cacheKey: string;
  children: ReactNode;
}) {
  const [journeys, setJourneysState] = useState<Journey[]>([]);
  const [ready, setReady] = useState(false);
  const [seen, setSeen] = useState<string | null | undefined>(undefined);
  const [airportStatus, setAirportStatus] =
    useState<Journeys["airportStatus"]>("idle");
  const [airport, setAirport] = useState<Airport | null>(null);
  const [soundOn, setSoundOn] = useState(false);
  const [cafeLayers, setLayers] = useState<CafeLayers>(DEFAULT_LAYERS);
  const journeysRef = useRef<Journey[]>([]);
  const savedMuted = useRef(false);
  const saved = `daybreak.journeys.${cacheKey}`;
  const outboxKey = `daybreak.journey.outbox.${cacheKey}`;
  // Changes are kept here in order until the store has them, so a dropped
  // connection loses nothing.
  const outbox = useRef<Waiting[]>([]);
  const [waiting, setWaiting] = useState(0);
  // True once a send has failed, so a change on its way out is not counted.
  const [stuck, setStuck] = useState(false);
  const sending = useRef(false);
  const retry = useRef<ReturnType<typeof setTimeout> | null>(null);

  const setOutbox = useCallback(
    (next: Waiting[]) => {
      outbox.current = next;
      setWaiting(next.length);
      void writeJson(outboxKey, next);
    },
    [outboxKey]
  );

  const setJourneys = useCallback(
    (next: Journey[]) => {
      journeysRef.current = next;
      setJourneysState(next);
      void writeJson(saved, next);
    },
    [saved]
  );

  const showAirport = useCallback((code: string | null | undefined) => {
    const found = code ? airportFor(code) : undefined;
    if (!found) return false;
    setAirport(found);
    setAirportStatus("ready");
    void writeJson(SAVED_AIRPORT, found.code);
    return true;
  }, []);

  const refresh = useCallback(async () => {
    try {
      const [list, code] = await Promise.all([
        store.list(),
        store.currentAirport(),
      ]);
      // Anything still waiting to be sent goes back on top of the truth.
      setJourneys(replay(list, journeyChanges(outbox.current)));
      showAirport(waitingAirport(outbox.current) ?? code);
    } catch (error) {
      console.warn("Could not read Journeys", error);
    } finally {
      // Offline, the picker still opens with what this screen last knew.
      setReady(true);
    }
  }, [store, setJourneys, showAirport]);

  /** Sends what is waiting, oldest first, and stops at the first failure. */
  const send = useCallback(async () => {
    if (sending.current) return;
    sending.current = true;
    if (retry.current) clearTimeout(retry.current);
    retry.current = null;
    let changed = false;
    try {
      while (outbox.current.length > 0) {
        const change = outbox.current[0];
        try {
          if (change.kind === "add") await store.add(change.item);
          else if (change.kind === "change") {
            await store.change(change.id, change.patch, change.onlyWhile);
          } else await store.setCurrentAirport(change.code);
          setOutbox(outbox.current.slice(1));
          changed = true;
        } catch (error) {
          if (!wasRefused(error)) {
            setStuck(true);
            retry.current = setTimeout(() => void send(), RETRY_MS);
            break;
          }
          console.warn("The Journey change was refused", error);
          // A Journey that could not be added takes what followed with it:
          // those changes were all made on top of it.
          setOutbox(change.kind === "add" ? [] : outbox.current.slice(1));
          changed = true;
        }
      }
    } finally {
      sending.current = false;
    }
    if (outbox.current.length === 0) setStuck(false);
    if (changed && outbox.current.length === 0) void refresh();
  }, [store, setOutbox, refresh]);

  const queue = useCallback(
    (change: Waiting) => {
      setOutbox([...outbox.current, change]);
      void send();
    },
    [setOutbox, send]
  );

  // What this screen last knew, then the truth, then live changes.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [list, lastSeen, muted, unsent, layers] = await Promise.all([
        readJson<Journey[]>(saved),
        readJson<string>(SEEN),
        readJson<boolean>(MUTED),
        readJson<Waiting[]>(outboxKey),
        readJson<Partial<CafeLayers>>(LAYERS),
      ]);
      if (cancelled) return;
      if (layers) {
        const chosen = { ...DEFAULT_LAYERS, ...layers };
        setLayers(chosen);
        setCafeLayers(chosen);
      }
      if (unsent?.length && outbox.current.length === 0) {
        outbox.current = unsent;
        setWaiting(unsent.length);
      }
      savedMuted.current = muted === true;
      setSeen(lastSeen);
      if (list && journeysRef.current.length === 0) {
        journeysRef.current = list;
        setJourneysState(list);
        setReady(true);
      }
      if (outbox.current.length > 0) void send();
      else void refresh();
    })();
    const stop = store.watch(() => void refresh());
    const wake = () => {
      if (outbox.current.length > 0) void send();
      else void refresh();
    };
    const onShow = () => {
      if (document.visibilityState === "visible") wake();
    };
    if (Platform.OS === "web") {
      document.addEventListener("visibilitychange", onShow);
      window.addEventListener("online", wake);
    }
    return () => {
      cancelled = true;
      stop();
      if (retry.current) clearTimeout(retry.current);
      if (Platform.OS === "web") {
        document.removeEventListener("visibilitychange", onShow);
        window.removeEventListener("online", wake);
      }
    };
  }, [store, saved, outboxKey, refresh, send]);

  /** Changes one Journey here at once, then in the store. */
  const apply = useCallback(
    (id: string, patch: Partial<Journey>, onlyWhile: Journey["status"][]) => {
      setJourneys(
        journeysRef.current.map((journey) =>
          journey.id === id && onlyWhile.includes(journey.status)
            ? { ...journey, ...patch }
            : journey
        )
      );
      queue({ kind: "change", id, patch, onlyWhile });
    },
    [setJourneys, queue]
  );

  const moveTo = useCallback(
    (next: Airport) => {
      showAirport(next.code);
      queue({ kind: "airport", code: next.code });
    },
    [showAirport, queue]
  );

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
      ready,
      active,
      summary,
      latest,
      totals: journeyTotals(journeys),
      recentHeadings: journeys
        .filter((journey) => journey.outboundHeading !== null)
        .slice(0, 4)
        .map((journey) => journey.outboundHeading as number),
      waiting: stuck ? waiting : 0,
      takeOff: ({ mode = "airplane", plan, focus, position }) => {
        if (journeysRef.current.some(inProgress)) return;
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
        setJourneys([journey, ...journeysRef.current]);
        // The punch is a tap, which is what lets a browser start sound.
        if (!savedMuted.current && startSoundFor(mode)) setSoundOn(true);
        queue({ kind: "add", item: journey });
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
      findAirport: () => {
        if (airportStatus !== "idle") return;
        setAirportStatus("loading");
        (async () => {
          // What this screen last knew, so the map opens at once.
          const shown = showAirport(await readJson<string>(SAVED_AIRPORT));
          let code: string | null = null;
          let failed = false;
          try {
            code = await store.currentAirport();
          } catch {
            failed = true;
          }
          if (showAirport(waitingAirport(outbox.current) ?? code)) return;
          // Offline, or the lookup failed: keep what this screen last knew.
          if (failed && shown) return;
          const position = await currentPosition();
          if (position) moveTo(nearestAirport(position));
          else if (!shown) setAirportStatus("pick");
        })();
      },
    };
  }, [
    journeys,
    ready,
    active,
    seen,
    soundOn,
    cafeLayers,
    airportStatus,
    airport,
    waiting,
    stuck,
    store,
    apply,
    divert,
    moveTo,
    queue,
    setJourneys,
    showAirport,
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
