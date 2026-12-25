/**
 * Reads a spoken or typed note such as "went to sleep at 10:30, woke up at
 * 6:30, didn't drink" into facts the Log can save. Fixed rules only: nothing
 * leaves the screen. It never guesses a value that was not said, and hands
 * back every part it could not read, so nothing is lost.
 */
import type { Energy } from "./sleep";

/** Clock times are minutes since midnight. */
export type SaidFact =
  | { kind: "lightsOut"; minutes: number }
  | { kind: "wake"; minutes: number }
  | { kind: "awake"; minutes: number }
  | { kind: "nap"; napped: boolean; minutes: number | null }
  | { kind: "alcohol"; drinks: number }
  | { kind: "caffeine"; last: number | null; none: boolean }
  | { kind: "weight"; pounds: number }
  | { kind: "energy"; level: Energy }
  | { kind: "walk"; minutes: number | null; at?: number }
  | { kind: "workout"; name: string; minutes: number | null; at?: number };

export interface Said {
  /** One of each kind, the last one said, except walks and workouts. */
  facts: SaidFact[];
  /** The parts that were not read, in the words used. */
  rest: string[];
}

const NUMBER_WORDS: Record<string, string> = {
  one: "1",
  two: "2",
  three: "3",
  four: "4",
  five: "5",
  six: "6",
  seven: "7",
  eight: "8",
  nine: "9",
  ten: "10",
  eleven: "11",
  twelve: "12",
  fifteen: "15",
  twenty: "20",
  thirty: "30",
  "forty-five": "45",
};

const TIME = String.raw`(midnight|noon|\d{1,2}(?::\d{2})?\s*(?:[ap]\.?m\b\.?)?)`;
const ABOUT = String.raw`(?:(?:about|around|like|maybe|almost)\s+)?`;
const AT = String.raw`(?:at\s+)?${ABOUT}`;
const SPAN = String.raw`(\d+(?:\.\d+)?|an?|half an)[\s-]*(hours?|hrs?|minutes?|mins?)( and a half)?`;
const NOT = /\b(?:didn't|did not|don't|haven't|not|no|never|skipped|missed)\b/;
/** Plans and wishes are not things that happened. */
const NOT_YET =
  /\b(?:will|going to|gonna|want to|need to|should|might|plan(?:ning)? to|tomorrow)\b/;

/** Which half of the day an hour with no AM or PM belongs to. */
type Half = (hour: number) => "am" | "pm";
const BEDTIME: Half = (hour) => (hour >= 6 && hour <= 11 ? "pm" : "am");
const WAKING: Half = (hour) => (hour === 12 || hour < 3 ? "pm" : "am");
const DRINKING_COFFEE: Half = (hour) => (hour === 12 || hour < 5 ? "pm" : "am");

function readTime(text: string, half: Half): number | null {
  if (text === "midnight") return 0;
  if (text === "noon") return 12 * 60;
  const match = /^(\d{1,2})(?::(\d{2}))?\s*([ap])?/.exec(text);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2] ?? 0);
  if (hour > 23 || minute > 59) return null;
  if (hour === 0 || hour > 12) return hour * 60 + minute;
  const period = match[3] ? `${match[3]}m` : half(hour);
  return ((hour % 12) + (period === "pm" ? 12 : 0)) * 60 + minute;
}

function readSpan(clause: string): number | null {
  const match = new RegExp(SPAN).exec(clause);
  if (!match) return null;
  const amount =
    match[1] === "half an" ? 0.5 : /^an?$/.test(match[1]) ? 1 : +match[1];
  const total = amount + (match[3] ? 0.5 : 0);
  return Math.round(match[2].startsWith("h") ? total * 60 : total);
}

function tidy(text: string): string {
  return text
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(
      /\b(?:forty-five|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty)\b/g,
      (word) => NUMBER_WORDS[word]
    );
}

type Reader = (clause: string) => SaidFact[] | null;

