export type Matrix = number[][];
export function softmax(row: number[]) {
  const max = Math.max(...row);
  if (!Number.isFinite(max)) throw Error("No valid scores");
  const ex = row.map((x) => Math.exp(x - max)),
    sum = ex.reduce((a, b) => a + b);
  return ex.map((x) => x / sum);
}
export function attention([q, k, v]: Matrix[], causal = true) {
  if (
    !q?.length ||
    !k ||
    !v ||
    [q, k, v].some(
      (m) =>
        m.length !== q.length ||
        !m[0].length ||
        m.some((r) => r.length !== m[0].length || !r.every(Number.isFinite)),
    ) ||
    q[0].length !== k[0].length
  )
    throw Error("Invalid dimensions or values");
  const dots = q.map((r) =>
    k.map((s) => s.reduce((a, x, i) => a + x * r[i], 0)),
  );
  const scaled = dots.map((r) => r.map((x) => x / Math.sqrt(q[0].length)));
  const mask = scaled.map((r, i) =>
    r.map((x, j) => (causal && j > i ? -Infinity : 0)),
  );
  const weights = scaled.map((r, i) =>
    softmax(r.map((x, j) => x + mask[i][j])),
  );
  const output = weights.map((r) =>
    v[0].map((_, j) => r.reduce((a, x, i) => a + x * v[i][j], 0)),
  );
  return { dots, scaled, mask, weights, output };
}
export const sample = [
  [
    [1, 0],
    [0, 1],
    [1, 1],
    [2, 1],
  ],
  [
    [1, 1],
    [2, 0],
    [0, 2],
    [-1, 1],
  ],
  [
    [1, 2],
    [0, 1],
    [2, 0],
    [1, -1],
  ],
];
