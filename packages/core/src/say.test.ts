import { describe, expect, it } from "vitest";

import { readSaid } from "./say";

const at = (hour: number, minute = 0) => hour * 60 + minute;

describe("readSaid", () => {
  it("reads a whole morning in one breath", () => {
    expect(
      readSaid(
        "Hey, today went to sleep at 10:30, woke up at 6:30, didn’t drink. " +
          "Weighed 172.4. Did workout A for 45 minutes"
      )
    ).toEqual({
      facts: [
        { kind: "lightsOut", minutes: at(22, 30) },
        { kind: "wake", minutes: at(6, 30) },
        { kind: "alcohol", drinks: 0 },
        { kind: "weight", pounds: 172.4 },
        { kind: "workout", name: "Workout A", minutes: 45 },
      ],
      rest: ["Hey"],
    });
  });

  it.each([
    ["slept from 11 to 6:30", at(23), at(6, 30)],
    ["went to bed at midnight and woke up at 7", 0, at(7)],
    ["fell asleep around 1 and got up at 9 a.m.", at(1), at(9)],
    ["went to bed at 9 p.m. and was up at five", at(21), at(5)],
  ])("reads the times in %j", (said, lightsOut, wake) => {
    expect(readSaid(said).facts).toEqual([
      { kind: "lightsOut", minutes: lightsOut },
      { kind: "wake", minutes: wake },
    ]);
  });

  it("reads time awake in the night", () => {
    expect(readSaid("couldn't go back to sleep for 3 hours").facts).toEqual([
      { kind: "awake", minutes: 180 },
    ]);
    expect(readSaid("awake for an hour and a half").facts).toEqual([
      { kind: "awake", minutes: 90 },
    ]);
  });

  it.each([
    ["had two beers", 2],
    ["a glass of wine", 1],
    ["no alcohol", 0],
    ["I didn't drink last night", 0],
  ])("counts the drinks in %j", (said, drinks) => {
    expect(readSaid(said).facts).toEqual([{ kind: "alcohol", drinks }]);
  });

  it.each([
    ["energy was low", "low"],
    ["energy was a little bit lower than usual", "bitLow"],
    ["my energy is normal", "usual"],
    ["energy is high today", "high"],
  ])("reads the energy in %j", (said, level) => {
    expect(readSaid(said).facts).toEqual([{ kind: "energy", level }]);
  });

  it("reads caffeine, naps and walks", () => {
    expect(
      readSaid("last coffee was at 1, no nap, went for a 5-minute walk").facts
    ).toEqual([
      { kind: "caffeine", last: at(13), none: false },
      { kind: "nap", napped: false, minutes: null },
      { kind: "walk", minutes: 5 },
    ]);
    expect(readSaid("no caffeine today").facts).toEqual([
      { kind: "caffeine", last: null, none: true },
    ]);
  });

  it("keeps the last answer when he corrects himself, but every walk", () => {
    expect(readSaid("weighed 172, weighed 171").facts).toEqual([
      { kind: "weight", pounds: 171 },
    ]);
    expect(readSaid("walked 5 minutes, walked 20 minutes").facts).toHaveLength(
      2
    );
  });

  it.each([
    "didn't drink enough water",
    "I didn't work out",
    "going to do hot yoga tomorrow",
    "did weights at 135",
    "energy was not great",
    "woke up 2 times",
    "the pillow was too flat",
  ])("hands back %j rather than guess", (said) => {
    expect(readSaid(said)).toEqual({ facts: [], rest: [said] });
  });
});
