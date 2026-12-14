"use client";
import Link from "next/link";
import { Inspector } from "../visual";
import { sample, attention } from "../../lib/math";
import { useState } from "react";
const lessons = [
  [
    "Tokens & positions",
    "A token may be part of a word. Position distinguishes repeated pieces. DistilGPT2 learns position embeddings.",
    "Input vectors combine token and position embeddings. This toy starts with explicit projected vectors.",
  ],
  [
    "Queries, keys & values",
    "A query looks for matches among keys. Values supply the information to mix.",
    "Each row holds a vector. Queries and keys share a width; values can have another width.",
  ],
  [
    "Score & scale",
    "Aligned vectors tend to score higher. Scaling keeps wide vectors from dominating simply because of their width.",
    "Sᵢⱼ = qᵢ · kⱼ / √dₖ",
  ],
  [
    "Softmax",
    "Turn scores into positive weights that sum to one across available keys.",
    "Subtract the largest valid score, exponentiate and divide by the sum of exponentials.",
  ],
  [
    "Causal masking",
    "A query can see itself and earlier tokens. Select the first query below.",
    "Exclude j > i before normalizing. The first weight is forced to 1.",
  ],
  [
    "Mix values",
    "Weights tell us how much of each value vector enters the output.",
    "Oᵢ = Σⱼ Aᵢⱼ Vⱼ",
  ],
  [
    "Multiple heads",
    "Different projections create different mixtures. Join their outputs side by side.",
    "Concatenate head outputs, then apply a learned output projection.",
  ],
  [
    "Interpret carefully",
    "A strong connection alone cannot tell us why a model made a prediction.",
    "Even a large weight can multiply a small value. Other layers and residual paths also affect outputs.",
  ],
];
export default function Learn() {
  const [i, I] = useState(0),
    [answer, set] = useState("");
  return (
    <>
      <h1>From tokens to connections.</h1>
      <div className="row">
        {lessons.map(([title], j) => (
          <button key={j} aria-pressed={j === i} onClick={() => I(j)}>
            {title}
          </button>
        ))}
      </div>
      <h2>{lessons[i][0]}</h2>
      <p>{lessons[i][1]}</p>
      <details>
        <summary>Look inside the math</summary>
        {lessons[i][2]}
      </details>
      <h3>Simulation · Try a different query</h3>
      <Inspector
        a={attention(sample).weights}
        names={["The", "cat", "sat", "."]}
      />
      <h2>Quick checks</h2>
      {[
        "Can query 1 attend to key 2 here?",
        "Does editing only V change the weights?",
        "Does each row sum to one?",
      ].map((x, j) => (
        <div className="row" key={j}>
          {x}
          {["Yes", "No"].map((v, k) => (
            <button
              key={v}
              onClick={() =>
                set(x + ((j === 2) === (k === 0) ? " Correct." : " Try again."))
              }
            >
              {v}
            </button>
          ))}
        </div>
      ))}
      <p role="status">{answer}</p>
      <Link href="/studio">Edit the vectors →</Link>　
      <Link href="/heads">Try real attention →</Link>
    </>
  );
}
