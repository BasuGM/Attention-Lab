import { analysis, layer, health } from "../../../lib/schema";
import { z } from "zod";
async function proxy(req: Request) {
  const path = new URL(req.url).pathname;
  const schema =
    req.method === "POST"
      ? path === "/api/analyze" && analysis
      : /^\/api\/(health|model)$/.test(path)
        ? health
        : /^\/api\/analyses\/[a-f0-9]{32}\/layers\/\d{1,2}$/.test(path) &&
          layer;
  const fail = (code: string, status = 400) =>
    Response.json({ code }, { status });
  if (!schema) return fail("INVALID_REQUEST");
  const port = process.env.MODEL_PORT || "8000";
  if (!/^\d+$/.test(port)) return fail("INVALID_UPSTREAM", 502);
  let body;
  if (req.method === "POST") {
    if (Number(req.headers.get("content-length") ?? 50001) > 50000)
      return fail("INPUT_TOO_LONG", 413);
    const input = z
      .object({ text: z.string().min(1) })
      .strict()
      .safeParse(await req.json().catch(() => null));
    if (!input.success) return fail("INVALID_REQUEST");
    body = JSON.stringify(input.data);
  }
  try {
    const r = await fetch("http://127.0.0.1:" + port + path, {
      method: req.method,
      body,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(90000),
    });
    const data = await r.json().catch(() => null);
    if (!r.ok && typeof data?.code === "string" && /^[A-Z_]+$/.test(data.code))
      return fail(data.code, r.status);
    if (!r.ok || !schema.safeParse(data).success)
      return fail("INVALID_UPSTREAM", 502);
    return Response.json(data);
  } catch (e) {
    return e instanceof Error && e.name === "TimeoutError"
      ? fail("TIMEOUT", 504)
      : fail("BACKEND_UNREACHABLE", 503);
  }
}
export { proxy as GET, proxy as POST };
