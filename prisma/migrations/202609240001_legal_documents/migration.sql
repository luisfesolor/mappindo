CREATE TYPE "LegalDocumentKey" AS ENUM ('USER_TERMS', 'PRIVACY_POLICY', 'PROVIDER_TERMS', 'RISK_ACKNOWLEDGEMENT');
CREATE TYPE "LegalDocumentStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

CREATE TABLE "LegalDocumentVersion" (
  "id" TEXT NOT NULL,
  "documentKey" "LegalDocumentKey" NOT NULL,
  "title" TEXT NOT NULL,
  "revisionLabel" TEXT NOT NULL,
  "publicVersion" TEXT,
  "effectiveAt" DATE,
  "status" "LegalDocumentStatus" NOT NULL DEFAULT 'DRAFT',
  "body" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdById" TEXT,
  "publishedAt" TIMESTAMP(3),
  "publishedById" TEXT,
  CONSTRAINT "LegalDocumentVersion_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "LegalDocumentVersion_public_metadata" CHECK (
    "status" = 'DRAFT' OR
    ("publicVersion" IS NOT NULL AND "effectiveAt" IS NOT NULL AND "publishedAt" IS NOT NULL AND "publishedById" IS NOT NULL)
  )
);
CREATE INDEX "LegalDocumentVersion_documentKey_status_createdAt_idx" ON "LegalDocumentVersion"("documentKey", "status", "createdAt");
CREATE UNIQUE INDEX "LegalDocumentVersion_current_key" ON "LegalDocumentVersion"("documentKey") WHERE "status" = 'PUBLISHED';
CREATE UNIQUE INDEX "LegalDocumentVersion_public_label" ON "LegalDocumentVersion"("documentKey", "publicVersion") WHERE "publicVersion" IS NOT NULL AND "status" <> 'DRAFT';
ALTER TABLE "LegalDocumentVersion" ADD CONSTRAINT "LegalDocumentVersion_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "LegalDocumentVersion" ADD CONSTRAINT "LegalDocumentVersion_publishedById_fkey" FOREIGN KEY ("publishedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "LegalAcceptance" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "legalDocumentVersionId" TEXT NOT NULL,
  "context" TEXT NOT NULL,
  "bookingId" TEXT,
  "contextSnapshot" JSONB,
  "acceptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LegalAcceptance_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "LegalAcceptance_booking_context" CHECK (("context" = 'BOOKING_RISK') = ("bookingId" IS NOT NULL))
);
CREATE INDEX "LegalAcceptance_userId_context_idx" ON "LegalAcceptance"("userId", "context");
CREATE INDEX "LegalAcceptance_bookingId_idx" ON "LegalAcceptance"("bookingId");
CREATE UNIQUE INDEX "LegalAcceptance_once_per_context" ON "LegalAcceptance"("userId", "legalDocumentVersionId", "context") WHERE "bookingId" IS NULL;
CREATE UNIQUE INDEX "LegalAcceptance_once_per_booking" ON "LegalAcceptance"("bookingId", "legalDocumentVersionId") WHERE "bookingId" IS NOT NULL;
ALTER TABLE "LegalAcceptance" ADD CONSTRAINT "LegalAcceptance_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "LegalAcceptance" ADD CONSTRAINT "LegalAcceptance_legalDocumentVersionId_fkey" FOREIGN KEY ("legalDocumentVersionId") REFERENCES "LegalDocumentVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "LegalAcceptance" ADD CONSTRAINT "LegalAcceptance_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE FUNCTION legal_version_immutable() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD."status" <> 'DRAFT' THEN RAISE EXCEPTION 'Published legal versions cannot be deleted'; END IF;
    RETURN OLD;
  END IF;
  IF OLD."status" <> 'DRAFT' THEN
    IF OLD."status" = 'PUBLISHED' AND NEW."status" = 'ARCHIVED' AND
      (NEW."id", NEW."documentKey", NEW."title", NEW."revisionLabel", NEW."publicVersion", NEW."effectiveAt", NEW."body", NEW."createdAt", NEW."createdById", NEW."publishedAt", NEW."publishedById")
      IS NOT DISTINCT FROM
      (OLD."id", OLD."documentKey", OLD."title", OLD."revisionLabel", OLD."publicVersion", OLD."effectiveAt", OLD."body", OLD."createdAt", OLD."createdById", OLD."publishedAt", OLD."publishedById")
    THEN RETURN NEW; END IF;
    RAISE EXCEPTION 'Published legal versions are immutable';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER "LegalDocumentVersion_immutable" BEFORE UPDATE OR DELETE ON "LegalDocumentVersion" FOR EACH ROW EXECUTE FUNCTION legal_version_immutable();

CREATE FUNCTION legal_acceptance_immutable() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Legal acceptances are immutable';
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER "LegalAcceptance_immutable" BEFORE UPDATE OR DELETE ON "LegalAcceptance" FOR EACH ROW EXECUTE FUNCTION legal_acceptance_immutable();
