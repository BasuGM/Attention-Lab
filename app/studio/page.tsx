"use client";
import { useState } from "react";
import { attention, sample } from "../../lib/math";
import { Inspector, Table } from "../visual";
export default function Studio() {
  const [m, M] = useState(sample),
    [mask, C] = useState(true);
  const result = attention(m, mask);
  return (
    <>
      <h1>Attention studio.</h1>
      <p>
        Simulation · Edit Q, K and V between −10 and 10. Change V alone to move
        the output while keeping weights fixed.
      </p>
      <div className="row">
        {m.map((matrix, i) => (
          <section className="paper" key={i}>
            <h3>{["Queries", "Keys", "Values"][i]}</h3>
            {matrix.map((row, j) => (
              <div key={j}>
                {row.map((x, k) => (
                  <input
                    key={k}
                    aria-label={"QKV"[i] + (j + 1) + "," + (k + 1)}
                    type="number"
                    min="-10"
                    max="10"
                    step="any"
                    defaultValue={x}
                    onBlur={(e) => (e.target.value = String(x))}
                    onChange={(e) => {
                      const v = e.target.valueAsNumber;
                      if (Math.abs(v) <= 10) {
                        const copy = structuredClone(m);
                        copy[i][j][k] = v;
                        M(copy);
                      }
                    }}
                  />
                ))}
              </div>
            ))}
          </section>
        ))}
      </div>
      <label>
        <input type="checkbox" checked={mask} onChange={() => C(!mask)} />{" "}
        Causal mask
      </label>
      <div className="row">
        {Object.entries(result).map(([key, a], i) => (
          <div key={key}>
            <h3>{["QKᵀ", "÷ √2", "Add mask", "Softmax", "Output · AV"][i]}</h3>
            <Table a={a} />
          </div>
        ))}
      </div>
      <Inspector
        a={result.weights}
        names={["The", "cat", "sat", "."]}
        causal={mask}
      />
      <h2>Two toy heads</h2>
      <p>
        Head A uses your edits. Head B uses fixed, separate matrices (Q =
        original K, K = original V, V = original Q). Concatenate their output
        columns before any output projection.
      </p>
      <Table
        a={result.output.map((row, i) => [
          ...row,
          ...attention([sample[1], sample[2], sample[0]], mask).output[i],
        ])}
      />
    </>
  );
}
