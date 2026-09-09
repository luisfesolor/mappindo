import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { S3Client, HeadObjectCommand } from "@aws-sdk/client-s3";
import {
  presignUpload,
  privateDownload,
  readPending,
} from "@/modules/storage/s3";
beforeEach(() => {
  for (const [k, v] of Object.entries({
    S3_ENDPOINT: "https://storage.example.test",
    S3_REGION: "auto",
    S3_ACCESS_KEY_ID: "test-access-key",
    S3_SECRET_ACCESS_KEY: "test-secret-only-for-offline-signing",
    S3_PUBLIC_BUCKET: "public-photos",
    S3_PRIVATE_BUCKET: "private-files",
  }))
    vi.stubEnv(k, v);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});
describe("S3 access boundaries", () => {
  it("signs a short upload into the private bucket with MIME and size constraints", async () => {
    const u = new URL(
      await presignUpload("pending/provider/test", "image/png", 120),
    );
    expect(u.pathname).toBe("/private-files/pending/provider/test");
    expect(u.searchParams.get("X-Amz-Expires")).toBe("300");
    expect(u.searchParams.get("X-Amz-SignedHeaders")).toContain(
      "content-length",
    );
    expect(u.searchParams.get("X-Amz-SignedHeaders")).toContain("content-type");
  });
  it("signs document downloads for 60 seconds as attachments", async () => {
    const u = new URL(await privateDownload("verification/provider/test.pdf"));
    expect(u.pathname).toContain("/private-files/verification/");
    expect(u.searchParams.get("X-Amz-Expires")).toBe("60");
    expect(u.searchParams.get("response-content-disposition")).toBe(
      "attachment",
    );
  });
  it("refuses shared public and private buckets", async () => {
    vi.stubEnv("S3_PRIVATE_BUCKET", "public-photos");
    await expect(
      presignUpload("pending/test", "image/png", 10),
    ).rejects.toThrow("distintos");
  });
  it("rejects storage size/MIME mismatch before downloading bytes", async () => {
    const send = vi
      .spyOn(S3Client.prototype, "send")
      .mockImplementation(async (command) => {
        expect(command).toBeInstanceOf(HeadObjectCommand);
        return { ContentLength: 999, ContentType: "application/octet-stream" };
      });
    await expect(readPending("pending/test", "image/png", 120)).rejects.toThrow(
      "no coincide",
    );
    expect(send).toHaveBeenCalledTimes(1);
  });
});
