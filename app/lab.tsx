"use client";
import { useState, useEffect, useRef } from "react";
import { Analysis, analysis, layer } from "../lib/schema";
import { Matrix } from "../lib/math";
import { Inspector, MapView, Pills, modes } from "./visual";
import { useRouter } from "next/navigation";
export const prompts = [
  "The cat sat on the mat.",
  "Alice gave Bob a book because she trusted him.",
  "Red blue red blue red.",
  "The dog that chased the cat was tired.",
  "function add(a, b) { return a + b; }",
];
const cats = [
  "All patterns",
  "Diagonal",
  "Previous token",
  "First token",
  "Distributed",
  "Other",
  "Saved",
];
const memory = new Map<string, Matrix[]>();
let current: Analysis | undefined;
let prefs = {
  l: 0,
  h: 0,
  cat: cats[0],
  sort: "Head number",
  mode: modes[0],
  filter: 0,
  entropy: 0,
  limit: 8,
};
function remember(next: typeof prefs) {
  prefs = next;
  return next;
}
function rememberAnalysis(data: unknown) {
  current = analysis.parse(data);
  return current;
}
function menu(
  label: string,
  items: string[],
  value: number,
  set: (x: number) => void,
) {
  return (
    <label>
      {label}{" "}
      <select value={value} onChange={(e) => set(+e.target.value)}>
        {items.map((x, i) => (
          <option key={i} value={i}>
            {x}
          </option>
        ))}
      </select>
    </label>
  );
}
const nums = (n: number) => Array.from({ length: n }, (_, i) => String(i + 1));
export default function Lab({ gallery = false }: { gallery?: boolean }) {
  const router = useRouter();
  type Save = {
    revision?: string;
    text: string;
    l: number;
    h: number;
    mode: string;
    model: string;
  };
  const [saved, S] = useState<Save[]>([]);
  const [average, avg] = useState(false);
  useEffect(() => {
    queueMicrotask(() => {
      try {
        const value = JSON.parse(localStorage.getItem("discoveries") || "[]");
        if (Array.isArray(value))
          S(
            value.filter(
              (x) =>
                typeof x?.text === "string" &&
                Number.isInteger(x.l) &&
                Number.isInteger(x.h) &&
                x.l >= 0 &&
                x.h >= 0 &&
                x.model === "distilbert/distilgpt2" &&
                modes.includes(x.mode),
            ),
          );
      } catch {}
    });
  }, []);
  function heart(item: Save) {
    const match = (x: Save) =>
      x.text === item.text &&
      x.l === item.l &&
      x.h === item.h &&
      x.model === item.model;
    const on = saved.some(match);
    return (
      <button
        aria-label={on ? "Remove discovery" : "Save this discovery"}
        aria-pressed={on}
        onClick={() => {
          const v = on
            ? saved.filter((x) => !match(x))
            : [item, ...saved].slice(0, 50);
          try {
            localStorage.setItem("discoveries", JSON.stringify(v));
            S(v);
          } catch {
            E("Storage unavailable");
          }
        }}
      >
        {on ? "♥" : "♡"}
      </button>
    );
  }
  const [d, D] = useState<Analysis>(),
    [text, T] = useState(prompts[0]),
    [p, P] = useState(prefs),
    [a, A] = useState<Matrix[]>(),
    [error, E] = useState(""),
    [busy, B] = useState(false),
    [retry, R] = useState(0);
  const request = useRef<AbortController | null>(null);
  function change(x: Partial<typeof prefs>) {
    P(remember({ ...p, limit: 8, ...x }));
  }
  useEffect(() => {
    queueMicrotask(() => {
      D(current);
      T(
        new URLSearchParams(location.search).get("prompt") ??
          current?.text ??
          prompts[0],
      );
      P(prefs);
    });
    return () => request.current?.abort();
  }, []);
  async function run(item?: Save) {
    const input = item?.text ?? text;
    T(input);
    avg(false);
    request.current?.abort();
    const c = (request.current = new AbortController());
    B(true);
    E("");
    try {
      const r = await fetch("/api/analyze", {
        method: "POST",
        body: JSON.stringify({ text: input }),
        headers: { "Content-Type": "application/json" },
        signal: c.signal,
      });
      const data = await r.json();
      if (c.signal.aborted) return;
      if (!r.ok) throw Error(data.code);
      const result = rememberAnalysis(data);
      A(undefined);
      D(result);
      change({
        l: item && item.l < result.layers ? item.l : 0,
        h: item && item.h < result.heads ? item.h : 0,
        mode: item?.mode ?? mode,
        filter: 0,
        entropy: 0,
        cat: cats[0],
      });
      if (item) router.push("/explore");
      R((x) => x + 1);
    } catch (e) {
      if (!c.signal.aborted)
        E(e instanceof Error ? e.message : "Network error");
    } finally {
      if (!c.signal.aborted) B(false);
    }
  }
  const { l, h, mode, cat, sort, filter } = p;
  useEffect(() => {
    if (!d) return;
    const key = d.id + "/layers/" + l;
    const c = new AbortController();
    const cached = memory.get(key);
    if (cached)
      queueMicrotask(() => {
        if (!c.signal.aborted) A(cached);
      });
    if (!cached)
      fetch("/api/analyses/" + key, { signal: c.signal })
        .then((r) => r.json())
        .then((data) => {
          if (c.signal.aborted) return;
          if (data.code) throw Error(data.code);
          const result = layer.parse(data);
          if (
            result.id !== d.id ||
            result.layer !== l ||
            result.heads.length !== d.heads ||
            result.heads.some((x) => x.length !== d.tokens.length)
          )
            throw Error("INVALID_UPSTREAM");
          memory.set(key, result.heads);
          if (memory.size > 3) memory.delete(memory.keys().next().value!);
          A(result.heads);
        })
        .catch((e) => {
          if (!c.signal.aborted) E(e.message);
        });
    return () => c.abort();
  }, [d, l, retry]);
  const list = (d?.summary[l] ?? [])
    .map((s, i) => ({ ...s, i }))
    .filter(
      (s) =>
        (!p.entropy ||
          (s.scores &&
            Math.min(2, Math.floor(s.scores[3] * 3)) === p.entropy - 1)) &&
        (!filter || filter === s.i + 1) &&
        (cat === cats[0] || s.tags.includes(cat)),
    )
    .sort((x, y) => {
      const j = sort === "Entropy" ? 3 : cats.indexOf(sort) - 1;
      return (y.scores?.[j] ?? 0) - (x.scores?.[j] ?? 0);
    });
  return (
    <>
      <div className="intro">
        <div>
          <h1>
            {gallery ? "Discover attention patterns." : "Take a closer look."}
          </h1>
          <p>
            {gallery
              ? "Different heads. Different connections."
              : "Inspect one attention head, query by query."}
          </p>
        </div>
        {!gallery && (
          <button onClick={() => router.push("/heads")}>← Discover</button>
        )}
      </div>
      <div className="prompt">
        {menu(
          "Experiment",
          [
            ...prompts.map(
              (_, i) =>
                [
                  "Simple sentence",
                  "Pronouns",
                  "Repetition",
                  "Subject & verb",
                  "Code",
                ][i],
            ),
            "Custom",
          ],
          prompts.includes(text) ? prompts.indexOf(text) : 5,
          (i) => T(prompts[i] ?? ""),
        )}
        <textarea
          aria-label="Input text"
          rows={1}
          value={text}
          onChange={(e) => T(e.target.value)}
        />
        <button
          className="primary"
          disabled={busy || !text}
          onClick={() => run()}
        >
          {busy ? "Analyzing…" : "Analyze ↗"}
        </button>
      </div>
      {d && d.text !== text && (
        <p>
          Draft changed. Showing results for <code>{d.text}</code>
        </p>
      )}
      {error && (
        <p role="alert">
          {error} ·{" "}
          {error === "INPUT_TOO_LONG"
            ? "Shorten to 128 tokens and 8 KiB."
            : "Check the local server and model files, then analyze again."}
        </p>
      )}
      {gallery && (
        <Pills
          items={cats}
          value={cat}
          set={(cat) => change({ cat })}
          label="Patterns"
        />
      )}
      {gallery && cat === "Saved" ? (
        <section>
          <h2>Saved discoveries</h2>
          <p>Local bookmarks · Reopen to check the cache or analyze again.</p>
          {!saved.length && "Save a head with its heart to see it here."}
          {saved.map((x, i) => (
            <div className="row paper" key={i}>
              {heart(x)}
              <span>
                {x.text} · Layer {x.l + 1} / Head {x.h + 1}
              </span>
              <button disabled={busy} onClick={() => run(x)}>
                Reopen ↗
              </button>
            </div>
          ))}
        </section>
      ) : (
        <>
          <div className="row tools">
            {menu("Layer", d ? nums(d.layers) : ["—"], l, (l) => {
              A(undefined);
              E("");
              change({ l });
            })}
            {gallery ? (
              <>
                {menu(
                  "Head",
                  ["All", ...nums(d?.heads ?? 0)],
                  filter,
                  (filter) => change({ filter }),
                )}
                {menu(
                  "Entropy",
                  ["Any", "Low < ⅓", "Mid", "High ≥ ⅔"],
                  p.entropy,
                  (entropy) => change({ entropy }),
                )}
                {menu(
                  "Sort",
                  ["Head number", ...cats.slice(1, 4), "Entropy"],
                  ["Head number", ...cats.slice(1, 4), "Entropy"].indexOf(sort),
                  (i) =>
                    change({
                      sort: ["Head number", ...cats.slice(1, 4), "Entropy"][i],
                    }),
                )}
                <div className="push">
                  <Pills
                    items={modes.slice(0, 2)}
                    value={mode}
                    set={(mode) => change({ mode })}
                    label="Preview"
                  />
                </div>
              </>
            ) : (
              menu("Head", d ? nums(d.heads) : ["—"], h, (h) => {
                avg(false);
                change({ h });
              })
            )}
          </div>
          {d ? (
            <>
              <small>
                Measured · DistilGPT2 / Layer {l + 1} ·{" "}
                {gallery ? list.length + " results · " : ""}
                {d.tokens.length} tokens · {d.layers} layers × {d.heads} heads ·
                width {d.width} · {d.ms.toFixed(1)} ms{" "}
                {d.cached ? "(cached)" : ""}
              </small>
              {!a ? (
                !error && <p>Loading layer…</p>
              ) : gallery ? (
                <>
                  <details>
                    <summary>
                      How patterns are measured ·{" "}
                      {mode === "Connections"
                        ? "Strongest link per query"
                        : "0 to 1 · slashes mark masked cells"}
                    </summary>
                    Excluding query 1, we average self, previous and first
                    weights separately (≥ 50%). At query 2 the latter two
                    coincide. Distributed means average entropy divided per row
                    by ln(valid keys) ≥ 75%. Labels can overlap. Other means
                    none match. One token has no scores.
                  </details>
                  <div className="gridCards">
                    {list.slice(0, p.limit).map(({ i, tags, scores }) => (
                      <article key={i}>
                        <button
                          className="preview"
                          onClick={() => {
                            change({ h: i });
                            router.push("/explore");
                          }}
                          aria-label={"Inspect head " + (i + 1)}
                        >
                          <MapView a={a[i]} links={mode === modes[1]} />
                        </button>
                        <div className="row">
                          <h3>
                            Head {i + 1}　
                            <small>{tags.join(" · ") || "Unavailable"}</small>
                          </h3>
                          <div className="push">
                            {heart({
                              revision:
                                "2290a62682d06624634c1f46a6ad5be0f47f38aa",
                              text: d.text,
                              model: d.model,
                              l,
                              h: i,
                              mode,
                            })}
                          </div>
                        </div>
                        <small>
                          {scores
                            ?.map(
                              (v, j) =>
                                ["Self", "Prev", "First", "H"][j] +
                                " " +
                                Math.round(v * 100) +
                                "%",
                            )
                            .join("　")}
                        </small>
                      </article>
                    ))}
                  </div>
                  {list.length > p.limit && (
                    <button onClick={() => change({ limit: p.limit + 8 })}>
                      Discover more patterns
                    </button>
                  )}
                  {!list.length && (
                    <p>No matches. Try another layer or clear filters.</p>
                  )}
                </>
              ) : (
                <>
                  <div className="row">
                    <button
                      disabled={!h || average}
                      onClick={() => change({ h: h - 1 })}
                    >
                      ← Previous head
                    </button>
                    <button
                      disabled={h === d.heads - 1 || average}
                      onClick={() => change({ h: h + 1 })}
                    >
                      Next head →
                    </button>
                    <label>
                      <input
                        type="checkbox"
                        checked={average}
                        onChange={() => avg(!average)}
                      />{" "}
                      Mean of all heads
                    </label>
                    {!average &&
                      heart({
                        revision: "2290a62682d06624634c1f46a6ad5be0f47f38aa",
                        text: d.text,
                        model: d.model,
                        l,
                        h,
                        mode,
                      })}
                  </div>
                  <Inspector
                    key={d.id}
                    a={
                      average
                        ? a[0].map((r, i) =>
                            r.map(
                              (_, j) =>
                                a.reduce((sum, m) => sum + m[i][j], 0) /
                                a.length,
                            ),
                          )
                        : a[h]
                    }
                    names={d.tokens.map((t) =>
                      t.raw.replaceAll("Ġ", "␠").replaceAll("Ċ", "↵"),
                    )}
                  />
                  <details>
                    <summary>Exact tokenizer pieces and IDs</summary>
                    {d.tokens.map((t) => (
                      <p key={t.pos}>
                        {t.pos + 1} · {t.raw} · ID {t.id}
                      </p>
                    ))}
                  </details>
                </>
              )}
            </>
          ) : (
            <section className="paper">
              <h2>
                {busy ? "Preparing local attention…" : "Start with a sentence."}
              </h2>
              Analyze to see real attention. Aim for 64 tokens or fewer (128
              maximum).
            </section>
          )}
        </>
      )}
      <p>
        DistilGPT2 is a small English-oriented causal model. Code and other
        languages can use more tokens. Attention weights describe connections,
        not next-token probabilities or proof of reasoning.
      </p>
    </>
  );
}
