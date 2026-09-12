import { expect, it } from "vitest";
import { GET } from "@/app/api/maps/worker/[file]/route";
it("serves the installed worker and its shared module as JavaScript", async () => {
  for (const file of ["maplibre-gl-worker.mjs", "maplibre-gl-shared.mjs"]) {
    const r = await GET(
      new Request("http://localhost/api/maps/worker/" + file),
      { params: Promise.resolve({ file }) },
    );
    expect(r.status).toBe(200);
    expect(r.headers.get("Content-Type")).toContain("text/javascript");
    expect(await r.text()).toContain("MapLibre");
  }
});
it("does not expose arbitrary files through the worker route", async () => {
  for (const file of [".env", "../../.env", "package.json"]) {
    expect(
      (
        await GET(new Request("http://localhost/api/maps/worker/file"), {
          params: Promise.resolve({ file }),
        })
      ).status,
    ).toBe(404);
  }
});
