import { useMemo } from "react";

import "./CafeScene.css";

import type { CafeSceneProps } from "./CafeScene";

/** Raindrops at fixed random spots, each falling at its own pace. */
function drops() {
  return Array.from({ length: 46 }, (_, index) => {
    const x = 40 + Math.random() * 300;
    const y = 60 + Math.random() * 300;
    return (
      <line
        key={index}
        x1={x}
        y1={y}
        x2={x}
        y2={y + 8 + Math.random() * 10}
        style={{
          animationDelay: `-${(Math.random() * 1.1).toFixed(2)}s`,
          animationDuration: `${(0.8 + Math.random() * 0.6).toFixed(2)}s`,
        }}
      />
    );
  });
}

/**
 * The coffee shop: a drawn room with a window onto a city at night, a desk,
 * a cup, a plant and a cat. The desk sits just above the strip, and the
 * floor carries on behind it.
 */
export function CafeScene({ rain, fire, paused, floor }: CafeSceneProps) {
  const rainfall = useMemo(drops, []);
  return (
    <div
      className={paused ? "cafe-scene cafe-paused" : "cafe-scene"}
      aria-hidden
    >
      <div className="cafe-floor" style={{ height: floor }} />
      <svg
        viewBox="0 0 375 528"
        preserveAspectRatio="xMidYMax meet"
        style={{ height: `calc(100% - ${floor}px)` }}
      >
        {/* The window and the city */}
        <rect x="40" y="110" width="230" height="250" rx="8" fill="#2a2350" />
        <clipPath id="cafe-pane">
          <rect x="48" y="118" width="214" height="234" rx="4" />
        </clipPath>
        <g clipPath="url(#cafe-pane)">
          <rect x="48" y="118" width="214" height="234" fill="#3a2f6b" />
          <circle cx="210" cy="170" r="26" fill="#ffd7a8" opacity="0.9" />
          <path
            d="M48 352 V290 h22 v-40 h26 v60 h18 v-84 h30 v70 h20 v-46 h28 v62 h22 v-30 h28 v80 Z"
            fill="#221b44"
          />
          <g fill="#ffcf8a">
            <rect className="cafe-blink" x="78" y="262" width="5" height="7" />
            <rect x="88" y="278" width="5" height="7" />
            <rect x="122" y="240" width="5" height="7" />
            <rect
              className="cafe-blink"
              style={{ animationDelay: "1.7s" }}
              x="132"
              y="262"
              width="5"
              height="7"
            />
            <rect x="172" y="268" width="5" height="7" />
            <rect x="216" y="286" width="5" height="7" />
            <rect
              className="cafe-blink"
              style={{ animationDelay: "2.6s" }}
              x="228"
              y="300"
              width="5"
              height="7"
            />
          </g>
          {rain ? (
            <g className="cafe-rain" transform="rotate(8 150 230)">
              {rainfall}
            </g>
          ) : null}
        </g>
        <line
          x1="155"
          y1="118"
          x2="155"
          y2="352"
          stroke="#2a2350"
          strokeWidth="6"
        />

        {/* The shelf and the plant */}
        <rect x="290" y="210" width="70" height="6" rx="3" fill="#4a3d7e" />
        <rect x="300" y="182" width="12" height="28" fill="#ff9aa2" />
        <rect x="314" y="176" width="10" height="34" fill="#8fd3c8" />
        <rect x="326" y="188" width="14" height="22" fill="#ffd166" />
        <g className="cafe-sway">
          <path d="M318 470 q-30 -50 -6 -96 q10 40 6 96 Z" fill="#5fb49c" />
          <path d="M322 470 q34 -40 18 -84 q-22 34 -18 84 Z" fill="#7cc9ad" />
        </g>
        <path d="M300 470 h44 l-6 44 h-32 Z" fill="#c9795b" />

        {/* The fire, behind the cat */}
        {fire ? (
          <g className="cafe-fire">
            <ellipse
              cx="46"
              cy="500"
              rx="60"
              ry="34"
              fill="#ff9a5c"
              opacity="0.12"
            />
            <path
              d="M22 514 q-10 -34 8 -58 q4 24 14 13 q-2 -24 10 -35 q6 33 16 48 q4 18 -4 32 Z"
              fill="#ff9a5c"
            />
          </g>
        ) : null}

        {/* The desk, carried past both edges of a wide screen */}
        <rect x="-2000" y="514" width="4375" height="14" fill="#6b4f8a" />

        {/* The laptop */}
        <rect x="118" y="430" width="120" height="78" rx="6" fill="#3d3470" />
        <rect
          x="126"
          y="438"
          width="104"
          height="62"
          rx="3"
          fill="#a9b8ff"
          opacity="0.85"
        />
        <rect x="104" y="508" width="148" height="7" rx="3" fill="#514592" />

        {/* The cup */}
        <g className="cafe-steam" transform="translate(276 470)">
          <path d="M-6 0 q-6 -9 0 -16 q6 -8 0 -16" />
          <path d="M6 0 q-6 -9 0 -16 q6 -8 0 -16" />
          <path d="M0 0 q-6 -9 0 -16 q6 -8 0 -16" />
        </g>
        <path
          d="M258 484 h36 v16 a14 14 0 0 1 -14 14 h-8 a14 14 0 0 1 -14 -14 Z"
          fill="#f6f1ea"
        />

        {/* The cat */}
        <path d="M30 514 q0 -34 28 -34 q26 0 26 34 Z" fill="#f2b880" />
        <path
          d="M36 486 l4 -14 l10 10 Z M70 482 l-2 -14 l-10 10 Z"
          fill="#f2b880"
        />
        <path
          className="cafe-tail"
          d="M84 510 q22 -4 20 -26"
          fill="none"
          stroke="#f2b880"
          strokeWidth="7"
          strokeLinecap="round"
        />

        {/* The lamp */}
        <line
          x1="338"
          y1="-2000"
          x2="338"
          y2="70"
          stroke="#4a3d7e"
          strokeWidth="3"
        />
        <g className="cafe-lamp">
          <path d="M318 96 h40 l-8 -26 h-24 Z" fill="#ffd7a8" />
          <ellipse
            cx="338"
            cy="100"
            rx="52"
            ry="22"
            fill="#ffd7a8"
            opacity="0.14"
          />
        </g>
      </svg>
    </div>
  );
}
