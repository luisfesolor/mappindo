import { afterEach, expect, it, vi } from "vitest";
import { transferUpload } from "@/lib/upload-transport";

afterEach(() => vi.unstubAllGlobals());

function transport(outcome: "network" | "success" | "rejected") {
  class UploadRequest {
    status = outcome === "rejected" ? 403 : 200;
    timeout = 0;
    upload = { onprogress: null as null | ((event: ProgressEvent) => void) };
    onerror: null | (() => void) = null;
    ontimeout: null | (() => void) = null;
    onload: null | (() => void) = null;
    open = vi.fn();
    setRequestHeader = vi.fn();
    send = vi.fn(() => {
      if (outcome === "network") this.onerror?.();
      else this.onload?.();
    });
  }
  vi.stubGlobal("XMLHttpRequest", UploadRequest);
}

const photo = new File([new Uint8Array([137, 80, 78, 71])], "imagen.png", {
  type: "image/png",
});

it("retries a blocked direct PUT through the same-origin intent without changing file bytes", async () => {
  transport("network");
  const fallback = vi.fn();
  const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
  vi.stubGlobal("fetch", fetch);
  await transferUpload(
    photo,
    "https://r2.example.test/signed",
    "intent-1",
    vi.fn(),
    fallback,
  );
  expect(fallback).toHaveBeenCalledOnce();
  expect(fetch).toHaveBeenCalledWith("/api/uploads/intent-1/transfer", {
    method: "PUT",
    headers: { "Content-Type": "image/png" },
    body: photo,
  });
});

it("uses the direct upload when available and does not retry a server rejection", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  transport("success");
  await transferUpload(
    photo,
    "https://r2.example.test/signed",
    "intent-1",
    vi.fn(),
    vi.fn(),
  );
  expect(fetch).not.toHaveBeenCalled();
  transport("rejected");
  await expect(
    transferUpload(
      photo,
      "https://r2.example.test/signed",
      "intent-1",
      vi.fn(),
      vi.fn(),
    ),
  ).rejects.toThrow("rechazó la carga");
  expect(fetch).not.toHaveBeenCalled();
});

it("returns a fallback failure to the caller so the same photo can be retried", async () => {
  transport("network");
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ error: "R2 sin respuesta" }), {
          status: 503,
        }),
      ),
  );
  await expect(
    transferUpload(
      photo,
      "https://r2.example.test/signed",
      "intent-1",
      vi.fn(),
      vi.fn(),
    ),
  ).rejects.toThrow("R2 sin respuesta");
});
