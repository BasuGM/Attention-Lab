import { Collection } from "./collection";
import Link from "next/link";
import { Inspector } from "./visual";
import { sample, attention } from "../lib/math";
export default function Home() {
  return (
    <>
      <h1>What does AI pay attention to?</h1>
      <p>Explore the connections inside transformers, one token at a time.</p>
      <div className="row">
        <Link className="primary" href="/heads">
          Explore attention
        </Link>
        <Link href="/studio">Understand the math ↗</Link>
      </div>
      <h3>Simulation · Four tokens, one toy head</h3>
      <Inspector
        a={attention(sample).weights}
        names={["The", "cat", "sat", "."]}
      />
      <Collection />
      <Link href="/learn">Learn how attention works →</Link>
    </>
  );
}
