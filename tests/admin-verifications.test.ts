import { beforeEach, afterEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const m = vi.hoisted(() => ({
  session: vi.fn(),
  user: vi.fn(),
  verification: vi.fn(),
  update: vi.fn(),
  pause: vi.fn(),
  audit: vi.fn(),
  document: vi.fn(),
  sign: vi.fn(),
  transaction: vi.fn(),
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/modules/auth/auth", () => ({
  auth: () => ({ api: { getSession: m.session } }),
}));
vi.mock("@/lib/db", () => ({
  db: () => ({
    user: { findUnique: m.user },
    $transaction: m.transaction,
    verificationDocument: { findUnique: m.document },
    adminAction: { create: m.audit },
  }),
}));
vi.mock("@/modules/storage/s3", () => ({ privateDownload: m.sign }));
import { admin } from "@/modules/auth/authorization";
import { POST } from "@/app/api/admin/verifications/[id]/route";
import { GET } from "@/app/api/admin/documents/[id]/route";
const context = { params: Promise.resolve({ id: "identity-request" }) };
const review = (
  body: { status: string; note: string; feedback?: string } = {
    status: "APPROVED",
    note: "Revisión manual completada",
  },
) =>
  POST(
    new Request(
      "http://localhost:3000/api/admin/verifications/identity-request",
      {
        method: "POST",
        headers: {
          origin: "http://localhost:3000",
          "content-type": "application/json",
        },
        body: JSON.stringify(body),
      },
    ),
    context,
  );
const document = () =>
  GET(new Request("http://localhost:3000/api/admin/documents/document"), {
    params: Promise.resolve({ id: "document" }),
  });
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("APP_ORIGIN", "http://localhost:3000");
  m.session.mockResolvedValue({ user: { id: "reviewer" } });
  m.user.mockResolvedValue({
    id: "reviewer",
    emailVerified: true,
    roles: [{ role: "ADMIN" }],
    suspendedAt: null,
  });
  m.verification.mockResolvedValue({
    id: "identity-request",
    providerId: "provider",
    kind: "IDENTITY",
    status: "PENDING",
    documents: [{ id: "document" }],
    provider: { userId: "applicant", type: "PROFESSIONAL_GUIDE" },
  });
  m.transaction.mockImplementation(async (callback) =>
    callback({
      providerVerification: { findUnique: m.verification, update: m.update },
      tour: { updateMany: m.pause },
      adminAction: { create: m.audit },
    }),
  );
  m.document.mockResolvedValue({
    id: "document",
    objectKey: "verification/private-file.pdf",
  });
  m.sign.mockResolvedValue("https://private.example.test/short-lived-download");
});
afterEach(() => vi.unstubAllEnvs());
it.each([401, 403])(
  "blocks unauthorized admin operations with %s before data access",
  async (status) => {
    if (status === 401) m.session.mockResolvedValue(null);
    else
      m.user.mockResolvedValue({
        id: "regular",
        emailVerified: true,
        roles: [],
      });
    await expect(admin()).rejects.toMatchObject({ status });
    expect((await review()).status).toBe(status);
    expect((await document()).status).toBe(status);
    expect(m.transaction).not.toHaveBeenCalled();
    expect(m.document).not.toHaveBeenCalled();
    expect(m.sign).not.toHaveBeenCalled();
  },
);
it("allows an admin and audits private document access without public URLs", async () => {
  await expect(admin()).resolves.toMatchObject({ id: "reviewer" });
  const result = await document();
  expect(result.status).toBe(302);
  expect(result.headers.get("Cache-Control")).toBe("private, no-store");
  expect(m.sign).toHaveBeenCalledExactlyOnceWith(
    "verification/private-file.pdf",
  );
  expect(m.audit).toHaveBeenCalledWith({
    data: expect.objectContaining({
      actorId: "reviewer",
      action: "DOCUMENT_ACCESSED",
      targetId: "document",
    }),
  });
});
it.each(["IDENTITY", "PROFESSIONAL"])(
  "approves only the selected %s request",
  async (kind) => {
    const v = await m.verification();
    m.verification.mockResolvedValue({ ...v, kind });
    expect((await review()).status).toBe(200);
    expect(m.update).toHaveBeenCalledExactlyOnceWith({
      where: { id: "identity-request" },
      data: expect.objectContaining({
        status: "APPROVED",
        reviewedById: "reviewer",
      }),
    });
    expect(m.pause).not.toHaveBeenCalled();
  },
);
it("requires a nonempty rejection reason on the server", async () => {
  expect(
    (await review({ status: "REJECTED", note: "Nota privada" })).status,
  ).toBe(422);
  expect(m.transaction).not.toHaveBeenCalled();
});
it("stores rejection reason separately and pauses only that provider's published plans", async () => {
  const body = {
    status: "REJECTED",
    note: "Nota privada",
    feedback: "Carga un documento legible.",
  };
  expect((await review(body)).status).toBe(200);
  expect(m.update).toHaveBeenCalledWith({
    where: { id: "identity-request" },
    data: expect.objectContaining({
      internalNote: body.note,
      publicFeedback: body.feedback,
      status: "REJECTED",
    }),
  });
  expect(m.pause).toHaveBeenCalledExactlyOnceWith({
    where: { providerId: "provider", status: "PUBLISHED" },
    data: { status: "PAUSED" },
  });
});
it.each(["self", "reviewed", "no-documents", "host-professional"])(
  "rejects invalid decision: %s",
  async (scenario) => {
    const v = await m.verification();
    if (scenario === "self") v.provider.userId = "reviewer";
    if (scenario === "reviewed") v.status = "APPROVED";
    if (scenario === "no-documents") v.documents = [];
    if (scenario === "host-professional") {
      v.kind = "PROFESSIONAL";
      v.provider.type = "LOCAL_HOST";
    }
    expect((await review()).status).toBe(scenario === "self" ? 403 : 409);
    expect(m.update).not.toHaveBeenCalled();
    expect(m.audit).not.toHaveBeenCalled();
  },
);
it("rejecting a professional credential pauses published plans and records the decision", async () => {
  const v = await m.verification();
  m.verification.mockResolvedValue({ ...v, kind: "PROFESSIONAL" });
  expect(
    (
      await review({
        status: "REJECTED",
        note: "Revisión del documento",
        feedback: "Documento no legible",
      })
    ).status,
  ).toBe(200);
  expect(m.pause).toHaveBeenCalledExactlyOnceWith({
    where: { providerId: "provider", status: "PUBLISHED" },
    data: { status: "PAUSED" },
  });
  expect(m.audit).toHaveBeenCalledTimes(1);
});
