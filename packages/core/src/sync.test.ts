import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  createSync,
  type SyncOptions,
  type SyncRow,
  type WriteResult,
} from "./sync";

let clock = 0;
/** A time that no other write has. */
const stamp = () => {
  clock += 1;
  return { updated_at: new Date(Date.now() + clock).toISOString() };
};

/** A table two screens share, whose connection can be cut. */
function table() {
  const rows = new Map<string, SyncRow>();
  const calls: string[] = [];
  const server = {
    rows,
    calls,
    down: false,
    /** Saves, and then loses the answer. */
    loseAnswer: false,
    refuse: (_values: SyncRow) => false,
    /** Runs once, just before the next write lands. */
    meanwhile: null as (() => void) | null,
    set(id: string, values: SyncRow) {
      const row: SyncRow = {
        id,
        ...rows.get(id),
        updated_at: stamp().updated_at,
        ...values,
      };
      rows.set(id, row);
      return row;
    },
  };
  const write = async (work: () => WriteResult): Promise<WriteResult> => {
    await Promise.resolve();
    if (server.down) return { state: "failed", error: "offline" };
    server.meanwhile?.();
    server.meanwhile = null;
    const result = work();
    return server.loseAnswer ? { state: "failed", error: "lost" } : result;
  };
  const read = async (what: string, wanted: (row: SyncRow) => boolean) => {
    calls.push(what);
    if (server.down) throw new Error("offline");
    const found = [...rows.values()].filter(wanted);
    await Promise.resolve();
    return found;
  };
  const backend: SyncOptions["backend"] = {
    list: (since) =>
      read(since ? "changes" : "all", (row) =>
        since ? (row.updated_at as string) > since : true
      ),
    get: (keys) => read("get", (row) => keys.includes(row.id as string)),
    insert: (id, values) =>
      write(() => {
        if (rows.has(id)) return { state: "stale" };
        if (server.refuse(values)) return { state: "refused", error: "no" };
        return { state: "saved", row: { ...server.set(id, values) } };
      }),
    update: (id, values, held) =>
      write(() => {
        if (rows.get(id)?.updated_at !== held.updated_at) {
          return { state: "stale" };
        }
        if (server.refuse(values)) return { state: "refused", error: "no" };
        const { updated_at } = server.set(id, values);
        return { state: "saved", row: { updated_at } };
      }),
    remove: (id) =>
      write(() => {
        rows.delete(id);
        return { state: "saved", row: {} };
      }),
  };
  return { server, backend };
}

function screen(
  backend: SyncOptions["backend"],
  more: Partial<SyncOptions> = {},
  kept = new Map<string, string>()
) {
  const sync = createSync({
    backend,
    storage: {
      read: async (name) => JSON.parse(kept.get(name) ?? "null"),
      write: (name, value) => kept.set(name, JSON.stringify(value)),
    },
    copyName: "copy",
    outboxName: "outbox",
    keyOf: (row) => row.id as string,
    version: ["updated_at"],
    stamp,
    ...more,
  });
  return { sync, kept, row: (id: string) => sync.getState().rows[id] };
}

const rest = () => vi.advanceTimersByTimeAsync(0);
const item = (id: string) => ({ id, text: id });
/** Counts add up, whatever another screen counted meanwhile. */
const counting: Partial<SyncOptions> = {
  merge: (_column, base, ours, theirs) =>
    Number(theirs ?? 0) + Number(ours) - Number(base ?? 0),
};

