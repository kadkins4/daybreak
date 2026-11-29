/**
 * Changes made without a connection, kept in the order they were made so
 * they can be sent later and laid back over whatever the server says.
 */
export type QueuedChange<T extends { status: string }> =
  | { kind: "add"; item: T }
  | {
      kind: "change";
      id: string;
      patch: Partial<T>;
      /** The change only counts while the item is in one of these. */
      onlyWhile: T["status"][];
    };

/**
 * A list with the queued changes applied on top, in order. Safe to run on a
 * list that already has some of them: an add that is there is skipped, and
 * a change whose status has moved on does nothing.
 */
export function replay<T extends { id: string; status: string }>(
  list: readonly T[],
  queue: readonly QueuedChange<T>[]
): T[] {
  let next = [...list];
  for (const change of queue) {
    if (change.kind === "add") {
      if (!next.some((item) => item.id === change.item.id)) {
        next = [change.item, ...next];
      }
      continue;
    }
    next = next.map((item) =>
      item.id === change.id && change.onlyWhile.includes(item.status)
        ? { ...item, ...change.patch }
        : item
    );
  }
  return next;
}

/**
 * True when the server understood a change and said no, so sending it again
 * can never work. Anything else (no connection, a timeout, an expired
 * sign-in) is worth another try.
 */
export function wasRefused(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  // Postgres codes: 22 bad value, 23 broken rule, 42 not allowed.
  return typeof code === "string" && /^(22|23|42)[0-9A-Z]{3}$/.test(code);
}
