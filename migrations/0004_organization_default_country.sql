ALTER TABLE "organization"
  ADD COLUMN "defaultCountry" TEXT NOT NULL DEFAULT 'mx'
  CHECK ("defaultCountry" IN ('mx', 'es', 'co', 'ar', 'pe', 'cl'));
