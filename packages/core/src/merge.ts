/**
 * Putting two screens' changes to the same thing together. `base` is what
 * both started from, `ours` is this screen's version and `theirs` is what
 * the backend holds now.
 */

type Fields = Record<string, unknown>;

/** True for equal values, whatever order their fields are in. */
export const sameValue = (a: unknown, b: unknown) => stable(a) === stable(b);

/** JSON with its keys in order, since the database does not keep theirs. */
function stable(value: unknown): string {
  return (
    JSON.stringify(value, (_, item) =>
      isFields(item)
        ? Object.fromEntries(
            Object.entries(item).sort(([a], [b]) => (a < b ? -1 : 1))
          )
        : item
    ) ?? ""
  );
}

function isFields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** What tells one item of a list from another, or null when nothing does. */
function nameOf(item: unknown): string | null {
  // A weekday, or a reason for waking.
  if (typeof item === "string" || typeof item === "number") return `${item}`;
  if (!isFields(item)) return null;
  // A walk or workout. One made from a Workout goes by its session, and one
  // saved before they had ids goes by everything in it.
  if ("kind" in item && "length" in item) {
    const session = item.session as { id?: string } | undefined;
    return session?.id ?? (item.id as string | undefined) ?? stable(item);
  }
  // An id, a meal's slot or a supplement's name.
  const name = item.id ?? item.slot ?? item.name;
  return typeof name === "string" ? name : null;
}

/** A list by name, or null when an item has none. Repeats are numbered. */
function byName(list: readonly unknown[]): Map<string, unknown> | null {
  const items = new Map<string, unknown>();
  for (const item of list) {
    const name = nameOf(item);
    if (name === null) return null;
    let key = name;
    for (let count = 2; items.has(key); count += 1) key = `${name} #${count}`;
    items.set(key, item);
  }
  return items;
}

function mergeLists(
  base: readonly unknown[],
  ours: readonly unknown[],
  theirs: readonly unknown[]
): unknown[] {
  const [was, mine, held] = [base, ours, theirs].map(byName);
  if (!was || !mine || !held) {
    // Places rather than items, such as an exercise's sets.
    return ours.length === theirs.length
      ? ours.map((item, at) => mergeChanges(base[at], item, theirs[at]))
      : [...ours];
  }
  const merged: unknown[] = [];
  for (const name of new Set([...held.keys(), ...mine.keys()])) {
    if (mine.has(name) && held.has(name)) {
      merged.push(mergeChanges(was.get(name), mine.get(name), held.get(name)));
      continue;
    }
    // On one side only. It was removed on the other, unless it is new or
    // was changed since: then it is kept, so nothing entered is lost.
    const item = mine.has(name) ? mine.get(name) : held.get(name);
    if (!was.has(name) || !sameValue(was.get(name), item)) merged.push(item);
  }
  return merged;
}

/**
 * One value with both screens' changes in it. Where both changed the same
 * answer, this screen's wins.
 */
export function mergeChanges<T>(base: unknown, ours: T, theirs: unknown): T {
  if (sameValue(ours, theirs) || sameValue(theirs, base)) return ours;
  if (sameValue(ours, base)) return theirs as T;
  if (Array.isArray(ours) && Array.isArray(theirs)) {
    return mergeLists(Array.isArray(base) ? base : [], ours, theirs) as T;
  }
  if (isFields(ours) && isFields(theirs)) {
    const was = isFields(base) ? base : {};
    const merged: Fields = {};
    for (const field of new Set([
      ...Object.keys(theirs),
      ...Object.keys(ours),
    ])) {
      const value = mergeChanges(was[field], ours[field], theirs[field]);
      if (value !== undefined) merged[field] = value;
    }
    return merged as T;
  }
  return ours;
}
