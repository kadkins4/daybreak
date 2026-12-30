import AsyncStorage from "@react-native-async-storage/async-storage";

/** Read a saved JSON value, or null when there is none or it cannot be read. */
export async function readJson<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

/** Set by signing out, so a save still on its way cannot bring data back. */
let closed = false;

export async function writeJson(key: string, value: unknown): Promise<void> {
  if (closed) return;
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be full or blocked. Daybreak still works without it.
  }
}

/** Choices about this screen, not about anyone's days. */
const SCREEN_CHOICES = [
  "daybreak.settings",
  "daybreak.journey.muted",
  "daybreak.journey.cafeLayers",
];

/** Removes everything saved here about the person signing out. */
export async function clearSaved(): Promise<void> {
  closed = true;
  const keys = await AsyncStorage.getAllKeys();
  await AsyncStorage.multiRemove(
    keys.filter(
      (key) => key.startsWith("daybreak.") && !SCREEN_CHOICES.includes(key)
    )
  );
}

/** Lets this screen save again, once someone signs in. */
export function openSaved(): void {
  closed = false;
}

/** How many changes on this screen have not reached the backend. */
export async function countUnsent(userId: string): Promise<number> {
  const keys = (await AsyncStorage.getAllKeys()).filter((key) =>
    key.endsWith(`outbox.${userId}`)
  );
  const counts = await Promise.all(
    keys.map(async (key) => {
      const outbox = await readJson<Record<string, unknown>>(key);
      if (!outbox) return 0;
      if (Array.isArray(outbox)) return outbox.length;
      if (!key.includes(".sleep.")) return Object.keys(outbox).length;
      return (
        Object.keys(outbox.entries ?? {}).length +
        Object.keys(outbox.days ?? {}).length +
        (outbox.notes === undefined ? 0 : 1)
      );
    })
  );
  return counts.reduce((total, count) => total + count, 0);
}
