CREATE TABLE "comparisonProfile" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "organization" ("id") ON DELETE CASCADE,
  "createdBy" TEXT NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  "name" TEXT NOT NULL,
  "configurationJson" TEXT NOT NULL,
  "createdAt" TEXT NOT NULL,
  "updatedAt" TEXT NOT NULL
);

CREATE INDEX "comparisonProfile_org_updated_idx"
  ON "comparisonProfile" ("organizationId", "updatedAt" DESC);
CREATE INDEX "comparisonProfile_creator_idx"
  ON "comparisonProfile" ("createdBy");

CREATE TABLE "comparisonSummary" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "organization" ("id") ON DELETE CASCADE,
  "createdBy" TEXT NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  "profileId" TEXT,
  "title" TEXT NOT NULL,
  "periodA" TEXT,
  "periodB" TEXT,
  "summaryJson" TEXT NOT NULL,
  "configurationJson" TEXT NOT NULL,
  "createdAt" TEXT NOT NULL
);

CREATE INDEX "comparisonSummary_org_created_idx"
  ON "comparisonSummary" ("organizationId", "createdAt" DESC);
CREATE INDEX "comparisonSummary_creator_idx"
  ON "comparisonSummary" ("createdBy");
