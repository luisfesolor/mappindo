import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const mock = vi.hoisted(() => ({
  actor: vi.fn(),
  findUser: vi.fn(),
  session: vi.fn(),
  summary: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`Redirect: ${path}`);
  },
  usePathname: () => "/profile",
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/modules/auth/authorization", () => ({ actor: mock.actor }));
vi.mock("@/modules/bookings/traveler-summary", () => ({
  travelerSummary: mock.summary,
}));
vi.mock("@/modules/auth/auth", () => ({
  auth: () => ({ api: { getSession: mock.session } }),
}));
vi.mock("@/modules/auth/client", () => ({
  authClient: { signOut: vi.fn() },
}));
vi.mock("@/modules/auth/account-settings", () => ({ hasLocalPassword: async () => true }));
vi.mock("@/lib/client-identity", () => ({
  trustedAuthHeaders: (headers: Headers) => headers,
}));
vi.mock("@/lib/db", () => ({
  db: () => ({
    user: { findUnique: mock.findUser },
    platformSettings: { findUnique: async () => null },
  }),
}));
vi.mock("@/modules/storage/s3", () => ({
  publicImage: (key: string) => "/" + key,
}));
vi.mock("@/modules/tours/presentation", () => ({
  profileCover: () => "/cover.svg",
  userPhoto: () => "/avatar.svg",
}));
vi.mock("@/components/avatar-picker", () => ({ AvatarPicker: () => null }));
vi.mock("@/components/cover-picker", () => ({ CoverPicker: () => null }));
vi.mock("@/components/provider-form", () => ({
  ProviderForm: ({ returnTo }: { returnTo: string }) => (
    <form aria-label="Alta de guía o anfitrión" data-return-to={returnTo} />
  ),
}));
vi.mock("@/components/create-plan-entry", () => ({
  useCreatePlanEntry: () => ({ open: vi.fn(), pending: false }),
}));
vi.mock("@/components/booking-list", () => ({
  BookingList: () => <section aria-label="Reservas del viajero" />,
}));

import Profile from "@/app/profile/page";
import BecomeProvider from "@/app/become-provider/page";
import Bookings from "@/app/bookings/page";
import { SiteHeader } from "@/components/site-header";
import { providerPage } from "@/modules/auth/page-access";
import { CREATE_PLAN_PATH } from "@/modules/auth/return-to";

const traveler = {
  id: "traveler",
  name: "Viajero Demo 1",
  email: "traveler1@example.test",
  emailVerified: true,
  suspendedAt: null,
  roles: [{ role: "USER" }],
  provider: null,
  avatarPresetId: "avatar_01",
  avatarMode: "PRESET",
  coverPresetId: "cartagena",
  coverMode: "PRESET",
  photoKey: null,
  coverKey: null,
};
const provider = {
  ...traveler,
  id: "ana",
  name: "Ana",
  email: "ana@example.test",
  roles: [{ role: "USER" }, { role: "PROVIDER" }],
  provider: {
    id: "ana-provider",
    displayName: "Ana",
    type: "LOCAL_HOST",
    verifications: [],
  },
};

beforeEach(() => {
  vi.clearAllMocks();
  mock.actor.mockResolvedValue(traveler);
  mock.findUser.mockResolvedValue(traveler);
  mock.session.mockResolvedValue({ user: { id: traveler.id } });
  mock.summary.mockResolvedValue({
    savedCount: 0,
    bookingCount: 0,
    nextBooking: null,
  });
});

it.each([
  { user: traveler, profileHref: "/profile", profileType: false },
  { user: provider, profileHref: "/provider", profileType: true },
])(
  "the account menu sends $user.name to $profileHref",
  async ({ user, profileHref, profileType }) => {
    mock.findUser.mockResolvedValue(user);
    const html = renderToStaticMarkup(await SiteHeader());
    expect(html).toMatch(
      new RegExp(`<a[^>]*href="${profileHref}"[^>]*>[\\s\\S]*?Mi perfil</a>`),
    );
    expect(html).toMatch(
      /<a[^>]*href="\/bookings"[^>]*>[\s\S]*?Mis reservas<\/a>/,
    );
    expect(html).toContain('class="button primary-action create-plan-cta"');
    expect(html.includes("Anfitrión local")).toBe(profileType);
    expect(html).not.toContain('href="/become-provider"');
  },
);

it("traveler presentation keeps its identity, own activity navigation and a secondary modal provider invitation", async () => {
  const html = renderToStaticMarkup(
    await Profile({ searchParams: Promise.resolve({}) }),
  );
  expect(html).toContain("MI PERFIL");
  expect(html).toContain("Viajero Demo 1");
  expect(html).toContain("host-cover-media");
  expect(html).toContain("host-profile-avatar");
  expect(html).toContain("host-profile-intro");
  expect(html).toContain("Editar cuenta");
  expect(html).toContain('href="/saved"');
  expect(html).toContain('href="/bookings"');
  expect(html).toContain("Comparte tu ciudad con viajeros");
  expect(html).toContain("Crea planes con tus lugares favoritos y acompaña a otros a descubrirlos.");
  expect(html.match(/<dialog/g)).toHaveLength(3);
  expect(html).toContain("Cambiar portada");
  expect(html).toContain("Cambiar foto");
  expect(html).toContain("traveler-own-media");
  expect(html).not.toContain("<details>");
  expect(html).toContain("Crear mi perfil de guía o anfitrión");
  expect(html).not.toContain('aria-label="Alta de guía o anfitrión"');
  expect(html.match(/>Explorar planes<\/a>/g)).toHaveLength(1);
  for (const privateOrProviderContent of [
    traveler.email,
    "CONOCE A QUIEN TE ACOMPAÑA",
    "host-city-stamp",
    "host-verifications",
    "host-language-block",
    "host-reputation",
    "Staff Mappindo",
  ])
    expect(html).not.toContain(privateOrProviderContent);
});

it("traveler account editing is contained in a modal and keeps the media dialogs", async () => {
  const html = renderToStaticMarkup(
    await Profile({ searchParams: Promise.resolve({ edit: "1" }) }),
  );
  expect(html).toContain("Editar cuenta");
  expect(html).toContain("account-settings-dialog");
  expect(html).not.toContain('class="profile-section account-settings"');
  expect(html).not.toContain("Contraseña actual");
  expect(html).toContain("Cambiar portada");
  expect(html).toContain("Cambiar foto");
  expect(html).toContain("profile-media-dialog-cover");
  expect(html).toContain("profile-media-dialog-avatar");
  expect(html).toContain("<dialog");
  expect(html).not.toContain(traveler.email);
});

it("an existing provider keeps access to the provider profile", async () => {
  mock.actor.mockResolvedValue(provider);
  await expect(Profile({ searchParams: Promise.resolve({}) })).rejects.toThrow(
    "Redirect: /provider",
  );
  await expect(providerPage()).resolves.toMatchObject({
    provider: provider.provider,
  });
});

it("routes a direct creation deep link back to the shared onboarding entry", async () => {
  await expect(providerPage(CREATE_PLAN_PATH)).rejects.toThrow(
    "Redirect: /?createPlan=1",
  );
  const html = renderToStaticMarkup(
    await BecomeProvider({
      searchParams: Promise.resolve({ returnTo: CREATE_PLAN_PATH }),
    }),
  );
  expect(html).toContain("Crea tu perfil de guía o anfitrión");
  expect(html).toContain("Cuéntanos sobre ti y empieza a crear planes para compartir tu ciudad.");
  expect(html).toContain("become-provider-page");
  expect(html).not.toContain("wrap narrow");
  expect(html).not.toContain("<details>");
  expect(html).toContain('aria-label="Alta de guía o anfitrión"');
  expect(html).toContain(`data-return-to="${CREATE_PLAN_PATH}"`);
  mock.actor.mockResolvedValue(provider);
  await expect(
    BecomeProvider({
      searchParams: Promise.resolve({ returnTo: CREATE_PLAN_PATH }),
    }),
  ).rejects.toThrow(`Redirect: ${CREATE_PLAN_PATH}`);
});

it("shows real totals and the next confirmed reservation without empty prompts", async () => {
  mock.summary.mockResolvedValue({
    savedCount: 3,
    bookingCount: 4,
    nextBooking: {
      id: "own-booking",
      guests: 2,
      tour: { name: "Recorrido propio QA", city: "Bogotá" },
      departure: {
        startsAt: new Date("2030-01-01T15:00:00Z"),
        timezone: "America/Bogota",
      },
    },
  });
  const html = renderToStaticMarkup(
    await Profile({ searchParams: Promise.resolve({}) }),
  );
  expect(html).toContain("3 planes guardados");
  expect(html).toContain("4 reservas en tu historial");
  expect(html).toContain("Recorrido propio QA");
  expect(html).toContain('href="/bookings/own-booking"');
  expect(html).not.toContain("Tu próxima historia empieza por aquí");
  expect(mock.summary).toHaveBeenCalledWith();
});

it("a signed in USER can access their bookings without a provider profile", async () => {
  const html = renderToStaticMarkup(
    await Bookings({ searchParams: Promise.resolve({}) }),
  );
  expect(html).toContain('aria-label="Reservas del viajero"');
  expect(mock.actor).toHaveBeenCalledOnce();
});
