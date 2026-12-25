import type { SleepRow } from "@daybreak/core";

export interface SleepPrintProps {
  title?: string;
  /** Lines that print before the sleep report. */
  sections?: { title: string; lines: string[] }[];
  /** False leaves the sleep report out. */
  sleep?: boolean;
  /** The dates covered, e.g. "Mon 11/16 to Sun 11/29". */
  range: string;
  lines: [string, string][];
  notes: string;
  rows: SleepRow[];
}

/** True where the Doctor View can be printed. Only the web can. */
export const canPrint = false;

export function printSleepLog() {}

/** The page that prints. It is built for the web. */
export function SleepPrint(_props: SleepPrintProps) {
  return null;
}
