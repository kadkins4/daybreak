/**
 * How everything in Daybreak is saved. One of these looks after one table:
 * a change shows at once, is kept on this screen until it is sent, and is
 * put together with what other screens did meanwhile. It knows nothing about
 * the database, the browser or React, so all of it can be tested.
 */
import { mergeChanges, sameValue } from "./merge";

/** One row, by its columns. */
export type SyncRow = Record<string, unknown>;

export type WriteResult =
  /** `row` holds the columns that tell versions of a row apart. */
  | { state: "saved"; row: SyncRow }
  /** The backend holds something else than was thought. Nothing was saved. */
  | { state: "stale" }
  /** It can never be saved as it is. */
  | { state: "refused"; error: unknown }
  /** No connection, most likely. It is worth trying again. */
  | { state: "failed"; error: unknown };

export interface SyncBackend {
  /** Rows changed since a time, or every row. Throws when it cannot. */
  list: (since: string | null) => Promise<SyncRow[]>;
  get: (keys: string[]) => Promise<SyncRow[]>;
  /** Adds a row. Stale when it is already there. */
  insert: (key: string, values: SyncRow) => Promise<WriteResult>;
  /** Changes a row, only while it is still the version in `held`. */
  update: (key: string, values: SyncRow, held: SyncRow) => Promise<WriteResult>;
  remove: (key: string) => Promise<WriteResult>;
}

export interface SyncStorage {
  read: (name: string) => Promise<unknown>;
  write: (name: string, value: unknown) => void;
}

export interface SyncOptions {
  backend: SyncBackend;
  storage: SyncStorage;
  /** What the saved copy and the unsent changes are called in storage. */
  copyName: string;
  outboxName: string;
  keyOf: (row: SyncRow) => string;
  /** The columns that differ between two versions of a row. */
  version: readonly string[];
  /**
   * True when rows have an `updated_at` and are never removed, so only what
   * changed needs fetching.
   */
  changesOnly?: boolean;
  /** Puts one column's changes together. Lists and answers by default. */
  merge?: (
    column: string,
    base: unknown,
    ours: unknown,
    theirs: unknown
  ) => unknown;
  /**
   * True to drop this screen's change to a row that another screen has
   * changed too, since the row has moved past it.
   */
  overtaken?: (ours: SyncRow, theirs: SyncRow) => boolean;
  /** Marks one write, in columns that are part of `version`. */
  stamp?: () => SyncRow;
  /** What must be sent first. False when it could not be. */
  before?: () => Promise<boolean>;
}

/** A change to one row that the backend has not confirmed. */
interface Pending {
  /** What the changed columns held before. */
  base: SyncRow;
  ours: SyncRow;
  /** What was sent without an answer. Any one of them may have arrived. */
  tried?: SyncRow[];
  removed?: true;
}

type Outbox = Record<string, Pending>;
type Rows = Record<string, SyncRow>;
interface Copy {
  rows: Rows;
  /** When this was last brought up to date, and when from every row. */
  pulledAt: number;
  fullAt: number;
}

export interface SyncState {
  status: "loading" | "ready" | "error";
  /** Every row by its key, with this screen's changes on top. */
  rows: Readonly<Rows>;
  /** Changes waiting for a connection. Zero while online. */
  waiting: number;
}

export interface Sync {
  getState: () => SyncState;
  subscribe: (listener: () => void) => () => void;
  /** Opens the saved copy, then fetches and sends. */
  start: () => Promise<void>;
  stop: () => void;
  save: (key: string, values: SyncRow) => void;
  remove: (key: string) => void;
  /** Sends what waits. False when something could not be sent. */
  send: () => Promise<boolean>;
  pull: () => Promise<void>;
  /** The connection or the page came back. */
  wake: () => void;
  /** Another screen changed a row, or `row` null removed it. */
  heard: (key: string, row: SyncRow | null) => void;
}

const DAY_MS = 86_400_000;
/** Everything is fetched again this often, in case a change was missed. */
const FULL_EVERY = 7 * DAY_MS;
/** How far back to look again, since each screen stamps with its own clock. */
const OVERLAP = DAY_MS;
const RETRY = { first: 5000, most: 5 * 60_000 };
/** Changes heard within this long are fetched together. */
const GATHER_MS = 100;
/** How many tries without an answer are remembered for each row. */
const TRIES_KEPT = 10;
const COPY_MS = 300;

