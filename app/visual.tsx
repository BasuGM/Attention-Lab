"use client";
import { useEffect, useRef, useState } from "react";
import { Matrix } from "../lib/math";
export const modes = ["Heatmap", "Connections", "Numbers"];
export function Pills({
  items,
  value,
  set,
  label,
}: {
  items: string[];
  value: string;
  set: (v: string) => void;
  label: string;
}) {
  return (
    <div className="row pills" role="group" aria-label={label}>
      {items.map((x) => (
        <button key={x} aria-pressed={x === value} onClick={() => set(x)}>
          {x}
        </button>
      ))}
    </div>
  );
}
export function MapView({
  a,
  links = false,
  q,
  select,
  cut = 0,
  causal = true,
}: {
  a: Matrix;
  links?: boolean;
  q?: number;
  select?: (i: number, j: number) => void;
  cut?: number;
  causal?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null),
    n = a.length;
  useEffect(() => {
    function paint() {
      const canvas = ref.current!,
        c = canvas.getContext("2d")!,
        s = 720 / n;
      c.clearRect(0, 0, 720, 720);
      if (links) return;
      const style = getComputedStyle(canvas);
      a.forEach((r, i) =>
        r.forEach((x, j) => {
          const masked = causal && j > i;
          c.fillStyle = style.getPropertyValue(masked ? "--mask" : "--low");
          c.fillRect(j * s, i * s, s, s);
          if (masked) {
            c.strokeStyle = style.getPropertyValue("--line");
            c.beginPath();
            c.moveTo(j * s, (i + 1) * s);
            c.lineTo((j + 1) * s, i * s);
            c.stroke();
          } else {
            c.fillStyle = style.getPropertyValue("--ink");
            c.globalAlpha = x;
            c.fillRect(j * s, i * s, s, s);
            c.globalAlpha = 1;
          }
          c.strokeStyle = style.getPropertyValue("--paper");
          c.lineWidth = n < 40 ? 3 : 0.4;
          c.strokeRect(j * s, i * s, s, s);
        }),
      );
      if (q !== undefined) {
        c.strokeStyle = style.getPropertyValue("--fg");
        c.lineWidth = 3;
        c.strokeRect(2, q * s + 1, 716, s - 2);
      }
    }
    paint();
    const obs = new MutationObserver(paint);
    obs.observe(document.documentElement, { attributes: true });
    return () => obs.disconnect();
  }, [a, n, q, causal, links]);
  const y = (i: number) => 10 + (380 * (i + 0.5)) / n;
  return (
    <>
      <canvas
        hidden={links}
        ref={ref}
        width="720"
        height="720"
        aria-label="Attention from rows to columns"
        onClick={(e) => {
          const b = e.currentTarget.getBoundingClientRect();
          select?.(
            Math.floor((e.clientY - b.top) * n),
            Math.floor((e.clientX - b.left) * n),
          );
        }}
      />
      {links && (
        <svg
          viewBox="0 0 400 400"
          aria-label="Query positions left to keys right"
        >
          {a.map((r, i) => (
            <g key={i}>
              {r.map(
                (v, j) =>
                  v > 0 &&
                  (q === undefined
                    ? j === r.indexOf(Math.max(...r))
                    : i === q && v >= cut) && (
                    <path
                      key={j}
                      d={`M40 ${y(i)} C190 ${y(i)},210 ${y(j)},360 ${y(j)}`}
                      stroke="var(--ink)"
                      opacity={0.25 + 0.75 * v}
                      strokeWidth={1 + v * 14}
                      fill="none"
                    />
                  ),
              )}
              {[35, 365].map((x) => (
                <circle
                  key={x}
                  cx={x}
                  cy={y(i)}
                  r={Math.min(7, 140 / n)}
                  fill="var(--ink)"
                />
              ))}
              {n <= 24 && (
                <text y={y(i) + 4} fill="currentColor" fontSize="12">
                  <tspan x="3">{i + 1}</tspan>
                  <tspan x="378">{i + 1}</tspan>
                </text>
              )}
            </g>
          ))}
        </svg>
      )}
    </>
  );
}
export function Table({
  a,
  select,
  causal = false,
}: {
  a: Matrix;
  select?: (i: number, j: number) => void;
  causal?: boolean;
}) {
  return (
    <div className="scroll">
      <table>
        <tbody>
          {a.map((r, i) => (
            <tr key={i}>
              {r.map((v, j) => (
                <td key={j}>
                  {select ? (
                    <button
                      aria-label={`Query ${i + 1} key ${j + 1} ${causal && j > i ? "masked" : v}`}
                      onClick={() => select(i, j)}
                    >
                      {causal && j > i ? "—" : v.toFixed(4)}
                    </button>
                  ) : v === -Infinity ? (
                    "−∞"
                  ) : (
                    +v.toFixed(4)
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function Inspector({
  a,
  names,
  causal = true,
}: {
  a: Matrix;
  names: string[];
  causal?: boolean;
}) {
  const [mode, set] = useState(modes[0]),
    [q, Q] = useState(a.length - 1),
    [k, K] = useState(0),
    [cut, C] = useState(0);
  function select(i: number, j: number) {
    Q(i);
    K(j);
  }
  return (
    <section className="paper">
      <Pills items={modes} value={mode} set={set} label="Visualization" />
      <div className="split">
        <div>
          {mode === "Numbers" ? (
            <Table a={a} causal={causal} select={select} />
          ) : (
            <MapView
              a={a}
              links={mode === "Connections"}
              {...{ select, q, cut, causal }}
            />
          )}
          <small>
            Query ↓ · Key →　0 <i /> 1 {causal && "　╱ Masked"}
          </small>
          {mode === "Connections" && (
            <label>
              Hide links below {cut}{" "}
              <input
                type="range"
                min="0"
                max="1"
                step=".01"
                value={cut}
                onChange={(e) => C(+e.target.value)}
              />{" "}
              Weights stay unchanged.
            </label>
          )}
        </div>
        <div>
          <h3>Select a query</h3>
          <div className="row scroll">
            {names.map((x, i) => (
              <button key={i} aria-pressed={q === i} onClick={() => Q(i)}>
                {i + 1} {x}
              </button>
            ))}
          </div>
          <h2 aria-live="polite">
            {q + 1} → {k + 1} ·{" "}
            {causal && k > q ? "Masked" : a[q][k].toPrecision(7)}
          </h2>
          <div className="scroll">
            {a[q].map((x, j) => (
              <button
                className="weight"
                aria-pressed={k === j}
                key={j}
                onClick={() => K(j)}
              >
                {j + 1} {names[j]}
                <meter min={0} max={1} value={x} />
                {causal && j > q ? "Masked" : x.toFixed(5)}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
