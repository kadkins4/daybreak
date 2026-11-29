import { describe, expect, it } from "vitest";

import { replay, wasRefused, type QueuedChange } from "./outbox";

interface Trip {
  id: string;
  status: string;
  seconds: number;
}

const flying: Trip = { id: "a", status: "flying", seconds: 0 };

describe("replay", () => {
  it("adds a new item at the front", () => {
    const old: Trip = { id: "z", status: "landed", seconds: 900 };
    const queue: QueuedChange<Trip>[] = [{ kind: "add", item: flying }];
    expect(replay([old], queue)).toEqual([flying, old]);
  });

  it("skips an add the list already has", () => {
    const saved = { ...flying, seconds: 40 };
    expect(replay([saved], [{ kind: "add", item: flying }])).toEqual([saved]);
  });

  it("applies changes in order", () => {
    const queue: QueuedChange<Trip>[] = [
      { kind: "add", item: flying },
      {
        kind: "change",
        id: "a",
        patch: { status: "paused", seconds: 60 },
        onlyWhile: ["flying"],
      },
      {
        kind: "change",
        id: "a",
        patch: { status: "flying" },
        onlyWhile: ["paused"],
      },
    ];
    expect(replay([], queue)).toEqual([
      { id: "a", status: "flying", seconds: 60 },
    ]);
  });

  it("leaves an item alone once its status has moved on", () => {
    const landed: Trip = { id: "a", status: "landed", seconds: 900 };
    const queue: QueuedChange<Trip>[] = [
      {
        kind: "change",
        id: "a",
        patch: { status: "paused", seconds: 60 },
        onlyWhile: ["flying"],
      },
    ];
    expect(replay([landed], queue)).toEqual([landed]);
  });
});

describe("wasRefused", () => {
  it("is true for a broken database rule", () => {
    expect(wasRefused({ code: "23505", message: "duplicate key" })).toBe(true);
    expect(wasRefused({ code: "42501", message: "not allowed" })).toBe(true);
  });

  it("is false for a lost connection or an expired sign-in", () => {
    expect(wasRefused({ code: "", message: "Failed to fetch" })).toBe(false);
    expect(wasRefused(new TypeError("Failed to fetch"))).toBe(false);
    expect(wasRefused({ code: "PGRST303", message: "JWT expired" })).toBe(
      false
    );
    expect(wasRefused(null)).toBe(false);
  });
});
