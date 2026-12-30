import type { FlightClock, Place, SyncRow } from "@daybreak/core";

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

/** A Journey as it is saved. */
export function toJourney(saved: SyncRow): Journey {
  const row = saved as unknown as Row;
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
export function journeyColumns(journey: Partial<Journey>): SyncRow {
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
