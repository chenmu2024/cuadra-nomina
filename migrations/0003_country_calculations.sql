CREATE TABLE "countryCalculationRun" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "organization" ("id") ON DELETE CASCADE,
  "createdBy" TEXT NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  "employeeRef" TEXT,
  "countryCode" TEXT NOT NULL CHECK ("countryCode" IN ('mx', 'es', 'co', 'ar', 'pe', 'cl')),
  "toolCode" TEXT NOT NULL CHECK ("toolCode" IN ('vacaciones')),
  "inputJson" TEXT NOT NULL,
  "resultJson" TEXT NOT NULL,
  "ruleSetId" TEXT NOT NULL,
  "calculatedAt" TEXT NOT NULL,
  "createdAt" TEXT NOT NULL
);

CREATE INDEX "countryCalculationRun_org_created_idx"
  ON "countryCalculationRun" ("organizationId", "createdAt" DESC);
CREATE INDEX "countryCalculationRun_creator_idx"
  ON "countryCalculationRun" ("createdBy");

ALTER TABLE "anniversaryReminder"
  ADD COLUMN "countryCode" TEXT NOT NULL DEFAULT 'mx'
  CHECK ("countryCode" IN ('mx', 'es', 'co', 'ar', 'pe', 'cl'));
