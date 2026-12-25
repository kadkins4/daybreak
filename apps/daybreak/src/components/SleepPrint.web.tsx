import { createPortal } from "react-dom";

import type { SleepPrintProps } from "./SleepPrint";

export const canPrint = true;

export function printSleepLog() {
  window.print();
}

// The page lives straight under <body>, outside the app, so the app's
// fixed-height scrolling boxes cannot clip it. On screen it is hidden. In
// print it is the only thing shown, black on white.
const CSS = `
.sleep-print { display: none; }
@media print {
  @page { size: landscape; margin: 12mm; }
  html, body {
    height: auto !important;
    overflow: visible !important;
    background: #fff !important;
  }
  body > *:not(.sleep-print) { display: none !important; }
  .sleep-print {
    display: block;
    color: #000;
    font: 10pt/1.35 Inter_400Regular, -apple-system, Helvetica, Arial, sans-serif;
  }
  .sleep-print h1 { font-size: 16pt; margin: 0 0 2pt; }
  .sleep-print h2 { font-size: 11pt; margin: 12pt 0 4pt; }
  .sleep-print p { margin: 0; }
  .sleep-print ul { margin: 0; padding-left: 14pt; }
  .sleep-print .muted { color: #444; }
  .sleep-print .numbers td { padding: 1pt 12pt 1pt 0; border: 0; }
  .sleep-print .notes { white-space: pre-wrap; }
  .sleep-print table { border-collapse: collapse; }
  .sleep-print .nights { width: 100%; font-size: 8.5pt; }
  .sleep-print .nights th, .sleep-print .nights td {
    border: 0.5pt solid #777;
    padding: 3pt 4pt;
    text-align: left;
    vertical-align: top;
  }
  .sleep-print .nights th { background: #eee; }
  .sleep-print tr { break-inside: avoid; }
}
`;

const COLUMNS = [
  ["night", "Night"],
  ["lightsOut", "Lights out"],
  ["wake", "Woke up"],
  ["inBed", "Hours in bed"],
  ["hours", "Hours asleep"],
  ["duringNight", "Sleep paralysis or intense dream"],
  ["dreams", "Dreams"],
  ["nightWakings", "Night wakings"],
  ["wakeState", "Wake-up state"],
  ["energy", "Afternoon energy"],
  ["nap", "Nap"],
  ["caffeine", "Last caffeine"],
  ["alcohol", "Alcohol"],
  ["windDown", "Wind-down"],
  ["supplements", "Supplements"],
  ["dayNote", "About the day"],
  ["note", "Note"],
] as const;

export function SleepPrint({
  title = "Sleep log",
  sections = [],
  sleep = true,
  range,
  lines,
  notes,
  rows,
}: SleepPrintProps) {
  return createPortal(
    <div className="sleep-print">
      <style>{CSS}</style>
      <h1>{title}</h1>
      {sections.map((section) => (
        <section key={section.title}>
          <h2>{section.title}</h2>
          <ul>
            {section.lines.map((line, index) => (
              <li key={index}>{line}</li>
            ))}
          </ul>
        </section>
      ))}
      {sleep ? (
        <>
          {sections.length > 0 ? <h2>Sleep</h2> : null}
          <p className="muted">
            {range}. Each row is one night, from the evening into the morning.
            Hours asleep is hours in bed less the estimated time awake, where
            there is one. Blank cells were not recorded.
          </p>
          <h2>Summary</h2>
          <table className="numbers">
            <tbody>
              {lines.map(([name, value]) => (
                <tr key={name}>
                  <td>{name}</td>
                  <td>
                    <strong>{value}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {notes.trim() ? (
            <>
              <h2>Notes for the appointment</h2>
              <p className="notes">{notes.trim()}</p>
            </>
          ) : null}
          <h2>Nights</h2>
          <table className="nights">
            <thead>
              <tr>
                {COLUMNS.map(([key, title]) => (
                  <th key={key}>{title}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.night}>
                  {COLUMNS.map(([key]) => (
                    <td key={key}>{row[key]}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : null}
    </div>,
    document.body
  );
}
