import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { S3Client, HeadObjectCommand } from "@aws-sdk/client-s3";
import {
  presignUpload,
  privateDownload,
  readPending,
  put,
  remove,
} from "@/modules/storage/s3";
beforeEach(() => {
  for (const prefix of ["S3_PUBLIC", "S3_PRIVATE"]) {
    vi.stubEnv(`${prefix}_ACCESS_KEY_ID`, "");
    vi.stubEnv(`${prefix}_SECRET_ACCESS_KEY`, "");
  }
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
  it("uses the private credentials for pending uploads and document links", async () => {
    vi.stubEnv("S3_PRIVATE_ACCESS_KEY_ID", "private-scope-key");
    vi.stubEnv("S3_PRIVATE_SECRET_ACCESS_KEY", "private-scope-test-secret");
    vi.stubEnv("S3_PUBLIC_ACCESS_KEY_ID", "public-scope-key");
    vi.stubEnv("S3_PUBLIC_SECRET_ACCESS_KEY", "public-scope-test-secret");
    for (const signed of [
      await presignUpload("pending/provider/test", "image/png", 120),
      await privateDownload("verification/provider/test.pdf"),
    ]) {
      expect(new URL(signed).searchParams.get("X-Amz-Credential")).toMatch(/^private-scope-key\//);
    }
  });
  it("uses only the matching credential scope for final writes and removals", async () => {
    vi.stubEnv("S3_PRIVATE_ACCESS_KEY_ID", "private-scope-key");
    vi.stubEnv("S3_PRIVATE_SECRET_ACCESS_KEY", "private-scope-test-secret");
    vi.stubEnv("S3_PUBLIC_ACCESS_KEY_ID", "public-scope-key");
    vi.stubEnv("S3_PUBLIC_SECRET_ACCESS_KEY", "public-scope-test-secret");
    const operations: { key: string; bucket: unknown }[] = [];
    vi.spyOn(S3Client.prototype, "send").mockImplementation(async function (this: S3Client, command) {
      operations.push({ key: (await this.config.credentials()).accessKeyId, bucket: "Bucket" in command.input ? command.input.Bucket : undefined });
      return {};
    });
    await put("avatars/user/test.webp", Buffer.from("test"), "image/webp", false);
    await remove("avatars/user/test.webp", false);
    await put("verification/provider/test.pdf", Buffer.from("test"), "application/pdf", true);
    await remove("verification/provider/test.pdf", true);
    expect(operations).toEqual([
      { key: "public-scope-key", bucket: "public-photos" },
      { key: "public-scope-key", bucket: "public-photos" },
      { key: "private-scope-key", bucket: "private-files" },
      { key: "private-scope-key", bucket: "private-files" },
    ]);
  });
  it.each(["S3_PRIVATE_ACCESS_KEY_ID", "S3_PRIVATE_SECRET_ACCESS_KEY"])(
    "refuses an incomplete scoped pair despite legacy credentials: %s", async (key) => {
      vi.stubEnv(key, "partially-configured");
      await expect(privateDownload("verification/test.pdf")).rejects.toThrow("no está configurado");
    },
  );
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