const pick = (row: SyncRow | undefined, like: SyncRow): SyncRow =>
  Object.fromEntries(
    Object.keys(like).map((column) => [column, row?.[column] ?? null])
  );

const without = <T>(items: Record<string, T>, key: string) => {
  const { [key]: _, ...rest } = items;
  return rest;
};

/** Two versions match when each column does. Times can be written two ways. */
function sameVersion(
  a: SyncRow | undefined,
  b: SyncRow | undefined,
  columns: readonly string[]
): boolean {
  if (!a || !b || columns.length === 0) return false;
  return columns.every((column) => {
    if (sameValue(a[column], b[column])) return true;
    const [one, two] = [a, b].map((row) => Date.parse(String(row[column])));
    return one === two;
  });
}

export function createSync(options: SyncOptions): Sync {
  const { backend, storage, keyOf, version } = options;
  const merge =
    options.merge ??
    ((_column, base, ours, theirs) => mergeChanges(base, ours, theirs));

  let status: SyncState["status"] = "loading";
  let saved: Rows = {};
  let pending: Outbox = {};
  let fullAt = 0;
  let pulledAt = 0;
  let offline = false;
  let state: SyncState = { status, rows: saved, waiting: 0 };
  const listeners = new Set<() => void>();

  let running = false;
  let opened = false;
  let open = () => {};
  const opening = new Promise<void>((resolve) => (open = resolve));
  let sending: Promise<boolean> | null = null;
  let pulling: Promise<void> | null = null;
  let pullAgain = false;
  /** The row being written, and what was heard about it meanwhile. */
  let inFlight: string | null = null;
  let deferred: SyncRow | null | undefined;
  /** Rows settled while a fetch was on its way, so it is out of date. */
  let settled = new Set<string>();
  let retry: ReturnType<typeof setTimeout> | null = null;
  let wait = RETRY.first;
  let copying: ReturnType<typeof setTimeout> | null = null;
  let gathering: ReturnType<typeof setTimeout> | null = null;
  const toGet = new Set<string>();

  let shown: unknown[] = [];
  const show = () => {
    const waiting = offline ? Object.keys(pending).length : 0;
    const now = [saved, pending, status, waiting];
    // Nothing new, so nothing on the screen has to be drawn again.
    if (now.every((part, index) => part === shown[index])) return;
    shown = now;
    const rows = { ...saved };
    for (const [key, change] of Object.entries(pending)) {
      if (change.removed) delete rows[key];
      else rows[key] = { ...rows[key], ...change.ours };
    }
    state = { status, rows, waiting };
    for (const listener of listeners) listener();
  };

  const setPending = (next: Outbox) => {
    pending = next;
    storage.write(options.outboxName, next);
  };
  const keepCopy = () => {
    copying = null;
    storage.write(options.copyName, {
      rows: saved,
      pulledAt,
      fullAt,
    } satisfies Copy);
  };
  const setSaved = (next: Rows) => {
    saved = next;
    copying ??= setTimeout(keepCopy, COPY_MS);
  };

  /** Takes in what the backend holds, under any change made here. */
  const take = (key: string, theirs: SyncRow | undefined) => {
    const old = saved[key];
    if (theirs ? !sameValue(old, theirs) : old) {
      setSaved(theirs ? { ...saved, [key]: theirs } : without(saved, key));
    }
    const change = pending[key];
    if (!change || change.removed || sameVersion(old, theirs, version)) return;
    if (!theirs) {
      // Removed on another screen, and changed here since: it is kept.
      if (!old) return;
      const ours = { ...old, ...change.ours };
      for (const column of version) {
        if (!(column in change.ours)) delete ours[column];
      }
      setPending({ ...pending, [key]: { base: {}, ours } });
      return;
    }
    // One that did arrive, so only what came after it is still new.
    // Two screens can save the same value, so a try is known by its stamp.
    const arrived = change.tried?.find((sent) =>
      options.stamp
        ? sameVersion(theirs, sent, version)
        : sameValue(pick(theirs, sent), sent)
    );
    const base = { ...change.base, ...arrived };
    if (
      options.overtaken?.(change.ours, theirs) &&
      !sameValue(pick(theirs, change.base), pick(base, change.base))
    ) {
      setPending(without(pending, key));
      return;
    }
    const ours: SyncRow = {};
    for (const [column, value] of Object.entries(change.ours)) {
      const now = theirs[column] ?? null;
      const next = merge(column, base[column] ?? null, value, now);
      if (!sameValue(next, now)) ours[column] = next;
    }
    setPending(
      Object.keys(ours).length === 0
        ? without(pending, key)
        : { ...pending, [key]: { base: pick(theirs, ours), ours } }
    );
  };

  /** Sends one row's change. False when it has to wait. */
  const push = async (key: string): Promise<boolean> => {
    for (let tries = 0; tries < 5; tries += 1) {
      const change = pending[key];
      if (!change) return true;
      const held = saved[key];
      const sent = { ...change.ours, ...options.stamp?.() };
      let result: WriteResult;
      if (change.removed) {
        result = await backend.remove(key);
      } else {
        const tried = [...(change.tried ?? []), sent].slice(-TRIES_KEPT);
        setPending({ ...pending, [key]: { ...change, tried } });
        result = held
          ? await backend.update(key, sent, held)
          : await backend.insert(key, sent);
      }
      if (result.state === "failed") return false;
      if (result.state === "stale") {
        let found: SyncRow[];
        try {
          found = await backend.get([key]);
        } catch {
          return false;
        }
        settled.add(key);
        // This try did not arrive, though one before it may have.
        const latest = pending[key];
        if (latest?.tried) {
          const tried = change.tried ?? [];
          setPending({ ...pending, [key]: { ...latest, tried } });
        }
        if (found[0] || held) {
          take(key, found[0]);
          continue;
        }
        // It is not there and may not be added, so another rule is in the
        // way, such as one Journey at a time.
        result = { state: "refused", error: "It clashes with another row" };
      }
      settled.add(key);
      const latest = pending[key];
      if (result.state === "refused") {
        console.warn("A change was refused", options.outboxName, result.error);
        // Changed again meanwhile: the newer value may be fine.
        if (change.removed ? latest?.removed : latest?.ours === change.ours) {
          setPending(without(pending, key));
        } else if (latest) {
          setPending({ ...pending, [key]: { ...latest, tried: undefined } });
        }
        // What this screen holds is out of date, or it would not have been.
        void pull();
        return true;
      }
      if (change.removed) {
        setSaved(without(saved, key));
        if (latest?.removed) setPending(without(pending, key));
        return true;
      }
      setSaved({ ...saved, [key]: { ...held, ...sent, ...result.row } });
      if (!latest || latest.removed) return true;
      const left = Object.fromEntries(
        Object.entries(latest.ours).filter(
          ([column, value]) =>
            !(column in sent) || !sameValue(value, sent[column])
        )
      );
      // Changed again while sending: that was on top of what was sent.
      setPending(
        Object.keys(left).length === 0
          ? without(pending, key)
          : { ...pending, [key]: { base: pick(saved[key], left), ours: left } }
      );
      return true;
    }
    return false;
  };

  const sendAll = async (): Promise<boolean> => {
    if (Object.keys(pending).length === 0) return true;
    // Nothing goes out on top of rows this screen has never seen.
    if (status !== "ready") await (pulling ?? pull());
    let done = status === "ready";
    if (done && options.before) done = await options.before();
    while (done) {
      const [key] = Object.keys(pending);
      if (key === undefined) break;
      inFlight = key;
      deferred = undefined;
      done = await push(key);
      inFlight = null;
      const news = deferred as SyncRow | null | undefined;
      deferred = undefined;
      if (news !== undefined) heard(key, news);
      show();
    }
    offline = !done;
    if (done) wait = RETRY.first;
    else if (running) {
      if (retry) clearTimeout(retry);
      retry = setTimeout(() => void send(), wait);
      // Longer each time, to spare the battery.
      wait = Math.min(wait * 2, RETRY.most);
    }
    show();
    return done;
  };

  const send = (): Promise<boolean> => {
    if (!opened) return opening.then(send);
    if (sending) return sending;
    if (retry) clearTimeout(retry);
    retry = null;
    const run = sendAll().finally(() => {
      sending = null;
    });
    sending = run;
    return run;
  };

  const pullOnce = async () => {
    settled = new Set();
    const now = Date.now();
    const full = !options.changesOnly || now - fullAt > FULL_EVERY;
    const since = full
      ? null
      : new Date(Math.min(pulledAt, now) - OVERLAP).toISOString();
    let rows: SyncRow[];
    try {
      rows = await backend.list(since);
    } catch {
      // Offline with a saved copy is fine. Offline with nothing is an error.
      if (status !== "ready") status = "error";
      show();
      return;
    }
    const found = new Set<string>();
    for (const row of rows) {
      const key = keyOf(row);
      found.add(key);
      if (settled.has(key)) continue;
      if (key === inFlight) deferred = row;
      else take(key, row);
    }
    if (full) {
      for (const key of Object.keys(saved)) {
        if (!found.has(key) && !settled.has(key) && key !== inFlight) {
          take(key, undefined);
        }
      }
      fullAt = now;
    }
    pulledAt = now;
    setSaved(saved);
    status = "ready";
    show();
  };

  const pull = (): Promise<void> => {
    if (pulling) {
      pullAgain = true;
      return pulling;
    }
    pulling = (async () => {
      do {
        pullAgain = false;
        await pullOnce();
      } while (pullAgain);
    })().finally(() => {
      pulling = null;
    });
    return pulling;
  };

  const gather = async () => {
    gathering = null;
    const keys = [...toGet];
    toGet.clear();
    const before = new Map(keys.map((key) => [key, saved[key]]));
    try {
      const rows = new Map(
        (await backend.get(keys)).map((row) => [keyOf(row), row])
      );
      for (const key of keys) {
        const row = rows.get(key);
        if (key === inFlight) deferred = row ?? null;
        // Written here while it was fetched, so what came is older.
        else if (saved[key] === before.get(key)) take(key, row);
      }
      show();
    } catch {
      // The next fetch of everything catches up.
    }
  };

  const heard = (key: string, row: SyncRow | null) => {
    if (key === inFlight) {
      deferred = row;
      return;
    }
    // This screen's own change, coming back.
    if (row && sameVersion(saved[key], row, version)) return;
    if (!row) {
      take(key, undefined);
      show();
      return;
    }
    toGet.add(key);
    gathering ??= setTimeout(() => void gather(), GATHER_MS);
  };

  const wake = () => {
    wait = RETRY.first;
    void send();
    void pull();
  };

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async start() {
      running = true;
      if (!opened) {
        const [copy, outbox] = (await Promise.all([
          storage.read(options.copyName),
          storage.read(options.outboxName),
        ])) as [Copy | null, Outbox | null];
        // What was changed before this opened is newer than what was kept.
        const early = pending;
        saved = copy?.rows ?? {};
        fullAt = copy?.fullAt ?? 0;
        pulledAt = copy?.pulledAt ?? 0;
        pending = outbox ?? {};
        if (copy) status = "ready";
        opened = true;
        open();
        for (const [key, change] of Object.entries(early)) {
          if (change.removed) remove(key);
          else save(key, change.ours);
        }
        show();
      }
      if (!running) return;
      await pull();
      await send();
    },
    stop() {
      running = false;
      if (retry) clearTimeout(retry);
      if (gathering) clearTimeout(gathering);
      retry = gathering = null;
      if (copying) {
        clearTimeout(copying);
        keepCopy();
      }
    },
    save,
    remove,
    send,
    pull,
    wake,
    heard,
  };

  function save(key: string, changed: SyncRow) {
    const change = pending[key];
    const now =
      !change?.removed && (change || saved[key])
        ? { ...saved[key], ...change?.ours }
        : null;
    const values = Object.fromEntries(
      Object.entries(changed).filter(
        ([column, value]) => !now || !sameValue(now[column] ?? null, value)
      )
    );
    if (Object.keys(values).length === 0) return;
    const next: Pending =
      change && !change.removed
        ? {
            ...change,
            // A column changed for the first time notes what it held.
            base: { ...pick(saved[key], values), ...change.base },
            ours: { ...change.ours, ...values },
          }
        : { base: pick(saved[key], values), ours: values };
    if (opened) setPending({ ...pending, [key]: next });
    else pending = { ...pending, [key]: next };
    show();
    void send();
  }

  function remove(key: string) {
    const next = { ...pending, [key]: { base: {}, ours: {}, removed: true } };
    if (opened) setPending(next as Outbox);
    else pending = next as Outbox;
    show();
    void send();
  }
}