describe("createSync", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("shows a change at once and sends it", async () => {
    const { server, backend } = table();
    const { sync, row } = screen(backend);
    await sync.start();
    sync.save("a", { text: "hello" });
    expect(row("a").text).toBe("hello");
    await rest();
    expect(server.rows.get("a")?.text).toBe("hello");
  });

  it("keeps changes made offline through a restart, then sends them", async () => {
    const { server, backend } = table();
    server.set("a", { text: "old", other: 1 });
    const first = screen(backend);
    await first.sync.start();
    server.down = true;
    first.sync.save("a", { text: "new" });
    await rest();
    expect(first.sync.getState().waiting).toBe(1);
    first.sync.stop();

    const second = screen(backend, {}, first.kept);
    await second.sync.start();
    expect(second.sync.getState().status).toBe("ready");
    expect(second.row("a")).toMatchObject({ text: "new", other: 1 });
    server.down = false;
    second.sync.wake();
    await rest();
    expect(server.rows.get("a")).toMatchObject({ text: "new", other: 1 });
    expect(second.sync.getState().waiting).toBe(0);
  });

  it("keeps a change made before the saved copy has opened", async () => {
    const { server, backend } = table();
    server.set("a", { text: "old", other: 1 });
    const { sync, row } = screen(backend);
    const started = sync.start();
    sync.save("a", { text: "new" });
    await started;
    await rest();
    expect(row("a")).toMatchObject({ text: "new", other: 1 });
    expect(server.rows.get("a")).toMatchObject({ text: "new", other: 1 });
  });

  it("puts two screens' changes to one list together", async () => {
    const { server, backend } = table();
    server.set("a", { list: [item("x")] });
    const { sync, row } = screen(backend);
    await sync.start();
    server.down = true;
    sync.save("a", { list: [item("x"), item("mine")] });
    await rest();
    server.set("a", { list: [item("x"), item("theirs")] });
    server.down = false;
    // And one more lands while this screen is sending.
    server.meanwhile = () =>
      server.set("a", { list: [item("x"), item("theirs"), item("late")] });
    sync.wake();
    await rest();
    const all = ["x", "theirs", "late", "mine"].map(item);
    expect(server.rows.get("a")?.list).toEqual(all);
    expect(row("a").list).toEqual(all);
  });

  it("does not count taps twice when an answer is lost", async () => {
    const { server, backend } = table();
    server.set("a", { count: 1 });
    const { sync, row } = screen(backend, counting);
    await sync.start();
    server.loseAnswer = true;
    sync.save("a", { count: 2 });
    await rest();
    expect(server.rows.get("a")?.count).toBe(2);
    sync.save("a", { count: 3 });
    server.loseAnswer = false;
    await vi.advanceTimersByTimeAsync(10_000);
    expect(server.rows.get("a")?.count).toBe(3);
    expect(row("a").count).toBe(3);
  });

  it("adds taps made on two screens", async () => {
    const { server, backend } = table();
    server.set("a", { count: 1 });
    const { sync, row } = screen(backend, counting);
    await sync.start();
    server.down = true;
    sync.save("a", { count: 3 });
    await rest();
    server.set("a", { count: 2 });
    server.down = false;
    sync.wake();
    await rest();
    expect(server.rows.get("a")?.count).toBe(4);
    expect(row("a").count).toBe(4);
  });

  it("counts one tap on each of two screens as two", async () => {
    const { server, backend } = table();
    const { sync, row } = screen(backend, counting);
    await sync.start();
    server.down = true;
    sync.save("a", { count: 1 });
    await rest();
    server.set("a", { count: 1 });
    server.down = false;
    sync.wake();
    await rest();
    expect(server.rows.get("a")?.count).toBe(2);
    expect(row("a").count).toBe(2);
  });

  it("sends what changed again while sending", async () => {
    const { server, backend } = table();
    server.set("a", { count: 0 });
    const { sync } = screen(backend, counting);
    await sync.start();
    for (const count of [1, 2, 3]) sync.save("a", { count });
    await rest();
    expect(server.rows.get("a")?.count).toBe(3);
  });

  it("lets a refused change go without holding up the rest", async () => {
    const { server, backend } = table();
    server.set("a", { text: "old" });
    server.refuse = (values) => values.text === "bad";
    const { sync, row } = screen(backend);
    await sync.start();
    sync.save("a", { text: "bad" });
    sync.save("b", { text: "good" });
    await rest();
    expect(row("a").text).toBe("old");
    expect(server.rows.get("b")?.text).toBe("good");
  });

  it("removes a row, and hears of one removed elsewhere", async () => {
    const { server, backend } = table();
    server.set("a", {});
    server.set("b", {});
    const { sync, row } = screen(backend);
    await sync.start();
    sync.remove("a");
    expect(row("a")).toBeUndefined();
    await rest();
    expect(server.rows.has("a")).toBe(false);
    server.rows.delete("b");
    sync.heard("b", null);
    expect(row("b")).toBeUndefined();
  });

  it("puts back a row changed here after it was removed elsewhere", async () => {
    const { server, backend } = table();
    server.set("a", { text: "old", other: 1 });
    const { sync } = screen(backend);
    await sync.start();
    server.rows.delete("a");
    sync.save("a", { text: "new" });
    await rest();
    expect(server.rows.get("a")).toMatchObject({ text: "new", other: 1 });
  });

  it("fetches only the row it hears about, and not its own", async () => {
    const { server, backend } = table();
    server.set("a", { text: "one" });
    const { sync, row } = screen(backend);
    await sync.start();
    sync.save("a", { text: "two" });
    await rest();
    server.calls.length = 0;
    sync.heard("a", { ...server.rows.get("a") });
    await vi.advanceTimersByTimeAsync(500);
    expect(server.calls).toEqual([]);
    sync.heard("a", server.set("a", { text: "three" }));
    await vi.advanceTimersByTimeAsync(500);
    expect(server.calls).toEqual(["get"]);
    expect(row("a").text).toBe("three");
  });

  it("fetches only changes, and everything once a week", async () => {
    const { server, backend } = table();
    server.set("a", { text: "one" });
    const { sync, kept, row } = screen(backend, { changesOnly: true });
    await sync.start();
    server.set("a", { text: "two" });
    sync.wake();
    await rest();
    expect(server.calls).toEqual(["all", "changes"]);
    expect(row("a").text).toBe("two");
    sync.stop();
    await vi.advanceTimersByTimeAsync(8 * 86_400_000);
    await screen(backend, { changesOnly: true }, kept).sync.start();
    expect(server.calls.at(-1)).toBe("all");
  });

  it("catches up on what it missed before its own newer change", async () => {
    const { server, backend } = table();
    server.set("a", { text: "one" });
    const { sync, row } = screen(backend, { changesOnly: true });
    await sync.start();
    server.down = true;
    await vi.advanceTimersByTimeAsync(3 * 86_400_000);
    server.set("a", { text: "two" });
    await vi.advanceTimersByTimeAsync(2 * 86_400_000);
    server.down = false;
    sync.save("b", { text: "mine" });
    await rest();
    sync.wake();
    await rest();
    expect(server.calls.at(-1)).toBe("changes");
    expect(row("a").text).toBe("two");
  });

  it("does not tell anyone when nothing changed", async () => {
    const { server, backend } = table();
    server.set("a", { text: "one" });
    const { sync } = screen(backend);
    await sync.start();
    const listener = vi.fn();
    sync.subscribe(listener);
    sync.wake();
    sync.save("a", { text: "one" });
    await rest();
    expect(listener).not.toHaveBeenCalled();
  });

  it("does not let a slow fetch undo a change saved meanwhile", async () => {
    const { server, backend } = table();
    server.set("a", { text: "old" });
    let release = () => {};
    const slow = {
      ...backend,
      list: async (since: string | null) => {
        const rows = await backend.list(since);
        await new Promise<void>((resolve) => (release = resolve));
        return rows;
      },
    };
    const { sync, row } = screen(slow);
    const started = sync.start();
    await rest();
    release();
    await started;
    void sync.pull();
    await rest();
    sync.save("a", { text: "new" });
    await rest();
    release();
    await rest();
    expect(row("a").text).toBe("new");
  });

  it("drops a change the row has moved past", async () => {
    const { server, backend } = table();
    server.set("a", { status: "flying" });
    const { sync, row } = screen(backend, {
      overtaken: (_ours, theirs) => theirs.status === "landed",
    });
    await sync.start();
    server.set("a", { status: "landed" });
    sync.save("a", { status: "paused" });
    await rest();
    expect(server.rows.get("a")?.status).toBe("landed");
    expect(row("a").status).toBe("landed");
  });

  it("waits for what must go first, and longer after each failure", async () => {
    const { server, backend } = table();
    let ready = false;
    const before = vi.fn(async () => ready);
    const { sync } = screen(backend, { before });
    await sync.start();
    sync.save("a", { text: "new" });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(before).toHaveBeenCalledTimes(4);
    expect(server.rows.size).toBe(0);
    ready = true;
    sync.wake();
    await rest();
    expect(server.rows.size).toBe(1);
  });
});
