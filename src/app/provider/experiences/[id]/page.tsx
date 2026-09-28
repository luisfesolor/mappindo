import { AccountPanel } from "@/components/account-panel";
import { userPhoto } from "@/modules/tours/presentation";
import { notFound } from "next/navigation";
import { providerPage } from "@/modules/auth/page-access";
import { db } from "@/lib/db";
import { TourBuilder } from "@/components/tour-builder";
import { tourPhoto } from "@/modules/tours/presentation";
import { tourDraftInput } from "@/modules/tours/schema";
import { validResumeStep } from "@/modules/tours/resume-step";
import { catalog } from "@/modules/platform/operations";
export default async function Edit({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ step?: string }>;
}) {
  const query = await searchParams;
  const user = await providerPage();
  const { id } = await params;
  const tour = await db().tour.findFirst({
    where: { id, providerId: user.provider?.id ?? "" },
    include: { stops: { orderBy: { position: "asc" } }, images: true },
  });
  if (!tour) notFound();
  const catalogChoices = await catalog();
  const initial = tourDraftInput.parse({
    ...Object.fromEntries(
      [
        "name",
        "city",
        "area",
        "categoryId",
        "description",
        "durationMinutes",
        "priceCop",
        "minGuests",
        "maxGuests",
        "languages",
        "includes",
        "excludes",
        "recommendations",
        "cancellationPolicy",
      ].map((k) => [k, tour[k as keyof typeof tour]]),
    ),
    stops: tour.stops.map(
      ({
        name,
        description,
        durationMinutes,
        address,
        latitude,
        longitude,
      }) => ({
        name,
        description,
        durationMinutes,
        address,
        latitude,
        longitude,
      }),
    ),
  });
  return (
    <TourBuilder
      account={
        <AccountPanel
          name={user.provider.displayName}
          src={userPhoto(user)}
          presetId={user.avatarPresetId}
          profileHref="/provider"
        />
      }
      key={`${tour.id}-${tour.version}`}
      initial={initial}
      initialStatus={tour.status}
      publicHref={`/experiences/${tour.citySlug}/${tour.slug}`}
      id={id}
      coverUrl={tourPhoto(tour)}
      initialStep={validResumeStep(query.step ?? null)}
      provider={user.provider}
      catalogChoices={catalogChoices}
    />
  );
}
