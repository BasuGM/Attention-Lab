"use client";
import Link from "next/link";
import { prompts } from "./lab";
import { MapView } from "./visual";
import { sample, attention } from "../lib/math";
export function Collection() {
  return (
    <section>
      <h2>Try an experiment.</h2>
      <p>Simulation previews · Open a prompt, then analyze it locally.</p>
      <div className="gridCards">
        {prompts.slice(1).map((text, i) => (
          <Link href={"/heads?prompt=" + encodeURIComponent(text)} key={text}>
            <div className="preview">
              <MapView
                links={i % 2 === 1}
                a={
                  attention(
                    [sample[i % 3], sample[(i + 1) % 3], sample[2]],
                    i !== 2,
                  ).weights
                }
                causal={i !== 2}
              />
            </div>
            <h3>{["Pronouns", "Repetition", "Subject & verb", "Code"][i]} ↗</h3>
            <small>{text}</small>
          </Link>
        ))}
      </div>
    </section>
  );
}
