import { readFile } from "node:fs/promises";
import { join } from "node:path";

// MapLibre 6 ships its ESM worker separately. Serve only these installed
// library files so Turbopack's rewritten import.meta.url cannot lose the worker.
const files = new Set(["maplibre-gl-worker.mjs", "maplibre-gl-shared.mjs"]);
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ file: string }> },
) {
  const { file } = await params;
  if (!files.has(file)) return new Response(null, { status: 404 });
  try {
    const script = await readFile(
      join(process.cwd(), "node_modules/maplibre-gl/dist", file),
      "utf8",
    );
    return new Response(script, {
      headers: {
        "Content-Type": "text/javascript; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}
