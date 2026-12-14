import { z } from "zod";
const number = z.number(),
  int = number.int().nonnegative(),
  id = z.string().regex(/^[a-f0-9]{32}$/),
  unit = number.min(0).max(1.0001);
export const health = z
  .object({
    model: z.literal("distilbert/distilgpt2"),
    state: z.enum(["cold", "loading", "ready", "failed", "unsupported"]),
  })
  .passthrough();
export const analysis = health
  .omit({ state: true })
  .extend({
    id,
    text: z.string(),
    cached: z.boolean(),
    ms: number,
    layers: int.positive(),
    heads: int.positive(),
    width: int,
    tokens: z
      .array(z.object({ id: int, pos: int, raw: z.string() }))
      .min(1)
      .max(128),
    summary: z.array(
      z.array(
        z.object({
          scores: z.array(unit).length(4).nullable(),
          tags: z.array(z.string()),
        }),
      ),
    ),
  })
  .refine(
    (d) =>
      d.tokens.every((t, i) => t.pos === i) &&
      d.summary.length === d.layers &&
      d.summary.every((l) => l.length === d.heads),
  );
export const layer = z
  .object({
    id,
    layer: int,
    heads: z.array(z.array(z.array(unit).max(128)).min(1).max(128)).min(1),
  })
  .refine((d) =>
    d.heads.every((h) =>
      h.every(
        (r, i) =>
          r.length === h.length &&
          Math.abs(r.reduce((s, v) => s + v, 0) - 1) < 0.0001 &&
          r.slice(i + 1).every((v) => v < 0.0001),
      ),
    ),
  );
export type Analysis = z.infer<typeof analysis>;
