import { deviceTimeZone } from "@daybreak/core";
import { useCallback, useEffect, useState } from "react";
import { Platform } from "react-native";

import { readJson, writeJson } from "./storage";
import { supabase } from "./supabase";

/** 9:00 pm, until another time is picked. */
const DEFAULT_MINUTES = 21 * 60;
/** The time zone this screen's reminder was last saved with. */
const ZONE_KEY = "daybreak.reminder.zone";
const TABLE = "evening_reminders";
const FUNCTION = "evening-reminder";

const canPush = () =>
  Platform.OS === "web" &&
  "serviceWorker" in navigator &&
  "PushManager" in window &&
  "Notification" in window;

/** An iPhone or iPad. An iPad says it is a Mac, but a Mac has no touch. */
const onAppleTouch = () =>
  Platform.OS === "web" &&
  (/iPhone|iPad/.test(navigator.userAgent) ||
    (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1));

async function subscription(): Promise<PushSubscription | null> {
  const worker = await navigator.serviceWorker.ready;
  return worker.pushManager.getSubscription();
}

/** The server's public key as bytes, which every browser accepts. */
function keyBytes(key: string): Uint8Array<ArrayBuffer> {
  const raw = atob(key.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (letter) => letter.charCodeAt(0));
}

/** Stops the reminder on this screen, for signing out. Never fails. */
export async function forgetReminder(): Promise<void> {
  if (!canPush()) return;
  try {
    // Only a screen that turned it on has a worker worth waiting for.
    if (!(await readJson<string>(ZONE_KEY))) return;
    const current = await subscription();
    if (current) {
      await supabase.from(TABLE).delete().eq("endpoint", current.endpoint);
      // Even if the row could not be deleted, nothing arrives after this.
      await current.unsubscribe();
    }
    await writeJson(ZONE_KEY, null);
  } catch (error) {
    console.warn("Could not stop the Evening Reminder", error);
  }
}

/** Keeps the reminder on local time after travelling to another time zone. */
export function useReminderZone(): void {
  useEffect(() => {
    if (!canPush()) return;
    const check = async () => {
      if (document.visibilityState !== "visible") return;
      const zone = deviceTimeZone();
      const saved = await readJson<string>(ZONE_KEY);
      if (!saved || saved === zone) return;
      const current = await subscription();
      if (!current) return;
      const { error } = await supabase
        .from(TABLE)
        .update({ time_zone: zone })
        .eq("endpoint", current.endpoint);
      if (!error) await writeJson(ZONE_KEY, zone);
    };
    void check();
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, []);
}

export interface Reminder {
  /**
   * Hidden while it is not known, or where notifications do not exist.
   * "homeScreen" is an iPhone that needs Daybreak on its Home Screen first.
   */
  state: "hidden" | "homeScreen" | "blocked" | "off" | "on";
  minutes: number;
  busy: boolean;
  problem: string | null;
  turnOn: () => Promise<void>;
  turnOff: () => Promise<void>;
  setMinutes: (minutes: number) => Promise<void>;
}

/** The Evening Reminder on this screen. */
export function useReminder(): Reminder {
  const [state, setState] = useState<Reminder["state"]>("hidden");
  const [minutes, setShown] = useState(DEFAULT_MINUTES);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (!canPush()) {
      if (onAppleTouch()) setState("homeScreen");
      return;
    }
    if (Notification.permission === "denied") {
      setState("blocked");
      return;
    }
    let cancelled = false;
    (async () => {
      const current = await subscription();
      if (!current) {
        if (!cancelled) setState("off");
        return;
      }
      const { data, error } = await supabase
        .from(TABLE)
        .select("minutes")
        .eq("endpoint", current.endpoint)
        .maybeSingle();
      // With no connection it is not known, so it stays hidden.
      if (cancelled || error) return;
      if (data) setShown(data.minutes);
      setState(data ? "on" : "off");
    })().catch((error) => console.warn("No Evening Reminder", error));
    return () => {
      cancelled = true;
    };
  }, []);

  const attempt = useCallback(
    async (work: () => Promise<void>, failed: string) => {
      setBusy(true);
      setProblem(null);
      try {
        await work();
      } catch (error) {
        console.warn(failed, error);
        setProblem(failed);
      }
      setBusy(false);
    },
    []
  );

  const turnOn = () =>
    attempt(async () => {
      // First, while this still counts as a tap. An iPhone asks only then.
      const answer = await Notification.requestPermission();
      if (answer !== "granted") {
        if (answer === "denied") setState("blocked");
        return;
      }
      const { data, error } = await supabase.functions.invoke(FUNCTION, {
        body: { action: "key" },
      });
      if (error) throw error;
      const worker = await navigator.serviceWorker.ready;
      // One left from before may have been made with another key.
      await (await worker.pushManager.getSubscription())?.unsubscribe();
      const made = await worker.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: keyBytes(data.key),
      });
      const { endpoint, keys } = made.toJSON();
      const zone = deviceTimeZone();
      const saved = await supabase.from(TABLE).upsert(
        {
          endpoint,
          p256dh: keys!.p256dh,
          auth: keys!.auth,
          minutes,
          time_zone: zone,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id,endpoint" }
      );
      if (saved.error) throw saved.error;
      await writeJson(ZONE_KEY, zone);
      setState("on");
      const hello = await supabase.functions.invoke(FUNCTION, {
        body: { action: "hello", endpoint },
      });
      if (hello.error) {
        setProblem("It is on, but a first notification could not be sent.");
      }
    }, "It could not be turned on. Check the connection and try again.");

  const turnOff = () =>
    attempt(async () => {
      const current = await subscription();
      if (current) {
        const { error } = await supabase
          .from(TABLE)
          .delete()
          .eq("endpoint", current.endpoint);
        if (error) throw error;
        await current.unsubscribe();
      }
      await writeJson(ZONE_KEY, null);
      setState("off");
    }, "It could not be turned off. Check the connection and try again.");

  const setMinutes = (next: number) =>
    attempt(async () => {
      const current = await subscription();
      if (!current) return setState("off");
      const { error } = await supabase
        .from(TABLE)
        .update({ minutes: next, updated_at: new Date().toISOString() })
        .eq("endpoint", current.endpoint);
      if (error) throw error;
      setShown(next);
    }, "The time could not be changed. Check the connection and try again.");

  return { state, minutes, busy, problem, turnOn, turnOff, setMinutes };
}