const readSleep: Reader = (clause) => {
  if (/\bnap/.test(clause)) return null;
  const awake =
    /\b(?:awake|couldn't (?:go|get|fall) back to sleep|up in the night)\b/;
  if (awake.test(clause)) {
    const minutes = readSpan(clause);
    return minutes ? [{ kind: "awake", minutes }] : null;
  }
  const facts: SaidFact[] = [];
  const both = new RegExp(
    String.raw`\b(?:slept|asleep|sleep)\s+(?:from\s+)?${ABOUT}${TIME}\s*(?:to|until|till|-)\s*${ABOUT}${TIME}`
  ).exec(clause);
  const bed =
    both?.[1] ??
    new RegExp(
      String.raw`\b(?:went to (?:sleep|bed)|(?:(?:fell|was) )?asleep|(?:got )?in bed|lights out)\s+(?:was\s+)?${AT}${TIME}`
    ).exec(clause)?.[1];
  const up =
    both?.[2] ??
    new RegExp(
      String.raw`\b(?:woke(?: up)?|got up|was up|up)\s+${AT}${TIME}`
    ).exec(clause)?.[1];
  // "Woke up 2 times" and "woke up 3 hours later" are not clock times.
  const counted = /\b(?:woke(?: up)?|up)\s+\S+\s+(?:times|hours?|minutes?)/;
  const lightsOut = bed ? readTime(bed, BEDTIME) : null;
  const wake = up && !counted.test(clause) ? readTime(up, WAKING) : null;
  if (lightsOut !== null) facts.push({ kind: "lightsOut", minutes: lightsOut });
  if (wake !== null) facts.push({ kind: "wake", minutes: wake });
  return facts.length ? facts : null;
};

const readNap: Reader = (clause) => {
  if (!/\bnap(?:ped)?\b/.test(clause)) return null;
  const napped = !NOT.test(clause);
  return [{ kind: "nap", napped, minutes: napped ? readSpan(clause) : null }];
};

const readAlcohol: Reader = (clause) => {
  if (
    /\b(?:no|any|zero) (?:alcohol|drinks|booze)\b/.test(clause) ||
    /\b(?:didn't|did not|haven't had a) drink(?: (?:last night|tonight|today|at all|alcohol|any alcohol))?$/.test(
      clause
    )
  ) {
    return [{ kind: "alcohol", drinks: 0 }];
  }
  if (NOT.test(clause)) return null;
  const drinks =
    /\b(\d+|an?|a couple(?: of)?) (?:more )?(?:drinks?|beers?|cocktails?|(?:glass(?:es)? of )?wines?|(?:shots? of )?(?:whiskey|tequila)|margaritas?|seltzers?)\b/.exec(
      clause
    );
  if (!drinks) return null;
  const count = /^an?$/.test(drinks[1])
    ? 1
    : drinks[1].startsWith("a couple")
      ? 2
      : Number(drinks[1]);
  return [{ kind: "alcohol", drinks: count }];
};

const readCaffeine: Reader = (clause) => {
  if (!/\b(?:caffeine|coffee|espresso|latte|energy drink)\b/.test(clause)) {
    return null;
  }
  if (NOT.test(clause)) return [{ kind: "caffeine", last: null, none: true }];
  const time = new RegExp(String.raw`\b(?:at|was|around)\s+${AT}${TIME}`).exec(
    clause
  );
  const last = time ? readTime(time[1], DRINKING_COFFEE) : null;
  return last === null ? null : [{ kind: "caffeine", last, none: false }];
};

const readWeight: Reader = (clause) => {
  const match =
    /\b(?:weigh(?:ed|ing)?(?: in)?|weight(?: is| was)?)\s+(?:myself\s+)?(?:at\s+)?(?:about\s+)?(\d{2,3}(?:\.\d+)?)\b/.exec(
      clause
    );
  const pounds = match ? Number(match[1]) : 0;
  return pounds >= 60 && pounds <= 600 ? [{ kind: "weight", pounds }] : null;
};

const readEnergy: Reader = (clause) => {
  if (!/\benergy\b/.test(clause) || /energy drink/.test(clause)) return null;
  const level: Energy | null =
    /\b(?:a (?:little|bit)(?: bit)?|slightly|kind of|kinda) (?:low|lower)\b|\blower than (?:usual|normal)\b/.test(
      clause
    )
      ? "bitLow"
      : /\bnot (?:very |that |so )?(?:low|high|great|good)\b/.test(clause)
        ? null
        : /\blow\b/.test(clause)
          ? "low"
          : /\b(?:high|great)\b/.test(clause)
            ? "high"
            : /\b(?:usual|normal|fine|okay|ok)\b/.test(clause)
              ? "usual"
              : null;
  return level ? [{ kind: "energy", level }] : null;
};

/** "At 6 pm". An hour that could be morning or evening is not guessed. */
function readStart(clause: string): number | null {
  const time = new RegExp(String.raw`\bat\s+${ABOUT}${TIME}`).exec(clause)?.[1];
  if (!time) return null;
  const sure = /[ap]\.?m|noon|midnight|^(?:12|[1-4])(?!\d)|^1[3-9]|^2\d/;
  return sure.test(time) ? readTime(time, () => "pm") : null;
}

const readMovement: Reader = (clause) => {
  if (NOT.test(clause)) return null;
  const minutes = readSpan(clause);
  const start = readStart(clause);
  const at = start === null ? {} : { at: start };
  if (/\b(?:walk|walked)\b/.test(clause)) {
    return [{ kind: "walk", minutes, ...at }];
  }
  const named = /\b(?:workout|lift) ([a-z])\b(?!')/.exec(clause);
  const name = named
    ? `Workout ${named[1].toUpperCase()}`
    : /\bhot yoga\b/.test(clause)
      ? "Hot yoga"
      : /\byoga\b/.test(clause)
        ? "Yoga"
        : /\bvolleyball\b/.test(clause)
          ? "Volleyball"
          : /\b(?:lifted|lifting|worked out|lift session|did (?:a|my) workout)\b/.test(
                clause
              )
            ? "Workout"
            : null;
  return name ? [{ kind: "workout", name, minutes, ...at }] : null;
};

const READERS: Reader[] = [
  readNap,
  readSleep,
  readAlcohol,
  readCaffeine,
  readWeight,
  readEnergy,
  readMovement,
];

/** Kinds that can happen more than once in a day. */
const REPEATS = new Set<SaidFact["kind"]>(["walk", "workout"]);

export function readSaid(text: string): Said {
  // A full stop inside "172.4" or "6 a.m." does not end a clause.
  const clauses = text
    .split(/[,;\n!?]+|\.(?=\s+[A-Z]|\s*$)|\b(?:and|but|then)\b(?! a half)/i)
    .map((clause) => clause.trim())
    .filter((clause) => /[\p{L}\p{N}]/u.test(clause));

  let facts: SaidFact[] = [];
  const rest: string[] = [];
  for (const clause of clauses) {
    const words = tidy(clause);
    let found: SaidFact[] | null = null;
    if (!NOT_YET.test(words)) {
      for (const read of READERS) {
        found = read(words);
        if (found) break;
      }
    }
    if (!found) {
      rest.push(clause);
      continue;
    }
    for (const fact of found) {
      if (!REPEATS.has(fact.kind)) {
        facts = facts.filter((earlier) => earlier.kind !== fact.kind);
      }
      facts.push(fact);
    }
  }
  return { facts, rest };
}
