import { it, expect } from "vitest";
import { attention, softmax, sample } from "../lib/math";
it("stable and causal", () => {
  expect(softmax([1e6, 1e6, -Infinity])).toEqual([0.5, 0.5, 0]);
  expect(() => softmax([-Infinity])).toThrow();
  expect(() => attention([[[1]], [[2, 3]], [[0]]])).toThrow();
  const { weights, output } = attention(sample);
  expect(output[0]).toEqual([1, 2]);
  weights.forEach((r, i) => {
    expect(r.reduce((a, b) => a + b)).toBeCloseTo(1);
    expect(r.slice(i + 1).every((x) => !x)).toBe(true);
  });
  expect(attention(sample, false).weights[0][1]).toBeGreaterThan(0);
});
import { layer } from "../lib/schema";
it("rejects malformed, noncausal and unnormalized layers", () => {
  const check = (heads: number[][][]) =>
    layer.safeParse({ id: "1".repeat(32), layer: 0, heads }).success;
  expect(
    check([
      [
        [1, 0],
        [0.1, 0.9],
      ],
    ]),
  ).toBe(true);
  expect(
    check([
      [
        [0.5, 0.5],
        [0.1, 0.9],
      ],
    ]),
  ).toBe(false);
  expect(check([[[0.9]]])).toBe(false);
  expect(check([[[1, 0]]])).toBe(false);
});
it("keeps weights independent of values", () => {
  const changed = attention([sample[0], sample[1], sample[2].map(() => [7])]);
  expect(changed.weights).toEqual(attention(sample).weights);
  changed.output.forEach((r) => expect(r[0]).toBeCloseTo(7));
});
